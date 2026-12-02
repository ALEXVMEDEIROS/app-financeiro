import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { FormConta } from "../form-conta";
import { instituicoesDoUsuario } from "../instituicoes";

export const metadata: Metadata = { title: "Nova conta · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ de?: string }>;

async function Formulario({ searchParams }: { searchParams: Parametros }) {
  await connection();
  const { de } = await searchParams;
  const instituicoes = await instituicoesDoUsuario();
  // Vindo das boas-vindas, volta para lá depois de salvar (próximo passo).
  return (
    <FormConta inicial={{}} hoje={hojeEmSaoPaulo()} instituicoes={instituicoes} volta={de === "boas-vindas" ? "boas-vindas" : undefined} />
  );
}

export default function PaginaNovaConta({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Nova conta</h1>
      <p className="text-muted">Informe o saldo de hoje. Os lançamentos vão atualizá-lo daqui para frente.</p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
