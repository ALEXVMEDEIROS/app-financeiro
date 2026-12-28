// Exportação "Meus dados" (LGPD, direito de acesso e portabilidade; F5, sessão 15).
// Funções puras: recebem as linhas lidas do banco e devolvem os arquivos do .zip.

import { numeroCsv } from "./exportar";
import { campoCsv, COLUNAS } from "./importacao";
import type { ArquivoZip } from "./zip";

/** Tabelas exportadas, com as colunas (sem usuario_id, que é sempre a própria pessoa). */
export const TABELAS = {
  perfil: ["id", "nome", "plano", "criado_em", "boas_vindas_em", "ofertas_aceitas_em", "ofertas_retiradas_em"],
  contas: ["id", "nome", "instituicao", "tipo", "codigo_banco", "agencia", "numero_conta", "saldo_inicial", "data_saldo_inicial", "ativa", "proposito", "meta", "empresa_id", "criado_em"],
  grupos: ["id", "nome", "natureza", "ordem", "ativo", "criado_em"],
  categorias: ["id", "nome", "grupo_id", "ativa", "criado_em"],
  centros_de_custo: ["id", "nome", "ativo", "criado_em"],
  formas_de_pagamento: ["id", "nome", "parcelas_max", "dias_recebimento", "ativa", "criado_em"],
  pessoas: ["id", "nome", "tipo", "documento", "contato", "logradouro", "numero", "complemento", "bairro", "cep", "cidade", "uf", "descricao", "ativa", "criado_em"],
  empresas: ["id", "nome", "razao_social", "cnpj", "regime", "participacao", "capital_social", "atividade", "observacao", "data_saida", "criado_em"],
  bens: ["id", "nome", "tipo", "data_saida", "observacao", "ativo", "empresa_id", "criado_em"],
  avaliacoes_de_bens: ["id", "bem_id", "data", "valor", "criado_em"],
  dividas: ["id", "nome", "tipo", "bem_id", "data_quitacao", "observacao", "ativo", "valor_divida", "prestacoes_total", "prestacao_inicial", "valor_prestacao", "primeiro_vencimento", "conta_id", "categoria_id", "tipo_credito", "data_contrato", "taxa_contrato", "taxa_contrato_periodo", "criado_em"],
  saldos_de_dividas: ["id", "divida_id", "data", "saldo", "criado_em"],
  lancamentos: ["id", "tipo", "data_lancamento", "data_vencimento", "data_pagamento", "valor", "juros", "multa", "desconto", "categoria_id", "conta_id", "conta_destino_id", "investimento_imovel", "imovel_id", "centro_custo_id", "pessoa_id", "forma_pagamento_id", "observacao", "parcela_num", "parcela_total", "grupo_parcelas_id", "importacao_id", "conta_fixa_id", "divida_id", "juros_embutidos", "tipo_retirada", "misturado", "dono_empresa_id", "criado_em", "atualizado_em"],
  importacoes: ["id", "arquivo", "quantidade", "pessoas_criadas", "assinatura", "criado_em", "desfeita_em"],
  limites_de_gastos: ["id", "categoria_id", "tipo", "valor", "criado_em", "atualizado_em"],
  contas_fixas: ["id", "categoria_id", "conta_id", "valor", "dia", "inicio", "meses", "gerado_ate", "criado_em", "atualizado_em"],
  ativos: ["id", "tipo", "codigo", "nome", "conta_id", "empresa_id", "observacao", "criado_em"],
  operacoes_de_ativos: ["id", "ativo_id", "tipo", "data", "quantidade", "preco", "custos", "valor", "tipo_provento", "lancamento_id", "observacao", "criado_em"],
  cotacoes_de_ativos: ["id", "ativo_id", "data", "preco", "origem", "criado_em"],
  titulos_de_renda_fixa: ["id", "tipo", "nome", "indexador", "taxa", "vencimento", "plano", "tabela_ir", "conta_id", "empresa_id", "moeda", "instituicao", "observacao", "criado_em"],
  movimentos_de_renda_fixa: ["id", "titulo_id", "tipo", "data", "valor", "investido", "cotacao", "cotacao_compra", "resgate_total", "lancamento_id", "observacao", "criado_em"],
  investimento_em_imoveis: ["id", "nome", "empresa_id", "unidades", "saldo_inicial", "data_saldo_inicial", "plano", "total_previsto", "valor_previsto", "bem_id", "data_bem", "observacao", "criado_em"],
  vendas_dos_imoveis: ["id", "imovel_id", "descricao", "unidades", "data", "valor", "lancamento_id", "criado_em"],
  gastos_dos_imoveis: ["id", "imovel_id", "etapa", "data", "valor", "credor", "descricao", "venda_id", "lancamento_id", "criado_em"],
  // Um por pessoa, sem coluna id: a primeira coluna é a da ordem.
  plano_para_o_futuro: ["salvo_em", "idade_atual", "idade_parar", "idade_fim", "renda_desejada", "outra_renda", "ja_tem", "ja_tem_app", "aporte_mensal", "taxa_real", "cenario", "criado_em"],
} as const;

export type NomeTabela = keyof typeof TABELAS;
export type Linha = Record<string, unknown>;

const DINHEIRO = new Set(["saldo_inicial", "meta", "valor", "juros", "multa", "desconto", "saldo", "valor_prestacao", "valor_divida", "juros_embutidos", "custos", "investido", "renda_desejada", "outra_renda", "ja_tem", "ja_tem_app", "aporte_mensal", "valor_previsto", "valor_venda"]);
/** Números com até 8 casas (quantidade de cotas, preço por cota): vírgula, sem arredondar a centavos. */
const DECIMAL = new Set(["quantidade", "preco", "cotacao", "cotacao_compra"]);

/** Um valor do banco como texto de CSV (dinheiro com vírgula, sim/não, listas com vírgula). */
export function valorCsv(coluna: string, v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (Array.isArray(v)) return v.join(", ");
  if (DINHEIRO.has(coluna) && (typeof v === "number" || (typeof v === "string" && v.trim() !== ""))) {
    const n = Number(v);
    return Number.isFinite(n) ? numeroCsv(n) : String(v);
  }
  if (DECIMAL.has(coluna) && (typeof v === "number" || (typeof v === "string" && v.trim() !== ""))) {
    const n = Number(v);
    if (!Number.isFinite(n)) return String(v);
    return n.toFixed(8).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",");
  }
  return String(v);
}

/** Uma tabela inteira em CSV (ponto e vírgula, BOM, cabeçalho com os nomes das colunas). */
export function tabelaCsv(colunas: readonly string[], linhas: Linha[]): string {
  const texto = [colunas.join(";"), ...linhas.map((l) => colunas.map((c) => campoCsv(valorCsv(c, l[c]))).join(";"))];
  return `﻿${texto.join("\r\n")}\r\n`;
}

const dataBr = (iso: unknown) => {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
};

/**
 * Os lançamentos no formato do modelo de importação, com os nomes em vez dos
 * ids: dá para abrir no Excel e também para importar de novo no Sobra Vida.
 * Categoria como "Grupo · Categoria" e conta como "Instituição · Conta", que a
 * importação reconhece mesmo quando há nomes repetidos.
 */
export function lancamentosLegiveis(d: Record<NomeTabela, Linha[]>): string {
  const porId = (linhas: Linha[]) => new Map(linhas.map((l) => [String(l.id), l]));
  const grupos = porId(d.grupos);
  const categorias = porId(d.categorias);
  const contas = porId(d.contas);
  const centros = porId(d.centros_de_custo);
  const formas = porId(d.formas_de_pagamento);
  const pessoas = porId(d.pessoas);
  const nome = (mapa: Map<string, Linha>, id: unknown) => (id ? String(mapa.get(String(id))?.nome ?? "") : "");
  const nomeCategoria = (id: unknown) => {
    const c = id ? categorias.get(String(id)) : undefined;
    if (!c) return "";
    const g = grupos.get(String(c.grupo_id));
    return g ? `${g.nome} · ${c.nome}` : String(c.nome);
  };
  const nomeConta = (id: unknown) => {
    const c = id ? contas.get(String(id)) : undefined;
    if (!c) return "";
    return c.instituicao ? `${c.instituicao} · ${c.nome}` : String(c.nome);
  };
  const ordenados = [...d.lancamentos].sort(
    (a, b) => String(a.data_vencimento).localeCompare(String(b.data_vencimento)) || String(a.criado_em).localeCompare(String(b.criado_em)),
  );
  const linhas = ordenados.map((l) => {
    const zeroVazio = (c: string) => (Number(l[c] ?? 0) === 0 ? "" : valorCsv(c, l[c]));
    const campos: Record<(typeof COLUNAS)[number], string> = {
      tipo: String(l.tipo ?? ""),
      vencimento: dataBr(l.data_vencimento),
      pagamento: dataBr(l.data_pagamento),
      valor: valorCsv("valor", l.valor),
      juros: zeroVazio("juros"),
      multa: zeroVazio("multa"),
      desconto: zeroVazio("desconto"),
      categoria: nomeCategoria(l.categoria_id),
      conta: nomeConta(l.conta_id),
      conta_destino: nomeConta(l.conta_destino_id),
      pessoa: nome(pessoas, l.pessoa_id),
      centro_custo: nome(centros, l.centro_custo_id),
      forma_pagamento: nome(formas, l.forma_pagamento_id),
      observacao: String(l.observacao ?? ""),
    };
    return COLUNAS.map((c) => campoCsv(campos[c])).join(";");
  });
  return `﻿${[COLUNAS.join(";"), ...linhas].join("\r\n")}\r\n`;
}

/** Texto do LEIA-ME que vai dentro do .zip. */
export function leiaMe(email: string, geradoEm: string, contagens: Record<NomeTabela, number>): string {
  const linhas = [
    "Sobra Vida - seus dados",
    "",
    `Conta: ${email}`,
    `Gerado em: ${geradoEm} (horário de Brasília)`,
    "",
    "lancamentos.csv",
    "  Todos os seus lançamentos, com os nomes das categorias, contas e pessoas.",
    "  Está no mesmo formato do modelo de importação: abre no Excel e pode ser",
    "  importado de novo no Sobra Vida (Configurações > Importar lançamentos).",
    "",
    "dados-completos/",
    "  Cada tabela do seu cadastro, com todos os campos guardados, inclusive os",
    "  códigos (id) que ligam uma tabela à outra.",
    "",
    ...(Object.keys(TABELAS) as NomeTabela[]).map((t) => `  ${t}.csv: ${contagens[t]} ${contagens[t] === 1 ? "linha" : "linhas"}`),
    "",
    "Os arquivos usam ponto e vírgula como separador e valores como 1234,56, que o",
    "Excel em português abre direto. Datas em dados-completos estão como AAAA-MM-DD",
    "(datas e horas em UTC).",
    "",
    "Guarde este arquivo em lugar seguro: ele tem todos os seus dados financeiros.",
  ];
  return `${linhas.join("\r\n")}\r\n`;
}

/** Todos os arquivos do .zip. */
export function arquivosMeusDados(d: Record<NomeTabela, Linha[]>, email: string, geradoEm: string): ArquivoZip[] {
  const nomes = Object.keys(TABELAS) as NomeTabela[];
  const contagens = Object.fromEntries(nomes.map((t) => [t, d[t].length])) as Record<NomeTabela, number>;
  return [
    { nome: "LEIA-ME.txt", conteudo: leiaMe(email, geradoEm, contagens) },
    { nome: "lancamentos.csv", conteudo: lancamentosLegiveis(d) },
    ...nomes.map((t) => ({ nome: `dados-completos/${t}.csv`, conteudo: tabelaCsv(TABELAS[t], d[t]) })),
  ];
}
