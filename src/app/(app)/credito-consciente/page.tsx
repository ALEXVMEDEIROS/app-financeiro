import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { formatarVezes } from "@/lib/credito";
import { analisarDividasAtivas } from "@/lib/credito-servidor";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { fraseComparacao } from "./quadro-juros";

// Crédito consciente: "Meus juros estão justos?" (R23) e "Cabe no meu bolso?" (R15).

export const metadata: Metadata = { title: "Crédito consciente · Sobra Vida", robots: { index: false } };

const linkClasse = "font-semibold text-accent underline-offset-4 hover:underline";

async function MeusJuros() {
  await connection();
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const analises = await analisarDividasAtivas(supabase, hoje);
  if (analises.length === 0) {
    return (
      <p className="text-sm text-muted">
        Nenhuma dívida em prestações cadastrada. Cadastre em{" "}
        <Link href="/patrimonio/dividas/novo" className={linkClasse}>
          Patrimônio › Nova dívida
        </Link>
        , escolhendo “Em prestações” e o tipo de crédito.
      </p>
    );
  }
  return (
    <ul className="flex flex-col">
      {analises.map((a) => {
        const frase = fraseComparacao(a);
        const falta = !a.calculada && !a.contrato ? "Falta o valor da dívida para calcular a taxa." : !a.tipo ? "Falta escolher o tipo de crédito." : a.semResposta ? "Banco Central indisponível agora." : null;
        return (
          <li key={a.id} className="flex flex-col gap-1 border-t border-line py-3 first:border-t-0">
            <Link href={`/patrimonio/dividas/${a.id}#juros-do-contrato`} className={linkClasse}>
              {a.nome}
            </Link>
            {a.alerta ? (
              <p className="text-sm">
                <span className="font-semibold">{formatarVezes(a.vezes!)} vezes a média do mercado</span>: pode indicar cobrança acima do
                usual (análise preliminar).
              </p>
            ) : (
              <p className="text-sm text-muted">{frase ?? falta}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function PaginaCreditoConsciente() {
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Crédito consciente</h1>
        <p className="text-muted">Antes e depois de assinar: entenda quanto custa o dinheiro emprestado.</p>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Meus juros estão justos?">
        <h2 className="font-display text-lg font-bold">Meus juros estão justos?</h2>
        <p className="text-sm text-muted">
          Para quem já tem um empréstimo ou financiamento: o app calcula a taxa de juros pelas prestações e compara com a taxa
          média cobrada pelos bancos no mês do contrato, publicada pelo Banco Central.
        </p>
        <Suspense fallback={<p className="text-sm text-muted">Consultando a média do Banco Central…</p>}>
          <MeusJuros />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Cabe no meu bolso?">
        <h2 className="font-display text-lg font-bold">Cabe no meu bolso?</h2>
        <p className="text-sm text-muted">
          Para quem vai assumir um financiamento ou empréstimo: simule as parcelas com juros, tarifas, seguro e IOF e veja quanto
          elas pesam na sua renda e no que sobra do seu mês.
        </p>
        <Link href="/credito-consciente/simular" className="inline-flex min-h-11 items-center self-start rounded-lg bg-accent px-4 font-semibold text-bg">
          Simular um financiamento
        </Link>
      </section>
    </div>
  );
}
