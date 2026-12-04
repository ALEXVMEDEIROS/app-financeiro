// Metas por conta (R19): quanto do valor desejado o saldo de hoje da conta já cobre.
// Calculado na hora a partir do saldo, então depósitos e receitas sobem o percentual
// e retiradas o reduzem. Contas cuidam em centavos para não somar erro de arredondamento.

export type ProgressoMeta = {
  /** Percentual atingido, com 1 casa (pode passar de 100). Nunca negativo. */
  atingido: number;
  /** Percentual que falta, com 1 casa (0 quando a meta foi atingida). */
  falta: number;
  /** Quanto falta em reais (0 quando a meta foi atingida). */
  faltaValor: number;
  /** Largura da barra, de 0 a 100. */
  barra: number;
  concluida: boolean;
};

export function progressoDaMeta(saldo: number, meta: number): ProgressoMeta {
  const s = Math.max(0, Math.round(saldo * 100));
  const m = Math.round(meta * 100);
  if (m <= 0) return { atingido: 0, falta: 100, faltaValor: 0, barra: 0, concluida: false };
  // Arredonda para baixo: só mostra 100% quando o valor foi mesmo alcançado.
  const atingido = Math.floor((s / m) * 1000) / 10;
  const concluida = s >= m;
  const faltaValor = concluida ? 0 : (m - s) / 100;
  const falta = concluida ? 0 : Math.round((100 - atingido) * 10) / 10;
  return { atingido, falta, faltaValor, barra: Math.min(100, atingido), concluida };
}

/** Nome que aparece na meta: o propósito, ou o nome da conta se não houver propósito. */
export function nomeDaMeta(conta: { nome: string; proposito?: string | null }): string {
  return conta.proposito?.trim() || conta.nome;
}
