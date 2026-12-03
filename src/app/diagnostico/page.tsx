import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Marca } from "@/components/marca";

export const metadata: Metadata = {
  title: "Diagnóstico · Sobra Vida",
  robots: { index: false, follow: false },
};

// Página técnica: confirma que o site alcança o banco de dados com as
// variáveis de ambiente configuradas e mostra qual projeto do Supabase está em uso
// (oficial ou homologação). Não mostra nenhuma chave.
async function StatusBanco() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let ok = false;
  let motivo = "";
  if (!url || !key) {
    motivo = `falta ${[!url && "NEXT_PUBLIC_SUPABASE_URL", !key && "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"].filter(Boolean).join(" e ")}`;
  } else {
    try {
      const r = await fetch(`${url.trim()}/auth/v1/settings`, {
        headers: { apikey: key.trim() },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      ok = r.ok;
      if (!ok) motivo = `o Supabase respondeu com erro ${r.status}`;
    } catch {
      motivo = "não foi possível alcançar o endereço do Supabase";
    }
  }
  return (
    <p className="flex items-center gap-2 text-muted">
      <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${ok ? "bg-pos" : "bg-neg"}`} aria-hidden="true" />
      {ok
        ? `Banco de dados conectado (projeto ${new URL(url!.trim()).hostname.split(".")[0]})`
        : `Banco de dados sem conexão: ${motivo}`}
    </p>
  );
}

export default function Diagnostico() {
  return (
    <main className="flex flex-1 items-center px-4 py-16">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        <p className="font-display text-xl font-extrabold tracking-tight"><Marca /></p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Diagnóstico</h1>
        <Suspense fallback={<p className="text-muted">Verificando o banco de dados…</p>}>
          <StatusBanco />
        </Suspense>
      </div>
    </main>
  );
}
