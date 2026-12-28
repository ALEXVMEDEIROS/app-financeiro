// Carteira de investimentos (R14, etapa 1: ações, FII, ETF, BDR e criptomoedas).
// Funções puras: validação dos formulários e cálculo da posição de cada ativo.
// Preço médio pelo custo médio ponderado (compras somam quantidade e custo, com as
// taxas; vendas baixam o custo pela média e o que passar disso é ganho realizado).
// Este código não indica nem avalia investimentos: só organiza o que a pessoa digitou.

import { dataValida } from "./datas";
import { formatarMoeda, lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";

export const TIPOS_ATIVO = [
  { valor: "acao", rotulo: "Ação" },
  { valor: "fii", rotulo: "Fundo imobiliário (FII)" },
  { valor: "etf", rotulo: "ETF (fundo de índice)" },
  { valor: "bdr", rotulo: "BDR" },
  { valor: "cripto", rotulo: "Criptomoeda" },
  { valor: "outro", rotulo: "Outro negociado em bolsa" },
] as const;

export const TIPOS_PROVENTO = [
  { valor: "dividendo", rotulo: "Dividendo" },
  { valor: "jcp", rotulo: "Juros sobre capital próprio (JCP)" },
  { valor: "rendimento", rotulo: "Rendimento (FII)" },
  { valor: "outro", rotulo: "Outro" },
] as const;

export type TipoAtivo = (typeof TIPOS_ATIVO)[number]["valor"];
export type TipoProvento = (typeof TIPOS_PROVENTO)[number]["valor"];
/** saldo_inicial: o que a pessoa já tinha, pela quantidade e o preço médio (conta como uma compra). */
export type TipoOperacao = "saldo_inicial" | "compra" | "venda" | "provento";

const ROTULO_CURTO: Record<string, string> = { acao: "Ação", fii: "FII", etf: "ETF", bdr: "BDR", cripto: "Criptomoeda", outro: "Outro" };
/** Criptomoeda usa os mesmos cálculos da bolsa, mas aparece num bloco próprio. */
export const ehCripto = (a: { tipo: string }) => a.tipo === "cripto";
export const nomeDoTipoAtivo = (tipo: string) => ROTULO_CURTO[tipo] ?? tipo;
export const nomeDoProvento = (tipo: string) =>
  TIPOS_PROVENTO.find((t) => t.valor === tipo)?.rotulo ?? tipo;

/** Maior quantidade e maior preço por cota aceitos (o banco guarda numeric(24,8) e (18,8)). */
export const QUANTIDADE_MAXIMA = 999_999_999_999;
export const PRECO_MAXIMO = 9_999_999_999;

/**
 * Número com até 8 casas decimais, escrito do jeito brasileiro ("1.234,5" ou "0,125").
 * Sem vírgula, um ponto seguido de exatamente 3 dígitos é milhar ("1.234"), salvo
 * quando começa com zero ("0.125"); senão o ponto é o decimal ("12.5").
 */
export function lerDecimal(texto: string): number | null {
  let t = texto.replace(/R\$/gi, "").replace(/\s/g, "").trim();
  if (t === "" || !/^[\d.,]+$/.test(t)) return null;
  if (t.includes(",")) {
    if ((t.match(/,/g)?.length ?? 0) > 1) return null;
    t = t.replace(/\./g, "").replace(",", ".");
  } else {
    const pontos = t.match(/\./g)?.length ?? 0;
    const depois = t.length - t.lastIndexOf(".") - 1;
    if (pontos > 1 || (pontos === 1 && depois === 3 && !t.startsWith("0."))) t = t.replace(/\./g, "");
  }
  const [, decimais = ""] = t.split(".");
  if (decimais.length > 8) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Quantidade ou preço para mostrar: vírgula, até 8 casas, sem zeros sobrando. */
export function formatarDecimal(n: number, minimoCasas = 0): string {
  const [inteiro, frac = ""] = n.toFixed(8).replace(/0+$/, "").split(".");
  const casas = frac.padEnd(minimoCasas, "0");
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return casas ? `${milhar},${casas}` : milhar;
}

/** Preço por unidade: abaixo de R$ 1,00 mostra todas as casas (uma cripto pode custar R$ 0,00012). */
export const formatarPreco = (n: number) => (n > 0 && n < 1 ? `R$ ${formatarDecimal(n, 2)}` : formatarMoeda(n));

// ---------------------------------------------------------------- validação

export type ErrosAtivo = { tipo?: string; codigo?: string; nome?: string; observacao?: string };
export type AtivoValidado = { tipo: TipoAtivo; codigo: string; nome: string | null; observacao: string | null };

export function validarAtivo(campos: { tipo: string; codigo: string; nome: string; observacao: string }): {
  erros: ErrosAtivo;
  ativo?: AtivoValidado;
} {
  const erros: ErrosAtivo = {};
  const tipo = campos.tipo as TipoAtivo;
  if (!TIPOS_ATIVO.some((t) => t.valor === tipo)) erros.tipo = "Escolha o tipo do ativo.";
  const codigo = campos.codigo.trim().toUpperCase().replace(/\s+/g, "");
  if (codigo === "") erros.codigo = tipo === "cripto" ? "Digite a sigla da moeda, como aparece na corretora." : "Digite o código de negociação (por exemplo, o que aparece na nota da corretora).";
  else if (!/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(codigo))
    erros.codigo = "Use só letras, números, ponto ou hífen (até 20 caracteres).";
  const nome = campos.nome.trim().replace(/\s+/g, " ");
  if (nome.length > 120) erros.nome = "Use até 120 caracteres.";
  const observacao = campos.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 caracteres.";
  if (Object.keys(erros).length) return { erros };
  return { erros, ativo: { tipo, codigo, nome: nome || null, observacao: observacao || null } };
}

export type ErrosOperacao = {
  tipo?: string;
  data?: string;
  quantidade?: string;
  preco?: string;
  custos?: string;
  valor?: string;
  tipo_provento?: string;
  observacao?: string;
};

export type OperacaoValidada =
  | { tipo: "saldo_inicial" | "compra" | "venda"; data: string; quantidade: number; preco: number; custos: number; observacao: string | null }
  | { tipo: "provento"; data: string; valor: number; tipoProvento: TipoProvento; observacao: string | null };

export function validarOperacao(
  campos: {
    tipo: string;
    data: string;
    quantidade: string;
    preco: string;
    custos: string;
    valor: string;
    tipoProvento: string;
    observacao: string;
  },
  hoje: string,
): { erros: ErrosOperacao; operacao?: OperacaoValidada } {
  const erros: ErrosOperacao = {};
  const tipo = campos.tipo;
  if (tipo !== "saldo_inicial" && tipo !== "compra" && tipo !== "venda" && tipo !== "provento")
    erros.tipo = "Escolha saldo inicial, compra, venda ou provento.";
  const data = campos.data.trim();
  if (!dataValida(data) || data < "1990-01-01") erros.data = "Digite uma data válida.";
  else if (data > hoje) erros.data = "A data não pode ser depois de hoje.";
  const observacao = campos.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 caracteres.";

  if (tipo === "provento") {
    const valor = lerValor(campos.valor);
    if (valor === null || valor <= 0) erros.valor = "Digite o valor recebido.";
    else if (valor > VALOR_MAXIMO) erros.valor = TEXTO_VALOR_MAXIMO;
    const tipoProvento = campos.tipoProvento as TipoProvento;
    if (!TIPOS_PROVENTO.some((t) => t.valor === tipoProvento)) erros.tipo_provento = "Escolha o tipo do provento.";
    if (Object.keys(erros).length) return { erros };
    return { erros, operacao: { tipo, data, valor: valor!, tipoProvento, observacao: observacao || null } };
  }

  const quantidade = lerDecimal(campos.quantidade);
  if (quantidade === null || quantidade <= 0) erros.quantidade = "Digite a quantidade (até 8 casas decimais).";
  else if (quantidade > QUANTIDADE_MAXIMA) erros.quantidade = "Quantidade grande demais.";
  const preco = lerDecimal(campos.preco);
  if (preco === null || preco <= 0)
    erros.preco = tipo === "saldo_inicial" ? "Digite o preço médio (até 8 casas decimais)." : "Digite o preço por unidade (até 8 casas decimais).";
  else if (preco > PRECO_MAXIMO) erros.preco = "Preço grande demais.";
  // No saldo inicial, o preço médio da corretora já inclui as taxas.
  const custos = tipo === "saldo_inicial" || campos.custos.trim() === "" ? 0 : lerValor(campos.custos);
  if (custos === null || custos < 0) erros.custos = "Digite as taxas em reais, ou deixe em branco.";
  else if (custos > VALOR_MAXIMO) erros.custos = TEXTO_VALOR_MAXIMO;
  if (!erros.quantidade && !erros.preco && quantidade! * preco! > VALOR_MAXIMO)
    erros.quantidade = "O total da operação passa de R$ 999.999.999,99.";
  if (Object.keys(erros).length) return { erros };
  return {
    erros,
    operacao: { tipo: tipo as "saldo_inicial" | "compra" | "venda", data, quantidade: quantidade!, preco: preco!, custos: custos!, observacao: observacao || null },
  };
}

export function validarCotacao(campos: { data: string; preco: string }, hoje: string): {
  erros: { data?: string; preco?: string };
  cotacao?: { data: string; preco: number };
} {
  const erros: { data?: string; preco?: string } = {};
  const data = campos.data.trim();
  if (!dataValida(data) || data < "1990-01-01") erros.data = "Digite uma data válida.";
  else if (data > hoje) erros.data = "A data não pode ser depois de hoje.";
  const preco = lerDecimal(campos.preco);
  if (preco === null || preco <= 0) erros.preco = "Digite o preço por unidade (até 8 casas decimais).";
  else if (preco > PRECO_MAXIMO) erros.preco = "Preço grande demais.";
  if (Object.keys(erros).length) return { erros };
  return { erros, cotacao: { data, preco: preco! } };
}

// ---------------------------------------------------------------- posição

export type Operacao = {
  id?: string;
  tipo: TipoOperacao;
  data: string;
  quantidade?: number | string | null;
  preco?: number | string | null;
  custos?: number | string | null;
  valor?: number | string | null;
  criado_em?: string;
};

export type Cotacao = { data: string; preco: number | string; origem?: string };

export type UltimoPreco = { preco: number; data: string; origem: "cotacao" | "operacao" };

export type Posicao = {
  /** Quantidade em carteira. */
  quantidade: number;
  /** Quanto custou o que ainda está em carteira (com as taxas das compras). */
  custo: number;
  /** Custo ÷ quantidade; null sem quantidade. */
  precoMedio: number | null;
  /** Vendas líquidas de taxas menos o custo médio do que foi vendido. */
  ganhoRealizado: number;
  /** Soma dos proventos recebidos. */
  proventos: number;
  ultimoPreco: UltimoPreco | null;
  /** Quantidade × último preço; null sem preço. */
  valorAtual: number | null;
  /** Valor atual − custo; null sem preço. */
  resultadoAberto: number | null;
};

const num = (v: unknown) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const centavos = (v: number) => Math.round(v * 100) / 100;
/** Quantidades com 8 casas, para a soma de frações não deixar resto como 1e-12. */
const oitoCasas = (v: number) => Math.round(v * 1e8) / 1e8;

/** Mesma ordem do banco: por data; no mesmo dia, saldo inicial, compras e vendas; depois pela criação. */
export function ordenarOperacoes<T extends Operacao>(operacoes: T[]): T[] {
  const peso = (t: TipoOperacao) => (t === "saldo_inicial" ? 0 : t === "compra" ? 1 : t === "venda" ? 2 : 3);
  return [...operacoes].sort(
    (a, b) =>
      a.data.localeCompare(b.data) || peso(a.tipo) - peso(b.tipo) || (a.criado_em ?? "").localeCompare(b.criado_em ?? ""),
  );
}

/**
 * Último preço conhecido até a data: o mais recente entre as cotações digitadas e
 * os preços das compras e vendas. Na mesma data, a cotação vale (é o fechamento).
 */
export function ultimoPreco(operacoes: Operacao[], cotacoes: Cotacao[], ate?: string): UltimoPreco | null {
  let melhor: UltimoPreco | null = null;
  const considerar = (p: UltimoPreco) => {
    if (ate && p.data > ate) return;
    if (!melhor || p.data > melhor.data || (p.data === melhor.data && p.origem === "cotacao" && melhor.origem !== "cotacao"))
      melhor = p;
  };
  for (const o of ordenarOperacoes(operacoes))
    if (o.tipo !== "provento" && num(o.preco) > 0) considerar({ preco: num(o.preco), data: o.data, origem: "operacao" });
  for (const c of cotacoes) if (num(c.preco) > 0) considerar({ preco: num(c.preco), data: c.data, origem: "cotacao" });
  return melhor;
}

export function calcularPosicao(operacoes: Operacao[], cotacoes: Cotacao[] = []): Posicao {
  let quantidade = 0;
  let custo = 0;
  let ganhoRealizado = 0;
  let proventos = 0;
  for (const o of ordenarOperacoes(operacoes)) {
    if (o.tipo === "provento") {
      proventos += num(o.valor);
      continue;
    }
    const q = num(o.quantidade);
    const bruto = q * num(o.preco);
    const taxas = num(o.custos);
    if (o.tipo === "compra" || o.tipo === "saldo_inicial") {
      quantidade = oitoCasas(quantidade + q);
      custo += bruto + taxas;
    } else {
      // O banco não deixa vender mais do que há; aqui só se protege de dados estranhos.
      const vendida = Math.min(q, quantidade);
      const baixa = quantidade > 0 ? (custo * vendida) / quantidade : 0;
      ganhoRealizado += bruto - taxas - baixa;
      custo -= baixa;
      quantidade = oitoCasas(quantidade - vendida);
      if (quantidade === 0) custo = 0;
    }
  }
  const preco = ultimoPreco(operacoes, cotacoes);
  const valorAtual = preco ? centavos(quantidade * preco.preco) : null;
  const custoFinal = centavos(custo);
  return {
    quantidade,
    custo: custoFinal,
    precoMedio: quantidade > 0 ? custo / quantidade : null,
    ganhoRealizado: centavos(ganhoRealizado),
    proventos: centavos(proventos),
    ultimoPreco: preco,
    valorAtual,
    resultadoAberto: valorAtual === null ? null : centavos(valorAtual - custoFinal),
  };
}

/** Totais da carteira (só ativos com preço entram no valor atual e no resultado). */
export function totaisDaCarteira(posicoes: Posicao[]): {
  custo: number;
  valorAtual: number;
  resultadoAberto: number;
  ganhoRealizado: number;
  proventos: number;
  semPreco: number;
} {
  const t = { custo: 0, valorAtual: 0, resultadoAberto: 0, ganhoRealizado: 0, proventos: 0, semPreco: 0 };
  for (const p of posicoes) {
    t.ganhoRealizado += p.ganhoRealizado;
    t.proventos += p.proventos;
    if (p.quantidade === 0) continue;
    t.custo += p.custo;
    if (p.valorAtual === null) t.semPreco += 1;
    else {
      t.valorAtual += p.valorAtual;
      t.resultadoAberto += p.resultadoAberto ?? 0;
    }
  }
  return {
    custo: centavos(t.custo),
    valorAtual: centavos(t.valorAtual),
    resultadoAberto: centavos(t.resultadoAberto),
    ganhoRealizado: centavos(t.ganhoRealizado),
    proventos: centavos(t.proventos),
    semPreco: t.semPreco,
  };
}

/**
 * Ponto de entrada para um serviço de cotações no futuro (R14: por ora a cotação é
 * digitada, porque as fontes gratuitas não permitem mostrar o preço a terceiros).
 * Quem buscar cotações automáticas implementa esta forma e grava com origem 'servico'.
 */
export type ServicoDeCotacao = {
  nome: string;
  buscar(codigos: string[]): Promise<{ codigo: string; data: string; preco: number }[]>;
};
