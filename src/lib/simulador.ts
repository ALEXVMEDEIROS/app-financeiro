// Crédito consciente — "Cabe no meu bolso?" (R15): simulador de financiamento.
// Funções puras: tabela Price ou SAC, IOF de pessoa física, CET e a avaliação da
// parcela contra a renda e a sobra média do mês. É simulação, não oferta de crédito.

import { somarMeses } from "./datas";

/**
 * IOF sobre operações de crédito de pessoa física (Decreto 6.306/2007, art. 7º):
 * 0,0082% ao dia sobre cada parcela de amortização, contados até 365 dias, mais a
 * alíquota adicional de 0,38% sobre o valor total. Conferido em 08/12/2026.
 * Financiamento habitacional não tem IOF (alíquota zero).
 */
export const IOF_PF = { diaria: 0.000082, limiteDias: 365, adicional: 0.0038, conferidoEm: "2026-12-08" } as const;

/** Limite de comprometimento da renda com prestações (referência usada por bancos). */
export const LIMITE_RENDA = 0.3;

export type Sistema = "price" | "sac";

export type EntradaSimulacao = {
  valorBem: number;
  entrada: number;
  prazo: number;
  /** Taxa de juros em fração ao mês (0,0149 = 1,49% a.m.). */
  taxaMes: number;
  sistema: Sistema;
  /** Data da simulação (o dinheiro é liberado nela) e vencimento da 1ª parcela. */
  hoje: string;
  primeiroVencimento: string;
  tarifas: number;
  seguro: number;
  /** Tarifas e seguro entram no financiamento (senão, pagos à vista). */
  custosFinanciados: boolean;
  /** Calcula o IOF e o inclui no financiamento. */
  comIof: boolean;
};

export type LinhaTabela = { numero: number; vencimento: string; parcela: number; juros: number; amortizacao: number; saldo: number };

export type ResultadoSimulacao = {
  /** Valor financiado: bem − entrada + custos financiados + IOF. */
  valorFinanciado: number;
  iof: number;
  tabela: LinhaTabela[];
  primeiraParcela: number;
  ultimaParcela: number;
  totalParcelas: number;
  totalJuros: number;
  /** Tarifas + seguro + IOF. */
  totalCustos: number;
  /** Tudo o que sai do bolso: entrada + parcelas + custos pagos à vista. */
  totalPago: number;
  /** CET (fração) ao mês e ao ano, aproximado em meses. */
  cet: { mes: number; ano: number } | null;
};

const arred = (v: number) => Math.round(v * 100) / 100;

/** Dias corridos entre duas datas ISO. */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}

/** Fração do valor financiado amortizada em cada parcela (soma 1). */
function fracoesDeAmortizacao(sistema: Sistema, taxaMes: number, prazo: number): number[] {
  if (sistema === "sac" || taxaMes === 0) return Array.from({ length: prazo }, () => 1 / prazo);
  const fator = taxaMes / (1 - (1 + taxaMes) ** -prazo);
  return Array.from({ length: prazo }, (_, k) => fator * (1 + taxaMes) ** -(prazo - k));
}

/** Tabela de amortização de um valor já definido. A última parcela acerta os centavos. */
export function tabelaDeAmortizacao(valor: number, taxaMes: number, prazo: number, sistema: Sistema, primeiroVencimento: string): LinhaTabela[] {
  const linhas: LinhaTabela[] = [];
  let saldo = Math.round(valor * 100);
  const parcelaPrice = taxaMes === 0 ? valor / prazo : (valor * taxaMes) / (1 - (1 + taxaMes) ** -prazo);
  const amortSac = Math.round((valor / prazo) * 100);
  for (let k = 1; k <= prazo; k++) {
    const juros = Math.round(saldo * taxaMes);
    let amort = sistema === "sac" ? amortSac : Math.round(parcelaPrice * 100) - juros;
    if (k === prazo || amort > saldo) amort = saldo;
    saldo -= amort;
    linhas.push({ numero: k, vencimento: somarMeses(primeiroVencimento, k - 1), parcela: (juros + amort) / 100, juros: juros / 100, amortizacao: amort / 100, saldo: saldo / 100 });
  }
  return linhas;
}

/**
 * IOF como fração do valor financiado: adicional + diária × dias de cada amortização.
 * Como as frações de amortização não dependem do valor, o IOF financiado sai direto:
 * valor = base ÷ (1 − fração).
 */
export function fracaoIof(sistema: Sistema, taxaMes: number, prazo: number, hoje: string, primeiroVencimento: string): number {
  const fr = fracoesDeAmortizacao(sistema, taxaMes, prazo);
  let soma = IOF_PF.adicional;
  fr.forEach((a, k) => {
    const dias = Math.max(0, Math.min(IOF_PF.limiteDias, diasEntre(hoje, somarMeses(primeiroVencimento, k))));
    soma += a * IOF_PF.diaria * dias;
  });
  return soma;
}

/** Taxa mensal (fração) que iguala o valor recebido ao valor presente das parcelas; null se não houver. */
export function taxaInterna(recebido: number, parcelas: number[]): number | null {
  if (!(recebido > 0) || parcelas.length === 0) return null;
  const vp = (i: number) => parcelas.reduce((s, p, k) => s + p / (1 + i) ** (k + 1), 0);
  if (vp(0) <= recebido) return 0;
  let baixo = 0;
  let alto = 1;
  if (vp(alto) > recebido) return null;
  for (let k = 0; k < 200 && alto - baixo > 1e-12; k++) {
    const meio = (baixo + alto) / 2;
    if (vp(meio) > recebido) baixo = meio;
    else alto = meio;
  }
  return (baixo + alto) / 2;
}

/** Simulação completa. null se faltarem dados ou não houver o que financiar. */
export function simular(e: EntradaSimulacao): ResultadoSimulacao | null {
  if (!(e.valorBem > 0) || e.entrada < 0 || !Number.isInteger(e.prazo) || e.prazo < 1 || e.taxaMes < 0) return null;
  const custos = arred(e.tarifas + e.seguro);
  const base = e.valorBem - e.entrada + (e.custosFinanciados ? custos : 0);
  if (!(base > 0)) return null;
  const f = e.comIof ? fracaoIof(e.sistema, e.taxaMes, e.prazo, e.hoje, e.primeiroVencimento) : 0;
  const valorFinanciado = arred(base / (1 - f));
  const iof = arred(valorFinanciado - base);
  const tabela = tabelaDeAmortizacao(valorFinanciado, e.taxaMes, e.prazo, e.sistema, e.primeiroVencimento);
  const cent = (v: number) => Math.round(v * 100);
  const totalParcelas = tabela.reduce((s, l) => s + cent(l.parcela), 0) / 100;
  const totalJuros = tabela.reduce((s, l) => s + cent(l.juros), 0) / 100;
  const custosAVista = e.custosFinanciados ? 0 : custos;
  // CET: o que o usuário de fato recebe (o bem menos a entrada, menos o que pagou à vista) × parcelas.
  const recebido = e.valorBem - e.entrada - custosAVista;
  const iCet = taxaInterna(recebido, tabela.map((l) => l.parcela));
  return {
    valorFinanciado,
    iof,
    tabela,
    primeiraParcela: tabela[0].parcela,
    ultimaParcela: tabela[tabela.length - 1].parcela,
    totalParcelas,
    totalJuros,
    totalCustos: arred(custos + iof),
    totalPago: arred(e.entrada + totalParcelas + custosAVista),
    cet: iCet == null ? null : { mes: iCet, ano: (1 + iCet) ** 12 - 1 },
  };
}

export type Orcamento = {
  /** Médias mensais dos últimos meses completos (visão caixa). */
  receitaMedia: number;
  sobraMedia: number;
  meses: number;
  /** Soma das prestações das dívidas em prestações em andamento. */
  prestacoesAtuais: number;
};

export type AvaliacaoBolso = {
  /** (prestações atuais + nova) ÷ receita média; null sem receita. */
  comprometimento: number | null;
  acimaDoLimite: boolean;
  /** Nova parcela ÷ sobra média; null se não sobra nada em média. */
  usoDaSobra: number | null;
  /** Sobra média depois da nova parcela. */
  sobraDepois: number;
  semDados: boolean;
};

/** A parcela (a maior, no SAC é a primeira) cabe na renda e na sobra? */
export function avaliarBolso(parcela: number, o: Orcamento): AvaliacaoBolso {
  const semDados = o.meses === 0 || o.receitaMedia <= 0;
  const comprometimento = o.receitaMedia > 0 ? (o.prestacoesAtuais + parcela) / o.receitaMedia : null;
  return {
    comprometimento,
    acimaDoLimite: comprometimento != null && comprometimento > LIMITE_RENDA,
    usoDaSobra: o.sobraMedia > 0 ? parcela / o.sobraMedia : null,
    sobraDepois: arred(o.sobraMedia - parcela),
    semDados,
  };
}
