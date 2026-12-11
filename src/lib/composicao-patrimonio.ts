import { calcularPosicao, type Operacao } from "@/lib/investimentos";
import { contaNaData, valorNaData } from "@/lib/patrimonio";
import type { RendaFixa } from "@/lib/renda-fixa-servidor";
import type { createClient } from "@/lib/supabase/server";

// Composição do patrimônio de hoje, item a item, para o balão que abre ao passar o
// mouse (ou tocar) nos totais de Bens, Contas, Investimentos e Dívidas (pedido do
// dono em 09/12/2026). Segue as mesmas regras dos totais: conta exclusiva de um
// investimento fica fora de Contas (o dinheiro entra pelo investimento).

export type ItemComposicao = { nome: string; valor: number; nota?: string };

export type Composicao = {
  bens: ItemComposicao[];
  contas: ItemComposicao[];
  investimentos: ItemComposicao[];
  dividas: ItemComposicao[];
};

const maiorPrimeiro = (a: ItemComposicao, b: ItemComposicao) => b.valor - a.valor || a.nome.localeCompare(b.nome, "pt-BR");

export async function carregarComposicao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  hoje: string,
  rendaFixa: RendaFixa,
): Promise<Composicao> {
  const [bensR, avaliacoesR, dividasR, saldosDividasR, contasR, saldosContasR, ativosR, operacoesR, cotacoesR] =
    await Promise.all([
      supabase.from("bens").select("id, nome, data_saida"),
      supabase.from("avaliacoes_bens").select("bem_id, data, valor"),
      supabase.from("dividas").select("id, nome, data_quitacao"),
      supabase.rpc("saldos_das_dividas", { p_hoje: hoje }),
      supabase.from("contas_financeiras").select("id, exclusiva_investimento, fora_do_saldo, data_saldo_inicial, empresa_id"),
      supabase.rpc("saldos_contas", { p_data_atual: hoje, p_data_prevista: hoje }),
      supabase.from("ativos").select("id, codigo, nome"),
      supabase.from("operacoes_ativos").select("ativo_id, tipo, data, quantidade, preco, custos, valor, criado_em"),
      supabase.from("cotacoes_ativos").select("ativo_id, data, preco"),
    ]);

  const bens = (bensR.data ?? [])
    .filter((b) => contaNaData(b.data_saida, hoje))
    .map((b) => {
      const v = valorNaData(
        (avaliacoesR.data ?? []).filter((a) => a.bem_id === b.id).map((a) => ({ data: a.data, valor: Number(a.valor) })),
        hoje,
      );
      return { nome: b.nome, valor: v?.valor ?? 0 };
    })
    .filter((b) => b.valor !== 0);

  const saldoDivida = new Map((saldosDividasR.data ?? []).map((s) => [s.divida_id, Number(s.saldo)]));
  const dividas = (dividasR.data ?? [])
    .filter((d) => contaNaData(d.data_quitacao, hoje))
    .map((d) => ({ nome: d.nome, valor: saldoDivida.get(d.id) ?? 0 }))
    .filter((d) => d.valor !== 0);

  const marcas = new Map((contasR.data ?? []).map((c) => [c.id, c]));
  const contas = (saldosContasR.data ?? [])
    .filter((c) => {
      const m = marcas.get(c.conta_id);
      // Conta da empresa (R24): o valor entra no patrimônio pela participação.
      return m && !m.exclusiva_investimento && !m.empresa_id && m.data_saldo_inicial <= hoje;
    })
    .map((c) => ({
      nome: c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome,
      valor: Number(c.saldo_atual),
      nota: !c.ativa ? "desativada" : marcas.get(c.conta_id)?.fora_do_saldo ? "reserva" : undefined,
    }))
    .filter((c) => c.valor !== 0);

  const ativos = (ativosR.data ?? [])
    .map((a) => {
      const p = calcularPosicao(
        (operacoesR.data ?? []).filter((o) => o.ativo_id === a.id) as Operacao[],
        (cotacoesR.data ?? []).filter((c) => c.ativo_id === a.id),
      );
      return { nome: a.codigo, valor: p.quantidade > 0 ? (p.valorAtual ?? 0) : 0 };
    })
    .filter((a) => a.valor !== 0);
  const titulos = rendaFixa.titulos
    .map((t) => ({ nome: t.nome, valor: t.situacao.get(hoje)?.valor ?? 0, nota: "renda fixa" }))
    .filter((t) => t.valor !== 0);

  return {
    bens: bens.sort(maiorPrimeiro),
    contas: contas.sort(maiorPrimeiro),
    investimentos: [...ativos, ...titulos].sort(maiorPrimeiro),
    dividas: dividas.sort(maiorPrimeiro),
  };
}
