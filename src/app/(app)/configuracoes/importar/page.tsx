import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { BotaoDesfazer } from "./botao-desfazer";
import { LIMITE_LINHAS } from "@/lib/importacao";
import { FormImportar } from "./form-importar";

export const metadata: Metadata = { title: "Importar lançamentos · Sobra Vida", robots: { index: false } };

const REGRAS = [
  "Uma linha por lançamento; a primeira linha tem os nomes das colunas, como no modelo.",
  "Tipo: receita, despesa ou transferencia.",
  "Datas no formato 10/03/2026. Pagamento vazio = em aberto.",
  "Valores no formato 1.234,56, sempre positivos: o tipo diz se entra ou sai.",
  "Categoria e conta com o mesmo nome do Sobra Vida. Se o nome se repetir, escreva \"Grupo · Categoria\" ou \"Banco · Conta\".",
  "Pessoas que não existirem são cadastradas na importação.",
  `Até ${LIMITE_LINHAS.toLocaleString("pt-BR")} lançamentos por arquivo.`,
];

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

async function Historico({ searchParams }: { searchParams: Promise<{ desfeita?: string }> }) {
  await connection();
  const { desfeita } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("importacoes")
    .select("id, arquivo, quantidade, criado_em, desfeita_em")
    .eq("origem", "lancamentos")
    .order("criado_em", { ascending: false })
    .limit(30);

  const aviso =
    desfeita === "erro" ? (
      <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
        Não foi possível desfazer a importação. Atualize a página e tente de novo.
      </p>
    ) : desfeita && /^\d+$/.test(desfeita) ? (
      <p className="rounded-lg border border-pos/40 bg-pos/10 px-4 py-3" role="status">
        Importação desfeita: {desfeita} {desfeita === "1" ? "lançamento apagado" : "lançamentos apagados"}.
      </p>
    ) : null;

  if (error) {
    return (
      <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
        Não foi possível carregar o histórico agora. Atualize a página em alguns instantes.
      </p>
    );
  }
  if (!data || data.length === 0) {
    return (
      <>
        {aviso}
        <p className="text-sm text-muted">Nenhuma importação ainda.</p>
      </>
    );
  }
  return (
    <>
      {aviso}
      <ul className="flex flex-col gap-3">
        {data.map((i) => (
          <li
            key={i.id}
            className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">{i.arquivo}</span>
              <span className="block text-sm text-muted">
                {quando(i.criado_em)} · {i.quantidade} {i.quantidade === 1 ? "lançamento" : "lançamentos"}
                {i.desfeita_em ? ` · desfeita em ${quando(i.desfeita_em)}` : ""}
              </span>
            </span>
            {!i.desfeita_em && <BotaoDesfazer id={i.id} quantidade={i.quantidade} />}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function PaginaImportar({ searchParams }: { searchParams: Promise<{ desfeita?: string }> }) {
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Link href="/configuracoes" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ‹ Configurações
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Importar lançamentos</h1>
        <p className="text-muted">
          Traga os lançamentos de uma planilha. Baixe o modelo, preencha (ou copie da sua planilha para as colunas
          do modelo), salve como CSV e envie aqui.
        </p>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Modelo">
        <h2 className="font-display text-lg font-bold">1. Baixe o modelo</h2>
        <a
          href="/configuracoes/importar/modelo"
          download
          className="inline-flex min-h-11 w-fit items-center justify-center rounded-lg border border-line bg-surface px-4 font-semibold hover:border-muted"
        >
          Baixar modelo (CSV)
        </a>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-accent">Como preencher</summary>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-muted">
            {REGRAS.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="mt-2 text-muted">
            No Excel, salve com Arquivo → Salvar como → &quot;CSV UTF-8&quot; ou &quot;CSV (separado por
            vírgulas)&quot;. Os dois funcionam.
          </p>
        </details>
      </section>

      <section className="flex flex-col gap-3" aria-label="Enviar">
        <h2 className="font-display text-lg font-bold">2. Envie o arquivo para conferir</h2>
        <FormImportar />
      </section>

      <section className="flex flex-col gap-3" aria-label="Histórico">
        <h2 className="font-display text-lg font-bold">Importações feitas</h2>
        <Suspense fallback={<p className="text-sm text-muted">Carregando o histórico…</p>}>
          <Historico searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}
