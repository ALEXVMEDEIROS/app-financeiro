import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Sobra Vida · Finanças em ordem. Sobra mais vida.",
  description:
    "Controle financeiro pessoal com a lógica de uma empresa: quanto sobrou no mês, o que vence, o saldo de cada conta e o resultado do ano. Para profissionais liberais e autônomos. Gratuito durante o beta.",
};

// Página de apresentação (pública): é a porta de entrada de quem ainda não tem conta.
// Quem já está logado e clica em "Entrar" é levado para dentro do app pelo proxy.

const botaoBase =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const botaoPrimario = `${botaoBase} bg-accent text-bg hover:opacity-90`;
const botaoSecundario = `${botaoBase} border border-line bg-surface text-fg hover:border-muted`;

const PARA_QUEM = [
  {
    titulo: "Profissionais liberais e autônomos",
    texto: "Médicos, advogados, dentistas, consultores, representantes: quem recebe por serviço e não tem salário fixo.",
  },
  {
    titulo: "Quem tem renda que varia",
    texto: "Mês bom, mês fraco. O Sobra Vida mostra o que já entrou, o que ainda vai entrar e o que vai vencer.",
  },
  {
    titulo: "Quem já cansou da planilha",
    texto: "Os mesmos números de uma boa planilha, sem fórmula quebrada e no celular, na hora de pagar a conta.",
  },
];

const O_QUE_FAZ = [
  {
    titulo: "Quanto sobrou no mês",
    texto: "O painel mostra o que entrou, o que saiu e quanto sobrou, com os últimos seis meses lado a lado.",
  },
  {
    titulo: "O que vence e o que vai entrar",
    texto: "Contas a pagar e a receber do mês, e um aviso para o que venceu e ainda não foi pago.",
  },
  {
    titulo: "O saldo de cada conta",
    texto: "Banco, poupança, investimentos e dinheiro na carteira, cada um com seu saldo e seu extrato, mês a mês.",
  },
  {
    titulo: "O resultado do ano",
    texto: "Receitas e despesas por categoria, mês a mês, como o resultado de uma empresa. Um toque leva até o lançamento.",
  },
  {
    titulo: "Fluxo de caixa",
    texto: "Dia a dia, quanto entrou e saiu e como o saldo ficou. Ajuda a ver o aperto antes de ele chegar.",
  },
  {
    titulo: "Juros e multas por atraso",
    texto: "Quanto você pagou a mais por atrasar contas no ano, e quais atrasos custaram mais.",
  },
];

const PASSOS = [
  { titulo: "Crie sua conta", texto: "Só nome, e-mail e senha. Confirme o e-mail e pronto." },
  { titulo: "Cadastre suas contas", texto: "Banco, poupança, carteira: cada uma com o saldo de hoje." },
  { titulo: "Lance o dia a dia", texto: "Pagou ou recebeu? Registre em segundos, inclusive parcelado." },
];

// Diagnóstico técnico: confirma que o site alcança o banco de dados.
// Vai para /diagnostico na próxima sessão (F5, sessão 7).
async function StatusBanco() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let ok = false;
  if (url && key) {
    try {
      const r = await fetch(`${url.trim()}/auth/v1/settings`, {
        headers: { apikey: key.trim() },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      ok = r.ok;
    } catch {
      ok = false;
    }
  }
  return (
    <span className="flex items-center gap-2">
      <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${ok ? "bg-pos" : "bg-neg"}`} aria-hidden="true" />
      {ok ? "Sistema no ar" : "Sistema com instabilidade"}
    </span>
  );
}

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <span className="font-display text-lg font-extrabold tracking-tight">Sobra Vida</span>
          <nav className="flex items-center gap-2" aria-label="Acesso">
            <Link href="/entrar" className={`${botaoBase} px-3 text-accent hover:underline underline-offset-4`}>
              Entrar
            </Link>
            <Link href="/cadastrar" className={`${botaoPrimario} px-4`}>
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-14 pt-12 sm:pt-20">
          <p className="w-fit rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">
            Gratuito durante o beta
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
            Finanças em ordem. Sobra mais vida.
          </h1>
          <p className="max-w-2xl text-lg text-muted text-pretty">
            A gestão financeira de uma empresa, aplicada à sua vida: quanto sobrou no mês, o que ainda vai entrar
            e sair, o saldo de cada conta e o resultado do ano. Simples de usar no celular, no dia em que você paga
            ou recebe.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/cadastrar" className={botaoPrimario}>
              Criar minha conta grátis
            </Link>
            <Link href="/entrar" className={botaoSecundario}>
              Já tenho conta
            </Link>
          </div>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="para-quem">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <h2 id="para-quem" className="font-display text-2xl font-extrabold tracking-tight">
              Para quem é
            </h2>
            <ul className="grid gap-4 sm:grid-cols-3">
              {PARA_QUEM.map((item) => (
                <li key={item.titulo} className="flex flex-col gap-2">
                  <h3 className="font-display text-lg font-bold">{item.titulo}</h3>
                  <p className="text-muted">{item.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line" aria-labelledby="o-que-faz">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <h2 id="o-que-faz" className="font-display text-2xl font-extrabold tracking-tight">
              O que o Sobra Vida mostra
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {O_QUE_FAZ.map((item) => (
                <li key={item.titulo} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-5">
                  <h3 className="font-display text-lg font-bold">{item.titulo}</h3>
                  <p className="text-muted">{item.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="como-comeca">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <h2 id="como-comeca" className="font-display text-2xl font-extrabold tracking-tight">
              Como começar
            </h2>
            <ol className="grid gap-4 sm:grid-cols-3">
              {PASSOS.map((passo, i) => (
                <li key={passo.titulo} className="flex gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-bg"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-display text-lg font-bold">{passo.titulo}</h3>
                    <p className="text-muted">{passo.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-line" aria-labelledby="beta">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-14">
            <h2 id="beta" className="font-display text-2xl font-extrabold tracking-tight">
              Gratuito durante o beta
            </h2>
            <p className="max-w-2xl text-muted text-pretty">
              O Sobra Vida está em fase de testes. Durante o beta, todas as funções são gratuitas. Em troca, a sua
              opinião ajuda a decidir o que melhorar primeiro.
            </p>
            <p className="max-w-2xl text-muted text-pretty">
              Seus dados são só seus: cada pessoa vê apenas os próprios lançamentos, e o Sobra Vida não pede acesso
              ao seu banco nem às suas senhas bancárias.
            </p>
            <div className="pt-2">
              <Link href="/cadastrar" className={botaoPrimario}>
                Criar minha conta grátis
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Sobra Vida · Finanças em ordem. Sobra mais vida.</span>
          <Suspense fallback={<span>Verificando o sistema…</span>}>
            <StatusBanco />
          </Suspense>
        </div>
      </footer>
    </div>
  );
}
