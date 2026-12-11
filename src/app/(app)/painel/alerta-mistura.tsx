import Link from "next/link";
import { formatarMoeda } from "@/lib/dinheiro";
import { misturaSemAcerto } from "@/lib/mistura";
import { createClient } from "@/lib/supabase/server";

// Aviso no painel (R24, etapa 3): lançamentos misturados entre a pessoa e as empresas que
// ainda não têm acerto. Na visão de uma empresa, só os dela. Só aparece quando há algum.
export async function AlertaMistura({ empresaId, empresas }: { empresaId?: string; empresas: { id: string; nome: string }[] }) {
  const supabase = await createClient();
  const todas = await misturaSemAcerto(supabase);
  const lista = todas.filter((m) => !empresaId || m.empresa === empresaId);
  if (lista.length === 0) return null;
  const nome = (id: string) => empresas.find((e) => e.id === id)?.nome ?? "empresa";
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-warn/50 bg-warn/10 p-4 text-sm" aria-label="Mistura sem acerto">
      <h2 className="font-semibold">Mistura entre você e a empresa, sem acerto</h2>
      <ul className="flex flex-col gap-1">
        {lista.map((m) => (
          <li key={m.empresa}>
            <Link href={`/empresas/${m.empresa}#mistura`} className="font-semibold text-accent underline-offset-4 hover:underline">
              {nome(m.empresa)}
            </Link>
            : {m.quantos === 1 ? "1 lançamento" : `${m.quantos} lançamentos`}, {formatarMoeda(m.valor)}.
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Escolha na tela da empresa como acertar: retirada, empréstimo ou aporte.</p>
    </section>
  );
}
