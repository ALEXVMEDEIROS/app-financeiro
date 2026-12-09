import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { carregarContas } from "../../dados";
import { FormTitulo } from "../formularios";

export const metadata: Metadata = { title: "Nova renda fixa · Sobra Vida", robots: { index: false } };

async function Formulario() {
  await connection();
  const supabase = await createClient();
  const contas = await carregarContas(supabase);
  return <FormTitulo contas={contas} />;
}

export default function PaginaNovaRendaFixa() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Nova renda fixa</h1>
      <p className="text-sm text-muted">
        CDB, LCI, LCA, Tesouro Direto, debêntures e outros títulos. Cadastre como o título rende e depois registre a
        aplicação (ou o saldo de hoje, se você já tem o título). O app calcula o valor sozinho pelo CDI, pela Selic,
        pelo IPCA ou pela taxa prefixada.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario />
      </Suspense>
    </div>
  );
}
