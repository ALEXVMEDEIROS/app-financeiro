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

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "mar/2027" a partir de "2027-03". */
export function mesCurto(mes: string): string {
  return `${MESES_CURTOS[Number(mes.slice(5, 7)) - 1]}/${mes.slice(0, 4)}`;
}

/** Último mês ("AAAA-MM") de uma conta fixa que dura N meses a partir de "AAAA-MM". */
export function ultimoMes(inicio: string, meses: number): string {
  const [a, m] = inicio.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses - 1;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** Quantidade de meses digitada: vazio = sem fim (null); senão inteiro de 1 a 600. */
export function lerMeses(texto: string): { meses: number | null } | { erro: string } {
  const t = texto.trim();
  if (!t) return { meses: null };
  if (!/^\d{1,3}$/.test(t) || Number(t) < 1 || Number(t) > 600) {
    return { erro: "Informe de 1 a 600 meses, ou deixe vazio para todo mês." };
  }
  return { meses: Number(t) };
}

/** "10 meses, de mar/2027 a dez/2027" ou "1 mês, em mar/2027". */
export function descricaoDosMeses(inicio: string, meses: number): string {
  if (meses === 1) return `1 mês, em ${mesCurto(inicio)}`;
  return `${meses} meses, de ${mesCurto(inicio)} a ${mesCurto(ultimoMes(inicio, meses))}`;
}
