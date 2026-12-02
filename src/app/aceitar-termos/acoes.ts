"use server";

import { redirect } from "next/navigation";
import { destinoSeguro } from "@/components/campo";
import { createClient } from "@/lib/supabase/server";
import { TERMOS_VERSAO } from "@/lib/termos";

export type EstadoAceite = { erro?: string; mensagem?: string };

/** Grava o aceite da versão atual dos termos (data dada pelo banco) e segue para o app. */
export async function aceitarTermos(_anterior: EstadoAceite, formData: FormData): Promise<EstadoAceite> {
  if (formData.get("aceite") !== "sim") {
    return { erro: "Para continuar, marque que leu e aceita os Termos de uso e a Política de privacidade." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("aceitar_termos", { p_versao: TERMOS_VERSAO });
  if (error) {
    console.error("aceitar_termos", error.code, error.message);
    if (error.code === "42501") redirect("/entrar");
    return { mensagem: "Não foi possível gravar o aceite agora. Tente de novo em alguns instantes." };
  }
  redirect(destinoSeguro(String(formData.get("proxima") ?? "")));
}
