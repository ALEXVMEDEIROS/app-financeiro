import { diasNoMes } from "./datas";
import { formatarNumero } from "./dinheiro";

// Contas fixas (R21): uma categoria de despesa com valor e dia de vencimento
// todo mês. O banco cria as despesas de cada mês (gerar_meses_conta_fixa); aqui
// ficam só as contas que a tela precisa.

const pad = (n: number) => String(n).padStart(2, "0");

/** Vencimento num mês ("AAAA-MM"): o dia escolhido, ou o último dia de um mês mais curto. */
export function vencimentoNoMes(mes: string, dia: number): string {
  const [a, m] = mes.split("-").map(Number);
  return `${a}-${pad(m)}-${pad(Math.min(dia, diasNoMes(a, m)))}`;
}

/**
 * Primeiro mês sugerido ("AAAA-MM"): o mês atual se o vencimento ainda não
 * passou; senão, o próximo (a conta deste mês provavelmente já foi lançada).
 */
export function primeiroMesSugerido(hoje: string, dia: number): string {
  const mes = hoje.slice(0, 7);
  if (vencimentoNoMes(mes, dia) >= hoje) return mes;
  const [a, m] = mes.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${pad(m + 1)}`;
}

/** Dia do vencimento digitado: inteiro de 1 a 31, ou null. */
export function lerDia(texto: string): number | null {
  const t = texto.trim();
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 31 ? n : null;
}

/** Mês "AAAA-MM" válido, ou null. */
export function lerMes(texto: string): string | null {
  const t = texto.trim();
  if (!/^\d{4}-\d{2}$/.test(t)) return null;
  const m = Number(t.slice(5));
  const a = Number(t.slice(0, 4));
  return m >= 1 && m <= 12 && a >= 2000 && a <= 2100 ? t : null;
}

/** "R$ 1.500,00 todo dia 10" (dia 29 a 31 avisa do mês mais curto). */
export function descricaoDaFixa(valor: number, dia: number): string {
  const base = `R$ ${formatarNumero(valor)} todo dia ${dia}`;
  return dia >= 29 ? `${base} (ou no último dia do mês)` : base;
}
