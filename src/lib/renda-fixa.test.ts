import { describe, expect, it } from "vitest";
import {
  descreverTaxa,
  diasUteisEntre,
  diaUtil,
  evoluir,
  feriadosNacionais,
  nomeDoTipoRendaFixa,
  situacaoNaData,
  somarDias,
  validarMovimento,
  validarTitulo,
  type Indices,
  type Movimento,
} from "./renda-fixa";

/** Série diária com a mesma taxa (% ao dia) em todos os dias úteis do intervalo. */
function serieDiaria(de: string, ate: string, taxa: number): Map<string, number> {
  const m = new Map<string, number>();
  for (let d = de; d <= ate; d = somarDias(d, 1)) if (diaUtil(d)) m.set(d, taxa);
  return m;
}

const aplicacao = (data: string, valor: number): Movimento => ({ tipo: "aplicacao", data, valor });

describe("dias úteis", () => {
  it("conhece os feriados móveis de 2026", () => {
    const f = feriadosNacionais(2026);
    expect(f.has("2026-02-16")).toBe(true); // segunda de Carnaval
    expect(f.has("2026-02-17")).toBe(true); // terça de Carnaval
    expect(f.has("2026-04-03")).toBe(true); // Sexta-feira Santa
    expect(f.has("2026-06-04")).toBe(true); // Corpus Christi
    expect(f.has("2026-11-20")).toBe(true); // Consciência Negra
    expect(feriadosNacionais(2023).has("2023-11-20")).toBe(false);
  });

  it("conta dias úteis sem fins de semana e feriados", () => {
    expect(diasUteisEntre("2026-12-07", "2026-12-14")).toBe(5);
    expect(diasUteisEntre("2026-12-21", "2026-12-28")).toBe(4); // Natal numa sexta
    expect(diaUtil("2026-12-12")).toBe(false); // sábado
  });
});

describe("cálculo do valor", () => {
  it("prefixado rende (1 + taxa)^(dias úteis/252)", () => {
    const s = situacaoNaData({ indexador: "prefixado", taxa: 10 }, [aplicacao("2026-01-05", 1000)], {}, "2026-12-01");
    const du = diasUteisEntre("2026-01-05", "2026-12-01");
    expect(s.valor).toBeCloseTo(1000 * Math.pow(1.1, du / 252), 2);
    expect(s.investido).toBe(1000);
    expect(s.rendimento).toBeCloseTo(s.valor - 1000, 2);
    expect(s.estimado).toBe(false);
  });

  it("no dia da aplicação vale o aplicado", () => {
    const s = situacaoNaData({ indexador: "prefixado", taxa: 10 }, [aplicacao("2026-03-02", 500)], {}, "2026-03-02");
    expect(s.valor).toBe(500);
  });

  it("% do CDI multiplica a taxa diária pelo percentual", () => {
    const indices: Indices = { cdi: serieDiaria("2026-01-01", "2026-12-31", 0.05) };
    const du = diasUteisEntre("2026-02-02", "2026-03-02");
    const cem = situacaoNaData({ indexador: "cdi", taxa: 100 }, [aplicacao("2026-02-02", 1000)], indices, "2026-03-02");
    const cento_e_dez = situacaoNaData({ indexador: "cdi", taxa: 110 }, [aplicacao("2026-02-02", 1000)], indices, "2026-03-02");
    expect(cem.valor).toBeCloseTo(1000 * Math.pow(1.0005, du), 2);
    expect(cento_e_dez.valor).toBeCloseTo(1000 * Math.pow(1.00055, du), 2);
  });

  it("dia sem CDI publicado usa o último e marca estimativa", () => {
    const indices: Indices = { cdi: serieDiaria("2026-01-01", "2026-01-31", 0.05) };
    const s = situacaoNaData({ indexador: "cdi", taxa: 100 }, [aplicacao("2026-01-05", 1000)], indices, "2026-02-27");
    expect(s.estimado).toBe(true);
    expect(s.valor).toBeCloseTo(1000 * Math.pow(1.0005, diasUteisEntre("2026-01-05", "2026-02-27")), 2);
  });

  it("sem o índice (consulta falhou), o CDI fica parado e avisa", () => {
    const s = situacaoNaData({ indexador: "cdi", taxa: 100 }, [aplicacao("2026-01-05", 1000)], {}, "2026-02-27");
    expect(s.valor).toBe(1000);
    expect(s.semIndice).toBe(true);
  });

  it("IPCA + taxa: inflação do mês inteiro e a parte fixa", () => {
    const indices: Indices = { ipca: new Map([["2026-03", 1]]) };
    const s = situacaoNaData({ indexador: "ipca", taxa: 6 }, [aplicacao("2026-03-01", 1000)], indices, "2026-04-01");
    const du = diasUteisEntre("2026-03-01", "2026-04-01");
    expect(s.valor).toBeCloseTo(1000 * 1.01 * Math.pow(1.06, du / 252), 2);
    expect(s.estimado).toBe(false);
  });

  it("resgate parcial tira o investido proporcional; o total zera", () => {
    const movs: Movimento[] = [
      aplicacao("2026-01-05", 1000),
      { tipo: "valor_informado", data: "2026-06-01", valor: 1100 },
      { tipo: "resgate", data: "2026-06-01", valor: 550 },
    ];
    // O extrato do dia vem depois do resgate: 1100 já é o valor final do dia.
    const s = situacaoNaData({ indexador: "prefixado", taxa: 0.0001 }, movs, {}, "2026-06-01");
    expect(s.valor).toBe(1100);
    const parcial = situacaoNaData(
      { indexador: "prefixado", taxa: 0.0001 },
      [aplicacao("2026-01-05", 1000), { tipo: "valor_informado", data: "2026-05-29", valor: 1100 }, { tipo: "resgate", data: "2026-06-01", valor: 550 }],
      {},
      "2026-06-01",
    );
    expect(parcial.valor).toBeCloseTo(550, 1);
    expect(parcial.investido).toBeCloseTo(500, 1);
    expect(parcial.ganhoResgatado).toBeCloseTo(50, 1);
    const total = situacaoNaData(
      { indexador: "prefixado", taxa: 10 },
      [aplicacao("2026-01-05", 1000), { tipo: "resgate", data: "2026-06-01", valor: 1040, resgate_total: true }],
      {},
      "2026-07-01",
    );
    expect(total.valor).toBe(0);
    expect(total.investido).toBe(0);
    expect(total.encerrado).toBe(true);
    expect(total.ganhoResgatado).toBe(40);
  });

  it("saldo inicial pode trazer o valor aplicado originalmente", () => {
    const s = situacaoNaData(
      { indexador: "prefixado", taxa: 10 },
      [{ tipo: "saldo_inicial", data: "2026-01-05", valor: 1200, investido: 1000 }],
      {},
      "2026-01-05",
    );
    expect(s.valor).toBe(1200);
    expect(s.investido).toBe(1000);
    expect(s.rendimento).toBe(200);
  });

  it("valor do extrato substitui o calculado e continua rendendo", () => {
    const s = situacaoNaData(
      { indexador: "prefixado", taxa: 10 },
      [aplicacao("2026-01-05", 1000), { tipo: "valor_informado", data: "2026-06-01", valor: 2000 }],
      {},
      "2026-06-01",
    );
    expect(s.valor).toBe(2000);
    expect(s.valorInformadoEm).toBe("2026-06-01");
  });

  it("para de render no vencimento", () => {
    const titulo = { indexador: "prefixado", taxa: 10, vencimento: "2026-06-01" };
    const movs = [aplicacao("2026-01-05", 1000)];
    const noVencimento = situacaoNaData(titulo, movs, {}, "2026-06-01");
    const depois = situacaoNaData(titulo, movs, {}, "2026-12-01");
    expect(depois.valor).toBe(noVencimento.valor);
  });

  it("várias datas de uma vez; antes do começo, zero", () => {
    const r = evoluir({ indexador: "prefixado", taxa: 10 }, [aplicacao("2026-03-02", 1000)], {}, ["2026-01-31", "2026-03-31", "2026-02-28"]);
    expect(r.get("2026-01-31")!.valor).toBe(0);
    expect(r.get("2026-01-31")!.comecou).toBe(false);
    expect(r.get("2026-02-28")!.valor).toBe(0);
    expect(r.get("2026-03-31")!.valor).toBeGreaterThan(1000);
  });
});

describe("validação", () => {
  const base = { tipo: "cdb", nome: " CDB  Banco X ", indexador: "cdi", taxa: "110,5", vencimento: "2028-01-03", observacao: "" };

  it("aceita um CDB de 110,5% do CDI", () => {
    const { titulo } = validarTitulo(base);
    expect(titulo).toEqual({ tipo: "cdb", nome: "CDB Banco X", indexador: "cdi", taxa: 110.5, vencimento: "2028-01-03", observacao: null, plano: null, tabela_ir: null });
  });

  it("recusa taxa fora do razoável e nome vazio", () => {
    expect(validarTitulo({ ...base, taxa: "0" }).erros.taxa).toBeTruthy();
    expect(validarTitulo({ ...base, indexador: "prefixado", taxa: "150" }).erros.taxa).toBeTruthy();
    expect(validarTitulo({ ...base, nome: "" }).erros.nome).toBeTruthy();
    expect(validarTitulo({ ...base, indexador: "ipca", taxa: "0" }).titulo?.taxa).toBe(0);
    expect(validarTitulo({ ...base, taxa: "12,5%" }).titulo?.taxa).toBe(12.5);
  });

  it("valida movimentos", () => {
    const hoje = "2026-12-09";
    expect(validarMovimento({ tipo: "aplicacao", data: "2026-12-01", valor: "1.000,00", investido: "", resgateTotal: false, observacao: "" }, hoje).movimento)
      .toEqual({ tipo: "aplicacao", data: "2026-12-01", valor: 1000, investido: null, resgateTotal: false, observacao: null });
    expect(validarMovimento({ tipo: "aplicacao", data: "2026-12-10", valor: "10", investido: "", resgateTotal: false, observacao: "" }, hoje).erros.data).toBeTruthy();
    expect(validarMovimento({ tipo: "saldo_inicial", data: "2026-12-01", valor: "1.200", investido: "1.000", resgateTotal: true, observacao: "" }, hoje).movimento)
      .toMatchObject({ investido: 1000, resgateTotal: false });
    expect(validarMovimento({ tipo: "resgate", data: "2026-12-01", valor: "", investido: "", resgateTotal: true, observacao: "" }, hoje).erros.valor).toBeTruthy();
  });

  it("descreve a taxa", () => {
    expect(descreverTaxa("cdi", "110.5")).toBe("110,5% do CDI");
    expect(descreverTaxa("ipca", 6.25)).toBe("IPCA + 6,25% a.a.");
    expect(descreverTaxa("prefixado", 12)).toBe("12% a.a. prefixado");
  });
});

describe('fundos e "Não sei" como rende', () => {
  const fundo = { tipo: "fundo", nome: "Fundo Banco X DI", indexador: "informado", taxa: "", vencimento: "", observacao: "" };

  it("aceita fundo pelo extrato, sem pedir taxa", () => {
    expect(validarTitulo(fundo).titulo).toMatchObject({ tipo: "fundo", indexador: "informado", taxa: 0, vencimento: null, plano: null });
    expect(nomeDoTipoRendaFixa("fundo")).toBe("Fundo");
  });

  it("fundo também pode ser estimado pelo CDI, e aí a taxa é obrigatória", () => {
    expect(validarTitulo({ ...fundo, indexador: "cdi", taxa: "98" }).titulo?.taxa).toBe(98);
    expect(validarTitulo({ ...fundo, indexador: "cdi" }).erros.taxa).toBeTruthy();
  });

  it("fundo que caiu mostra o rendimento negativo", () => {
    const s = situacaoNaData(
      { indexador: "informado", taxa: 0 },
      [aplicacao("2026-01-05", 1000), { tipo: "valor_informado", data: "2026-06-01", valor: 950 }],
      {},
      "2026-12-01",
    );
    expect(s).toMatchObject({ valor: 950, investido: 1000, rendimento: -50, estimado: false });
  });
});

describe("previdência (PGBL/VGBL)", () => {
  const prev = { tipo: "previdencia", nome: "Previdência Banco X", indexador: "informado", taxa: "", vencimento: "2030-01-01", observacao: "", plano: "pgbl", tabelaIr: "regressiva" };

  it("aceita só pelo extrato, sem taxa e sem vencimento", () => {
    expect(validarTitulo(prev).titulo).toEqual({
      tipo: "previdencia", nome: "Previdência Banco X", indexador: "informado", taxa: 0, vencimento: null, observacao: null, plano: "pgbl", tabela_ir: "regressiva",
    });
    expect(validarTitulo({ ...prev, tabelaIr: "" }).titulo?.tabela_ir).toBeNull();
  });

  it("pede o plano e só aceita os jeitos de acompanhar da previdência", () => {
    expect(validarTitulo({ ...prev, plano: "" }).erros.plano).toBeTruthy();
    expect(validarTitulo({ ...prev, indexador: "ipca", taxa: "5" }).erros.indexador).toBeTruthy();
    expect(validarTitulo({ ...prev, indexador: "cdi", taxa: "" }).erros.taxa).toBeTruthy();
    expect(validarTitulo({ ...prev, indexador: "cdi", taxa: "95" }).titulo?.taxa).toBe(95);
    // Título comum aceita "Não sei" (só pelo extrato), mas não leva o plano.
    expect(validarTitulo({ ...prev, tipo: "cdb" }).titulo).toMatchObject({ indexador: "informado", taxa: 0, plano: null, tabela_ir: null, vencimento: "2030-01-01" });
    expect(validarTitulo({ ...prev, tipo: "cdb", indexador: "cdi", taxa: "100" }).titulo?.plano).toBeNull();
  });

  it("só pelo extrato: último extrato mais contribuições, menos resgates", () => {
    const movimentos: Movimento[] = [
      { tipo: "saldo_inicial", data: "2026-01-05", valor: 10000 },
      { tipo: "aplicacao", data: "2026-02-10", valor: 500 },
      { tipo: "valor_informado", data: "2026-03-31", valor: 11200 },
      { tipo: "aplicacao", data: "2026-04-10", valor: 500 },
      { tipo: "resgate", data: "2026-05-04", valor: 1000 },
    ];
    const r = evoluir({ indexador: "informado", taxa: 0 }, movimentos, {}, ["2026-02-28", "2026-03-31", "2026-04-30", "2026-06-30"]);
    expect(r.get("2026-02-28")!.valor).toBe(10500);
    expect(r.get("2026-03-31")!.valor).toBe(11200);
    expect(r.get("2026-04-30")!.valor).toBe(11700);
    expect(r.get("2026-06-30")!.valor).toBe(10700);
    expect(r.get("2026-06-30")!.estimado).toBe(false);
    expect(descreverTaxa("informado", 0)).toBe("Pelo valor do extrato");
  });
});
