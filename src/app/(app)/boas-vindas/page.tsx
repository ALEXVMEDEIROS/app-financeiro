import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { concluirBoasVindas } from "./acoes";

export const metadata: Metadata = {
  title: "Boas-vindas · Sobra Vida",
  robots: { index: false, follow: false },
};

type Passo = {
  titulo: string;
  texto: string;
  href: string;
  acao: string;
  feito: boolean | null; // null = não dá para saber (passo opcional)
};

function CartaoPasso({ passo, numero }: { passo: Passo; numero: number }) {
  return (
    <li className="flex gap-4 rounded-xl border border-line bg-surface p-4">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold ${
          passo.feito ? "bg-pos text-bg" : "bg-accent/10 text-accent"
        }`}
        aria-hidden="true"
      >
        {passo.feito ? "✓" : numero}
      </span>
      <div className="flex flex-1 flex-col gap-2">
        <h2 className="font-display text-lg font-bold">
          {passo.titulo}
          {passo.feito && <span className="ml-2 text-sm font-semibold text-pos">Feito</span>}
        </h2>
        <p className="text-muted">{passo.texto}</p>
        <Link
          href={passo.href}
          className={`inline-flex min-h-11 w-fit items-center justify-center rounded-lg px-4 font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            passo.feito
              ? "border border-line bg-surface text-fg hover:border-muted"
              : "bg-accent text-bg hover:opacity-90"
          }`}
        >
          {passo.acao}
        </Link>
      </div>
    </li>
  );
}

async function Conteudo() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect("/entrar?proxima=/boas-vindas");

  const [{ data: perfil }, { count: contas }, { count: lancamentos }] = await Promise.all([
    supabase.from("perfis").select("nome").eq("id", usuarioId).single(),
    supabase.from("contas_financeiras").select("id", { count: "exact", head: true }).eq("ativa", true),
    supabase.from("lancamentos").select("id", { count: "exact", head: true }),
  ]);
  const primeiroNome = (perfil?.nome ?? "").split(" ")[0];
  const temConta = (contas ?? 0) > 0;
  const temLancamento = (lancamentos ?? 0) > 0;
  const pronto = temConta && temLancamento;

  const passos: Passo[] = [
    {
      titulo: "Cadastre sua primeira conta",
      texto:
        "Comece pela conta que você mais usa (o banco do dia a dia) com o saldo de hoje. Depois cadastre as outras: poupança, investimentos, dinheiro na carteira.",
      href: "/contas/nova?de=boas-vindas",
      acao: temConta ? "Cadastrar outra conta" : "Cadastrar conta",
      feito: temConta,
    },
    {
      titulo: "Conheça o plano de contas",
      texto:
        "São as categorias das suas receitas e despesas (Moradia, Alimentação, Saúde…). Já vem pronto; mude nomes, crie ou desative o que quiser. Pode fazer isso depois.",
      href: "/configuracoes/plano-de-contas",
      acao: "Ver o plano de contas",
      feito: null,
    },
    {
      titulo: "Faça o primeiro lançamento",
      texto:
        "Registre uma conta que você pagou ou um valor que recebeu. Contas que ainda vão vencer também entram: use a data do vencimento e deixe \"Já paguei\" desmarcado.",
      href: "/lancamentos/novo?de=boas-vindas",
      acao: temLancamento ? "Fazer outro lançamento" : "Fazer lançamento",
      feito: temLancamento,
    },
  ];

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          {primeiroNome ? `Boas-vindas, ${primeiroNome}!` : "Boas-vindas!"}
        </h1>
        <p className="text-lg text-muted">
          {pronto
            ? "Tudo pronto: o painel já tem números para mostrar."
            : "Três passos para o Sobra Vida mostrar quanto sobra no seu mês. Leva poucos minutos."}
        </p>
      </div>

      <ol className="flex flex-col gap-3">
        {passos.map((p, i) => (
          <CartaoPasso key={p.href} passo={p} numero={i + 1} />
        ))}
      </ol>

      <form action={concluirBoasVindas} className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className={`inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            pronto ? "bg-accent text-bg hover:opacity-90" : "border border-line bg-surface text-fg hover:border-muted"
          }`}
        >
          {pronto ? "Ir para o painel" : "Pular por enquanto"}
        </button>
        <span className="text-sm text-muted">Você pode rever estes passos em Configurações.</span>
      </form>
    </div>
  );
}

export default function PaginaBoasVindas() {
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}
