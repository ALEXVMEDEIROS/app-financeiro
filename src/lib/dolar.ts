// Investimentos em dólar (R14, pedido do dono em 28/12/2026). Funções puras: tipos, leitura
// dos campos, cotação de cada data e a situação do investimento em dólar e em reais.
//
// O saldo é em dólar. O valor em reais de uma data = saldo em dólar × dólar daquela data:
// a cotação mais recente entre a do Banco Central (PTAX, venda) e a que a pessoa digitou ao
// informar o saldo. O investido em reais usa o dólar de cada aplicação, então a diferença
// junta o rendimento e a variação do dólar.
// Este código não indica nem avalia investimentos: só organiza o que a pessoa digitou.

import { dataValida } from "./datas";
import { lerValor } from "./dinheiro";
import { lerDecimal } from "./investimentos";
import { evoluir, ordenarPeloRegistro, validarMovimento, type ErrosMovimento, type Movimento, type SituacaoTitulo, type Titulo, type TipoMovimento } from "./renda-fixa";

export const GRUPOS_EXTERIOR = [
  {
    grupo: "Ações e fundos",
    opcoes: [
      { valor: "ext_acao", rotulo: "Ações no exterior (stocks)" },
      { valor: "ext_etf", rotulo: "ETF no exterior" },
      { valor: "ext_reit", rotulo: "REIT (imobiliário americano)" },
      { valor: "ext_fundo", rotulo: "Fundo de investimento no exterior" },
    ],
  },
  {
    grupo: "Renda fixa",
    opcoes: [
      { valor: "ext_treasury", rotulo: "Tesouro americano (Treasuries)" },
      { valor: "ext_bond", rotulo: "Títulos de empresas ou governos (bonds)" },
      { valor: "ext_cd", rotulo: "CD (certificado de depósito)" },
    ],
  },
  {
    grupo: "Dinheiro em dólar",
    opcoes: [
      { valor: "ext_money_market", rotulo: "Fundo de liquidez (money market)" },
      { valor: "ext_conta", rotulo: "Dólar em conta ou em espécie" },
    ],
  },
  { grupo: "Outros", opcoes: [{ valor: "ext_outro", rotulo: "Outro investimento em dólar" }] },
];

const TIPOS = GRUPOS_EXTERIOR.flatMap((g) => g.opcoes.map((o) => o.valor));

const ROTULO_CURTO: Record<string, string> = {
  ext_acao: "Ações no exterior",
  ext_etf: "ETF no exterior",
  ext_reit: "REIT",
  ext_fundo: "Fundo no exterior",
  ext_treasury: "Tesouro americano",
  ext_bond: "Bond",
  ext_cd: "CD",
  ext_money_market: "Money market",
  ext_conta: "Dólar",
  ext_outro: "Investimento em dólar",
};
export const nomeDoTipoExterior = (tipo: string) => ROTULO_CURTO[tipo] ?? tipo;

/** Tipos que podem ter uma taxa ao ano combinada (o app estima entre um saldo e outro). */
export const TIPOS_COM_TAXA = new Set(["ext_treasury", "ext_bond", "ext_cd", "ext_money_market", "ext_conta"]);
export const TIPOS_COM_VENCIMENTO = new Set(["ext_treasury", "ext_bond", "ext_cd"]);

export const ehEmDolar = (t: { moeda?: string | null }) => t.moeda === "USD";

/** Endereço da tela do título: o investimento em dólar tem tela própria. */
export const caminhoDoTitulo = (t: { id: string; moeda?: string | null }) =>
  `/patrimonio/investimentos/${ehEmDolar(t) ? "exterior" : "renda-fixa"}/${t.id}`;

const formatoDolar = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatoCotacao = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** "US$ 1.234,56" (negativo com "−", como no resto do app). */
export const formatarDolar = (v: number) => `${v < 0 ? "−" : ""}US$ ${formatoDolar.format(Math.abs(v))}`;
/** "5,6779", para preencher o campo. */
export const formatarCotacao = (v: number) => formatoCotacao.format(v);

/** Valor em dólar. Aceita o jeito brasileiro e o do extrato americano ("1,234.56"). */
export function lerDolar(texto: string): number | null {
  const t = texto.replace(/US\$|\$/gi, "").replace(/\s/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) return lerValor(t.replace(/,/g, "").replace(/^(\d+)$/, "$1,00"));
  return lerValor(t);
}

const COTACAO_MAXIMA = 100;
/** Reais por dólar, com até 4 casas. Uma casa decimal com ponto ("5.6779" ou "5.678") também vale. */
export function lerCotacao(texto: string): number | null {
  const t = texto.replace(/R\$/gi, "").replace(/\s/g, "");
  const n = lerDecimal(/^\d{1,2}\.\d+$/.test(t) ? t.replace(".", ",") : t);
  if (n === null || n <= 0 || n > COTACAO_MAXIMA) return null;
  const quatro = Math.round(n * 1e4) / 1e4;
  return quatro > 0 ? quatro : null;
}

// ---------------------------------------------------------------- cotação de cada data

export type Dolar = { cotacao: number; data: string };

/** Última cotação publicada até a data; antes da primeira, usa a primeira. */
export function dolarNaData(ptax: Map<string, number>, data: string): Dolar | null {
  let melhor: string | null = null;
  let primeira: string | null = null;
  for (const d of ptax.keys()) {
    if (d <= data && (!melhor || d > melhor)) melhor = d;
    if (!primeira || d < primeira) primeira = d;
  }
  const escolhida = melhor ?? primeira;
  return escolhida ? { cotacao: ptax.get(escolhida)!, data: escolhida } : null;
}

export type MovimentoDolar = Movimento & { cotacao?: number | string | null; cotacao_compra?: number | string | null };

const num = (v: unknown) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Dólar que vale para o investimento na data. O que a pessoa digitou ao informar o saldo
 * vale até o Banco Central publicar uma cotação de um dia posterior. O dólar da compra ou do
 * resgate (com taxas) não entra; só serve de reserva quando não há mais nada.
 */
export function dolarDoInvestimento(
  ptax: Map<string, number>,
  movimentos: MovimentoDolar[],
  data: string,
): (Dolar & { origem: "bcb" | "digitado" | "reserva" }) | null {
  const ultima = (lista: MovimentoDolar[]) =>
    lista
      .filter((m) => m.data <= data && num(m.cotacao) > 0)
      .reduce<MovimentoDolar | null>(
        (a, b) => (!a || b.data > a.data || (b.data === a.data && (b.criado_em ?? "") >= (a.criado_em ?? "")) ? b : a),
        null,
      );
  const oficial = dolarNaData(ptax, data);
  const digitado = ultima(movimentos.filter((m) => m.tipo === "saldo_inicial" || m.tipo === "valor_informado"));
  if (digitado && (!oficial || oficial.data > data || digitado.data >= oficial.data))
    return { cotacao: num(digitado.cotacao), data: digitado.data, origem: "digitado" };
  if (oficial) return { ...oficial, origem: "bcb" };
  const reserva = ultima(movimentos);
  return reserva ? { cotacao: num(reserva.cotacao), data: reserva.data, origem: "reserva" } : null;
}

export type SituacaoDolar = {
  valor: number;
  investido: number;
  rendimento: number;
  resgatado: number;
  cotacao: number | null;
  cotacaoEm: string | null;
  origem: "bcb" | "digitado" | "reserva" | null;
};

/**
 * Situação em cada data, já em reais (entra direto no patrimônio), com o quadro em dólar em
 * "dolar". No mesmo dia vale a ordem do registro: resgatar depois de atualizar o saldo
 * baixa o saldo. Sem nenhuma cotação, o valor em reais fica zero e semIndice avisa.
 */
export function evoluirEmDolar(
  titulo: Titulo,
  movimentos: MovimentoDolar[],
  ptax: Map<string, number>,
  datas: string[],
): Map<string, SituacaoTitulo & { dolar: SituacaoDolar }> {
  // Registro sem o dólar informado usa o do Banco Central daquele dia.
  const completos = movimentos.map((m) => ({ ...m, cotacao: num(m.cotacao) || dolarNaData(ptax, m.data)?.cotacao || null }));
  const resposta = new Map<string, SituacaoTitulo & { dolar: SituacaoDolar }>();
  for (const [data, s] of evoluir(titulo, completos, {}, datas, ordenarPeloRegistro)) {
    const d = dolarDoInvestimento(ptax, movimentos, data);
    const valor = centavos(s.valor * (d?.cotacao ?? 0));
    const { investido, resgatado, ganhoResgatado } = s.emReais;
    resposta.set(data, {
      ...s,
      valor,
      investido,
      rendimento: d ? centavos(valor - investido) : 0,
      resgatado,
      ganhoResgatado,
      semIndice: s.comecou && s.valor > 0 && (!d || ptax.size === 0),
      dolar: {
        valor: s.valor,
        investido: s.investido,
        rendimento: s.rendimento,
        resgatado: s.resgatado,
        cotacao: d?.cotacao ?? null,
        cotacaoEm: d?.data ?? null,
        origem: d?.origem ?? null,
      },
    });
  }
  return resposta;
}

// ---------------------------------------------------------------- validação

export type ErrosExterior = { tipo?: string; nome?: string; instituicao?: string; indexador?: string; taxa?: string; vencimento?: string; observacao?: string };
export type ExteriorValidado = {
  tipo: string;
  nome: string;
  instituicao: string | null;
  moeda: "USD";
  indexador: "informado" | "prefixado";
  taxa: number;
  vencimento: string | null;
  observacao: string | null;
};

export function validarExterior(campos: {
  tipo: string;
  nome: string;
  instituicao: string;
  indexador: string;
  taxa: string;
  vencimento: string;
  observacao: string;
}): { erros: ErrosExterior; titulo?: ExteriorValidado } {
  const erros: ErrosExterior = {};
  const { tipo } = campos;
  if (!TIPOS.includes(tipo)) erros.tipo = "Escolha o tipo.";
  const limpar = (t: string) => t.trim().replace(/\s+/g, " ");
  const nome = limpar(campos.nome);
  if (!nome) erros.nome = 'Dê um nome, como "ETF S&P 500" ou "Treasury 2030".';
  else if (nome.length > 120) erros.nome = "Use até 120 caracteres.";
  const instituicao = limpar(campos.instituicao);
  if (instituicao.length > 80) erros.instituicao = "Use até 80 caracteres.";
  // Só renda fixa e dinheiro em dólar têm taxa; nos outros o campo nem aparece.
  const comTaxa = TIPOS_COM_TAXA.has(tipo) && campos.indexador === "prefixado";
  const textoTaxa = campos.taxa.replace("%", "").trim();
  const taxa = comTaxa ? lerDecimal(textoTaxa) : 0;
  if (taxa === null || (comTaxa && (taxa < 0.0001 || taxa > 100))) erros.taxa = "Digite a taxa ao ano, como 4,5.";
  const vencimento = TIPOS_COM_VENCIMENTO.has(tipo) ? campos.vencimento.trim() : "";
  if (vencimento && (!dataValida(vencimento) || vencimento < "1990-01-01")) erros.vencimento = "Escolha uma data válida ou deixe em branco.";
  const observacao = campos.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 caracteres.";
  if (Object.keys(erros).length) return { erros };
  return {
    erros,
    titulo: {
      tipo,
      nome,
      instituicao: instituicao || null,
      moeda: "USD",
      indexador: comTaxa ? "prefixado" : "informado",
      taxa: Math.round(taxa! * 1e4) / 1e4,
      vencimento: vencimento || null,
      observacao: observacao || null,
    },
  };
}

export type ErrosMovimentoDolar = ErrosMovimento & { cotacao?: string; cotacao_compra?: string };
export type MovimentoDolarValidado = {
  tipo: TipoMovimento;
  data: string;
  valor: number;
  investido: number | null;
  resgate_total: boolean;
  observacao: string | null;
  cotacao: number;
  cotacao_compra: number | null;
};

const TEXTO_COTACAO = "Digite quantos reais vale um dólar, como 5,68.";

export function validarMovimentoDolar(
  campos: { tipo: string; data: string; valor: string; cotacao: string; investido: string; cotacaoCompra: string; resgateTotal: boolean; observacao: string },
  hoje: string,
): { erros: ErrosMovimentoDolar; movimento?: MovimentoDolarValidado } {
  // Mesmas regras da renda fixa, com os valores já lidos do jeito do dólar.
  const texto = (t: string) => {
    const v = t.trim() ? lerDolar(t) : null;
    return v === null ? t : v.toFixed(2).replace(".", ",");
  };
  const { erros: base, movimento } = validarMovimento(
    { tipo: campos.tipo, data: campos.data, valor: texto(campos.valor), investido: texto(campos.investido), resgateTotal: campos.resgateTotal, observacao: campos.observacao },
    hoje,
  );
  const erros: ErrosMovimentoDolar = { ...base };
  if (erros.valor) erros.valor = campos.valor.trim() ? "Digite a quantidade de dólares, como 1.500,00 (até 999.999.999,99)." : "Digite a quantidade de dólares.";
  if (erros.investido) erros.investido = "Digite quantos dólares foram investidos, ou deixe em branco.";
  const cotacao = lerCotacao(campos.cotacao);
  if (cotacao === null) erros.cotacao = TEXTO_COTACAO;
  let cotacaoCompra: number | null = null;
  if (campos.tipo === "saldo_inicial" && campos.cotacaoCompra.trim()) {
    cotacaoCompra = lerCotacao(campos.cotacaoCompra);
    if (cotacaoCompra === null) erros.cotacao_compra = TEXTO_COTACAO;
  }
  if (Object.keys(erros).length || !movimento) return { erros };
  return {
    erros,
    movimento: {
      tipo: movimento.tipo,
      data: movimento.data,
      valor: movimento.valor,
      investido: movimento.investido,
      resgate_total: movimento.resgateTotal,
      observacao: movimento.observacao,
      cotacao: cotacao!,
      cotacao_compra: cotacaoCompra,
    },
  };
}
