import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { FormEmpresa } from "../formularios";

export const metadata: Metadata = { title: "Nova empresa · Sobra Vida", robots: { index: false } };

async function Formulario() {
  await connection();
  return <FormEmpresa inicial={{}} hoje={hojeEmSaoPaulo()} />;
}

export default function PaginaNovaEmpresa() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Nova empresa</h1>
      <p className="text-muted">Depois de cadastrar, você marca quais contas são da empresa.</p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario />
      </Suspense>
    </div>
  );
}
