import type { EmailOtpType } from "@supabase/supabase-js";

/** Tipos de link que os e-mails do Sobra Vida enviam (cadastro, senha, troca de e-mail). */
const TIPOS_ACEITOS = ["email", "signup", "recovery", "email_change"] as const satisfies readonly EmailOtpType[];
export type TipoLinkEmail = (typeof TIPOS_ACEITOS)[number];

/** Devolve o tipo do link se for um dos aceitos; qualquer outro valor é recusado. */
export function tipoDoLink(valor: string | null): TipoLinkEmail | null {
  return TIPOS_ACEITOS.find((t) => t === valor) ?? null;
}

/** Para onde levar a pessoa depois de validar o link. */
export function destinoDoLink(tipo: TipoLinkEmail | null, proxima: string): string {
  if (tipo === "recovery") return "/nova-senha";
  if (tipo === "email_change") return "/painel?aviso=email-trocado";
  return proxima;
}
