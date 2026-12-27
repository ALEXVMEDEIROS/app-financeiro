import type { Metadata } from "next";
import Link from "next/link";
import { CONTATO, linkEmail } from "@/lib/contato";
import { CopiarEmail } from "./copiar-email";

export const metadata: Metadata = { title: "Ajuda e contato · Sobra Vida", robots: { index: false } };

const ATALHOS = [
  { href: "/boas-vindas", titulo: "Primeiros passos", texto: "Rever o guia de começo: primeira conta, plano de contas e primeiro lançamento." },
  { href: "/configuracoes/meus-dados", titulo: "Meus dados", texto: "Baixar seus dados ou pedir a exclusão da conta." },
  { href: "/termos", titulo: "Termos de uso", texto: "As regras de uso do Sobra Vida." },
  { href: "/privacidade", titulo: "Privacidade", texto: "Como cuidamos dos seus dados." },
];

export default function PaginaAjuda() {
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Ajuda e contato</h1>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-labelledby="fale-conosco">
        <h2 id="fale-conosco" className="font-display text-lg font-bold">
          Fale conosco
        </h2>
        <p className="text-muted">Achou um problema, ficou com uma dúvida ou tem uma sugestão? Escreva para:</p>
        <p className="select-all break-all text-lg font-semibold">{CONTATO}</p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={linkEmail("Ajuda com o Sobra Vida")}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Escrever e-mail
          </a>
          <CopiarEmail email={CONTATO} />
        </div>
        <p className="text-sm text-muted">
          Se for um problema, conte em qual tela aconteceu, o que você tentou fazer e se estava no celular ou no computador.
          Nunca envie a sua senha.
        </p>
        <p className="text-sm text-muted">
          A resposta vai para o seu e-mail. Se ela não aparecer, <strong className="text-fg">olhe também a caixa de spam</strong> e
          marque a mensagem como “Não é spam”.
        </p>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="atalhos">
        <h2 id="atalhos" className="font-display text-lg font-bold">
          Talvez ajude
        </h2>
        <ul className="flex flex-col gap-3">
          {ATALHOS.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="font-semibold">{a.titulo}</span>
                <span className="text-sm text-muted">{a.texto}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
