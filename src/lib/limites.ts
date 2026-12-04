// Limites de gastos por categoria (R20). O mês é o do vencimento (visão "previsto"
// de resultado_mensal): uma despesa lançada no mês conta, paga ou em aberto.
// Contas em centavos para não somar erro de arredondamento.

export type TipoLimite = "valor" | "percentual";
export type Limite = { categoria_id: string; tipo: TipoLimite; valor: number };

/** A partir de quanto do limite o app avisa. */
export const ALERTA = 80;

export type NivelLimite = "ok" | "alerta" | "estourado" | "sem-receita";

export type UsoDoLimite = {
  /** Limite do mês em reais (no percentual, acompanha as receitas). */
  limite: number;
  gasto: number;
  /** Percentual usado, com 1 casa, arredondado para baixo (pode passar de 100). */
  usado: number;
  /** Quanto ainda pode gastar (0 se passou). */
  resta: number;
  /** Quanto passou do limite (0 se não passou). */
  excesso: number;
  /** Largura da barra, de 0 a 100. */
  barra: number;
  nivel: NivelLimite;
};

const c = (v: number) => Math.round(v * 100);

/** Limite do mês em reais: fixo, ou % das receitas do mês. */
export function limiteDoMes(limite: Pick<Limite, "tipo" | "valor">, receitasDoMes: number): number {
  if (limite.tipo === "valor") return c(limite.valor) / 100;
  return Math.round((c(Math.max(0, receitasDoMes)) * limite.valor) / 100) / 100;
}

export function usoDoLimite(limite: Pick<Limite, "tipo" | "valor">, gasto: number, receitasDoMes: number): UsoDoLimite {
  const l = c(limiteDoMes(limite, receitasDoMes));
  const g = Math.max(0, c(gasto));
  if (l <= 0) {
    return { limite: 0, gasto: g / 100, usado: 0, resta: 0, excesso: 0, barra: g > 0 ? 100 : 0, nivel: "sem-receita" };
  }
  const usado = Math.floor((g / l) * 1000) / 10;
  const nivel: NivelLimite = g > l ? "estourado" : usado >= ALERTA ? "alerta" : "ok";
  return {
    limite: l / 100,
    gasto: g / 100,
    usado,
    resta: Math.max(0, l - g) / 100,
    excesso: Math.max(0, g - l) / 100,
    barra: Math.min(100, usado),
    nivel,
  };
}

/** Linha de resultado_mensal (só os campos usados aqui). */
export type LinhaResultado = { natureza: string; categoria_id: string | null; mes: number; valor: number | string };

/** Gasto do mês numa categoria e receitas do mês, a partir de resultado_mensal (visão previsto). */
export function totaisDoMes(linhas: LinhaResultado[], mes: number) {
  let receitas = 0;
  const gastos = new Map<string, number>();
  for (const l of linhas) {
    if (l.mes !== mes) continue;
    const v = c(Number(l.valor));
    if (l.natureza === "receita") receitas += v;
    else if (l.natureza === "despesa" && l.categoria_id) gastos.set(l.categoria_id, (gastos.get(l.categoria_id) ?? 0) + v);
  }
  return {
    receitas: receitas / 100,
    gastoDe: (categoria: string) => (gastos.get(categoria) ?? 0) / 100,
  };
}

/** "20%" ou "12,5%". */
export function textoPercentual(p: number): string {
  return `${p.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })}%`;
}
