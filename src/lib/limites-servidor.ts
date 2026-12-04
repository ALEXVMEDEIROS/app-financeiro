import { createClient } from "@/lib/supabase/server";
import { totaisDoMes, usoDoLimite, type LinhaResultado, type TipoLimite, type UsoDoLimite } from "./limites";

export type LimiteDoMes = {
  id: string;
  categoria_id: string;
  categoria: string;
  grupo: string;
  tipo: TipoLimite;
  valor: number;
  uso: UsoDoLimite;
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Limites do usuário com o uso no mês de `data` (AAAA-MM-DD). `resultado` pode vir
 * pronto (o painel já busca resultado_mensal do ano); senão, é buscado aqui.
 */
export async function limitesDoMes(
  supabase: Supabase,
  data: string,
  resultado?: LinhaResultado[],
  categoria?: string,
): Promise<LimiteDoMes[]> {
  const ano = Number(data.slice(0, 4));
  const mes = Number(data.slice(5, 7));
  let consulta = supabase.from("limites_gastos").select("id, categoria_id, tipo, valor");
  if (categoria) consulta = consulta.eq("categoria_id", categoria);
  const { data: limites } = await consulta;
  if (!limites?.length) return [];

  const [linhas, categorias, grupos] = await Promise.all([
    resultado
      ? Promise.resolve(resultado)
      : supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "previsto" }).then((r) => (r.data ?? []) as LinhaResultado[]),
    supabase.from("categorias").select("id, nome, grupo_id").in("id", limites.map((l) => l.categoria_id)),
    supabase.from("grupos").select("id, nome").eq("natureza", "despesa"),
  ]);
  const totais = totaisDoMes(linhas, mes);
  const grupoPorId = new Map((grupos.data ?? []).map((g) => [g.id, g]));
  const catPorId = new Map((categorias.data ?? []).map((c) => [c.id, c]));

  return limites
    .flatMap((l) => {
      const c = catPorId.get(l.categoria_id);
      if (!c) return [];
      const g = grupoPorId.get(c.grupo_id);
      const tipo = l.tipo as TipoLimite;
      const valor = Number(l.valor);
      return [{
        id: l.id,
        categoria_id: l.categoria_id,
        categoria: c.nome,
        grupo: g?.nome ?? "",
        tipo,
        valor,
        uso: usoDoLimite({ tipo, valor }, totais.gastoDe(l.categoria_id), totais.receitas),
      }];
    })
    .sort((a, b) => b.uso.usado - a.uso.usado || a.categoria.localeCompare(b.categoria, "pt-BR"));
}
