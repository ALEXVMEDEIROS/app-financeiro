import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { sair } from "@/app/(app)/acoes";
import { destinoSeguro } from "@/components/campo";
import { autorizouOfertas } from "@/lib/ofertas";
import { createClient } from "@/lib/supabase/server";
import { TERMOS_VERSAO } from "@/lib/termos";
import { FormAceite } from "./form-aceite";
import { Marca } from "@/components/marca";

export const metadata: Metadata = { title: "Termos de uso · Sobra Vida", robots: { index: false } };

// Pedido de aceite para quem ainda não aceitou a versão atual dos termos: quem
// entrou com Google pela primeira vez, contas criadas antes dos termos e, quando
// a versão mudar, todo mundo. O layout da área logada manda para cá.

async function Conteudo({ searchParams }: { searchParams: Promise<{ proxima?: string }> }) {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims?.sub;
  if (!id) redirect("/entrar");
  const { data: perfil } = await supabase
    .from("perfis")
    .select("termos_versao, exclusao_pedida_em, ofertas_aceitas_em, ofertas_retiradas_em")
    .eq("id", id)
    .single();
  if (perfil?.exclusao_pedida_em) redirect("/conta-em-exclusao");
  const proxima = destinoSeguro((await searchParams).proxima);
  if (perfil?.termos_versao === TERMOS_VERSAO) redirect(proxima);

  return (
    <>
      <p className="text-muted">
        {perfil?.termos_versao
          ? "Os Termos de uso e a Política de privacidade foram atualizados. Leia a nova versão e confirme para continuar."
          : "Antes de começar, leia os Termos de uso e a Política de privacidade do Sobra Vida e confirme que aceita."}
      </p>
      <ul className="flex flex-col gap-2">
        <li>
          <Link href="/termos" target="_blank" className="font-semibold text-accent underline underline-offset-4">
            Termos de uso
          </Link>
        </li>
        <li>
          <Link href="/privacidade" target="_blank" className="font-semibold text-accent underline underline-offset-4">
            Política de privacidade
          </Link>
        </li>
      </ul>
      <FormAceite proxima={proxima} pedirOfertas={!autorizouOfertas(perfil)} />
      <form action={sair} className="text-center">
        <button type="submit" className="text-sm font-semibold text-muted underline-offset-4 hover:underline">
          Não aceito, sair
        </button>
      </form>
    </>
  );
}

export default function PaginaAceitarTermos({ searchParams }: { searchParams: Promise<{ proxima?: string }> }) {
  return (
    <main className="flex flex-1 items-center px-4 py-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <Link href="/" className="font-display text-lg font-extrabold tracking-tight">
          <Marca />
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Termos de uso e privacidade</h1>
        <Suspense fallback={<p className="text-muted">Carregando…</p>}>
          <Conteudo searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
