import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BarraInferior, MenuCelular, BotaoNovoCabecalho, MenuLateral, SCRIPT_MENU } from "@/components/navegacao";
import { createClient } from "@/lib/supabase/server";
import { TERMOS_VERSAO } from "@/lib/termos";
import { sair } from "./acoes";
import { Marca } from "@/components/marca";

// Layout da área logada. A proteção principal é o proxy (src/proxy.ts), que
// exige login em toda página que não seja pública. Aqui montamos o visual e
// mandamos para /conta-em-exclusao quem pediu a exclusão da conta e para
// /aceitar-termos quem ainda não aceitou a versão atual dos termos. Essas duas
// checagens também estão no proxy (src/lib/bloqueio.ts), que decide antes de a
// página começar; aqui ficam como segunda barreira.

async function Usuario() {
  // Leitura por pedido (o login confere a validade do token com a hora atual).
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect("/entrar");

  const { data: perfil } = await supabase
    .from("perfis")
    .select("nome, exclusao_pedida_em, termos_versao")
    .eq("id", usuarioId)
    .single();
  // Conta com exclusão pedida fica bloqueada: só a tela de cancelar ou baixar os dados.
  if (perfil?.exclusao_pedida_em) redirect("/conta-em-exclusao");
  // Sem o aceite da versão atual (login com Google, conta antiga ou termos novos), pede o aceite.
  if (perfil && perfil.termos_versao !== TERMOS_VERSAO) redirect("/aceitar-termos");
  const nome = perfil?.nome?.trim() || "Minha conta";

  return (
    <div className="flex items-center gap-3">
      <span className="hidden max-w-40 truncate text-sm text-muted" title={nome}>
        {nome}
      </span>
      <form action={sair}>
        <button
          type="submit"
          className="min-h-10 rounded-lg border border-line px-3 text-sm font-semibold hover:border-muted"
        >
          Sair
        </button>
      </form>
    </div>
  );
}

export default function LayoutAreaLogada({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* Aplica a escolha guardada do menu lateral antes de a página aparecer. */}
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_MENU }} />
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        {/* Cabeçalho: a marca e os botões principais; as áreas do app ficam no menu lateral (computador). */}
        <div className="flex h-16 w-full items-center justify-between gap-3 px-4">
          <Link href="/painel" className="font-display text-lg font-extrabold tracking-tight">
            <Marca />
          </Link>
          <div className="flex items-center gap-3">
            <BotaoNovoCabecalho />
            <MenuCelular />
            <Suspense fallback={<div className="h-10 w-16" />}>
              <Usuario />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <MenuLateral />
        <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-4 pb-28 pt-6 lg:px-6 lg:pb-10">{children}</main>
      </div>
      <BarraInferior />
    </div>
  );
}
