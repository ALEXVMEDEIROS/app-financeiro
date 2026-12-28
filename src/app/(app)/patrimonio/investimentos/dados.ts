import type { EmpresaDona } from "@/components/de-quem";
import type { GrupoDeOpcoes } from "@/components/ui/campos";
import type { createClient } from "@/lib/supabase/server";

// Leituras comuns às telas da carteira (R14).

type Cliente = Awaited<ReturnType<typeof createClient>>;

/** Contas ativas para escolher (corretora do ativo e conta da receita do provento). */
export async function carregarContas(supabase: Cliente): Promise<GrupoDeOpcoes[]> {
  const { data } = await supabase.from("contas_financeiras").select("id, instituicao, nome").eq("ativa", true);
  const opcoes = (data ?? [])
    .map((c) => ({ valor: c.id, rotulo: c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  return [{ grupo: "", opcoes }];
}

/** Empresas da pessoa (R24), com as contas de cada uma, para o campo "De quem é". */
export async function carregarEmpresasDonas(supabase: Cliente): Promise<EmpresaDona[]> {
  const [empresas, contas] = await Promise.all([
    supabase.from("empresas").select("id, nome").order("nome"),
    supabase.from("contas_financeiras").select("id, empresa_id").not("empresa_id", "is", null),
  ]);
  return (empresas.data ?? []).map((e) => ({ ...e, contas: (contas.data ?? []).filter((c) => c.empresa_id === e.id).map((c) => c.id) }));
}

/** Categorias de receita, por grupo; sugere a primeira com "invest", "dividend" ou "rendimento" no nome. */
export async function carregarCategoriasDeReceita(supabase: Cliente): Promise<{ categorias: GrupoDeOpcoes[]; sugerida?: string }> {
  const [grupos, categorias] = await Promise.all([
    supabase.from("grupos").select("id, nome, ordem").eq("ativo", true).eq("natureza", "receita").order("ordem"),
    supabase.from("categorias").select("id, nome, grupo_id").eq("ativa", true).order("nome"),
  ]);
  const lista = (grupos.data ?? [])
    .map((g) => ({
      grupo: g.nome,
      opcoes: (categorias.data ?? []).filter((c) => c.grupo_id === g.id).map((c) => ({ valor: c.id, rotulo: c.nome })),
    }))
    .filter((g) => g.opcoes.length > 0);
  const sugerida = lista.flatMap((g) => g.opcoes).find((o) => /invest|dividend|rendimento|provento/i.test(o.rotulo))?.valor;
  return { categorias: lista, sugerida };
}

/** Categorias de despesa, por grupo; sugere a primeira com "previd" no nome (contribuição à previdência). */
export async function carregarCategoriasDeDespesa(supabase: Cliente): Promise<{ categorias: GrupoDeOpcoes[]; sugerida?: string }> {
  const [grupos, categorias] = await Promise.all([
    supabase.from("grupos").select("id, nome, ordem").eq("ativo", true).eq("natureza", "despesa").order("ordem"),
    supabase.from("categorias").select("id, nome, grupo_id").eq("ativa", true).order("nome"),
  ]);
  const lista = (grupos.data ?? [])
    .map((g) => ({
      grupo: g.nome,
      opcoes: (categorias.data ?? []).filter((c) => c.grupo_id === g.id).map((c) => ({ valor: c.id, rotulo: c.nome })),
    }))
    .filter((g) => g.opcoes.length > 0);
  const sugerida = lista.flatMap((g) => g.opcoes).find((o) => /previd/i.test(o.rotulo))?.valor;
  return { categorias: lista, sugerida };
}
