import { describe, expect, it } from "vitest";
import {
  aporteParaChegar,
  calcularFuturo,
  capitalParaRenda,
  descreverIdade,
  taxaMensal,
  validarPremissas,
  valorFuturo,
  type Premissas,
} from "./futuro";

const base: Premissas = {
  idadeAtual: 45,
  idadeParar: 65,
  rendaDesejada: 12000,
  outraRenda: 0,
  idadeFim: null,
  jaTem: 0,
  aporteMensal: 0,
  taxaRealAa: 4,
};

describe("capital para viver de renda", () => {
  // Valores da nota "Calculadora de aposentadoria" (09/12/2026), R$ 12.000 por mês.
  it("para sempre: renda ÷ taxa mensal equivalente", () => {
    expect(Math.round(capitalParaRenda(12000, taxaMensal(3), null)!)).toBe(4865648);
    expect(Math.round(capitalParaRenda(12000, taxaMensal(4), null)!)).toBe(3665533);
    expect(Math.round(capitalParaRenda(12000, taxaMensal(5), null)!)).toBe(2945419);
  });

  it("gastando o capital dos 65 aos 90 anos (4% real)", () => {
    expect(Math.round(capitalParaRenda(12000, taxaMensal(4), 25 * 12)!)).toBe(2290530);
  });

  it("taxa zero: para sempre é impossível; por prazo é renda × meses", () => {
    expect(capitalParaRenda(1000, 0, null)).toBeNull();
    expect(capitalParaRenda(1000, 0, 120)).toBe(120000);
  });
});

describe("juntar até a meta", () => {
  it("valor futuro e aporte necessário são inversos", () => {
    const i = taxaMensal(4);
    const aporte = aporteParaChegar(1_000_000, 50_000, i, 240)!;
    expect(valorFuturo(50_000, aporte, i, 240)).toBeCloseTo(1_000_000, 2);
  });

  it("sem rendimento, é só somar", () => {
    expect(valorFuturo(1000, 100, 0, 12)).toBe(2200);
    expect(aporteParaChegar(2200, 1000, 0, 12)).toBe(100);
  });

  it("quem já tem o suficiente não precisa guardar", () => {
    expect(aporteParaChegar(100, 1000, taxaMensal(4), 12)).toBe(0);
  });
});

describe("cenário completo", () => {
  it("outra renda desconta da desejada", () => {
    const r = calcularFuturo({ ...base, outraRenda: 4000 });
    expect(r.rendaDoPatrimonio).toBe(8000);
    expect(r.capitalNecessario).toBeCloseTo(capitalParaRenda(8000, taxaMensal(4), null)!, 2);
  });

  it("guardando o aporte necessário, chega na idade de parar", () => {
    const sem = calcularFuturo({ ...base, jaTem: 300_000 });
    const com = calcularFuturo({ ...base, jaTem: 300_000, aporteMensal: sem.aporteNecessario! });
    expect(com.teraAoParar).toBeCloseTo(sem.capitalNecessario!, 0);
    expect(com.idadeQueChega).toBeGreaterThanOrEqual(64.9);
    expect(com.idadeQueChega).toBeLessThanOrEqual(65.1);
  });

  it("guardando pouco, diz até quando a renda dura", () => {
    const r = calcularFuturo({ ...base, idadeFim: 90, jaTem: 100_000, aporteMensal: 1000 });
    expect(r.teraAoParar).toBeLessThan(r.capitalNecessario!);
    expect(r.rendaDuraAte).not.toBeNull();
    expect(r.rendaDuraAte!).toBeGreaterThan(65);
    expect(r.rendaDuraAte!).toBeLessThan(90);
  });

  it("série começa hoje e vai até o fim da renda", () => {
    const r = calcularFuturo({ ...base, idadeFim: 90, aporteMensal: 5000 });
    expect(r.serie[0]).toEqual({ idade: 45, valor: 0 });
    expect(r.serie.at(-1)!.idade).toBe(90);
    expect(r.serie.find((p) => p.idade === 65)!.valor).toBeCloseTo(r.teraAoParar, 0);
  });

  it("quem já tem a meta chega hoje", () => {
    const r = calcularFuturo({ ...base, jaTem: 5_000_000 });
    expect(r.idadeQueChega).toBe(45);
    expect(r.aporteNecessario).toBe(0);
  });
});

describe("validação e texto", () => {
  it("recusa idades fora de ordem e taxa absurda", () => {
    expect(validarPremissas(base)).toBeNull();
    expect(validarPremissas({ ...base, idadeParar: 40 })).toMatch(/maior que a sua idade/);
    expect(validarPremissas({ ...base, idadeFim: 60 })).toMatch(/maior que a idade para parar/);
    expect(validarPremissas({ ...base, taxaRealAa: 30 })).toMatch(/entre 0% e 20%/);
    expect(validarPremissas({ ...base, rendaDesejada: 0 })).toMatch(/renda mensal/);
  });

  it("descreve a idade em anos e meses", () => {
    expect(descreverIdade(65)).toBe("65 anos");
    expect(descreverIdade(62.5)).toBe("62 anos e 6 meses");
    expect(descreverIdade(62 + 1 / 12)).toBe("62 anos e 1 mês");
  });
});
