"use client";

import { useActionState, useState } from "react";
import { Valor } from "@/components/ui/valor";
import { formatarData } from "@/lib/datas";
import { LIMITE_BYTES } from "@/lib/importacao";
import { previsualizarImportacao, type EstadoPrevia } from "./acoes";

const LIMITE_ERROS_NA_TELA = 200;

function Resumo({ estado }: { estado: EstadoPrevia }) {
  const comErro = estado.erros?.length ?? 0;
  const validas = estado.validas ?? 0;
  const cartao = "flex flex-col gap-1 rounded-xl border border-line bg-surface p-4";
  return (
    <section className="flex flex-col gap-3" aria-label="Resumo do arquivo">
      <h2 className="font-display text-lg font-bold">
        {estado.arquivo}: {estado.total} {estado.total === 1 ? "lançamento" : "lançamentos"}
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className={cartao}>
          <span className="text-sm font-semibold text-muted">Prontos para importar</span>
          <span className="font-display text-2xl font-bold text-pos">{validas}</span>
        </div>
        <div className={cartao}>
          <span className="text-sm font-semibold text-muted">Com erro</span>
          <span className={`font-display text-2xl font-bold ${comErro > 0 ? "text-neg" : "text-fg"}`}>{comErro}</span>
        </div>
        <div className={cartao}>
          <span className="text-sm font-semibold text-muted">Período</span>
          <span className="font-semibold">
            {estado.periodo
              ? `${formatarData(estado.periodo.de)} a ${formatarData(estado.periodo.ate)}`
              : "—"}
          </span>
        </div>
      </div>
      {validas > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span>Receitas: <Valor valor={estado.receitas ?? 0} tipo="receita" /></span>
          <span>Despesas: <Valor valor={estado.despesas ?? 0} tipo="despesa" /></span>
          {(estado.transferencias ?? 0) > 0 && <span>Transferências: {estado.transferencias}</span>}
          {(estado.emAberto ?? 0) > 0 && <span>Em aberto: {estado.emAberto}</span>}
        </p>
      )}
    </section>
  );
}

function ListaDeErros({ estado }: { estado: EstadoPrevia }) {
  const erros = estado.erros ?? [];
  if (erros.length === 0) return null;
  const mostrados = erros.slice(0, LIMITE_ERROS_NA_TELA);
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-neg/40 bg-neg/5 p-4" aria-label="Linhas com erro">
      <h2 className="font-display text-lg font-bold text-neg">Linhas com erro ({erros.length})</h2>
      <p className="text-sm text-muted">
        O número é a linha no arquivo (a linha 1 é a dos nomes das colunas). Corrija na planilha, salve e envie de
        novo. Nada foi gravado.
      </p>
      <ul className="flex flex-col divide-y divide-line">
        {mostrados.map((e) => (
          <li key={e.linha} className="flex gap-3 py-2">
            <span className="w-16 shrink-0 font-semibold tabular-nums">Linha {e.linha}</span>
            <ul className="flex flex-col gap-1">
              {e.mensagens.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {erros.length > mostrados.length && (
        <p className="text-sm text-muted">
          E mais {erros.length - mostrados.length} linhas com erro. Corrija as primeiras e envie de novo.
        </p>
      )}
    </section>
  );
}

function Amostra({ estado }: { estado: EstadoPrevia }) {
  const amostra = estado.amostra ?? [];
  if (amostra.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" aria-label="Amostra">
      <h2 className="font-display text-lg font-bold">
        Como vão ficar{(estado.validas ?? 0) > amostra.length ? ` (primeiros ${amostra.length})` : ""}
      </h2>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="px-3 py-2 font-semibold">Linha</th>
              <th scope="col" className="px-3 py-2 font-semibold">Vencimento</th>
              <th scope="col" className="px-3 py-2 font-semibold">Pagamento</th>
              <th scope="col" className="px-3 py-2 font-semibold">Categoria</th>
              <th scope="col" className="px-3 py-2 font-semibold">Conta</th>
              <th scope="col" className="px-3 py-2 font-semibold">Pessoa</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Valor</th>
            </tr>
          </thead>
          <tbody>
            {amostra.map((l) => (
              <tr key={l.linha} className="border-t border-line">
                <td className="px-3 py-2 tabular-nums text-muted">{l.linha}</td>
                <td className="px-3 py-2 tabular-nums">{formatarData(l.vencimento)}</td>
                <td className="px-3 py-2 tabular-nums">{l.pagamento ? formatarData(l.pagamento) : <span className="text-muted">em aberto</span>}</td>
                <td className="px-3 py-2">{l.categoria}</td>
                <td className="px-3 py-2">{l.conta}</td>
                <td className="px-3 py-2">{l.pessoa ?? ""}</td>
                <td className="px-3 py-2 text-right"><Valor valor={l.valor} tipo={l.tipo} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function FormImportar() {
  const [estado, acao, enviando] = useActionState(previsualizarImportacao, {} as EstadoPrevia);
  const [avisoTamanho, setAvisoTamanho] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <form action={acao} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <label htmlFor="arquivo" className="font-semibold">
          Arquivo CSV com os lançamentos
        </label>
        <input
          id="arquivo"
          name="arquivo"
          type="file"
          accept=".csv,text/csv"
          required
          onChange={(e) => {
            const f = e.target.files?.[0];
            setAvisoTamanho(f && f.size > LIMITE_BYTES ? "O arquivo passa de 2 MB. Divida em mais de um arquivo." : null);
          }}
          className="min-h-11 rounded-lg border border-line bg-bg p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-2 file:font-semibold file:text-bg"
        />
        {avisoTamanho && <p className="text-sm text-neg" role="alert">{avisoTamanho}</p>}
        <button
          type="submit"
          disabled={enviando || avisoTamanho !== null}
          className="inline-flex min-h-11 w-fit items-center justify-center rounded-lg bg-accent px-5 font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {enviando ? "Conferindo…" : "Conferir arquivo"}
        </button>
        <p className="text-sm text-muted">Conferir não grava nada: você vê o resultado antes.</p>
      </form>

      {estado.erroGeral && (
        <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
          {estado.arquivo ? <strong>{estado.arquivo}: </strong> : null}
          {estado.erroGeral}
        </p>
      )}

      {!estado.erroGeral && estado.total !== undefined && (
        <div className="flex flex-col gap-5" aria-live="polite">
          <Resumo estado={estado} />
          <ListaDeErros estado={estado} />
          {(estado.pessoasNovas?.length ?? 0) > 0 && (
            <section className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-4" aria-label="Pessoas novas">
              <h2 className="font-display text-lg font-bold">Pessoas novas ({estado.pessoasNovas!.length})</h2>
              <p className="text-sm text-muted">Não estão no seu cadastro; serão cadastradas junto com a importação.</p>
              <p className="text-sm">{estado.pessoasNovas!.join(" · ")}</p>
            </section>
          )}
          {(estado.colunasIgnoradas?.length ?? 0) > 0 && (
            <p className="text-sm text-muted">
              Colunas que não fazem parte do modelo e serão ignoradas: {estado.colunasIgnoradas!.join(", ")}.
            </p>
          )}
          <Amostra estado={estado} />
          {(estado.validas ?? 0) > 0 && (
            <p className="rounded-lg border border-dashed border-line bg-surface px-4 py-3 text-sm text-muted">
              Próxima etapa (em construção): o botão para gravar os lançamentos conferidos, com a opção de desfazer
              a importação depois.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
