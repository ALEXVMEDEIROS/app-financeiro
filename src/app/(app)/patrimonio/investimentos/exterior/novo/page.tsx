import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { dolarDoDia } from "../acoes";
import { FormExterior } from "../formularios";

export const metadata: Metadata = { title: "Novo investimento em dólar · Sobra Vida", robots: { index: false } };

async function Formulario() {
  await connection();
  const hoje = hojeEmSaoPaulo();
  return <FormExterior hoje={hoje} dolar={await dolarDoDia(hoje)} />;
}

export default function PaginaNovoExterior() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Novo investimento em dólar</h1>
      <p className="text-sm text-muted">
        O que você tem no exterior ou em dólar. Informe quantos dólares tem; o app converte para reais pelo dólar do Banco Central e você
        atualiza o saldo quando quiser.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario />
      </Suspense>
    </div>
  );
}
