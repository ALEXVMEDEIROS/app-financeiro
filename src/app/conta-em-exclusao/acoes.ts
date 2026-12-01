"use server";

import { redirect } from "next/navigation";
import { enviarEmail, htmlSimples } from "@/lib/email";
import { origemDoPedido } from "@/lib/origem";
import { createClient } from "@/lib/supabase/server";

/** Desiste da exclusão: a conta volta ao normal e a pessoa recebe um aviso. */
export async function cancelarExclusao(): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/entrar");

  const { error } = await supabase.rpc("cancelar_exclusao_conta");
  if (error) {
    console.error("cancelar_exclusao_conta", error.code, error.message);
    redirect("/conta-em-exclusao?erro=1");
  }

  const email = String(claims.claims.email ?? "");
  if (email) {
    const origem = await origemDoPedido();
    await enviarEmail({
      para: email,
      assunto: "Exclusão da sua conta no Sobra Vida cancelada",
      texto: `A exclusão da sua conta no Sobra Vida foi cancelada. A conta e os dados continuam como estavam.\n\n${origem}/painel`,
      html: htmlSimples(
        "Exclusão cancelada",
        ["A exclusão da sua conta no Sobra Vida foi cancelada. A conta e os dados continuam como estavam."],
        { texto: "Abrir o Sobra Vida", url: `${origem}/painel` },
      ),
    });
  }
  redirect("/painel");
}
