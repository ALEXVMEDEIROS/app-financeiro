import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { FormEmpresa } from "../../formularios";

export const metadata: Metadata = { title: "Editar empresa · Sobra Vida", robots: { index: false } };

async function Edicao({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: e } = await supabase
    .from("empresas")
    .select("id, nome, razao_social, cnpj, regime, participacao, capital_social, atividade, observacao, data_saida")
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();
  return <FormEmpresa inicial={{ ...e, participacao: Number(e.participacao), capital_social: e.capital_social === null ? null : Number(e.capital_social) }} hoje={hojeEmSaoPaulo()} />;
}

export default function PaginaEditarEmpresa({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Editar empresa</h1>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Edicao params={params} />
      </Suspense>
    </div>
  );
}
