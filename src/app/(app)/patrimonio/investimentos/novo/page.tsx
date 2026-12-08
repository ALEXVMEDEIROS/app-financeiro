import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { carregarContas } from "../dados";
import { FormAtivo } from "../formularios";

export const metadata: Metadata = { title: "Novo ativo · Sobra Vida", robots: { index: false } };

async function Formulario() {
  await connection();
  const supabase = await createClient();
  return <FormAtivo contas={await carregarContas(supabase)} />;
}

export default function PaginaNovoAtivo() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Novo ativo</h1>
      <p className="text-sm text-muted">
        Ações, fundos imobiliários (FII), ETFs e BDRs. Depois de cadastrar, registre as compras com a quantidade e o preço
        da nota de corretagem.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario />
      </Suspense>
    </div>
  );
}
