"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Marca as boas-vindas como vistas (concluídas ou puladas) e leva ao painel.
// Só grava se ainda estiver vazio: rever a tela pelo menu não muda a data.
export async function concluirBoasVindas(): Promise<void> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect("/entrar?proxima=/boas-vindas");

  await supabase
    .from("perfis")
    .update({ boas_vindas_em: new Date().toISOString() })
    .eq("id", usuarioId)
    .is("boas_vindas_em", null);

  redirect("/painel");
}
