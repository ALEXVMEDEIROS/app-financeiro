import { describe, expect, it } from "vitest";
import {
  dolarDoInvestimento,
  dolarNaData,
  evoluirEmDolar,
  formatarDolar,
  lerCotacao,
  lerDolar,
  validarExterior,
  validarMovimentoDolar,
  type MovimentoDolar,
} from "./dolar";

const ptax = new Map([["2026-12-23", 5.6], ["2026-12-24", 5.7], ["2026-12-28", 5.8]]);
const titulo = { indexador: "informado", taxa: 0 };
const inicial: MovimentoDolar = { tipo: "saldo_inicial", data: "2026-12-23", valor: 1000, investido: 800, cotacao: 5.6, cotacao_compra: 5 };

describe("leitura dos campos", () => {
  it("lê dólares no jeito brasileiro e no do extrato americano", () => {
    expect(lerDolar("1.234,56")).toBe(1234.56);
    expect(lerDolar("1,234.56")).toBe(1234.56);
    expect(lerDolar("US$ 12,345,678.90")).toBe(12345678.9);
    expect(lerDolar("1,234")).toBe(1234);
    expect(lerDolar("1500")).toBe(1500);
    expect(lerDolar("0,55")).toBe(0.55);
    expect(lerDolar("abc")).toBeNull();
    expect(formatarDolar(-1234.5)).toBe("−US$ 1.234,50");
  });

  it("lê a cotação com vírgula ou ponto e recusa valores absurdos", () => {
    expect(lerCotacao("5,6779")).toBe(5.6779);
    expect(lerCotacao("5.678")).toBe(5.678);
    expect(lerCotacao("R$ 5,68")).toBe(5.68);
    expect(lerCotacao("0")).toBeNull();
    expect(lerCotacao("5678")).toBeNull();
    expect(lerCotacao("")).toBeNull();
  });
});

describe("dólar de cada data", () => {
  it("usa a última cotação publicada até a data", () => {
    expect(dolarNaData(ptax, "2026-12-27")).toEqual({ cotacao: 5.7, data: "2026-12-24" });
    expect(dolarNaData(ptax, "2026-12-01")?.cotacao).toBe(5.6);
    expect(dolarNaData(new Map(), "2026-12-27")).toBeNull();
  });

  it("o dólar digitado vale até sair uma cotação mais nova", () => {
    const m: MovimentoDolar[] = [inicial, { tipo: "valor_informado", data: "2026-12-26", valor: 1100, cotacao: 6 }];
    expect(dolarDoInvestimento(ptax, m, "2026-12-27")).toMatchObject({ cotacao: 6, origem: "digitado" });
    expect(dolarDoInvestimento(ptax, m, "2026-12-28")).toMatchObject({ cotacao: 5.8, origem: "bcb" });
  });

  it("o dólar da compra não muda a conversão; só serve de reserva", () => {
    const m: MovimentoDolar[] = [{ tipo: "aplicacao", data: "2026-12-28", valor: 100, cotacao: 6.2 }];
    expect(dolarDoInvestimento(ptax, m, "2026-12-28")).toMatchObject({ cotacao: 5.8, origem: "bcb" });
    expect(dolarDoInvestimento(new Map(), m, "2026-12-28")).toMatchObject({ cotacao: 6.2, origem: "reserva" });
  });
});

describe("situação em dólar e em reais", () => {
  it("converte o saldo e junta rendimento e variação do dólar", () => {
    const s = evoluirEmDolar(titulo, [inicial], ptax, ["2026-12-28"]).get("2026-12-28")!;
    expect(s.dolar).toMatchObject({ valor: 1000, investido: 800, rendimento: 200, cotacao: 5.8 });
    expect(s).toMatchObject({ valor: 5800, investido: 4000, rendimento: 1800, semIndice: false });
  });

  it("resgate parcial tira a parte do investido nas duas moedas", () => {
    const s = evoluirEmDolar(titulo, [inicial, { tipo: "resgate", data: "2026-12-28", valor: 250, cotacao: 5.8 }], ptax, ["2026-12-28"]).get("2026-12-28")!;
    expect(s.dolar).toMatchObject({ valor: 750, investido: 600, resgatado: 250 });
    expect(s).toMatchObject({ valor: 4350, investido: 3000, resgatado: 1450, ganhoResgatado: 450 });
  });

  it("no mesmo dia, vale a ordem em que a pessoa registrou", () => {
    const saldo: MovimentoDolar = { tipo: "valor_informado", data: "2026-12-28", valor: 1200, cotacao: 6, criado_em: "2026-12-28T10:00:00Z" };
    const resgate: MovimentoDolar = { tipo: "resgate", data: "2026-12-28", valor: 200, cotacao: 6, criado_em: "2026-12-28T11:00:00Z" };
    const valor = (m: MovimentoDolar[]) => evoluirEmDolar(titulo, [inicial, ...m], ptax, ["2026-12-28"]).get("2026-12-28")!.dolar.valor;
    expect(valor([saldo, resgate])).toBe(1000);
    expect(valor([{ ...saldo, criado_em: "2026-12-28T12:00:00Z" }, resgate])).toBe(1200);
  });

  it("aplicação usa o dólar pago; resgate total zera", () => {
    const aplicacoes: MovimentoDolar[] = [
      { tipo: "aplicacao", data: "2026-12-23", valor: 100, cotacao: 5.9 },
      { tipo: "aplicacao", data: "2026-12-24", valor: 100, cotacao: 6.1 },
    ];
    expect(evoluirEmDolar(titulo, aplicacoes, ptax, ["2026-12-28"]).get("2026-12-28")).toMatchObject({ valor: 1160, investido: 1200, rendimento: -40 });
    const fim = evoluirEmDolar(titulo, [...aplicacoes, { tipo: "resgate", data: "2026-12-28", valor: 200, cotacao: 5.8, resgate_total: true }], ptax, ["2026-12-28"]).get("2026-12-28")!;
    expect(fim).toMatchObject({ valor: 0, investido: 0, encerrado: true });
  });

  it("sem o Banco Central, usa o dólar digitado e avisa; antes do começo, zero", () => {
    const r = evoluirEmDolar(titulo, [inicial], new Map(), ["2026-11-30", "2026-12-28"]);
    expect(r.get("2026-12-28")).toMatchObject({ valor: 5600, semIndice: true });
    expect(r.get("2026-11-30")).toMatchObject({ valor: 0, comecou: false, semIndice: false });
  });

  it("taxa ao ano rende em dólar", () => {
    const s = evoluirEmDolar({ indexador: "prefixado", taxa: 5 }, [{ ...inicial, data: "2026-01-02" }], ptax, ["2026-12-28"]).get("2026-12-28")!;
    expect(s.dolar.valor).toBeGreaterThan(1040);
    expect(s.dolar.valor).toBeLessThan(1055);
  });
});

describe("validação", () => {
  const base = { tipo: "ext_etf", nome: " ETF  S&P 500 ", instituicao: "", indexador: "prefixado", taxa: "5", vencimento: "2030-01-01", observacao: "" };
  it("taxa e vencimento só valem na renda fixa", () => {
    expect(validarExterior(base).titulo).toEqual({ tipo: "ext_etf", nome: "ETF S&P 500", instituicao: null, moeda: "USD", indexador: "informado", taxa: 0, vencimento: null, observacao: null });
    expect(validarExterior({ ...base, tipo: "ext_treasury" }).titulo).toMatchObject({ indexador: "prefixado", taxa: 5, vencimento: "2030-01-01" });
    expect(validarExterior({ ...base, tipo: "ext_treasury", taxa: "" }).erros.taxa).toBeTruthy();
    expect(validarExterior({ ...base, tipo: "cdb" }).erros.tipo).toBeTruthy();
    expect(validarExterior({ ...base, nome: "" }).erros.nome).toBeTruthy();
  });

  it("movimento pede a quantidade e o dólar", () => {
    const m = { tipo: "saldo_inicial", data: "2026-12-28", valor: "1,234.56", cotacao: "5,6779", investido: "1.000", cotacaoCompra: "5,1", resgateTotal: false, observacao: "" };
    expect(validarMovimentoDolar(m, "2026-12-28").movimento).toMatchObject({ valor: 1234.56, cotacao: 5.6779, investido: 1000, cotacao_compra: 5.1 });
    const e = validarMovimentoDolar({ ...m, valor: "", cotacao: "", cotacaoCompra: "x" }, "2026-12-28").erros;
    expect(e.valor && e.cotacao && e.cotacao_compra).toBeTruthy();
    expect(validarMovimentoDolar({ ...m, tipo: "aplicacao" }, "2026-12-28").movimento).toMatchObject({ investido: null, cotacao_compra: null });
    expect(validarMovimentoDolar({ ...m, data: "2026-12-29" }, "2026-12-28").erros.data).toBeTruthy();
  });
});
