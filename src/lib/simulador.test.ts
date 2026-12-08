import { describe, expect, it } from "vitest";
import { somarMeses } from "./datas";
import { avaliarBolso, diasEntre, fracaoIof, IOF_PF, simular, tabelaDeAmortizacao, taxaInterna, type EntradaSimulacao } from "./simulador";

const base: EntradaSimulacao = {
  valorBem: 90000,
  entrada: 30000,
  prazo: 48,
  taxaMes: 0.0149,
  sistema: "price",
  hoje: "2026-12-08",
  primeiroVencimento: "2027-01-15",
  tarifas: 0,
  seguro: 0,
  custosFinanciados: true,
  comIof: false,
};

describe("tabela de amortização", () => {
  it("Price: parcela fixa pela fórmula e saldo zera", () => {
    const t = tabelaDeAmortizacao(60000, 0.0149, 48, "price", "2027-01-15");
    const pmt = (60000 * 0.0149) / (1 - 1.0149 ** -48);
    expect(t[0].parcela).toBeCloseTo(pmt, 2);
    expect(t[0].juros).toBe(894);
    expect(t[47].saldo).toBe(0);
    expect(Math.abs(t[47].parcela - pmt)).toBeLessThan(0.05);
    expect(t.reduce((s, l) => s + Math.round(l.amortizacao * 100), 0)).toBe(6_000_000);
    expect(t[1].vencimento).toBe("2027-02-15");
  });

  it("SAC: amortização igual e parcela cai", () => {
    const t = tabelaDeAmortizacao(12000, 0.01, 12, "sac", "2027-01-10");
    expect(t[0].amortizacao).toBe(1000);
    expect(t[0].parcela).toBe(1120);
    expect(t[11].parcela).toBe(1010);
    expect(t[11].saldo).toBe(0);
  });

  it("sem juros: parcelas iguais", () => {
    const t = tabelaDeAmortizacao(1000, 0, 3, "price", "2027-01-10");
    expect(t.map((l) => l.parcela)).toEqual([333.33, 333.33, 333.34]);
  });
});

describe("IOF de pessoa física", () => {
  it("soma 0,38% + 0,0082% ao dia sobre cada amortização (até 365 dias)", () => {
    // 12 parcelas sem juros: cada uma amortiza 1/12.
    const hoje = "2026-01-01";
    const venc = "2026-02-01";
    let esperado = IOF_PF.adicional;
    for (let k = 0; k < 12; k++) esperado += (1 / 12) * IOF_PF.diaria * Math.min(365, diasEntre(hoje, somarMeses(venc, k)));
    expect(fracaoIof("sac", 0, 12, hoje, venc)).toBeCloseTo(esperado, 12);
    // Prazo longo: nunca passa de 0,38% + 365 × 0,0082% ≈ 3,37%.
    expect(fracaoIof("price", 0.015, 60, hoje, venc)).toBeLessThanOrEqual(0.0038 + 365 * 0.000082 + 1e-12);
  });

  it("IOF financiado: o valor financiado cobre a base e o IOF", () => {
    const r = simular({ ...base, comIof: true })!;
    const f = fracaoIof("price", 0.0149, 48, base.hoje, base.primeiroVencimento);
    expect(r.valorFinanciado).toBeCloseTo(60000 / (1 - f), 1);
    expect(r.iof).toBeCloseTo(r.valorFinanciado - 60000, 2);
    expect(r.iof).toBeGreaterThan(1500);
    expect(r.iof).toBeLessThan(2100);
  });
});

describe("simular", () => {
  it("sem custos, o CET é a própria taxa", () => {
    const r = simular(base)!;
    expect(r.valorFinanciado).toBe(60000);
    expect(r.cet!.mes).toBeCloseTo(0.0149, 4);
    expect(r.totalPago).toBeCloseTo(30000 + r.totalParcelas, 2);
    expect(r.totalJuros).toBeCloseTo(r.totalParcelas - 60000, 2);
  });

  it("tarifas e seguro financiados entram no valor e sobem o CET", () => {
    const r = simular({ ...base, tarifas: 1200, seguro: 1200 })!;
    expect(r.valorFinanciado).toBe(62400);
    expect(r.totalCustos).toBe(2400);
    expect(r.cet!.mes).toBeGreaterThan(0.0149);
  });

  it("custos pagos à vista: não entram no financiamento, mas no total e no CET", () => {
    const r = simular({ ...base, tarifas: 1000, seguro: 0, custosFinanciados: false })!;
    expect(r.valorFinanciado).toBe(60000);
    expect(r.totalPago).toBeCloseTo(30000 + r.totalParcelas + 1000, 2);
    expect(r.cet!.mes).toBeGreaterThan(0.0149);
  });

  it("dados que não servem dão null", () => {
    expect(simular({ ...base, valorBem: 0 })).toBeNull();
    expect(simular({ ...base, entrada: 90000 })).toBeNull();
    expect(simular({ ...base, prazo: 0 })).toBeNull();
  });

  it("taxa interna", () => {
    expect(taxaInterna(100, [110])).toBeCloseTo(0.1, 10);
    expect(taxaInterna(100, [50, 50])).toBe(0);
  });
});

describe("avaliarBolso", () => {
  const orc = { receitaMedia: 10000, sobraMedia: 2000, meses: 6, prestacoesAtuais: 1000 };
  it("comprometimento da renda com as prestações atuais + a nova", () => {
    const a = avaliarBolso(1500, orc);
    expect(a.comprometimento).toBeCloseTo(0.25, 10);
    expect(a.acimaDoLimite).toBe(false);
    expect(a.usoDaSobra).toBeCloseTo(0.75, 10);
    expect(a.sobraDepois).toBe(500);
  });

  it("acima de 30% avisa; parcela maior que a sobra deixa o mês no vermelho", () => {
    const a = avaliarBolso(2500, orc);
    expect(a.acimaDoLimite).toBe(true);
    expect(a.sobraDepois).toBe(-500);
  });

  it("sem sobra ou sem dados", () => {
    expect(avaliarBolso(500, { ...orc, sobraMedia: -300 }).usoDaSobra).toBeNull();
    expect(avaliarBolso(500, { receitaMedia: 0, sobraMedia: 0, meses: 0, prestacoesAtuais: 0 }).semDados).toBe(true);
  });
});
