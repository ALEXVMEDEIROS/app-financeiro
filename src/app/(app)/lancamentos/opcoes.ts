import { createClient } from "@/lib/supabase/server";
import type { CategoriaOpcao, Donos, Opcao } from "./novo/form-lancamento";

type Cliente = Awaited<ReturnType<typeof createClient>>;

/**
 * Donos possíveis de um lançamento (R24, etapa 3): a pessoa (pelo nome do perfil) e as empresas
 * ativas. Sem empresa, nada: o formulário nem mostra o campo "De quem é".
 */
export async function donosDoFormulario(supabase: Cliente, manter?: string | null): Promise<Donos | undefined> {
  const [{ data: empresas }, { data: login }] = await Promise.all([
    supabase.from("empresas").select("id, nome, data_saida").order("nome"),
    supabase.auth.getClaims(),
  ]);
  const ativas = (empresas ?? []).filter((e) => !e.data_saida || e.id === manter).map((e) => ({ id: e.id, nome: e.nome }));
  if (!ativas.length) return undefined;
  const id = login?.claims?.sub;
  const { data: perfil } = id ? await supabase.from("perfis").select("nome").eq("id", id).maybeSingle() : { data: null };
  return { pessoal: perfil?.nome?.trim() ?? "", empresas: ativas };
}

/**
 * Listas de escolha do formulário de lançamento (contas, categorias, centros,
 * formas e pessoas), só com o que está ativo. Na edição, `manter` inclui as
 * contas e a categoria já usadas, mesmo que tenham sido desativadas depois.
 */
export async function opcoesDoFormulario(manter: { contas?: string[]; categoria?: string; dono?: string | null } = {}) {
  const supabase = await createClient();
  const contasMantidas = (manter.contas ?? []).filter(Boolean);
  const ativasOu = (ids: string[]) => (ids.length ? `ativa.eq.true,id.in.(${ids.join(",")})` : "ativa.eq.true");

  const [contas, grupos, categorias, centros, formas, pessoas, donos] = await Promise.all([
    supabase.from("contas_financeiras").select("id, instituicao, nome, empresa_id, empresas(nome)").or(ativasOu(contasMantidas)),
    supabase.from("grupos").select("id, nome, natureza, ordem, ativo"),
    supabase
      .from("categorias")
      .select("id, nome, grupo_id")
      .or(ativasOu(manter.categoria ? [manter.categoria] : [])),
    supabase.from("centros_custo").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("formas_pagamento").select("id, nome").eq("ativa", true).order("nome"),
    supabase.from("pessoas").select("nome").eq("ativa", true).order("nome").limit(500),
    donosDoFormulario(supabase, manter.dono),
  ]);

  const listaContas: Opcao[] = (contas.data ?? [])
    .map((c) => ({ id: c.id, rotulo: c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome, empresa: c.empresas?.nome ?? null, empresaId: c.empresa_id }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));

  const gruposPorId = new Map((grupos.data ?? []).map((g) => [g.id, g]));
  const listaCategorias: CategoriaOpcao[] = (categorias.data ?? [])
    .flatMap((c) => {
      const g = gruposPorId.get(c.grupo_id);
      // Categoria de grupo desativado só fica se for a do lançamento em edição.
      return g && (g.ativo || c.id === manter.categoria)
        ? [{ id: c.id, nome: c.nome, grupo: g.nome, natureza: g.natureza as "receita" | "despesa", ordem: g.ordem }]
        : [];
    })
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));

  return {
    contas: listaContas,
    categorias: listaCategorias,
    centros: (centros.data ?? []).map((c) => ({ id: c.id, rotulo: c.nome })),
    formas: (formas.data ?? []).map((f) => ({ id: f.id, rotulo: f.nome })),
    pessoas: [...new Set((pessoas.data ?? []).map((p) => p.nome))],
    donos,
  };
}
