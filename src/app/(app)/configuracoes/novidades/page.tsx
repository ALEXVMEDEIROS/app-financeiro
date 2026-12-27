import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { dataBrasilia } from "@/lib/exclusao";
import { autorizouOfertas } from "@/lib/ofertas";
import { createClient } from "@/lib/supabase/server";
import { FormOfertas } from "./form-ofertas";

export const metadata: Metadata = { title: "Novidades e ofertas · Sobra Vida", robots: { index: false } };

async function Escolha() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims?.sub;
  if (!id) redirect("/entrar");
  const { data: perfil, error } = await supabase
    .from("perfis")
    .select("ofertas_aceitas_em, ofertas_retiradas_em")
    .eq("id", id)
    .single();
  // Sem a leitura não dá para dizer se está ligado: melhor avisar do que mostrar o contrário.
  if (error || !perfil) {
    return <p className="text-sm text-neg">Não foi possível ver a sua escolha agora. Atualize a página em alguns instantes.</p>;
  }
  const ligado = autorizouOfertas(perfil);
  return (
    <>
      <p role="status">
        {ligado ? (
          <>
            <strong>Ligado</strong>: você autorizou em {dataBrasilia(new Date(perfil.ofertas_aceitas_em!))}.
          </>
        ) : (
          <>
            <strong>Desligado</strong>: você não recebe novidades nem ofertas.
          </>
        )}
      </p>
      <FormOfertas ligado={ligado} />
    </>
  );
}

export default function PaginaNovidades() {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Link href="/configuracoes" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ‹ Configurações
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Novidades e ofertas</h1>
        <p className="text-muted">
          Você escolhe se quer receber por e-mail as novidades e as ofertas do Sobra Vida. O aplicativo funciona igual
          nos dois casos.
        </p>
      </div>
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Sua escolha">
        <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
          <Escolha />
        </Suspense>
      </section>
      <p className="text-sm text-muted">
        Os avisos da conta, como confirmação de e-mail e troca de senha, continuam chegando. Não usamos os seus
        lançamentos para escolher ofertas.
      </p>
    </div>
  );
}
