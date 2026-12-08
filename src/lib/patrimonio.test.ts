import { describe, expect, it } from "vitest";
import {
  camadasDoMes,
  contaNaData,
  resumoDasPrestacoes,
  rotuloDoMes,
  serieDoPatrimonio,
  validarItem,
  validarPrestacoes,
  validarValor,
  valorNaData,
  variacao,
} from "./patrimonio";

describe("validarPrestacoes (R22)", () => {
  const base = { total: "60", proxima: "31", valor: "1.250,00", vencimento: "2026-12-15", contaId: "c", categoriaId: "k" };
  it("aceita dívida em andamento e calcula o resumo", () => {
    const r = validarPrestacoes(base);
    expect(r.erros).toEqual({});
    expect(r.prestacoes).toEqual({ total: 60, inicial: 31, valor: 1250, vencimento: "2026-12-15", contaId: "c", categoriaId: "k" });
    expect(resumoDasPrestacoes(r.prestacoes!)).toEqual({ quantidade: 30, saldo: 37500, ultimoVencimento: "2029-05-15" });
  });
  it("próxima em branco começa da primeira", () => {
    expect(validarPrestacoes({ ...base, proxima: " " }).prestacoes?.inicial).toBe(1);
  });
  it("vencimento no dia 31 vai para o último dia do mês da última", () => {
    expect(resumoDasPrestacoes({ total: 2, inicial: 1, valor: 0.1, vencimento: "2027-01-31" })).toEqual({
      quantidade: 2,
      saldo: 0.2,
      ultimoVencimento: "2027-02-28",
    });
  });
  it("recusa campos faltando ou fora dos limites", () => {
    const r = validarPrestacoes({ total: "1", proxima: "0", valor: "0", vencimento: "", contaId: "", categoriaId: "" });
    expect(Object.keys(r.erros).sort()).toEqual(
      ["categoria_id", "conta_id", "prestacao_inicial", "prestacoes_total", "primeiro_vencimento", "valor_prestacao"].sort(),
    );
    expect(validarPrestacoes({ ...base, total: "601" }).erros.prestacoes_total).toBeDefined();
    expect(validarPrestacoes({ ...base, proxima: "61" }).erros.prestacao_inicial).toContain("60");
    expect(validarPrestacoes({ ...base, total: "12,5" }).erros.prestacoes_total).toBeDefined();
  });
});

describe("validarItem", () => {
  it("aceita bem e dívida válidos, limpando espaços", () => {
    const r = validarItem("bem", { nome: "  Apartamento   Centro ", tipo: "imovel", observacao: " ", dataFim: "" });
    expect(r.erros).toEqual({});
    expect(r.item).toEqual({ nome: "Apartamento Centro", tipo: "imovel", observacao: null, dataFim: null });
    const d = validarItem("divida", { nome: "Financiamento", tipo: "financiamento", observacao: "Caixa", dataFim: "2030-01-10" });
    expect(d.item?.dataFim).toBe("2030-01-10");
  });

  it("recusa nome vazio e tipo da outra espécie", () => {
    const r = validarItem("divida", { nome: "", tipo: "imovel", observacao: "", dataFim: "" });
    expect(r.erros.nome).toMatch(/nome à dívida/);
    expect(r.erros.tipo).toBe("Escolha o tipo.");
    expect(r.item).toBeUndefined();
  });

  it("data de fim inválida", () => {
    expect(validarItem("bem", { nome: "Carro", tipo: "veiculo", observacao: "", dataFim: "2026-02-30" }).erros.data_fim).toBeDefined();
  });
});

describe("validarValor", () => {
  const hoje = "2026-12-07";
  it("lê o valor em reais", () => {
    expect(validarValor("bem", { valor: "350.000,00", data: "2026-12-01" }, hoje)).toEqual({ erros: {}, valor: 350000, data: "2026-12-01" });
    expect(validarValor("divida", { valor: "0", data: hoje }, hoje).valor).toBe(0);
  });
  it("recusa vazio, negativo, data futura", () => {
    expect(validarValor("bem", { valor: "", data: hoje }, hoje).erros.valor).toMatch(/quanto o bem vale/);
    expect(validarValor("divida", { valor: "-10", data: hoje }, hoje).erros.valor).toMatch(/positivo/);
    expect(validarValor("bem", { valor: "10", data: "2026-12-08" }, hoje).erros.data).toMatch(/passada/);
  });
});

describe("valorNaData e contaNaData", () => {
  const historico = [
    { data: "2026-10-01", valor: 400000 },
    { data: "2026-11-20", valor: 410000 },
  ];
  it("vale o registro mais recente até a data", () => {
    expect(valorNaData(historico, "2026-09-30")).toBeNull();
    expect(valorNaData(historico, "2026-11-19")?.valor).toBe(400000);
    expect(valorNaData(historico, "2026-11-20")?.valor).toBe(410000);
  });
  it("vendido ou quitado deixa de contar a partir da data", () => {
    expect(contaNaData(null, "2026-12-07")).toBe(true);
    expect(contaNaData("2026-12-05", "2026-12-04")).toBe(true);
    expect(contaNaData("2026-12-05", "2026-12-05")).toBe(false);
  });
});

describe("camadasDoMes", () => {
  it("contas e bens para cima, dívidas para baixo", () => {
    expect(camadasDoMes({ bens: 100, contas: 20, dividas: 50 })).toEqual([
      { chave: "contas", de: 0, ate: 20 },
      { chave: "bens", de: 20, ate: 120 },
      { chave: "dividas", de: 0, ate: -50 },
    ]);
  });
  it("conta no vermelho vai para baixo, junto das dívidas; vazios saem", () => {
    expect(camadasDoMes({ bens: 0, contas: -30, dividas: 50 })).toEqual([
      { chave: "contas", de: 0, ate: -30 },
      { chave: "dividas", de: -30, ate: -80 },
    ]);
  });
});

describe("série e variação", () => {
  const serie = serieDoPatrimonio([
    { mes: "2026-11-01", data: "2026-11-30", bens: "460000", contas: "1500", dividas: "250000", liquido: "211500" },
    { mes: "2026-12-01", data: "2026-12-07", bens: 410000, contas: 1500, dividas: 248000, liquido: 163500 },
  ]);
  it("converte números e calcula a variação", () => {
    expect(serie[0].liquido).toBe(211500);
    expect(variacao(serie)).toEqual({ valor: -48000, percentual: -22.7 });
    expect(variacao(serie.slice(0, 1))).toBeNull();
  });
  it("rótulos curtos dos meses", () => {
    expect(rotuloDoMes("2026-12-01")).toBe("dez");
    expect(rotuloDoMes("2027-01-01")).toBe("jan/27");
  });
});
