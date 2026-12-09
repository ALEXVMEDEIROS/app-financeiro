"use client";

import { useActionState, useState } from "react";
import { Botao } from "@/components/ui/botao";
import { CampoValor, SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { formatarNumero } from "@/lib/dinheiro";
import { salvarLimite, type EstadoLimite } from "./acoes";
import { Radio } from "@/components/ui/radio";

export type LimiteInicial = { categoria: string; tipo: "valor" | "percentual"; valor: number };

/** Formulário do limite: categoria, jeito (valor fixo ou % das receitas) e quanto. */
export function FormLimite({
  categorias,
  inicial,
  categoriaInicial,
  receitasDoMes,
}: {
  categorias: GrupoDeOpcoes[];
  inicial?: LimiteInicial;
  /** Categoria já escolhida ao chegar pela tela da categoria. */
  categoriaInicial?: string;
  /** Receitas do mês atual, para mostrar quanto o percentual daria hoje. */
  receitasDoMes: number;
}) {
  const [estado, enviar, salvando] = useActionState<EstadoLimite, FormData>(salvarLimite, {});
  const v = estado.valores;
  const [tipo, setTipo] = useState<string>(v?.tipo ?? inicial?.tipo ?? "valor");
  const [percentual, setPercentual] = useState<string>(
    v?.percentual ?? (inicial?.tipo === "percentual" ? formatarNumero(inicial.valor).replace(/,00$/, "") : ""),
  );
  const p = Number(percentual.replace("%", "").replace(/\./g, "").replace(",", "."));
  const previa = p > 0 && p <= 100 ? Math.round(receitasDoMes * p) / 100 : null;

  return (
    <form action={enviar} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4">
      {estado.mensagem && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
          {estado.mensagem}
        </p>
      )}

      {inicial ? (
        <input type="hidden" name="categoria" value={inicial.categoria} />
      ) : (
        <SelecaoAgrupada
          id="categoria"
          rotulo="Categoria de despesa"
          grupos={categorias}
          valorInicial={v?.categoria ?? categoriaInicial}
          erro={estado.erros?.categoria}
          dica="Se a categoria já tiver limite, ele é trocado pelo novo."
        />
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Como quer definir o limite?</legend>
        {[
          { valor: "valor", titulo: "Valor fixo por mês", texto: "Ex.: até R$ 1.500,00 no mês." },
          {
            valor: "percentual",
            titulo: "Percentual das receitas do mês",
            texto: "Ex.: 20% do que entrar no mês. Se entrar mais dinheiro, o limite aumenta junto.",
          },
        ].map((o) => (
          <label
            key={o.valor}
            className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 ${
              tipo === o.valor ? "border-accent" : "border-line"
            }`}
          >
            <Radio
              name="tipo"
              value={o.valor}
              checked={tipo === o.valor}
              onChange={() => setTipo(o.valor)}
              className="mt-1 size-4 accent-[var(--accent)]"
            />
            <span>
              <span className="block font-semibold">{o.titulo}</span>
              <span className="block text-sm text-muted">{o.texto}</span>
            </span>
          </label>
        ))}
        {estado.erros?.tipo && <p className="text-sm text-neg">{estado.erros.tipo}</p>}
      </fieldset>

      {tipo === "valor" ? (
        <CampoValor
          id="valor"
          rotulo="Quanto quer gastar por mês"
          valorInicial={inicial?.tipo === "valor" ? inicial.valor : undefined}
          erro={estado.erros?.valor}
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="percentual" className="text-sm font-semibold">
            Percentual das receitas do mês
          </label>
          <div className="relative max-w-40">
            <input
              id="percentual"
              name="percentual"
              inputMode="decimal"
              autoComplete="off"
              placeholder="20"
              value={percentual}
              onChange={(e) => setPercentual(e.target.value)}
              aria-invalid={Boolean(estado.erros?.percentual)}
              aria-describedby="percentual-ajuda"
              className={`min-h-11 w-full rounded-lg border bg-surface px-3 pr-9 text-right font-display text-lg font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                estado.erros?.percentual ? "border-neg" : "border-line"
              }`}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">%</span>
          </div>
          <p id="percentual-ajuda" className={`text-sm ${estado.erros?.percentual ? "text-neg" : "text-muted"}`}>
            {estado.erros?.percentual ??
              (previa != null
                ? `Com as receitas deste mês até agora (R$ ${formatarNumero(receitasDoMes)}), o limite seria R$ ${formatarNumero(previa)}.`
                : "Contam as receitas com vencimento no mês, recebidas ou não.")}
          </p>
        </div>
      )}

      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : inicial ? "Salvar alteração" : "Salvar limite"}
        </Botao>
      </div>
    </form>
  );
}
