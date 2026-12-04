import { describe, expect, it } from "vitest";
import { nomeDaMeta, progressoDaMeta } from "./metas";

describe("progressoDaMeta", () => {
  it("depositou 1.000 de uma meta de 10.000: 10% atingido, 90% faltando", () => {
    expect(progressoDaMeta(1000, 10000)).toEqual({ atingido: 10, falta: 90, faltaValor: 9000, barra: 10, concluida: false });
  });

  it("arredonda para baixo e não mostra 100% antes da hora", () => {
    const p = progressoDaMeta(9999.99, 10000);
    expect(p.atingido).toBe(99.9);
    expect(p.concluida).toBe(false);
    expect(p.faltaValor).toBe(0.01);
  });

  it("passou da meta: concluída, barra cheia, nada faltando", () => {
    expect(progressoDaMeta(12500, 10000)).toEqual({ atingido: 125, falta: 0, faltaValor: 0, barra: 100, concluida: true });
  });

  it("saldo negativo conta como zero", () => {
    expect(progressoDaMeta(-300, 1000)).toMatchObject({ atingido: 0, falta: 100, faltaValor: 1000 });
  });

  it("valores quebrados em centavos", () => {
    expect(progressoDaMeta(333.33, 1000)).toMatchObject({ atingido: 33.3, falta: 66.7, faltaValor: 666.67 });
  });
});

describe("nomeDaMeta", () => {
  it("usa o propósito quando existe", () => {
    expect(nomeDaMeta({ nome: "Poupança", proposito: "Viagem de fim de ano" })).toBe("Viagem de fim de ano");
  });
  it("sem propósito, usa o nome da conta", () => {
    expect(nomeDaMeta({ nome: "Poupança", proposito: "  " })).toBe("Poupança");
  });
});
