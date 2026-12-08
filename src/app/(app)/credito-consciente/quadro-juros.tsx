import Link from "next/link";
import { formatarData, nomeDoMes } from "@/lib/datas";
import { formatarTaxa, formatarVezes, LIMITE_ALERTA } from "@/lib/credito";
import type { AnaliseDaDivida } from "@/lib/credito-servidor";

// Quadro "Meus juros estão justos?" (R23): taxa da dívida × média de mercado do
// Banco Central. Texto cauteloso: é análise preliminar, nunca conclusão jurídica.

const linkClasse = "font-semibold text-accent underline-offset-4 hover:underline";

/** Taxa ao mês e ao ano, juntas. */
const taxaMesAno = (t: { mes: number; ano: number }) => `${formatarTaxa(t.mes)} ao mês (${formatarTaxa(t.ano, 1)} ao ano)`;

/** Frase do resultado da comparação, sem afirmar abusividade. */
export function fraseComparacao(a: AnaliseDaDivida): string | null {
  if (a.vezes == null) return null;
  const qual = a.base === "contrato" ? "A taxa do contrato" : "A taxa calculada pelas prestações";
  if (a.vezes < 0.95) return `${qual} está abaixo da média do mercado.`;
  if (a.vezes <= 1.05) return `${qual} está próxima da média do mercado.`;
  return `${qual} está ${formatarVezes(a.vezes)} vezes a média do mercado.`;
}

/** Aviso cauteloso quando a taxa passa de 1,5 vez a média. */
export function AvisoJurosAcima({ analise }: { analise: AnaliseDaDivida }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-warn/50 bg-warn/10 px-3 py-3 text-sm" role="status">
      <p className="font-semibold">
        {analise.base === "contrato" ? "A taxa do contrato" : "A taxa desta dívida"} está {formatarVezes(analise.vezes!)} vezes a média do
        mercado para este tipo de crédito.
      </p>
      <p>
        Isso pode indicar cobrança acima do usual. É uma <strong>análise preliminar</strong>, não uma conclusão jurídica: a
        avaliação depende de cada contrato e da situação de quem contratou. Se quiser entender melhor, procure orientação de um
        advogado ou da Defensoria Pública, o Procon da sua cidade, o consumidor.gov.br ou o canal de reclamações do Banco Central.
      </p>
      {analise.base === "calculada" && (
        <p>
          A comparação usou a taxa calculada pelas prestações, que inclui tarifas, seguros e IOF e por isso tende a ser maior que
          a taxa de juros do contrato. Para uma comparação mais precisa, informe a taxa escrita no contrato.
        </p>
      )}
    </div>
  );
}

/** Quadro completo, na tela da dívida e em "Crédito consciente". */
export function QuadroJurosContrato({ analise, linkDados }: { analise: AnaliseDaDivida; linkDados?: string }) {
  const a = analise;
  const dados = linkDados ? (
    <Link href={linkDados} className={linkClasse}>
      Dados da dívida
    </Link>
  ) : (
    <>“Dados da dívida”, abaixo</>
  );
  return (
    <div className="flex flex-col gap-3 text-sm">
      {a.calculada || a.contrato ? (
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-bg px-3 py-2">
          {a.calculada && (
            <>
              <dt>Taxa calculada pelas prestações (estimativa)</dt>
              <dd className="text-right tabular-nums">{taxaMesAno(a.calculada)}</dd>
            </>
          )}
          {a.contrato && (
            <>
              <dt>Taxa do contrato (informada por você)</dt>
              <dd className="text-right tabular-nums">{taxaMesAno(a.contrato)}</dd>
            </>
          )}
          {a.media && (
            <>
              <dt>
                Média do mercado: {a.tipo?.media}, {nomeDoMes(a.media.mes)}
              </dt>
              <dd className="text-right tabular-nums">{formatarTaxa(a.media.ano, 1)} ao ano</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="rounded-lg bg-warn/10 px-3 py-2">Informe o valor da dívida em {dados} para o app calcular a taxa de juros.</p>
      )}

      {!a.tipo && (a.calculada || a.contrato) && (
        <p className="rounded-lg bg-bg px-3 py-2">Escolha o <strong>tipo de crédito</strong> em {dados} para comparar com a média do mercado.</p>
      )}
      {a.semResposta && <p className="rounded-lg bg-bg px-3 py-2 text-muted">Não foi possível consultar o Banco Central agora. Tente de novo mais tarde.</p>}

      {a.vezes != null && !a.alerta && (
        <p className={a.vezes <= 1.05 ? "text-pos" : ""}>
          {fraseComparacao(a)}
          {a.vezes > 1.05 && ` Fica dentro do usual: o app avisa quando passa de ${formatarVezes(LIMITE_ALERTA)} vez a média.`}
        </p>
      )}
      {a.alerta && <AvisoJurosAcima analise={a} />}

      {a.base === "calculada" && a.media && (
        <p className="text-xs text-muted">
          A taxa calculada inclui tudo o que está nas prestações (tarifas, seguros, IOF) e, por isso, costuma ficar acima da taxa
          de juros escrita no contrato. Se souber a taxa do contrato, informe em {dados}: ela passa a ser a comparada.
        </p>
      )}
      {a.media && (
        <p className="text-xs text-muted">
          Contrato {a.dataEstimada ? "de cerca de" : "de"} {a.dataContrato ? formatarData(a.dataContrato) : "—"}
          {a.dataEstimada && " (estimado pelas prestações)"}.
          {a.mediaUltimoDisponivel && ` A média do mês do contrato ainda não foi publicada; usada a de ${nomeDoMes(a.media.mes)}.`} Fonte:
          Banco Central do Brasil, taxa média de juros das novas operações (série {a.tipo?.serie}). A média é uma referência; não
          é um limite legal.
        </p>
      )}
    </div>
  );
}
