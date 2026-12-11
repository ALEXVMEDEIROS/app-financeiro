"use client";

import { useEffect, useRef, useState } from "react";
import { formatarMoeda } from "@/lib/dinheiro";
import { camadasDoMes, rotuloDoMes, type MesPatrimonio } from "@/lib/patrimonio";
import { escalaComZero } from "@/lib/relatorios";

// Evolução do patrimônio mês a mês, em colunas empilhadas: para cima contas e bens,
// para baixo as dívidas; um traço marca o patrimônio líquido. Assim um bem cadastrado
// com data passada aparece como um pedaço a mais em cada mês em que conta. Tocar
// (ou passar o mouse, ou o foco do teclado) num mês mostra bens, contas e dívidas
// dele; a tabela logo abaixo tem os mesmos números. Mesmo desenho do gráfico do
// painel: 1 unidade = 1 pixel, texto sempre com 12 px.
const ALTURA = 240;
const MARGEM = { topo: 16, direita: 12, base: 28, esquerda: 56 };
const COLUNA_MAX = 28;
const COR = {
  bens: "var(--grafico-pos)",
  contas: "var(--accent)",
  investimentos: "var(--grafico-inv)",
  empresas: "var(--grafico-emp)",
  dividas: "var(--grafico-neg)",
} as const;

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

  const camadas = meses.map(camadasDoMes);
  const temInvestimentos = meses.some((mes) => mes.investimentos !== 0);
  const temEmpresas = meses.some((mes) => mes.empresas !== 0);
  // Colunas do resumo do mês: bens, contas, dívidas e líquido, mais investimentos e empresas se houver.
  const colunas = 4 + (temInvestimentos ? 1 : 0) + (temEmpresas ? 1 : 0);
  const gradeSm = colunas === 6 ? "sm:grid-cols-6" : colunas === 5 ? "sm:grid-cols-5" : "sm:grid-cols-4";
  const linhaSm = colunas === 6 ? "sm:col-span-6" : colunas === 5 ? "sm:col-span-5" : "sm:col-span-4";
  // A escala cobre o topo e o fundo das colunas (não só o líquido).
  const escala = escalaComZero(camadas.flat().map((c) => c.ate));
  const areaW = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const areaH = ALTURA - MARGEM.topo - MARGEM.base;
  const y = (v: number) => MARGEM.topo + ((escala.max - v) / (escala.max - escala.min)) * areaH;
  const faixa = areaW / meses.length;
  const x = (i: number) => MARGEM.esquerda + faixa * i + faixa / 2;
  const largura = Math.min(COLUNA_MAX, faixa * 0.6);
  const atual = meses.length - 1;
  const mostrado = ativo ?? atual;
  const m = meses[mostrado];
  // Com muitos meses, só alguns rótulos cabem embaixo.
  const passoRotulo = Math.max(1, Math.ceil(meses.length / Math.floor(areaW / 40)));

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
          // No toque, o dedo "sai" logo depois de tocar: o balão fica até tocar fora.
          onPointerLeave={(e) => e.pointerType !== "touch" && setAtivo(null)}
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
                {destaque && (
                  <rect x={x(i) - faixa / 2 + 2} y={MARGEM.topo} width={faixa - 4} height={areaH} rx={6} fill="var(--grafico-grade)" opacity={0.6} />
                )}
                {camadas[i].map((c) => (
                  <rect
                    key={c.chave}
                    x={x(i) - largura / 2}
                    y={Math.min(y(c.de), y(c.ate))}
                    width={largura}
                    height={Math.max(1, Math.abs(y(c.de) - y(c.ate)))}
                    fill={COR[c.chave]}
                    stroke="var(--surface)"
                    strokeWidth={1}
                  />
                ))}
                {/* patrimônio líquido: um traço sobre a coluna */}
                <line
                  x1={x(i) - largura / 2 - 3}
                  x2={x(i) + largura / 2 + 3}
                  y1={y(mes.liquido)}
                  y2={y(mes.liquido)}
                  stroke="var(--fg)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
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
        {/* Balão do mês sob o mouse ou o dedo, ao lado da coluna (para não cobri-la). */}
        {ativo !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute z-10 w-max rounded-lg border border-line bg-surface px-3 py-2 text-xs tabular-nums shadow-lg"
            style={
              ativo < meses.length / 2
                ? { top: MARGEM.topo, left: x(ativo) + largura / 2 + 8 }
                : { top: MARGEM.topo, right: LARGURA - (x(ativo) - largura / 2 - 8) }
            }
          >
            <p className="mb-1 font-semibold text-muted">
              {rotuloDoMes(m.mes)} {m.mes.slice(0, 4)}
            </p>
            <p className="flex items-center justify-between gap-4 text-sm font-bold">
              <Legenda cor="var(--fg)" traco>Patrimônio líquido</Legenda>
              {formatarMoeda(m.liquido)}
            </p>
            <p className="flex items-center justify-between gap-4">
              <Legenda cor={COR.bens}>Bens materiais</Legenda>
              <span className="font-semibold">{formatarMoeda(m.bens)}</span>
            </p>
            <p className="flex items-center justify-between gap-4">
              <Legenda cor={COR.contas}>Contas</Legenda>
              <span className="font-semibold">{formatarMoeda(m.contas)}</span>
            </p>
            {temInvestimentos && (
              <p className="flex items-center justify-between gap-4">
                <Legenda cor={COR.investimentos}>Investimentos</Legenda>
                <span className="font-semibold">{formatarMoeda(m.investimentos)}</span>
              </p>
            )}
            {temEmpresas && (
              <p className="flex items-center justify-between gap-4">
                <Legenda cor={COR.empresas}>Empresas</Legenda>
                <span className="font-semibold">{formatarMoeda(m.empresas)}</span>
              </p>
            )}
            <p className="flex items-center justify-between gap-4">
              <Legenda cor={COR.dividas}>Dívidas</Legenda>
              <span className="font-semibold text-neg">{m.dividas > 0 ? "− " : ""}{formatarMoeda(m.dividas)}</span>
            </p>
          </div>
        )}
      </div>

      <div
        className={`grid grid-cols-2 gap-2 rounded-lg bg-bg p-3 text-sm tabular-nums ${gradeSm}`}
        aria-live="polite"
      >
        <p className={`col-span-2 text-xs font-semibold text-muted ${linhaSm}`}>
          {rotuloDoMes(m.mes)} {m.mes.slice(0, 4)}
          {mostrado === atual && " (mês atual, até hoje)"}
        </p>
        <p className="flex flex-col">
          <span className="font-semibold text-fg">{formatarMoeda(m.bens)}</span>
          <Legenda cor={COR.bens}>bens materiais</Legenda>
        </p>
        <p className="flex flex-col">
          <span className="font-semibold text-fg">{formatarMoeda(m.contas)}</span>
          <Legenda cor={COR.contas}>contas</Legenda>
        </p>
        {temInvestimentos && (
          <p className="flex flex-col">
            <span className="font-semibold text-fg">{formatarMoeda(m.investimentos)}</span>
            <Legenda cor={COR.investimentos}>investimentos</Legenda>
          </p>
        )}
        {temEmpresas && (
          <p className="flex flex-col">
            <span className="font-semibold text-fg">{formatarMoeda(m.empresas)}</span>
            <Legenda cor={COR.empresas}>empresas</Legenda>
          </p>
        )}
        <p className="flex flex-col">
          <span className="whitespace-nowrap font-semibold text-fg">{m.dividas > 0 ? "− " : ""}{formatarMoeda(m.dividas)}</span>
          <Legenda cor={COR.dividas}>dívidas</Legenda>
        </p>
        <p className="flex flex-col">
          <span className="font-semibold text-fg">{formatarMoeda(m.liquido)}</span>
          <Legenda cor="var(--fg)" traco>patrimônio líquido</Legenda>
        </p>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-accent">Ver em tabela</summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full tabular-nums">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="py-1 text-left font-semibold">Mês</th>
                <th scope="col" className="py-1 text-right font-semibold">Bens materiais</th>
                <th scope="col" className="py-1 text-right font-semibold">Contas</th>
                {temInvestimentos && <th scope="col" className="py-1 text-right font-semibold">Investimentos</th>}
                {temEmpresas && <th scope="col" className="py-1 text-right font-semibold">Empresas</th>}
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
                  {temInvestimentos && <td className="py-1 text-right">{formatarMoeda(mes.investimentos)}</td>}
                  {temEmpresas && <td className="py-1 text-right">{formatarMoeda(mes.empresas)}</td>}
                  <td className="py-1 text-right">{formatarMoeda(mes.dividas)}</td>
                  <td className="py-1 text-right font-semibold">{formatarMoeda(mes.liquido)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <figcaption className="text-xs text-muted">
        Acima do zero, contas{temInvestimentos ? ", investimentos" : ""}{temEmpresas ? ", empresas" : ""} e bens materiais; abaixo, as dívidas; o traço escuro é o patrimônio líquido.
        Cada mês usa o último valor de cada bem e dívida até o fim do mês, as empresas desde o cadastro, e o saldo das contas pelo
        que já foi pago. Toque numa coluna para ver o mês.
      </figcaption>
    </figure>
  );
}

function Legenda({ cor, traco = false, children }: { cor: string; traco?: boolean; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted">
      <span aria-hidden className={`inline-block rounded-sm ${traco ? "h-0.5 w-3" : "h-2.5 w-2.5"}`} style={{ background: cor }} />
      {children}
    </span>
  );
}
