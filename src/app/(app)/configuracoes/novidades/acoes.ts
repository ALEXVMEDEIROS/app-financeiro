"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EstadoOfertas = { mensagem?: string };

/** Liga ou desliga a autorização da própria conta; a data é dada pelo banco. */
export async function definirOfertas(_anterior: EstadoOfertas, formData: FormData): Promise<EstadoOfertas> {
  const escolha = formData.get("ofertas");
  if (escolha !== "sim" && escolha !== "nao") return { mensagem: "Escolha inválida. Atualize a página e tente de novo." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { mensagem: "Sua sessão expirou. Entre de novo." };

  const { error } = await supabase.rpc("definir_ofertas", { p_aceita: escolha === "sim" });
  if (error) {
    console.error("definir_ofertas", error.code, error.message);
    return { mensagem: "Não foi possível gravar a sua escolha agora. Tente de novo em alguns instantes." };
  }
  revalidatePath("/configuracoes/novidades");
  return {};
}
