import { Pizza } from "@/components/pizza";
import { Ajuda } from "@/components/ui/ajuda";
import type { Composicao } from "@/lib/composicao-patrimonio";
import { distribuir } from "@/lib/distribuicao";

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
      <Pizza fatias={fatias} total={total} comValores={!compacta} />
      {!compacta && (totais.contas < 0 || itens.dividas.length > 0) && (
        <p className="text-xs text-muted">
          {itens.dividas.length > 0 && "As dívidas não entram nesta conta. "}
          {contasNegativas && "O saldo das suas contas está negativo e também ficou de fora."}
        </p>
      )}
    </section>
  );
}
