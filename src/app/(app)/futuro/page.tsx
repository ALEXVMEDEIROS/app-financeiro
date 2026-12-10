import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CartaoPlanoFuturo } from "@/components/plano-futuro";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { progressoDoPlano } from "@/lib/futuro";
import { carregarDadosDoFuturo, carregarPlano, jaTemDoApp } from "@/lib/futuro-servidor";
import { createClient } from "@/lib/supabase/server";
import { Calculadora } from "./calculadora";

// "Pensando no futuro" (R18, etapa 1): quanto preciso juntar para viver de renda.
// O app já preenche o que a pessoa tem investido e quanto sobra por mês; o resto é dela.

export const metadata: Metadata = { title: "Pensando no futuro · Sobra Vida", robots: { index: false } };

async function Conteudo() {
  await connection();
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const [dados, plano] = await Promise.all([carregarDadosDoFuturo(supabase, hoje), carregarPlano(supabase)]);
  const temApp = jaTemDoApp(dados);
  // Com plano salvo, a calculadora abre com ele (idade e "já tem" de hoje).
  const progresso = plano ? progressoDoPlano(plano, temApp, hoje) : null;
  return (
    <>
      {plano && <CartaoPlanoFuturo plano={plano} temApp={temApp} hoje={hoje} />}
      <Calculadora
        dados={dados}
        plano={plano && progresso ? { ...plano, idadeAtual: progresso.idadeHoje, jaTem: progresso.temHoje } : null}
      />
    </>
  );
}

export default function PaginaFuturo() {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Pensando no futuro</h1>
        <p className="text-muted">
          Quanto você precisa juntar para viver de renda, e quanto guardar por mês para chegar lá. É uma conta para você
          planejar, com as premissas à vista: o resultado real pode ser bem diferente.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted">Carregando os seus investimentos e a sua sobra…</p>}>
        <Conteudo />
      </Suspense>
      <p className="text-xs text-muted">
        O Sobra Vida não recomenda produtos nem investimentos. Para escolher onde aplicar, procure um profissional
        habilitado. Veja também os seus{" "}
        <Link href="/patrimonio/investimentos" className="font-semibold text-accent underline-offset-4 hover:underline">
          investimentos
        </Link>
        .
      </p>
    </div>
  );
}
