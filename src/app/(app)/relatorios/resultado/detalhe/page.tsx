import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Ajuda } from "@/components/ui/ajuda";
import { Valor } from "@/components/ui/valor";
import { formatarData, intervaloDoMes, nomeDoMes } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";
import { lerVisao } from "@/lib/visao";
import { ladosDaMistura, nomeDoAcerto } from "@/lib/empresas";

export const metadata: Metadata = { title: "Detalhe do resultado · Sobra Vida", robots: { index: false } };

// Os lançamentos que formam um valor do Resultado do ano (sessão 12 da F3).
// Segue as mesmas regras da função resultado_mensal: caixa pela data do
// pagamento, previsto pelo vencimento; juros e multas vão para a linha própria.

type Parametros = Promise<{
  ano?: string;
  mes?: string;
  visao?: string;
  natureza?: string;
  grupo?: string;
  categoria?: string;
  empresa?: string;
}>;

/**
 * Transferências entre a pessoa e as empresas (R24): mesmo grupo e rótulo da função
 * resultado_mensal. visao = empresa da visão (null = pessoal); de/para = empresa de cada conta.
 */
function rotuloRetirada(
  visao: string | null,
  natureza: "receita" | "despesa",
  de: string | null,
  para: string | null,
  tipo: string | null,
  nomeEmpresa: (id: string | null) => string,
  mistura = false,
) {
  const tipoRotulo = nomeDoAcerto(tipo, mistura);
  const marcado = mistura || Boolean(tipo);
  const outra = nomeEmpresa(natureza === "despesa" ? para : de);
  if (visao === null && natureza === "receita") return { grupo: "Recebido das empresas", categoria: `${tipoRotulo} · ${outra || "empresa"}` };
  if (visao === null && marcado) return { grupo: "Enviado às empresas", categoria: `${tipoRotulo} · ${outra || "empresa"}` };
  if (visao === null) return { grupo: "Enviado às empresas", categoria: `Dinheiro posto em ${outra || "empresa"}` };
  if (natureza === "despesa" && para === null) return { grupo: "Retiradas do sócio", categoria: tipoRotulo };
  if (natureza === "receita" && de === null)
    return { grupo: "Dinheiro posto pelo sócio", categoria: marcado ? tipoRotulo : "Aportes e empréstimos do sócio" };
  if (natureza === "despesa") return { grupo: "Enviado a outras empresas", categoria: `Para ${outra || "outra empresa"}` };
  return { grupo: "Recebido de outras empresas", categoria: `De ${outra || "outra empresa"}` };
}

const ALVO = { despesa: "juros e multas por atraso", receita: "juros e multas recebidos" } as const;
const ROTULO_ALVO = { despesa: "Juros e multas por atraso", receita: "Juros e multas recebidos" } as const;
const GRUPO_SEM_ALVO = { despesa: "Despesas financeiras", receita: "Outras receitas" } as const;
// Juros contidos nas prestações de dívidas (R22), em linha própria.
const ROTULO_JUROS_DIVIDA = "Juros de financiamentos e empréstimos";

const norm = (t: string) => t.trim().toLowerCase();

async function Detalhe({ searchParams }: { searchParams: Parametros }) {
  await connection();
  const p = await searchParams;
  const ano = Number(p.ano);
  const mes = Number(p.mes);
  const visao = p.visao === "previsto" ? "previsto" : "caixa";
  const natureza = p.natureza === "receita" ? "receita" : "despesa";
  const grupo = p.grupo ?? "";
  const categoria = p.categoria;
  const empresaParam = p.empresa ? `&empresa=${encodeURIComponent(p.empresa)}` : "";
  const voltar = `/relatorios/resultado?ano=${ano}${visao === "previsto" ? "&visao=previsto" : ""}${empresaParam}`;

  if (!Number.isInteger(ano) || !Number.isInteger(mes) || mes < 1 || mes > 12 || !grupo) {
    return <p className="text-muted">Endereço incompleto. Volte ao relatório e toque num valor.</p>;
  }

  const mesIso = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const { inicio, fim } = intervaloDoMes(mesIso);
  const campoData = visao === "caixa" ? "data_pagamento" : "data_vencimento";

  const supabase = await createClient();
  // De quem são os números (R24): só os lançamentos das contas da visão.
  const dono = await lerVisao(supabase, p.empresa);
  const [cats, grupos, lancsTodos, transf, contasDono, empresasR, mistos] = await Promise.all([
    supabase.from("categorias").select("id, nome, ativa, criado_em, grupo_id"),
    supabase.from("grupos").select("id, nome, natureza, ativo"),
    supabase
      .from("lancamentos")
      .select("id, valor, juros, multa, desconto, data_vencimento, data_pagamento, categoria_id, pessoa_id, observacao, parcela_num, parcela_total, juros_embutidos, conta_id, misturado, dono_empresa_id")
      .eq("tipo", natureza)
      .gte(campoData, inicio)
      .lte(campoData, fim)
      .order(campoData),
    supabase
      .from("lancamentos")
      .select("id, valor, data_vencimento, data_pagamento, conta_id, conta_destino_id, tipo_retirada, observacao, investimento_imovel, imoveis_venda!lancamentos_imovel_fkey(nome, empresa_id)")
      .eq("tipo", "transferencia")
      .gte(campoData, inicio)
      .lte(campoData, fim)
      .order(campoData),
    supabase.from("contas_financeiras").select("id, nome, empresa_id"),
    supabase.from("empresas").select("id, nome"),
    // Mistura (R24, etapa 3): receitas e despesas de um dono na conta de outro.
    supabase
      .from("lancamentos")
      .select("id, tipo, valor, juros, multa, desconto, data_vencimento, data_pagamento, conta_id, dono_empresa_id, tipo_retirada, observacao")
      .eq("misturado", true)
      .gte(campoData, inicio)
      .lte(campoData, fim)
      .order(campoData),
  ]);
  const empresaDaConta = new Map((contasDono.data ?? []).map((c) => [c.id, c.empresa_id]));
  const nomeConta = new Map((contasDono.data ?? []).map((c) => [c.id, c.nome]));
  const nomeEmpresa = (id: string | null) => (id && empresasR.data?.find((e) => e.id === id)?.nome) || "";
  const visaoId = dono.empresa?.id ?? null;
  // De quem são os números (R24): o dono do lançamento é o da conta, ou o informado na mistura.
  const lancs = {
    data: (lancsTodos.data ?? []).filter(
      (l) => (l.misturado ? l.dono_empresa_id : (empresaDaConta.get(l.conta_id ?? "") ?? null)) === visaoId,
    ),
  };

  type Cat = { id: string; nome: string; grupo: string };
  const gruposPorId = new Map((grupos.data ?? []).map((g) => [g.id, g]));
  const listaCats: (Cat & { natureza: string; ativa: boolean; grupoAtivo: boolean; criado: string })[] = (cats.data ?? []).flatMap((c) => {
    const g = gruposPorId.get(c.grupo_id);
    return g ? [{ id: c.id, nome: c.nome, grupo: g.nome, natureza: g.natureza, ativa: c.ativa, grupoAtivo: g.ativo, criado: c.criado_em }] : [];
  });
  const porId = new Map(listaCats.map((c) => [c.id, c]));
  // Mesma escolha da função no banco: a categoria com o nome combinado, ativa primeiro.
  const alvo = listaCats
    .filter((c) => c.natureza === natureza && norm(c.nome) === ALVO[natureza])
    .sort((a, b) => Number(b.ativa) - Number(a.ativa) || Number(b.grupoAtivo) - Number(a.grupoAtivo) || a.criado.localeCompare(b.criado))[0];
  const alvoGrupo = alvo?.grupo ?? GRUPO_SEM_ALVO[natureza];
  const alvoCategoria = alvo?.nome ?? ROTULO_ALVO[natureza];
  const alvoDivida = listaCats
    .filter((c) => c.natureza === "despesa" && norm(c.nome) === norm(ROTULO_JUROS_DIVIDA))
    .sort((a, b) => Number(b.ativa) - Number(a.ativa) || Number(b.grupoAtivo) - Number(a.grupoAtivo) || a.criado.localeCompare(b.criado))[0];
  const dividaGrupo = alvoDivida?.grupo ?? GRUPO_SEM_ALVO.despesa;
  const dividaCategoria = alvoDivida?.nome ?? ROTULO_JUROS_DIVIDA;

  const idsPessoas = [...new Set((lancs.data ?? []).map((l) => l.pessoa_id).filter((x): x is string => Boolean(x)))];
  const pessoas = idsPessoas.length ? (await supabase.from("pessoas").select("id, nome").in("id", idsPessoas)).data ?? [] : [];
  const nomePessoa = (id: string | null) => (id && pessoas.find((x) => x.id === id)?.nome) || "";

  type Parte = { chave: string; id: string; data: string; titulo: string; detalhe: string; valor: number };
  const partes: Parte[] = [];
  for (const l of lancs.data ?? []) {
    const pago = l.data_pagamento !== null;
    const cat = l.categoria_id ? porId.get(l.categoria_id) : undefined;
    const data = (visao === "caixa" ? l.data_pagamento : l.data_vencimento) as string;
    const parcela = l.parcela_num ? ` · ${l.parcela_num}/${l.parcela_total}` : "";
    const jurosDivida = Number(l.juros_embutidos);
    const principal = (pago ? Number(l.valor) - Number(l.desconto) : Number(l.valor)) - jurosDivida;
    if (cat && cat.grupo === grupo && (!categoria || cat.nome === categoria) && principal !== 0) {
      partes.push({
        chave: `${l.id}-p`,
        id: l.id,
        data,
        titulo: cat.nome + parcela,
        detalhe: [nomePessoa(l.pessoa_id), l.observacao, pago && Number(l.desconto) > 0 ? `desconto de ${Number(l.desconto).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : ""]
          .filter(Boolean)
          .join(" · "),
        valor: principal,
      });
    }
    if (natureza === "despesa" && jurosDivida > 0 && dividaGrupo === grupo && (!categoria || dividaCategoria === categoria)) {
      partes.push({
        chave: `${l.id}-d`,
        id: l.id,
        data,
        titulo: dividaCategoria,
        detalhe: `juros da prestação${parcela}${l.observacao ? ` · ${l.observacao}` : ""}`,
        valor: jurosDivida,
      });
    }
    const encargos = pago ? Number(l.juros) + Number(l.multa) : 0;
    if (encargos > 0 && alvoGrupo === grupo && (!categoria || alvoCategoria === categoria)) {
      partes.push({
        chave: `${l.id}-e`,
        id: l.id,
        data,
        titulo: `${alvoCategoria}`,
        detalhe: `de ${cat?.nome ?? "lançamento"}${parcela}, venceu em ${formatarData(l.data_vencimento)}`,
        valor: encargos,
      });
    }
  }
  for (const l of transf.data ?? []) {
    // Investimento em imóvel: o lado sem conta é o imóvel, e vale o dono dele (excluído: o da conta).
    const donoDoLado = (conta: string | null, outra: string | null) =>
      conta ? (empresaDaConta.get(conta) ?? null) : l.imoveis_venda ? l.imoveis_venda.empresa_id : (empresaDaConta.get(outra ?? "") ?? null);
    const de = donoDoLado(l.conta_id, l.conta_destino_id);
    const para = donoDoLado(l.conta_destino_id, l.conta_id);
    const lado = (conta: string | null) => (conta ? nomeConta.get(conta) : l.imoveis_venda?.nome) ?? "";
    if (de === para) continue;
    const nat = de === visaoId ? "despesa" : para === visaoId ? "receita" : null;
    if (nat !== natureza) continue;
    const r = rotuloRetirada(visaoId, nat, de, para, l.tipo_retirada, nomeEmpresa);
    if (r.grupo !== grupo || (categoria && r.categoria !== categoria)) continue;
    partes.push({
      chave: `${l.id}-t`,
      id: l.id,
      data: (visao === "caixa" ? l.data_pagamento : l.data_vencimento) as string,
      titulo: r.categoria,
      detalhe: [`${lado(l.conta_id)} → ${lado(l.conta_destino_id)}`, l.observacao].filter(Boolean).join(" · "),
      valor: Number(l.valor),
    });
  }
  // Mistura: o que a conta de um pagou ou recebeu pelo outro vira transferência entre os dois.
  for (const l of mistos.data ?? []) {
    const daConta = empresaDaConta.get(l.conta_id ?? "") ?? null;
    const { de, para } = ladosDaMistura(l.tipo === "receita" ? "receita" : "despesa", daConta, l.dono_empresa_id);
    if (de === para) continue;
    const nat = de === visaoId ? "despesa" : para === visaoId ? "receita" : null;
    if (nat !== natureza) continue;
    const r = rotuloRetirada(visaoId, nat, de, para, l.tipo_retirada, nomeEmpresa, true);
    if (r.grupo !== grupo || (categoria && r.categoria !== categoria)) continue;
    const pago = l.data_pagamento !== null;
    partes.push({
      chave: `${l.id}-m`,
      id: l.id,
      data: (visao === "caixa" ? l.data_pagamento : l.data_vencimento) as string,
      titulo: r.categoria,
      detalhe: [`${l.tipo} paga na conta ${nomeConta.get(l.conta_id ?? "") ?? ""}`, l.observacao].filter(Boolean).join(" · "),
      valor: pago ? Number(l.valor) - Number(l.desconto) + Number(l.juros) + Number(l.multa) : Number(l.valor),
    });
  }
  const total = partes.reduce((s, x) => s + Math.round(x.valor * 100), 0) / 100;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-muted first-letter:uppercase">
          {nomeDoMes(mesIso)} · {visao === "caixa" ? "realizado (pela data do pagamento)" : "previsto (pelo vencimento)"}
        </p>
        <h2 className="font-display text-2xl font-bold">
          {categoria ?? grupo}
          {categoria && <span className="text-base font-normal text-muted"> · {grupo}</span>}
        </h2>
        <Valor valor={total} tipo={natureza} className="font-display text-3xl" />
      </div>
      {partes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-muted">Nenhum lançamento neste valor.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {partes.map((x) => (
            <li key={x.chave}>
              <Link
                href={`/lancamentos/${x.id}?voltar=${encodeURIComponent(`/relatorios/resultado/detalhe?ano=${ano}&mes=${mes}&visao=${visao}&natureza=${natureza}&grupo=${encodeURIComponent(grupo)}${categoria ? `&categoria=${encodeURIComponent(categoria)}` : ""}${empresaParam}`)}`}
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
      <Link href={voltar} className="inline-flex min-h-11 items-center font-semibold text-accent">
        ← Voltar ao resultado do ano
      </Link>
    </div>
  );
}

export default function PaginaDetalheResultado({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight">
        Detalhe do resultado
        <Ajuda titulo="Detalhe do resultado">
          Os lançamentos que formam o valor tocado no relatório. Juros e multas aparecem separados, com o
          lançamento de onde vieram. A soma é igual ao valor do relatório.
        </Ajuda>
      </h1>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Detalhe searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
