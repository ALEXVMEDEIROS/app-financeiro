// Imóveis para venda: a pessoa (ou a empresa dela) compra o terreno, constrói, regulariza e vende.
// Cada pagamento é um gasto do imóvel; na venda, lucro = venda − tudo o que foi gasto.
// Visão gerencial: não apura impostos nem substitui a contabilidade.

import { dataValida } from "./datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";

export const ETAPAS = [
  { valor: "terreno", rotulo: "Terreno (compra, ITBI, escritura)" },
  { valor: "projeto", rotulo: "Projeto e licenças" },
  { valor: "material", rotulo: "Material de construção" },
  { valor: "mao_de_obra", rotulo: "Mão de obra" },
  { valor: "regularizacao", rotulo: "Regularização (habite-se, averbação, INSS da obra)" },
  { valor: "impostos", rotulo: "Impostos e taxas" },
  { valor: "venda", rotulo: "Custos da venda (corretagem, anúncio)" },
  { valor: "outros", rotulo: "Outros gastos" },
] as const;

export const nomeDaEtapa = (e: string) => (ETAPAS.find((x) => x.valor === e)?.rotulo ?? "Outros gastos").replace(/ \(.*\)$/, "");

export type Gasto = { etapa: string; data: string; valor: number };
export type Venda = { data_venda: string | null; valor_venda: number | null; valor_previsto: number | null };

export type Apuracao = {
  gasto: number;
  porEtapa: { etapa: string; valor: number; percentual: number }[];
  vendido: boolean;
  /** Venda − gastos; nulo enquanto não vende. */
  lucro: number | null;
  /** Lucro sobre o que foi gasto, em %. */
  retorno: number | null;
  /** Meses do primeiro gasto até a venda. */
  meses: number | null;
  /** Valor previsto − gastos até agora, se ainda não vendeu e há previsão. */
  lucroPrevisto: number | null;
};

const centavos = (n: number) => Math.round(Number(n) * 100);

export function apurar(gastos: Gasto[], venda: Venda): Apuracao {
  const total = gastos.reduce((s, g) => s + centavos(g.valor), 0);
  const porEtapa = ETAPAS.map((e) => gastos.filter((g) => g.etapa === e.valor).reduce((s, g) => s + centavos(g.valor), 0))
    .map((c, i) => ({ etapa: ETAPAS[i].valor as string, valor: c / 100, percentual: total ? (c / total) * 100 : 0 }))
    .filter((e) => e.valor > 0);
  const vendido = venda.data_venda !== null && venda.valor_venda !== null;
  const lucro = vendido ? (centavos(venda.valor_venda!) - total) / 100 : null;
  const primeira = gastos.map((g) => g.data).sort()[0];
  let meses: number | null = null;
  if (vendido && primeira && primeira <= venda.data_venda!) {
    const [a1, m1, d1] = primeira.split("-").map(Number);
    const [a2, m2, d2] = venda.data_venda!.split("-").map(Number);
    meses = (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  }
  return {
    gasto: total / 100,
    porEtapa,
    vendido,
    lucro,
    retorno: lucro !== null && total > 0 ? (lucro / (total / 100)) * 100 : null,
    meses,
    lucroPrevisto: !vendido && venda.valor_previsto !== null ? (centavos(venda.valor_previsto) - total) / 100 : null,
  };
}

export type ErrosImovel = {
  nome?: string;
  valor_previsto?: string;
  observacao?: string;
  etapa?: string;
  data?: string;
  valor?: string;
  descricao?: string;
  data_venda?: string;
  valor_venda?: string;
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

export function validarImovel(e: { nome: string; valorPrevisto: string; observacao: string }) {
  const erros: ErrosImovel = {};
  const nome = e.nome.trim();
  if (!nome) erros.nome = "Dê um nome ao imóvel, como \"Casa da Rua das Flores\".";
  else if (nome.length > 120) erros.nome = "Use até 120 letras.";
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
  return { erros, imovel: { nome, valor_previsto: previsto, observacao: observacao || null } };
}

export function validarGasto(e: { etapa: string; data: string; valor: string; descricao: string }, hoje: string) {
  const erros: ErrosImovel = {};
  if (!ETAPAS.some((x) => x.valor === e.etapa)) erros.etapa = "Escolha com o que foi o gasto.";
  const data = conferirData(e.data, hoje, "Informe a data do pagamento.");
  if (data) erros.data = data;
  const v = valorObrigatorio(e.valor, "Digite o valor pago.");
  if (v.erro) erros.valor = v.erro;
  const descricao = e.descricao.trim();
  if (descricao.length > 200) erros.descricao = "Use até 200 letras.";
  if (Object.keys(erros).length) return { erros };
  return { erros, gasto: { etapa: e.etapa, data: e.data, valor: v.valor!, descricao: descricao || null } };
}

export function validarVenda(e: { data: string; valor: string }, hoje: string) {
  const erros: ErrosImovel = {};
  const data = conferirData(e.data, hoje, "Informe a data da venda.");
  if (data) erros.data_venda = data;
  const v = valorObrigatorio(e.valor, "Digite por quanto vendeu.");
  if (v.erro) erros.valor_venda = v.erro;
  if (Object.keys(erros).length) return { erros };
  return { erros, venda: { data_venda: e.data, valor_venda: v.valor! } };
}
