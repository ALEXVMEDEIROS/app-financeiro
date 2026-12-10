// Leitura da renda fixa (R14, etapa 3) para as telas: títulos, movimentos, índices do
// Banco Central e a situação de cada título nas datas pedidas.

import { carregarIndices } from "./indices-bcb";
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
  /** Situação em cada data pedida. */
  situacao: Map<string, SituacaoTitulo>;
};

export type RendaFixa = {
  titulos: TituloCarregado[];
  /** Soma dos valores na data. */
  total: (data: string) => number;
  /** Algum índice não pôde ser buscado. */
  semIndice: boolean;
  erro: boolean;
};

/** Títulos com a situação nas datas pedidas (hoje sempre entra). */
export async function carregarRendaFixa(supabase: Cliente, datas: string[], hoje: string): Promise<RendaFixa> {
  const [titulosR, movimentosR] = await Promise.all([
    supabase.from("titulos_renda_fixa").select("id, tipo, nome, indexador, taxa, vencimento, conta_id, plano").order("nome"),
    supabase.from("movimentos_renda_fixa").select("titulo_id, tipo, data, valor, investido, resgate_total, criado_em"),
  ]);
  if (titulosR.error || movimentosR.error) return { titulos: [], total: () => 0, semIndice: false, erro: true };
  const movimentos = (movimentosR.data ?? []) as (Movimento & { titulo_id: string })[];
  const titulos = titulosR.data ?? [];
  const usados = new Set(titulos.filter((t) => movimentos.some((m) => m.titulo_id === t.id)).map((t) => t.indexador));
  const indices = await carregarIndices(usados, primeiraData(movimentos), hoje);
  const todas = [...new Set([...datas, hoje])];
  const carregados = titulos.map((t) => ({
    ...t,
    taxa: Number(t.taxa),
    situacao: evoluir(t, movimentos.filter((m) => m.titulo_id === t.id), indices, todas),
  }));
  return {
    titulos: carregados,
    total: (data) => Math.round(carregados.reduce((s, t) => s + (t.situacao.get(data)?.valor ?? 0), 0) * 100) / 100,
    semIndice: carregados.some((t) => t.situacao.get(hoje)?.semIndice),
    erro: false,
  };
}
