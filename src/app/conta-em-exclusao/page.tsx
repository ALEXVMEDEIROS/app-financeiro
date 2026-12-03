import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { sair } from "@/app/(app)/acoes";
import { dataBrasilia, dataDaExclusao, diasRestantes } from "@/lib/exclusao";
import { createClient } from "@/lib/supabase/server";
import { cancelarExclusao } from "./acoes";
import { Marca } from "@/components/marca";

export const metadata: Metadata = { title: "Conta em exclusão · Sobra Vida", robots: { index: false } };

// Tela única de quem pediu a exclusão da conta. O layout da área logada manda
// para cá enquanto houver pedido; daqui só dá para cancelar, baixar os dados ou sair.

async function Conteudo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims?.sub;
  if (!id) redirect("/entrar");
  const { data: perfil } = await supabase.from("perfis").select("exclusao_pedida_em").eq("id", id).single();
  if (!perfil?.exclusao_pedida_em) redirect("/painel");
  const { erro } = await searchParams;

  const dia = dataBrasilia(dataDaExclusao(perfil.exclusao_pedida_em));
  const faltam = diasRestantes(perfil.exclusao_pedida_em);
  const botao = "inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-semibold";

  return (
    <>
      <p className="text-lg">
        A sua conta será excluída em <strong>{dia}</strong>
        {faltam > 0 ? ` (${faltam === 1 ? "falta 1 dia" : `faltam ${faltam} dias`})` : ""}. Até lá, ela fica
        bloqueada.
      </p>
      <p className="text-muted">
        Na exclusão, a conta e todos os dados dela são apagados de vez, sem como recuperar. Se ainda não baixou
        seus dados, este é o momento.
      </p>
      {erro && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">
          Não foi possível cancelar agora. Tente de novo em alguns instantes.
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <form action={cancelarExclusao}>
          <button type="submit" className={`${botao} w-full bg-accent text-bg hover:opacity-90 sm:w-auto`}>
            Cancelar exclusão
          </button>
        </form>
        <a href="/configuracoes/meus-dados/exportar" download className={`${botao} border border-line bg-surface hover:border-muted`}>
          Baixar meus dados (.zip)
        </a>
        <form action={sair}>
          <button type="submit" className={`${botao} w-full border border-line bg-surface hover:border-muted sm:w-auto`}>
            Sair
          </button>
        </form>
      </div>
    </>
  );
}

export default function PaginaContaEmExclusao({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  return (
    <main className="flex flex-1 items-center px-4 py-12">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-5">
        <p className="font-display text-lg font-extrabold tracking-tight"><Marca /></p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Conta em exclusão</h1>
        <Suspense fallback={<p className="text-muted">Carregando…</p>}>
          <Conteudo searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
