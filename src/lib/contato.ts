// Canal de atendimento do Sobra Vida: o mesmo dos termos e da política de privacidade (src/lib/termos.ts).
export const CONTATO = "contato@sobravida.com.br";

/** Link que abre o programa de e-mail da pessoa, já com o destinatário e o assunto. */
export function linkEmail(assunto: string) {
  return `mailto:${CONTATO}?subject=${encodeURIComponent(assunto)}`;
}
