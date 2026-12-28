import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { carregarEmpresasDonas } from "../../dados";
import { FormImovel } from "../formularios";

export const metadata: Metadata = { title: "Investimento em imóvel · Sobra Vida", robots: { index: false } };

type Busca = Promise<{ empresa_id?: string }>;

async function Formulario({ searchParams }: { searchParams: Busca }) {
  await connection();
  const [{ empresa_id }, empresas] = await Promise.all([searchParams, createClient().then(carregarEmpresasDonas)]);
  return <FormImovel hoje={hojeEmSaoPaulo()} empresas={empresas} empresaId={empresas.find((e) => e.id === empresa_id)?.id} />;
}

export default function PaginaNovoImovel({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Novo investimento em imóvel</h1>
      <p className="text-sm text-muted">
        Para o terreno que está pagando, a casa que está construindo ou o prédio que vai vender. O que você põe nele não é despesa: sai da
        conta e vira valor do imóvel. No fim, você vende e vê o resultado, ou fica com ele e o passa para Bens materiais.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
