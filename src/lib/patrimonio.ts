// Patrimônio (R10): bens materiais + saldos das contas + investimentos (R14) + empresas − dívidas.
// Funções puras usadas pela tela /patrimonio e pelas ações (validação).

import { dataValida, somarMeses } from "./datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";

export type Especie = "bem" | "divida";

export const TIPOS_BEM = [
  { valor: "imovel", rotulo: "Imóvel (casa, apartamento, terreno, sala)" },
  { valor: "veiculo", rotulo: "Veículo (carro, moto)" },
  { valor: "participacao", rotulo: "Participação em empresa (cotas, ações fora da corretora)" },
  { valor: "outro", rotulo: "Outro (equipamentos, joias, obras de arte…)" },
] as const satisfies readonly { valor: string; rotulo: string }[];

export const TIPOS_DIVIDA = [
  { valor: "financiamento", rotulo: "Financiamento (imóvel, veículo)" },
  { valor: "emprestimo", rotulo: "Empréstimo (banco, consignado, pessoal)" },
  { valor: "outro", rotulo: "Outra dívida" },
] as const;

const NOMES_TIPO: Record<string, string> = {
  imovel: "Imóvel",
  veiculo: "Veículo",
  participacao: "Participação",
  financiamento: "Financiamento",
  emprestimo: "Empréstimo",
  outro: "Outro",
};

export const nomeDoTipo = (tipo: string) => NOMES_TIPO[tipo] ?? tipo;

const tiposValidos = (especie: Especie): readonly string[] =>
  (especie === "bem" ? TIPOS_BEM : TIPOS_DIVIDA).map((t) => t.valor);

export type ErrosItem = {
  nome?: string;
  tipo?: string;
  valor?: string;
  data?: string;
  observacao?: string;
  data_fim?: string;
};

export type ItemValidado = {
  nome: string;
  tipo: string;
  observacao: string | null;
  /** data_saida (bem) ou data_quitacao (dívida). */
  dataFim: string | null;
};

/** Cadastro de um bem ou dívida (sem o valor). */
export function validarItem(
  especie: Especie,
  campos: { nome: string; tipo: string; observacao: string; dataFim: string },
): { erros: ErrosItem; item?: ItemValidado } {
  const erros: ErrosItem = {};
  const nome = campos.nome.trim().replace(/\s+/g, " ");
  const observacao = campos.observacao.trim();
  if (!nome) erros.nome = especie === "bem" ? 'Dê um nome ao bem, como "Apartamento" ou "Carro".' : 'Dê um nome à dívida, como "Financiamento do apartamento".';
  else if (nome.length > 120) erros.nome = "Use no máximo 120 caracteres.";
  if (!tiposValidos(especie).includes(campos.tipo)) erros.tipo = "Escolha o tipo.";
  if (observacao.length > 500) erros.observacao = "Use no máximo 500 caracteres.";
  if (campos.dataFim && !dataValida(campos.dataFim)) erros.data_fim = "Escolha uma data válida ou deixe em branco.";
  if (Object.keys(erros).length > 0) return { erros };
  return { erros, item: { nome, tipo: campos.tipo, observacao: observacao || null, dataFim: campos.dataFim || null } };
}

/** Valor de uma avaliação (bem) ou saldo devedor (dívida), com a data. */
export function validarValor(
  especie: Especie,
  campos: { valor: string; data: string },
  hoje: string,
): { erros: ErrosItem; valor?: number; data?: string } {
  const erros: ErrosItem = {};
  const valor = lerValor(campos.valor.trim());
  if (campos.valor.trim() === "" || valor === null) {
    erros.valor = especie === "bem" ? "Informe quanto o bem vale, como 350.000,00." : "Informe quanto falta pagar, como 120.000,00.";
  } else if (valor < 0) erros.valor = "Use um valor positivo (sem o sinal de menos).";
  else if (valor > VALOR_MAXIMO) erros.valor = TEXTO_VALOR_MAXIMO;
  if (!dataValida(campos.data)) erros.data = "Escolha uma data válida.";
  else if (campos.data > hoje) erros.data = "Use a data de hoje ou uma data passada.";
  if (Object.keys(erros).length > 0) return { erros };
  return { erros, valor: valor as number, data: campos.data };
}

export type ErrosPrestacoes = {
  valor_divida?: string;
  prestacoes_total?: string;
  prestacao_inicial?: string;
  valor_prestacao?: string;
  primeiro_vencimento?: string;
  conta_id?: string;
  categoria_id?: string;
};

export type Prestacoes = {
  /** Quanto foi emprestado/financiado no contrato. */
  valorDivida: number;
  total: number;
  inicial: number;
  valor: number;
  /** Vencimento da prestação "inicial"; as seguintes, mês a mês no mesmo dia. */
  vencimento: string;
  contaId: string;
  categoriaId: string;
};

export const MAXIMO_PRESTACOES = 600;

const inteiro = (texto: string) => (/^\d{1,4}$/.test(texto.trim()) ? Number(texto.trim()) : null);

/**
 * Dívida em prestações (R22): total do contrato, número da próxima (dívida já em
 * andamento: "próxima é a 31 de 60"; vazio = 1), valor igual em todas, vencimento
 * da próxima, conta e categoria de despesa.
 */
export function validarPrestacoes(campos: {
  valorDivida: string;
  total: string;
  proxima: string;
  valor: string;
  vencimento: string;
  contaId: string;
  categoriaId: string;
}): { erros: ErrosPrestacoes; prestacoes?: Prestacoes } {
  const erros: ErrosPrestacoes = {};
  const total = inteiro(campos.total);
  const inicial = campos.proxima.trim() === "" ? 1 : inteiro(campos.proxima);
  const valor = lerValor(campos.valor.trim());
  const valorDivida = lerValor(campos.valorDivida.trim());
  if (total === null || total < 2 || total > MAXIMO_PRESTACOES) {
    erros.prestacoes_total = `Informe o total de prestações do contrato, de 2 a ${MAXIMO_PRESTACOES}.`;
  }
  if (inicial === null || inicial < 1) erros.prestacao_inicial = "Informe o número da próxima prestação a pagar, como 31.";
  else if (total !== null && !erros.prestacoes_total && inicial > total) {
    erros.prestacao_inicial = `A próxima prestação não pode passar do total (${total}).`;
  }
  if (campos.valor.trim() === "" || valor === null || valor <= 0) erros.valor_prestacao = "Informe o valor de cada prestação, como 1.250,00.";
  else if (valor > VALOR_MAXIMO) erros.valor_prestacao = TEXTO_VALOR_MAXIMO;
  if (campos.valorDivida.trim() === "" || valorDivida === null || valorDivida <= 0) {
    erros.valor_divida = "Informe o valor da dívida (quanto pegou ou financiou), como 45.000,00.";
  } else if (valorDivida > VALOR_MAXIMO) erros.valor_divida = TEXTO_VALOR_MAXIMO;
  else if (total !== null && !erros.prestacoes_total && valor !== null && !erros.valor_prestacao && Math.round(valorDivida * 100) > total * Math.round(valor * 100)) {
    erros.valor_divida = "O valor da dívida não pode ser maior que a soma de todas as prestações.";
  }
  if (!dataValida(campos.vencimento)) erros.primeiro_vencimento = "Escolha o vencimento da próxima prestação.";
  if (!campos.contaId) erros.conta_id = "Escolha a conta de onde sai o pagamento.";
  if (!campos.categoriaId) erros.categoria_id = "Escolha a categoria das prestações.";
  if (Object.keys(erros).length > 0) return { erros };
  return {
    erros,
    prestacoes: {
      valorDivida: valorDivida as number,
      total: total as number,
      inicial: inicial as number,
      valor: valor as number,
      vencimento: campos.vencimento,
      contaId: campos.contaId,
      categoriaId: campos.categoriaId,
    },
  };
}

/**
 * Juros contidos na prestação nº numero (igual à função juros_da_prestacao do banco):
 * (total × valor − valor da dívida) ÷ total, em centavos; a última leva a diferença.
 */
export function jurosDaPrestacao(total: number, valor: number, valorDivida: number | null, numero: number): number {
  const valorCent = Math.round(valor * 100);
  const cent = Math.max(0, total * valorCent - Math.round((valorDivida ?? total * valor) * 100));
  const base = Math.floor(cent / total);
  return Math.min(valorCent, numero === total ? cent - base * (total - 1) : base) / 100;
}

/**
 * Resumo das prestações (R22): quantas serão criadas, soma do contrato, juros (custo da
 * dívida), juros por prestação, saldo devedor inicial (a amortização das que faltam) e
 * o vencimento da última.
 */
export function resumoDasPrestacoes(p: Pick<Prestacoes, "valorDivida" | "total" | "inicial" | "valor" | "vencimento">) {
  const quantidade = p.total - p.inicial + 1;
  const valorCent = Math.round(p.valor * 100);
  const somaContrato = (p.total * valorCent) / 100;
  const juros = Math.max(0, p.total * valorCent - Math.round(p.valorDivida * 100)) / 100;
  let saldoCent = 0;
  let jurosRestantesCent = 0;
  for (let n = p.inicial; n <= p.total; n++) {
    const j = Math.round(jurosDaPrestacao(p.total, p.valor, p.valorDivida, n) * 100);
    jurosRestantesCent += j;
    saldoCent += valorCent - j;
  }
  return {
    quantidade,
    somaContrato,
    juros,
    jurosPorPrestacao: jurosDaPrestacao(p.total, p.valor, p.valorDivida, 1),
    jurosRestantes: jurosRestantesCent / 100,
    saldo: saldoCent / 100,
    ultimoVencimento: somarMeses(p.vencimento, quantidade - 1),
  };
}

export type Historico = { data: string; valor: number }[];

/** O valor que vale numa data: o registro mais recente até ela (ou null se não houver). */
export function valorNaData(historico: Historico, data: string): { data: string; valor: number } | null {
  let melhor: { data: string; valor: number } | null = null;
  for (const h of historico) {
    if (h.data <= data && (!melhor || h.data > melhor.data)) melhor = h;
  }
  return melhor;
}

/** Conta na data? Bem vendido ou dívida quitada deixam de contar a partir da data de fim. */
export const contaNaData = (dataFim: string | null, data: string) => !dataFim || dataFim > data;

export type MesPatrimonio = {
  mes: string;
  data: string;
  bens: number;
  contas: number;
  /** Carteira de investimentos (R14): quantidade × último preço conhecido. */
  investimentos: number;
  /** Empresas: capital social × participação, ou o valor da participação informado. */
  empresas: number;
  dividas: number;
  liquido: number;
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Rótulo curto do mês ("dez", e "jan/27" na virada do ano). */
export function rotuloDoMes(mesIso: string): string {
  const m = Number(mesIso.slice(5, 7));
  return MESES[m - 1] + (m === 1 ? `/${mesIso.slice(2, 4)}` : "");
}

/** Linhas de patrimonio_mensal (o banco devolve números como texto às vezes) em números. */
export function serieDoPatrimonio(linhas: Record<string, unknown>[]): MesPatrimonio[] {
  return linhas.map((l) => ({
    mes: String(l.mes),
    data: String(l.data),
    bens: Number(l.bens),
    contas: Number(l.contas),
    investimentos: Number(l.investimentos ?? 0),
    empresas: Number(l.empresas ?? 0),
    dividas: Number(l.dividas),
    liquido: Number(l.liquido),
  }));
}

/** Soma a renda fixa (calculada no app, R14 etapa 3) aos investimentos e ao líquido de cada mês. */
export function comRendaFixa(serie: MesPatrimonio[], rendaFixaNaData: (data: string) => number): MesPatrimonio[] {
  return serie.map((m) => {
    const rf = rendaFixaNaData(m.data);
    if (!rf) return m;
    return {
      ...m,
      investimentos: Math.round((m.investimentos + rf) * 100) / 100,
      liquido: Math.round((m.liquido + rf) * 100) / 100,
    };
  });
}

export type Camada = { chave: "bens" | "contas" | "investimentos" | "empresas" | "dividas"; de: number; ate: number };

/**
 * Pedaços da coluna empilhada de um mês, a partir do zero: para cima, contas (se
 * positivas), investimentos, empresas e bens; para baixo, contas (se negativas) e dívidas.
 * Pedaços vazios saem.
 */
export function camadasDoMes(
  m: Pick<MesPatrimonio, "bens" | "contas" | "dividas"> & { investimentos?: number; empresas?: number },
): Camada[] {
  const camadas: Camada[] = [];
  let cima = 0;
  let baixo = 0;
  const empilhar = (chave: Camada["chave"], valor: number) => {
    if (valor > 0) { camadas.push({ chave, de: cima, ate: cima + valor }); cima += valor; }
    else if (valor < 0) { camadas.push({ chave, de: baixo, ate: baixo + valor }); baixo += valor; }
  };
  empilhar("contas", m.contas);
  empilhar("investimentos", m.investimentos ?? 0);
  empilhar("empresas", m.empresas ?? 0);
  empilhar("bens", m.bens);
  empilhar("dividas", -m.dividas);
  return camadas;
}

/** Variação do patrimônio líquido entre o primeiro e o último mês da série. */
export function variacao(serie: MesPatrimonio[]): { valor: number; percentual: number | null } | null {
  if (serie.length < 2) return null;
  const primeiro = serie[0].liquido;
  const ultimo = serie[serie.length - 1].liquido;
  const valor = Math.round((ultimo - primeiro) * 100) / 100;
  const percentual = primeiro > 0 ? Math.round((valor / primeiro) * 1000) / 10 : null;
  return { valor, percentual };
}
