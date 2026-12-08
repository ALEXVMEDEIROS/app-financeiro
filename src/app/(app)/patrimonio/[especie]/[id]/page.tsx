import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { QuadroJurosContrato } from "@/app/(app)/credito-consciente/quadro-juros";
import { analisarDivida, type DividaParaAnalise } from "@/lib/credito-servidor";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { contaNaData, nomeDoTipo, type Especie } from "@/lib/patrimonio";
import { createClient } from "@/lib/supabase/server";
import { apagarValor } from "../../acoes";
import { ExcluirItem, FormItem, FormValor, type DadosItem } from "../../form-item";
import { carregarOpcoesPrestacoes, type OpcoesPrestacoes } from "../../opcoes-prestacoes";

export const metadata: Metadata = { title: "Patrimônio · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ especie: string; id: string }>;
type Busca = Promise<{ criadas?: string }>;
type Prestacao = { id: string; parcela_num: number | null; data_vencimento: string; data_pagamento: string | null; valor: number; juros: number };
type Registro = { id: string; data: string; valor: number };

/** "Meus juros estão justos?" (R23): consulta o Banco Central à parte, para não atrasar a tela. */
async function JurosDoContrato({ divida }: { divida: DividaParaAnalise }) {
  const analise = await analisarDivida(divida);
  if (!analise) return null;
  return <QuadroJurosContrato analise={analise} />;
}

async function Detalhe({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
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
  let prestacoes: DadosItem["prestacoes"] = null;
  let listaPrestacoes: Prestacao[] = [];
  let opcoes: OpcoesPrestacoes | undefined;
  let saldoHoje: number | null = null;
  let paraAnalise: DividaParaAnalise | null = null;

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
    const { data } = await supabase
      .from("dividas")
      .select("id, nome, tipo, observacao, data_quitacao, bem_id, prestacoes_total, prestacao_inicial, valor_prestacao, primeiro_vencimento, conta_id, categoria_id, valor_divida, tipo_credito, data_contrato, taxa_contrato, taxa_contrato_periodo")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      item = { id: data.id, nome: data.nome, tipo: data.tipo, observacao: data.observacao, dataFim: data.data_quitacao, bemId: data.bem_id };
      if (data.prestacoes_total && data.prestacao_inicial && data.valor_prestacao && data.primeiro_vencimento && data.conta_id && data.categoria_id) {
        prestacoes = {
          valorDivida: data.valor_divida == null ? null : Number(data.valor_divida),
          total: data.prestacoes_total,
          inicial: data.prestacao_inicial,
          valor: Number(data.valor_prestacao),
          vencimento: data.primeiro_vencimento,
          contaId: data.conta_id,
          categoriaId: data.categoria_id,
          tipoCredito: data.tipo_credito,
          dataContrato: data.data_contrato,
          taxaContrato: data.taxa_contrato == null ? null : Number(data.taxa_contrato),
          taxaContratoPeriodo: data.taxa_contrato_periodo,
        };
        paraAnalise = data;
      }
      const [h, b, s, l, o] = await Promise.all([
        supabase.from("saldos_dividas").select("id, data, saldo").eq("divida_id", id).order("data", { ascending: false }),
        supabase.from("bens").select("id, nome").order("nome"),
        supabase.rpc("saldo_divida_na_data", { p_divida: id, p_data: hoje }),
        prestacoes
          ? supabase.from("lancamentos").select("id, parcela_num, data_vencimento, data_pagamento, valor, juros_embutidos").eq("divida_id", id).order("parcela_num")
          : Promise.resolve({ data: [] }),
        prestacoes ? carregarOpcoesPrestacoes(supabase) : Promise.resolve(undefined),
      ]);
      historico = (h.data ?? []).map((r) => ({ id: r.id, data: r.data, valor: Number(r.saldo) }));
      bens = b.data ?? [];
      saldoHoje = s.data == null ? null : Number(s.data);
      listaPrestacoes = (l.data ?? []).map((p) => ({
        id: p.id,
        parcela_num: p.parcela_num,
        data_vencimento: p.data_vencimento,
        data_pagamento: p.data_pagamento,
        valor: Number(p.valor),
        juros: Number(p.juros_embutidos),
      }));
      opcoes = o;
    }
  }
  // A proteção por usuário faz o item de outra pessoa simplesmente não aparecer.
  if (!item) notFound();

  const ultimoRegistro = historico.find((r) => r.data <= hoje);
  const atual = especie === "divida" && saldoHoje != null && ultimoRegistro ? { data: hoje, valor: saldoHoje } : historico[0];
  const { criadas } = await searchParams;
  const pagas = listaPrestacoes.filter((p) => p.data_pagamento);
  const proxima = listaPrestacoes.find((p) => !p.data_pagamento);
  const somaCent = (ps: Prestacao[]) => ps.reduce((s, p) => s + Math.round(p.juros * 100), 0) / 100;
  const jurosPagos = somaCent(pagas);
  const jurosAPagar = somaCent(listaPrestacoes.filter((p) => !p.data_pagamento));
  const somaContrato = prestacoes ? (prestacoes.total * Math.round(prestacoes.valor * 100)) / 100 : 0;
  const jurosContrato = prestacoes?.valorDivida != null ? Math.max(0, Math.round(somaContrato * 100) - Math.round(prestacoes.valorDivida * 100)) / 100 : null;
  const voltarAqui = encodeURIComponent(`/patrimonio/dividas/${item.id}`);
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

      {criadas && Number(criadas) > 0 && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm" role="status">
          Dívida cadastrada. {criadas} prestações foram criadas em Lançamentos, em aberto: é só marcar cada uma como paga.
        </p>
      )}

      {prestacoes && (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Prestações">
          <h2 className="font-display text-lg font-bold">Prestações</h2>
          <p className="text-sm">
            <strong>{pagas.length}</strong> de {listaPrestacoes.length} pagas no app · {formatarMoeda(prestacoes.valor)} cada · contrato de{" "}
            {prestacoes.total}
          </p>
          {jurosContrato != null ? (
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-bg px-3 py-2 text-sm">
              <dt>Soma das {prestacoes.total} prestações</dt>
              <dd className="text-right tabular-nums">{formatarMoeda(somaContrato)}</dd>
              <dt>Valor da dívida</dt>
              <dd className="text-right tabular-nums">− {formatarMoeda(prestacoes.valorDivida!)}</dd>
              <dt className="font-semibold">Juros (custo da dívida)</dt>
              <dd className="text-right font-semibold tabular-nums text-neg">{formatarMoeda(jurosContrato)}</dd>
              <dt className="text-muted">Juros já pagos no app</dt>
              <dd className="text-right tabular-nums text-muted">{formatarMoeda(jurosPagos)}</dd>
              <dt className="text-muted">Juros a pagar (prestações em aberto)</dt>
              <dd className="text-right tabular-nums text-muted">{formatarMoeda(jurosAPagar)}</dd>
            </dl>
          ) : (
            <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm">
              Informe o <strong>valor da dívida</strong> em “Dados da dívida”, abaixo, para o app calcular os juros de cada prestação.
            </p>
          )}
          {proxima ? (
            <p className="text-sm">
              Próxima: <strong>{proxima.parcela_num}/{prestacoes.total}</strong> em {formatarData(proxima.data_vencimento)}
              {proxima.data_vencimento < hoje && <span className="font-semibold text-neg"> (atrasada)</span>} ·{" "}
              <Link href={`/lancamentos/${proxima.id}?voltar=${voltarAqui}`} className="font-semibold text-accent underline-offset-4 hover:underline">
                abrir para pagar
              </Link>
            </p>
          ) : (
            <p className="text-sm text-muted">Nenhuma prestação em aberto.</p>
          )}
          {listaPrestacoes.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-accent">Ver todas</summary>
              <ul className="mt-2 flex max-h-80 flex-col overflow-y-auto">
                {listaPrestacoes.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-t border-line py-2 first:border-t-0">
                    <Link href={`/lancamentos/${p.id}?voltar=${voltarAqui}`} className="tabular-nums text-accent underline-offset-4 hover:underline">
                      {p.parcela_num}/{prestacoes.total}
                    </Link>
                    <span className="tabular-nums">{formatarData(p.data_vencimento)}</span>
                    <span className="ml-auto text-right tabular-nums">
                      {formatarMoeda(p.valor)}
                      {p.juros > 0 && <span className="block text-xs text-muted">juros {formatarMoeda(p.juros)}</span>}
                    </span>
                    <span className={`w-20 text-right text-xs font-semibold ${p.data_pagamento ? "text-pos" : p.data_vencimento < hoje ? "text-neg" : "text-muted"}`}>
                      {p.data_pagamento ? "paga" : p.data_vencimento < hoje ? "atrasada" : "em aberto"}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {paraAnalise && (
        <section id="juros-do-contrato" className="flex scroll-mt-20 flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Meus juros estão justos?">
          <h2 className="font-display text-lg font-bold">Meus juros estão justos?</h2>
          <Suspense fallback={<p className="text-sm text-muted">Consultando a média do Banco Central…</p>}>
            <JurosDoContrato divida={paraAnalise} />
          </Suspense>
        </section>
      )}

      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-bold">{prestacoes ? "Corrigir o saldo devedor" : especie === "bem" ? "Atualizar o valor" : "Atualizar o saldo devedor"}</h2>
        <FormValor especie={especie} id={item.id} hoje={hoje} prestacoes={Boolean(prestacoes)} />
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
          inicial={{ id: item.id, nome: item.nome, tipo: item.tipo, observacao: item.observacao, dataFim: item.dataFim, bemId: item.bemId, prestacoes }}
          opcoes={opcoes}
        />
      </section>
      <ExcluirItem especie={especie} id={item.id} />
    </div>
  );
}

export default function PaginaItem({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Link href="/patrimonio" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
        ← Patrimônio
      </Link>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Detalhe params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
