import { describe, expect, it } from "vitest";
import { lerTextoLegal } from "./texto-legal";
import { POLITICA_DE_PRIVACIDADE, TERMOS_DE_USO } from "./termos";

describe("lerTextoLegal", () => {
  it("lê títulos, parágrafos, listas e tabelas", () => {
    const blocos = lerTextoLegal(
      [
        "### 1. Título",
        "",
        "Primeira linha",
        "continua aqui.",
        "",
        "1. um",
        "2. dois",
        "",
        "- a",
        "- b",
        "",
        "| Dado | Prazo |",
        "| --- | --- |",
        "| Conta | Enquanto existir |",
      ].join("\r\n"),
    );
    expect(blocos).toEqual([
      { tipo: "titulo", texto: "1. Título" },
      { tipo: "paragrafo", texto: "Primeira linha continua aqui." },
      { tipo: "lista", numerada: true, itens: ["um", "dois"] },
      { tipo: "lista", numerada: false, itens: ["a", "b"] },
      { tipo: "tabela", cabecalho: ["Dado", "Prazo"], linhas: [["Conta", "Enquanto existir"]] },
    ]);
  });

  it("os textos oficiais têm 12 seções cada e tabelas inteiras", () => {
    for (const texto of [TERMOS_DE_USO, POLITICA_DE_PRIVACIDADE]) {
      const blocos = lerTextoLegal(texto);
      expect(blocos.filter((b) => b.tipo === "titulo")).toHaveLength(12);
      for (const b of blocos) {
        if (b.tipo === "tabela") for (const l of b.linhas) expect(l).toHaveLength(b.cabecalho.length);
      }
    }
  });
});
