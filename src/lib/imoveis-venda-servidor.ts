// Leitura dos imóveis para venda, com os gastos e a apuração de cada um.

import { apurar, type Apuracao, type Gasto } from "./imoveis-venda";
import type { createClient } from "./supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type ImovelCarregado = {
  id: string;
  nome: string;
  empresa_id: string | null;
  data_venda: string | null;
  valor_venda: number | null;
  valor_previsto: number | null;
  apuracao: Apuracao;
};

const POR_PAGINA = 1000; // limite de linhas por consulta da API

/** Todos os gastos (uma obra pode ter centenas; a API devolve no máximo mil por vez). */
async function todosOsGastos(supabase: Cliente): Promise<(Gasto & { imovel_id: string })[]> {
  const linhas: (Gasto & { imovel_id: string })[] = [];
  for (let inicio = 0; ; inicio += POR_PAGINA) {
    const { data, error } = await supabase
      .from("gastos_imoveis")
      .select("id, imovel_id, etapa, data, valor")
      .order("id")
      .range(inicio, inicio + POR_PAGINA - 1);
    if (error) throw new Error(`gastos_imoveis: ${error.code}`);
    linhas.push(...(data ?? []));
    if ((data ?? []).length < POR_PAGINA) return linhas;
  }
}

export async function carregarImoveis(supabase: Cliente): Promise<ImovelCarregado[]> {
  const { data, error } = await supabase
    .from("imoveis_venda")
    .select("id, nome, empresa_id, data_venda, valor_venda, valor_previsto")
    .order("nome");
  if (error) throw new Error(`imoveis_venda: ${error.code}`);
  if (!data?.length) return [];
  const gastos = await todosOsGastos(supabase);
  return data.map((i) => ({ ...i, apuracao: apurar(gastos.filter((g) => g.imovel_id === i.id), i) }));
}
