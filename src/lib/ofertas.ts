// Autorização opcional para receber novidades e ofertas por e-mail (LGPD, consentimento).
// Só enviar para quem está autorizado: aceitou e não retirou depois.

export type PerfilOfertas = { ofertas_aceitas_em: string | null; ofertas_retiradas_em: string | null };

export function autorizouOfertas(perfil: PerfilOfertas | null | undefined): boolean {
  return Boolean(perfil?.ofertas_aceitas_em) && !perfil?.ofertas_retiradas_em;
}
