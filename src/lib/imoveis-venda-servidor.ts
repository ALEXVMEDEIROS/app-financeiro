// Leitura dos imóveis para venda, com os gastos e a apuração de cada um.

import { apurar, type Apuracao, type Gasto, type Venda } from "./imoveis-venda";
import type { createClient } from "./supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type ImovelCarregado = {
  id: string;
  nome: string;
  empresa_id: string | null;
  unidades: number;
  apuracao: Apuracao;
};

const POR_PAGINA = 1000; // limite de linhas por consulta da API

type Pagina<T> = PromiseLike<{ data: T[] | null; error: { code: string } | null }>;

/** Lê tudo, de mil em mil (uma obra pode ter centenas de pagamentos). */
export async function lerTudo<T>(consulta: (de: number, ate: number) => Pagina<T>): Promise<T[]> {
  const linhas: T[] = [];
  for (let inicio = 0; ; inicio += POR_PAGINA) {
    const { data, error } = await consulta(inicio, inicio + POR_PAGINA - 1);
    if (error) throw new Error(`imoveis: ${error.code}`);
    linhas.push(...(data ?? []));
    if ((data ?? []).length < POR_PAGINA) return linhas;
  }
}

export async function carregarImoveis(supabase: Cliente): Promise<ImovelCarregado[]> {
  const { data, error } = await supabase
    .from("imoveis_venda")
    .select("id, nome, empresa_id, unidades, saldo_inicial, data_saldo_inicial, valor_previsto")
    .order("nome");
  if (error) throw new Error(`imoveis_venda: ${error.code}`);
  if (!data?.length) return [];
  const [gastos, vendas] = await Promise.all([
    lerTudo<Gasto & { imovel_id: string }>((de, ate) =>
      supabase.from("gastos_imoveis").select("id, imovel_id, etapa, data, valor, venda_id").order("id").range(de, ate),
    ),
    lerTudo<Venda & { imovel_id: string }>((de, ate) =>
      supabase.from("vendas_imoveis").select("id, imovel_id, data, valor, unidades").order("id").range(de, ate),
    ),
  ]);
  return data.map((i) => ({
    id: i.id,
    nome: i.nome,
    empresa_id: i.empresa_id,
    unidades: i.unidades,
    apuracao: apurar(i, gastos.filter((g) => g.imovel_id === i.id), vendas.filter((v) => v.imovel_id === i.id)),
  }));
}

/** "2 de 4 unidades vendidas"; vazio se for uma só. */
export const textoDasUnidades = (i: ImovelCarregado) =>
  i.unidades > 1 ? `${i.apuracao.unidadesVendidas} de ${i.unidades} unidades vendidas` : "";
