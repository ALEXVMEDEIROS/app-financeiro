"use client";

import { useEffect, useRef, useState } from "react";
import { formatarMoeda } from "@/lib/dinheiro";
import { rotuloDoMes, type MesPatrimonio } from "@/lib/patrimonio";
import { escalaComZero } from "@/lib/relatorios";

// Evolução do patrimônio líquido mês a mês: uma linha com um ponto por mês. Tocar
// (ou passar o mouse, ou o foco do teclado) num mês mostra bens, contas e dívidas
// dele; a tabela logo abaixo tem os mesmos números. Mesmo desenho do gráfico do
// painel: 1 unidade = 1 pixel, texto sempre com 12 px.
const ALTURA = 220;
const MARGEM = { topo: 16, direita: 12, base: 28, esquerda: 56 };

const curto = (v: number) => {
  const abs = Math.abs(v);
  const s =
    abs >= 1_000_000
      ? `${(abs / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`
      : abs >= 10_000
        ? `${(abs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`
        : abs.toLocaleString("pt-BR");
  return v < 0 ? `−${s}` : s;
};

export function GraficoPatrimonio({ meses }: { meses: MesPatrimonio[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const [LARGURA, setLargura] = useState(343);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setLargura(Math.max(280, Math.round(el.clientWidth)));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const escala = escalaComZero(meses.map((m) => m.liquido));
  const areaW = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const areaH = ALTURA - MARGEM.topo - MARGEM.base;
  const y = (v: number) => MARGEM.topo + ((escala.max - v) / (escala.max - escala.min)) * areaH;
  const faixa = areaW / meses.length;
  const x = (i: number) => MARGEM.esquerda + faixa * i + faixa / 2;
  const atual = meses.length - 1;
  const mostrado = ativo ?? atual;
  const m = meses[mostrado];
  // Com muitos meses, só alguns rótulos cabem embaixo.
  const passoRotulo = Math.max(1, Math.ceil(meses.length / Math.floor(areaW / 40)));
  const linha = meses.map((mes, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(mes.liquido)}`).join(" ");

  return (
    <figure className="flex flex-col gap-2">
      <div ref={caixa} className="relative w-full">
        <svg
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          width={LARGURA}
          height={ALTURA}
          className="block max-w-full touch-pan-y"
          role="img"
          aria-label={`Patrimônio líquido dos últimos ${meses.length} meses. Os valores estão na tabela abaixo.`}
          onPointerLeave={() => setAtivo(null)}
        >
          {escala.marcas.map((v) => (
            <g key={v}>
              <line
                x1={MARGEM.esquerda}
                x2={LARGURA - MARGEM.direita}
                y1={y(v)}
                y2={y(v)}
                stroke={v === 0 ? "var(--muted)" : "var(--grafico-grade)"}
                strokeWidth={1}
              />
              <text x={MARGEM.esquerda - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-[var(--muted)] text-[12px] tabular-nums">
                {curto(v)}
              </text>
            </g>
          ))}
          <path d={linha} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {meses.map((mes, i) => {
            const destaque = mostrado === i;
            return (
              <g
                key={mes.mes}
                tabIndex={0}
                role="button"
                aria-label={`${rotuloDoMes(mes.mes)} ${mes.mes.slice(0, 4)}: patrimônio líquido ${formatarMoeda(mes.liquido)}`}
                onPointerEnter={() => setAtivo(i)}
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                onClick={() => setAtivo(i)}
                className="cursor-pointer outline-none"
              >
                <rect x={x(i) - faixa / 2} y={MARGEM.topo} width={faixa} height={areaH} fill="transparent" />
                {destaque && <line x1={x(i)} x2={x(i)} y1={MARGEM.topo} y2={MARGEM.topo + areaH} stroke="var(--grafico-grade)" strokeWidth={2} />}
                <circle cx={x(i)} cy={y(mes.liquido)} r={destaque ? 5 : 3} fill={mes.liquido < 0 ? "var(--grafico-neg)" : "var(--accent)"} stroke="var(--surface)" strokeWidth={1.5} />
                {(i % passoRotulo === (atual % passoRotulo) || destaque) && (
                  <text
                    x={x(i)}
                    y={ALTURA - 8}
                    textAnchor="middle"
                    className={`text-[12px] ${i === atual || destaque ? "fill-[var(--fg)] font-semibold" : "fill-[var(--muted)]"}`}
                  >
                    {rotuloDoMes(mes.mes)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg bg-bg p-3 text-sm tabular-nums sm:grid-cols-4" aria-live="polite">
        <p className="col-span-2 text-xs font-semibold text-muted sm:col-span-4">
          {rotuloDoMes(m.mes)} {m.mes.slice(0, 4)}
          {mostrado === atual && " (mês atual, até hoje)"}
        </p>
        <p className="flex flex-col">
          <span className="font-semibold text-fg">{formatarMoeda(m.bens)}</span>
          <span className="text-xs text-muted">bens</span>
        </p>
        <p className="flex flex-col">
          <span className="font-semibold text-fg">{formatarMoeda(m.contas)}</span>
          <span className="text-xs text-muted">contas</span>
        </p>
        <p className="flex flex-col">
          <span className="whitespace-nowrap font-semibold text-fg">− {formatarMoeda(m.dividas)}</span>
          <span className="text-xs text-muted">dívidas</span>
        </p>
        <p className="flex flex-col">
          <span className="font-semibold text-fg">{formatarMoeda(m.liquido)}</span>
          <span className="text-xs text-muted">patrimônio líquido</span>
        </p>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-accent">Ver em tabela</summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full tabular-nums">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="py-1 text-left font-semibold">Mês</th>
                <th scope="col" className="py-1 text-right font-semibold">Bens</th>
                <th scope="col" className="py-1 text-right font-semibold">Contas</th>
                <th scope="col" className="py-1 text-right font-semibold">Dívidas</th>
                <th scope="col" className="py-1 text-right font-semibold">Líquido</th>
              </tr>
            </thead>
            <tbody>
              {meses.map((mes) => (
                <tr key={mes.mes} className="border-t border-line">
                  <th scope="row" className="py-1 text-left font-semibold">
                    {rotuloDoMes(mes.mes)} {mes.mes.slice(0, 4)}
                  </th>
                  <td className="py-1 text-right">{formatarMoeda(mes.bens)}</td>
                  <td className="py-1 text-right">{formatarMoeda(mes.contas)}</td>
                  <td className="py-1 text-right">{formatarMoeda(mes.dividas)}</td>
                  <td className="py-1 text-right font-semibold">{formatarMoeda(mes.liquido)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <figcaption className="text-xs text-muted">
        Cada mês usa o último valor de cada bem e dívida até o fim do mês, e o saldo das contas pelo
        que já foi pago. Toque num ponto para ver o mês.
      </figcaption>
    </figure>
  );
}
