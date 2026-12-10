// Importação de proventos pela planilha "Movimentação" da Área do Investidor da B3
// (investidor.b3.com.br → Extratos → Movimentação → baixar em Excel).
// Funções puras: recebem as linhas já lidas da planilha e devolvem os proventos
// (dividendos, JCP e rendimentos) prontos para conferir e gravar. O resto da
// planilha (compras, CDB, Tesouro, bonificações...) é contado e mostrado como
// "fica de fora", sem gravar nada.

import { dataValida } from "./datas";
import { VALOR_MAXIMO } from "./dinheiro";
import type { TipoAtivo, TipoProvento } from "./investimentos";

export type ProventoB3 = {
  /** Linha na planilha (1 = cabeçalho). */
  linha: number;
  data: string; // aaaa-mm-dd
  codigo: string;
  nome: string | null;
  tipoAtivo: TipoAtivo;
  tipoProvento: TipoProvento;
  valor: number;
  instituicao: string;
};

export type LeituraB3 = {
  erroGeral?: string;
  proventos: ProventoB3[];
  /** Movimentações que não são proventos, por tipo (ex.: "RESGATE ANTECIPADO" → 36). */
  foraDoEscopo: { tipo: string; quantidade: number }[];
  /** Linhas de provento que não deu para ler (data, código ou valor estranhos). */
  problemas: { linha: number; motivo: string }[];
};

/** Tira acentos e deixa em minúsculas, para comparar nomes de coluna e de movimentação. */
const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const COLUNAS = {
  entradaSaida: "entrada/saida",
  data: "data",
  movimentacao: "movimentacao",
  produto: "produto",
  instituicao: "instituicao",
  valor: "valor da operacao",
} as const;

const PROVENTOS: Record<string, TipoProvento> = {
  dividendo: "dividendo",
  "juros sobre capital proprio": "jcp",
  rendimento: "rendimento",
};

/** Data da planilha: "26/11/2026" ou número de série do Excel (dias desde 30/12/1899). */
export function lerDataB3(texto: string): string | null {
  const t = texto.trim();
  const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  let iso: string | null = null;
  if (m) iso = `${m[3]}-${m[2]}-${m[1]}`;
  else if (/^\d{5}(\.\d+)?$/.test(t)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * 86_400_000);
    iso = d.toISOString().slice(0, 10);
  } else if (/^\d{4}-\d{2}-\d{2}/.test(t)) iso = t.slice(0, 10);
  return iso && dataValida(iso) ? iso : null;
}

/** Valor da planilha: número do Excel ("56.17") ou escrito à brasileira ("1.234,56"). */
export function lerValorB3(texto: string): number | null {
  let t = texto.replace(/R\$/gi, "").replace(/\s/g, "");
  if (t === "" || t === "-") return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const n = Math.round(Number(t) * 100) / 100;
  return Number.isFinite(n) ? n : null;
}

/** "TAEE4 - TRANSMISSORA ALIANCA..." → código e nome. */
export function separarProduto(produto: string): { codigo: string; nome: string | null } | null {
  const [antes, ...resto] = produto.split(" - ");
  const codigo = antes.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(codigo)) return null;
  const nome = resto.join(" - ").trim().replace(/\s+/g, " ").slice(0, 120);
  return { codigo, nome: nome || null };
}

/** FII pelo nome que a B3 dá ao fundo; o resto entra como ação (a pessoa pode trocar depois). */
export function tipoDoAtivoB3(nome: string | null): TipoAtivo {
  return nome && /\bFII\b|\bIMOB|FDO INV IMOB|FUNDO DE INVESTIMENTO IMOBILI/i.test(nome) ? "fii" : "acao";
}

/** Lê as linhas da planilha de movimentação (a primeira com os nomes das colunas). */
export function lerMovimentacaoB3(linhas: string[][]): LeituraB3 {
  const vazio: LeituraB3 = { proventos: [], foraDoEscopo: [], problemas: [] };
  const iCab = linhas.findIndex((l) => l.some((c) => normalizar(c) === COLUNAS.movimentacao));
  if (iCab < 0) {
    return {
      ...vazio,
      erroGeral:
        "Esta planilha não parece ser a \"Movimentação\" da B3. Baixe em investidor.b3.com.br → Extratos → Movimentação, no formato Excel.",
    };
  }
  const cab = linhas[iCab].map(normalizar);
  const idx = Object.fromEntries(Object.entries(COLUNAS).map(([k, nome]) => [k, cab.indexOf(nome)])) as Record<
    keyof typeof COLUNAS,
    number
  >;
  if (Object.values(idx).some((i) => i < 0)) {
    return {
      ...vazio,
      erroGeral:
        "Faltam colunas na planilha (Entrada/Saída, Data, Movimentação, Produto, Instituição e Valor da Operação). Baixe de novo a \"Movimentação\" da B3 em Excel, sem mudar as colunas.",
    };
  }

  const proventos: ProventoB3[] = [];
  const problemas: LeituraB3["problemas"] = [];
  const fora = new Map<string, number>();
  linhas.slice(iCab + 1).forEach((l, n) => {
    const linha = iCab + n + 2;
    const cel = (k: keyof typeof COLUNAS) => l[idx[k]] ?? "";
    const mov = cel("movimentacao").trim();
    const tipoProvento = PROVENTOS[normalizar(mov)];
    const credito = normalizar(cel("entradaSaida")).startsWith("credito");
    if (!tipoProvento || !credito) {
      const rotulo = mov.replace(/[/\s]+$/, "") || "(sem tipo)";
      fora.set(rotulo, (fora.get(rotulo) ?? 0) + 1);
      return;
    }
    const data = lerDataB3(cel("data"));
    const produto = separarProduto(cel("produto"));
    const valor = lerValorB3(cel("valor"));
    if (!data) return void problemas.push({ linha, motivo: "data que não deu para ler" });
    if (!produto) return void problemas.push({ linha, motivo: "código do ativo que não deu para ler" });
    // Provento sem valor (ex.: anunciado e ainda não pago) não é gravado.
    if (valor === null || valor <= 0) return void problemas.push({ linha, motivo: "sem valor recebido" });
    if (valor > VALOR_MAXIMO) return void problemas.push({ linha, motivo: "valor alto demais" });
    proventos.push({
      linha,
      data,
      codigo: produto.codigo,
      nome: produto.nome,
      tipoAtivo: tipoDoAtivoB3(produto.nome),
      tipoProvento,
      valor,
      instituicao: cel("instituicao").trim(),
    });
  });

  return {
    proventos,
    problemas,
    foraDoEscopo: [...fora].map(([tipo, quantidade]) => ({ tipo, quantidade })).sort((a, b) => b.quantidade - a.quantidade),
  };
}

/** Chave para saber se o provento já está registrado: ativo, data, tipo e valor em centavos. */
export const chaveDoProvento = (codigo: string, data: string, tipo: string, valor: number) =>
  `${codigo}|${data}|${tipo}|${Math.round(valor * 100)}`;
