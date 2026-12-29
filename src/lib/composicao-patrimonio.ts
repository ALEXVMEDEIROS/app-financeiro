import { ehEmDolar, formatarDolar } from "@/lib/dolar";
import type { GrupoDeInvestimento } from "@/lib/distribuicao";
import { TIPO_PREVIDENCIA } from "@/lib/renda-fixa";
import { calcularPosicao, ehCripto, type Operacao } from "@/lib/investimentos";
import { formatarPercentual, valorDaParte } from "@/lib/empresas";
import { carregarImoveis } from "@/lib/imoveis-venda-servidor";
import { contaNaData, valorNaData } from "@/lib/patrimonio";
import type { RendaFixa } from "@/lib/renda-fixa-servidor";
import type { createClient } from "@/lib/supabase/server";

// Composição do patrimônio de hoje, item a item, para o balão que abre ao passar o
// mouse (ou tocar) nos totais de Bens, Contas, Investimentos e Dívidas (pedido do
// dono em 09/12/2026). Segue as mesmas regras dos totais: conta exclusiva de um
// investimento fica fora de Contas (o dinheiro entra pelo investimento).

export type ItemComposicao = { nome: string; valor: number; nota?: string; /** Só nos investimentos: o tipo, para a distribuição. */ grupo?: GrupoDeInvestimento };

export type Composicao = {
  bens: ItemComposicao[];
  contas: ItemComposicao[];
  investimentos: ItemComposicao[];
  empresas: ItemComposicao[];
  dividas: ItemComposicao[];
};

const maiorPrimeiro = (a: ItemComposicao, b: ItemComposicao) => b.valor - a.valor || a.nome.localeCompare(b.nome, "pt-BR");

/**
 * Contas que formam o saldo de hoje (ou o previsto), para o mesmo balão (pedido do dono em
 * 28/12/2026). As zeradas aparecem também: a pessoa quer ver cada conta.
 */
export const itensDasContas = <C extends { nome: string; instituicao: string | null; saldo_atual: number; saldo_previsto: number }>(
  contas: C[],
  campo: "saldo_atual" | "saldo_previsto",
): ItemComposicao[] =>
  contas.map((c) => ({ nome: c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome, valor: Number(c[campo]) })).sort(maiorPrimeiro);

export async function carregarComposicao(
  supabase: Awaited<ReturnType<typeof createClient>>,
  hoje: string,
  rendaFixa: RendaFixa,
): Promise<Composicao> {
  const [bensR, avaliacoesR, dividasR, saldosDividasR, contasR, saldosContasR, ativosR, operacoesR, cotacoesR, empresasR, imoveis] =
    await Promise.all([
      supabase.from("bens").select("id, nome, tipo, empresa_id, data_saida"),
      supabase.from("avaliacoes_bens").select("bem_id, data, valor"),
      supabase.from("dividas").select("id, nome, data_quitacao"),
      supabase.rpc("saldos_das_dividas", { p_hoje: hoje }),
      supabase.from("contas_financeiras").select("id, exclusiva_investimento, fora_do_saldo, data_saldo_inicial, empresa_id"),
      supabase.rpc("saldos_contas", { p_data_atual: hoje, p_data_prevista: hoje }),
      // Só os investimentos da pessoa: os da empresa ficam fora (R24).
      supabase.from("ativos").select("id, codigo, nome, tipo").is("empresa_id", null),
      supabase.from("operacoes_ativos").select("ativo_id, tipo, data, quantidade, preco, custos, valor, criado_em"),
      supabase.from("cotacoes_ativos").select("ativo_id, data, preco"),
      supabase.from("empresas").select("id, nome, capital_social, participacao, data_saida"),
      carregarImoveis(supabase),
    ]);

  const valorDoBem = (id: string) =>
    valorNaData(
      (avaliacoesR.data ?? []).filter((a) => a.bem_id === id).map((a) => ({ data: a.data, valor: Number(a.valor) })),
      hoje,
    )?.valor ?? 0;
  const bensAtivos = (bensR.data ?? []).filter((b) => contaNaData(b.data_saida, hoje));
  // Bens materiais: tudo menos participação em empresa (que vai para Empresas).
  const bens = bensAtivos
    .filter((b) => b.tipo !== "participacao")
    .map((b) => ({ nome: b.nome, valor: valorDoBem(b.id) }))
    .filter((b) => b.valor !== 0);

  // Empresas: capital social × participação; sem capital, o valor da participação informado.
  const empresasTodas = empresasR.data ?? [];
  const comCapital = new Set(empresasTodas.filter((e) => e.capital_social !== null).map((e) => e.id));
  const empresas = [
    ...empresasTodas
      .filter((e) => e.capital_social !== null && contaNaData(e.data_saida, hoje))
      .map((e) => ({
        nome: e.nome,
        valor: valorDaParte(Number(e.capital_social), Number(e.participacao)),
        nota: `${formatarPercentual(Number(e.participacao))} do capital`,
      })),
    ...bensAtivos
      .filter((b) => b.tipo === "participacao" && !(b.empresa_id && comCapital.has(b.empresa_id)))
      .map((b) => ({ nome: b.nome, valor: valorDoBem(b.id), nota: "valor informado" })),
  ].filter((e) => e.valor !== 0);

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
      return { nome: a.codigo, valor: p.quantidade > 0 ? (p.valorAtual ?? 0) : 0, grupo: (ehCripto(a) ? "cripto" : "renda_variavel") as GrupoDeInvestimento };
    })
    .filter((a) => a.valor !== 0);
  const titulos = rendaFixa.titulos
    .map((t) => ({ nome: t.nome, valor: t.situacao.get(hoje)?.valor ?? 0, nota: ehEmDolar(t) ? formatarDolar(t.situacao.get(hoje)?.dolar?.valor ?? 0) : t.tipo === "fundo" ? "fundo" : "renda fixa", grupo: (ehEmDolar(t) ? "dolar" : t.tipo === TIPO_PREVIDENCIA ? "previdencia" : "renda_fixa") as GrupoDeInvestimento }))
    .filter((t) => t.valor !== 0);

  // Investimento em imóveis da pessoa, pelo que foi investido no que ainda não foi vendido.
  const obras = imoveis
    .filter((i) => !i.empresa_id && i.apuracao.emAberto > 0)
    .map((i) => ({ nome: i.nome, valor: i.apuracao.emAberto, nota: "investimento em imóvel, pelo valor investido", grupo: "imoveis" as const }));

  return {
    bens: bens.sort(maiorPrimeiro),
    contas: contas.sort(maiorPrimeiro),
    investimentos: [...ativos, ...titulos, ...obras].sort(maiorPrimeiro),
    empresas: empresas.sort(maiorPrimeiro),
    dividas: dividas.sort(maiorPrimeiro),
  };
}
