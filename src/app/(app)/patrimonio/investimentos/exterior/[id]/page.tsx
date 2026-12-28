import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SeloDaEmpresa } from "@/components/de-quem";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { dolarNaData, evoluirEmDolar, formatarCotacao, formatarDolar, nomeDoTipoExterior, type MovimentoDolar } from "@/lib/dolar";
import { carregarDolar } from "@/lib/indices-bcb";
import { nomeDoMovimento, ordenarPeloRegistro, primeiraData } from "@/lib/renda-fixa";
import { createClient } from "@/lib/supabase/server";
import { carregarEmpresasDonas } from "../../dados";
import { apagarMovimentoExterior } from "../acoes";
import { ExcluirExterior, FormExterior, FormMovimentoExterior } from "../formularios";

export const metadata: Metadata = { title: "Investimento em dólar · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ id: string }>;
type Busca = Promise<{ salvo?: string; novo?: string; apagado?: string; erro?: string; n?: string }>;

const AVISOS: Record<string, string> = {
  saldo_inicial: "Saldo registrado. De vez em quando, atualize a quantidade de dólares.",
  aplicacao: "Aplicação registrada.",
  resgate: "Resgate registrado.",
  valor_informado: "Saldo atualizado.",
  titulo: "Investimento alterado.",
};

const nomeMov = (tipo: string) => (tipo === "valor_informado" ? "Saldo atualizado" : nomeDoMovimento(tipo));

function Sinal({ valor, dolar = false }: { valor: number; dolar?: boolean }) {
  return (
    <span className={`tabular-nums ${valor > 0 ? "text-pos" : valor < 0 ? "text-neg" : ""}`}>
      {valor > 0 ? "+ " : valor < 0 ? "− " : ""}
      {dolar ? formatarDolar(Math.abs(valor)) : formatarMoeda(Math.abs(valor))}
    </span>
  );
}

async function Detalhe({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  await connection();
  const { id } = await params;
  const busca = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const [{ data: titulo }, movimentosR, empresas] = await Promise.all([
    supabase
      .from("titulos_renda_fixa")
      .select("id, tipo, nome, instituicao, indexador, taxa, vencimento, observacao, empresa_id")
      .eq("id", id)
      .eq("moeda", "USD")
      .maybeSingle(),
    supabase
      .from("movimentos_renda_fixa")
      .select("id, tipo, data, valor, investido, resgate_total, observacao, criado_em, cotacao, cotacao_compra")
      .eq("titulo_id", id),
    carregarEmpresasDonas(supabase),
  ]);
  if (!titulo) notFound();
  const movimentos = (movimentosR.data ?? []) as (MovimentoDolar & { id: string; observacao: string | null })[];
  const ptax = await carregarDolar(primeiraData(movimentos) ?? hoje, hoje);
  const s = evoluirEmDolar(titulo, movimentos, ptax, [hoje]).get(hoje)!;
  const d = s.dolar;
  const aviso = busca.erro
    ? null
    : busca.novo
      ? "Investimento cadastrado. Registre a aplicação ou o saldo que você tem."
      : busca.apagado
        ? "Registro apagado."
        : busca.salvo
          ? AVISOS[busca.salvo]
          : null;
  const linhas: [string, React.ReactNode, React.ReactNode][] = [
    ["Investido", formatarDolar(d.investido), formatarMoeda(s.investido)],
    ["Resultado", <Sinal key="d" valor={d.rendimento} dolar />, <Sinal key="r" valor={s.rendimento} />],
    ["Resgatado", formatarDolar(d.resgatado), formatarMoeda(s.resgatado)],
  ];

  return (
    <div className="flex flex-col gap-6">
      {aviso && <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">{aviso}</p>}
      {busca.erro && <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">{busca.erro.slice(0, 300)}</p>}
      <div className="flex flex-col gap-1">
        <Link href="/patrimonio/investimentos" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Investimentos
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{titulo.nome}</h1>
        <p className="text-sm text-muted">
          {nomeDoTipoExterior(titulo.tipo)}
          {titulo.instituicao && <> · {titulo.instituicao}</>}
          {titulo.indexador === "prefixado" && <> · {Number(titulo.taxa).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}% ao ano em dólar</>}
          {titulo.vencimento && <> · vence em {formatarData(titulo.vencimento)}</>}
        </p>
        <SeloDaEmpresa empresa={empresas.find((e) => e.id === titulo.empresa_id)} />
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Valor">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          {titulo.indexador === "prefixado" ? "Saldo estimado hoje" : "Saldo hoje"}
          <Ajuda titulo="Saldo em dólar e em reais">
            Os dólares são o último saldo que você informou, mais as aplicações e menos os resgates depois dele
            {titulo.indexador === "prefixado" ? ", com a taxa ao ano que você escolheu" : ""}. O valor em reais usa o dólar do Banco
            Central (PTAX, venda) ou o que você digitou ao atualizar o saldo, o que for mais recente. O resultado em reais junta o
            rendimento e a variação do dólar. Valores brutos, antes de impostos e taxas.
          </Ajuda>
        </p>
        <p className="font-display text-3xl font-bold tabular-nums">{formatarDolar(d.valor)}</p>
        {d.cotacao !== null && (
          <p className="text-lg font-semibold tabular-nums">
            {formatarMoeda(s.valor)}
            <span className="block text-sm font-normal text-muted">
              Dólar a R$ {formatarCotacao(d.cotacao)} ({d.origem === "bcb" ? "Banco Central" : "informado por você"}, {formatarData(d.cotacaoEm!)})
            </span>
          </p>
        )}
        {s.semIndice && (
          <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">
            Não foi possível buscar o dólar no Banco Central agora{d.cotacao !== null ? ": usamos o último que você informou" : ""}. Atualize a página mais tarde.
          </p>
        )}
        {titulo.vencimento && titulo.vencimento <= hoje && !s.encerrado && d.valor > 0 && (
          <p className="text-sm font-semibold">Venceu em {formatarData(titulo.vencimento)}. Quando receber, registre o resgate.</p>
        )}
        <table className="w-full border-t border-line text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-muted">
              <th className="py-2 text-left font-normal"><span className="sr-only">Item</span></th>
              <th className="py-2 text-right font-normal">Em dólar</th>
              <th className="py-2 text-right font-normal">Em reais</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(([rotulo, dolar, reais]) => (
              <tr key={rotulo}>
                <th scope="row" className="py-1 text-left font-normal text-muted">{rotulo}</th>
                <td className="py-1 text-right font-semibold">{dolar}</td>
                <td className="py-1 text-right font-semibold">{reais}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted">
          Cálculo para você acompanhar; não substitui o extrato da corretora nem serve para o imposto de renda.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Registrar">
        <h2 className="font-display text-lg font-bold">Atualizar saldo, registrar aplicação ou resgate</h2>
        <FormMovimentoExterior
          key={`mov-${busca.n ?? ""}`}
          tituloId={titulo.id}
          hoje={hoje}
          dolar={dolarNaData(ptax, hoje)}
          temSaldoInicial={movimentos.some((m) => m.tipo === "saldo_inicial")}
          semMovimentos={movimentos.length === 0}
        />
      </section>

      <section className="flex flex-col gap-3" aria-label="Histórico">
        <h2 className="border-b border-line pb-2 font-display text-lg font-bold">Histórico</h2>
        {movimentos.length === 0 ? (
          <p className="text-sm text-muted">Nenhum registro ainda.</p>
        ) : (
          <ul className="flex flex-col">
            {ordenarPeloRegistro(movimentos).reverse().map((m) => (
              <li key={m.id} className="flex items-center gap-3 border-b border-line py-2 text-sm">
                <span className="w-24 shrink-0 tabular-nums text-muted">{formatarData(m.data)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {nomeMov(m.tipo)}
                    {m.tipo === "resgate" && m.resgate_total && " (tudo)"}
                  </span>
                  {Number(m.cotacao) > 0 && <span className="block text-xs text-muted tabular-nums">dólar a R$ {formatarCotacao(Number(m.cotacao))}</span>}
                  {m.tipo === "saldo_inicial" && Number(m.investido) > 0 && (
                    <span className="block text-xs text-muted tabular-nums">
                      investido: {formatarDolar(Number(m.investido))}
                      {Number(m.cotacao_compra) > 0 && <> a R$ {formatarCotacao(Number(m.cotacao_compra))}</>}
                    </span>
                  )}
                  {m.observacao && <span className="block truncate text-xs text-muted" title={m.observacao}>{m.observacao}</span>}
                </span>
                <span className={`shrink-0 font-semibold tabular-nums ${m.tipo === "resgate" ? "text-pos" : ""}`}>{formatarDolar(Number(m.valor))}</span>
                <form action={apagarMovimentoExterior.bind(null, titulo.id, m.id)}>
                  <button
                    type="submit"
                    aria-label={`Apagar ${nomeMov(m.tipo).toLowerCase()} de ${formatarData(m.data)}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:text-neg"
                  >
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer font-semibold">Editar investimento</summary>
        <div className="mt-3 flex flex-col gap-4">
          <FormExterior
            empresas={empresas}
            inicial={{ ...titulo, taxa: Number(titulo.taxa) > 0 ? String(Number(titulo.taxa)).replace(".", ",") : "" }}
            hoje={hoje}
            dolar={null}
          />
          <div>
            <ExcluirExterior id={titulo.id} nome={titulo.nome} />
          </div>
        </div>
      </details>
    </div>
  );
}

export default function PaginaExterior({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Detalhe params={params} searchParams={searchParams} />
    </Suspense>
  );
}
