import Link from "next/link";
import { Ajuda } from "@/components/ui/ajuda";
import { Valor } from "@/components/ui/valor";
import { createClient } from "@/lib/supabase/server";

// Juros das dívidas em prestações (R22): a parte de juros contida em cada prestação
// (soma das prestações − valor da dívida, dividida igualmente). Diferente dos juros
// por atraso, que aparecem no quadro "Juros e multas".
export async function JurosDasDividas({ hoje, mes }: { hoje: string; mes: string }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("juros_das_dividas", { p_hoje: hoje });
  const j = data?.[0];
  if (!j) return null;
  const doMes = Number(j.pagos_mes);
  const doAno = Number(j.pagos_ano);
  const aPagar = Number(j.a_pagar);
  if (doAno === 0 && aPagar === 0) return null;
  return (
    <section className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-4" aria-label="Juros das dívidas">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
        Juros das dívidas pagos em {mes}
        <Ajuda titulo="Juros das dívidas">
          O custo dos financiamentos e empréstimos em prestações: soma das prestações menos o valor
          da dívida, dividido igualmente entre elas. Conta pela data do pagamento de cada prestação.
          Juros por atraso ficam à parte, no quadro “Juros e multas”.
        </Ajuda>
      </h2>
      <Valor valor={doMes} tipo={doMes > 0 ? "despesa" : undefined} className="font-display text-2xl" />
      <p className="text-xs text-muted">
        No ano: {doAno > 0 ? <Valor valor={doAno} tipo="despesa" className="text-xs" /> : "nenhum"}
        {aPagar > 0 && (
          <>
            {" "}· Ainda a pagar: <Valor valor={aPagar} tipo="despesa" className="text-xs" /> em {j.prestacoes_abertas}{" "}
            {j.prestacoes_abertas === 1 ? "prestação" : "prestações"}
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-x-4">
        <Link href="/patrimonio" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Ver as dívidas
        </Link>
        <Link href="/credito-consciente" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Meus juros estão justos?
        </Link>
      </div>
    </section>
  );
}
