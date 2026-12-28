import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { carregarEmpresasDonas } from "../../dados";
import { dolarDoDia } from "../acoes";
import { FormExterior } from "../formularios";

export const metadata: Metadata = { title: "Novo investimento em dólar · Sobra Vida", robots: { index: false } };

type Busca = Promise<{ empresa_id?: string }>;

async function Formulario({ searchParams }: { searchParams: Busca }) {
  await connection();
  const hoje = hojeEmSaoPaulo();
  const [{ empresa_id }, dolar, empresas] = await Promise.all([searchParams, dolarDoDia(hoje), createClient().then(carregarEmpresasDonas)]);
  return <FormExterior hoje={hoje} dolar={dolar} empresas={empresas} empresaId={empresas.find((e) => e.id === empresa_id)?.id} />;
}

export default function PaginaNovoExterior({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Novo investimento em dólar</h1>
      <p className="text-sm text-muted">
        O que você tem no exterior ou em dólar. Informe quantos dólares tem; o app converte para reais pelo dólar do Banco Central e você
        atualiza o saldo quando quiser.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
