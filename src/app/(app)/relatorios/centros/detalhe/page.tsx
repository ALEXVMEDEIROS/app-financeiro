import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Valor } from "@/components/ui/valor";
import { formatarData, intervaloDoMes, nomeDoMes } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { lerVisao } from "@/lib/visao";

export const metadata: Metadata = { title: "Lançamentos do centro de custo · Sobra Vida", robots: { index: false } };

// Os lançamentos que formam um valor do relatório por centro de custo.
// Segue as mesmas regras da função resultado_por_centro.

type Parametros = Promise<{ ano?: string; mes?: string; visao?: string; natureza?: string; centro?: string; empresa?: string }>;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function Detalhe({ searchParams }: { searchParams: Parametros }) {
  await connection();
  const p = await searchParams;
  const ano = Number(p.ano);
  const mes = Number(p.mes);
  const centro = p.centro ?? "";
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || !Number.isInteger(mes) || mes < 1 || mes > 12 || !(centro === "sem" || UUID.test(centro))) {
    return <p className="text-muted">Endereço incompleto. Volte ao relatório e toque num valor.</p>;
  }
  const visao = p.visao === "previsto" ? "previsto" : "caixa";
  const natureza = p.natureza === "receita" ? "receita" : "despesa";
  const mesIso = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const { inicio, fim } = intervaloDoMes(mesIso);
  const campoData = visao === "caixa" ? "data_pagamento" : "data_vencimento";

  const supabase = await createClient();
  const dono = await lerVisao(supabase, p.empresa);
  const consulta = supabase
    .from("lancamentos")
    .select("id, valor, juros, multa, desconto, data_vencimento, data_pagamento, observacao, parcela_num, parcela_total, conta_id, misturado, dono_empresa_id, categorias(nome), pessoas(nome)")
    .eq("tipo", natureza)
    .gte(campoData, inicio)
    .lte(campoData, fim)
    .order(campoData);
  const [lancs, contas, cadastro] = await Promise.all([
    centro === "sem" ? consulta.is("centro_custo_id", null) : consulta.eq("centro_custo_id", centro),
    supabase.from("contas_financeiras").select("id, empresa_id"),
    centro === "sem" ? null : supabase.from("centros_custo").select("nome").eq("id", centro).maybeSingle(),
  ]);

  const q = new URLSearchParams({ ano: String(ano), mes: String(mes) });
  if (visao === "previsto") q.set("visao", visao);
  if (dono.empresa) q.set("empresa", dono.empresa.id);
  const relatorio = `/relatorios/centros?${q}`;
  const aqui = `/relatorios/centros/detalhe?${q}&natureza=${natureza}&centro=${centro}`;
  if (lancs.error || contas.error) {
    return (
      <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
        Não foi possível abrir os lançamentos agora. Atualize a página em alguns instantes.
      </p>
    );
  }

  const empresaDaConta = new Map(contas.data.map((c) => [c.id, c.empresa_id]));
  const itens = lancs.data
    .filter((l) => (l.misturado ? l.dono_empresa_id : (empresaDaConta.get(l.conta_id ?? "") ?? null)) === (dono.empresa?.id ?? null))
    .map((l) => ({
      id: l.id,
      data: (visao === "caixa" ? l.data_pagamento : l.data_vencimento) as string,
      titulo: `${l.categorias?.nome ?? "Sem categoria"}${l.parcela_num ? ` · ${l.parcela_num}/${l.parcela_total}` : ""}`,
      detalhe: [l.pessoas?.nome, l.observacao].filter(Boolean).join(" · "),
      valor: l.data_pagamento ? Number(l.valor) - Number(l.desconto) + Number(l.juros) + Number(l.multa) : Number(l.valor),
    }));
  const total = itens.reduce((s, x) => s + Math.round(x.valor * 100), 0) / 100;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-muted first-letter:uppercase">
          {nomeDoMes(mesIso)} · {visao === "caixa" ? "realizado (pela data do pagamento)" : "previsto (pelo vencimento)"}
        </p>
        <h2 className="font-display text-2xl font-bold">
          {centro === "sem" ? "Sem centro de custo" : (cadastro?.data?.nome ?? "Centro de custo")}
          <span className="text-base font-normal text-muted"> · {natureza === "receita" ? "receitas" : "despesas"}</span>
        </h2>
        <Valor valor={total} tipo={natureza} className="font-display text-3xl" />
      </div>
      {itens.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-muted">Nenhum lançamento neste valor.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {itens.map((x) => (
            <li key={x.id}>
              <Link
                href={`/lancamentos/${x.id}?voltar=${encodeURIComponent(aqui)}`}
                className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-bg"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{x.titulo}</span>
                  <span className="block truncate text-sm text-muted">
                    {formatarData(x.data).slice(0, 5)}
                    {x.detalhe && ` · ${x.detalhe}`}
                  </span>
                </span>
                <Valor valor={x.valor} tipo={natureza} className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href={relatorio} className="inline-flex min-h-11 items-center font-semibold text-accent">
        ← Voltar ao relatório
      </Link>
    </div>
  );
}

export default function PaginaDetalheCentro({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Lançamentos do centro</h1>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Detalhe searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
