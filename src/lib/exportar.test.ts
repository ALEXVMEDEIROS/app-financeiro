import { describe, expect, it } from "vitest";
import { numeroCsv, resultadoCsv } from "./exportar";
import { montarDre } from "./relatorios";

describe("numeroCsv", () => {
  it("formato brasileiro sem milhar", () => {
    expect(numeroCsv(1234.5)).toBe("1234,50");
    expect(numeroCsv(0)).toBe("0,00");
    expect(numeroCsv(-0.1)).toBe("-0,10");
    expect(numeroCsv(0.1 + 0.2)).toBe("0,30");
  });
});

describe("resultadoCsv", () => {
  const dre = montarDre([
    { natureza: "receita", mes: 1, valor: "1000.00", grupo: "Receitas do trabalho", grupo_ordem: 1, categoria: "Salário" },
    { natureza: "despesa", mes: 1, valor: "300.00", grupo: "Moradia", grupo_ordem: 2, categoria: "Aluguel; condomínio" },
    { natureza: "despesa", mes: 2, valor: "50.25", grupo: "Moradia", grupo_ordem: 2, categoria: "Energia" },
  ]);
  const csv = resultadoCsv(dre, 2);
  const linhas = csv.replace(/^﻿/, "").trimEnd().split("\r\n");

  it("começa com BOM e cabeçalho", () => {
    expect(csv.startsWith("﻿")).toBe(true);
    expect(linhas[0]).toBe("Seção;Grupo;Categoria;jan;fev;mar;abr;mai;jun;jul;ago;set;out;nov;dez;Total;Média");
  });
  it("grupo, categorias (com aspas quando preciso), totais e lucratividade", () => {
    const zeros = (n: number) => Array(n).fill("0,00").join(";");
    expect(linhas).toContain(`Receitas;Receitas do trabalho;;1000,00;${zeros(11)};1000,00;500,00`);
    expect(linhas).toContain(`Despesas;Moradia;"Aluguel; condomínio";300,00;${zeros(11)};300,00;150,00`);
    expect(linhas).toContain(`Resultado;;;700,00;-50,25;${zeros(10)};649,75;324,88`);
    expect(linhas.at(-1)).toBe(`Lucratividade (%);;;70,0;${";".repeat(10)};65,0;`);
  });
});
