// Crédito consciente — "Meus juros estão justos?" (R23).
// Funções puras: taxa de juros do contrato pela tabela Price, conversões entre
// taxa mensal e anual, e a comparação com a taxa média de mercado do Banco Central.
// É uma análise preliminar: o app nunca afirma que um contrato é abusivo.

import { dataValida, somarMeses } from "./datas";

/**
 * Tipos de crédito (só pessoa física) e a série do Banco Central (SGS) de cada um.
 * Todas são "taxa média de juros das novas operações", em % ao ano, mensais.
 * Conferidas em 08/12/2026 em dadosabertos.bcb.gov.br.
 */
export const TIPOS_CREDITO = [
  { valor: "veiculos", rotulo: "Financiamento de veículo", serie: 20749, media: "aquisição de veículos" },
  { valor: "consignado_inss", rotulo: "Consignado do INSS (aposentado ou pensionista)", serie: 20746, media: "consignado para aposentados e pensionistas do INSS" },
  { valor: "consignado", rotulo: "Outro consignado (servidor, empresa privada)", serie: 20747, media: "crédito pessoal consignado (total)" },
  { valor: "pessoal", rotulo: "Empréstimo pessoal (não consignado)", serie: 20742, media: "crédito pessoal não consignado" },
  { valor: "cartao_parcelado", rotulo: "Parcelamento da fatura do cartão", serie: 22023, media: "cartão de crédito parcelado" },
  { valor: "imobiliario", rotulo: "Financiamento imobiliário", serie: 20774, media: "financiamento imobiliário (total)" },
  { valor: "outro", rotulo: "Outro crédito pessoal", serie: 20740, media: "crédito livre para pessoa física (média geral)" },
] as const;

export type TipoCredito = (typeof TIPOS_CREDITO)[number]["valor"];
export const tipoCredito = (valor: string | null | undefined) => TIPOS_CREDITO.find((t) => t.valor === valor);

/** Acima de quantas vezes a média o app mostra o alerta (referência usada nos tribunais; não é limite legal). */
export const LIMITE_ALERTA = 1.5;

/** Taxa anual equivalente a uma mensal (em fração: 0,02 = 2%). */
export const anualDeMensal = (i: number) => (1 + i) ** 12 - 1;
/** Taxa mensal equivalente a uma anual (em fração). */
export const mensalDeAnual = (a: number) => (1 + a) ** (1 / 12) - 1;

/**
 * Taxa de juros mensal (fração) de um contrato pela tabela Price: valor financiado,
 * prestação fixa e número de prestações, a primeira um mês depois do contrato.
 * 0 se as prestações somam o valor financiado ou menos; null se os dados não servem
 * ou se a taxa passaria de 100% ao mês.
 */
export function taxaPrice(valorFinanciado: number, prestacao: number, n: number): number | null {
  if (!(valorFinanciado > 0) || !(prestacao > 0) || !Number.isInteger(n) || n < 1) return null;
  if (prestacao * n <= valorFinanciado + 0.005) return 0;
  // Valor presente das prestações à taxa i (cai conforme i sobe).
  const vp = (i: number) => (prestacao * (1 - (1 + i) ** -n)) / i;
  let baixo = 1e-9;
  let alto = 1;
  if (vp(alto) > valorFinanciado) return null;
  for (let k = 0; k < 200 && alto - baixo > 1e-12; k++) {
    const meio = (baixo + alto) / 2;
    if (vp(meio) > valorFinanciado) baixo = meio;
    else alto = meio;
  }
  return (baixo + alto) / 2;
}

/**
 * Data do contrato estimada pelas prestações: a prestação nº k vence k meses depois.
 * Ex.: a 31ª vence em 10/03/2027 → contrato em 10/08/2024.
 */
export const dataContratoEstimada = (vencimento: string, numero: number) => somarMeses(vencimento, -numero);

/** Lê uma taxa em % digitada ("1,99", "25.5", "2,5%"); null se vazia ou inválida. */
export function lerTaxa(texto: string): number | null {
  const t = texto.replace(/%/g, "").replace(/\s/g, "").replace(",", ".");
  if (t === "" || !/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null;
}

export type ErrosJurosContrato = { tipo_credito?: string; data_contrato?: string; taxa_contrato?: string };
export type JurosContrato = {
  tipoCredito: TipoCredito | null;
  dataContrato: string | null;
  taxaContrato: number | null;
  taxaContratoPeriodo: "mes" | "ano" | null;
};

/** Valida os campos opcionais para comparar os juros (todos podem ficar em branco). */
export function validarJurosContrato(
  campos: { tipo: string; data: string; taxa: string; periodo: string },
  hoje: string,
): { erros: ErrosJurosContrato; dados?: JurosContrato } {
  const erros: ErrosJurosContrato = {};
  const tipo = campos.tipo.trim();
  if (tipo && !tipoCredito(tipo)) erros.tipo_credito = "Escolha um tipo de crédito da lista.";
  const data = campos.data.trim();
  if (data && (!dataValida(data) || data < "2000-01-01")) erros.data_contrato = "Informe uma data válida.";
  else if (data && data > hoje) erros.data_contrato = "A data do contrato não pode ser futura.";
  const textoTaxa = campos.taxa.trim();
  const taxa = textoTaxa ? lerTaxa(textoTaxa) : null;
  const periodo = campos.periodo === "ano" ? "ano" : "mes";
  if (textoTaxa && (taxa == null || taxa <= 0)) erros.taxa_contrato = "Informe a taxa em %, como 1,99.";
  else if (taxa != null && (taxa >= 10000 || (periodo === "mes" && taxa > 100)))
    erros.taxa_contrato = periodo === "mes" ? "Confira a taxa: passa de 100% ao mês." : "Confira a taxa: valor alto demais.";
  if (Object.keys(erros).length > 0) return { erros };
  return {
    erros,
    dados: {
      tipoCredito: (tipo || null) as TipoCredito | null,
      dataContrato: data || null,
      taxaContrato: taxa,
      taxaContratoPeriodo: taxa != null ? periodo : null,
    },
  };
}

export type AnaliseJuros = {
  /** Taxa calculada pelas prestações (fração), ao mês e ao ano. */
  calculada: { mes: number; ano: number } | null;
  /** Taxa do contrato informada pelo usuário (fração), ao mês e ao ano. */
  contrato: { mes: number; ano: number } | null;
  /** A que entra na comparação: a do contrato, se informada; senão, a calculada. */
  base: "contrato" | "calculada" | null;
  /** Média de mercado (fração ao ano) e o mês dela (AAAA-MM-01). */
  media: { ano: number; mes: string } | null;
  /** Quantas vezes a taxa base está da média. */
  vezes: number | null;
  alerta: boolean;
};

/** Junta as taxas e a média numa análise (sem média, não há comparação). */
export function analisarJuros(entrada: {
  valorDivida: number | null;
  valorPrestacao: number;
  total: number;
  taxaContrato: number | null;
  taxaContratoPeriodo: "mes" | "ano" | null;
  media: { taxaAa: number; mes: string } | null;
}): AnaliseJuros {
  const iCalc = entrada.valorDivida != null ? taxaPrice(entrada.valorDivida, entrada.valorPrestacao, entrada.total) : null;
  const calculada = iCalc == null ? null : { mes: iCalc, ano: anualDeMensal(iCalc) };
  let contrato: AnaliseJuros["contrato"] = null;
  if (entrada.taxaContrato != null && entrada.taxaContrato > 0) {
    const f = entrada.taxaContrato / 100;
    contrato = entrada.taxaContratoPeriodo === "ano" ? { mes: mensalDeAnual(f), ano: f } : { mes: f, ano: anualDeMensal(f) };
  }
  const base = contrato ? "contrato" : calculada ? "calculada" : null;
  const media = entrada.media && entrada.media.taxaAa > 0 ? { ano: entrada.media.taxaAa / 100, mes: entrada.media.mes } : null;
  const taxaBase = base === "contrato" ? contrato!.ano : base === "calculada" ? calculada!.ano : null;
  const vezes = taxaBase != null && media ? taxaBase / media.ano : null;
  return { calculada, contrato, base, media, vezes, alerta: vezes != null && vezes > LIMITE_ALERTA };
}

/** "1,87%" a partir de uma fração (0,0187). */
export function formatarTaxa(fracao: number, casas = 2): string {
  return `${(fracao * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
}

/** "2,1" vezes. */
export const formatarVezes = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
