"use client";

import { useState } from "react";
import { formatarNumero, lerValor } from "@/lib/dinheiro";

// Campos de formulário da F2. Todos com rótulo, erro ligado ao campo e
// altura mínima de 44 px. O rótulo pode trazer um balão de ajuda (<Ajuda>).

const estiloCampo = (erro?: string) =>
  `min-h-11 w-full rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
    erro ? "border-neg" : "border-line"
  }`;

function Rotulo({ id, rotulo, ajuda }: { id: string; rotulo: string; ajuda?: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      {ajuda}
    </span>
  );
}

function Mensagem({ id, erro, dica }: { id: string; erro?: string; dica?: string }) {
  if (!erro && !dica) return null;
  return (
    <p id={`${id}-ajuda`} className={`text-sm ${erro ? "text-neg" : "text-muted"}`}>
      {erro ?? dica}
    </p>
  );
}

/** Valor em reais (ou em dólar, com "prefixo" e "ler"): aceita "1.234,56" e formata ao sair do campo. */
export function CampoValor({
  id,
  rotulo,
  valorInicial,
  erro,
  dica,
  ajuda,
  aoMudar,
  prefixo = "R$",
  ler = lerValor,
}: {
  id: string;
  rotulo: string;
  prefixo?: string;
  ler?: (texto: string) => number | null;
  valorInicial?: number;
  erro?: string;
  dica?: string;
  ajuda?: React.ReactNode;
  /** Avisa o valor lido (ou null) a cada mudança, para prévias como a de parcelas. */
  aoMudar?: (valor: number | null) => void;
}) {
  const [texto, setTexto] = useState(valorInicial != null ? formatarNumero(valorInicial) : "");
  return (
    <div className="flex flex-col gap-1.5">
      <Rotulo id={id} rotulo={rotulo} ajuda={ajuda} />
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">{prefixo}</span>
        <input
          id={id}
          name={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            aoMudar?.(ler(e.target.value));
          }}
          onBlur={() => {
            const v = ler(texto);
            if (v != null) setTexto(formatarNumero(v));
          }}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
          className={`${estiloCampo(erro)} ${prefixo.length > 2 ? "pl-14" : "pl-10"} text-right font-display text-lg font-bold tabular-nums`}
        />
      </div>
      <Mensagem id={id} erro={erro} dica={dica} />
    </div>
  );
}

/** Data (AAAA-MM-DD), com o calendário do próprio aparelho. */
export function CampoData({
  id,
  rotulo,
  valorInicial,
  erro,
  dica,
  ajuda,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  /** Avisa a data escolhida. */
  aoMudar?: (data: string) => void;
  valorInicial?: string;
  erro?: string;
  dica?: string;
  ajuda?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Rotulo id={id} rotulo={rotulo} ajuda={ajuda} />
      <input
        id={id}
        name={id}
        type="date"
        defaultValue={valorInicial}
        onChange={aoMudar ? (e) => aoMudar(e.target.value) : undefined}
        min="2000-01-01"
        max="2100-12-31"
        aria-invalid={Boolean(erro)}
        aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
        className={estiloCampo(erro)}
      />
      <Mensagem id={id} erro={erro} dica={dica} />
    </div>
  );
}

export type GrupoDeOpcoes = { grupo: string; opcoes: { valor: string; rotulo: string }[] };

/** Lista de escolha com opções agrupadas (ex.: categorias por grupo). */
export function SelecaoAgrupada({
  id,
  rotulo,
  grupos,
  valorInicial,
  vazio = "Escolha…",
  opcional = false,
  erro,
  dica,
  ajuda,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  grupos: GrupoDeOpcoes[];
  /** Avisa a escolha (para mostrar campos que dependem dela). */
  aoMudar?: (valor: string) => void;
  valorInicial?: string;
  vazio?: string;
  /** Campo opcional: a opção vazia pode ser escolhida de novo. */
  opcional?: boolean;
  erro?: string;
  dica?: string;
  ajuda?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Rotulo id={id} rotulo={rotulo} ajuda={ajuda} />
      <select
        id={id}
        name={id}
        defaultValue={valorInicial ?? ""}
        onChange={aoMudar ? (e) => aoMudar(e.target.value) : undefined}
        aria-invalid={Boolean(erro)}
        aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
        className={estiloCampo(erro)}
      >
        <option value="" disabled={!opcional}>
          {vazio}
        </option>
        {grupos.map((g) =>
          g.grupo ? (
            <optgroup key={g.grupo} label={g.grupo}>
              {g.opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </optgroup>
          ) : (
            g.opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))
          ),
        )}
      </select>
      <Mensagem id={id} erro={erro} dica={dica} />
    </div>
  );
}
