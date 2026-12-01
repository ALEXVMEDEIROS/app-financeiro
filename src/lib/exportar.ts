// Exportação dos relatórios em CSV (F5, sessão 13).
// Mesmo formato do modelo de importação: ponto e vírgula, BOM no início (o
// Excel abre os acentos certos) e números no formato brasileiro sem separador
// de milhar (1234,56), que o Excel em português lê como número.

import { campoCsv } from "./importacao";
import { media, type Dre, type LinhaDre } from "./relatorios";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** 1234.5 → "1234,50"; -0.1 → "-0,10". */
export function numeroCsv(n: number): string {
  const centavos = Math.round(n * 100);
  const sinal = centavos < 0 ? "-" : "";
  const abs = Math.abs(centavos);
  return `${sinal}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/** Lucratividade em % com uma casa ("22,5"), ou vazio sem receita. */
function percentualCsv(receita: number, resultado: number): string {
  if (receita <= 0) return "";
  return (Math.round((resultado / receita) * 1000) / 10).toFixed(1).replace(".", ",");
}

const somar = (l: number[]) => l.reduce((s, v) => s + Math.round(v * 100), 0) / 100;

/**
 * Resultado do ano em CSV: uma linha por grupo e por categoria, com os 12 meses,
 * o total e a média; no fim, totais, resultado e lucratividade (%).
 */
export function resultadoCsv(dre: Dre, mesesMedia: number): string {
  const linhas: string[][] = [["Seção", "Grupo", "Categoria", ...MESES, "Total", "Média"]];
  const valores = (meses: number[]) => {
    const total = somar(meses);
    return [...meses.map(numeroCsv), numeroCsv(total), numeroCsv(media(total, mesesMedia))];
  };
  const secao = (nome: string, grupos: LinhaDre[]) => {
    for (const g of grupos) {
      linhas.push([nome, g.grupo, "", ...valores(g.meses)]);
      for (const c of g.categorias) linhas.push([nome, g.grupo, c.nome, ...valores(c.meses)]);
    }
  };
  secao("Receitas", dre.receitas);
  linhas.push(["Total de receitas", "", "", ...valores(dre.totalReceitas)]);
  secao("Despesas", dre.despesas);
  linhas.push(["Total de despesas", "", "", ...valores(dre.totalDespesas)]);
  linhas.push(["Resultado", "", "", ...valores(dre.resultado)]);
  linhas.push([
    "Lucratividade (%)",
    "",
    "",
    ...dre.totalReceitas.map((r, i) => percentualCsv(r, dre.resultado[i])),
    percentualCsv(somar(dre.totalReceitas), somar(dre.resultado)),
    "",
  ]);
  return `﻿${linhas.map((l) => l.map(campoCsv).join(";")).join("\r\n")}\r\n`;
}
