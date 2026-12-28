import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { SeloDaEmpresa } from "@/components/de-quem";
import { Ajuda } from "@/components/ui/ajuda";
import { dataValida, formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda, lerValor } from "@/lib/dinheiro";
import { caminhoDoTitulo, ehEmDolar } from "@/lib/dolar";
import { carregarIndices } from "@/lib/indices-bcb";
import {
  descreverTaxa,
  nomeDoMovimento,
  nomeDoTipoRendaFixa,
  ordenarMovimentos,
  PLANOS,
  primeiraData,
  TABELAS_IR,
  TIPO_PREVIDENCIA,
  situacaoNaData,
  type Movimento,
} from "@/lib/renda-fixa";
import { createClient } from "@/lib/supabase/server";
import { carregarCategoriasDeDespesa, carregarContas, carregarEmpresasDonas } from "../../dados";
import { apagarMovimento } from "../acoes";
import { ExcluirTitulo, FormMovimento, FormTitulo } from "../formularios";

export const metadata: Metadata = { title: "Renda fixa · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ id: string }>;
type Busca = Promise<{
  salvo?: string;
  novo?: string;
  apagado?: string;
  erro?: string;
  n?: string;
  conta?: string;
  aplicado?: string;
  data?: string;
  investido?: string;
}>;

const AVISOS: Record<string, string> = {
  saldo_inicial: "Saldo inicial registrado. Daqui em diante, o app calcula o rendimento.",
  aplicacao: "Aplicação registrada.",
  resgate: "Resgate registrado.",
  valor_informado: "Valor do extrato registrado.",
  titulo: "Título alterado.",
};

const AVISOS_PREVIDENCIA: Record<string, string> = {
  saldo_inicial: "Saldo inicial registrado.",
  aplicacao: "Contribuição registrada.",
  resgate: "Resgate registrado.",
  valor_informado: "Saldo do extrato registrado.",
  titulo: "Plano alterado.",
};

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
  const { data: titulo } = await supabase
    .from("titulos_renda_fixa")
    .select("id, tipo, nome, indexador, taxa, vencimento, conta_id, observacao, plano, tabela_ir, moeda, empresa_id")
    .eq("id", id)
    .maybeSingle();
  if (!titulo) notFound();
  if (ehEmDolar(titulo)) redirect(caminhoDoTitulo(titulo));
  const previdencia = titulo.tipo === TIPO_PREVIDENCIA;
  const [movimentosR, contas, categoriasDespesa, empresas] = await Promise.all([
    supabase
      .from("movimentos_renda_fixa")
      .select("id, tipo, data, valor, investido, resgate_total, observacao, criado_em, lancamento_id")
      .eq("titulo_id", id),
    carregarContas(supabase),
    previdencia ? carregarCategoriasDeDespesa(supabase) : Promise.resolve(null),
    carregarEmpresasDonas(supabase),
  ]);
  const movimentos = (movimentosR.data ?? []) as (Movimento & { id: string; observacao: string | null; lancamento_id: string | null })[];
  // A conta e a categoria da última contribuição lançada viram a sugestão da próxima.
  const ultimaDespesa = previdencia
    ? ordenarMovimentos(movimentos.filter((m) => m.lancamento_id)).at(-1)?.lancamento_id
    : undefined;
  const { data: lancamentoAnterior } = ultimaDespesa
    ? await supabase.from("lancamentos").select("conta_id, categoria_id").eq("id", ultimaDespesa).maybeSingle()
    : { data: null };
  const rotulos = previdencia ? AVISOS_PREVIDENCIA : AVISOS;
  const nomeMov = (tipo: string) => (previdencia && tipo === "aplicacao" ? "Contribuição" : nomeDoMovimento(tipo));
  // Sem estimativa ("Não sei"): vale o último valor do extrato.
  const soExtrato = titulo.indexador === "informado";
  const indices = await carregarIndices(new Set([titulo.indexador]), primeiraData(movimentos), hoje);
  const s = situacaoNaData(titulo, movimentos, indices, hoje);
  const historico = ordenarMovimentos(movimentos).reverse();
  const vencido = Boolean(titulo.vencimento && titulo.vencimento <= hoje);
  // Voltou do cadastro de conta: a conta nova já vem escolhida em "Editar título".
  const contaNova = contas[0]?.opcoes.some((o) => o.valor === busca.conta) ? busca.conta : undefined;
  const aplicado = contaNova ? (lerValor(busca.aplicado ?? "") ?? undefined) : undefined;
  const aviso = contaNova
    ? "Conta cadastrada. Ela já está escolhida em \"Editar título\": salve para ligar ao título." +
      (aplicado ? " O valor que você informou está pronto em \"Registrar\", abaixo: confira e registre." : "")
    : busca.erro ? null : busca.novo ? (previdencia ? "Plano cadastrado. Registre o saldo do último extrato ou a primeira contribuição." : "Título cadastrado. Registre a aplicação ou, se você já tem o título, o saldo inicial.") : busca.apagado ? "Registro apagado." : busca.salvo === "saldo_inicial" && soExtrato ? "Saldo inicial registrado. De vez em quando, atualize pelo valor do extrato." : busca.salvo ? rotulos[busca.salvo] : null;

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
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{titulo.nome}</h1>
        <p className="text-sm text-muted">
          {previdencia
            ? <>Previdência {PLANOS.find((p) => p.valor === titulo.plano)?.rotulo ?? ""}{titulo.tabela_ir && <> · tabela {TABELAS_IR.find((t) => t.valor === titulo.tabela_ir)?.rotulo.toLowerCase()}</>}</>
            : nomeDoTipoRendaFixa(titulo.tipo)}{" "}
          · {previdencia && titulo.indexador !== "informado" ? `estimativa por ${descreverTaxa(titulo.indexador, titulo.taxa)}` : descreverTaxa(titulo.indexador, titulo.taxa)}
          {titulo.vencimento && <> · vence em {formatarData(titulo.vencimento)}</>}
        </p>
        <SeloDaEmpresa empresa={empresas.find((e) => e.id === titulo.empresa_id)} />
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Valor">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          {previdencia ? (titulo.indexador === "informado" ? "Saldo pelo extrato" : "Saldo estimado hoje") : soExtrato ? "Valor pelo extrato" : "Valor estimado hoje"}
          {previdencia ? (
            <Ajuda titulo="Saldo do plano">
              É o saldo do último extrato que você registrou, mais as contribuições e menos os resgates depois dele
              {titulo.indexador === "informado" ? "" : ", com o rendimento aproximado que você escolheu"}. Valor bruto, antes do
              imposto de renda e das taxas do plano. O saldo de verdade é o do extrato da seguradora ou do banco.
            </Ajuda>
          ) : soExtrato ? (
            <Ajuda titulo="Valor pelo extrato">
              É o último valor do extrato que você registrou, mais as aplicações e menos os resgates depois dele. O app não estima
              rendimento, porque ainda não sabe como esta aplicação rende. Valor bruto, antes do imposto de renda. Para o app
              estimar, escolha como rende em &quot;Editar título&quot;.
            </Ajuda>
          ) : (
          <Ajuda titulo="Valor estimado">
            Calculado pelo rendimento contratado, dia útil a dia útil, com o CDI, a Selic ou o IPCA publicados pelo Banco
            Central. É o valor bruto, antes do imposto de renda e de outras taxas. No Tesouro e em títulos vendidos antes
            do vencimento, e nos fundos, o valor de venda pode ser diferente. Para acertar, registre o valor do extrato.
          </Ajuda>
          )}
        </p>
        <p className="font-display text-3xl font-bold tabular-nums">{formatarMoeda(s.valor)}</p>
        {s.valorInformadoEm && (
          <p className="text-sm text-muted">A partir do valor do extrato de {formatarData(s.valorInformadoEm)}.</p>
        )}
        {s.semIndice && (
          <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">
            Não foi possível buscar o índice no Banco Central agora: o rendimento pelo índice ficou de fora. Atualize a página mais tarde.
          </p>
        )}
        {!s.semIndice && s.estimado && (
          <p className="text-sm text-muted">
            {titulo.indexador === "ipca"
              ? "O IPCA dos meses mais recentes ainda não saiu; usamos o último publicado."
              : "Os dias mais recentes ainda sem taxa publicada usam a última taxa conhecida."}
          </p>
        )}
        {vencido && !s.encerrado && s.valor > 0 && (
          <p className="text-sm font-semibold">Venceu em {formatarData(titulo.vencimento!)}. Quando o dinheiro cair na conta, registre o resgate.</p>
        )}
        <dl className="grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:grid-cols-3 sm:gap-2">
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">{previdencia ? "Contribuído (ainda no plano)" : "Aplicado (ainda no título)"}</dt>
            <dd className="font-semibold">{formatarMoeda(s.investido)}</dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Rendimento bruto</dt>
            <dd className="font-semibold"><Sinal valor={s.rendimento} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Resgatado</dt>
            <dd className="font-semibold">{formatarMoeda(s.resgatado)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted">
          Cálculo para você acompanhar; não substitui o extrato do banco nem o informe de rendimentos.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Registrar">
        <h2 className="font-display text-lg font-bold">
          {previdencia ? "Registrar contribuição, resgate ou saldo do extrato" : "Registrar aplicação, resgate ou valor do extrato"}
        </h2>
        <FormMovimento
          key={`mov-${busca.n ?? ""}-${aplicado ?? ""}`}
          tituloId={titulo.id}
          hoje={hoje}
          temSaldoInicial={movimentos.some((m) => m.tipo === "saldo_inicial")}
          semMovimentos={movimentos.length === 0}
          soExtrato={soExtrato}
          previdencia={
            categoriasDespesa
              ? {
                  contas,
                  categorias: categoriasDespesa.categorias,
                  contaSugerida: lancamentoAnterior?.conta_id ?? undefined,
                  categoriaSugerida: lancamentoAnterior?.categoria_id ?? categoriasDespesa.sugerida,
                }
              : undefined
          }
          inicial={
            aplicado
              ? {
                  tipo: movimentos.some((m) => m.tipo === "saldo_inicial") ? "valor_informado" : "saldo_inicial",
                  valor: aplicado,
                  data: dataValida(busca.data ?? "") ? busca.data : undefined,
                  investido: lerValor(busca.investido ?? "") ?? undefined,
                }
              : undefined
          }
        />
      </section>

      <section className="flex flex-col gap-3" aria-label="Histórico">
        <h2 className="border-b border-line pb-2 font-display text-lg font-bold">Histórico</h2>
        {historico.length === 0 ? (
          <p className="text-sm text-muted">Nenhum registro ainda.</p>
        ) : (
          <ul className="flex flex-col">
            {historico.map((m) => (
              <li key={m.id} className="flex items-center gap-3 border-b border-line py-2 text-sm">
                <span className="w-24 shrink-0 tabular-nums text-muted">{formatarData(m.data)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {nomeMov(m.tipo)}
                    {m.tipo === "resgate" && m.resgate_total && " (tudo)"}
                  </span>
                  {m.tipo === "saldo_inicial" && Number(m.investido) > 0 && (
                    <span className="block text-xs text-muted tabular-nums">aplicado no começo: {formatarMoeda(Number(m.investido))}</span>
                  )}
                  {m.lancamento_id && <span className="block text-xs text-muted">lançada também como despesa</span>}
                  {m.observacao && <span className="block truncate text-xs text-muted" title={m.observacao}>{m.observacao}</span>}
                </span>
                <span className={`shrink-0 font-semibold tabular-nums ${m.tipo === "resgate" ? "text-pos" : ""}`}>
                  {formatarMoeda(Number(m.valor))}
                </span>
                <form action={apagarMovimento.bind(null, titulo.id, m.id)}>
                  <button
                    type="submit"
                    aria-label={`Apagar ${nomeMov(m.tipo).toLowerCase()} de ${formatarData(m.data)}${m.lancamento_id ? " e a despesa dela" : ""}`}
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

      <details className="rounded-xl border border-line p-4" open={Boolean(contaNova) || !titulo.conta_id}>
        <summary className="cursor-pointer font-semibold">{previdencia ? "Editar plano" : "Editar título"}</summary>
        {!titulo.conta_id && !contaNova && (
          <p className="mt-2 text-sm text-muted">Informe o banco ou a corretora onde a aplicação está.</p>
        )}
        <div className="mt-3 flex flex-col gap-4">
          <FormTitulo
            key={contaNova ?? ""}
            inicial={{
              id: titulo.id,
              tipo: titulo.tipo,
              nome: titulo.nome,
              indexador: titulo.indexador,
              taxa: String(Number(titulo.taxa)).replace(".", ","),
              vencimento: titulo.vencimento,
              contaId: contaNova ?? titulo.conta_id,
              empresaId: titulo.empresa_id,
              observacao: titulo.observacao,
              plano: titulo.plano,
              tabelaIr: titulo.tabela_ir,
            }}
            contas={contas}
            empresas={empresas}
          />
          <div>
            <ExcluirTitulo id={titulo.id} nome={titulo.nome} previdencia={previdencia} />
          </div>
        </div>
      </details>
    </div>
  );
}

export default function PaginaTitulo({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Detalhe params={params} searchParams={searchParams} />
    </Suspense>
  );
}
