import { describe, expect, it } from "vitest";
import {
  COLUNAS,
  conferirImportacao,
  decodificarArquivo,
  lerCsv,
  lerData,
  modeloCsv,
  type Cadastro,
} from "./importacao";

const HOJE = "2026-12-01";
const CAB = COLUNAS.join(";");

// Cadastro parecido com o padrão de um usuário novo, mais duas contas.
const cadastro: Cadastro = {
  categorias: [
    { id: "c-aluguel", nome: "Aluguel ou financiamento", grupo: "Moradia", natureza: "despesa", ativa: true },
    { id: "c-energia", nome: "Energia", grupo: "Moradia", natureza: "despesa", ativa: true },
    { id: "c-internet", nome: "Internet e telefone", grupo: "Moradia", natureza: "despesa", ativa: true },
    { id: "c-honor", nome: "Honorários e serviços", grupo: "Trabalho", natureza: "receita", ativa: true },
    { id: "c-outras-r", nome: "Outros", grupo: "Outras receitas", natureza: "receita", ativa: true },
    { id: "c-outras-d1", nome: "Outros", grupo: "Casa", natureza: "despesa", ativa: true },
    { id: "c-outras-d2", nome: "Outros", grupo: "Trabalho", natureza: "despesa", ativa: true },
    { id: "c-velha", nome: "Antiga", grupo: "Moradia", natureza: "despesa", ativa: false },
  ],
  contas: [
    { id: "k-cc", nome: "Conta corrente", instituicao: "Banco Horizonte", ativa: true },
    { id: "k-poup", nome: "Poupança", instituicao: "Banco Horizonte", ativa: true },
    { id: "k-cc2", nome: "Conta corrente", instituicao: "Banco Sol", ativa: true },
    { id: "k-cart", nome: "Carteira", instituicao: null, ativa: true },
    { id: "k-fechada", nome: "Conta antiga", instituicao: null, ativa: false },
  ],
  centros: [{ id: "cc-casa", nome: "Pessoal", ativo: true }, { id: "cc-trab", nome: "Profissional", ativo: true }],
  formas: [{ id: "f-pix", nome: "Pix", ativa: true }, { id: "f-boleto", nome: "Boleto", ativa: true }],
  pessoas: [{ id: "p-imob", nome: "Imobiliária Lar Feliz" }],
};

/** Monta uma linha do CSV a partir de alguns campos (os outros ficam vazios). */
function linha(c: Partial<Record<(typeof COLUNAS)[number], string>>): string {
  return COLUNAS.map((k) => c[k] ?? "").join(";");
}
const conferir = (...linhas: string[]) => conferirImportacao([CAB, ...linhas].join("\n"), cadastro, HOJE);

describe("lerCsv", () => {
  it("lê aspas, ponto e vírgula e quebra de linha dentro do campo, BOM e \\r\\n", () => {
    const r = lerCsv('﻿a;b\r\n"x;1";"diz ""oi""\nok"\r\n\r\nz;w\r\n');
    expect(r).toEqual([
      { numero: 1, campos: ["a", "b"] },
      { numero: 2, campos: ["x;1", 'diz "oi"\nok'] },
      { numero: 5, campos: ["z", "w"] },
    ]);
  });
});

describe("lerData", () => {
  it("aceita DD/MM/AAAA, D/M/AAAA e AAAA-MM-DD", () => {
    expect(lerData("10/03/2026")).toBe("2026-03-10");
    expect(lerData("1/3/2026")).toBe("2026-03-01");
    expect(lerData("2026-03-10")).toBe("2026-03-10");
  });
  it("recusa datas impossíveis e outros formatos", () => {
    for (const t of ["31/02/2026", "10-03-2026", "03/10/26", "", "amanhã"]) expect(lerData(t)).toBeNull();
  });
});

describe("conferirImportacao", () => {
  it("o modelo para baixar é aceito sem erros num cadastro padrão", () => {
    const padrao: Cadastro = {
      ...cadastro,
      contas: [
        { id: "k-cc", nome: "Conta corrente", instituicao: null, ativa: true },
        { id: "k-poup", nome: "Poupança", instituicao: null, ativa: true },
      ],
      formas: [...cadastro.formas, { id: "f-transf", nome: "Transferência bancária", ativa: true }],
    };
    const r = conferirImportacao(modeloCsv(), padrao, HOJE);
    expect(r.erroGeral).toBeNull();
    expect(r.erros).toEqual([]);
    expect(r.linhas).toHaveLength(5);
    expect(r.pessoasNovas).toEqual(["Imobiliária Exemplo", "Cliente Exemplo"]);
  });

  it("converte uma despesa paga com atraso, com juros e multa", () => {
    const r = conferir(
      linha({
        tipo: "Despesa", vencimento: "10/03/2026", pagamento: "14/03/2026", valor: "1.289,90", juros: "1,20",
        multa: "5,80", categoria: "energia", conta: "Banco Horizonte · Conta corrente", centro_custo: "casa",
        forma_pagamento: "PIX", observacao: "conta de luz",
      }),
    );
    expect(r.erros).toEqual([]);
    expect(r.linhas[0]).toEqual({
      linha: 2, tipo: "despesa", data_lancamento: "2026-03-10", data_vencimento: "2026-03-10",
      data_pagamento: "2026-03-14", valor: 1289.9, juros: 1.2, multa: 5.8, desconto: 0, categoria_id: "c-energia",
      conta_id: "k-cc", conta_destino_id: null, centro_custo_id: "cc-casa", forma_pagamento_id: "f-pix",
      pessoa_id: null, pessoa_nova: null, observacao: "conta de luz",
    });
  });

  it("pagamento vazio = em aberto; pagamento antes do vencimento vira a data do lançamento", () => {
    const r = conferir(
      linha({ tipo: "despesa", vencimento: "20/12/2026", valor: "149,90", categoria: "Internet e telefone", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "20/11/2026", pagamento: "18/11/2026", valor: "10", categoria: "Energia", conta: "Carteira" }),
    );
    expect(r.erros).toEqual([]);
    expect(r.linhas[0].data_pagamento).toBeNull();
    expect(r.linhas[1].data_lancamento).toBe("2026-11-18");
  });

  it("transferência: sem categoria, com destino diferente da origem", () => {
    const ok = conferir(linha({ tipo: "transferência", vencimento: "25/03/2026", pagamento: "25/03/2026", valor: "1000", conta: "Banco Horizonte · Conta corrente", conta_destino: "Poupança" }));
    expect(ok.erros).toEqual([]);
    expect(ok.linhas[0]).toMatchObject({ tipo: "transferencia", categoria_id: null, conta_id: "k-cc", conta_destino_id: "k-poup" });

    const erros = conferir(
      linha({ tipo: "transferencia", vencimento: "25/03/2026", valor: "10", conta: "Poupança" }),
      linha({ tipo: "transferencia", vencimento: "25/03/2026", valor: "10", conta: "Poupança", conta_destino: "Poupança" }),
      linha({ tipo: "transferencia", vencimento: "25/03/2026", valor: "10", conta: "Poupança", conta_destino: "Carteira", categoria: "Energia", juros: "1" }),
    );
    expect(erros.linhas).toHaveLength(0);
    expect(erros.erros.map((e) => e.mensagens)).toEqual([
      ["Transferência precisa da conta de destino (coluna conta_destino)."],
      ["A conta de destino precisa ser diferente da conta de origem."],
      ["Transferência não tem juros, multa nem desconto.", "Transferência não tem categoria: deixe a coluna vazia."],
    ]);
  });

  it("aponta cada problema na linha certa, sem parar nas outras", () => {
    const r = conferir(
      linha({ tipo: "gasto", vencimento: "10/03/2026", valor: "10", categoria: "Energia", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "31/02/2026", valor: "dez", categoria: "Energia", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "-50", categoria: "Energia", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", pagamento: "02/12/2026", valor: "50", categoria: "Energia", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "50", categoria: "Energia", conta: "Carteira" }),
    );
    expect(r.linhas.map((l) => l.linha)).toEqual([6]);
    expect(r.erros).toEqual([
      { linha: 2, mensagens: ['Tipo "gasto" inválido: use receita, despesa ou transferencia.'] },
      { linha: 3, mensagens: ['Vencimento "31/02/2026" inválido: use DD/MM/AAAA.', 'Valor "dez" inválido: use o formato 1.234,56.'] },
      { linha: 4, mensagens: ["O valor precisa ser maior que zero. O tipo já diz se é receita ou despesa."] },
      { linha: 5, mensagens: ["O pagamento não pode ser no futuro. Deixe vazio para ficar em aberto."] },
    ]);
  });

  it("categoria: do tipo errado, inexistente, desativada ou repetida em dois grupos", () => {
    const r = conferir(
      linha({ tipo: "receita", vencimento: "10/03/2026", valor: "10", categoria: "Energia", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Mercado", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Antiga", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Outros", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Trabalho · Outros", conta: "Carteira" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", conta: "Carteira" }),
    );
    expect(r.erros.map((e) => e.mensagens[0])).toEqual([
      'A categoria "Energia" é de despesa, mas a linha é receita.',
      'A categoria "Mercado" não existe no seu plano de contas.',
      'A categoria "Antiga" está desativada no plano de contas.',
      'Há mais de uma categoria "Outros". Escreva com o grupo, como "Grupo · Outros".',
      "Falta a categoria da despesa.",
    ]);
    expect(r.linhas.map((l) => l.categoria_id)).toEqual(["c-outras-d2"]);
  });

  it("conta: inexistente, desativada ou com o mesmo nome em dois bancos", () => {
    const r = conferir(
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Energia", conta: "Nubank" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Energia", conta: "Conta antiga" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Energia", conta: "Conta corrente" }),
      linha({ tipo: "despesa", vencimento: "10/03/2026", valor: "10", categoria: "Energia", conta: "banco sol · conta corrente" }),
    );
    expect(r.erros.map((e) => e.mensagens[0])).toEqual([
      'A conta "Nubank" não existe. Cadastre a conta antes ou corrija o nome.',
      'A conta "Conta antiga" está desativada. Reative a conta para importar nela.',
      'Há mais de uma conta chamada "Conta corrente". Escreva com a instituição, como "Banco · Conta corrente".',
    ]);
    expect(r.linhas[0].conta_id).toBe("k-cc2");
  });

  it("pessoas: usa a cadastrada (sem acento ou maiúscula importar) e junta as novas repetidas", () => {
    const r = conferir(
      linha({ tipo: "despesa", vencimento: "05/03/2026", valor: "1850", categoria: "Aluguel ou financiamento", conta: "Carteira", pessoa: "imobiliaria lar feliz" }),
      linha({ tipo: "receita", vencimento: "05/03/2026", valor: "100", categoria: "Honorários e serviços", conta: "Carteira", pessoa: "Clínica  Nova" }),
      linha({ tipo: "receita", vencimento: "06/03/2026", valor: "100", categoria: "Honorarios e servicos", conta: "Carteira", pessoa: "CLINICA NOVA" }),
      linha({ tipo: "receita", vencimento: "07/03/2026", valor: "zero", categoria: "Honorários e serviços", conta: "Carteira", pessoa: "Só com erro" }),
    );
    expect(r.linhas.map((l) => [l.pessoa_id, l.pessoa_nova])).toEqual([
      ["p-imob", null],
      [null, "Clínica Nova"],
      [null, "Clínica Nova"],
    ]);
    expect(r.pessoasNovas).toEqual(["Clínica Nova"]);
  });

  it("cabeçalho em outra ordem, colunas extras ignoradas e separador vírgula", () => {
    const texto = 'Conta,Valor,Tipo,Vencimento,Categoria,Extra\nCarteira,"1.234,56",despesa,10/03/2026,Energia,x\n';
    const r = conferirImportacao(texto, cadastro, HOJE);
    expect(r.erros).toEqual([]);
    expect(r.linhas[0].valor).toBe(1234.56);
    expect(r.colunasIgnoradas).toEqual(["Extra"]);
  });

  it("erros gerais: vazio, sem lançamentos, sem colunas obrigatórias e acima do limite", () => {
    expect(conferirImportacao("", cadastro, HOJE).erroGeral).toBe("O arquivo está vazio.");
    expect(conferirImportacao(`${CAB}\n`, cadastro, HOJE).erroGeral).toMatch(/só tem a linha dos nomes/);
    expect(conferirImportacao("tipo;valor\ndespesa;10", cadastro, HOJE).erroGeral).toBe(
      "Faltam colunas obrigatórias na primeira linha: vencimento, conta. Use o modelo para baixar como base.",
    );
    const muitas = Array.from({ length: 5001 }, () => linha({ tipo: "despesa" })).join("\n");
    expect(conferirImportacao(`${CAB}\n${muitas}`, cadastro, HOJE).erroGeral).toMatch(/5001 lançamentos. O limite é 5000/);
  });

  it("lê o arquivo em UTF-8 ou no formato antigo do Excel (Windows-1252)", () => {
    const utf8 = new TextEncoder().encode("categoria\nHonorários e serviços");
    expect(decodificarArquivo(utf8)).toBe("categoria\nHonorários e serviços");
    // "Honorários" em Windows-1252: o "á" é o byte 0xE1 sozinho
    const ansi = Uint8Array.from([0x48, 0x6f, 0x6e, 0x6f, 0x72, 0xe1, 0x72, 0x69, 0x6f, 0x73, 0x20, 0x80]);
    expect(decodificarArquivo(ansi)).toBe("Honorários €");
  });

  it("o modelo começa com BOM e tem a linha de cabeçalho com todas as colunas", () => {
    const m = modeloCsv();
    expect(m.startsWith("﻿")).toBe(true);
    expect(m.slice(1).split("\r\n")[0]).toBe(CAB);
  });
});
