"use client";

import { useState } from "react";
import { formatarMoeda } from "@/lib/dinheiro";
import { textoDoPercentual, type Fatia } from "@/lib/distribuicao";

const R = 100;
/** Ponto a uma distância do centro; 0 = topo, sentido do relógio. */
const ponto = (parte: number, raio: number) => {
  const a = parte * 2 * Math.PI;
  return [Number((Math.sin(a) * raio).toFixed(3)), Number((-Math.cos(a) * raio).toFixed(3))] as const;
};
const fatiaDe = (ini: number, fim: number) => {
  const [x1, y1] = ponto(ini, R);
  const [x2, y2] = ponto(fim, R);
  return `M0 0L${x1} ${y1}A${R} ${R} 0 ${fim - ini > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`;
};

/**
 * Gráfico de pizza com legenda (pedido do dono em 28/12/2026). A cor é sempre a mesma para cada
 * tipo (--pizza-<chave>, no globals.css). Passar o mouse ou tocar numa fatia destaca a linha dela.
 */
export function Pizza({ fatias, total, comValores = false }: { fatias: Fatia[]; total: number; comValores?: boolean }) {
  const [ativa, setAtiva] = useState<string | null>(null);
  const somas = fatias.map((_, n) => fatias.slice(0, n).reduce((s, f) => s + f.valor, 0) / total);
  const apagada = (chave: string) => (ativa && ativa !== chave ? "opacity-30" : "");
  const eventos = (chave: string) => ({
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setAtiva(chave),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === "mouse" && setAtiva(null),
    // No celular: um toque destaca, outro toque na mesma tira o destaque.
    onClick: () => setAtiva((atual) => (atual === chave ? null : chave)),
  });
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8">
      <svg
        viewBox="-148 -122 296 244"
        className={`w-full shrink-0 ${comValores ? "max-w-72" : "max-w-60"}`}
        role="img"
        aria-label={`Gráfico de pizza: ${fatias.map((f) => `${f.nome} ${textoDoPercentual(f.percentual)}`).join(", ")}`}
      >
        {fatias.map((f, n) => {
          const parte = f.valor / total;
          const estilo = { fill: `var(--pizza-${f.chave})`, stroke: "var(--surface)", strokeWidth: 2 };
          const classe = `cursor-pointer transition-opacity ${apagada(f.chave)}`;
          return fatias.length === 1 ? (
            <circle key={f.chave} r={R} style={estilo} className={classe} {...eventos(f.chave)} />
          ) : (
            <path key={f.chave} d={fatiaDe(somas[n], somas[n] + parte)} strokeLinejoin="round" style={estilo} className={classe} {...eventos(f.chave)} />
          );
        })}
        {/* Percentual ao lado das fatias maiores; as pequenas ficam só na legenda. */}
        {fatias.map((f, n) => {
          if (f.percentual < 5 || fatias.length === 1) return null;
          const [x, y] = ponto(somas[n] + f.valor / total / 2, R + 8);
          return (
            <text
              key={f.chave}
              x={x}
              y={y}
              textAnchor={Math.abs(x) < 20 ? "middle" : x > 0 ? "start" : "end"}
              dominantBaseline={y > 60 ? "hanging" : y < -60 ? "auto" : "middle"}
              className={`pointer-events-none text-[12px] font-semibold tabular-nums transition-opacity ${apagada(f.chave)}`}
              style={{ fill: "var(--fg)" }}
            >
              {textoDoPercentual(f.percentual)}
            </text>
          );
        })}
      </svg>
      <ul className="flex w-full min-w-0 flex-1 flex-col text-sm">
        {fatias.map((f) => (
          <li
            key={f.chave}
            className={`flex cursor-default items-center gap-3 rounded-md px-2 py-1 transition-opacity ${ativa === f.chave ? "bg-bg" : ""} ${apagada(f.chave)}`}
            {...eventos(f.chave)}
          >
            <span className="size-3 shrink-0 rounded-sm" style={{ background: `var(--pizza-${f.chave})` }} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              {f.nome}
              {comValores && <span className="block text-xs tabular-nums text-muted">{formatarMoeda(f.valor)}</span>}
            </span>
            <strong className="shrink-0 tabular-nums">{textoDoPercentual(f.percentual)}</strong>
          </li>
        ))}
        {comValores && (
          <li className="mt-2 flex flex-wrap justify-between gap-x-3 border-t border-line px-2 pt-2 font-semibold">
            <span>Tudo o que você tem</span>
            <span className="tabular-nums">{formatarMoeda(total)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
