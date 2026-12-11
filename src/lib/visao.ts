// Visão "Pessoal" ou de uma empresa (Minhas empresas, R24, etapa 2).
// Cada lançamento é de quem é a conta. No endereço: ?empresa=<id>; sem ele, a visão é a pessoal.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/tipos";

type Cliente = SupabaseClient<Database>;
export type EmpresaDaVisao = { id: string; nome: string };
export type Visao = { empresa: EmpresaDaVisao | null; empresas: EmpresaDaVisao[] };

// Sem nenhuma conta na visão, o filtro precisa de um id que nunca existe.
const NENHUMA = "00000000-0000-0000-0000-000000000000";

/** Lê a visão do endereço; empresa desconhecida (ou de outra pessoa) volta para a pessoal. */
export async function lerVisao(supabase: Cliente, empresaId: string | undefined): Promise<Visao> {
  const { data } = await supabase.from("empresas").select("id, nome").order("nome");
  const empresas = data ?? [];
  return { empresa: empresas.find((e) => e.id === empresaId) ?? null, empresas };
}

/** Parâmetro das funções do banco: nulo = pessoal. */
export const pEmpresa = (v: Visao) => (v.empresa ? { p_empresa: v.empresa.id } : {});

/** Ids das contas da visão (todas, inclusive desativadas e reservas). */
export async function contasDaVisao(supabase: Cliente, v: Visao): Promise<string[]> {
  const consulta = supabase.from("contas_financeiras").select("id");
  const { data } = await (v.empresa ? consulta.eq("empresa_id", v.empresa.id) : consulta.is("empresa_id", null));
  const ids = (data ?? []).map((c) => c.id);
  return ids.length ? ids : [NENHUMA];
}

/** Filtro .or() para lançamentos que saem de ou entram numa conta da visão (transferências incluídas). */
export const tocaAsContas = (ids: string[]) => `conta_id.in.(${ids.join(",")}),conta_destino_id.in.(${ids.join(",")})`;

/** Monta o endereço da mesma página em outra visão, mantendo os outros parâmetros. */
export function enderecoNaVisao(base: string, params: Record<string, string | undefined>, empresaId: string | null) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== "empresa") q.set(k, v);
  if (empresaId) q.set("empresa", empresaId);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
