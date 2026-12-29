import { describe, expect, it } from "vitest";
import { conferirImportacao, type Cadastro } from "./importacao";
import { arquivosMeusDados, lancamentosLegiveis, tabelaCsv, valorCsv, type Linha, type NomeTabela } from "./meus-dados";

const dados: Record<NomeTabela, Linha[]> = {
  perfil: [{ id: "u1", nome: "Maria", plano: "gratis", criado_em: "2026-01-01T10:00:00Z", boas_vindas_em: null }],
  contas: [
    { id: "c1", nome: "Conta corrente", instituicao: "Banco A", tipo: "banco", saldo_inicial: 100, ativa: true },
    { id: "c2", nome: "Conta corrente", instituicao: "Banco B", tipo: "banco", saldo_inicial: "0.5", ativa: true },
  ],
  grupos: [
    { id: "g1", nome: "Moradia", natureza: "despesa", ordem: 1, ativo: true },
    { id: "g2", nome: "Trabalho", natureza: "receita", ordem: 2, ativo: true },
  ],
  categorias: [
    { id: "k1", nome: "Energia", grupo_id: "g1", ativa: true },
    { id: "k2", nome: "Salário", grupo_id: "g2", ativa: true },
  ],
  centros_de_custo: [{ id: "cc1", nome: "Pessoal", ativo: true }],
  formas_de_pagamento: [{ id: "f1", nome: "Pix", ativa: true }],
  pessoas: [{ id: "p1", nome: "Empresa; Ltda", tipo: "cliente", ativa: true }],
  empresas: [],
  bens: [],
  avaliacoes_de_bens: [],
  dividas: [],
  saldos_de_dividas: [{ id: "sd1", divida_id: "d1", data: "2026-12-01", saldo: "248000.00" }],
  lancamentos: [
    { id: "l2", tipo: "receita", data_vencimento: "2026-03-05", data_pagamento: "2026-03-05", valor: 4500, juros: 0, multa: 0, desconto: 0, categoria_id: "k2", conta_id: "c1", pessoa_id: "p1", forma_pagamento_id: "f1", observacao: null },
    { id: "l1", tipo: "despesa", data_vencimento: "2026-03-01", data_pagamento: null, valor: "289.90", juros: "1.20", multa: 0, desconto: 0, categoria_id: "k1", conta_id: "c2", centro_custo_id: "cc1", observacao: "linha \"com\" aspas" },
    { id: "l3", tipo: "transferencia", data_vencimento: "2026-03-10", data_pagamento: "2026-03-10", valor: 1000, juros: 0, multa: 0, desconto: 0, conta_id: "c1", conta_destino_id: "c2" },
  ],
  importacoes: [{ id: "i1", arquivo: "x.csv", quantidade: 3, pessoas_criadas: ["p1", "p2"], assinatura: "a", criado_em: "2026-03-01T00:00:00Z", desfeita_em: null }],
  limites_de_gastos: [{ id: "lg1", categoria_id: "k1", tipo: "percentual", valor: "20.00" }],
  contas_fixas: [{ id: "cf1", categoria_id: "k1", conta_id: "c1", valor: "1500.00", dia: 10, inicio: "2026-12-01" }],
  ativos: [{ id: "a1", tipo: "fii", codigo: "ABCD11", nome: null, conta_id: "c1" }],
  operacoes_de_ativos: [{ id: "o1", ativo_id: "a1", tipo: "compra", data: "2026-12-01", quantidade: "10.50000000", preco: 0.12345678, custos: "4.9" }],
  cotacoes_de_ativos: [{ id: "q1", ativo_id: "a1", data: "2026-12-05", preco: "101.00000000", origem: "manual" }],
  titulos_de_renda_fixa: [{ id: "t1", tipo: "cdb", nome: "CDB X", indexador: "cdi", taxa: "110.0000", vencimento: null, conta_id: null }],
  movimentos_de_renda_fixa: [{ id: "m1", titulo_id: "t1", tipo: "saldo_inicial", data: "2026-12-01", valor: "1200.00", investido: "1000.00", resgate_total: false }],
  investimento_em_imoveis: [{ id: "iv1", nome: "Casa", empresa_id: null, valor_previsto: "350000.00", unidades: 1, saldo_inicial: "0.00", data_saldo_inicial: "2026-01-01" }],
  vendas_dos_imoveis: [{ id: "vi1", imovel_id: "iv1", descricao: "Apto 01", unidades: 1, data: "2026-06-01", valor: "190000.00" }],
  gastos_dos_imoveis: [{ id: "gi1", imovel_id: "iv1", etapa: "terreno", data: "2026-01-10", valor: "100000.00" }],
  plano_para_o_futuro: [{ salvo_em: "2026-12-10", idade_atual: 40, idade_parar: 65, renda_desejada: "8000.00", aporte_mensal: "1500.00", taxa_real: "4.00", cenario: "Intermediário" }],
};

describe("valorCsv", () => {
  it("dinheiro com vírgula, sim/não, listas e vazios", () => {
    expect(valorCsv("valor", "289.90")).toBe("289,90");
    expect(valorCsv("saldo_inicial", 100)).toBe("100,00");
    expect(valorCsv("saldo", "248000.00")).toBe("248000,00");
    expect(valorCsv("ordem", 3)).toBe("3");
    expect(valorCsv("ativa", false)).toBe("não");
    expect(valorCsv("pessoas_criadas", ["a", "b"])).toBe("a, b");
    expect(valorCsv("observacao", null)).toBe("");
    // Carteira: cotas e preço com até 8 casas, sem arredondar; custos em reais.
    expect(valorCsv("quantidade", "10.50000000")).toBe("10,5");
    expect(valorCsv("preco", 0.12345678)).toBe("0,12345678");
    expect(valorCsv("preco", "101.00000000")).toBe("101");
    expect(valorCsv("custos", "4.9")).toBe("4,90");
  });
});

describe("tabelaCsv", () => {
  it("cabeçalho e aspas quando preciso", () => {
    const csv = tabelaCsv(["id", "nome"], dados.pessoas);
    expect(csv).toBe('﻿id;nome\r\np1;"Empresa; Ltda"\r\n');
  });
});

describe("lancamentosLegiveis", () => {
  it("em ordem de vencimento, com nomes, e volta pela importação sem erros", () => {
    const csv = lancamentosLegiveis(dados);
    const linhas = csv.replace(/^﻿/, "").trimEnd().split("\r\n");
    expect(linhas[1]).toBe('despesa;01/03/2026;;289,90;1,20;;;Moradia · Energia;Banco B · Conta corrente;;;Pessoal;;"linha ""com"" aspas"');
    expect(linhas[3]).toBe("transferencia;10/03/2026;10/03/2026;1000,00;;;;;Banco A · Conta corrente;Banco B · Conta corrente;;;;");

    const cadastro: Cadastro = {
      categorias: [
        { id: "k1", nome: "Energia", grupo: "Moradia", natureza: "despesa", ativa: true },
        { id: "k2", nome: "Salário", grupo: "Trabalho", natureza: "receita", ativa: true },
      ],
      contas: [
        { id: "c1", nome: "Conta corrente", instituicao: "Banco A", ativa: true },
        { id: "c2", nome: "Conta corrente", instituicao: "Banco B", ativa: true },
      ],
      centros: [{ id: "cc1", nome: "Pessoal", ativo: true }],
      formas: [{ id: "f1", nome: "Pix", ativa: true }],
      pessoas: [{ id: "p1", nome: "Empresa; Ltda" }],
    };
    const r = conferirImportacao(csv, cadastro, "2026-12-01");
    expect(r.erros).toEqual([]);
    expect(r.linhas.map((l) => [l.tipo, l.valor, l.juros, l.conta_id, l.conta_destino_id, l.pessoa_id])).toEqual([
      ["despesa", 289.9, 1.2, "c2", null, null],
      ["receita", 4500, 0, "c1", null, "p1"],
      ["transferencia", 1000, 0, "c1", "c2", null],
    ]);
  });
});

describe("arquivosMeusDados", () => {
  it("LEIA-ME, lançamentos legíveis e uma tabela por arquivo", () => {
    const arquivos = arquivosMeusDados(dados, "maria@exemplo.com", "01/12/2026 19:00");
    expect(arquivos.map((a) => a.nome)).toEqual([
      "LEIA-ME.txt",
      "lancamentos.csv",
      "dados-completos/perfil.csv",
      "dados-completos/contas.csv",
      "dados-completos/grupos.csv",
      "dados-completos/categorias.csv",
      "dados-completos/centros_de_custo.csv",
      "dados-completos/formas_de_pagamento.csv",
      "dados-completos/pessoas.csv",
      "dados-completos/empresas.csv",
      "dados-completos/bens.csv",
      "dados-completos/avaliacoes_de_bens.csv",
      "dados-completos/dividas.csv",
      "dados-completos/saldos_de_dividas.csv",
      "dados-completos/lancamentos.csv",
      "dados-completos/importacoes.csv",
      "dados-completos/limites_de_gastos.csv",
      "dados-completos/contas_fixas.csv",
      "dados-completos/ativos.csv",
      "dados-completos/operacoes_de_ativos.csv",
      "dados-completos/cotacoes_de_ativos.csv",
      "dados-completos/titulos_de_renda_fixa.csv",
      "dados-completos/movimentos_de_renda_fixa.csv",
      "dados-completos/investimento_em_imoveis.csv",
      "dados-completos/vendas_dos_imoveis.csv",
      "dados-completos/gastos_dos_imoveis.csv",
      "dados-completos/plano_para_o_futuro.csv",
    ]);
    expect(arquivos[0].conteudo).toContain("lancamentos.csv: 3 linhas");
    expect(arquivos[0].conteudo).toContain("bens.csv: 0 linhas");
  });
});
