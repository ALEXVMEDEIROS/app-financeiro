import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { FormItem } from "../../form-item";
import { carregarOpcoesPrestacoes } from "../../opcoes-prestacoes";

export const metadata: Metadata = { title: "Patrimônio · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ especie: string }>;

async function Formulario({ params }: { params: Parametros }) {
  await connection();
  const { especie } = await params;
  if (especie !== "bens" && especie !== "dividas") notFound();
  const hoje = hojeEmSaoPaulo();
  if (especie === "bens") return <FormItem especie="bem" inicial={{}} hoje={hoje} />;

  const supabase = await createClient();
  const [{ data: bens }, opcoes] = await Promise.all([
    supabase.from("bens").select("id, nome").is("data_saida", null).order("nome"),
    carregarOpcoesPrestacoes(supabase),
  ]);
  return <FormItem especie="divida" inicial={{}} hoje={hoje} bens={bens ?? []} opcoes={opcoes} />;
}

async function Titulo({ params }: { params: Parametros }) {
  const { especie } = await params;
  return <>{especie === "dividas" ? "Nova dívida" : "Novo bem"}</>;
}

export default function PaginaNovoItem({ params }: { params: Parametros }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        <Suspense fallback="Patrimônio">
          <Titulo params={params} />
        </Suspense>
      </h1>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario params={params} />
      </Suspense>
    </div>
  );
}
