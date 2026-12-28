import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BarraLimite } from "@/components/limite";
import { BalaoComposicao } from "@/components/balao-composicao";
import { ProgressoMeta } from "@/components/meta";
import { Ajuda } from "@/components/ui/ajuda";
import { Valor } from "@/components/ui/valor";
import { itensDasContas } from "@/lib/composicao-patrimonio";
import { precisaDeBoasVindas } from "@/lib/boas-vindas";
import { ALERTA, type LinhaResultado } from "@/lib/limites";
import { limitesDoMes, type LimiteDoMes } from "@/lib/limites-servidor";
import { nomeDaMeta, progressoDaMeta } from "@/lib/metas";
import { formatarData, hojeEmSaoPaulo, intervaloDoMes, nomeDoMes } from "@/lib/datas";
import { formatarPercentual, resumir, serieDeMeses, ultimosMeses, type Resumo } from "@/lib/relatorios";
import { createClient } from "@/lib/supabase/server";
import { contasDaVisao, lerVisao, pEmpresa, type Visao } from "@/lib/visao";
import { SeletorVisao } from "@/components/seletor-visao";
import { GraficoResultado } from "./grafico-resultado";
import { AlertaJurosContrato } from "./alerta-juros-contrato";
import { AlertaMistura } from "./alerta-mistura";
import { JurosDasDividas } from "./juros-dividas";
import { OrigemDosJuros } from "./origem-juros";
import { CartaoPatrimonio } from "./patrimonio";
import { CartaoFuturo } from "./futuro";
import { Vencimentos } from "./vencimentos";

export const metadata: Metadata = {
  title: "Painel · Sobra Vida",
  robots: { index: false, follow: false },
};

const botaoPrimario =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const botaoSecundario =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 font-semibold hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Painel de quem ainda não tem conta: explica o que vai aparecer aqui e qual é o primeiro passo. */
function PainelSemContas() {
  return (
    <section
      className="flex flex-col gap-4 rounded-xl border border-dashed border-line bg-surface p-6"
      aria-label="Painel vazio"
    >
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-xl font-bold">Seu painel ainda está vazio</h2>
        <p className="text-muted">
          Aqui vão aparecer o saldo de hoje, o previsto para o fim do mês, o que vence nos próximos dias e
          quanto sobrou no mês. Para isso, o Sobra Vida precisa saber onde está o seu dinheiro.
        </p>
        <p className="text-muted">
          <strong className="text-fg">Primeiro passo:</strong> cadastre a conta que você mais usa, com o saldo de hoje.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/contas/nova" className={botaoPrimario}>
          Cadastrar conta
        </Link>
        <Link href="/boas-vindas" className={botaoSecundario}>
          Ver os primeiros passos
        </Link>
      </div>
    </section>
  );
}

/** Já tem conta, mas nenhum lançamento: mostra o saldo e aponta o próximo passo. */
function FaltaLancamento() {
  return (
    <section
      className="flex flex-col gap-4 rounded-xl border border-dashed border-line bg-surface p-6"
      aria-label="Próximo passo"
    >
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-xl font-bold">Agora, o primeiro lançamento</h2>
        <p className="text-muted">
          Registre uma conta que você pagou ou um valor que recebeu. Contas que ainda vão vencer também
          entram: use a data do vencimento e deixe &quot;Já paguei&quot; desmarcado. Com os lançamentos, o
          painel passa a mostrar o que vence, quanto sobrou no mês e os últimos 6 meses.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/lancamentos/novo" className={botaoPrimario}>
          Fazer lançamento
        </Link>
        <Link href="/configuracoes/plano-de-contas" className={botaoSecundario}>
          Ver o plano de contas
        </Link>
      </div>
    </section>
  );
}

type ContaDoSaldo = { nome: string; instituicao: string | null; saldo_atual: number; saldo_previsto: number };

function Saldos({ hoje, previsto, fimDoMes, empresa, contas }: { hoje: number; previsto: number; fimDoMes: string; empresa?: string; contas: ContaDoSaldo[] }) {
  // O cartão todo leva a Contas (link esticado); só o valor, por cima, abre o balão das contas.
  const cartao = "relative flex flex-col gap-1 rounded-xl border border-line bg-surface p-4 hover:border-muted";
  const esticado = "self-start text-sm font-semibold text-muted after:absolute after:inset-0 after:rounded-xl focus-visible:outline-2 focus-visible:outline-accent";
  const cor = (v: number) => `font-display text-3xl font-semibold tabular-nums ${v < 0 ? "text-neg" : v > 0 ? "text-pos" : "text-fg"}`;
  return (
    <section className="grid gap-3 sm:grid-cols-2" aria-label="Saldos">
      <div className={cartao}>
        <Link href="/contas" className={esticado}>Saldo de hoje</Link>
        <span className="relative z-20 self-start">
          <BalaoComposicao titulo="Saldo de hoje, por conta" total={hoje} itens={itensDasContas(contas, "saldo_atual")} maximo={30} className={cor(hoje)} />
        </span>
        <span className="text-xs text-muted">
          {empresa
            ? `Soma das contas ativas da ${empresa}, com o que já foi pago ou recebido.`
            : "Soma das contas ativas, com o que já foi pago ou recebido. Reservas, investimentos e contas das empresas ficam de fora."}
        </span>
      </div>
      <div className={cartao}>
        <Link href="/contas" className={esticado}>Previsto em {formatarData(fimDoMes).slice(0, 5)}</Link>
        <span className="relative z-10 self-start">
          <BalaoComposicao titulo={`Previsto em ${formatarData(fimDoMes).slice(0, 5)}, por conta`} total={previsto} itens={itensDasContas(contas, "saldo_previsto")} maximo={30} className={cor(previsto)} />
        </span>
        <span className="text-xs text-muted">Hoje mais o que está em aberto até o fim do mês, inclusive atrasados.</span>
      </div>
    </section>
  );
}

type MetaDoPainel = { conta_id: string; nome: string; saldo: number; meta: number };

/** Metas das contas ativas (R19): propósito, quanto tem, o percentual atingido e o que falta. */
function Metas({ metas }: { metas: MetaDoPainel[] }) {
  const ordenadas = [...metas].sort(
    (a, b) => progressoDaMeta(b.saldo, b.meta).atingido - progressoDaMeta(a.saldo, a.meta).atingido,
  );
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Suas metas">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        Suas metas
        <Ajuda titulo="Metas">
          Cada meta compara o saldo de hoje da conta com o valor que você quer juntar. Depósitos e
          receitas na conta sobem o percentual; retiradas o reduzem. Para criar ou mudar uma meta,
          edite a conta.
        </Ajuda>
      </h2>
      <ul className="flex flex-col gap-4">
        {ordenadas.map((m) => (
          <li key={m.conta_id}>
            <Link href={`/contas/${m.conta_id}`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-accent">
              <ProgressoMeta saldo={m.saldo} meta={m.meta} nome={m.nome} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Limites de gastos do mês (R20), dos mais usados para os menos usados. */
function LimitesDoMes({ limites, mes }: { limites: LimiteDoMes[]; mes: string }) {
  const atencao = limites.filter((l) => l.uso.nivel === "alerta" || l.uso.nivel === "estourado").length;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Limites de gastos">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          Limites de gastos em {mes}
          <Ajuda titulo="Limites de gastos">
            Quanto de cada limite já foi usado no mês, contando as despesas com vencimento no mês, pagas
            ou não. Limites em percentual acompanham as receitas do mês. A barra fica laranja a partir
            de {ALERTA}% e vermelha quando passa do limite.
          </Ajuda>
        </h2>
        {atencao > 0 && (
          <p className="text-sm font-semibold text-warn">
            {atencao === 1 ? "1 limite pede atenção" : `${atencao} limites pedem atenção`}
          </p>
        )}
      </div>
      <ul className="flex flex-col gap-4">
        {limites.map((l) => (
          <li key={l.id}>
            <BarraLimite nome={l.categoria} grupo={l.grupo} uso={l.uso} tipo={l.tipo} valor={l.valor} />
          </li>
        ))}
      </ul>
      <Link href="/configuracoes/limites" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Criar ou alterar limites
      </Link>
    </section>
  );
}

function LinhaResumo({ rotulo, realizado, previsto, tipo }: {
  rotulo: string;
  realizado: number;
  previsto: number;
  tipo?: "receita" | "despesa";
}) {
  return (
    <tr className="border-t border-line">
      <th scope="row" className="py-2 text-left font-semibold">{rotulo}</th>
      <td className="py-2 text-right"><Valor valor={realizado} tipo={tipo} /></td>
      <td className="py-2 text-right"><Valor valor={previsto} tipo={tipo} className="opacity-80" /></td>
    </tr>
  );
}

function ResultadoDoMes({ mes, caixa, previsto }: { mes: string; caixa: Resumo; previsto: Resumo }) {
  const sobra = caixa.resultado >= 0;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Resultado do mês">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold first-letter:uppercase">
          {nomeDoMes(mes)}
          <Ajuda titulo="Resultado do mês">
            Realizado: o que de fato entrou e saiu, pela data do pagamento. Previsto: o mês pelo
            vencimento, incluindo o que ainda está em aberto. Transferências entre suas contas não
            entram. Juros e multas pagos contam como despesa.
          </Ajuda>
        </h2>
        <p className={`text-sm font-semibold ${sobra ? "text-pos" : "text-neg"}`}>
          {sobra ? "Sobrou" : "Faltou"} até agora
        </p>
      </div>
      <Valor valor={caixa.resultado} className="font-display text-3xl" />
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-muted">
            <th scope="col" className="pb-1 text-left font-semibold"><span className="sr-only">Item</span></th>
            <th scope="col" className="pb-1 text-right font-semibold">Realizado</th>
            <th scope="col" className="pb-1 text-right font-semibold">Previsto</th>
          </tr>
        </thead>
        <tbody>
          <LinhaResumo rotulo="Receitas" realizado={caixa.receitas} previsto={previsto.receitas} tipo="receita" />
          <LinhaResumo rotulo="Despesas" realizado={caixa.despesas} previsto={previsto.despesas} tipo="despesa" />
          <LinhaResumo rotulo="Resultado" realizado={caixa.resultado} previsto={previsto.resultado} />
          <tr className="border-t border-line text-muted">
            <th scope="row" className="py-2 text-left font-semibold">
              <span className="flex items-center gap-2">
                Lucratividade
                <Ajuda titulo="Lucratividade">
                  Quanto das receitas sobrou: resultado ÷ receitas. Ex.: recebeu 1.000 e sobraram 200 = 20%.
                </Ajuda>
              </span>
            </th>
            <td className="py-2 text-right font-semibold">{formatarPercentual(caixa.lucratividade)}</td>
            <td className="py-2 text-right font-semibold">{formatarPercentual(previsto.lucratividade)}</td>
          </tr>
        </tbody>
      </table>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
        <Link href="/lancamentos" className="text-accent underline-offset-4 hover:underline">
          Ver os lançamentos do mês
        </Link>
        <Link href="/relatorios/resultado" className="text-accent underline-offset-4 hover:underline">
          Ver o resultado do ano
        </Link>
      </p>
    </section>
  );
}

function JurosDoMes({ mes, doMes, doAno, economia, children }: {
  mes: string;
  doMes: number;
  doAno: number;
  economia: number;
  children?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-4" aria-label="Juros e multas">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
        Juros e multas pagos em {mes}
        <Ajuda titulo="Juros e multas">
          O custo dos atrasos: juros e multas das contas pagas depois do vencimento, pela data do
          pagamento. Descontos obtidos aparecem como economia.
        </Ajuda>
      </h2>
      <Valor valor={doMes} tipo={doMes > 0 ? "despesa" : undefined} className="font-display text-2xl" />
      <p className="text-xs text-muted">
        No ano: {doAno > 0 ? <Valor valor={doAno} tipo="despesa" className="text-xs" /> : "nenhum"}
        {economia > 0 && (
          <>
            {" "}· Descontos obtidos no ano: <Valor valor={economia} tipo="receita" className="text-xs" />
          </>
        )}
      </p>
      {children}
      <Link href="/relatorios/juros" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Ver juros e multas do ano
      </Link>
    </section>
  );
}

async function Painel({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  await connection();
  const supabase = await createClient();
  // Visão pessoal (padrão) ou de uma empresa (R24, etapa 2).
  const visao: Visao = await lerVisao(supabase, (await searchParams).empresa);
  const empresa = visao.empresa;
  const pe = pEmpresa(visao);
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) redirect("/entrar?proxima=/painel");

  const hoje = hojeEmSaoPaulo();
  const { inicio, fim } = intervaloDoMes(hoje);
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));

  const meses6 = ultimosMeses(hoje, 6);
  const anoAnterior = meses6[0].ano < ano ? meses6[0].ano : null;
  const [{ data: perfil }, { count: lancamentos }, saldos, caixa, previsto, encargos, caixaAnterior, { data: contasComMeta }] = await Promise.all([
    supabase.from("perfis").select("nome, boas_vindas_em").eq("id", usuarioId).single(),
    supabase.from("lancamentos").select("id", { count: "exact", head: true }),
    supabase.rpc("saldos_contas", { p_data_atual: hoje, p_data_prevista: fim }),
    supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "caixa", ...pe }),
    supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "previsto", ...pe }),
    supabase.rpc("encargos_por_mes", { p_ano: ano, ...pe }),
    anoAnterior
      ? supabase.rpc("resultado_mensal", { p_ano: anoAnterior, p_visao: "caixa", ...pe })
      : Promise.resolve({ data: [], error: null }),
    supabase.from("contas_financeiras").select("id, nome, proposito, meta").eq("ativa", true).not("meta", "is", null),
  ]);
  // Fora do saldo do dia a dia: conta exclusiva de um investimento, reserva e conta de fora
  // da visão (na pessoal, as das empresas; na de uma empresa, as que não são dela) (R24).
  const [{ data: exclusivas }, contasVisao] = await Promise.all([
    supabase.from("contas_financeiras").select("id").or("exclusiva_investimento.eq.true,fora_do_saldo.eq.true"),
    contasDaVisao(supabase, visao),
  ]);
  const daVisao = new Set(contasVisao);
  const deInvestimento = new Set((exclusivas ?? []).map((c) => c.id));
  const serie = serieDeMeses(meses6, {
    [ano]: caixa.data ?? [],
    ...(anoAnterior ? { [anoAnterior]: caixaAnterior.data ?? [] } : {}),
  });
  const centavos = (v: number | string) => Math.round(Number(v) * 100);
  const enc = encargos.data ?? [];
  const jurosDoMes = enc.filter((e) => e.mes === mes).reduce((s, e) => s + centavos(e.juros_pagos) + centavos(e.multas_pagas), 0) / 100;
  const jurosDoAno = enc.reduce((s, e) => s + centavos(e.juros_pagos) + centavos(e.multas_pagas), 0) / 100;
  const economia = enc.reduce((s, e) => s + centavos(e.descontos_obtidos), 0) / 100;

  const primeiroNome = (perfil?.nome ?? "").split(" ")[0] || "por aqui";
  const ativas = (saldos.data ?? []).filter((c) => c.ativa);
  if (
    perfil &&
    !empresa &&
    !saldos.error &&
    precisaDeBoasVindas({ boasVindasEm: perfil.boas_vindas_em, contas: ativas.length, lancamentos: lancamentos ?? 0 })
  ) {
    redirect("/boas-vindas");
  }
  const contasDoSaldo = ativas.filter((c) => daVisao.has(c.conta_id) && !deInvestimento.has(c.conta_id));
  const soma = (campo: "saldo_atual" | "saldo_previsto") =>
    contasDoSaldo.reduce((s, c) => s + Math.round(Number(c[campo]) * 100), 0) / 100;
  const saldoPorConta = new Map(ativas.map((c) => [c.conta_id, Number(c.saldo_atual)]));
  const metas: MetaDoPainel[] = (contasComMeta ?? [])
    .filter((c) => c.meta !== null && saldoPorConta.has(c.id) && daVisao.has(c.id))
    .map((c) => ({ conta_id: c.id, nome: nomeDaMeta(c), saldo: saldoPorConta.get(c.id) ?? 0, meta: Number(c.meta) }));
  const erro = saldos.error || caixa.error || previsto.error || encargos.error;
  const limites = !empresa && (lancamentos ?? 0) > 0 ? await limitesDoMes(supabase, hoje, (previsto.data ?? []) as LinhaResultado[]) : [];

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{empresa ? empresa.nome : `Olá, ${primeiroNome}!`}</h1>
      <SeletorVisao visao={visao} base="/painel" />
      {empresa && (
        <p className="text-sm text-muted">
          Os números da empresa, pelas contas dela. Retiradas e aportes aparecem no resultado.{" "}
          <Link href={`/empresas/${empresa.id}`} className="font-semibold text-accent underline-offset-4 hover:underline">
            Ver a empresa
          </Link>
        </p>
      )}
      {erro && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
          Não foi possível carregar todos os números agora. Atualize a página em alguns instantes.
        </p>
      )}
      {ativas.length === 0 && !erro && <PainelSemContas />}
      {ativas.length > 0 && (lancamentos ?? 0) === 0 && (
        <>
          <Saldos hoje={soma("saldo_atual")} previsto={soma("saldo_previsto")} fimDoMes={fim} empresa={empresa?.nome} contas={contasDoSaldo} />
          {!empresa && (
            <Suspense fallback={<div className="h-28 animate-pulse rounded-xl bg-line" />}>
              <CartaoPatrimonio hoje={hoje} />
            </Suspense>
          )}
          {metas.length > 0 && <Metas metas={metas} />}
          {!empresa && (
            <Suspense fallback={null}>
              <CartaoFuturo hoje={hoje} />
            </Suspense>
          )}
          <FaltaLancamento />
        </>
      )}
      {ativas.length > 0 && (lancamentos ?? 0) > 0 && (
        <>
          <Saldos hoje={soma("saldo_atual")} previsto={soma("saldo_previsto")} fimDoMes={fim} empresa={empresa?.nome} contas={contasDoSaldo} />
          <Link href={empresa ? `/relatorios/fluxo?empresa=${empresa.id}` : "/relatorios/fluxo"} className="-mt-2 self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
            Ver o saldo dia a dia (fluxo de caixa)
          </Link>
          {!empresa && (
            <Suspense fallback={<div className="h-28 animate-pulse rounded-xl bg-line" />}>
              <CartaoPatrimonio hoje={hoje} />
            </Suspense>
          )}
          {visao.empresas.length > 0 && (
            <Suspense fallback={null}>
              <AlertaMistura empresaId={empresa?.id} empresas={visao.empresas} />
            </Suspense>
          )}
          <Suspense fallback={<div className="h-32 animate-pulse rounded-xl bg-line" />}>
            <Vencimentos hoje={hoje} contas={visao.empresas.length ? contasVisao : undefined} empresaId={empresa?.id} />
          </Suspense>
          {metas.length > 0 && <Metas metas={metas} />}
          {!empresa && (
            <Suspense fallback={null}>
              <CartaoFuturo hoje={hoje} />
            </Suspense>
          )}
          {limites.length > 0 && <LimitesDoMes limites={limites} mes={nomeDoMes(inicio).split(" ")[0]} />}
          <ResultadoDoMes mes={inicio} caixa={resumir(caixa.data ?? [], mes)} previsto={resumir(previsto.data ?? [], mes)} />
          <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4" aria-label="Últimos 6 meses">
            <h2 className="font-display text-lg font-bold">Quanto sobrou nos últimos 6 meses</h2>
            <GraficoResultado meses={serie} />
          </section>
          <JurosDoMes mes={nomeDoMes(inicio).split(" ")[0]} doMes={jurosDoMes} doAno={jurosDoAno} economia={economia}>
            {jurosDoMes > 0 && (
              <Suspense fallback={null}>
                <OrigemDosJuros inicio={inicio} fim={fim} contas={contasVisao} />
              </Suspense>
            )}
          </JurosDoMes>
          {!empresa && (
            <>
              <Suspense fallback={null}>
                <JurosDasDividas hoje={hoje} mes={nomeDoMes(inicio).split(" ")[0]} />
              </Suspense>
              <Suspense fallback={null}>
                <AlertaJurosContrato hoje={hoje} />
              </Suspense>
            </>
          )}
        </>
      )}
    </div>
  );
}

const AVISOS: Record<string, string> = {
  quitado: "Pagamento registrado. Os números abaixo já estão atualizados.",
  desfeito: "Pagamento desfeito: o lançamento voltou a ficar em aberto.",
  editado: "Alterações salvas.",
  excluido: "Lançamento excluído.",
  "email-trocado": "E-mail confirmado: a partir de agora, entre com o e-mail novo.",
};

async function Aviso({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const texto = aviso ? AVISOS[aviso] : undefined;
  if (!texto) return null;
  return (
    <p className="mx-auto mb-4 max-w-3xl rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos sm:mx-0" role="status">
      {texto}
    </p>
  );
}

export default function PaginaPainel({ searchParams }: { searchParams: Promise<{ aviso?: string; empresa?: string }> }) {
  return (
    <>
      <Suspense fallback={null}>
        <Aviso searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Painel searchParams={searchParams} />
      </Suspense>
    </>
  );
}
