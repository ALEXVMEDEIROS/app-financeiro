// Quanto cada tipo representa do que a pessoa tem (pedido do dono em 28/12/2026).
// A base é o total do que ela tem, antes das dívidas: assim a soma dá 100%. Sobre o patrimônio
// líquido a soma passaria de 100% para quem tem dívida.

export type GrupoDeInvestimento = "renda_variavel" | "cripto" | "renda_fixa" | "previdencia" | "dolar" | "imoveis";
export type Fatia = { chave: string; nome: string; valor: number; /** Uma casa; a soma dá 100. */ percentual: number };

const NOMES: [string, string][] = [
  ["bens", "Bens materiais"],
  ["contas", "Contas"],
  ["renda_fixa", "Renda fixa e fundos"],
  ["renda_variavel", "Renda variável (bolsa)"],
  ["cripto", "Criptomoedas"],
  ["previdencia", "Previdência"],
  ["dolar", "Investimentos em dólar"],
  ["imoveis", "Investimento em imóveis"],
  ["empresas", "Minhas empresas"],
];

/** Só o que tem valor, do maior para o menor. Contas no vermelho não são algo que a pessoa tem: ficam de fora. */
export function distribuir(totais: {
  bens: number;
  contas: number;
  empresas: number;
  investimentos: { valor: number; grupo?: GrupoDeInvestimento }[];
}): { total: number; fatias: Fatia[]; contasNegativas: boolean } {
  const centavos = new Map<string, number>([
    ["bens", Math.round(totais.bens * 100)],
    ["contas", Math.round(totais.contas * 100)],
    ["empresas", Math.round(totais.empresas * 100)],
  ]);
  for (const i of totais.investimentos) {
    if (i.grupo) centavos.set(i.grupo, (centavos.get(i.grupo) ?? 0) + Math.round(i.valor * 100));
  }
  const partes = NOMES.map(([chave, nome]) => ({ chave, nome, valor: centavos.get(chave) ?? 0 })).filter((p) => p.valor > 0);
  const total = partes.reduce((s, p) => s + p.valor, 0);
  // Décimos de ponto percentual; a sobra do arredondamento vai para os maiores restos.
  const contas = partes.map((p) => {
    const exato = (p.valor * 1000) / total;
    return { ...p, decimos: Math.floor(exato), resto: exato - Math.floor(exato) };
  });
  let falta = 1000 - contas.reduce((s, c) => s + c.decimos, 0);
  for (const c of [...contas].sort((a, b) => b.resto - a.resto)) {
    if (falta <= 0 || total === 0) break;
    c.decimos += 1;
    falta -= 1;
  }
  return {
    total: total / 100,
    fatias: contas
      .map((c) => ({ chave: c.chave, nome: c.nome, valor: c.valor / 100, percentual: c.decimos / 10 }))
      .sort((a, b) => b.valor - a.valor),
    contasNegativas: totais.contas < 0,
  };
}

/** "30%", "12,5%" ou "menos de 0,1%". */
export const textoDoPercentual = (p: number) => (p === 0 ? "menos de 0,1%" : `${p.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
