import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { contaNaData, nomeDoTipo, type Especie } from "@/lib/patrimonio";
import { createClient } from "@/lib/supabase/server";
import { apagarValor } from "../../acoes";
import { ExcluirItem, FormItem, FormValor } from "../../form-item";

export const metadata: Metadata = { title: "Patrimônio · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ especie: string; id: string }>;
type Registro = { id: string; data: string; valor: number };

async function Detalhe({ params }: { params: Parametros }) {
  await connection();
  const { especie: segmento, id } = await params;
  if (segmento !== "bens" && segmento !== "dividas") notFound();
  const especie: Especie = segmento === "bens" ? "bem" : "divida";
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();

  let item: { id: string; nome: string; tipo: string; observacao: string | null; dataFim: string | null; bemId?: string | null } | null = null;
  let historico: Registro[] = [];
  let bens: { id: string; nome: string }[] = [];
  let dividasLigadas: { id: string; nome: string }[] = [];

  if (especie === "bem") {
    const { data } = await supabase.from("bens").select("id, nome, tipo, observacao, data_saida").eq("id", id).maybeSingle();
    if (data) {
      item = { id: data.id, nome: data.nome, tipo: data.tipo, observacao: data.observacao, dataFim: data.data_saida };
      const [h, d] = await Promise.all([
        supabase.from("avaliacoes_bens").select("id, data, valor").eq("bem_id", id).order("data", { ascending: false }),
        supabase.from("dividas").select("id, nome").eq("bem_id", id).order("nome"),
      ]);
      historico = (h.data ?? []).map((r) => ({ id: r.id, data: r.data, valor: Number(r.valor) }));
      dividasLigadas = d.data ?? [];
    }
  } else {
    const { data } = await supabase.from("dividas").select("id, nome, tipo, observacao, data_quitacao, bem_id").eq("id", id).maybeSingle();
    if (data) {
      item = { id: data.id, nome: data.nome, tipo: data.tipo, observacao: data.observacao, dataFim: data.data_quitacao, bemId: data.bem_id };
      const [h, b] = await Promise.all([
        supabase.from("saldos_dividas").select("id, data, saldo").eq("divida_id", id).order("data", { ascending: false }),
        supabase.from("bens").select("id, nome").order("nome"),
      ]);
      historico = (h.data ?? []).map((r) => ({ id: r.id, data: r.data, valor: Number(r.saldo) }));
      bens = b.data ?? [];
    }
  }
  // A proteção por usuário faz o item de outra pessoa simplesmente não aparecer.
  if (!item) notFound();

  const atual = historico[0];
  const ativo = contaNaData(item.dataFim, hoje);
  const bemLigado = item.bemId ? bens.find((b) => b.id === item.bemId) : undefined;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          {especie === "bem" ? "Bem" : "Dívida"} · {nomeDoTipo(item.tipo)}
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{item.nome}</h1>
        <p className="text-lg">
          <span className={`font-semibold tabular-nums ${especie === "divida" ? "text-neg" : ""}`}>
            {atual ? `${especie === "divida" ? "− " : ""}${formatarMoeda(atual.valor)}` : "Sem valor"}
          </span>
          {atual && <span className="text-sm text-muted"> em {formatarData(atual.data)}</span>}
        </p>
        {!ativo && (
          <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm" role="status">
            {especie === "bem" ? "Saiu do patrimônio" : "Quitada"} em {formatarData(item.dataFim!)}: não conta mais no
            total, mas aparece nos meses anteriores do gráfico.
          </p>
        )}
        {bemLigado && (
          <p className="text-sm text-muted">
            Ligada ao bem <Link href={`/patrimonio/bens/${bemLigado.id}`} className="font-semibold text-accent underline-offset-4 hover:underline">{bemLigado.nome}</Link>
          </p>
        )}
        {dividasLigadas.length > 0 && (
          <p className="text-sm text-muted">
            Dívida ligada:{" "}
            {dividasLigadas.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ", "}
                <Link href={`/patrimonio/dividas/${d.id}`} className="font-semibold text-accent underline-offset-4 hover:underline">{d.nome}</Link>
              </span>
            ))}
          </p>
        )}
      </div>

      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-bold">{especie === "bem" ? "Atualizar o valor" : "Atualizar o saldo devedor"}</h2>
        <FormValor especie={especie} id={item.id} hoje={hoje} />
        <div className="border-t border-line pt-3">
          <h3 className="mb-2 text-sm font-semibold">Histórico</h3>
          <ul className="flex flex-col">
            {historico.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 border-t border-line py-2 first:border-t-0">
                <span className="text-sm tabular-nums">{formatarData(r.data)}</span>
                <span className="ml-auto font-semibold tabular-nums">{formatarMoeda(r.valor)}</span>
                {historico.length > 1 && (
                  <form action={apagarValor.bind(null, especie, item.id, r.id)}>
                    <button
                      type="submit"
                      aria-label={`Apagar o valor de ${formatarData(r.data)}`}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:text-neg"
                    >
                      ✕
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold">Dados {especie === "bem" ? "do bem" : "da dívida"}</h2>
        <FormItem
          especie={especie}
          hoje={hoje}
          bens={bens}
          inicial={{ id: item.id, nome: item.nome, tipo: item.tipo, observacao: item.observacao, dataFim: item.dataFim, bemId: item.bemId }}
        />
      </section>
      <ExcluirItem especie={especie} id={item.id} />
    </div>
  );
}

export default function PaginaItem({ params }: { params: Parametros }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Link href="/patrimonio" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
        ← Patrimônio
      </Link>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Detalhe params={params} />
      </Suspense>
    </div>
  );
}
