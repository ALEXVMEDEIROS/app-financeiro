import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AvisoLimite } from "@/components/aviso-limite";
import { BalaoComposicao } from "@/components/balao-composicao";
import { Ajuda } from "@/components/ui/ajuda";
import { ProgressoMeta } from "@/components/meta";
import { Valor } from "@/components/ui/valor";
import { itensDasContas } from "@/lib/composicao-patrimonio";
import { nomeDaMeta } from "@/lib/metas";
import { resumoDadosBancarios } from "@/lib/bancos";
import { formatarData, hojeEmSaoPaulo, intervaloDoMes } from "@/lib/datas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contas · Sobra Vida", robots: { index: false } };

const NOME_TIPO: Record<string, string> = {
  banco: "Banco",
  corretora: "Investimentos",
  carteira: "Carteira",
  caixa: "Caixa",
};

type LinhaSaldo = {
  conta_id: string;
  instituicao: string | null;
  dados?: string;
  nome: string;
  tipo: string;
  ativa: boolean;
  saldo_atual: number;
  saldo_previsto: number;
  proposito?: string | null;
  meta?: number | null;
  exclusiva?: boolean;
  reserva?: boolean;
  /** Nome da empresa dona da conta (R24): fora dos totais pessoais. */
  empresa?: string | null;
};

const SEM_INSTITUICAO = "Outras contas";

/** Agrupa por instituição (ordem alfabética); contas sem instituição vão por último. */
function agruparPorInstituicao(contas: LinhaSaldo[]) {
  const grupos = new Map<string, LinhaSaldo[]>();
  for (const c of contas) {
    const chave = c.instituicao?.trim() || SEM_INSTITUICAO;
    grupos.set(chave, [...(grupos.get(chave) ?? []), c]);
  }
  return [...grupos.entries()].sort(([a], [b]) =>
    a === SEM_INSTITUICAO ? 1 : b === SEM_INSTITUICAO ? -1 : a.localeCompare(b, "pt-BR"),
  );
}

// A conta exclusiva de um investimento fica fora dos totais: o dinheiro está aplicado
// e já entra no patrimônio pelo investimento.
const noSaldo = (c: LinhaSaldo) => !c.exclusiva && !c.reserva && !c.empresa;
const corDoSaldo = (v: number) => `font-display text-2xl font-semibold tabular-nums ${v < 0 ? "text-neg" : v > 0 ? "text-pos" : "text-fg"}`;
const soma = (contas: LinhaSaldo[], campo: "saldo_atual" | "saldo_previsto") =>
  contas.filter(noSaldo).reduce((s, c) => s + Number(c[campo]), 0);

function CartaoConta({
  conta,
  fimDoMes,
  comInstituicao = false,
}: {
  conta: LinhaSaldo;
  fimDoMes: string;
  comInstituicao?: boolean;
}) {
  const titulo = comInstituicao && conta.instituicao ? `${conta.instituicao} · ${conta.nome}` : conta.nome;
  return (
    <li className="min-w-0">
      <Link
        href={`/contas/${conta.conta_id}`}
        className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold" title={titulo}>{titulo}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{NOME_TIPO[conta.tipo] ?? conta.tipo}</p>
          {conta.dados && <p className="truncate text-xs text-muted tabular-nums">{conta.dados}</p>}
          {conta.exclusiva && <p className="text-xs font-semibold text-accent">Conta do investimento · fora do total</p>}
          {conta.reserva && <p className="text-xs font-semibold text-accent">Reserva · fora do saldo do dia a dia</p>}
          {conta.empresa && <p className="truncate text-xs font-semibold text-accent">Da empresa {conta.empresa} · fora do seu saldo</p>}
        </div>
        <Valor valor={Number(conta.saldo_atual)} className="shrink-0 text-lg" />
      </div>
      <p className="flex items-center justify-between gap-3 border-t border-line pt-2 text-sm text-muted">
        <span>Previsto em {formatarData(fimDoMes).slice(0, 5)}</span>
        <Valor valor={Number(conta.saldo_previsto)} className="text-sm" />
      </p>
      {conta.meta ? (
        <div className="border-t border-line pt-2">
          <ProgressoMeta saldo={Number(conta.saldo_atual)} meta={Number(conta.meta)} nome={nomeDaMeta(conta)} compacto />
        </div>
      ) : conta.proposito ? (
        <p className="border-t border-line pt-2 text-sm font-semibold">{conta.proposito}</p>
      ) : null}
      </Link>
    </li>
  );
}

function TelaVazia() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line bg-surface p-6">
      <p className="font-display text-xl font-bold">Cadastre sua primeira conta</p>
      <p className="text-muted">
        Contas são os lugares onde seu dinheiro fica: conta corrente, poupança, corretora, carteira
        ou o caixa do escritório. Informe o saldo de hoje e o Sobra Vida acompanha daqui para frente.
      </p>
      <Link href="/contas/nova" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-semibold text-bg">
        Cadastrar conta
      </Link>
    </div>
  );
}

async function ListaDeContas() {
  // "Hoje" depende do momento do acesso: a lista é montada a cada visita.
  await connection();
  const hoje = hojeEmSaoPaulo();
  const { fim } = intervaloDoMes(hoje);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("saldos_contas", {
    p_data_atual: hoje,
    p_data_prevista: fim,
  });

  if (error) {
    return (
      <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
        Não foi possível carregar suas contas agora. Atualize a página em alguns instantes.
      </p>
    );
  }

  // Dados bancários (código, agência, conta) vêm da própria tabela de contas.
  const { data: detalhes } = await supabase
    .from("contas_financeiras")
    .select("id, codigo_banco, agencia, numero_conta, proposito, meta, exclusiva_investimento, fora_do_saldo, empresas(nome)");
  const resumoPorConta = new Map((detalhes ?? []).map((d) => [d.id, resumoDadosBancarios(d)]));
  const metaPorConta = new Map(
    (detalhes ?? []).map((d) => [d.id, { proposito: d.proposito, meta: d.meta, exclusiva: d.exclusiva_investimento, reserva: d.fora_do_saldo, empresa: d.empresas?.nome ?? null }]),
  );
  const contas = ((data ?? []) as LinhaSaldo[]).map((c) => ({
    ...c,
    dados: resumoPorConta.get(c.conta_id),
    ...metaPorConta.get(c.conta_id),
  }));
  const ativas = contas.filter((c) => c.ativa);
  const desativadas = contas.filter((c) => !c.ativa);

  if (contas.length === 0) return <TelaVazia />;

  const totalHoje = soma(ativas, "saldo_atual");
  const totalPrevisto = soma(ativas, "saldo_previsto");
  const grupos = agruparPorInstituicao(ativas);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-3 sm:grid-cols-2" aria-label="Totais">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted">
            Saldo de hoje
            <Ajuda titulo="Saldo de hoje">
              Soma das contas ativas considerando só o que já foi pago ou recebido até hoje. Não entram a conta
              exclusiva de um investimento, as contas marcadas como reserva (&ldquo;Não somar no saldo do dia a dia&rdquo;) nem as
              contas das suas empresas. O dinheiro das reservas aparece no patrimônio; o das empresas entra pela sua parte nelas.
            </Ajuda>
          </p>
          <BalaoComposicao titulo="Saldo de hoje, por conta" total={totalHoje} itens={itensDasContas(ativas.filter(noSaldo), "saldo_atual")} maximo={30} className={corDoSaldo(totalHoje)} />
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted">
            Previsto em {formatarData(fim).slice(0, 5)}
            <Ajuda titulo="Saldo previsto">
              O saldo de hoje mais o que está em aberto até o fim do mês, incluindo contas atrasadas.
            </Ajuda>
          </p>
          <BalaoComposicao titulo={`Previsto em ${formatarData(fim).slice(0, 5)}, por conta`} total={totalPrevisto} itens={itensDasContas(ativas.filter(noSaldo), "saldo_previsto")} maximo={30} className={corDoSaldo(totalPrevisto)} />
        </div>
      </section>

      {grupos.map(([instituicao, contasDoGrupo]) => (
        <section key={instituicao} className="flex flex-col gap-3" aria-label={instituicao}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
            <h2 className="font-display text-lg font-bold">{instituicao}</h2>
            {contasDoGrupo.filter((c) => !c.exclusiva && !c.reserva && !c.empresa).length > 1 && (
              <p className="flex flex-wrap items-baseline gap-x-3 text-sm text-muted">
                <span>
                  Hoje <Valor valor={soma(contasDoGrupo, "saldo_atual")} className="text-sm" />
                </span>
                <span>
                  Previsto <Valor valor={soma(contasDoGrupo, "saldo_previsto")} className="text-sm" />
                </span>
              </p>
            )}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {contasDoGrupo.map((c) => (
              <CartaoConta key={c.conta_id} conta={c} fimDoMes={fim} />
            ))}
          </ul>
        </section>
      ))}

      {desativadas.length > 0 && (
        <details className="rounded-xl border border-line p-4">
          <summary className="cursor-pointer font-semibold text-muted">
            Contas desativadas ({desativadas.length})
          </summary>
          <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
            {desativadas.map((c) => (
              <CartaoConta key={c.conta_id} conta={c} fimDoMes={fim} comInstituicao />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

type BuscaContas = Promise<{ lancado?: string; parcelas?: string; cat?: string; venc?: string }>;

async function AvisoLancado({ searchParams }: { searchParams: BuscaContas }) {
  const { lancado, parcelas, cat, venc } = await searchParams;
  if (lancado !== "despesa" && lancado !== "receita" && lancado !== "transferencia") return null;
  const texto = { despesa: "Despesa salva.", receita: "Receita salva.", transferencia: "Transferência salva." }[lancado];
  return (
    <>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-pos/10 px-4 py-3" role="status">
      <p className="font-semibold text-pos">
        {texto}
        {Number(parcelas) > 1 && ` Foram criadas ${Number(parcelas)} parcelas, uma por mês.`} Os saldos abaixo já estão atualizados.
      </p>
      <Link href="/lancamentos/novo" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Lançar outro
      </Link>
    </div>
    {lancado === "despesa" && <AvisoLimite categoria={cat} vencimento={venc} />}
    </>
  );
}

export default function PaginaContas({ searchParams }: { searchParams: BuscaContas }) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={null}>
        <AvisoLancado searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Contas</h1>
        <Link
          href="/contas/nova"
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 font-semibold hover:border-muted"
        >
          + Nova conta
        </Link>
      </div>
      <p className="-mt-2 flex flex-wrap gap-x-4 text-sm font-semibold">
        <Link href="/relatorios/fluxo" className="text-accent underline-offset-4 hover:underline">Fluxo de caixa (saldo dia a dia)</Link>
        <Link href="/patrimonio" className="text-accent underline-offset-4 hover:underline">Patrimônio (bens e dívidas)</Link>
        <span className="font-normal text-muted">Toque numa conta para ver o extrato.</span>
      </p>
      <Suspense fallback={<p className="text-muted">Carregando contas…</p>}>
        <ListaDeContas />
      </Suspense>
    </div>
  );
}
