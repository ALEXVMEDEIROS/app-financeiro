import { describe, expect, it } from "vitest";
import { calcularFuturo, mesesCompletos, progressoDoPlano, type PlanoSalvo } from "./futuro";

const plano: PlanoSalvo = {
  idadeAtual: 45, idadeParar: 65, rendaDesejada: 10000, outraRenda: 0, idadeFim: null,
  jaTem: 300000, aporteMensal: 3000, taxaRealAa: 4, cenario: "Intermediário", salvoEm: "2026-12-10", jaTemApp: 300000,
};

describe("plano salvo (etapa 2)", () => {
  it("conta meses completos", () => {
    expect(mesesCompletos("2026-12-10", "2026-12-31")).toBe(0);
    expect(mesesCompletos("2026-12-10", "2027-01-10")).toBe(1);
    expect(mesesCompletos("2026-12-10", "2027-12-09")).toBe(11);
    expect(mesesCompletos("2026-12-10", "2027-12-10")).toBe(12);
    expect(mesesCompletos("2027-01-01", "2026-12-10")).toBe(0);
  });

  it("no dia do plano: tem o que o plano previa", () => {
    const p = progressoDoPlano(plano, 300000, "2026-12-10");
    expect(p.temHoje).toBe(300000);
    expect(p.esperadoHoje).toBe(300000);
    expect(p.diferenca).toBe(0);
    expect(p.idadeHoje).toBe(45);
    expect(p.capitalNecessario).toBe(calcularFuturo(plano).capitalNecessario);
    expect(p.aporteNecessarioHoje).toBe(calcularFuturo(plano).aporteNecessario);
  });

  it("um ano depois: compara com o previsto e recalcula o que guardar", () => {
    const p = progressoDoPlano(plano, 320000, "2027-12-15");
    expect(p.mesesDecorridos).toBe(12);
    expect(p.idadeHoje).toBe(46);
    // 300 mil a 4% a.a. por 12 meses + 12 aportes de 3 mil
    expect(p.esperadoHoje).toBeGreaterThan(348000);
    expect(p.esperadoHoje).toBeLessThan(349000);
    expect(p.diferenca).toBeLessThan(0);
    expect(p.aporteNecessarioHoje!).toBeGreaterThan(calcularFuturo(plano).aporteNecessario!);
  });

  it("respeita o ajuste feito à mão no dia do plano", () => {
    const comReserva = { ...plano, jaTem: 350000, jaTemApp: 300000 };
    expect(progressoDoPlano(comReserva, 310000, "2027-01-10").temHoje).toBe(360000);
  });

  it("passou da idade de parar", () => {
    const p = progressoDoPlano({ ...plano, idadeAtual: 64 }, 300000, "2028-01-10");
    expect(p.passouDaIdade).toBe(true);
  });
});
