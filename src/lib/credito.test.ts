import { describe, expect, it } from "vitest";
import {
  analisarJuros,
  anualDeMensal,
  dataContratoEstimada,
  formatarTaxa,
  lerTaxa,
  mensalDeAnual,
  taxaPrice,
  TIPOS_CREDITO,
  validarJurosContrato,
} from "./credito";

describe("taxaPrice", () => {
  it("acha a taxa de um contrato conhecido (10.000 em 12 de 1.000 ≈ 2,92% a.m.)", () => {
    const i = taxaPrice(10000, 1000, 12)!;
    expect(i).toBeCloseTo(0.029229, 5);
    // Confere: o valor presente das prestações volta ao valor financiado.
    expect((1000 * (1 - (1 + i) ** -12)) / i).toBeCloseTo(10000, 4);
  });

  it("financiamento de carro: 45.000 em 48 de 1.350 ≈ 1,6% a.m.", () => {
    const i = taxaPrice(45000, 1350, 48)!;
    expect(i * 100).toBeCloseTo(1.599, 3);
    expect((1350 * (1 - (1 + i) ** -48)) / i).toBeCloseTo(45000, 4);
  });

  it("sem juros quando as prestações somam o valor financiado ou menos", () => {
    expect(taxaPrice(12000, 1000, 12)).toBe(0);
    expect(taxaPrice(13000, 1000, 12)).toBe(0);
  });

  it("dados que não servem ou taxa acima de 100% a.m. dão null", () => {
    expect(taxaPrice(0, 100, 10)).toBeNull();
    expect(taxaPrice(1000, 0, 10)).toBeNull();
    expect(taxaPrice(1000, 100, 0)).toBeNull();
    expect(taxaPrice(100, 1000, 12)).toBeNull();
  });
});

describe("conversões", () => {
  it("mensal ↔ anual", () => {
    expect(anualDeMensal(0.01)).toBeCloseTo(0.126825, 6);
    expect(mensalDeAnual(0.126825)).toBeCloseTo(0.01, 6);
    expect(formatarTaxa(0.0187)).toBe("1,87%");
    expect(formatarTaxa(0.24936, 1)).toBe("24,9%");
  });

  it("data do contrato estimada: a prestação nº k vence k meses depois", () => {
    expect(dataContratoEstimada("2027-03-10", 31)).toBe("2024-08-10");
    expect(dataContratoEstimada("2026-01-31", 1)).toBe("2025-12-31");
  });

  it("lê a taxa digitada", () => {
    expect(lerTaxa("1,99")).toBe(1.99);
    expect(lerTaxa("2.5%")).toBe(2.5);
    expect(lerTaxa(" 25 ")).toBe(25);
    expect(lerTaxa("")).toBeNull();
    expect(lerTaxa("abc")).toBeNull();
    expect(lerTaxa("1,2,3")).toBeNull();
  });
});

describe("validarJurosContrato", () => {
  const hoje = "2026-12-09";
  it("tudo em branco é válido", () => {
    const r = validarJurosContrato({ tipo: "", data: "", taxa: "", periodo: "mes" }, hoje);
    expect(r.erros).toEqual({});
    expect(r.dados).toEqual({ tipoCredito: null, dataContrato: null, taxaContrato: null, taxaContratoPeriodo: null });
  });

  it("aceita os dados preenchidos", () => {
    const r = validarJurosContrato({ tipo: "veiculos", data: "2025-05-10", taxa: "1,99", periodo: "mes" }, hoje);
    expect(r.dados).toEqual({ tipoCredito: "veiculos", dataContrato: "2025-05-10", taxaContrato: 1.99, taxaContratoPeriodo: "mes" });
  });

  it("recusa tipo fora da lista, data futura e taxa inválida", () => {
    const r = validarJurosContrato({ tipo: "xyz", data: "2027-01-01", taxa: "abc", periodo: "mes" }, hoje);
    expect(Object.keys(r.erros).sort()).toEqual(["data_contrato", "taxa_contrato", "tipo_credito"]);
    expect(validarJurosContrato({ tipo: "", data: "", taxa: "150", periodo: "mes" }, hoje).erros.taxa_contrato).toContain("100%");
    expect(validarJurosContrato({ tipo: "", data: "", taxa: "150", periodo: "ano" }, hoje).erros).toEqual({});
  });
});

describe("analisarJuros", () => {
  const base = { valorDivida: 45000, valorPrestacao: 1350, total: 48, taxaContrato: null, taxaContratoPeriodo: null } as const;

  it("compara a taxa calculada com a média (sem alerta até 1,5 vez)", () => {
    const a = analisarJuros({ ...base, media: { taxaAa: 26.32, mes: "2026-10-01" } });
    expect(a.base).toBe("calculada");
    expect(a.calculada!.ano).toBeCloseTo(anualDeMensal(a.calculada!.mes), 10);
    expect(a.vezes!).toBeCloseTo(a.calculada!.ano / 0.2632, 10);
    expect(a.alerta).toBe(a.vezes! > 1.5);
  });

  it("a taxa do contrato, se informada, é a comparada", () => {
    const a = analisarJuros({ ...base, taxaContrato: 60, taxaContratoPeriodo: "ano", media: { taxaAa: 26, mes: "2026-10-01" } });
    expect(a.base).toBe("contrato");
    expect(a.contrato!.ano).toBeCloseTo(0.6, 10);
    expect(a.vezes!).toBeCloseTo(0.6 / 0.26, 10);
    expect(a.alerta).toBe(true);
  });

  it("taxa ao mês informada vira anual", () => {
    const a = analisarJuros({ ...base, taxaContrato: 1, taxaContratoPeriodo: "mes", media: { taxaAa: 26, mes: "2026-10-01" } });
    expect(a.contrato!.ano).toBeCloseTo(0.126825, 6);
    expect(a.alerta).toBe(false);
  });

  it("sem média ou sem valor da dívida não compara", () => {
    expect(analisarJuros({ ...base, media: null }).vezes).toBeNull();
    const semValor = analisarJuros({ ...base, valorDivida: null, media: { taxaAa: 26, mes: "2026-10-01" } });
    expect(semValor.calculada).toBeNull();
    expect(semValor.base).toBeNull();
    expect(semValor.alerta).toBe(false);
  });

  it("alerta só acima de 1,5 vez (exatamente 1,5 não alerta)", () => {
    const igual = analisarJuros({ ...base, valorDivida: 1, taxaContrato: 30, taxaContratoPeriodo: "ano", media: { taxaAa: 20, mes: "2026-10-01" } });
    expect(igual.vezes).toBeCloseTo(1.5, 10);
    expect(igual.alerta).toBe(false);
  });
});

describe("TIPOS_CREDITO", () => {
  it("cada tipo tem uma série diferente do Banco Central", () => {
    const series = TIPOS_CREDITO.map((t) => t.serie);
    expect(new Set(series).size).toBe(series.length);
  });
});
