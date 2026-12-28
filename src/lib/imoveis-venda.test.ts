import { describe, expect, it } from "vitest";
import { apurar, nomeDaEtapa, totaisAcumulados, validarBem, validarGasto, validarImovel, validarVenda, type Gasto, type Imovel } from "./imoveis-venda";

const HOJE = "2026-12-28";
const casa: Imovel = { unidades: 1, saldo_inicial: 0, data_saldo_inicial: "2026-12-01", valor_previsto: 280000, total_previsto: null };
const g = (etapa: string, data: string, valor: number, venda_id: string | null = null): Gasto => ({ etapa, data, valor, venda_id });
const gastos = [g("terreno", "2025-11-20", 100000), g("material", "2026-02-10", 80000.1), g("material", "2026-03-10", 19999.9), g("venda", "2026-12-20", 12000)];
const venda = (id: string, data: string, valor: number, unidades = 1) => ({ id, data, valor, unidades });

describe("apurar", () => {
  it("casa vendida: resultado, retorno e meses", () => {
    const a = apurar(casa, gastos, [venda("v", "2026-12-15", 300000)]);
    expect([a.investido, a.lucro, a.meses, a.lucroPrevisto, a.emAberto, a.vendido]).toEqual([212000, 88000, 12, null, 0, true]);
    expect(a.retorno).toBeCloseTo(41.509, 2);
    expect(a.porEtapa.map((e) => [e.etapa, e.valor])).toEqual([["terreno", 100000], ["material", 100000], ["venda", 12000]]);
  });
  it("prejuízo é resultado negativo", () => expect(apurar(casa, gastos, [venda("v", "2026-12-15", 200000)]).lucro).toBe(-12000));
  it("em obra: saldo inicial + pagamentos é o valor investido", () => {
    const a = apurar({ ...casa, saldo_inicial: 450000, valor_previsto: 700000 }, [g("material", HOJE, 1500.5)], []);
    expect([a.investido, a.pagamentos, a.emAberto, a.lucroPrevisto, a.lucro, a.vendido]).toEqual([451500.5, 1500.5, 451500.5, 248499.5, null, false]);
    expect(a.porEtapa[0].etapa).toBe("saldo_inicial");
  });
  it("terreno parcelado: quanto falta e lucro já contando o que falta", () => {
    const t = { ...casa, saldo_inicial: 30000, valor_previsto: 100000, total_previsto: 80000 };
    expect(apurar(t, [g("terreno", HOJE, 5000)], [])).toMatchObject({ investido: 35000, faltaInvestir: 45000, lucroPrevisto: 20000 });
    // Passou do previsto: não falta nada e vale o que gastou de verdade.
    expect(apurar(t, [g("terreno", HOJE, 60000)], [])).toMatchObject({ faltaInvestir: 0, lucroPrevisto: 10000 });
  });
  it("prédio: cada venda leva a parte do custo e só os custos dela", () => {
    const predio = { ...casa, unidades: 3, saldo_inicial: 100, valor_previsto: null };
    const v = [venda("a", "2026-12-10", 90), venda("b", "2026-12-20", 30, 2)];
    const umaSo = apurar(predio, [g("venda", "2026-12-11", 10, "a")], [v[0]]);
    expect(umaSo.vendas[0]).toMatchObject({ custo: 33.33, custosDaVenda: 10, lucro: 46.67 });
    expect([umaSo.vendido, umaSo.unidadesVendidas, umaSo.emAberto, umaSo.custoPorUnidade, umaSo.investido]).toEqual([false, 1, 66.67, 33.33, 110]);
    const tudo = apurar(predio, [g("venda", "2026-12-11", 10, "a")], [v[1], v[0]]);
    expect(tudo.vendas.map((x) => x.custo)).toEqual([33.33, 66.67]);
    expect([tudo.vendido, tudo.lucro, tudo.emAberto]).toEqual([true, 10, 0]); // 120 − 110, sem perder centavo
  });
  it("total depois de cada pagamento, a partir do saldo inicial", () => {
    const t = totaisAcumulados(100, [{ id: "novo", valor: 0.2 }, { id: "velho", valor: 0.1 }]);
    expect([t.get("velho"), t.get("novo")]).toEqual([100.1, 100.3]);
  });
  it("sem nada investido não divide por zero", () => {
    const a = apurar(casa, [], [venda("v", "2026-12-15", 1000)]);
    expect([a.investido, a.lucro, a.retorno, a.meses, a.porEtapa]).toEqual([0, 1000, null, null, []]);
  });
});

describe("validações", () => {
  const imovel = { nome: "Casa", unidades: "1", saldoInicial: "", dataSaldo: HOJE, valorPrevisto: "", plano: "decidir", totalPrevisto: "", observacao: "" };
  it("imóvel: saldo em branco ou zero vale zero", () => {
    expect(validarImovel(imovel, HOJE).imovel).toEqual({ nome: "Casa", unidades: 1, saldo_inicial: 0, data_saldo_inicial: HOJE, plano: "decidir", total_previsto: null, valor_previsto: null, observacao: null });
    expect(validarImovel({ ...imovel, saldoInicial: "0" }, HOJE).imovel?.saldo_inicial).toBe(0);
    expect(validarImovel({ ...imovel, unidades: "4", saldoInicial: "450.000,00", valorPrevisto: "760.000,00" }, HOJE).imovel).toMatchObject({ unidades: 4, saldo_inicial: 450000, valor_previsto: 760000 });
  });
  it("imóvel: aponta cada erro", () => {
    const r = validarImovel({ ...imovel, nome: " ", unidades: "0", saldoInicial: "-5", dataSaldo: "2027-01-01", valorPrevisto: "0", plano: "x", totalPrevisto: "0" }, HOJE);
    expect(Object.keys(r.erros).sort()).toEqual(["data_saldo_inicial", "nome", "plano", "saldo_inicial", "total_previsto", "unidades", "valor_previsto"]);
  });
  it("pagamento: etapa, data até hoje e valor", () => {
    const r = validarGasto({ etapa: "x", data: "2027-01-01", valor: "", credor: "", descricao: "" }, HOJE);
    expect(Object.keys(r.erros).sort()).toEqual(["data", "etapa", "valor"]);
    expect(validarGasto({ etapa: "material", data: HOJE, valor: "1.234,56", credor: " Depósito ", descricao: " Cimento " }, HOJE).gasto).toEqual({
      etapa: "material", data: HOJE, valor: 1234.56, credor: "Depósito", descricao: "Cimento",
    });
  });
  it("venda: data, valor e unidades que restam", () => {
    expect(Object.keys(validarVenda({ data: "", valor: "0", unidades: "3", descricao: "" }, HOJE, 2).erros).sort()).toEqual(["data_venda", "unidades_venda", "valor_venda"]);
    expect(validarVenda({ data: HOJE, valor: "190000", unidades: "1", descricao: "Apto 01" }, HOJE, 2).venda).toEqual({ data: HOJE, valor: 190000, unidades: 1, descricao: "Apto 01" });
  });
  it("ficar com o imóvel: data e valor", () => {
    expect(Object.keys(validarBem({ data: "", valor: "" }, HOJE).erros).sort()).toEqual(["data_bem", "valor_bem"]);
    expect(validarBem({ data: HOJE, valor: "120000" }, HOJE).bem).toEqual({ data: HOJE, valor: 120000 });
  });
  it("nome curto da etapa", () => expect([nomeDaEtapa("regularizacao"), nomeDaEtapa("saldo_inicial")]).toEqual(["Regularização", "Saldo inicial"]));
});
