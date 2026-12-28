// Investimento em imóveis: a pessoa (ou a empresa dela) compra, constrói ou reforma, para vender ou
// para ficar com o imóvel. Pagar não é despesa: o dinheiro sai da conta e vira valor do imóvel.
// O que ela põe no imóvel é um investimento: saldo inicial (o que já tinha investido ao cadastrar)
// + cada pagamento. O custo é dividido por igual entre as unidades; o resultado de cada venda é
// preço − custo das unidades vendidas − custos só daquela venda (corretagem, por exemplo).
// Visão gerencial: não apura impostos nem substitui a contabilidade.

import { dataValida } from "./datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";

export const ETAPAS = [
  { valor: "terreno", rotulo: "Terreno ou compra do imóvel (parcelas, ITBI, escritura)" },
  { valor: "projeto", rotulo: "Projetos e licenças" },
  { valor: "material", rotulo: "Material de construção" },
  { valor: "mao_de_obra", rotulo: "Mão de obra" },
  { valor: "administracao", rotulo: "Administração da obra" },
  { valor: "regularizacao", rotulo: "Regularização (habite-se, averbação, INSS da obra)" },
  { valor: "impostos", rotulo: "Impostos e taxas" },
  { valor: "venda", rotulo: "Custos da venda (corretagem, cartório, anúncio)" },
  { valor: "outros", rotulo: "Outros gastos" },
] as const;

export const nomeDaEtapa = (e: string) => e === "saldo_inicial" ? "Saldo inicial" : (ETAPAS.find((x) => x.valor === e)?.rotulo ?? "Outros gastos").replace(/ \(.*\)$/, "");

export const PLANOS = [
  { valor: "decidir", rotulo: "Ainda não decidi" },
  { valor: "vender", rotulo: "Vender" },
  { valor: "ficar", rotulo: "Ficar com o imóvel" },
] as const;
const FRASE_DO_PLANO: Record<string, string> = { vender: "para vender", ficar: "para ficar" };
/** "para vender", "para ficar" ou vazio, se ainda não decidiu. */
export const fraseDoPlano = (p: string) => FRASE_DO_PLANO[p] ?? "";

export type Imovel = {
  unidades: number;
  saldo_inicial: number;
  data_saldo_inicial: string;
  valor_previsto: number | null;
  /** Quanto pretende investir ao todo: o preço do terreno parcelado ou o orçamento da obra. */
  total_previsto: number | null;
};
/** venda_id: custo só daquela venda; sem ele, o gasto é dividido entre todas as unidades. */
export type Gasto = { etapa: string; data: string; valor: number; venda_id: string | null };
export type Venda = { id: string; data: string; valor: number; unidades: number };

export type ResultadoDaVenda = {
  id: string;
  /** Parte do investimento que cabe às unidades vendidas. */
  custo: number;
  /** Corretagem, cartório e outros gastos só desta venda. */
  custosDaVenda: number;
  /** Preço − custo − custos da venda. */
  lucro: number;
  /** Lucro sobre custo + custos da venda, em %. */
  retorno: number | null;
};

export type Apuracao = {
  /** Tudo o que foi posto no imóvel: saldo inicial + todos os pagamentos. */
  investido: number;
  pagamentos: number;
  /** Do investido, sem os custos ligados a uma venda, dividido pelas unidades. */
  custoPorUnidade: number;
  /** O que ainda está investido: o custo das unidades não vendidas. É o que vale no patrimônio. */
  emAberto: number;
  porEtapa: { etapa: string; valor: number; percentual: number }[];
  unidadesVendidas: number;
  /** Todas as unidades vendidas. */
  vendido: boolean;
  ultimaVenda: string | null;
  recebido: number;
  vendas: ResultadoDaVenda[];
  /** Soma do resultado das vendas; nulo se nada foi vendido. */
  lucro: number | null;
  retorno: number | null;
  /** Meses do início do investimento até a última venda, com tudo vendido. */
  meses: number | null;
  /** Total que pretende investir − investido; nulo sem previsão ou depois de vender tudo. */
  faltaInvestir: number | null;
  /** Valor esperado do imóvel inteiro − o investido (ou o total previsto, se maior), enquanto há unidade à venda. */
  lucroPrevisto: number | null;
};

const centavos = (n: number) => Math.round(Number(n) * 100);
const somar = <T extends { valor: number }>(l: T[]) => l.reduce((s, x) => s + centavos(x.valor), 0);

export function apurar(imovel: Imovel, gastos: Gasto[], vendas: Venda[]): Apuracao {
  const saldo = centavos(imovel.saldo_inicial);
  const pagamentos = somar(gastos);
  const investido = saldo + pagamentos;
  const obra = saldo + somar(gastos.filter((g) => !g.venda_id));
  /** Custo do que resta depois de vender n unidades (a última venda leva os centavos que sobrarem). */
  const resta = (n: number) => Math.round((obra * (imovel.unidades - n)) / imovel.unidades);

  let vendidas = 0;
  const emOrdem = [...vendas].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  const resultados = emOrdem.map((v) => {
    const custo = resta(vendidas) - resta(vendidas + v.unidades);
    vendidas += v.unidades;
    const custosDaVenda = somar(gastos.filter((g) => g.venda_id === v.id));
    const lucro = centavos(v.valor) - custo - custosDaVenda;
    const base = custo + custosDaVenda;
    return { id: v.id, custo: custo / 100, custosDaVenda: custosDaVenda / 100, lucro: lucro / 100, retorno: base > 0 ? (lucro / base) * 100 : null };
  });
  const vendido = vendidas >= imovel.unidades;
  const lucro = resultados.reduce((s, r) => s + centavos(r.lucro), 0);
  const custoDoVendido = resultados.reduce((s, r) => s + centavos(r.custo) + centavos(r.custosDaVenda), 0);
  const ultimaVenda = emOrdem.at(-1)?.data ?? null;

  const partes = [["saldo_inicial", saldo], ...ETAPAS.map((e) => [e.valor, somar(gastos.filter((g) => g.etapa === e.valor))])] as [string, number][];
  const inicio = [...(saldo > 0 ? [imovel.data_saldo_inicial] : []), ...gastos.map((g) => g.data)].sort()[0];
  let meses: number | null = null;
  if (vendido && inicio && inicio <= ultimaVenda!) {
    const [a1, m1, d1] = inicio.split("-").map(Number);
    const [a2, m2, d2] = ultimaVenda!.split("-").map(Number);
    meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  }
  const previsto = imovel.total_previsto === null ? 0 : centavos(imovel.total_previsto);
  return {
    investido: investido / 100,
    pagamentos: pagamentos / 100,
    custoPorUnidade: Math.round(obra / imovel.unidades) / 100,
    emAberto: vendido ? 0 : resta(vendidas) / 100,
    porEtapa: partes.filter(([, c]) => c > 0).map(([etapa, c]) => ({ etapa, valor: c / 100, percentual: (c / investido) * 100 })),
    unidadesVendidas: vendidas,
    vendido,
    ultimaVenda,
    recebido: somar(vendas) / 100,
    vendas: resultados,
    lucro: vendas.length ? lucro / 100 : null,
    retorno: vendas.length && custoDoVendido > 0 ? (lucro / custoDoVendido) * 100 : null,
    meses,
    faltaInvestir: !vendido && previsto > 0 ? Math.max(0, previsto - investido) / 100 : null,
    lucroPrevisto: !vendido && imovel.valor_previsto !== null ? (centavos(imovel.valor_previsto) - Math.max(investido, previsto)) / 100 : null,
  };
}

export type ErrosImovel = {
  nome?: string;
  unidades?: string;
  saldo_inicial?: string;
  data_saldo_inicial?: string;
  valor_previsto?: string;
  plano?: string;
  total_previsto?: string;
  valor_bem?: string;
  data_bem?: string;
  observacao?: string;
  etapa?: string;
  data?: string;
  valor?: string;
  credor?: string;
  descricao?: string;
  data_venda?: string;
  valor_venda?: string;
  unidades_venda?: string;
  descricao_venda?: string;
};

const valorObrigatorio = (texto: string, falta: string): { valor?: number; erro?: string } => {
  const v = lerValor(texto);
  if (v === null || v <= 0) return { erro: falta };
  if (v > VALOR_MAXIMO) return { erro: TEXTO_VALOR_MAXIMO };
  return { valor: v };
};

const conferirData = (data: string, hoje: string, falta: string): string | undefined => {
  if (!dataValida(data) || data < "1990-01-01") return falta;
  if (data > hoje) return "A data não pode ser no futuro.";
};

const inteiro = (t: string) => (/^\d{1,4}$/.test(t.trim()) ? Number(t) : NaN);

export function validarImovel(
  e: { nome: string; unidades: string; saldoInicial: string; dataSaldo: string; valorPrevisto: string; plano: string; totalPrevisto: string; observacao: string },
  hoje: string,
) {
  const erros: ErrosImovel = {};
  const nome = e.nome.trim();
  if (!nome) erros.nome = "Dê um nome ao imóvel, como \"Casa da Rua das Flores\".";
  else if (nome.length > 120) erros.nome = "Use até 120 letras.";
  const unidades = inteiro(e.unidades);
  if (!(unidades >= 1 && unidades <= 1000)) erros.unidades = "Digite quantas unidades são, de 1 a 1000. Uma casa é 1.";
  // Em branco vale zero: a obra começa do nada.
  const saldo = e.saldoInicial.trim() ? lerValor(e.saldoInicial) : 0;
  if (saldo === null || saldo < 0) erros.saldo_inicial = "Digite o valor já investido, ou zero se está começando agora.";
  else if (saldo > VALOR_MAXIMO) erros.saldo_inicial = TEXTO_VALOR_MAXIMO;
  erros.data_saldo_inicial = conferirData(e.dataSaldo, hoje, "Informe a data do saldo inicial.");
  if (!PLANOS.some((p) => p.valor === e.plano)) erros.plano = "Escolha o que pretende fazer com o imóvel.";
  let totalPrevisto: number | null = null;
  if (e.totalPrevisto.trim()) {
    const r = valorObrigatorio(e.totalPrevisto, "Digite um valor maior que zero ou deixe em branco.");
    erros.total_previsto = r.erro;
    totalPrevisto = r.valor ?? null;
  }
  let previsto: number | null = null;
  if (e.valorPrevisto.trim()) {
    const r = valorObrigatorio(e.valorPrevisto, "Digite um valor maior que zero ou deixe em branco.");
    erros.valor_previsto = r.erro;
    previsto = r.valor ?? null;
  }
  const observacao = e.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 letras.";
  for (const c of Object.keys(erros) as (keyof ErrosImovel)[]) if (!erros[c]) delete erros[c];
  if (Object.keys(erros).length) return { erros };
  return { erros, imovel: { nome, unidades, saldo_inicial: saldo!, data_saldo_inicial: e.dataSaldo, plano: e.plano, total_previsto: totalPrevisto, valor_previsto: previsto, observacao: observacao || null } };
}

export function validarGasto(e: { etapa: string; data: string; valor: string; credor: string; descricao: string }, hoje: string) {
  const erros: ErrosImovel = {};
  if (!ETAPAS.some((x) => x.valor === e.etapa)) erros.etapa = "Escolha com o que foi o gasto.";
  const data = conferirData(e.data, hoje, "Informe a data do pagamento.");
  if (data) erros.data = data;
  const v = valorObrigatorio(e.valor, "Digite o valor pago.");
  if (v.erro) erros.valor = v.erro;
  const credor = e.credor.trim();
  if (credor.length > 120) erros.credor = "Use até 120 letras.";
  const descricao = e.descricao.trim();
  if (descricao.length > 200) erros.descricao = "Use até 200 letras.";
  if (Object.keys(erros).length) return { erros };
  return { erros, gasto: { etapa: e.etapa, data: e.data, valor: v.valor!, credor: credor || null, descricao: descricao || null } };
}

/** O imóvel ficou com a pessoa e passa para os bens materiais. */
export function validarBem(e: { data: string; valor: string }, hoje: string) {
  const erros: ErrosImovel = {};
  const data = conferirData(e.data, hoje, "Informe a data.");
  if (data) erros.data_bem = data;
  const v = valorObrigatorio(e.valor, "Digite quanto o imóvel vale.");
  if (v.erro) erros.valor_bem = v.erro;
  if (Object.keys(erros).length) return { erros };
  return { erros, bem: { data: e.data, valor: v.valor! } };
}

/** restantes: unidades ainda à venda. */
export function validarVenda(e: { data: string; valor: string; unidades: string; descricao: string }, hoje: string, restantes: number) {
  const erros: ErrosImovel = {};
  const data = conferirData(e.data, hoje, "Informe a data da venda.");
  if (data) erros.data_venda = data;
  const v = valorObrigatorio(e.valor, "Digite por quanto vendeu.");
  if (v.erro) erros.valor_venda = v.erro;
  const unidades = inteiro(e.unidades);
  if (!(unidades >= 1)) erros.unidades_venda = "Digite quantas unidades foram vendidas.";
  else if (unidades > restantes) erros.unidades_venda = restantes === 1 ? "Só falta vender 1 unidade." : `Só faltam vender ${restantes} unidades.`;
  const descricao = e.descricao.trim();
  if (descricao.length > 120) erros.descricao_venda = "Use até 120 letras.";
  if (Object.keys(erros).length) return { erros };
  return { erros, venda: { data: e.data, valor: v.valor!, unidades, descricao: descricao || null } };
}

/** Total investido depois de cada pagamento, como numa planilha de obra. A lista vem do mais novo para o mais antigo. */
export function totaisAcumulados(saldoInicial: number, gastos: { id: string; valor: number }[]): Map<string, number> {
  const totais = new Map<string, number>();
  let soma = centavos(saldoInicial);
  for (const g of [...gastos].reverse()) {
    soma += centavos(g.valor);
    totais.set(g.id, soma / 100);
  }
  return totais;
}
