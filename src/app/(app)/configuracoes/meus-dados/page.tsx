import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { PRAZO_EXCLUSAO_DIAS } from "@/lib/exclusao";
import { createClient } from "@/lib/supabase/server";
import { FormExcluir } from "./form-excluir";

export const metadata: Metadata = { title: "Meus dados · Sobra Vida", robots: { index: false } };

async function Exclusao() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return <FormExcluir email={String(data?.claims?.email ?? "")} />;
}

export default function PaginaMeusDados() {
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Link href="/configuracoes" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ‹ Configurações
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Meus dados</h1>
        <p className="text-muted">
          Os dados que você guarda no Sobra Vida são seus. Aqui você baixa uma cópia de tudo, quando quiser.
        </p>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Baixar meus dados">
        <h2 className="font-display text-lg font-bold">Baixar meus dados</h2>
        <p className="text-sm">Um arquivo .zip com:</p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>
            <strong>lancamentos.csv</strong>: todos os seus lançamentos, com os nomes das categorias, contas e
            pessoas. Abre no Excel e pode ser importado de novo no Sobra Vida.
          </li>
          <li>
            <strong>dados-completos</strong>: uma planilha para cada parte do seu cadastro (perfil, contas, plano de
            contas, centros de custo, formas de pagamento, pessoas, bens e dívidas com seus históricos, lançamentos e importações), com todos os
            campos guardados.
          </li>
          <li>
            <strong>LEIA-ME.txt</strong>: o que tem em cada arquivo.
          </li>
        </ul>
        <a
          href="/configuracoes/meus-dados/exportar"
          download
          className="inline-flex min-h-11 w-fit items-center justify-center rounded-lg bg-accent px-5 font-semibold text-bg hover:opacity-90"
        >
          Baixar meus dados (.zip)
        </a>
        <p className="text-sm text-muted">
          O arquivo tem todos os seus dados financeiros. Guarde-o em lugar seguro e não envie para quem você não
          confia.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-surface p-4" aria-label="Excluir minha conta">
        <h2 className="font-display text-lg font-bold text-neg">Excluir minha conta</h2>
        <p className="text-sm">
          Apaga a sua conta e todos os dados dela: lançamentos, contas, plano de contas, pessoas e importações.
        </p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>
            Antes, <strong>baixe os seus dados</strong> no botão acima. Depois da exclusão não há como recuperá-los.
          </li>
          <li>
            A conta fica bloqueada na hora e é apagada de vez em {PRAZO_EXCLUSAO_DIAS} dias. Até lá, você pode
            entrar e cancelar a exclusão.
          </li>
          <li>Você recebe um e-mail confirmando o pedido.</li>
        </ul>
        <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
          <Exclusao />
        </Suspense>
      </section>
    </div>
  );
}
