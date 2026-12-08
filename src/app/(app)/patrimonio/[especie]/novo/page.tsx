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
type Busca = Promise<Record<string, string | string[] | undefined>>;

/** Campos que o simulador "Cabe no meu bolso?" pode preencher (R15). */
const DO_SIMULADOR = ["valor_divida", "prestacoes_total", "valor_prestacao", "primeiro_vencimento", "tipo_credito", "data_contrato", "taxa_contrato", "taxa_contrato_periodo"];

async function Formulario({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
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
  const busca = await searchParams;
  const texto = (c: string) => (typeof busca[c] === "string" ? (busca[c] as string).slice(0, 200) : "");
  const doSimulador = texto("de") === "simulador";
  const preenchido = doSimulador ? Object.fromEntries(DO_SIMULADOR.map((c) => [c, texto(c)]).filter(([, v]) => v)) : undefined;
  return (
    <>
      {doSimulador && (
        <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm" role="status">
          Preenchido com a simulação. Confira os valores pelo contrato, escolha a conta e a categoria e salve.
        </p>
      )}
      <FormItem
        especie="divida"
        inicial={doSimulador ? { nome: texto("nome"), tipo: texto("tipo") } : {}}
        hoje={hoje}
        bens={bens ?? []}
        opcoes={opcoes}
        preenchido={preenchido}
      />
    </>
  );
}

async function Titulo({ params }: { params: Parametros }) {
  const { especie } = await params;
  return <>{especie === "dividas" ? "Nova dívida" : "Novo bem"}</>;
}

export default function PaginaNovoItem({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        <Suspense fallback="Patrimônio">
          <Titulo params={params} />
        </Suspense>
      </h1>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
