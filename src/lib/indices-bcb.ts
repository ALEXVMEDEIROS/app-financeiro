// Índices do Banco Central (SGS) para a renda fixa (R14, etapa 3): CDI (série 12) e
// Selic (série 11), diários em % ao dia, e IPCA (série 433), mensal em % ao mês.
// API pública e sem chave; nenhum dado do usuário sai do app (só o número da série e
// as datas). As séries ficam no cache do servidor por algumas horas, para todos.

import { cacheLife } from "next/cache";
import type { Indices } from "./renda-fixa";

const SERIES = { cdi: 12, selic: 11, ipca: 433 } as const;

type Ponto = [string, number];

async function consultar(serie: number, de: string, ate: string): Promise<Ponto[]> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${de}&dataFinal=${ate}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { Accept: "application/json" } });
  // Intervalo sem nenhum dado publicado: o Banco Central responde 404.
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`Banco Central respondeu ${r.status}`);
  const dados = (await r.json()) as { data: string; valor: string }[];
  if (!Array.isArray(dados)) throw new Error("Resposta inesperada do Banco Central");
  return dados
    .map((d): Ponto => {
      const [dia, mes, a] = d.data.split("/");
      return [`${a}-${mes}-${dia}`, Number(d.valor)];
    })
    .filter(([data, v]) => /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(v));
}

/**
 * Série diária desde o ano pedido. O Banco Central aceita no máximo 10 anos por
 * consulta nas séries diárias: busca em blocos. Erro não fica guardado no cache.
 */
async function serieDiaria(serie: number, desdeAno: number, ateAno: number): Promise<Ponto[]> {
  "use cache";
  cacheLife("hours");
  const pontos: Ponto[] = [];
  for (let a = desdeAno; a <= ateAno; a += 10) {
    const fim = Math.min(a + 9, ateAno);
    pontos.push(...(await consultar(serie, `01/01/${a}`, `31/12/${fim}`)));
  }
  return pontos;
}

async function serieMensal(serie: number, desdeAno: number): Promise<Ponto[]> {
  "use cache";
  cacheLife("hours");
  return (await consultar(serie, `01/01/${desdeAno}`, "31/12/2099")).map(([d, v]): Ponto => [d.slice(0, 7), v]);
}

/**
 * Dólar do Banco Central (PTAX, venda; série 1), em reais por dólar, desde o ano pedido.
 * Se a consulta falhar, devolve vazio: a tela usa o dólar digitado e avisa.
 */
export async function carregarDolar(desde: string | null, hoje: string): Promise<Map<string, number>> {
  if (!desde) return new Map();
  const anoHoje = Number(hoje.slice(0, 4));
  // Desde o ano anterior: nos primeiros dias de janeiro vale a última cotação de dezembro.
  const desdeAno = Math.min(anoHoje - 1, Math.max(1995, Number(desde.slice(0, 4)) - 1));
  try {
    return new Map(await serieDiaria(1, desdeAno, anoHoje));
  } catch {
    return new Map();
  }
}

/**
 * Busca só os índices usados, desde o ano do movimento mais antigo (no mínimo 2000).
 * O que falhar fica de fora (o cálculo avisa que o índice faltou).
 */
export async function carregarIndices(usados: Set<string>, desde: string | null, hoje: string): Promise<Indices> {
  const indices: Indices = {};
  if (!desde) return indices;
  const anoHoje = Number(hoje.slice(0, 4));
  const desdeAno = Math.min(anoHoje, Math.max(2000, Number(desde.slice(0, 4))));
  await Promise.all(
    (["cdi", "selic", "ipca"] as const)
      .filter((k) => usados.has(k))
      .map(async (k) => {
        try {
          const pontos = k === "ipca" ? await serieMensal(SERIES.ipca, desdeAno) : await serieDiaria(SERIES[k], desdeAno, anoHoje);
          if (pontos.length) indices[k] = new Map(pontos);
        } catch {
          // Sem o índice: o cálculo continua e avisa.
        }
      }),
  );
  return indices;
}
