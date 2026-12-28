// Leitura da renda fixa (R14, etapa 3) para as telas: títulos, movimentos, índices do
// Banco Central e a situação de cada título nas datas pedidas.

import { ehEmDolar, evoluirEmDolar, type SituacaoDolar } from "./dolar";
import { carregarDolar, carregarIndices } from "./indices-bcb";
import { evoluir, primeiraData, type Movimento, type SituacaoTitulo } from "./renda-fixa";
import type { createClient } from "./supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type TituloCarregado = {
  id: string;
  tipo: string;
  nome: string;
  indexador: string;
  taxa: number;
  vencimento: string | null;
  conta_id: string | null;
  /** Previdência: pgbl ou vgbl. */
  plano: string | null;
  /** USD: investimento em dólar (a situação já vem em reais, com o quadro em dólar em "dolar"). */
  moeda: string;
  instituicao: string | null;
  /** Da empresa (R24): fora dos totais da pessoa. */
  empresa_id: string | null;
  /** Situação em cada data pedida, em reais. */
  situacao: Map<string, SituacaoTitulo & { dolar?: SituacaoDolar }>;
};

export type RendaFixa = {
  /** Só os da pessoa. */
  titulos: TituloCarregado[];
  /** Os das empresas dela, à parte. */
  dasEmpresas: TituloCarregado[];
  /** Soma dos valores da pessoa na data. */
  total: (data: string) => number;
  /** Algum índice não pôde ser buscado. */
  semIndice: boolean;
  erro: boolean;
};

/** Títulos com a situação nas datas pedidas (hoje sempre entra). */
export async function carregarRendaFixa(supabase: Cliente, datas: string[], hoje: string): Promise<RendaFixa> {
  const [titulosR, movimentosR] = await Promise.all([
    supabase.from("titulos_renda_fixa").select("id, tipo, nome, indexador, taxa, vencimento, conta_id, plano, moeda, instituicao, empresa_id").order("nome"),
    supabase.from("movimentos_renda_fixa").select("titulo_id, tipo, data, valor, investido, resgate_total, criado_em, cotacao, cotacao_compra"),
  ]);
  if (titulosR.error || movimentosR.error) return { titulos: [], dasEmpresas: [], total: () => 0, semIndice: false, erro: true };
  const movimentos = (movimentosR.data ?? []) as (Movimento & { titulo_id: string })[];
  const titulos = titulosR.data ?? [];
  const usados = new Set(titulos.filter((t) => !ehEmDolar(t) && movimentos.some((m) => m.titulo_id === t.id)).map((t) => t.indexador));
  const emDolar = new Set(titulos.filter(ehEmDolar).map((t) => t.id));
  const [indices, ptax] = await Promise.all([
    carregarIndices(usados, primeiraData(movimentos), hoje),
    carregarDolar(primeiraData(movimentos.filter((m) => emDolar.has(m.titulo_id))), hoje),
  ]);
  const todas = [...new Set([...datas, hoje])];
  const carregados = titulos.map((t): TituloCarregado => {
    const seus = movimentos.filter((m) => m.titulo_id === t.id);
    return {
      ...t,
      taxa: Number(t.taxa),
      situacao: ehEmDolar(t) ? evoluirEmDolar(t, seus, ptax, todas) : evoluir(t, seus, indices, todas),
    };
  });
  const pessoais = carregados.filter((t) => !t.empresa_id);
  return {
    titulos: pessoais,
    dasEmpresas: carregados.filter((t) => t.empresa_id),
    total: (data) => Math.round(pessoais.reduce((s, t) => s + (t.situacao.get(data)?.valor ?? 0), 0) * 100) / 100,
    semIndice: carregados.some((t) => t.situacao.get(hoje)?.semIndice),
    erro: false,
  };
}
