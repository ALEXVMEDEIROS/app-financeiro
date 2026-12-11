// "Pensando no futuro" (R18): leituras do servidor usadas pela calculadora e pelo Painel.

import { somarMeses } from "./datas";
import type { PlanoSalvo } from "./futuro";
import { comRendaFixa, serieDoPatrimonio } from "./patrimonio";
import { serieDeMeses, ultimosMeses, type LinhaResultado } from "./relatorios";
import { carregarRendaFixa } from "./renda-fixa-servidor";
import type { createClient } from "./supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type DadosDoApp = {
  investimentos: number;
  contasInvestimento: number;
  reservas: number;
  sobraMedia: number;
  mesesDaSobra: number;
};

/** O "já tem" que o app sugere: investimentos + saldo das contas de investimento. */
export const jaTemDoApp = (d: Pick<DadosDoApp, "investimentos" | "contasInvestimento">) =>
  Math.round((d.investimentos + d.contasInvestimento) * 100) / 100;

/** Investimentos, contas de investimento, reservas e (se pedido) a sobra média dos últimos 6 meses. */
export async function carregarDadosDoFuturo(supabase: Cliente, hoje: string, comSobra = true): Promise<DadosDoApp> {
  const meses = comSobra ? ultimosMeses(somarMeses(hoje, -1), 6) : [];
  const anos = [...new Set(meses.map((m) => m.ano))];
  const [patrimonioR, saldosR, contasR, ...resultados] = await Promise.all([
    supabase.rpc("patrimonio_mensal", { p_meses: 1, p_hoje: hoje }),
    supabase.rpc("saldos_contas", { p_data_atual: hoje, p_data_prevista: hoje }),
    supabase.from("contas_financeiras").select("id, exclusiva_investimento, fora_do_saldo, empresa_id"),
    ...anos.map((ano) => supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "caixa" })),
  ]);

  // Investimentos de hoje: carteira (ações, FII, ETF) + renda fixa e previdência.
  const bruta = serieDoPatrimonio(patrimonioR.data ?? []);
  const rendaFixa = await carregarRendaFixa(supabase, bruta.map((m) => m.data), hoje);
  const investimentos = bruta.length ? comRendaFixa(bruta, rendaFixa.total).at(-1)!.investimentos : 0;

  // Contas de investimento (corretora) e reservas, fora a conta exclusiva de um investimento.
  const marcas = new Map((contasR.data ?? []).map((c) => [c.id, c]));
  const soma = (f: (c: { tipo: string; conta_id: string }) => boolean) =>
    Math.round(
      (saldosR.data ?? [])
        .filter((c) => c.ativa && !marcas.get(c.conta_id)?.exclusiva_investimento && !marcas.get(c.conta_id)?.empresa_id && f(c))
        .reduce((s, c) => s + Math.round(Number(c.saldo_atual) * 100), 0),
    ) / 100;
  const contasInvestimento = soma((c) => c.tipo === "corretora");
  const reservas = soma((c) => c.tipo !== "corretora" && Boolean(marcas.get(c.conta_id)?.fora_do_saldo));

  // Sobra média dos últimos 6 meses completos (visão caixa), só dos meses com movimento.
  const porAno = Object.fromEntries(anos.map((ano, i) => [ano, (resultados[i].data ?? []) as LinhaResultado[]]));
  const comMovimento = serieDeMeses(meses, porAno).filter((m) => m.receitas > 0 || m.despesas > 0);
  const n = comMovimento.length;
  const sobraMedia = n ? Math.round(comMovimento.reduce((s, m) => s + Math.round(m.resultado * 100), 0) / n) / 100 : 0;

  return { investimentos, contasInvestimento, reservas, sobraMedia, mesesDaSobra: n };
}

/** O plano salvo da pessoa, ou null. */
export async function carregarPlano(supabase: Cliente): Promise<PlanoSalvo | null> {
  const { data } = await supabase.from("planos_futuro").select("*").maybeSingle();
  if (!data) return null;
  return {
    idadeAtual: data.idade_atual,
    idadeParar: data.idade_parar,
    idadeFim: data.idade_fim,
    rendaDesejada: Number(data.renda_desejada),
    outraRenda: Number(data.outra_renda),
    jaTem: Number(data.ja_tem),
    jaTemApp: Number(data.ja_tem_app),
    aporteMensal: Number(data.aporte_mensal),
    taxaRealAa: Number(data.taxa_real),
    cenario: data.cenario,
    salvoEm: data.salvo_em,
  };
}
