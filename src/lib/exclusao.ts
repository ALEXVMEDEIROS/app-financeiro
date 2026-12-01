// Pedido de exclusão da conta (LGPD; F5, sessões 16 e 17).
// A conta é apagada de vez PRAZO_EXCLUSAO_DIAS depois do pedido; até lá a
// pessoa pode desistir. Decidido com o dono em 30/11/2026.

export const PRAZO_EXCLUSAO_DIAS = 30;
const DIA_MS = 24 * 60 * 60 * 1000;

/** Quando a conta será apagada, a partir da data/hora do pedido (ISO). */
export function dataDaExclusao(pedidaEm: string): Date {
  return new Date(new Date(pedidaEm).getTime() + PRAZO_EXCLUSAO_DIAS * DIA_MS);
}

/** Dias que faltam para a exclusão (arredondado para cima; nunca negativo). */
export function diasRestantes(pedidaEm: string, agora: Date = new Date()): number {
  const falta = dataDaExclusao(pedidaEm).getTime() - agora.getTime();
  return Math.max(0, Math.ceil(falta / DIA_MS));
}

/** "31/12/2026", no fuso de Brasília. */
export function dataBrasilia(d: Date): string {
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/** O texto digitado confirma o e-mail da conta? (sem diferença de maiúsculas e espaços) */
export function confirmaEmail(digitado: string, email: string): boolean {
  const limpo = (s: string) => s.trim().toLowerCase();
  return email.trim() !== "" && limpo(digitado) === limpo(email);
}
