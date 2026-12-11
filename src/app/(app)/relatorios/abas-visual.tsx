"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Aba = { href: string; rotulo: string };

/** As abas mantêm a visão escolhida (Pessoal ou uma empresa, R24) ao trocar de relatório. */
export function AbasComEndereco({ abas, atual }: { abas: readonly Aba[]; atual: string }) {
  const empresa = useSearchParams().get("empresa");
  return <AbasVisual abas={abas} atual={atual} empresa={empresa} />;
}

export function AbasVisual({ abas, atual, empresa }: { abas: readonly Aba[]; atual: string; empresa: string | null }) {
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4" aria-label="Relatórios">
      {abas.map((r) => (
        <Link
          key={r.href}
          href={empresa ? `${r.href}?empresa=${encodeURIComponent(empresa)}` : r.href}
          aria-current={r.href === atual ? "page" : undefined}
          className={`flex min-h-10 shrink-0 items-center rounded-full px-3 text-sm font-semibold ${
            r.href === atual ? "bg-accent/10 text-accent" : "text-muted hover:text-fg"
          }`}
        >
          {r.rotulo}
        </Link>
      ))}
    </nav>
  );
}
