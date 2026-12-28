import { describe, expect, it } from "vitest";
import {
  calcularPosicao,
  formatarDecimal,
  formatarPreco,
  nomeDoTipoAtivo,
  lerDecimal,
  totaisDaCarteira,
  ultimoPreco,
  validarAtivo,
  validarCotacao,
  validarOperacao,
  type Operacao,
} from "./investimentos";

const HOJE = "2026-12-08";
const vazio = { tipo: "", data: "", quantidade: "", preco: "", custos: "", valor: "", tipoProvento: "", observacao: "" };

describe("lerDecimal", () => {
  it("lê o jeito brasileiro, com até 8 casas", () => {
    expect(lerDecimal("10")).toBe(10);
    expect(lerDecimal("10,5")).toBe(10.5);
    expect(lerDecimal("1.234,56")).toBe(1234.56);
    expect(lerDecimal("1.234")).toBe(1234);
    expect(lerDecimal("0.125")).toBe(0.125);
    expect(lerDecimal("12.5")).toBe(12.5);
    expect(lerDecimal("R$ 31,47")).toBe(31.47);
    expect(lerDecimal("0,00000001")).toBe(0.00000001);
  });
  it("recusa o que não é número ou tem casas demais", () => {
    expect(lerDecimal("")).toBeNull();
    expect(lerDecimal("abc")).toBeNull();
    expect(lerDecimal("-3")).toBeNull();
    expect(lerDecimal("1,2,3")).toBeNull();
    expect(lerDecimal("0,000000001")).toBeNull();
  });
});

describe("formatarDecimal", () => {
  it("mostra com vírgula, milhar e sem zeros sobrando", () => {
    expect(formatarDecimal(1234.5)).toBe("1.234,5");
    expect(formatarDecimal(100)).toBe("100");
    expect(formatarDecimal(0.00000001)).toBe("0,00000001");
    expect(formatarDecimal(31.4, 2)).toBe("31,40");
  });
});

describe("validarAtivo", () => {
  it("põe o código em maiúsculas e aceita nome vazio", () => {
    const r = validarAtivo({ tipo: "fii", codigo: " abcd11 ", nome: "", observacao: "" });
    expect(r.ativo).toEqual({ tipo: "fii", codigo: "ABCD11", nome: null, observacao: null });
  });
  it("criptomoeda: sigla, fração e preço pequeno", () => {
    expect(validarAtivo({ tipo: "cripto", codigo: "btc", nome: "", observacao: "" }).ativo).toMatchObject({ tipo: "cripto", codigo: "BTC" });
    expect(validarAtivo({ tipo: "cripto", codigo: "", nome: "", observacao: "" }).erros.codigo).toMatch(/sigla/);
    expect(nomeDoTipoAtivo("cripto")).toBe("Criptomoeda");
    expect(formatarPreco(0.00012345)).toBe("R$ 0,00012345");
    expect(formatarPreco(0.5)).toBe("R$ 0,50");
    expect(formatarPreco(500000).replace(/\s/g, " ")).toBe("R$ 500.000,00");
    const p = calcularPosicao([{ tipo: "compra", data: "2026-12-01", quantidade: 0.00012345, preco: 500000, custos: 1, valor: null }] as unknown as Parameters<typeof calcularPosicao>[0], [{ data: "2026-12-20", preco: 600000 }]);
    expect(p.quantidade).toBe(0.00012345);
    expect(p.custo).toBeCloseTo(62.73, 1);
    expect(p.valorAtual).toBeCloseTo(74.07, 2);
  });
  it("explica os erros", () => {
    const r = validarAtivo({ tipo: "invalido", codigo: "ab/cd", nome: "", observacao: "" });
    expect(r.erros.tipo).toBeDefined();
    expect(r.erros.codigo).toMatch(/letras, números/);
    expect(validarAtivo({ tipo: "acao", codigo: "", nome: "", observacao: "" }).erros.codigo).toMatch(/código/);
  });
});

describe("validarOperacao", () => {
  it("compra com taxas em branco", () => {
    const r = validarOperacao({ ...vazio, tipo: "compra", data: "2026-12-01", quantidade: "100", preco: "31,47" }, HOJE);
    expect(r.operacao).toEqual({ tipo: "compra", data: "2026-12-01", quantidade: 100, preco: 31.47, custos: 0, observacao: null });
  });
  it("provento pede valor e tipo", () => {
    const r = validarOperacao({ ...vazio, tipo: "provento", data: "2026-12-01" }, HOJE);
    expect(r.erros.valor).toBeDefined();
    expect(r.erros.tipo_provento).toBeDefined();
    const ok = validarOperacao({ ...vazio, tipo: "provento", data: "2026-12-01", valor: "85,40", tipoProvento: "rendimento" }, HOJE);
    expect(ok.operacao).toEqual({ tipo: "provento", data: "2026-12-01", valor: 85.4, tipoProvento: "rendimento", observacao: null });
  });
  it("recusa data futura, quantidade zero e total acima do limite", () => {
    const r = validarOperacao({ ...vazio, tipo: "venda", data: "2026-12-09", quantidade: "0", preco: "10" }, HOJE);
    expect(r.erros.data).toMatch(/depois de hoje/);
    expect(r.erros.quantidade).toBeDefined();
    const grande = validarOperacao({ ...vazio, tipo: "compra", data: HOJE, quantidade: "1.000.000", preco: "1.000.000" }, HOJE);
    expect(grande.erros.quantidade).toMatch(/999\.999\.999,99/);
  });
});

describe("validarCotacao", () => {
  it("aceita preço com 8 casas e recusa zero", () => {
    expect(validarCotacao({ data: HOJE, preco: "0,12345678" }, HOJE).cotacao).toEqual({ data: HOJE, preco: 0.12345678 });
    expect(validarCotacao({ data: HOJE, preco: "0" }, HOJE).erros.preco).toBeDefined();
  });
});

describe("calcularPosicao", () => {
  const ops: Operacao[] = [
    { tipo: "compra", data: "2026-01-10", quantidade: 100, preco: 10, custos: 5 },
    { tipo: "compra", data: "2026-02-10", quantidade: "50", preco: "13", custos: "2.5" },
    { tipo: "provento", data: "2026-03-15", valor: "12.30" },
    { tipo: "venda", data: "2026-04-10", quantidade: 60, preco: 15, custos: 3 },
  ];

  it("custo médio com taxas, ganho realizado e proventos", () => {
    // Custo: 1005 + 652,50 = 1657,50 por 150 cotas → média 11,05.
    // Venda de 60 a 15 com 3 de taxa: 897 líquidos − 663 de custo = 234 de ganho.
    const p = calcularPosicao(ops);
    expect(p.quantidade).toBe(90);
    expect(p.custo).toBe(994.5);
    expect(p.precoMedio).toBeCloseTo(11.05, 10);
    expect(p.ganhoRealizado).toBe(234);
    expect(p.proventos).toBe(12.3);
    // Sem cotação, o último preço é o da venda.
    expect(p.ultimoPreco).toEqual({ preco: 15, data: "2026-04-10", origem: "operacao" });
    expect(p.valorAtual).toBe(1350);
    expect(p.resultadoAberto).toBe(355.5);
  });

  it("compra antes da venda no mesmo dia, mesmo fora de ordem", () => {
    const p = calcularPosicao([
      { tipo: "venda", data: "2026-05-02", quantidade: 10, preco: 20, custos: 0 },
      { tipo: "compra", data: "2026-05-02", quantidade: 10, preco: 18, custos: 0 },
    ]);
    expect(p.quantidade).toBe(0);
    expect(p.custo).toBe(0);
    expect(p.precoMedio).toBeNull();
    expect(p.ganhoRealizado).toBe(20);
  });

  it("frações não deixam resto", () => {
    const p = calcularPosicao([
      { tipo: "compra", data: "2026-01-01", quantidade: 0.1, preco: 100 },
      { tipo: "compra", data: "2026-01-02", quantidade: 0.2, preco: 100 },
      { tipo: "venda", data: "2026-01-03", quantidade: 0.3, preco: 100 },
    ]);
    expect(p.quantidade).toBe(0);
    expect(p.custo).toBe(0);
  });

  it("a cotação digitada vale sobre a operação na mesma data", () => {
    const cot = [{ data: "2026-04-10", preco: "14.80" }];
    expect(ultimoPreco(ops, cot)).toEqual({ preco: 14.8, data: "2026-04-10", origem: "cotacao" });
    expect(ultimoPreco(ops, [{ data: "2026-04-09", preco: 99 }])?.origem).toBe("operacao");
    expect(ultimoPreco(ops, [], "2026-01-31")?.preco).toBe(10);
    expect(ultimoPreco([], [])).toBeNull();
  });
});

describe("totaisDaCarteira", () => {
  it("soma o que tem preço e conta os sem preço", () => {
    const a = calcularPosicao([{ tipo: "compra", data: "2026-01-01", quantidade: 10, preco: 10 }], [{ data: "2026-02-01", preco: 12 }]);
    const vendido = calcularPosicao([
      { tipo: "compra", data: "2026-01-01", quantidade: 1, preco: 10 },
      { tipo: "venda", data: "2026-01-02", quantidade: 1, preco: 11 },
      { tipo: "provento", data: "2026-01-02", valor: 1 },
    ]);
    const semPreco = { ...a, valorAtual: null, resultadoAberto: null };
    const t = totaisDaCarteira([a, vendido, semPreco]);
    expect(t).toEqual({ custo: 200, valorAtual: 120, resultadoAberto: 20, ganhoRealizado: 1, proventos: 1, semPreco: 1 });
  });
});

describe("saldo inicial", () => {
  it("valida sem taxas e com preço médio", () => {
    const r = validarOperacao({ ...vazio, tipo: "saldo_inicial", data: "2026-06-30", quantidade: "100", preco: "9,80", custos: "5" }, HOJE);
    expect(r.operacao).toEqual({ tipo: "saldo_inicial", data: "2026-06-30", quantidade: 100, preco: 9.8, custos: 0, observacao: null });
    expect(validarOperacao({ ...vazio, tipo: "saldo_inicial", data: HOJE, quantidade: "1" }, HOJE).erros.preco).toMatch(/preço médio/);
  });

  it("conta como compra: a compra seguinte refaz o preço médio", () => {
    // 100 a 10,00 (saldo) + 50 a 13,00 com 2,50 de taxas = 1.652,50 / 150 = 11,0166…
    const p = calcularPosicao([
      { tipo: "compra", data: "2026-07-01", quantidade: 50, preco: 13, custos: 2.5 },
      { tipo: "saldo_inicial", data: "2026-06-30", quantidade: 100, preco: 10 },
    ]);
    expect(p.quantidade).toBe(150);
    expect(p.custo).toBe(1652.5);
    expect(p.precoMedio).toBeCloseTo(11.01666667, 6);
  });

  it("sem cotação nem compra, o valor é pelo preço médio; no mesmo dia vem antes da venda", () => {
    const p = calcularPosicao([
      { tipo: "venda", data: "2026-06-30", quantidade: 40, preco: 12 },
      { tipo: "saldo_inicial", data: "2026-06-30", quantidade: 100, preco: 10 },
    ]);
    expect(p.quantidade).toBe(60);
    expect(p.ganhoRealizado).toBe(80);
    expect(calcularPosicao([{ tipo: "saldo_inicial", data: "2026-06-30", quantidade: 100, preco: 9.8 }]).valorAtual).toBe(980);
  });
});
