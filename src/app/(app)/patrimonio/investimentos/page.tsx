import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarData, hojeEmSaoPaulo, somarMeses } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { calcularPosicao, formatarDecimal, nomeDoTipoAtivo, totaisDaCarteira, type Posicao } from "@/lib/investimentos";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Investimentos · Sobra Vida", robots: { index: false } };

// Carteira de investimentos (R14, etapa 1): ações, FII, ETF e BDR, com o preço digitado.

function Resultado({ valor }: { valor: number }) {
  return (
    <span className={`tabular-nums ${valor > 0 ? "text-pos" : valor < 0 ? "text-neg" : ""}`}>
      {valor > 0 ? "+ " : valor < 0 ? "− " : ""}
      {formatarMoeda(Math.abs(valor))}
    </span>
  );
}

type Item = { id: string; codigo: string; nome: string | null; tipo: string; posicao: Posicao };

function CartaoAtivo({ item }: { item: Item }) {
  const p = item.posicao;
  return (
    <li>
      <Link
        href={`/patrimonio/investimentos/${item.id}`}
        className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="min-w-0">
          <p className="font-semibold">{item.codigo}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{nomeDoTipoAtivo(item.tipo)}</p>
          {item.nome && <p className="truncate text-xs text-muted" title={item.nome}>{item.nome}</p>}
          <p className="text-xs text-muted tabular-nums">
            {formatarDecimal(p.quantidade)} {p.quantidade === 1 ? "unidade" : "unidades"}
            {p.precoMedio !== null && <> · preço médio {formatarMoeda(p.precoMedio)}</>}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className="font-semibold tabular-nums">{p.valorAtual === null ? "—" : formatarMoeda(p.valorAtual)}</span>
          {p.resultadoAberto !== null && p.quantidade > 0 && (
            <span className="text-xs">
              <Resultado valor={p.resultadoAberto} />
            </span>
          )}
          {p.ultimoPreco && <span className="text-xs text-muted">preço de {formatarData(p.ultimoPreco.data)}</span>}
        </div>
      </Link>
    </li>
  );
}

async function Conteudo() {
  await connection();
  const supabase = await createClient();
  const [ativosR, operacoesR, cotacoesR] = await Promise.all([
    supabase.from("ativos").select("id, codigo, nome, tipo").order("codigo"),
    supabase.from("operacoes_ativos").select("ativo_id, tipo, data, quantidade, preco, custos, valor, criado_em"),
    supabase.from("cotacoes_ativos").select("ativo_id, data, preco"),
  ]);
  if (ativosR.error || operacoesR.error || cotacoesR.error) {
    return (
      <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
        Não foi possível carregar seus investimentos agora. Atualize a página em alguns instantes.
      </p>
    );
  }
  const itens: Item[] = (ativosR.data ?? []).map((a) => ({
    ...a,
    posicao: calcularPosicao(
      (operacoesR.data ?? []).filter((o) => o.ativo_id === a.id) as Parameters<typeof calcularPosicao>[0],
      (cotacoesR.data ?? []).filter((c) => c.ativo_id === a.id),
    ),
  }));
  const emCarteira = itens.filter((i) => i.posicao.quantidade > 0);
  const zerados = itens.filter((i) => i.posicao.quantidade === 0);
  const t = totaisDaCarteira(itens.map((i) => i.posicao));
  const antigos = emCarteira.filter((i) => i.posicao.ultimoPreco).sort((a, b) => a.posicao.ultimoPreco!.data.localeCompare(b.posicao.ultimoPreco!.data));

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Resumo da carteira">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          Valor da carteira
          <Ajuda titulo="Valor da carteira">
            A quantidade de cada ativo vezes o último preço que você informou (ou o preço da última compra ou venda). O
            app não busca cotações sozinho: atualize o preço de vez em quando, olhando o app da sua corretora. Esse valor
            entra no seu patrimônio.
          </Ajuda>
        </p>
        <p className="font-display text-3xl font-bold tabular-nums">{formatarMoeda(t.valorAtual)}</p>
        <dl className="grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:grid-cols-4 sm:gap-2">
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Custo (preço médio)</dt>
            <dd className="font-semibold">{formatarMoeda(t.custo)}</dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Resultado em aberto</dt>
            <dd className="font-semibold"><Resultado valor={t.resultadoAberto} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Ganho nas vendas</dt>
            <dd className="font-semibold"><Resultado valor={t.ganhoRealizado} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Proventos recebidos</dt>
            <dd className="font-semibold">{formatarMoeda(t.proventos)}</dd>
          </div>
        </dl>
        {t.semPreco > 0 && <p className="text-sm text-muted">{t.semPreco} ativo(s) sem preço não entram no valor.</p>}
        {antigos.length > 0 && antigos[0].posicao.ultimoPreco!.data < somarMeses(hojeEmSaoPaulo(), -1) && (
          <p className="text-sm text-muted">
            O preço de {antigos[0].codigo} é de {formatarData(antigos[0].posicao.ultimoPreco!.data)}. Atualize para o valor ficar mais perto do real.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Ativos">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="font-display text-lg font-bold">Ativos</h2>
          <Link href="/patrimonio/investimentos/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            + Novo ativo
          </Link>
        </div>
        {emCarteira.length === 0 ? (
          <p className="text-sm text-muted">
            {itens.length === 0
              ? "Nenhum ativo cadastrado ainda. Cadastre o código e depois registre as compras."
              : "Nenhum ativo com quantidade em carteira."}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {emCarteira.map((i) => (
              <CartaoAtivo key={i.id} item={i} />
            ))}
          </ul>
        )}
        {zerados.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Sem quantidade (vendidos ou ainda sem compra) ({zerados.length})</summary>
            <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
              {zerados.map((i) => (
                <CartaoAtivo key={i.id} item={i} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <p className="rounded-lg bg-bg px-4 py-3 text-sm text-muted">
        Compras e vendas registradas aqui não mexem no saldo das contas. Se você já acompanha o valor dos investimentos
        pelo saldo de uma conta da corretora, ele contaria duas vezes no patrimônio: escolha um dos dois jeitos. O Sobra
        Vida só organiza o que você informa; não recomenda nem avalia investimentos.
      </p>
    </div>
  );
}

type Busca = Promise<{ excluido?: string }>;

async function Aviso({ searchParams }: { searchParams: Busca }) {
  const { excluido } = await searchParams;
  if (!excluido) return null;
  return (
    <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">
      Ativo excluído.
    </p>
  );
}

export default function PaginaInvestimentos({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={null}>
        <Aviso searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-col gap-1">
        <Link href="/patrimonio" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Patrimônio
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Investimentos</h1>
      </div>
      <Suspense fallback={<p className="text-muted">Carregando investimentos…</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
