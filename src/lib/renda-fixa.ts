// Carteira de investimentos (R14, etapa 3): renda fixa (CDB, LCI/LCA, Tesouro…).
// Funções puras: validação dos formulários, dias úteis e cálculo do valor de cada título.
//
// O valor é estimado dia útil a dia útil, "na curva" (pelo rendimento contratado), bruto,
// antes do imposto de renda:
//   prefixado      (1 + taxa a.a.)^(1/252) por dia útil
//   % do CDI/Selic 1 + taxa diária do índice × percentual (séries 12 e 11 do Banco Central)
//   IPCA +         IPCA do mês repartido pelos dias úteis do mês × (1 + taxa)^(1/252)
// Dia sem índice publicado (hoje, ou o IPCA do mês que ainda não saiu) usa o último
// conhecido, e o resultado fica marcado como estimativa. O "valor do extrato" digitado
// pela pessoa substitui o calculado naquela data.
// Este código não indica nem avalia investimentos: só organiza o que a pessoa digitou.

import { dataValida, diasNoMes } from "./datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";
import { lerDecimal } from "./investimentos";

export const TIPOS_RENDA_FIXA = [
  { valor: "cdb", rotulo: "CDB ou RDB" },
  { valor: "lci_lca", rotulo: "LCI ou LCA" },
  { valor: "tesouro", rotulo: "Tesouro Direto" },
  { valor: "debenture", rotulo: "Debênture" },
  { valor: "cri_cra", rotulo: "CRI ou CRA" },
  { valor: "fundo", rotulo: "Fundo de investimento" },
  { valor: "outro", rotulo: "Outro título de renda fixa" },
] as const;

export const INDEXADORES = [
  { valor: "cdi", rotulo: "% do CDI (pós-fixado)" },
  { valor: "selic", rotulo: "% da Selic (ex.: Tesouro Selic)" },
  { valor: "ipca", rotulo: "IPCA + taxa (ex.: Tesouro IPCA+)" },
  { valor: "prefixado", rotulo: "Prefixado (taxa ao ano)" },
  // Pedido do dono em 28/12/2026: quem não sabe como rende acompanha pelo valor do extrato.
  { valor: "informado", rotulo: "Não sei (uso o valor do extrato)" },
] as const;

/**
 * Previdência privada (PGBL/VGBL): um tipo de título à parte, com tela própria. O valor vem
 * do extrato da seguradora; entre um extrato e outro, o app só estima se a pessoa escolher
 * um rendimento aproximado (% do CDI ou taxa ao ano). Decisão do dono em 10/12/2026.
 */
export const TIPO_PREVIDENCIA = "previdencia";
/** Fundo: o valor segue a cota, sem taxa combinada; por isso começa em "uso o valor do extrato". */
export const TIPO_FUNDO = "fundo";
export const INDEXADORES_PREVIDENCIA = [
  { valor: "informado", rotulo: "Só pelo extrato (sem estimativa)" },
  { valor: "cdi", rotulo: "Estimar por % do CDI" },
  { valor: "prefixado", rotulo: "Estimar por uma taxa ao ano" },
] as const;
export const PLANOS = [
  { valor: "pgbl", rotulo: "PGBL" },
  { valor: "vgbl", rotulo: "VGBL" },
] as const;
export const TABELAS_IR = [
  { valor: "progressiva", rotulo: "Progressiva" },
  { valor: "regressiva", rotulo: "Regressiva" },
] as const;
export type Plano = (typeof PLANOS)[number]["valor"];
export type TabelaIr = (typeof TABELAS_IR)[number]["valor"];

export type TipoRendaFixa = (typeof TIPOS_RENDA_FIXA)[number]["valor"] | typeof TIPO_PREVIDENCIA;
export type Indexador = (typeof INDEXADORES)[number]["valor"];
export type TipoMovimento = "saldo_inicial" | "aplicacao" | "resgate" | "valor_informado";

const ROTULO_CURTO: Record<string, string> = {
  cdb: "CDB",
  lci_lca: "LCI/LCA",
  tesouro: "Tesouro",
  debenture: "Debênture",
  cri_cra: "CRI/CRA",
  fundo: "Fundo",
  outro: "Renda fixa",
  previdencia: "Previdência",
};
export const nomeDoTipoRendaFixa = (tipo: string) => ROTULO_CURTO[tipo] ?? tipo;

const pct = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

/** "110% do CDI", "IPCA + 6,25% a.a.", "12,5% a.a. prefixado", "100% da Selic". */
export function descreverTaxa(indexador: string, taxa: number | string): string {
  const t = Number(taxa);
  if (indexador === "informado") return "Pelo valor do extrato";
  if (indexador === "cdi") return `${pct(t)}% do CDI`;
  if (indexador === "selic") return `${pct(t)}% da Selic`;
  if (indexador === "ipca") return t > 0 ? `IPCA + ${pct(t)}% a.a.` : "IPCA";
  return `${pct(t)}% a.a. prefixado`;
}

export const nomeDoMovimento = (tipo: string) =>
  tipo === "saldo_inicial" ? "Saldo inicial" : tipo === "aplicacao" ? "Aplicação" : tipo === "resgate" ? "Resgate" : "Valor do extrato";

// ---------------------------------------------------------------- dias úteis

const pad = (n: number) => String(n).padStart(2, "0");
const isoDeUtc = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const utc = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};

export function somarDias(iso: string, dias: number): string {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return isoDeUtc(d);
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function pascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${pad(mes)}-${pad(dia)}`;
}

const cacheFeriados = new Map<number, Set<string>>();

/** Feriados nacionais (calendário usado pelo mercado financeiro), com Carnaval e Corpus Christi. */
export function feriadosNacionais(ano: number): Set<string> {
  const pronto = cacheFeriados.get(ano);
  if (pronto) return pronto;
  const p = pascoa(ano);
  const fixos = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "12-25"];
  if (ano >= 2024) fixos.push("11-20"); // Dia da Consciência Negra (Lei 14.759/2023)
  const s = new Set<string>([
    ...fixos.map((md) => `${ano}-${md}`),
    somarDias(p, -48), // segunda de Carnaval
    somarDias(p, -47), // terça de Carnaval
    somarDias(p, -2), // Sexta-feira Santa
    somarDias(p, 60), // Corpus Christi
  ]);
  cacheFeriados.set(ano, s);
  return s;
}

export function diaUtil(iso: string): boolean {
  const semana = utc(iso).getUTCDay();
  if (semana === 0 || semana === 6) return false;
  return !feriadosNacionais(Number(iso.slice(0, 4))).has(iso);
}

/** Dias úteis de "de" (incluído) até "ate" (excluído). */
export function diasUteisEntre(de: string, ate: string): number {
  let n = 0;
  for (let d = de; d < ate; d = somarDias(d, 1)) if (diaUtil(d)) n++;
  return n;
}

const cacheDuMes = new Map<string, number>();
function diasUteisDoMes(anoMes: string): number {
  const pronto = cacheDuMes.get(anoMes);
  if (pronto !== undefined) return pronto;
  const [a, m] = anoMes.split("-").map(Number);
  const n = diasUteisEntre(`${anoMes}-01`, somarDias(`${anoMes}-${pad(diasNoMes(a, m))}`, 1));
  cacheDuMes.set(anoMes, n);
  return n;
}

// ---------------------------------------------------------------- índices

/**
 * Séries do Banco Central já lidas: CDI e Selic diárias (% ao dia, chave AAAA-MM-DD) e
 * IPCA mensal (% ao mês, chave AAAA-MM). Ausente = a consulta falhou.
 */
export type Indices = {
  cdi?: Map<string, number>;
  selic?: Map<string, number>;
  ipca?: Map<string, number>;
};

/** Valor da série na chave, ou o último anterior (marcando que foi projeção). */
function lerSerie(serie: Map<string, number>, chave: string, ordenadas: string[]): { valor: number; projetado: boolean } | null {
  const v = serie.get(chave);
  if (v !== undefined) return { valor: v, projetado: false };
  if (ordenadas.length === 0) return null;
  // Busca binária do último anterior; antes do começo da série, usa o primeiro.
  let lo = 0;
  let hi = ordenadas.length - 1;
  if (chave < ordenadas[0]) return { valor: serie.get(ordenadas[0])!, projetado: true };
  while (lo < hi) {
    const meio = Math.ceil((lo + hi) / 2);
    if (ordenadas[meio] <= chave) lo = meio;
    else hi = meio - 1;
  }
  return { valor: serie.get(ordenadas[lo])!, projetado: chave > ordenadas[ordenadas.length - 1] };
}

// ---------------------------------------------------------------- cálculo

export type Titulo = { indexador: string; taxa: number | string; vencimento?: string | null };

export type Movimento = {
  id?: string;
  tipo: TipoMovimento;
  data: string;
  valor: number | string;
  investido?: number | string | null;
  resgate_total?: boolean | null;
  criado_em?: string;
  /** Investimento em dólar: reais por dólar no registro e, no saldo inicial, o dólar médio pago. */
  cotacao?: number | string | null;
  cotacao_compra?: number | string | null;
};

export type SituacaoTitulo = {
  /** Valor bruto estimado na data. */
  valor: number;
  /** Quanto foi aplicado e ainda está no título (os resgates tiram a parte proporcional). */
  investido: number;
  /** valor − investido. */
  rendimento: number;
  /** Soma dos resgates. */
  resgatado: number;
  /** Resgates menos o investido que saiu com eles. */
  ganhoResgatado: number;
  /** Usou índice projetado (dia ou mês ainda sem dado publicado) ou faltou o índice. */
  estimado: boolean;
  /** A consulta ao Banco Central falhou: o índice ficou parado. */
  semIndice: boolean;
  /** Tinha movimentos e está zerado (resgatado). */
  encerrado: boolean;
  /** Data do último "valor do extrato" até a data. */
  valorInformadoEm: string | null;
  /** Tem algum movimento até a data. */
  comecou: boolean;
  /** Investimento em dólar: investido e resgates em reais, pelo dólar de cada registro (src/lib/dolar.ts). */
  emReais: { investido: number; resgatado: number; ganhoResgatado: number };
};

const peso = (t: TipoMovimento) => (t === "saldo_inicial" ? 0 : t === "aplicacao" ? 1 : t === "resgate" ? 2 : 3);

/** Na ordem em que a pessoa registrou, dentro do mesmo dia (o saldo inicial sempre primeiro). */
export function ordenarPeloRegistro<T extends Movimento>(movimentos: T[]): T[] {
  const inicial = (m: T) => (m.tipo === "saldo_inicial" ? 0 : 1);
  return [...movimentos].sort(
    (a, b) => a.data.localeCompare(b.data) || inicial(a) - inicial(b) || (a.criado_em ?? "").localeCompare(b.criado_em ?? "") || peso(a.tipo) - peso(b.tipo),
  );
}

/** Por data; no mesmo dia: saldo inicial, aplicações, resgates e, por último, o valor do extrato. */
export function ordenarMovimentos<T extends Movimento>(movimentos: T[]): T[] {
  return [...movimentos].sort(
    (a, b) => a.data.localeCompare(b.data) || peso(a.tipo) - peso(b.tipo) || (a.criado_em ?? "").localeCompare(b.criado_em ?? ""),
  );
}

const num = (v: unknown) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const centavos = (v: number) => Math.round(v * 100) / 100;

/** Fábrica do fator de um dia útil para o título (1 nos dias sem rendimento). */
function fatorDoDia(titulo: Titulo, indices: Indices) {
  const taxa = num(titulo.taxa) / 100;
  const fixo = Math.pow(1 + taxa, 1 / 252);
  const serie = titulo.indexador === "cdi" ? indices.cdi : titulo.indexador === "selic" ? indices.selic : titulo.indexador === "ipca" ? indices.ipca : undefined;
  const chaves = serie ? [...serie.keys()].sort() : [];
  return (dia: string): { fator: number; projetado: boolean; semIndice: boolean } => {
    if (titulo.indexador === "prefixado") return { fator: fixo, projetado: false, semIndice: false };
    // Só pelo extrato: não rende entre um extrato e outro.
    if (titulo.indexador === "informado") return { fator: 1, projetado: false, semIndice: false };
    if (!serie || chaves.length === 0) {
      // Sem o índice: só a parte fixa do IPCA +; CDI e Selic ficam parados.
      return { fator: titulo.indexador === "ipca" ? fixo : 1, projetado: true, semIndice: true };
    }
    if (titulo.indexador === "ipca") {
      const mes = dia.slice(0, 7);
      const lido = lerSerie(serie, mes, chaves)!;
      const inflacao = Math.pow(1 + lido.valor / 100, 1 / diasUteisDoMes(mes));
      return { fator: inflacao * fixo, projetado: lido.projetado, semIndice: false };
    }
    const lido = lerSerie(serie, dia, chaves)!;
    return { fator: 1 + (lido.valor / 100) * taxa, projetado: lido.projetado, semIndice: false };
  };
}

/**
 * Situação do título em cada data pedida (uma passada só, dia a dia). Os movimentos de
 * um dia valem desde aquele dia; o rendimento do dia útil entra na passagem para o
 * seguinte. Depois do vencimento, o valor para de render.
 */
export function evoluir(titulo: Titulo, movimentos: Movimento[], indices: Indices, datas: string[], ordenar = ordenarMovimentos<Movimento>): Map<string, SituacaoTitulo> {
  const resposta = new Map<string, SituacaoTitulo>();
  const pedidas = [...new Set(datas)].sort();
  const ordem = ordenar(movimentos);
  const vazio = (): SituacaoTitulo => ({
    valor: 0, investido: 0, rendimento: 0, resgatado: 0, ganhoResgatado: 0,
    estimado: false, semIndice: false, encerrado: false, valorInformadoEm: null, comecou: false,
    emReais: { investido: 0, resgatado: 0, ganhoResgatado: 0 },
  });
  if (pedidas.length === 0) return resposta;
  if (ordem.length === 0) {
    for (const d of pedidas) resposta.set(d, vazio());
    return resposta;
  }
  const fator = fatorDoDia(titulo, indices);
  const vencimento = titulo.vencimento ?? null;

  let valor = 0;
  let investido = 0;
  let resgatado = 0;
  let ganhoResgatado = 0;
  const reais = { investido: 0, resgatado: 0, ganhoResgatado: 0 };
  let estimado = false;
  let semIndice = false;
  let encerrado = false;
  let valorInformadoEm: string | null = null;
  let i = 0;
  let p = 0;
  const inicio = ordem[0].data;
  // Datas pedidas antes do primeiro movimento: título ainda não existia.
  while (p < pedidas.length && pedidas[p] < inicio) resposta.set(pedidas[p++], vazio());
  const fim = pedidas[pedidas.length - 1];

  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) {
    // 1) movimentos do dia
    while (i < ordem.length && ordem[i].data === dia) {
      const m = ordem[i++];
      const v = num(m.valor);
      const cotacao = m.cotacao === undefined ? 1 : num(m.cotacao);
      if (m.tipo === "saldo_inicial" || m.tipo === "aplicacao") {
        valor += v;
        const base = m.tipo === "saldo_inicial" && num(m.investido) > 0 ? num(m.investido) : v;
        investido += base;
        reais.investido += base * (num(m.cotacao_compra) || cotacao);
        encerrado = false;
      } else if (m.tipo === "resgate") {
        const tudo = Boolean(m.resgate_total) || v >= valor - 0.005;
        const parte = tudo ? 1 : valor > 0 ? v / valor : 0;
        const saiInvestido = investido * parte;
        resgatado += v;
        ganhoResgatado += v - saiInvestido;
        investido -= saiInvestido;
        const saiReais = reais.investido * parte;
        reais.resgatado += v * cotacao;
        reais.ganhoResgatado += v * cotacao - saiReais;
        reais.investido -= saiReais;
        valor = tudo ? 0 : valor - v;
        if (tudo) {
          investido = 0;
          reais.investido = 0;
          encerrado = true;
        }
      } else {
        valor = v;
        valorInformadoEm = dia;
        encerrado = v === 0;
        // Extrato com o título zerado: o investido também sai.
        if (v === 0) investido = reais.investido = 0;
      }
    }
    // 2) foto do dia, se pedida
    while (p < pedidas.length && pedidas[p] === dia) {
      resposta.set(dia, {
        valor: centavos(valor),
        investido: centavos(investido),
        rendimento: centavos(valor - investido),
        resgatado: centavos(resgatado),
        ganhoResgatado: centavos(ganhoResgatado),
        estimado,
        semIndice,
        encerrado,
        valorInformadoEm,
        comecou: true,
        emReais: {
          investido: centavos(reais.investido),
          resgatado: centavos(reais.resgatado),
          ganhoResgatado: centavos(reais.ganhoResgatado),
        },
      });
      p++;
    }
    // 3) rendimento do dia útil (até a véspera do vencimento)
    if (valor > 0 && diaUtil(dia) && (!vencimento || dia < vencimento)) {
      const f = fator(dia);
      valor *= f.fator;
      if (f.projetado) estimado = true;
      if (f.semIndice) semIndice = true;
    }
  }
  return resposta;
}

/** Situação numa data só. */
export function situacaoNaData(titulo: Titulo, movimentos: Movimento[], indices: Indices, data: string): SituacaoTitulo {
  return evoluir(titulo, movimentos, indices, [data]).get(data)!;
}

/** Ano do movimento mais antigo (para saber desde quando buscar o índice). */
export function primeiraData(movimentos: { data: string }[]): string | null {
  return movimentos.reduce<string | null>((menor, m) => (!menor || m.data < menor ? m.data : menor), null);
}

// ---------------------------------------------------------------- validação

export type ErrosTitulo = {
  tipo?: string;
  nome?: string;
  indexador?: string;
  taxa?: string;
  vencimento?: string;
  observacao?: string;
  plano?: string;
  tabela_ir?: string;
};
export type TituloValidado = {
  tipo: TipoRendaFixa;
  nome: string;
  indexador: Indexador;
  taxa: number;
  vencimento: string | null;
  observacao: string | null;
  plano: Plano | null;
  tabela_ir: TabelaIr | null;
};

const LIMITE_TAXA: Record<Exclude<Indexador, "informado">, { max: number; texto: string }> = {
  cdi: { max: 300, texto: "Digite o percentual do CDI, como 100 ou 110,5." },
  selic: { max: 300, texto: "Digite o percentual da Selic, como 100." },
  ipca: { max: 50, texto: "Digite a taxa ao ano além do IPCA, como 6,25 (ou 0)." },
  prefixado: { max: 100, texto: "Digite a taxa ao ano, como 12,5." },
};

export function validarTitulo(campos: {
  tipo: string;
  nome: string;
  indexador: string;
  taxa: string;
  vencimento: string;
  observacao: string;
  plano?: string;
  tabelaIr?: string;
}): { erros: ErrosTitulo; titulo?: TituloValidado } {
  const erros: ErrosTitulo = {};
  const tipo = campos.tipo as TipoRendaFixa;
  const previdencia = tipo === TIPO_PREVIDENCIA;
  if (!previdencia && !TIPOS_RENDA_FIXA.some((t) => t.valor === tipo)) erros.tipo = "Escolha o tipo.";
  const nome = campos.nome.trim().replace(/\s+/g, " ");
  if (!nome)
    erros.nome = previdencia ? 'Dê um nome, como "Previdência Banco X".' : 'Dê um nome, como "CDB Banco X 2028" ou "Fundo Banco X DI".';
  else if (nome.length > 120) erros.nome = "Use até 120 caracteres.";
  const indexador = campos.indexador as Indexador;
  const valido = (previdencia ? INDEXADORES_PREVIDENCIA : INDEXADORES).some((t) => t.valor === indexador);
  if (!valido) erros.indexador = previdencia ? "Escolha como acompanhar o valor." : "Escolha como rende. Se não souber, marque \"Não sei\".";
  const plano = (campos.plano ?? "") as Plano;
  const tabelaIr = (campos.tabelaIr ?? "") as TabelaIr;
  if (previdencia && !PLANOS.some((p) => p.valor === plano)) erros.plano = "Escolha PGBL ou VGBL (está no extrato ou no contrato).";
  if (previdencia && tabelaIr && !TABELAS_IR.some((t) => t.valor === tabelaIr)) erros.tabela_ir = "Escolha a tabela ou deixe sem.";
  const taxaTexto = campos.taxa.replace("%", "").trim();
  const taxa = indexador === "informado" ? 0 : lerDecimal(taxaTexto);
  if (valido && indexador !== "informado") {
    const limite = LIMITE_TAXA[indexador as Exclude<Indexador, "informado">];
    const minimo = indexador === "ipca" ? 0 : 0.0001;
    if (taxa === null || taxa < minimo || taxa > limite.max || !/^[\d.,]+$/.test(taxaTexto) || (taxaTexto.split(/[,]/)[1]?.length ?? 0) > 4)
      erros.taxa = limite.texto;
  }
  const vencimento = campos.vencimento.trim();
  if (vencimento && (!dataValida(vencimento) || vencimento < "1990-01-01")) erros.vencimento = "Escolha uma data válida ou deixe em branco.";
  const observacao = campos.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 caracteres.";
  if (Object.keys(erros).length) return { erros };
  return {
    erros,
    titulo: {
      tipo,
      nome,
      indexador,
      taxa: Math.round(taxa! * 10000) / 10000,
      vencimento: previdencia ? null : vencimento || null,
      observacao: observacao || null,
      plano: previdencia ? plano : null,
      tabela_ir: previdencia && tabelaIr ? tabelaIr : null,
    },
  };
}

export type ErrosMovimento = { tipo?: string; data?: string; valor?: string; investido?: string; observacao?: string };
export type MovimentoValidado = {
  tipo: TipoMovimento;
  data: string;
  valor: number;
  investido: number | null;
  resgateTotal: boolean;
  observacao: string | null;
};

export function validarMovimento(
  campos: { tipo: string; data: string; valor: string; investido: string; resgateTotal: boolean; observacao: string },
  hoje: string,
): { erros: ErrosMovimento; movimento?: MovimentoValidado } {
  const erros: ErrosMovimento = {};
  const tipo = campos.tipo as TipoMovimento;
  if (!["saldo_inicial", "aplicacao", "resgate", "valor_informado"].includes(tipo))
    erros.tipo = "Escolha saldo inicial, aplicação, resgate ou valor do extrato.";
  const data = campos.data.trim();
  if (!dataValida(data) || data < "1990-01-01") erros.data = "Digite uma data válida.";
  else if (data > hoje) erros.data = "A data não pode ser depois de hoje.";
  const valor = lerValor(campos.valor.trim());
  const textos: Record<string, string> = {
    saldo_inicial: "Digite o valor bruto do título na data, como aparece no extrato.",
    aplicacao: "Digite o valor aplicado.",
    resgate: "Digite o valor resgatado (bruto, antes do imposto).",
    valor_informado: "Digite o valor bruto que aparece no extrato.",
  };
  if (campos.valor.trim() === "" || valor === null || valor <= 0) erros.valor = textos[tipo] ?? "Digite o valor.";
  else if (valor > VALOR_MAXIMO) erros.valor = TEXTO_VALOR_MAXIMO;
  let investido: number | null = null;
  if (tipo === "saldo_inicial" && campos.investido.trim() !== "") {
    investido = lerValor(campos.investido.trim());
    if (investido === null || investido <= 0) erros.investido = "Digite quanto foi aplicado, ou deixe em branco.";
    else if (investido > VALOR_MAXIMO) erros.investido = TEXTO_VALOR_MAXIMO;
  }
  const observacao = campos.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 caracteres.";
  if (Object.keys(erros).length) return { erros };
  return {
    erros,
    movimento: { tipo, data, valor: valor!, investido, resgateTotal: tipo === "resgate" && campos.resgateTotal, observacao: observacao || null },
  };
}
