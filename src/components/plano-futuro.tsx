import Link from "next/link";
import { ProgressoMeta } from "@/components/meta";
import { formatarData } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { descreverIdade, progressoDoPlano, type PlanoSalvo } from "@/lib/futuro";

// "Pensando no futuro" (R18, etapa 2): progresso do plano salvo — quanto já tem × quanto
// precisa ter na idade de parar, e se está à frente ou atrás do que o plano previa para hoje.
// Usado no Painel e no topo da própria calculadora.

const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export function CartaoPlanoFuturo({
  plano,
  temApp,
  hoje,
  noPainel = false,
}: {
  plano: PlanoSalvo;
  /** O "já tem" que o app calcula hoje (investimentos + contas de investimento). */
  temApp: number;
  hoje: string;
  noPainel?: boolean;
}) {
  const p = progressoDoPlano(plano, temApp, hoje);
  const renda = Math.max(0, plano.rendaDesejada - plano.outraRenda);
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Meu plano para o futuro">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-lg font-bold">Meu plano para o futuro</h2>
        <span className="text-xs text-muted">
          salvo em {formatarData(plano.salvoEm)} · cenário {plano.cenario.toLowerCase()} ({pct(plano.taxaRealAa)} ao ano acima da inflação)
        </span>
      </div>
      <p className="text-sm">
        Viver com <strong>{formatarMoeda(plano.rendaDesejada)}</strong> por mês a partir dos <strong>{plano.idadeParar} anos</strong>
        {plano.idadeFim === null ? ", só dos rendimentos" : `, até os ${plano.idadeFim}`}
        {plano.outraRenda > 0 ? ` (${formatarMoeda(renda)} saindo do que juntar)` : ""}.
      </p>
      {p.capitalNecessario === null || p.capitalNecessario === 0 ? (
        <p className="text-sm text-muted">
          {p.capitalNecessario === 0 ? "A outra renda já cobre a renda desejada." : "Com rendimento zero, a renda para sempre não fecha."} Refaça o plano
          na calculadora.
        </p>
      ) : (
        <>
          <ProgressoMeta saldo={p.temHoje} meta={p.capitalNecessario} nome={`Juntar ${formatarMoeda(p.capitalNecessario)} até os ${plano.idadeParar}`} />
          {p.passouDaIdade ? (
            <p className="text-sm text-muted">Você chegou à idade do plano. Refaça a conta para os próximos anos.</p>
          ) : p.mesesDecorridos === 0 ? (
            <p className="text-sm text-muted">
              O plano é guardar <strong className="text-fg">{formatarMoeda(plano.aporteMensal)}</strong> por mês. A partir do mês que vem, este cartão
              mostra se você está à frente ou atrás do previsto.
            </p>
          ) : (
            <p className="text-sm">
              Pelo plano, hoje você teria <strong className="tabular-nums">{formatarMoeda(p.esperadoHoje)}</strong>.{" "}
              {p.diferenca >= 0 ? (
                <span className="font-semibold text-pos">Está {formatarMoeda(p.diferenca)} à frente.</span>
              ) : (
                <span className="font-semibold text-neg">Está {formatarMoeda(-p.diferenca)} atrás.</span>
              )}{" "}
              {p.aporteNecessarioHoje !== null && (
                <>
                  Para chegar aos {plano.idadeParar}, guarde{" "}
                  <strong className="tabular-nums">{formatarMoeda(p.aporteNecessarioHoje)}</strong> por mês daqui em diante.
                </>
              )}
            </p>
          )}
        </>
      )}
      <p className="text-xs text-muted">
        &ldquo;Já tem&rdquo; = investimentos e contas de investimento de hoje{plano.jaTem !== plano.jaTemApp ? ", com o ajuste que você fez no plano" : ""}. Valores em
        dinheiro de hoje; é uma projeção, o resultado real pode ser bem diferente. {p.idadeHoje !== plano.idadeAtual && `Idade considerada: ${descreverIdade(p.idadeHoje)}.`}
      </p>
      {noPainel && (
        <Link href="/futuro" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Ver ou refazer o plano
        </Link>
      )}
    </section>
  );
}
