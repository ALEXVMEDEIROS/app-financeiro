import { createHash } from "node:crypto";

// Registro de acesso por 6 meses (Marco Civil, art. 15). O proxy chama
// registrar_acesso uma vez por conta, IP e dia; este cookie evita chamar o banco
// a cada página. Ele guarda só o dia e um resumo (não dá para ler a conta nem o IP).

export const COOKIE_ACESSO = "sv_acesso";

/** Valor do cookie: "AAAA-MM-DD.<16 caracteres do resumo de conta + IP>". */
export function marcaDeAcesso(dia: string, usuario: string, ip: string): string {
  return `${dia}.${createHash("sha256").update(`${usuario}|${ip}`).digest("hex").slice(0, 16)}`;
}

/** IP aceito para o registro (v4 ou v6); "desconhecido" e lixo ficam de fora. */
export function ipValido(ip: string): boolean {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || (/^[0-9a-f:]+$/i.test(ip) && ip.includes(":"));
}
