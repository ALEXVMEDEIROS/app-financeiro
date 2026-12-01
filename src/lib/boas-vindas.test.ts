import { describe, expect, it } from "vitest";
import { precisaDeBoasVindas } from "./boas-vindas";

describe("precisaDeBoasVindas", () => {
  it("quem acabou de criar a conta vê as boas-vindas", () => {
    expect(precisaDeBoasVindas({ boasVindasEm: null, contas: 0, lancamentos: 0 })).toBe(true);
  });
  it("continua vendo enquanto falta conta ou lançamento", () => {
    expect(precisaDeBoasVindas({ boasVindasEm: null, contas: 1, lancamentos: 0 })).toBe(true);
  });
  it("com conta e lançamento, segue direto para o painel", () => {
    expect(precisaDeBoasVindas({ boasVindasEm: null, contas: 2, lancamentos: 5 })).toBe(false);
  });
  it("quem concluiu ou pulou não vê de novo, mesmo sem dados", () => {
    expect(precisaDeBoasVindas({ boasVindasEm: "2026-12-01T12:00:00Z", contas: 0, lancamentos: 0 })).toBe(false);
  });
});
