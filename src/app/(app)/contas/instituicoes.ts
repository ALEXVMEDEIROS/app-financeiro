import { createClient } from "@/lib/supabase/server";

/** Instituições já usadas nas contas do usuário, para sugerir no formulário. */
export async function instituicoesDoUsuario(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("contas_financeiras").select("instituicao").not("instituicao", "is", null);
  const nomes = new Map<string, string>();
  for (const linha of data ?? []) {
    const nome = linha.instituicao?.trim();
    if (nome && !nomes.has(nome.toLowerCase())) nomes.set(nome.toLowerCase(), nome);
  }
  return [...nomes.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Empresas da pessoa ainda ativas (R24), para o campo "De quem é a conta". */
export async function empresasDoUsuario(): Promise<{ id: string; nome: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("empresas").select("id, nome").is("data_saida", null).order("nome");
  return data ?? [];
}

/** Nome da pessoa no perfil, para a opção pessoal do campo "De quem é a conta" (vazio se não tiver). */
export async function nomeDaPessoa(): Promise<string> {
  const supabase = await createClient();
  const { data: login } = await supabase.auth.getClaims();
  const id = login?.claims?.sub;
  if (!id) return "";
  const { data } = await supabase.from("perfis").select("nome").eq("id", id).maybeSingle();
  return data?.nome?.trim() ?? "";
}
