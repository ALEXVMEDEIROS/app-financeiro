import { Ajuda } from "@/components/ui/ajuda";
import type { Composicao } from "@/lib/composicao-patrimonio";
import { formatarMoeda } from "@/lib/dinheiro";
import { distribuir, textoDoPercentual } from "@/lib/distribuicao";

/** Quanto cada tipo representa do que a pessoa tem. No painel (compacta), só os percentuais. */
export function DistribuicaoPatrimonio({
  totais,
  itens,
  compacta = false,
}: {
  totais: { bens: number; contas: number; empresas: number };
  itens: Composicao;
  compacta?: boolean;
}) {
  const { total, fatias, contasNegativas } = distribuir({ ...totais, investimentos: itens.investimentos });
  if (fatias.length === 0) return null;
  const Titulo = compacta ? "h3" : "h2";
  return (
    <section
      className={compacta ? "flex flex-col gap-2 border-t border-line pt-3" : "flex flex-col gap-3 rounded-xl border border-line bg-surface p-5"}
      aria-label="Quanto cada parte representa"
    >
      <Titulo className={`flex items-center gap-2 ${compacta ? "text-sm font-semibold text-muted" : "font-display text-lg font-bold"}`}>
        Quanto cada parte representa
        <Ajuda titulo="Quanto cada parte representa">
          O percentual de cada tipo sobre tudo o que você tem hoje, antes de descontar as dívidas. Assim a soma dá 100%.
        </Ajuda>
      </Titulo>
      <ul className={`grid text-sm ${compacta ? "gap-x-6 gap-y-2 sm:grid-cols-2" : "gap-3"}`}>
        {fatias.map((f) => (
          <li key={f.chave} className="flex min-w-0 flex-col gap-1">
            <span className="flex justify-between gap-3">
              <span>{f.nome}</span>
              <span className="shrink-0 tabular-nums">
                {!compacta && <span className="text-muted">{formatarMoeda(f.valor)} </span>}
                <strong>{textoDoPercentual(f.percentual)}</strong>
              </span>
            </span>
            <span className={`rounded-full bg-bg ${compacta ? "h-1.5" : "h-2"}`} aria-hidden="true">
              <span className={`block rounded-full bg-accent ${compacta ? "h-1.5" : "h-2"}`} style={{ width: `${Math.max(1, f.percentual)}%` }} />
            </span>
          </li>
        ))}
        {!compacta && (
          <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
            <span>Tudo o que você tem</span>
            <span className="tabular-nums">{formatarMoeda(total)}</span>
          </li>
        )}
      </ul>
      {!compacta && (totais.contas < 0 || itens.dividas.length > 0) && (
        <p className="text-xs text-muted">
          {itens.dividas.length > 0 && "As dívidas não entram nesta conta. "}
          {contasNegativas && "O saldo das suas contas está negativo e também ficou de fora."}
        </p>
      )}
    </section>
  );
}
