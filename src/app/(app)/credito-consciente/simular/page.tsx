import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { TIPOS_CREDITO } from "@/lib/credito";
import { hojeEmSaoPaulo, somarMeses } from "@/lib/datas";
import { serieDeMeses, ultimosMeses, type LinhaResultado } from "@/lib/relatorios";
import type { Orcamento } from "@/lib/simulador";
import { createClient } from "@/lib/supabase/server";
import { mediaDeMercado } from "@/lib/taxas-bcb";
import { SimuladorBolso, type MediasPorTipo } from "./simulador-bolso";

// "Cabe no meu bolso?" (R15): simulador de financiamento com a renda e a sobra do usuário.

export const metadata: Metadata = { title: "Cabe no meu bolso? · Sobra Vida", robots: { index: false } };

/** Médias dos últimos 6 meses completos (visão caixa) e prestações das dívidas em andamento. */
async function carregarOrcamento(hoje: string): Promise<Orcamento> {
  const supabase = await createClient();
  const meses = ultimosMeses(somarMeses(hoje, -1), 6);
  const anos = [...new Set(meses.map((m) => m.ano))];
  const [resultados, abertas] = await Promise.all([
    Promise.all(anos.map((ano) => supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "caixa" }))),
    supabase.from("lancamentos").select("divida_id").not("divida_id", "is", null).is("data_pagamento", null),
  ]);
  const porAno = Object.fromEntries(anos.map((ano, i) => [ano, (resultados[i].data ?? []) as LinhaResultado[]]));
  // Só meses com movimento: quem começou a usar o app há pouco não tem a média puxada para baixo.
  const comMovimento = serieDeMeses(meses, porAno).filter((m) => m.receitas > 0 || m.despesas > 0);
  const n = comMovimento.length;
  const media = (f: (m: (typeof comMovimento)[number]) => number) => (n ? Math.round(comMovimento.reduce((s, m) => s + Math.round(f(m) * 100), 0) / n) / 100 : 0);

  const ids = [...new Set((abertas.data ?? []).map((l) => l.divida_id!))];
  let prestacoesAtuais = 0;
  if (ids.length) {
    const { data } = await supabase.from("dividas").select("valor_prestacao").in("id", ids);
    prestacoesAtuais = (data ?? []).reduce((s, d) => s + Math.round(Number(d.valor_prestacao ?? 0) * 100), 0) / 100;
  }
  return { receitaMedia: media((m) => m.receitas), sobraMedia: media((m) => m.resultado), meses: n, prestacoesAtuais };
}

async function Simulador() {
  await connection();
  const hoje = hojeEmSaoPaulo();
  const [orcamento, medias] = await Promise.all([
    carregarOrcamento(hoje),
    Promise.all(TIPOS_CREDITO.map(async (t) => [t.valor, await mediaDeMercado(t.serie, hoje)] as const)),
  ]);
  const mediasPorTipo: MediasPorTipo = Object.fromEntries(medias.filter(([, m]) => m).map(([t, m]) => [t, { taxaAa: m!.taxaAa, mes: m!.mes }]));
  return <SimuladorBolso hoje={hoje} orcamento={orcamento} medias={mediasPorTipo} />;
}

export default function PaginaSimular() {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link href="/credito-consciente" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
        ← Crédito consciente
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Cabe no meu bolso?</h1>
        <p className="text-muted">
          Simule um financiamento ou empréstimo antes de assinar e veja quanto ele custa e quanto pesa no seu mês.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted">Carregando a sua renda e as médias do Banco Central…</p>}>
        <Simulador />
      </Suspense>
    </div>
  );
}
