"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { formatarData } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { nomeDoTipoAtivo } from "@/lib/investimentos";
import { desfazerProventos, processarProventos, type EstadoProventos } from "./acoes";

const LIMITE_BYTES = 2 * 1024 * 1024;

export type OpcoesImportacao = { contas: GrupoDeOpcoes[]; categorias: GrupoDeOpcoes[]; contaSugerida?: string; categoriaSugerida?: string };

function Previa({ e }: { e: EstadoProventos }) {
  if (e.novos === undefined) return null;
  const cartao = "flex flex-col gap-1 rounded-xl border border-line bg-surface p-4";
  return (
    <section className="flex flex-col gap-4" aria-label="O que será importado">
      <h2 className="font-display text-lg font-bold">{e.arquivo}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className={cartao}>
          <span className="text-sm font-semibold text-muted">Proventos novos</span>
          <span className="font-display text-2xl font-bold text-pos">{e.novos}</span>
          <span className="text-sm tabular-nums">{formatarMoeda(e.total ?? 0)}</span>
        </div>
        <div className={cartao}>
          <span className="text-sm font-semibold text-muted">Já registrados (ficam como estão)</span>
          <span className="font-display text-2xl font-bold">{e.repetidos}</span>
        </div>
        <div className={cartao}>
          <span className="text-sm font-semibold text-muted">Período</span>
          <span className="font-semibold">{e.periodo ? `${formatarData(e.periodo.de)} a ${formatarData(e.periodo.ate)}` : "—"}</span>
        </div>
      </div>
      {(e.porTipo?.length ?? 0) > 0 && (
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {e.porTipo!.map((t) => (
            <span key={t.tipo}>
              {t.tipo}: {t.quantidade} · <strong className="tabular-nums">{formatarMoeda(t.valor)}</strong>
            </span>
          ))}
        </p>
      )}
      {(e.porAtivo?.length ?? 0) > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[480px] text-sm">
            <caption className="sr-only">Proventos novos por ativo</caption>
            <thead>
              <tr className="text-left text-xs text-muted">
                <th scope="col" className="px-3 py-2 font-semibold">Ativo</th>
                <th scope="col" className="px-3 py-2 font-semibold">Tipo</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Proventos</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {e.porAtivo!.map((a) => (
                <tr key={a.codigo} className="border-t border-line">
                  <td className="px-3 py-2">
                    <span className="font-semibold">{a.codigo}</span>
                    {a.novo && <span className="ml-2 rounded bg-accent/10 px-1.5 py-0.5 text-xs font-semibold text-accent">novo no app</span>}
                    {a.nome && <span className="block truncate text-xs text-muted">{a.nome}</span>}
                  </td>
                  <td className="px-3 py-2">{nomeDoTipoAtivo(a.tipo)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{a.quantidade}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatarMoeda(a.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {e.porAtivo?.some((a) => a.novo) && (
        <p className="text-sm text-muted">
          Os ativos &ldquo;novos no app&rdquo; serão cadastrados só com os proventos. Depois, abra cada um e registre o saldo
          inicial (quantidade e preço médio) para ele entrar no valor da carteira.
        </p>
      )}
      {(e.problemas?.length ?? 0) > 0 && (
        <details className="rounded-xl border border-line bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-semibold">{e.problemas!.length === 1 ? "1 linha de provento não entra" : `${e.problemas!.length} linhas de provento não entram`}</summary>
          <ul className="mt-2 flex flex-col gap-1 text-muted">
            {e.problemas!.slice(0, 50).map((p) => (
              <li key={p.linha}>Linha {p.linha}: {p.motivo}.</li>
            ))}
          </ul>
        </details>
      )}
      {(e.foraDoEscopo?.length ?? 0) > 0 && (
        <details className="rounded-xl border border-line bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-semibold">
            {(() => {
              const n = e.foraDoEscopo!.reduce((s, f) => s + f.quantidade, 0);
              return n === 1 ? "1 movimentação que não é provento fica de fora" : `${n} movimentações que não são proventos ficam de fora`;
            })()}
          </summary>
          <p className="mt-2 text-muted">Compras, vendas, CDB, Tesouro, bonificações e direitos não são gravados por esta importação.</p>
          <ul className="mt-2 flex flex-col gap-1">
            {e.foraDoEscopo!.map((f) => (
              <li key={f.tipo}>
                {f.tipo}: {f.quantidade}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function FormProventos({ opcoes }: { opcoes: OpcoesImportacao }) {
  const [estado, acao, enviando] = useActionState(processarProventos, {} as EstadoProventos);
  const [modo, setModo] = useState<"conferir" | "gravar">("conferir");
  const [arquivoMudou, setArquivoMudou] = useState(false);
  const [avisoTamanho, setAvisoTamanho] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function enviar(m: "conferir" | "gravar") {
    if (!formRef.current) return;
    const dados = new FormData(formRef.current);
    dados.set("modo", m);
    setModo(m);
    setArquivoMudou(false);
    startTransition(() => acao(dados));
  }

  const v = estado.valores;
  const podeGravar = !arquivoMudou && (estado.novos ?? 0) > 0 && !estado.erroGeral?.includes("já foi importada");
  const semCadastro = opcoes.contas[0]?.opcoes.length === 0 || opcoes.categorias.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <form
        ref={formRef}
        onSubmit={(ev) => {
          ev.preventDefault();
          enviar("conferir");
        }}
        className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="arquivo" className="text-sm font-semibold">
            Planilha de movimentação da B3 (.xlsx)
          </label>
          <input
            id="arquivo"
            name="arquivo"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              setArquivoMudou(true);
              setAvisoTamanho(f && f.size > LIMITE_BYTES ? "O arquivo passa de 2 MB. Baixe um período menor na B3." : null);
            }}
            className="min-h-11 rounded-lg border border-line bg-bg p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-2 file:font-semibold file:text-bg"
          />
          {avisoTamanho && (
            <p className="text-sm text-neg" role="alert">
              {avisoTamanho}
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelecaoAgrupada
            key={`conta-${v?.conta_id ?? ""}`}
            id="conta_id"
            rotulo="Conta em que os proventos caem"
            grupos={opcoes.contas}
            valorInicial={v?.conta_id || opcoes.contaSugerida || ""}
            erro={estado.erros?.conta_id}
            dica="Normalmente a conta da corretora. Os ativos novos também ficam ligados a ela."
          />
          <SelecaoAgrupada
            key={`cat-${v?.categoria_id ?? ""}`}
            id="categoria_id"
            rotulo="Categoria da receita"
            grupos={opcoes.categorias}
            valorInicial={v?.categoria_id || opcoes.categoriaSugerida || ""}
            erro={estado.erros?.categoria_id}
          />
        </div>
        {semCadastro && (
          <p className="text-sm text-neg">Para importar, cadastre antes uma conta e uma categoria de receita.</p>
        )}
        <button
          type="submit"
          disabled={enviando || avisoTamanho !== null || semCadastro}
          className="inline-flex min-h-11 w-fit items-center justify-center rounded-lg border border-line px-5 font-semibold hover:border-muted disabled:opacity-60"
        >
          {enviando && modo === "conferir" ? "Conferindo…" : "Conferir planilha"}
        </button>
        <p className="text-sm text-muted">Conferir não grava nada: você vê o resultado antes.</p>
      </form>

      {estado.erroGeral && (
        <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
          {estado.arquivo ? <strong>{estado.arquivo}: </strong> : null}
          {estado.erroGeral}
        </p>
      )}

      <Previa e={estado} />

      {podeGravar && (
        <div className="flex flex-col gap-2 rounded-xl border border-accent/40 bg-accent/5 p-4">
          <p className="text-sm">
            Cada provento vai para o histórico do ativo e vira uma <strong>receita já recebida</strong> na conta escolhida, na
            data do pagamento. Se você já lançou algum desses valores à mão em Lançamentos, ele vai aparecer em dobro: apague
            um dos dois depois.
          </p>
          <button
            type="button"
            onClick={() => enviar("gravar")}
            disabled={enviando}
            className="inline-flex min-h-11 w-fit items-center justify-center rounded-lg bg-accent px-5 font-semibold text-bg hover:opacity-90 disabled:opacity-60"
          >
            {enviando && modo === "gravar"
              ? "Importando…"
              : `Importar ${estado.novos} ${estado.novos === 1 ? "provento" : "proventos"}`}
          </button>
        </div>
      )}
    </div>
  );
}

function Confirmar({ quantidade }: { quantidade: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-neg px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
    >
      {pending ? "Desfazendo…" : `Sim, apagar ${quantidade} ${quantidade === 1 ? "provento" : "proventos"}`}
    </button>
  );
}

/** Desfazer em dois passos: o primeiro clique só pede confirmação. */
export function DesfazerProventos({ id, quantidade }: { id: string; quantidade: number }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold hover:border-neg hover:text-neg"
      >
        Desfazer
      </button>
    );
  }
  return (
    <form action={desfazerProventos} className="flex flex-col gap-2 sm:items-end">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-muted sm:text-right">
        Apaga os proventos desta importação, as receitas ligadas a eles em Lançamentos e os ativos que ela cadastrou (se
        não tiverem outras operações).
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold hover:border-muted"
        >
          Cancelar
        </button>
        <Confirmar quantidade={quantidade} />
      </div>
    </form>
  );
}
