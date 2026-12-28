import { describe, expect, it } from "vitest";
import { apurar, nomeDaEtapa, validarGasto, validarImovel, validarVenda } from "./imoveis-venda";

const HOJE = "2026-12-28";
const gastos = [
  { etapa: "terreno", data: "2025-11-20", valor: 100000 },
  { etapa: "material", data: "2026-02-10", valor: 80000.1 },
  { etapa: "material", data: "2026-03-10", valor: 19999.9 },
  { etapa: "venda", data: "2026-12-20", valor: 12000 },
];

describe("apurar", () => {
  it("vendido: lucro, retorno sobre o gasto e meses", () => {
    const a = apurar(gastos, { data_venda: "2026-12-15", valor_venda: 300000, valor_previsto: 280000 });
    expect(a.gasto).toBe(212000);
    expect(a.lucro).toBe(88000);
    expect(a.retorno).toBeCloseTo(41.509, 2);
    expect(a.meses).toBe(12); // 20/11/2025 a 15/12/2026: 12 meses completos
    expect(a.lucroPrevisto).toBeNull();
    expect(a.porEtapa.map((e) => [e.etapa, e.valor])).toEqual([["terreno", 100000], ["material", 100000], ["venda", 12000]]);
  });
  it("prejuízo é lucro negativo", () => {
    expect(apurar(gastos, { data_venda: "2026-12-15", valor_venda: 200000, valor_previsto: null }).lucro).toBe(-12000);
  });
  it("em obra: sem lucro, com previsão se houver", () => {
    const a = apurar(gastos, { data_venda: null, valor_venda: null, valor_previsto: 280000 });
    expect([a.vendido, a.lucro, a.retorno, a.meses, a.lucroPrevisto]).toEqual([false, null, null, null, 68000]);
  });
  it("sem gastos não divide por zero", () => {
    const a = apurar([], { data_venda: "2026-12-15", valor_venda: 1000, valor_previsto: null });
    expect([a.gasto, a.lucro, a.retorno, a.meses]).toEqual([0, 1000, null, null]);
  });
});

describe("validações", () => {
  it("imóvel: nome obrigatório, previsão opcional", () => {
    expect(validarImovel({ nome: " ", valorPrevisto: "", observacao: "" }).erros.nome).toBeTruthy();
    expect(validarImovel({ nome: "Casa", valorPrevisto: "0", observacao: "" }).erros.valor_previsto).toBeTruthy();
    expect(validarImovel({ nome: " Casa ", valorPrevisto: "350.000,00", observacao: "" }).imovel).toEqual({ nome: "Casa", valor_previsto: 350000, observacao: null });
  });
  it("gasto: etapa, data até hoje e valor", () => {
    const r = validarGasto({ etapa: "x", data: "2027-01-01", valor: "", descricao: "" }, HOJE);
    expect(Object.keys(r.erros).sort()).toEqual(["data", "etapa", "valor"]);
    expect(validarGasto({ etapa: "material", data: HOJE, valor: "1.234,56", descricao: " Cimento " }, HOJE).gasto).toEqual({
      etapa: "material", data: HOJE, valor: 1234.56, descricao: "Cimento",
    });
  });
  it("venda: data e valor", () => {
    expect(Object.keys(validarVenda({ data: "", valor: "0" }, HOJE).erros).sort()).toEqual(["data_venda", "valor_venda"]);
    expect(validarVenda({ data: HOJE, valor: "300000" }, HOJE).venda).toEqual({ data_venda: HOJE, valor_venda: 300000 });
  });
  it("nome curto da etapa", () => expect(nomeDaEtapa("regularizacao")).toBe("Regularização"));
});
