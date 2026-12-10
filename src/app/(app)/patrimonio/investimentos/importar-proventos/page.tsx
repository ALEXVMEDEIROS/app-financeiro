import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { carregarCategoriasDeReceita, carregarContas } from "../dados";
import { DesfazerProventos, FormProventos } from "./formulario";

export const metadata: Metadata = { title: "Importar proventos da B3 · Sobra Vida", robots: { index: false } };

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

async function Conteudo() {
  await connection();
  const supabase = await createClient();
  const [contas, categorias, corretoras] = await Promise.all([
    carregarContas(supabase),
    carregarCategoriasDeReceita(supabase),
    supabase.from("contas_financeiras").select("id").eq("ativa", true).eq("tipo", "corretora").eq("exclusiva_investimento", false),
  ]);
  // Sugere a conta de corretora, quando só há uma.
  const contaSugerida = corretoras.data?.length === 1 ? corretoras.data[0].id : undefined;
  return (
    <FormProventos
      opcoes={{ contas, categorias: categorias.categorias, categoriaSugerida: categorias.sugerida, contaSugerida }}
    />
  );
}

type Busca = Promise<{ gravados?: string; ativos?: string; desfeita?: string }>;

async function Avisos({ searchParams }: { searchParams: Busca }) {
  const { gravados, ativos, desfeita } = await searchParams;
  if (gravados && /^\d+$/.test(gravados)) {
    const n = Number(gravados);
    const a = Number(ativos ?? 0);
    return (
      <p className="rounded-lg border border-pos/40 bg-pos/10 px-4 py-3" role="status">
        Importação concluída: {n} {n === 1 ? "provento gravado" : "proventos gravados"}, também como receitas em Lançamentos
        {a > 0 ? `, e ${a} ${a === 1 ? "ativo novo cadastrado" : "ativos novos cadastrados"}` : ""}.{" "}
        <Link href="/patrimonio/investimentos" className="font-semibold text-accent underline-offset-4 hover:underline">
          Ver a carteira
        </Link>
      </p>
    );
  }
  if (desfeita === "erro") {
    return (
      <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
        Não foi possível desfazer a importação. Atualize a página e tente de novo.
      </p>
    );
  }
  if (desfeita && /^\d+$/.test(desfeita)) {
    return (
      <p className="rounded-lg border border-pos/40 bg-pos/10 px-4 py-3" role="status">
        Importação desfeita: {desfeita} {desfeita === "1" ? "provento apagado" : "proventos apagados"}, com as receitas ligadas.
      </p>
    );
  }
  return null;
}

async function Historico() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase
    .from("importacoes")
    .select("id, arquivo, quantidade, criado_em, desfeita_em")
    .eq("origem", "proventos_b3")
    .order("criado_em", { ascending: false })
    .limit(20);
  if (!data || data.length === 0) return <p className="text-sm text-muted">Nenhuma importação de proventos ainda.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {data.map((i) => (
        <li
          key={i.id}
          className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="min-w-0">
            <span className="block truncate font-semibold">{i.arquivo}</span>
            <span className="block text-sm text-muted">
              {quando(i.criado_em)} · {i.quantidade} {i.quantidade === 1 ? "provento" : "proventos"}
              {i.desfeita_em ? ` · desfeita em ${quando(i.desfeita_em)}` : ""}
            </span>
          </span>
          {!i.desfeita_em && <DesfazerProventos id={i.id} quantidade={i.quantidade} />}
        </li>
      ))}
    </ul>
  );
}

export default function PaginaImportarProventos({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href="/patrimonio/investimentos" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
        ← Investimentos
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Importar proventos da B3</h1>
        <p className="text-muted">
          Traga os dividendos, juros sobre capital próprio (JCP) e rendimentos de FII que você recebeu, direto da planilha da
          B3. Cada um entra no histórico do ativo e como receita em Lançamentos.
        </p>
      </div>
      <details className="rounded-xl border border-line bg-surface p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Como baixar a planilha na B3</summary>
        <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
          <li>
            Entre na Área do Investidor (investidor.b3.com.br) com a sua conta gov.br ou o seu login da B3.
          </li>
          <li>Vá em Extratos → Movimentação e escolha o período (até um ano por vez).</li>
          <li>Baixe em Excel e envie o arquivo aqui, sem abrir e salvar por cima.</li>
        </ol>
        <p className="mt-2 text-muted">
          Pode enviar períodos que se sobrepõem: o que já estiver registrado (mesmo ativo, data, tipo e valor) fica como está.
        </p>
      </details>
      <Suspense fallback={null}>
        <Avisos searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Conteudo />
      </Suspense>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold">Importações anteriores</h2>
        <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
          <Historico />
        </Suspense>
      </section>
    </div>
  );
}
