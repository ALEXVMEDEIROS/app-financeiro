import Link from "next/link";
import { Ajuda } from "@/components/ui/ajuda";
import { Valor } from "@/components/ui/valor";
import { formatarMoeda } from "@/lib/dinheiro";
import { comRendaFixa, serieDoPatrimonio } from "@/lib/patrimonio";
import { carregarRendaFixa } from "@/lib/renda-fixa-servidor";
import { createClient } from "@/lib/supabase/server";

// Cartão do patrimônio no painel (R10, pedido do dono em 07/12/2026): o líquido de hoje,
// a composição e quanto mudou desde o fim do mês passado. Leva à tela Patrimônio.

export async function CartaoPatrimonio({ hoje }: { hoje: string }) {
  const supabase = await createClient();
  const [{ data, error }, { count: bens }, { count: dividas }] = await Promise.all([
    supabase.rpc("patrimonio_mensal", { p_meses: 2, p_hoje: hoje }),
    supabase.from("bens").select("id", { count: "exact", head: true }),
    supabase.from("dividas").select("id", { count: "exact", head: true }),
  ]);
  if (error || !data?.length) return null;
  const bruta = serieDoPatrimonio(data);
  // Renda fixa (R14): calculada no app pelos índices do Banco Central.
  const rendaFixa = await carregarRendaFixa(supabase, bruta.map((m) => m.data), hoje);
  const [anterior, atual] = comRendaFixa(bruta, rendaFixa.total);
  const semCadastro = (bens ?? 0) + (dividas ?? 0) === 0;
  const mudou = Math.round((atual.liquido - anterior.liquido) * 100) / 100;

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4" aria-label="Patrimônio">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
        Patrimônio líquido
        <Ajuda titulo="Patrimônio líquido">
          Tudo o que você tem menos o que deve: bens (imóveis, veículos…), mais o saldo de hoje de
          todas as contas, mais os investimentos, menos o que falta pagar das dívidas.
        </Ajuda>
      </h2>
      <Valor valor={atual.liquido} className="font-display text-3xl" />
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-muted">
        <span>Bens <strong className="text-fg">{formatarMoeda(atual.bens)}</strong></span>
        <span>Contas <strong className="text-fg">{formatarMoeda(atual.contas)}</strong></span>
        {atual.investimentos !== 0 && (
          <span>Investimentos <strong className="text-fg">{formatarMoeda(atual.investimentos)}</strong></span>
        )}
        <span>
          Dívidas <strong className="whitespace-nowrap text-neg">{atual.dividas > 0 ? "− " : ""}{formatarMoeda(atual.dividas)}</strong>
        </span>
      </p>
      {!semCadastro && mudou !== 0 && (
        <p className="text-xs text-muted">
          {mudou > 0 ? "Subiu" : "Caiu"} {formatarMoeda(Math.abs(mudou))} desde o fim do mês passado.
        </p>
      )}
      {semCadastro ? (
        <p className="text-sm text-muted">
          Por enquanto, só as contas.{" "}
          <Link href="/patrimonio" className="font-semibold text-accent underline-offset-4 hover:underline">
            Cadastre seus bens e dívidas
          </Link>{" "}
          para ver o patrimônio completo.
        </p>
      ) : (
        <Link href="/patrimonio" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Ver o patrimônio e a evolução
        </Link>
      )}
    </section>
  );
}
