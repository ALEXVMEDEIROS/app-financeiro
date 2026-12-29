import { describe, expect, it } from "vitest";
import { distribuir, textoDoPercentual } from "./distribuicao";

const vazio = { bens: 0, contas: 0, empresas: 0, investimentos: [] };

describe("distribuir", () => {
  it("percentual de cada tipo, do maior para o menor", () => {
    const d = distribuir({
      bens: 30000,
      contas: 10000,
      empresas: 20000,
      investimentos: [
        { valor: 25000, grupo: "renda_fixa" },
        { valor: 5000, grupo: "renda_fixa" },
        { valor: 10000, grupo: "cripto" },
      ],
    });
    expect(d.total).toBe(100000);
    expect(d.fatias.map((f) => [f.chave, f.percentual])).toEqual([["bens", 30], ["renda_fixa", 30], ["empresas", 20], ["contas", 10], ["cripto", 10]]);
  });
  it("a soma dá 100 mesmo com arredondamento", () => {
    const d = distribuir({ bens: 1, contas: 1, empresas: 1, investimentos: [] });
    expect(Math.round(d.fatias.reduce((s, f) => s + f.percentual * 10, 0))).toBe(1000);
  });
  it("contas no vermelho ficam de fora; sem nada, lista vazia", () => {
    const d = distribuir({ ...vazio, bens: 100, contas: -50 });
    expect(d).toMatchObject({ total: 100, contasNegativas: true });
    expect(d.fatias).toHaveLength(1);
    expect(distribuir(vazio)).toEqual({ total: 0, fatias: [], contasNegativas: false });
  });
  it("texto", () => {
    expect(textoDoPercentual(30)).toBe("30%");
    expect(textoDoPercentual(12.5)).toBe("12,5%");
    expect(textoDoPercentual(0)).toBe("menos de 0,1%");
  });
});
