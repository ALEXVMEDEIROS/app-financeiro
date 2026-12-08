import type { GrupoDeOpcoes } from "@/components/ui/campos";
import type { createClient } from "@/lib/supabase/server";

// Contas e categorias de despesa para as prestações da dívida (R22).

export type OpcoesPrestacoes = {
  contas: GrupoDeOpcoes[];
  categorias: GrupoDeOpcoes[];
  /** Categoria sugerida: a primeira com "financiamento" ou "empréstimo" no nome. */
  sugerida?: string;
};

export async function carregarOpcoesPrestacoes(supabase: Awaited<ReturnType<typeof createClient>>): Promise<OpcoesPrestacoes> {
  const [contas, grupos, categorias] = await Promise.all([
    supabase.from("contas_financeiras").select("id, instituicao, nome").eq("ativa", true),
    supabase.from("grupos").select("id, nome, natureza, ordem").eq("ativo", true).eq("natureza", "despesa").order("ordem"),
    supabase.from("categorias").select("id, nome, grupo_id").eq("ativa", true).order("nome"),
  ]);
  const listaContas = (contas.data ?? [])
    .map((c) => ({ valor: c.id, rotulo: c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  const gruposCategorias = (grupos.data ?? [])
    .map((g) => ({
      grupo: g.nome,
      opcoes: (categorias.data ?? []).filter((c) => c.grupo_id === g.id).map((c) => ({ valor: c.id, rotulo: c.nome })),
    }))
    .filter((g) => g.opcoes.length > 0);
  const sugerida = gruposCategorias.flatMap((g) => g.opcoes).find((o) => /financiamento|empr[eé]stimo/i.test(o.rotulo))?.valor;
  return { contas: [{ grupo: "", opcoes: listaContas }], categorias: gruposCategorias, sugerida };
}
