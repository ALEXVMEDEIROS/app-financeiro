// Investimentos que são das empresas da pessoa (R24): nunca entram nos totais nem no patrimônio
// dela. Aqui eles são reunidos por empresa, para aparecer em destaque e à parte.

import { ehEmDolar, caminhoDoTitulo, formatarDolar, nomeDoTipoExterior } from "./dolar";
import { calcularPosicao, nomeDoTipoAtivo, type Operacao } from "./investimentos";
import { textoDasUnidades, type ImovelCarregado } from "./imoveis-venda-servidor";
import { nomeDoTipoRendaFixa } from "./renda-fixa";
import type { TituloCarregado } from "./renda-fixa-servidor";
import type { createClient } from "./supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type ItemDaEmpresa = { id: string; nome: string; tipo: string; href: string; valor: number; nota?: string };
export type InvestimentosDaEmpresa = {
  id: string;
  nome: string;
  /** Com saldo hoje, do maior para o menor. Imóvel entra pelo que foi investido no que ainda não foi vendido. */
  itens: ItemDaEmpresa[];
  /** Sem saldo: vendidos, resgatados ou ainda sem aplicação. Não somam. */
  semSaldo: ItemDaEmpresa[];
  total: number;
};

/** Só as empresas que têm algum investimento cadastrado. */
export async function carregarInvestimentosDasEmpresas(
  supabase: Cliente,
  hoje: string,
  dados: { titulos: TituloCarregado[]; imoveis: ImovelCarregado[] },
): Promise<InvestimentosDaEmpresa[]> {
  const [empresasR, ativosR] = await Promise.all([
    supabase.from("empresas").select("id, nome").order("nome"),
    supabase.from("ativos").select("id, codigo, nome, tipo, empresa_id").not("empresa_id", "is", null),
  ]);
  const ativos = ativosR.data ?? [];
  const ids = ativos.map((a) => a.id);
  const [operacoesR, cotacoesR] = ids.length
    ? await Promise.all([
        supabase.from("operacoes_ativos").select("ativo_id, tipo, data, quantidade, preco, custos, valor, criado_em").in("ativo_id", ids),
        supabase.from("cotacoes_ativos").select("ativo_id, data, preco").in("ativo_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const todos: (ItemDaEmpresa & { empresa: string | null })[] = [
    ...ativos.map((a) => {
      const p = calcularPosicao(
        (operacoesR.data ?? []).filter((o) => o.ativo_id === a.id) as Operacao[],
        (cotacoesR.data ?? []).filter((c) => c.ativo_id === a.id),
      );
      return {
        id: a.id,
        nome: a.codigo,
        tipo: nomeDoTipoAtivo(a.tipo),
        href: `/patrimonio/investimentos/${a.id}`,
        valor: p.quantidade > 0 ? (p.valorAtual ?? 0) : 0,
        empresa: a.empresa_id,
      };
    }),
    ...dados.titulos.map((t) => {
      const s = t.situacao.get(hoje);
      return {
        id: t.id,
        nome: t.nome,
        tipo: ehEmDolar(t) ? nomeDoTipoExterior(t.tipo) : nomeDoTipoRendaFixa(t.tipo),
        href: caminhoDoTitulo(t),
        valor: s?.valor ?? 0,
        nota: s?.dolar ? formatarDolar(s.dolar.valor) : undefined,
        empresa: t.empresa_id,
      };
    }),
    ...dados.imoveis.map((i) => ({
      id: i.id,
      nome: i.nome,
      tipo: "Investimento em imóvel",
      href: `/patrimonio/investimentos/imoveis/${i.id}`,
      valor: i.apuracao.emAberto,
      nota: i.apuracao.vendido ? "vendido" : [i.apuracao.unidadesVendidas ? "investido no que falta vender" : "investido até agora", textoDasUnidades(i)].filter(Boolean).join(" · "),
      empresa: i.empresa_id,
    })),
  ];
  return (empresasR.data ?? [])
    .map((e) => {
      const seus = todos
        .filter((x) => x.empresa === e.id)
        .map((x): ItemDaEmpresa => ({ id: x.id, nome: x.nome, tipo: x.tipo, href: x.href, valor: x.valor, nota: x.nota }))
        .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, "pt-BR"));
      const itens = seus.filter((x) => x.valor !== 0);
      return {
        id: e.id,
        nome: e.nome,
        itens,
        semSaldo: seus.filter((x) => x.valor === 0),
        total: Math.round(itens.reduce((s, x) => s + x.valor * 100, 0)) / 100,
      };
    })
    .filter((e) => e.itens.length + e.semSaldo.length > 0);
}
