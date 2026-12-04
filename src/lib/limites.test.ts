import { describe, expect, it } from "vitest";
import { limiteDoMes, totaisDoMes, usoDoLimite } from "./limites";

describe("limiteDoMes", () => {
  it("valor fixo não depende das receitas", () => {
    expect(limiteDoMes({ tipo: "valor", valor: 2000 }, 0)).toBe(2000);
  });
  it("20% de 10.000 = 2.000; entrando mais 5.000, passa a 3.000", () => {
    expect(limiteDoMes({ tipo: "percentual", valor: 20 }, 10000)).toBe(2000);
    expect(limiteDoMes({ tipo: "percentual", valor: 20 }, 15000)).toBe(3000);
  });
  it("percentual com centavos", () => {
    expect(limiteDoMes({ tipo: "percentual", valor: 12.5 }, 3333.33)).toBe(416.67);
  });
});

describe("usoDoLimite", () => {
  it("gastou 900 de 2.000: 45%, ok", () => {
    expect(usoDoLimite({ tipo: "valor", valor: 2000 }, 900, 0)).toMatchObject({ usado: 45, resta: 1100, nivel: "ok" });
  });
  it("a partir de 80% avisa", () => {
    expect(usoDoLimite({ tipo: "valor", valor: 2000 }, 1600, 0).nivel).toBe("alerta");
    expect(usoDoLimite({ tipo: "valor", valor: 2000 }, 1599.99, 0).nivel).toBe("ok");
  });
  it("exatamente no limite: 100%, alerta (ainda não passou)", () => {
    expect(usoDoLimite({ tipo: "valor", valor: 2000 }, 2000, 0)).toMatchObject({ usado: 100, resta: 0, nivel: "alerta" });
  });
  it("passou do limite: estourado, com o excesso", () => {
    expect(usoDoLimite({ tipo: "valor", valor: 2000 }, 2300, 0)).toMatchObject({ usado: 115, excesso: 300, barra: 100, nivel: "estourado" });
  });
  it("percentual sobe com a receita nova e o uso cai", () => {
    const antes = usoDoLimite({ tipo: "percentual", valor: 20 }, 1800, 10000);
    const depois = usoDoLimite({ tipo: "percentual", valor: 20 }, 1800, 15000);
    expect(antes).toMatchObject({ limite: 2000, usado: 90, nivel: "alerta" });
    expect(depois).toMatchObject({ limite: 3000, usado: 60, nivel: "ok" });
  });
  it("percentual sem receita no mês", () => {
    expect(usoDoLimite({ tipo: "percentual", valor: 20 }, 100, 0).nivel).toBe("sem-receita");
  });
});

describe("totaisDoMes", () => {
  it("soma receitas e despesas da categoria só do mês pedido", () => {
    const t = totaisDoMes(
      [
        { natureza: "receita", categoria_id: "r", mes: 12, valor: "10000.00" },
        { natureza: "receita", categoria_id: "r2", mes: 12, valor: 5000 },
        { natureza: "despesa", categoria_id: "mercado", mes: 12, valor: "450.10" },
        { natureza: "despesa", categoria_id: "mercado", mes: 12, valor: "449.90" },
        { natureza: "despesa", categoria_id: "mercado", mes: 11, valor: 999 },
      ],
      12,
    );
    expect(t.receitas).toBe(15000);
    expect(t.gastoDe("mercado")).toBe(900);
    expect(t.gastoDe("outra")).toBe(0);
  });
});
