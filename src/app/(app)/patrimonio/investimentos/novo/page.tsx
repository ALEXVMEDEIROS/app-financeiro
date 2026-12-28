import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { carregarContas, carregarEmpresasDonas } from "../dados";
import { FormAtivo } from "../formularios";

export const metadata: Metadata = { title: "Novo ativo · Sobra Vida", robots: { index: false } };

type Busca = Promise<{ conta?: string; tipo?: string; codigo?: string; nome?: string; empresa_id?: string }>;

async function Formulario({ searchParams }: { searchParams: Busca }) {
  await connection();
  const supabase = await createClient();
  const b = await searchParams;
  const curto = (v?: string) => (v ?? "").slice(0, 120);
  const [contas, empresas] = await Promise.all([carregarContas(supabase), carregarEmpresasDonas(supabase)]);
  const empresaId = empresas.find((e) => e.id === b.empresa_id)?.id;
  const conta = contas[0]?.opcoes.some((o) => o.valor === b.conta) ? b.conta : undefined;
  return (
    <>
      {conta && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm font-semibold text-pos" role="status">
          Conta cadastrada e já escolhida abaixo. Confira os dados do ativo e salve.
        </p>
      )}
      <FormAtivo
        key={conta ?? ""}
        inicial={{ tipo: curto(b.tipo), codigo: curto(b.codigo), nome: curto(b.nome), contaId: conta, empresaId }}
        contas={contas}
        empresas={empresas}
      />
    </>
  );
}

export default function PaginaNovoAtivo({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Novo ativo</h1>
      <p className="text-sm text-muted">
        Ações, fundos imobiliários (FII), ETFs, BDRs e criptomoedas. Depois de cadastrar, registre o que já tem ou as compras, com a quantidade e o
        preço da corretora.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
