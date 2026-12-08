// Taxas médias de juros do Banco Central (SGS), para "Meus juros estão justos?" (R23).
// API pública e sem chave: api.bcb.gov.br/dados/serie/bcdata.sgs.<série>/dados.
// A série inteira fica guardada no cache do servidor por um dia (sai um dado por mês),
// para não consultar o Banco Central a cada tela.

import { cacheLife } from "next/cache";

type Ponto = { mes: string; taxa: number };

/** Série mensal inteira desde 2011 (em % ao ano). Erro na consulta não fica guardado. */
async function serieDoBancoCentral(serie: number): Promise<Ponto[]> {
  "use cache";
  cacheLife("days");
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=01/01/2011&dataFinal=31/12/2099`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`Banco Central respondeu ${r.status}`);
  const dados = (await r.json()) as { data: string; valor: string }[];
  if (!Array.isArray(dados)) throw new Error("Resposta inesperada do Banco Central");
  return dados
    .map((d) => {
      const [dia, mes, a] = d.data.split("/");
      return { mes: `${a}-${mes}-${dia}`, taxa: Number(d.valor) };
    })
    .filter((p) => /^\d{4}-\d{2}-01$/.test(p.mes) && Number.isFinite(p.taxa) && p.taxa > 0)
    .sort((x, y) => x.mes.localeCompare(y.mes));
}

export type MediaDeMercado = {
  /** Taxa média em % ao ano. */
  taxaAa: number;
  /** Mês da média usada (AAAA-MM-01). */
  mes: string;
  /** true quando o mês do contrato ainda não saiu e foi usado o último publicado. */
  ultimoDisponivel: boolean;
};

/**
 * Média de mercado do mês do contrato. O Banco Central publica com uns dois meses
 * de atraso: se o mês ainda não saiu, usa o último publicado. Contrato anterior ao
 * início da série usa o primeiro mês. null se a consulta falhar.
 */
export async function mediaDeMercado(serie: number, dataContrato: string): Promise<MediaDeMercado | null> {
  try {
    const pontos = await serieDoBancoCentral(serie);
    if (pontos.length === 0) return null;
    const alvo = `${dataContrato.slice(0, 7)}-01`;
    const exato = pontos.find((p) => p.mes === alvo);
    if (exato) return { taxaAa: exato.taxa, mes: exato.mes, ultimoDisponivel: false };
    const ultimo = pontos[pontos.length - 1];
    if (alvo > ultimo.mes) return { taxaAa: ultimo.taxa, mes: ultimo.mes, ultimoDisponivel: true };
    const anterior = [...pontos].reverse().find((p) => p.mes <= alvo) ?? pontos[0];
    return { taxaAa: anterior.taxa, mes: anterior.mes, ultimoDisponivel: false };
  } catch {
    return null;
  }
}
