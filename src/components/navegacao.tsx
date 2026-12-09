"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

// Menu da área logada. No computador fica no cabeçalho; no celular vira uma
// barra fixa no rodapé, com o botão "+" (novo lançamento) no meio.

type Item = { href: string; rotulo: string; icone: React.ReactNode };

const traco = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const ITENS: Item[] = [
  {
    href: "/painel",
    rotulo: "Painel",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path {...traco} d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10" /></svg>,
  },
  {
    href: "/lancamentos",
    rotulo: "Lançamentos",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path {...traco} d="M4 6h16M4 12h16M4 18h10" /></svg>,
  },
  {
    href: "/contas",
    rotulo: "Contas",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><rect {...traco} x="3" y="6" width="18" height="13" rx="2" /><path {...traco} d="M3 10h18M15.5 15h2.5" /></svg>,
  },
  {
    href: "/patrimonio",
    rotulo: "Patrimônio",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path {...traco} d="M3 20h18M5 20V10M19 20V10M9.5 20v-6h5v6M2.5 10 12 4l9.5 6" /></svg>,
  },
  {
    // Crédito consciente: "Meus juros estão justos?" (R23) e "Cabe no meu bolso?" (R15).
    href: "/credito-consciente",
    rotulo: "Crédito",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><circle {...traco} cx="12" cy="12" r="9" /><path {...traco} d="M15 9l-6 6" /><circle {...traco} cx="9.5" cy="9.5" r="1" /><circle {...traco} cx="14.5" cy="14.5" r="1" /></svg>,
  },
  {
    // Pensando no futuro (R18): quanto preciso para viver de renda.
    href: "/futuro",
    rotulo: "Futuro",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path {...traco} d="M4 18l5-5 4 3 7-8M15 8h5v5" /></svg>,
  },
  {
    href: "/relatorios",
    rotulo: "Relatórios",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path {...traco} d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  },
  {
    href: "/configuracoes",
    rotulo: "Ajustes",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><circle {...traco} cx="12" cy="12" r="3" /><path {...traco} d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>,
  },
];

const item = (href: string) => ITENS.find((i) => i.href === href)!;

function ativo(caminho: string, href: string) {
  return caminho === href || caminho.startsWith(`${href}/`);
}

// O endereço atual (usePathname) só é conhecido na hora do acesso. Enquanto isso,
// o menu aparece sem item destacado (fallback do Suspense); o Next.js exige isso
// em páginas com parte variável no endereço, como /contas/[id].

/** Menu do cabeçalho (computador; telas a partir de 1024 px). */
export function MenuPrincipal() {
  return (
    <Suspense fallback={<MenuVisual caminho="" />}>
      <MenuComEndereco />
    </Suspense>
  );
}

function MenuComEndereco() {
  return <MenuVisual caminho={usePathname()} />;
}

function MenuVisual({ caminho }: { caminho: string }) {
  return (
    <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
      {/* Configurações vira só o ícone de engrenagem, para caber o Crédito no cabeçalho. */}
      {ITENS.map((i) => {
        const soIcone = i.href === "/configuracoes";
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={ativo(caminho, i.href) ? "page" : undefined}
            aria-label={soIcone ? "Configurações" : undefined}
            title={soIcone ? "Configurações" : undefined}
            className={`rounded-lg py-2 text-sm font-semibold px-2 ${
              ativo(caminho, i.href) ? "bg-accent/10 text-accent" : "text-muted hover:text-fg"
            }`}
          >
            {soIcone ? <span className="block [&>svg]:h-5 [&>svg]:w-5">{i.icone}</span> : i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

/** Atalho de Crédito consciente no cabeçalho do celular (a barra de baixo não tem espaço). */
export function CreditoCelular() {
  return (
    <Suspense fallback={<CreditoCelularVisual caminho="" />}>
      <CreditoCelularComEndereco />
    </Suspense>
  );
}

function CreditoCelularComEndereco() {
  return <CreditoCelularVisual caminho={usePathname()} />;
}

function CreditoCelularVisual({ caminho }: { caminho: string }) {
  const credito = item("/credito-consciente");
  const aqui = ativo(caminho, credito.href);
  return (
    <Link
      href={credito.href}
      aria-label="Crédito consciente"
      aria-current={aqui ? "page" : undefined}
      className={`flex h-10 w-10 items-center justify-center rounded-lg border lg:hidden ${aqui ? "border-accent text-accent" : "border-line text-muted hover:text-fg"}`}
    >
      {credito.icone}
    </Link>
  );
}

/** Atalho de Configurações no cabeçalho do celular (a barra de baixo não tem espaço). */
export function AjustesCelular() {
  const ajustes = item("/configuracoes");
  return (
    <Link
      href={ajustes.href}
      aria-label="Configurações"
      className="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-muted hover:text-fg lg:hidden"
    >
      {ajustes.icone}
    </Link>
  );
}

/** Botão "Novo lançamento" do cabeçalho (computador e tablet). */
export function BotaoNovoCabecalho() {
  return (
    <Link
      href="/lancamentos/novo"
      aria-label="Novo lançamento"
      title="Novo lançamento"
      className="hidden min-h-10 items-center whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-semibold text-bg lg:inline-flex"
    >
      {/* Curto para caber o item Futuro no cabeçalho (o cabeçalho tem no máximo 1024 px). */}
      + Lançar
    </Link>
  );
}

/** Barra fixa no rodapé do celular, com o "+" no meio. */
export function BarraInferior() {
  return (
    <Suspense fallback={<BarraVisual caminho="" />}>
      <BarraComEndereco />
    </Suspense>
  );
}

function BarraComEndereco() {
  return <BarraVisual caminho={usePathname()} />;
}

function BarraVisual({ caminho }: { caminho: string }) {
  // No celular: Painel, Lançamentos, +, Contas, Relatórios. Configurações fica no cabeçalho;
  // Patrimônio, num atalho da tela de Contas (a barra não tem espaço).
  const [a, b, c, d] = ["/painel", "/lancamentos", "/contas", "/relatorios"].map(item);
  const link = (i: Item) => (
    <Link
      key={i.href}
      href={i.href}
      aria-current={ativo(caminho, i.href) ? "page" : undefined}
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
        ativo(caminho, i.href) ? "text-accent" : "text-muted"
      }`}
    >
      {i.icone}
      {i.rotulo}
    </Link>
  );
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 flex items-center border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {link(a)}
      {link(b)}
      <div className="flex flex-1 justify-center">
        <Link
          href="/lancamentos/novo"
          aria-label="Novo lançamento"
          className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-3xl leading-none text-bg shadow-lg"
        >
          +
        </Link>
      </div>
      {link(c)}
      {link(d)}
    </nav>
  );
}
