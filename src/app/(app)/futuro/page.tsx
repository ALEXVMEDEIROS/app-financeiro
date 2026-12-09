import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { hojeEmSaoPaulo, somarMeses } from "@/lib/datas";
import { comRendaFixa, serieDoPatrimonio } from "@/lib/patrimonio";
import { serieDeMeses, ultimosMeses, type LinhaResultado } from "@/lib/relatorios";
import { carregarRendaFixa } from "@/lib/renda-fixa-servidor";
import { createClient } from "@/lib/supabase/server";
import { Calculadora, type DadosDoApp } from "./calculadora";

// "Pensando no futuro" (R18, etapa 1): quanto preciso juntar para viver de renda.
// O app já preenche o que a pessoa tem investido e quanto sobra por mês; o resto é dela.

export const metadata: Metadata = { title: "Pensando no futuro · Sobra Vida", robots: { index: false } };

async function carregarDados(hoje: string): Promise<DadosDoApp> {
  const supabase = await createClient();
  const meses = ultimosMeses(somarMeses(hoje, -1), 6);
  const anos = [...new Set(meses.map((m) => m.ano))];
  const [patrimonioR, saldosR, contasR, ...resultados] = await Promise.all([
    supabase.rpc("patrimonio_mensal", { p_meses: 1, p_hoje: hoje }),
    supabase.rpc("saldos_contas", { p_data_atual: hoje, p_data_prevista: hoje }),
    supabase.from("contas_financeiras").select("id, exclusiva_investimento, fora_do_saldo"),
    ...anos.map((ano) => supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "caixa" })),
  ]);

  // Investimentos de hoje: carteira (ações, FII, ETF) + renda fixa.
  const bruta = serieDoPatrimonio(patrimonioR.data ?? []);
  const rendaFixa = await carregarRendaFixa(supabase, bruta.map((m) => m.data), hoje);
  const investimentos = bruta.length ? comRendaFixa(bruta, rendaFixa.total).at(-1)!.investimentos : 0;

  // Contas de investimento (corretora) e reservas, fora a conta exclusiva de um investimento.
  const marcas = new Map((contasR.data ?? []).map((c) => [c.id, c]));
  const soma = (f: (c: { tipo: string; conta_id: string }) => boolean) =>
    Math.round(
      (saldosR.data ?? [])
        .filter((c) => c.ativa && !marcas.get(c.conta_id)?.exclusiva_investimento && f(c))
        .reduce((s, c) => s + Math.round(Number(c.saldo_atual) * 100), 0),
    ) / 100;
  const contasInvestimento = soma((c) => c.tipo === "corretora");
  const reservas = soma((c) => c.tipo !== "corretora" && Boolean(marcas.get(c.conta_id)?.fora_do_saldo));

  // Sobra média dos últimos 6 meses completos (visão caixa), só dos meses com movimento.
  const porAno = Object.fromEntries(anos.map((ano, i) => [ano, (resultados[i].data ?? []) as LinhaResultado[]]));
  const comMovimento = serieDeMeses(meses, porAno).filter((m) => m.receitas > 0 || m.despesas > 0);
  const n = comMovimento.length;
  const sobraMedia = n ? Math.round(comMovimento.reduce((s, m) => s + Math.round(m.resultado * 100), 0) / n) / 100 : 0;

  return { investimentos, contasInvestimento, reservas, sobraMedia, mesesDaSobra: n };
}

async function Conteudo() {
  await connection();
  const hoje = hojeEmSaoPaulo();
  return <Calculadora dados={await carregarDados(hoje)} />;
}

export default function PaginaFuturo() {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Pensando no futuro</h1>
        <p className="text-muted">
          Quanto você precisa juntar para viver de renda, e quanto guardar por mês para chegar lá. É uma conta para você
          planejar, com as premissas à vista: o resultado real pode ser bem diferente.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted">Carregando os seus investimentos e a sua sobra…</p>}>
        <Conteudo />
      </Suspense>
      <p className="text-xs text-muted">
        O Sobra Vida não recomenda produtos nem investimentos. Para escolher onde aplicar, procure um profissional
        habilitado. Veja também os seus{" "}
        <Link href="/patrimonio/investimentos" className="font-semibold text-accent underline-offset-4 hover:underline">
          investimentos
        </Link>
        .
      </p>
    </div>
  );
}
