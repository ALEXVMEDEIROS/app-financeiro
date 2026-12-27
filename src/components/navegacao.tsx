"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

// Menu da área logada. No computador fica na lateral (recolhe e expande); no celular
// vira uma barra fixa no rodapé, com o botão "+" (novo lançamento) no meio, e o botão "Menu".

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
  {
    // Fale conosco (contato@sobravida.com.br).
    href: "/ajuda",
    rotulo: "Ajuda e contato",
    icone: <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><circle {...traco} cx="12" cy="12" r="9" /><path {...traco} d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.8v.1" /></svg>,
  },
];

const item = (href: string) => ITENS.find((i) => i.href === href)!;

function ativo(caminho: string, href: string) {
  return caminho === href || caminho.startsWith(`${href}/`);
}

// O endereço atual (usePathname) só é conhecido na hora do acesso. Enquanto isso,
// o menu aparece sem item destacado (fallback do Suspense); o Next.js exige isso
// em páginas com parte variável no endereço, como /contas/[id].

/** Chave da escolha "recolhido/expandido" do menu lateral, guardada no navegador. */
export const CHAVE_MENU = "sobravida-menu";

/**
 * Antes de a página aparecer, aplica a escolha guardada (sem "piscar"). Sem escolha,
 * vale o padrão do CSS: recolhido de 1024 a 1279 px, expandido a partir de 1280 px.
 */
export const SCRIPT_MENU = `try{var m=localStorage.getItem("${CHAVE_MENU}");if(m==="aberto"||m==="fechado")document.documentElement.dataset.menu=m}catch(e){}`;

// marca: endereço que acende o item, quando é diferente do link (Bens materiais leva a uma
// seção de /patrimonio, mas acende nas telas de cada bem, /patrimonio/bens/...).
type ItemLateral = { href: string; rotulo: string; icone: React.ReactNode; marca?: string };
// href: o título do grupo também é um link (Patrimônio leva ao painel do patrimônio).
type GrupoLateral = { titulo: string; href?: string; icone?: React.ReactNode; itens: ItemLateral[] };
const marcaDe = (i: ItemLateral) => i.marca ?? i.href;

// Gráfico de pizza: o patrimônio inteiro (título do grupo e menu do celular).
const PIZZA = <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true"><circle {...traco} cx="12" cy="12" r="8.5" /><path {...traco} d="M12 3.5V12h8.5" /></svg>;

const GRUPOS_LATERAL = (): GrupoLateral[] => [
  { titulo: "Dia a dia", itens: ["/painel", "/lancamentos", "/contas", "/relatorios"].map((h) => item(h)) },
  {
    titulo: "Patrimônio",
    href: "/patrimonio",
    icone: PIZZA,
    itens: [
      { ...item("/patrimonio"), href: "/patrimonio#bens-materiais", rotulo: "Bens materiais", marca: "/patrimonio/bens" },
      { href: "/patrimonio/investimentos", rotulo: "Investimentos", icone: MOEDAS },
      { ...item("/empresas"), rotulo: "Minhas empresas" },
    ],
  },
  {
    titulo: "Planejamento",
    itens: [
      { ...item("/credito-consciente"), rotulo: "Crédito consciente" },
      { ...item("/futuro"), rotulo: "Pensando no futuro" },
    ],
  },
];

// Textos e larguras: recolhido (só ícones) ou expandido. A escolha guardada
// (html[data-menu]) vence o padrão por tamanho de tela.
const SO_ABERTO = "hidden xl:inline [html[data-menu=aberto]_&]:inline [html[data-menu=fechado]_&]:hidden";
const LARGURA = "w-[4.5rem] xl:w-60 [html[data-menu=aberto]_&]:w-60 [html[data-menu=fechado]_&]:w-[4.5rem]";

/** Menu lateral do computador (a partir de 1024 px), com todas as áreas do app. */
export function MenuLateral() {
  return (
    <Suspense fallback={<MenuLateralVisual caminho="" />}>
      <MenuLateralComEndereco />
    </Suspense>
  );
}

function MenuLateralComEndereco() {
  return <MenuLateralVisual caminho={usePathname()} />;
}

function MenuLateralVisual({ caminho }: { caminho: string }) {
  const grupos = GRUPOS_LATERAL();
  const config = item("/configuracoes");
  const ajuda = item("/ajuda");
  const todos = [...grupos.flatMap((g) => g.itens), config, ajuda];
  // O mais específico fica destacado (Investimentos, e não Patrimônio, em /patrimonio/investimentos).
  const atual = todos.map(marcaDe).filter((m) => ativo(caminho, m)).sort((x, y) => y.length - x.length)[0];
  const link = (i: ItemLateral) => (
    <Link
      key={i.href}
      href={i.href}
      aria-current={atual === marcaDe(i) ? "page" : undefined}
      aria-label={i.rotulo}
      title={i.rotulo}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${
        atual === marcaDe(i) ? "bg-accent/10 text-accent" : "text-muted hover:bg-bg hover:text-fg"
      }`}
    >
      <span className="shrink-0 [&>svg]:h-5 [&>svg]:w-5">{i.icone}</span>
      <span className={`truncate ${SO_ABERTO}`}>{i.rotulo}</span>
    </Link>
  );
  return (
    <aside
      className={`sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-150 lg:flex ${LARGURA}`}
    >
      <nav aria-label="Principal" className="flex flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden p-3">
        {grupos.map((g) => (
          <div key={g.titulo} className="flex flex-col gap-1">
            {g.href ? (
              <>
                {/* Título que é link (Patrimônio): aberto, o nome do grupo; recolhido, um ícone. */}
                <Link
                  href={g.href}
                  aria-current={caminho === g.href ? "page" : undefined}
                  title={`${g.titulo}: visão geral`}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wider underline-offset-4 hover:underline ${SO_ABERTO} ${
                    caminho === g.href ? "text-accent" : "text-muted hover:text-fg"
                  }`}
                >
                  {g.titulo}
                </Link>
                <hr className="mx-2 mb-1 border-line [html[data-menu=aberto]_&]:hidden xl:hidden [html[data-menu=fechado]_&]:block" />
                <span className="xl:hidden [html[data-menu=aberto]_&]:hidden [html[data-menu=fechado]_&]:block">
                  {link({ href: g.href, rotulo: g.titulo, icone: g.icone })}
                </span>
              </>
            ) : (
              <>
                <p className={`px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted ${SO_ABERTO}`}>{g.titulo}</p>
                <hr className="mx-2 mb-1 border-line [html[data-menu=aberto]_&]:hidden xl:hidden [html[data-menu=fechado]_&]:block" />
              </>
            )}
            {g.itens.map(link)}
          </div>
        ))}
      </nav>
      <div className="flex flex-col gap-1 border-t border-line p-3">
        {link({ ...config, rotulo: "Configurações" })}
        {link(ajuda)}
        <BotaoRecolher />
      </div>
    </aside>
  );
}

/** Recolhe ou expande o menu lateral e guarda a escolha neste navegador. */
function BotaoRecolher() {
  const [aberto, setAberto] = useState<boolean | null>(null);
  useEffect(() => {
    // O estado de verdade é o que está na tela (escolha guardada ou padrão da largura).
    const ler = () => {
      const m = document.documentElement.dataset.menu;
      setAberto(m ? m === "aberto" : window.matchMedia("(min-width: 1280px)").matches);
    };
    ler();
    const mq = window.matchMedia("(min-width: 1280px)");
    mq.addEventListener("change", ler);
    return () => mq.removeEventListener("change", ler);
  }, []);
  const trocar = () => {
    const novo = aberto ? "fechado" : "aberto";
    document.documentElement.dataset.menu = novo;
    try {
      localStorage.setItem(CHAVE_MENU, novo);
    } catch {}
    setAberto(!aberto);
  };
  const rotulo = aberto === false ? "Expandir menu" : "Recolher menu";
  return (
    <button
      type="button"
      onClick={trocar}
      aria-expanded={aberto ?? undefined}
      aria-label={rotulo}
      title={rotulo}
      className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-bg hover:text-fg"
    >
      <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 transition-transform ${aberto === false ? "rotate-180" : ""}`} aria-hidden="true">
        <path {...traco} d="M15 6l-6 6 6 6M20 4v16" />
      </svg>
      <span className={SO_ABERTO}>Recolher</span>
    </button>
  );
}

/**
 * Menu do celular: um botão "Menu" no cabeçalho abre a lista do que não cabe na barra
 * de baixo (Patrimônio, Investimentos, Empresas, Crédito, Futuro, Configurações, Ajuda). Fecha ao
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

const DO_MENU_CELULAR: { href: string; rotulo: string; descricao: string; icone: string; marca?: string }[] = [
  { href: "/patrimonio", rotulo: "Patrimônio", descricao: "Visão geral: o total e a evolução", icone: "pizza" },
  { href: "/patrimonio#bens-materiais", rotulo: "Bens materiais", descricao: "Imóveis, veículos, joias e outros bens", icone: "/patrimonio", marca: "/patrimonio/bens" },
  { href: "/patrimonio/investimentos", rotulo: "Investimentos", descricao: "Ações, FII, ETF e renda fixa", icone: "" },
  { href: "/empresas", rotulo: "Minhas empresas", descricao: "Separar o que é seu do que é da empresa", icone: "/empresas" },
  { href: "/credito-consciente", rotulo: "Crédito consciente", descricao: "Meus juros estão justos? Cabe no meu bolso?", icone: "/credito-consciente" },
  { href: "/futuro", rotulo: "Pensando no futuro", descricao: "Quanto preciso para viver de renda", icone: "/futuro" },
  { href: "/relatorios", rotulo: "Relatórios", descricao: "Resultado do mês e do ano", icone: "/relatorios" },
  { href: "/configuracoes", rotulo: "Configurações", descricao: "Categorias, pessoas, conta e privacidade", icone: "/configuracoes" },
  { href: "/ajuda", rotulo: "Ajuda e contato", descricao: "Dúvidas, problemas e sugestões", icone: "/ajuda" },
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
  const marca = (i: (typeof DO_MENU_CELULAR)[number]) => i.marca ?? i.href;
  const atual = DO_MENU_CELULAR.map(marca).filter((m) => ativo(caminho, m)).sort((x, y) => y.length - x.length)[0];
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
          className="fixed inset-x-0 top-16 z-30 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-surface px-4 pb-4 pt-2 shadow-lg"
        >
          <ul className="flex flex-col">
            {DO_MENU_CELULAR.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={() => setAberto(false)}
                  aria-current={atual === marca(i) ? "page" : undefined}
                  className={`flex min-h-14 items-center gap-3 rounded-lg px-3 ${atual === marca(i) ? "bg-accent/10 text-accent" : "text-fg"}`}
                >
                  <span className="text-muted">{i.icone === "pizza" ? PIZZA : i.icone ? item(i.icone).icone : MOEDAS}</span>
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
