import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SeloDaEmpresa } from "@/components/de-quem";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { calcularPosicao, ehCripto, formatarDecimal, formatarPreco, nomeDoProvento, nomeDoTipoAtivo, ordenarOperacoes, type Operacao } from "@/lib/investimentos";
import { createClient } from "@/lib/supabase/server";
import { apagarCotacao, apagarOperacao } from "../acoes";
import { carregarCategoriasDeReceita, carregarContas, carregarEmpresasDonas } from "../dados";
import { ExcluirAtivo, FormAtivo, FormCotacao, FormOperacao } from "../formularios";

export const metadata: Metadata = { title: "Investimentos · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ id: string }>;
type Busca = Promise<{ salvo?: string; novo?: string; apagado?: string; erro?: string; n?: string; conta?: string }>;

const AVISOS: Record<string, string> = {
  saldo_inicial: "Saldo inicial registrado. As próximas compras refazem o preço médio.",
  compra: "Compra registrada.",
  venda: "Venda registrada.",
  provento: "Provento registrado.",
  cotacao: "Preço atualizado.",
};

function BotaoApagar({ rotulo }: { rotulo: string }) {
  return (
    <button type="submit" aria-label={rotulo} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:text-neg">
      ✕
    </button>
  );
}

function Sinal({ valor }: { valor: number }) {
  return (
    <span className={`tabular-nums ${valor > 0 ? "text-pos" : valor < 0 ? "text-neg" : ""}`}>
      {valor > 0 ? "+ " : valor < 0 ? "− " : ""}
      {formatarMoeda(Math.abs(valor))}
    </span>
  );
}

async function Detalhe({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  await connection();
  const { id } = await params;
  const busca = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const { data: ativo } = await supabase.from("ativos").select("id, codigo, nome, tipo, conta_id, empresa_id, observacao").eq("id", id).maybeSingle();
  if (!ativo) notFound();
  const [operacoesR, cotacoesR, contas, receita, empresas] = await Promise.all([
    supabase.from("operacoes_ativos").select("id, tipo, data, quantidade, preco, custos, valor, tipo_provento, lancamento_id, observacao, criado_em").eq("ativo_id", id),
    supabase.from("cotacoes_ativos").select("id, data, preco").eq("ativo_id", id).order("data", { ascending: false }),
    carregarContas(supabase),
    carregarCategoriasDeReceita(supabase),
    carregarEmpresasDonas(supabase),
  ]);
  const operacoes = operacoesR.data ?? [];
  const cripto = ehCripto(ativo);
  const cotacoes = cotacoesR.data ?? [];
  const p = calcularPosicao(operacoes as Operacao[], cotacoes);
  const historico = ordenarOperacoes(operacoes as (Operacao & (typeof operacoes)[number])[]).reverse();
  const contaNova = contas[0]?.opcoes.some((o) => o.valor === busca.conta) ? busca.conta : undefined;
  const aviso = contaNova ? "Conta cadastrada. Ela já está escolhida em \"Editar ativo\": salve para ligar ao ativo." : busca.erro ? null : busca.novo ? "Ativo cadastrado. Se você já tem este ativo, registre o saldo inicial; se não, a primeira compra." : busca.apagado ? "Registro apagado." : busca.salvo ? AVISOS[busca.salvo] : null;

  return (
    <div className="flex flex-col gap-6">
      {aviso && (
        <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">
          {aviso}
        </p>
      )}
      {busca.erro && (
        <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
          {busca.erro.slice(0, 300)}
        </p>
      )}
      <div className="flex flex-col gap-1">
        <Link href="/patrimonio/investimentos" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Investimentos
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{ativo.codigo}</h1>
        <p className="text-sm text-muted">
          {nomeDoTipoAtivo(ativo.tipo)}
          {ativo.nome && <> · {ativo.nome}</>}
        </p>
        <SeloDaEmpresa empresa={empresas.find((e) => e.id === ativo.empresa_id)} />
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Posição">
        <p className="text-sm font-semibold text-muted">Valor hoje</p>
        <p className="font-display text-3xl font-bold tabular-nums">{p.valorAtual === null ? "—" : formatarMoeda(p.valorAtual)}</p>
        {p.ultimoPreco && (
          <p className="text-sm text-muted">
            {formatarDecimal(p.quantidade)} × {formatarPreco(p.ultimoPreco.preco)} (
            {p.ultimoPreco.origem === "cotacao" ? "preço informado" : "preço da última compra ou venda"} em {formatarData(p.ultimoPreco.data)})
          </p>
        )}
        <dl className="grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:grid-cols-3 sm:gap-2">
          <div className="flex items-baseline justify-between sm:block">
            <dt className="flex items-center gap-1 text-xs text-muted">
              Preço médio
              <Ajuda titulo="Preço médio">
                Quanto custou, em média, cada unidade que você ainda tem, com as taxas das compras. Na venda, o preço médio
                não muda: sai do custo a parte vendida.
              </Ajuda>
            </dt>
            <dd className="font-semibold">{p.precoMedio === null ? "—" : formatarPreco(p.precoMedio)}</dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Custo do que você tem</dt>
            <dd className="font-semibold">{formatarMoeda(p.custo)}</dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Resultado em aberto</dt>
            <dd className="font-semibold">{p.resultadoAberto === null ? "—" : <Sinal valor={p.resultadoAberto} />}</dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Ganho nas vendas</dt>
            <dd className="font-semibold"><Sinal valor={p.ganhoRealizado} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">{cripto ? "Rendimentos recebidos" : "Proventos recebidos"}</dt>
            <dd className="font-semibold">{formatarMoeda(p.proventos)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted">
          Cálculo para você acompanhar a carteira; não substitui o informe da corretora nem a apuração do imposto de renda.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Registrar">
        <h2 className="font-display text-lg font-bold">Registrar saldo inicial, compra, venda ou {cripto ? "rendimento" : "provento"}</h2>
        <FormOperacao
          key={`op-${busca.n ?? ""}`}
          ativoId={ativo.id}
          hoje={hoje}
          cripto={cripto}
          temSaldoInicial={operacoes.some((o) => o.tipo === "saldo_inicial")}
          semOperacoes={operacoes.length === 0}
          opcoes={{ contas, categorias: receita.categorias, sugerida: receita.sugerida, contaDoAtivo: ativo.conta_id }}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Atualizar preço">
        <h2 className="font-display text-lg font-bold">Atualizar preço</h2>
        <FormCotacao key={`cot-${busca.n ?? ""}`} ativoId={ativo.id} hoje={hoje} cripto={cripto} />
        {cotacoes.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-accent">Preços informados ({cotacoes.length})</summary>
            <ul className="mt-2 flex flex-col">
              {cotacoes.map((c) => (
                <li key={c.id} className="flex items-center gap-3 border-t border-line py-1 text-sm tabular-nums">
                  <span>{formatarData(c.data)}</span>
                  <span className="ml-auto font-semibold">{formatarPreco(Number(c.preco))}</span>
                  <form action={apagarCotacao.bind(null, ativo.id, c.id)}>
                    <BotaoApagar rotulo={`Apagar o preço de ${formatarData(c.data)}`} />
                  </form>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Histórico">
        <h2 className="border-b border-line pb-2 font-display text-lg font-bold">Histórico</h2>
        {historico.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma operação ainda.</p>
        ) : (
          <ul className="flex flex-col">
            {historico.map((o) => (
              <li key={o.id} className="flex items-center gap-3 border-b border-line py-2 text-sm">
                <span className="w-24 shrink-0 tabular-nums text-muted">{formatarData(o.data)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {o.tipo === "saldo_inicial" ? "Saldo inicial" : o.tipo === "compra" ? "Compra" : o.tipo === "venda" ? "Venda" : cripto ? "Rendimento" : nomeDoProvento(o.tipo_provento ?? "")}
                  </span>
                  {o.tipo !== "provento" && (
                    <span className="block text-xs text-muted tabular-nums">
                      {formatarDecimal(Number(o.quantidade))} × {formatarPreco(Number(o.preco))}
                      {o.tipo === "saldo_inicial" && " (preço médio)"}
                      {Number(o.custos) > 0 && <> · taxas {formatarMoeda(Number(o.custos))}</>}
                    </span>
                  )}
                  {o.tipo === "provento" && o.lancamento_id && <span className="block text-xs text-muted">Lançado como receita</span>}
                  {o.observacao && <span className="block truncate text-xs text-muted" title={o.observacao}>{o.observacao}</span>}
                </span>
                <span className={`shrink-0 font-semibold tabular-nums ${o.tipo === "compra" || o.tipo === "saldo_inicial" ? "" : "text-pos"}`}>
                  {formatarMoeda(
                    o.tipo === "provento"
                      ? Number(o.valor)
                      : Number(o.quantidade) * Number(o.preco) + (o.tipo === "venda" ? -1 : 1) * Number(o.custos ?? 0),
                  )}
                </span>
                <form action={apagarOperacao.bind(null, ativo.id, o.id)}>
                  <BotaoApagar
                    rotulo={`Apagar ${o.tipo === "provento" ? "o provento" : o.tipo === "saldo_inicial" ? "o saldo inicial" : `a ${o.tipo}`} de ${formatarData(o.data)}${o.lancamento_id ? " e a receita ligada" : ""}`}
                  />
                </form>
              </li>
            ))}
          </ul>
        )}
        {historico.some((o) => o.lancamento_id) && (
          <p className="text-xs text-muted">Ao apagar um provento lançado como receita, a receita sai de Lançamentos também.</p>
        )}
      </section>

      <details className="rounded-xl border border-line p-4" open={Boolean(contaNova)}>
        <summary className="cursor-pointer font-semibold">Editar ativo</summary>
        <div className="mt-3 flex flex-col gap-4">
          <FormAtivo
            key={contaNova ?? ""}
            inicial={{ id: ativo.id, tipo: ativo.tipo, codigo: ativo.codigo, nome: ativo.nome, contaId: contaNova ?? ativo.conta_id, empresaId: ativo.empresa_id, observacao: ativo.observacao }}
            contas={contas}
            empresas={empresas}
          />
          <div>
            <ExcluirAtivo id={ativo.id} codigo={ativo.codigo} />
          </div>
        </div>
      </details>
    </div>
  );
}

export default function PaginaAtivo({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Detalhe params={params} searchParams={searchParams} />
    </Suspense>
  );
}
