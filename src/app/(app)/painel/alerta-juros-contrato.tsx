import Link from "next/link";
import { formatarVezes } from "@/lib/credito";
import { analisarDividasAtivas } from "@/lib/credito-servidor";
import { createClient } from "@/lib/supabase/server";

// Aviso discreto no painel (R23): dívidas em prestações com taxa acima de 1,5 vez a
// média de mercado do Banco Central. Só aparece quando há alguma.
export async function AlertaJurosContrato({ hoje }: { hoje: string }) {
  const supabase = await createClient();
  const acima = (await analisarDividasAtivas(supabase, hoje)).filter((a) => a.alerta);
  if (acima.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-warn/50 bg-warn/10 p-4 text-sm" aria-label="Juros acima da média">
      <h2 className="font-semibold">Juros acima da média do mercado</h2>
      <ul className="flex flex-col gap-1">
        {acima.map((a) => (
          <li key={a.id}>
            <Link href={`/patrimonio/dividas/${a.id}#juros-do-contrato`} className="font-semibold text-accent underline-offset-4 hover:underline">
              {a.nome}
            </Link>
            : {formatarVezes(a.vezes!)} vezes a média para este tipo de crédito.
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Análise preliminar, não é conclusão jurídica. Veja os detalhes na dívida.</p>
    </section>
  );
}
