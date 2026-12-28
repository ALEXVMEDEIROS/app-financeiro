import Link from "next/link";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarMoeda } from "@/lib/dinheiro";
import type { InvestimentosDaEmpresa, ItemDaEmpresa } from "@/lib/investimentos-empresas";

function Lista({ itens }: { itens: ItemDaEmpresa[] }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {itens.map((i) => (
        <li key={i.id}>
          <Link href={i.href} className="flex min-h-11 items-center justify-between gap-3 py-2 hover:underline">
            <span className="min-w-0">
              <span className="block truncate font-semibold" title={i.nome}>{i.nome}</span>
              <span className="block text-xs text-muted">
                {i.tipo}
                {i.nota && ` · ${i.nota}`}
              </span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{i.valor ? formatarMoeda(i.valor) : "—"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Investimentos das empresas, em destaque e fora dos totais da pessoa (pedido do dono em
 * 28/12/2026): um quadro por empresa, com o total dela e cada investimento.
 */
export function InvestimentosDasEmpresas({ empresas, naEmpresa = false }: { empresas: InvestimentosDaEmpresa[]; naEmpresa?: boolean }) {
  if (empresas.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-label="Investimentos das empresas">
      {empresas.map((e) => (
        <div key={e.id} className="flex flex-col gap-3 rounded-xl border-2 border-accent bg-accent/5 p-5">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              {naEmpresa ? "Investimentos da empresa" : `Investimentos da empresa ${e.nome}`}
              <Ajuda titulo="Investimentos da empresa">
                O total do que é da empresa, separado do que é seu: não soma nos seus investimentos nem no seu patrimônio. No seu
                patrimônio entra a sua parte na empresa. Imóvel para venda conta pelo que já foi investido nele, até ser vendido.
              </Ajuda>
            </h2>
            <p className="font-display text-3xl font-bold tabular-nums">{formatarMoeda(e.total)}</p>
            <p className="text-sm text-muted">Dinheiro da empresa: fora do seu total e do seu patrimônio pessoal.</p>
          </div>
          {e.itens.length > 0 && (
            <div className="rounded-lg bg-surface px-4 py-1">
              <Lista itens={e.itens} />
            </div>
          )}
          {e.semSaldo.length > 0 && (
            <details className="rounded-lg bg-surface px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-muted">
                Vendidos, resgatados ou ainda sem valor ({e.semSaldo.length})
              </summary>
              <Lista itens={e.semSaldo} />
            </details>
          )}
          {!naEmpresa && (
            <Link href={`/empresas/${e.id}`} className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Ver a empresa
            </Link>
          )}
        </div>
      ))}
    </section>
  );
}
