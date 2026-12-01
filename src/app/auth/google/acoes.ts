"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { destinoSeguro } from "@/components/campo";
import { createClient } from "@/lib/supabase/server";

/**
 * Leva a pessoa para a tela de login do Google. Na volta, o Google manda para
 * /auth/confirmar com um código, que vira a sessão de login (o mesmo caminho dos
 * links de e-mail). Serve para entrar e para criar conta: se o e-mail ainda não
 * tem conta, o Supabase cria, e o banco monta o plano de contas padrão.
 */
export async function entrarComGoogle(formData: FormData): Promise<void> {
  const proxima = destinoSeguro(String(formData.get("proxima") ?? ""));
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocolo = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  if (!host) redirect("/entrar?google=erro");
  const retorno = `${protocolo}://${host}/auth/confirmar?origem=google&proxima=${encodeURIComponent(proxima)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: retorno,
      // Deixa escolher a conta Google quando há mais de uma no navegador.
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) {
    console.error("entrarComGoogle", error?.message);
    redirect("/entrar?google=erro");
  }
  redirect(data.url);
}
