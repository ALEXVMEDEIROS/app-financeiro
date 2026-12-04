import { formatarNumero } from "@/lib/dinheiro";
import { progressoDaMeta } from "@/lib/metas";

const pct = (p: number) => `${p.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })}%`;

/** Barra de progresso da meta (R19): percentual atingido, o que falta e a barra. */
export function ProgressoMeta({
  saldo,
  meta,
  nome,
  compacto = false,
}: {
  saldo: number;
  meta: number;
  /** Propósito (ou nome da conta) mostrado acima da barra; omita quando já está no título. */
  nome?: string;
  compacto?: boolean;
}) {
  const p = progressoDaMeta(saldo, meta);
  return (
    <div className="flex flex-col gap-1.5">
      {nome && (
        <p className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate font-semibold" title={nome}>{nome}</span>
          <span className={`shrink-0 font-semibold tabular-nums ${p.concluida ? "text-pos" : "text-dourado-texto"}`}>
            {pct(p.atingido)}
          </span>
        </p>
      )}
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p.barra)}
        aria-label={`${nome ? `${nome}: ` : ""}${pct(p.atingido)} da meta`}
      >
        <div className={`h-full rounded-full ${p.concluida ? "bg-pos" : "bg-dourado"}`} style={{ width: `${p.barra}%` }} />
      </div>
      <p className={`flex flex-wrap justify-between gap-x-3 text-muted tabular-nums ${compacto ? "text-xs" : "text-sm"}`}>
        {p.concluida ? (
          <span className="font-semibold text-pos">Meta atingida! R$ {formatarNumero(Math.max(0, saldo))} de R$ {formatarNumero(meta)}</span>
        ) : (
          <>
            <span>
              {!nome && <strong className="text-dourado-texto">{pct(p.atingido)}</strong>}
              {!nome && " · "}R$ {formatarNumero(Math.max(0, saldo))} de R$ {formatarNumero(meta)}
            </span>
            <span>
              Faltam {pct(p.falta)} (R$ {formatarNumero(p.faltaValor)})
            </span>
          </>
        )}
      </p>
    </div>
  );
}
