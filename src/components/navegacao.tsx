"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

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
    // Minhas empresas (R24): separar o pessoal do que é da empresa.
    href: "/empresas",
    rotulo: "Empresas",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><path {...traco} d="M4 20V6.5L11 4v16M11 9h9v11M2 20h20M7 9h1M7 13h1M7 17h1M14.5 13h2M14.5 17h2" /></svg>,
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

/**
 * Menu do celular: um botão "Menu" no cabeçalho abre a lista do que não cabe na barra
 * de baixo (Patrimônio, Investimentos, Empresas, Crédito, Futuro, Configurações). Fecha ao
 * escolher um item, ao tocar fora ou com Esc.
 */
export function MenuCelular() {
  return (
    <Suspense fallback={<MenuCelularVisual caminho="" />}>
      <MenuCelularComEndereco />
    </Suspense>
  );
}

function MenuCelularComEndereco() {
  return <MenuCelularVisual caminho={usePathname()} />;
}

// Moedas empilhadas: só o item Investimentos usa (o Futuro tem a seta para cima).
const MOEDAS = <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><ellipse {...traco} cx="12" cy="6.5" rx="7" ry="2.5" /><path {...traco} d="M5 6.5v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-5M5 11.5v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-5" /></svg>;

const DO_MENU_CELULAR: { href: string; rotulo: string; descricao: string; icone: string }[] = [
  { href: "/patrimonio", rotulo: "Patrimônio", descricao: "Bens, contas, investimentos e dívidas", icone: "/patrimonio" },
  { href: "/patrimonio/investimentos", rotulo: "Investimentos", descricao: "Ações, FII, ETF e renda fixa", icone: "" },
  { href: "/empresas", rotulo: "Minhas empresas", descricao: "Separar o que é seu do que é da empresa", icone: "/empresas" },
  { href: "/credito-consciente", rotulo: "Crédito consciente", descricao: "Meus juros estão justos? Cabe no meu bolso?", icone: "/credito-consciente" },
  { href: "/futuro", rotulo: "Pensando no futuro", descricao: "Quanto preciso para viver de renda", icone: "/futuro" },
  { href: "/relatorios", rotulo: "Relatórios", descricao: "Resultado do mês e do ano", icone: "/relatorios" },
  { href: "/configuracoes", rotulo: "Configurações", descricao: "Categorias, pessoas, conta e privacidade", icone: "/configuracoes" },
];

function MenuCelularVisual({ caminho }: { caminho: string }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);
  // O item mais específico fica destacado (Investimentos, e não Patrimônio, em /patrimonio/investimentos).
  const atual = DO_MENU_CELULAR.filter((i) => ativo(caminho, i.href)).sort((x, y) => y.href.length - x.href.length)[0]?.href;
  return (
    <div ref={caixa} className="lg:hidden">
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        aria-controls="menu-celular"
        className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold ${atual || aberto ? "border-accent text-accent" : "border-line text-muted hover:text-fg"}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path {...traco} d="M4 7h16M4 12h16M4 17h16" /></svg>
        Menu
      </button>
      {aberto && (
        <nav
          id="menu-celular"
          aria-label="Mais opções"
          className="fixed inset-x-0 top-16 z-30 border-b border-line bg-surface px-4 pb-4 pt-2 shadow-lg"
        >
          <ul className="flex flex-col">
            {DO_MENU_CELULAR.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={() => setAberto(false)}
                  aria-current={atual === i.href ? "page" : undefined}
                  className={`flex min-h-14 items-center gap-3 rounded-lg px-3 ${atual === i.href ? "bg-accent/10 text-accent" : "text-fg"}`}
                >
                  <span className="text-muted">{i.icone ? item(i.icone).icone : MOEDAS}</span>
                  <span className="flex flex-col">
                    <span className="font-semibold">{i.rotulo}</span>
                    <span className="text-xs text-muted">{i.descricao}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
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
  // o resto (Patrimônio, Investimentos, Crédito, Futuro) fica no botão "Menu" do cabeçalho.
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
