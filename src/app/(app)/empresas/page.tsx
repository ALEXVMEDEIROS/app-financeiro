import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Valor } from "@/components/ui/valor";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { formatarCnpj, nomeDoRegime } from "@/lib/empresas";
import { carregarEmpresas } from "@/lib/empresas-servidor";
import { createClient } from "@/lib/supabase/server";

// Minhas empresas (R24): as empresas de que a pessoa é dona, para separar o pessoal do que é da empresa.

export const metadata: Metadata = { title: "Minhas empresas · Sobra Vida", robots: { index: false } };

const fmtPct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

async function Lista({ searchParams }: { searchParams: Promise<{ excluida?: string }> }) {
  await connection();
  const busca = await searchParams;
  const supabase = await createClient();
  const empresas = await carregarEmpresas(supabase, hojeEmSaoPaulo());
  return (
    <>
      {busca.excluida && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm" role="status">
          Empresa apagada. As contas dela voltaram a contar como suas.
        </p>
      )}
      {empresas.length === 0 ? (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg font-bold">Separe o que é seu do que é da empresa</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-muted">
            <li>Cadastre a empresa (ou o consultório, o escritório) e diga qual é a sua parte.</li>
            <li>Marque quais contas são da empresa: o dinheiro delas sai do seu saldo pessoal.</li>
            <li>A sua parte na empresa (capital social × a sua participação) entra no seu patrimônio, na linha Empresas.</li>
          </ul>
          <div>
            <Link href="/empresas/nova" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-semibold text-bg">
              Cadastrar minha empresa
            </Link>
          </div>
        </section>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {empresas.map((e) => (
            <li key={e.id}>
              <Link href={`/empresas/${e.id}`} className="flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-4 hover:border-muted">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-display text-lg font-bold">{e.nome}</span>
                  <span className="text-sm text-muted">{fmtPct(e.participacao)} sua</span>
                </span>
                <span className="text-sm text-muted">
                  {nomeDoRegime(e.regime)}
                  {e.cnpj ? ` · ${formatarCnpj(e.cnpj)}` : ""}
                </span>
                {e.data_saida && <span className="text-xs font-semibold text-warn">Encerrada ou saí da sociedade</span>}
                <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span>
                    {e.contas.length === 0 ? "Nenhuma conta" : e.contas.length === 1 ? "1 conta" : `${e.contas.length} contas`}
                    {e.contas.length > 0 && (
                      <>
                        : <Valor valor={e.saldoContas} className="text-sm" />
                      </>
                    )}
                  </span>
                  <span>
                    Sua parte:{" "}
                    {e.valorParte != null ? <Valor valor={e.valorParte} className="text-sm" /> : <span className="text-muted">sem capital social</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function PaginaEmpresas({ searchParams }: { searchParams: Promise<{ excluida?: string }> }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Minhas empresas</h1>
          <p className="text-muted">O que é seu e o que é da empresa, cada um no seu lugar.</p>
        </div>
        <Link href="/empresas/nova" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold">
          + Nova empresa
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
      <p className="text-sm text-muted">
        Esta é uma visão para organizar o seu dinheiro. Não substitui a contabilidade da empresa nem calcula os impostos dela.
      </p>
    </div>
  );
}
