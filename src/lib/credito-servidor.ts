// Análise dos juros das dívidas em prestações (R23), no servidor: junta os dados
// da dívida com a média de mercado do Banco Central.

import { analisarJuros, dataContratoEstimada, tipoCredito, type AnaliseJuros } from "./credito";
import type { createClient } from "./supabase/server";
import { mediaDeMercado, type MediaDeMercado } from "./taxas-bcb";

export const COLUNAS_JUROS_CONTRATO =
  "id, nome, valor_divida, prestacoes_total, prestacao_inicial, valor_prestacao, primeiro_vencimento, tipo_credito, data_contrato, taxa_contrato, taxa_contrato_periodo, data_quitacao";

export type DividaParaAnalise = {
  id: string;
  nome: string;
  valor_divida: number | null;
  prestacoes_total: number | null;
  prestacao_inicial: number | null;
  valor_prestacao: number | null;
  primeiro_vencimento: string | null;
  tipo_credito: string | null;
  data_contrato: string | null;
  taxa_contrato: number | null;
  taxa_contrato_periodo: string | null;
  data_quitacao?: string | null;
};

export type AnaliseDaDivida = AnaliseJuros & {
  id: string;
  nome: string;
  tipo: ReturnType<typeof tipoCredito>;
  dataContrato: string | null;
  dataEstimada: boolean;
  mediaUltimoDisponivel: boolean;
  /** true quando há tipo de crédito, mas o Banco Central não respondeu. */
  semResposta: boolean;
};

/** Análise de uma dívida em prestações (null se não for em prestações). */
export async function analisarDivida(d: DividaParaAnalise): Promise<AnaliseDaDivida | null> {
  if (!d.prestacoes_total || !d.valor_prestacao || !d.primeiro_vencimento || !d.prestacao_inicial) return null;
  const tipo = tipoCredito(d.tipo_credito);
  const dataContrato = d.data_contrato ?? dataContratoEstimada(d.primeiro_vencimento, d.prestacao_inicial);
  let media: MediaDeMercado | null = null;
  if (tipo) media = await mediaDeMercado(tipo.serie, dataContrato);
  const analise = analisarJuros({
    valorDivida: d.valor_divida == null ? null : Number(d.valor_divida),
    valorPrestacao: Number(d.valor_prestacao),
    total: d.prestacoes_total,
    taxaContrato: d.taxa_contrato == null ? null : Number(d.taxa_contrato),
    taxaContratoPeriodo: d.taxa_contrato_periodo === "ano" ? "ano" : d.taxa_contrato_periodo === "mes" ? "mes" : null,
    media: media ? { taxaAa: media.taxaAa, mes: media.mes } : null,
  });
  return {
    ...analise,
    id: d.id,
    nome: d.nome,
    tipo,
    dataContrato,
    dataEstimada: !d.data_contrato,
    mediaUltimoDisponivel: media?.ultimoDisponivel ?? false,
    semResposta: Boolean(tipo) && !media,
  };
}

/** Análises de todas as dívidas em prestações ainda não quitadas do usuário. */
export async function analisarDividasAtivas(supabase: Awaited<ReturnType<typeof createClient>>, hoje: string): Promise<AnaliseDaDivida[]> {
  const { data } = await supabase.from("dividas").select(COLUNAS_JUROS_CONTRATO).not("prestacoes_total", "is", null).order("nome");
  const ativas = (data ?? []).filter((d) => !d.data_quitacao || d.data_quitacao > hoje);
  const todas = await Promise.all(ativas.map((d) => analisarDivida(d as DividaParaAnalise)));
  return todas.filter((a): a is AnaliseDaDivida => a != null);
}
