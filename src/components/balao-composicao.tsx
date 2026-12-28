"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { formatarMoeda } from "@/lib/dinheiro";
import type { ItemComposicao } from "@/lib/composicao-patrimonio";

/**
 * Valor de um grupo do patrimônio ou do saldo das contas (Bens materiais, Contas, Investimentos, Empresas, Dívidas) que abre um
 * balão com os itens que o compõem: ao passar o mouse, no computador; ao tocar, no
 * celular; com Enter ou espaço, no teclado. Fecha ao sair, com Esc ou tocando fora.
 */
export function BalaoComposicao({
  titulo,
  total,
  itens,
  negativo = false,
  className = "",
  maximo = 12,
}: {
  titulo: string;
  total: number;
  itens: ItemComposicao[];
  negativo?: boolean;
  className?: string;
  /** Quantos itens aparecem antes do "e mais N". */
  maximo?: number;
}) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const caixa = useRef<HTMLSpanElement>(null);
  // Perto da borda direita da tela, o balão abre para a esquerda (não sai da tela).
  const [aDireita, setADireita] = useState(false);
  useLayoutEffect(() => {
    if (aberto && caixa.current) setADireita(caixa.current.getBoundingClientRect().left + 392 > window.innerWidth);
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    function fecharFora(e: PointerEvent) {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    }
    function fecharEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("pointerdown", fecharFora);
    document.addEventListener("keydown", fecharEsc);
    return () => {
      document.removeEventListener("pointerdown", fecharFora);
      document.removeEventListener("keydown", fecharEsc);
    };
  }, [aberto]);

  const sinal = negativo && total > 0 ? "− " : "";
  const texto = `${sinal}${formatarMoeda(total)}`;
  if (itens.length === 0) return <strong className={className}>{texto}</strong>;

  const mostrados = itens.slice(0, maximo);
  const resto = itens.slice(maximo);
  const somaResto = resto.reduce((s, i) => s + Math.round(i.valor * 100), 0) / 100;

  return (
    <span
      ref={caixa}
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && setAberto(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setAberto(false)}
    >
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        aria-label={`${titulo}: ${texto}. Ver os itens`}
        onClick={() => setAberto(true)}
        className={`cursor-help whitespace-nowrap underline decoration-dotted decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent ${className}`}
      >
        {texto}
      </button>
      {aberto && (
        <span
          id={id}
          role="tooltip"
          className={`absolute ${aDireita ? "right-0" : "left-0"} top-full z-30 mt-1 flex w-96 max-w-[90vw] flex-col gap-1 rounded-lg border border-line bg-surface p-3 text-sm font-normal text-fg shadow-lg`}
        >
          <strong className="mb-1 block">{titulo}</strong>
          {mostrados.map((i, n) => (
            <span key={n} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate" title={i.nome}>
                {i.nome}
                {i.nota && <span className="text-xs text-muted"> · {i.nota}</span>}
              </span>
              <span className={`shrink-0 tabular-nums ${negativo || i.valor < 0 ? "text-neg" : ""}`}>
                {negativo ? "− " : ""}
                {formatarMoeda(i.valor)}
              </span>
            </span>
          ))}
          {resto.length > 0 && (
            <span className="flex items-baseline justify-between gap-3 text-muted">
              <span>
                e mais {resto.length} {resto.length === 1 ? "item" : "itens"}
              </span>
              <span className="shrink-0 tabular-nums">{formatarMoeda(somaResto)}</span>
            </span>
          )}
          <span className="mt-1 flex items-baseline justify-between gap-3 border-t border-line pt-1 font-semibold">
            <span>Total</span>
            <span className={`tabular-nums ${negativo ? "text-neg" : ""}`}>{texto}</span>
          </span>
        </span>
      )}
    </span>
  );
}
