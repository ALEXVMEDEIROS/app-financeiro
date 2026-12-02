import { createHash } from "node:crypto";
import { headers } from "next/headers";
import type { createClient } from "@/lib/supabase/server";

// Limite de tentativas de entrar, cadastrar e recuperar senha (sessão F5-21).
// A conta fica no banco (função registrar_tentativa); aqui só montamos as chaves,
// que vão como resumo SHA-256: o banco nunca recebe o IP nem o e-mail.

export type AcaoLimitada = "entrar" | "cadastrar" | "recuperar";

export const MENSAGEM_LIMITE: Record<AcaoLimitada, string> = {
  entrar: "Muitas tentativas de entrar em pouco tempo. Espere 15 minutos e tente de novo.",
  cadastrar: "Muitos cadastros feitos desta conexão em pouco tempo. Espere uma hora e tente de novo.",
  recuperar: "Muitos pedidos de nova senha em pouco tempo. Espere uma hora e tente de novo.",
};

const resumo = (texto: string) => createHash("sha256").update(texto).digest("hex");

/** Chaves da tentativa: [IP] ou [IP, e-mail + IP], já resumidas. */
export function chavesDaTentativa(acao: AcaoLimitada, ip: string, email?: string): string[] {
  const chaves = [resumo(`${acao}|ip|${ip}`)];
  if (email) chaves.push(resumo(`${acao}|email-ip|${email.trim().toLowerCase()}|${ip}`));
  return chaves;
}

/** Primeiro endereço de x-forwarded-for (na Vercel, o IP de quem acessou). */
export function ipDoPedido(encaminhado: string | null, real: string | null): string {
  const primeiro = encaminhado?.split(",")[0]?.trim();
  return primeiro || real?.trim() || "desconhecido";
}

/**
 * Registra a tentativa e diz se ela pode seguir. Se o banco falhar, deixa seguir
 * (o Supabase ainda tem os limites dele) e registra o erro no log.
 */
export async function permitirTentativa(
  supabase: Awaited<ReturnType<typeof createClient>>,
  acao: AcaoLimitada,
  email?: string,
): Promise<boolean> {
  const h = await headers();
  const ip = ipDoPedido(h.get("x-forwarded-for"), h.get("x-real-ip"));
  const { data, error } = await supabase.rpc("registrar_tentativa", {
    p_acao: acao,
    p_chaves: chavesDaTentativa(acao, ip, email),
  });
  if (error) {
    console.error("registrar_tentativa", error.code, error.message);
    return true;
  }
  return data !== false;
}
