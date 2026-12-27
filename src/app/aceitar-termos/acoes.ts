"use server";

import { redirect } from "next/navigation";
import { destinoSeguro } from "@/components/campo";
import { createClient } from "@/lib/supabase/server";
import { TERMOS_VERSAO } from "@/lib/termos";

export type EstadoAceite = { erro?: string; mensagem?: string; ofertas?: boolean };

/** Grava o aceite da versão atual dos termos (data dada pelo banco) e segue para o app. */
export async function aceitarTermos(_anterior: EstadoAceite, formData: FormData): Promise<EstadoAceite> {
  const ofertas = formData.get("ofertas") === "sim"; // opcional: novidades e ofertas por e-mail
  if (formData.get("aceite") !== "sim") {
    return { ofertas, erro: "Para continuar, marque que leu e aceita os Termos de uso e a Política de privacidade." };
  }
  const supabase = await createClient();
  // Só liga: deixar desmarcado não retira uma autorização dada antes (isso é em Configurações).
  if (ofertas) {
    const { error } = await supabase.rpc("definir_ofertas", { p_aceita: true });
    if (error) {
      console.error("definir_ofertas", error.code, error.message);
      if (error.code === "42501") redirect("/entrar");
      return { ofertas, mensagem: "Não foi possível gravar a sua escolha agora. Tente de novo em alguns instantes." };
    }
  }
  const { error } = await supabase.rpc("aceitar_termos", { p_versao: TERMOS_VERSAO });
  if (error) {
    console.error("aceitar_termos", error.code, error.message);
    if (error.code === "42501") redirect("/entrar");
    return { ofertas, mensagem: "Não foi possível gravar o aceite agora. Tente de novo em alguns instantes." };
  }
  redirect(destinoSeguro(String(formData.get("proxima") ?? "")));
}
