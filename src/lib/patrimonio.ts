// Patrimônio (R10): bens + saldos das contas − dívidas.
// Funções puras usadas pela tela /patrimonio e pelas ações (validação).

import { dataValida } from "./datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";

export type Especie = "bem" | "divida";

export const TIPOS_BEM = [
  { valor: "imovel", rotulo: "Imóvel (casa, apartamento, terreno, sala)" },
  { valor: "veiculo", rotulo: "Veículo (carro, moto)" },
  { valor: "participacao", rotulo: "Participação em empresa (cotas, ações fora da corretora)" },
  { valor: "outro", rotulo: "Outro (equipamentos, joias, obras de arte…)" },
] as const;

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
    dividas: Number(l.dividas),
    liquido: Number(l.liquido),
  }));
}

export type Camada = { chave: "bens" | "contas" | "dividas"; de: number; ate: number };

/**
 * Pedaços da coluna empilhada de um mês, a partir do zero: para cima, contas (se
 * positivas) e bens; para baixo, contas (se negativas) e dívidas. Pedaços vazios saem.
 */
export function camadasDoMes(m: Pick<MesPatrimonio, "bens" | "contas" | "dividas">): Camada[] {
  const camadas: Camada[] = [];
  let cima = 0;
  let baixo = 0;
  const empilhar = (chave: Camada["chave"], valor: number) => {
    if (valor > 0) { camadas.push({ chave, de: cima, ate: cima + valor }); cima += valor; }
    else if (valor < 0) { camadas.push({ chave, de: baixo, ate: baixo + valor }); baixo += valor; }
  };
  empilhar("contas", m.contas);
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
