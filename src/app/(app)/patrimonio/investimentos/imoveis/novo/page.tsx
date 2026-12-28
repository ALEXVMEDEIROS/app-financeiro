import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { carregarEmpresasDonas } from "../../dados";
import { FormImovel } from "../formularios";

export const metadata: Metadata = { title: "Novo imóvel para venda · Sobra Vida", robots: { index: false } };

type Busca = Promise<{ empresa_id?: string }>;

async function Formulario({ searchParams }: { searchParams: Busca }) {
  await connection();
  const [{ empresa_id }, empresas] = await Promise.all([searchParams, createClient().then(carregarEmpresasDonas)]);
  return <FormImovel empresas={empresas} empresaId={empresas.find((e) => e.id === empresa_id)?.id} />;
}

export default function PaginaNovoImovel({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Novo imóvel para venda</h1>
      <p className="text-sm text-muted">
        Para quem constrói ou reforma para vender. Cadastre o imóvel e registre cada pagamento: terreno, material, mão de obra,
        regularização. Quando vender, o app mostra quanto você gastou e quanto lucrou.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
