import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SeloDaEmpresa } from "@/components/de-quem";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { apurar, nomeDaEtapa } from "@/lib/imoveis-venda";
import { createClient } from "@/lib/supabase/server";
import { carregarCategoriasDeDespesa, carregarCategoriasDeReceita, carregarContas, carregarEmpresasDonas } from "../../dados";
import { apagarGasto, desfazerVenda } from "../acoes";
import { ExcluirImovel, FormGasto, FormImovel, FormVenda } from "../formularios";

export const metadata: Metadata = { title: "Imóvel para venda · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ id: string }>;
type Busca = Promise<{ salvo?: string; novo?: string; erro?: string; n?: string }>;

const AVISOS: Record<string, string> = {
  gasto: "Gasto registrado.",
  apagado: "Gasto apagado.",
  venda: "Venda registrada. Veja abaixo quanto você lucrou.",
  desfeita: "Venda desfeita. O imóvel voltou para os que estão em andamento.",
  imovel: "Imóvel alterado.",
};

const POR_PAGINA = 1000;
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const sinal = (n: number) => `${n > 0 ? "+ " : n < 0 ? "− " : ""}${formatarMoeda(Math.abs(n))}`;
const cor = (n: number) => (n > 0 ? "text-pos" : n < 0 ? "text-neg" : "");

async function carregarGastos(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  const consulta = (inicio: number) =>
    supabase
      .from("gastos_imoveis")
      .select("id, etapa, data, valor, descricao, lancamento_id, criado_em")
      .eq("imovel_id", id)
      .order("data", { ascending: false })
      .order("criado_em", { ascending: false })
      .order("id")
      .range(inicio, inicio + POR_PAGINA - 1);
  const gastos = [];
  for (let inicio = 0; ; inicio += POR_PAGINA) {
    const { data, error } = await consulta(inicio);
    if (error) throw new Error(`gastos_imoveis: ${error.code}`);
    gastos.push(...(data ?? []));
    if ((data ?? []).length < POR_PAGINA) return gastos;
  }
}

async function Detalhe({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  await connection();
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const { data: imovel } = await supabase
    .from("imoveis_venda")
    .select("id, nome, empresa_id, valor_previsto, observacao, data_venda, valor_venda, venda_lancamento_id")
    .eq("id", id)
    .maybeSingle();
  if (!imovel) notFound();
  const [gastos, contas, empresas, despesa, receita] = await Promise.all([
    carregarGastos(supabase, id),
    carregarContas(supabase),
    carregarEmpresasDonas(supabase),
    carregarCategoriasDeDespesa(supabase),
    carregarCategoriasDeReceita(supabase),
  ]);
  const a = apurar(gastos, imovel);

  // Primeiro as contas do dono do imóvel; as outras continuam possíveis (viram mistura).
  const deEmpresa = new Set(empresas.flatMap((e) => e.contas));
  const doDono = (conta: string) =>
    imovel.empresa_id ? Boolean(empresas.find((e) => e.id === imovel.empresa_id)?.contas.includes(conta)) : !deEmpresa.has(conta);
  const todas = contas[0]?.opcoes ?? [];
  const suas = todas.filter((o) => doDono(o.valor));
  const outras = todas.filter((o) => !doDono(o.valor));
  const nomeDono = empresas.find((e) => e.id === imovel.empresa_id)?.nome;
  const gruposDeContas = outras.length
    ? [
        { grupo: nomeDono ? `Contas da ${nomeDono}` : "Suas contas", opcoes: suas },
        { grupo: "Outras contas", opcoes: outras },
      ].filter((g) => g.opcoes.length)
    : [{ grupo: "", opcoes: suas }];
  // A conta e a categoria do último gasto lançado viram a sugestão do próximo.
  const ultima = gastos.find((g) => g.lancamento_id)?.lancamento_id;
  const { data: anterior } = ultima
    ? await supabase.from("lancamentos").select("conta_id, categoria_id").eq("id", ultima).maybeSingle()
    : { data: null };
  const comuns = { contas: gruposDeContas, contasDoDono: suas.map((o) => o.valor) };
  const contaSugerida = anterior?.conta_id ?? (suas.length === 1 ? suas[0].valor : undefined);

  const aviso = busca.erro ? null : busca.novo ? "Imóvel cadastrado. Agora registre os gastos, começando pelo terreno." : busca.salvo ? AVISOS[busca.salvo] : null;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {aviso && <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">{aviso}</p>}
      {busca.erro && (
        <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
          {busca.erro === "venda" ? "Não foi possível desfazer a venda agora." : "Não foi possível apagar esse gasto agora."} Tente de novo em alguns instantes.
        </p>
      )}
      <div className="flex flex-col gap-1">
        <Link href="/patrimonio/investimentos" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Investimentos
        </Link>
        <h1 className="break-words font-display text-3xl font-extrabold tracking-tight">{imovel.nome}</h1>
        <p className="text-sm text-muted">Imóvel para venda · {a.vendido ? `vendido em ${formatarData(imovel.data_venda!)}` : "em andamento"}</p>
        <SeloDaEmpresa empresa={empresas.find((e) => e.id === imovel.empresa_id)} />
        {imovel.observacao && <p className="whitespace-pre-line text-sm text-muted">{imovel.observacao}</p>}
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Resultado">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          {a.vendido ? (a.lucro! < 0 ? "Prejuízo na venda" : "Lucro na venda") : "Gasto até agora"}
          <Ajuda titulo={a.vendido ? "Lucro na venda" : "Gasto até agora"}>
            {a.vendido
              ? "O valor da venda menos todos os gastos registrados aqui, inclusive os lançados depois da venda, como corretagem e impostos. O retorno compara o lucro com o que foi gasto. É um controle seu: não apura o imposto da venda nem substitui a contabilidade."
              : "A soma de tudo o que você registrou neste imóvel. Enquanto não vende, ele vale o que custou; o lucro só aparece na venda."}
          </Ajuda>
        </p>
        <p className={`font-display text-3xl font-bold tabular-nums ${a.vendido ? cor(a.lucro!) : ""}`}>
          {a.vendido ? sinal(a.lucro!) : formatarMoeda(a.gasto)}
        </p>
        <dl className="grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:grid-cols-4 sm:gap-2">
          {(a.vendido
            ? [
                ["Venda", formatarMoeda(Number(imovel.valor_venda))],
                ["Total gasto", formatarMoeda(a.gasto)],
                ["Retorno sobre o gasto", a.retorno === null ? "—" : pct(a.retorno)],
                ["Do 1º gasto à venda", a.meses === null ? "—" : a.meses < 1 ? "menos de 1 mês" : a.meses === 1 ? "1 mês" : `${a.meses} meses`],
              ]
            : [
                ["Espera vender por", imovel.valor_previsto === null ? "—" : formatarMoeda(Number(imovel.valor_previsto))],
                ["Lucro previsto", a.lucroPrevisto === null ? "—" : sinal(a.lucroPrevisto)],
              ]
          ).map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline justify-between gap-3 sm:block">
              <dt className="text-xs text-muted">{rotulo}</dt>
              <dd className="font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
        {!a.vendido && a.lucroPrevisto !== null && (
          <p className="text-xs text-muted">Se vendesse hoje pelo valor esperado. Os gastos que ainda faltam diminuem esse lucro.</p>
        )}
        {a.vendido && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {imovel.venda_lancamento_id && <p className="text-xs text-muted">A venda foi lançada também como receita.</p>}
            <form action={desfazerVenda.bind(null, id)}>
              <button type="submit" className="min-h-11 text-sm font-semibold text-accent underline-offset-4 hover:underline">
                Desfazer a venda{imovel.venda_lancamento_id ? " e a receita dela" : ""}
              </button>
            </form>
          </div>
        )}
      </section>

      {a.porEtapa.length > 0 && (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Gastos por etapa">
          <h2 className="font-display text-lg font-bold">Onde o dinheiro foi</h2>
          <ul className="flex flex-col gap-3 text-sm">
            {a.porEtapa.map((e) => (
              <li key={e.etapa} className="flex flex-col gap-1">
                <span className="flex justify-between gap-3">
                  <span>{nomeDaEtapa(e.etapa)}</span>
                  <span className="shrink-0 tabular-nums">
                    <strong>{formatarMoeda(e.valor)}</strong> <span className="text-muted">{pct(e.percentual)}</span>
                  </span>
                </span>
                <span className="h-2 rounded-full bg-bg" aria-hidden="true">
                  <span className="block h-2 rounded-full bg-accent" style={{ width: `${Math.max(1, e.percentual)}%` }} />
                </span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatarMoeda(a.gasto)}</span>
            </li>
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Registrar gasto">
        <h2 className="font-display text-lg font-bold">Registrar gasto</h2>
        <FormGasto
          key={`gasto-${busca.n ?? ""}`}
          imovelId={id}
          hoje={hoje}
          opcoes={{ ...comuns, categorias: despesa.categorias, conta: contaSugerida, categoria: anterior?.categoria_id ?? undefined }}
        />
      </section>

      {!a.vendido && (
        <details className="rounded-xl border border-line bg-surface p-5">
          <summary className="cursor-pointer font-display text-lg font-bold">Vendi este imóvel</summary>
          <div className="pt-4">
            <FormVenda
              imovelId={id}
              hoje={hoje}
              previsto={imovel.valor_previsto === null ? null : Number(imovel.valor_previsto)}
              opcoes={{ ...comuns, categorias: receita.categorias, conta: contaSugerida }}
            />
          </div>
        </details>
      )}

      <section className="flex flex-col gap-3" aria-label="Gastos">
        <h2 className="border-b border-line pb-2 font-display text-lg font-bold">Gastos ({gastos.length})</h2>
        {gastos.length === 0 ? (
          <p className="text-sm text-muted">Nenhum gasto ainda.</p>
        ) : (
          <ul className="flex flex-col">
            {gastos.map((g) => (
              <li key={g.id} className="flex items-center gap-3 border-b border-line py-2 text-sm">
                <span className="w-20 shrink-0 tabular-nums text-muted">{formatarData(g.data)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{nomeDaEtapa(g.etapa)}</span>
                  {g.descricao && <span className="block truncate text-xs text-muted" title={g.descricao}>{g.descricao}</span>}
                  {g.lancamento_id && (
                    <Link href={`/lancamentos/${g.lancamento_id}`} className="block text-xs text-accent underline-offset-4 hover:underline">
                      ver em Lançamentos
                    </Link>
                  )}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatarMoeda(Number(g.valor))}</span>
                <form action={apagarGasto.bind(null, id, g.id)}>
                  <button
                    type="submit"
                    aria-label={`Apagar o gasto de ${formatarMoeda(Number(g.valor))} de ${formatarData(g.data)}${g.lancamento_id ? " e a despesa dele" : ""}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:text-neg"
                  >
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {gastos.some((g) => g.lancamento_id) && (
          <p className="text-xs text-muted">
            Ao apagar um gasto que foi para Lançamentos, a despesa sai de lá também. Para corrigir um valor, apague e registre de novo aqui:
            mudar só em Lançamentos não muda o gasto do imóvel.
          </p>
        )}
      </section>

      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer font-semibold">Editar imóvel</summary>
        <div className="mt-3 flex flex-col gap-4">
          <FormImovel
            inicial={{ ...imovel, valor_previsto: imovel.valor_previsto === null ? null : Number(imovel.valor_previsto) }}
            empresas={empresas}
          />
          <div>
            <ExcluirImovel id={id} nome={imovel.nome} />
          </div>
        </div>
      </details>
    </div>
  );
}

export default function PaginaImovel({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Detalhe params={params} searchParams={searchParams} />
    </Suspense>
  );
}
