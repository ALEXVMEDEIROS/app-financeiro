import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InvestimentosDasEmpresas } from "@/components/investimentos-da-empresa";
import { Ajuda } from "@/components/ui/ajuda";
import { Valor } from "@/components/ui/valor";
import { formatarData, hojeEmSaoPaulo, nomeDoMes } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { carregarMistura, type ItemMistura } from "@/lib/mistura";
import { formatarCnpj, formatarPercentual, nomeDoRegime } from "@/lib/empresas";
import { carregarEmpresas } from "@/lib/empresas-servidor";
import { carregarImoveis } from "@/lib/imoveis-venda-servidor";
import { carregarInvestimentosDasEmpresas } from "@/lib/investimentos-empresas";
import { carregarRendaFixa } from "@/lib/renda-fixa-servidor";
import { createClient } from "@/lib/supabase/server";
import { AcertarMistura, ExcluirEmpresa, LigarContas, type ContaParaLigar } from "../formularios";

export const metadata: Metadata = { title: "Empresa · Sobra Vida", robots: { index: false } };

type Busca = Promise<{ criada?: string; contas?: string; acerto?: string }>;

async function Detalhe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Busca }) {
  await connection();
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const [[e], todasR, empresasR, rendaFixa, imoveis] = await Promise.all([
    carregarEmpresas(supabase, hoje, id),
    supabase.from("contas_financeiras").select("id, instituicao, nome, ativa, empresa_id, exclusiva_investimento").order("nome"),
    supabase.from("empresas").select("id, nome"),
    carregarRendaFixa(supabase, [hoje], hoje),
    carregarImoveis(supabase),
  ]);
  if (!e) notFound();
  const investimentos = (await carregarInvestimentosDasEmpresas(supabase, hoje, { titulos: rendaFixa.dasEmpresas, imoveis })).filter((x) => x.id === id);
  const mistura = await carregarMistura(supabase, id, hoje);
  const r = mistura.resumo;
  const linhasResumo = (
    [
      [`A ${e.nome} pagou despesas suas`, r.empresaPagouSuas],
      [`Você pagou despesas da ${e.nome}`, r.vocePagouDela],
      [`Receitas da ${e.nome} que entraram nas suas contas`, r.receitasDelaComVoce],
      [`Receitas suas que entraram nas contas da ${e.nome}`, r.receitasSuasNaEmpresa],
      ["Entre a empresa e outras empresas suas", r.entreEmpresas],
    ] as [string, number][]
  ).filter(([, v]) => v !== 0);
  const nomeDe = (dono: string | null) => (dono ? (dono === id ? e.nome : (empresasR.data?.find((x) => x.id === dono)?.nome ?? "outra empresa")) : "você");
  const descreverMistura = (i: ItemMistura) =>
    i.tipo === "despesa"
      ? `${i.dono ? `despesa da ${nomeDe(i.dono)}` : "despesa sua"} paga na conta ${i.conta}`
      : `${i.dono ? `receita da ${nomeDe(i.dono)}` : "receita sua"} recebida na conta ${i.conta}`;
  const nomeEmpresa = new Map((empresasR.data ?? []).map((x) => [x.id, x.nome]));
  const paraLigar: ContaParaLigar[] = (todasR.data ?? [])
    .filter((c) => !c.exclusiva_investimento && (c.ativa || c.empresa_id === id))
    .map((c) => ({
      id: c.id,
      nome: c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome,
      daEmpresa: c.empresa_id === id,
      deOutra: c.empresa_id && c.empresa_id !== id ? (nomeEmpresa.get(c.empresa_id) ?? "outra") : null,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/empresas" className="text-sm font-semibold text-accent">
          ← Minhas empresas
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{e.nome}</h1>
        {e.razao_social && <p className="text-muted">{e.razao_social}</p>}
      </div>
      {busca.criada && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm" role="status">
          Empresa cadastrada. Agora marque abaixo quais contas são dela.
        </p>
      )}
      {busca.contas !== undefined && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm" role="status">
          Contas da empresa salvas.
        </p>
      )}
      {e.data_saida && (
        <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm" role="status">
          Encerrada ou você saiu da sociedade em {formatarData(e.data_saida)}. A participação saiu do patrimônio nessa data.
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Dados</h2>
          <Link href={`/empresas/${id}/editar`} className="font-semibold text-accent">
            Editar
          </Link>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">CNPJ</dt>
            <dd>{e.cnpj ? formatarCnpj(e.cnpj) : "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">Regime</dt>
            <dd>{nomeDoRegime(e.regime)}</dd>
          </div>
          <div>
            <dt className="text-muted">Sua participação</dt>
            <dd>{e.participacao.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</dd>
          </div>
          <div>
            <dt className="text-muted">Atividade</dt>
            <dd>{e.atividade ?? "—"}</dd>
          </div>
          {e.observacao && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Observação</dt>
              <dd className="whitespace-pre-line">{e.observacao}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Contas da empresa</h2>
          {e.contas.length > 0 && (
            <p className="text-sm text-muted">
              Hoje <Valor valor={e.saldoContas} className="text-sm" />
            </p>
          )}
        </div>
        <p className="text-sm text-muted">
          O dinheiro das contas marcadas é da empresa: sai do seu saldo de hoje e do seu patrimônio pessoal (o que entra no
          patrimônio é a sua parte na empresa). Retiradas, como o pró-labore, são transferências da conta da empresa para a sua.
        </p>
        {e.contas.length > 0 && (
          <ul className="flex flex-col divide-y divide-line">
            {e.contas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-3 py-2">
                <Link href={`/contas/${c.id}`} className="font-semibold hover:underline">
                  {c.nome}
                  {!c.ativa && <span className="ml-2 text-xs font-normal text-muted">desativada</span>}
                </Link>
                <Valor valor={c.saldo} />
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-lg border border-line p-3" open={e.contas.length === 0}>
          <summary className="cursor-pointer font-semibold">Escolher as contas da empresa</summary>
          <div className="pt-3">
            <LigarContas empresaId={id} contas={paraLigar} />
          </div>
        </details>
        <Link href={`/contas/nova?empresa=${id}`} className="text-sm font-semibold text-accent">
          + Cadastrar uma conta nova da empresa
        </Link>
      </section>

      {investimentos.length > 0 ? (
        <InvestimentosDasEmpresas empresas={investimentos} naEmpresa />
      ) : (
        <section className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg font-bold">Investimentos da empresa</h2>
          <p className="text-sm text-muted">
            Nenhum ainda. Cadastre abaixo o que é da empresa, ou abra um investimento que já existe e mude &ldquo;De quem é&rdquo;.
          </p>
        </section>
      )}
      <div className="-mt-3 flex flex-wrap gap-2">
        {(
          [
            ["renda-fixa/nova", "+ Renda fixa ou fundo"],
            ["novo", "+ Ação, FII ou ETF"],
            ["novo?tipo=cripto", "+ Criptomoeda"],
            ["exterior/novo", "+ Investimento em dólar"],
            ["imoveis/novo", "+ Investimento em imóvel"],
          ] as const
        ).map(([caminho, rotulo]) => (
          <Link
            key={caminho}
            href={`/patrimonio/investimentos/${caminho}?empresa_id=${id}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted"
          >
            {rotulo}
          </Link>
        ))}
      </div>

      <section id="mistura" className="flex scroll-mt-20 flex-col gap-3 rounded-xl border border-line bg-surface p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          Mistura entre você e a empresa
          <Ajuda titulo="Mistura">
            Quando a conta da empresa paga uma despesa sua (ou a sua conta paga uma despesa da empresa), marque no
            lançamento, em &ldquo;De quem é&rdquo;, o dono certo. Aqui aparece o resumo do mês e o que falta acertar:
            retirada (pró-labore ou lucros), empréstimo ou aporte. É uma organização dos seus números; na dúvida,
            combine com o seu contador.
          </Ajuda>
        </h2>
        {busca.acerto && (
          <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm" role="status">
            Acerto salvo.
          </p>
        )}
        <p className="text-sm font-semibold first-letter:uppercase">{nomeDoMes(`${hoje.slice(0, 7)}-01`)}</p>
        {linhasResumo.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {linhasResumo.map(([texto, valor]) => (
              <li key={texto} className="flex justify-between gap-3">
                <span>{texto}</span>
                <span className="font-semibold tabular-nums">{formatarMoeda(valor)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nenhuma mistura neste mês.</p>
        )}
        {mistura.pendentes.length > 0 ? (
          <>
            <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm">
              <strong>{mistura.pendentes.length === 1 ? "1 lançamento" : `${mistura.pendentes.length} lançamentos`} sem acerto</strong>, somando{" "}
              {formatarMoeda(mistura.pendentes.reduce((s, i) => s + i.valor, 0))}. Escolha como acertar cada um.
            </p>
            <ul className="flex flex-col divide-y divide-line">
              {mistura.pendentes.slice(0, 30).map((i) => (
                <li key={i.id} className="flex flex-col gap-2 py-3">
                  <div className="flex justify-between gap-3">
                    <Link href={`/lancamentos/${i.id}?voltar=${encodeURIComponent(`/empresas/${id}#mistura`)}`} className="min-w-0">
                      <span className="block font-semibold">{i.categoria}</span>
                      <span className="block text-sm text-muted">
                        {formatarData(i.data)} · {descreverMistura(i)}
                        {i.observacao ? ` · ${i.observacao}` : ""}
                      </span>
                    </Link>
                    <Valor valor={i.tipo === "despesa" ? -i.valor : i.valor} tipo={i.tipo} className="shrink-0 font-semibold" />
                  </div>
                  <AcertarMistura empresaId={id} id={i.id} acerto={i.acerto} acertos={i.acertos} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          mistura.itens.length > 0 && <p className="text-sm text-muted">Tudo acertado.</p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-bold">Sua parte no patrimônio</h2>
        {e.capital_social !== null ? (
          <>
            <p>
              <Valor valor={e.valorParte ?? 0} className="font-display text-2xl" />
            </p>
            <p className="text-sm text-muted">
              Capital social de {formatarMoeda(e.capital_social)} × {formatarPercentual(e.participacao)} (a sua parte). Entra no
              seu patrimônio na linha Empresas.
            </p>
            {e.bem && (
              <p className="text-sm text-muted">
                O valor da parte informado antes deixou de contar: agora vale o capital social.
              </p>
            )}
            <Link href={`/empresas/${id}/editar`} className="font-semibold text-accent">
              Alterar o capital social
            </Link>
          </>
        ) : e.bem ? (
          <>
            <p>
              {e.bem.valor != null ? <Valor valor={e.bem.valor} className="font-display text-2xl" /> : "Sem valor"}
              {e.bem.data && <span className="ml-2 text-sm text-muted">em {formatarData(e.bem.data)}</span>}
            </p>
            <p className="text-sm text-muted">
              Valor da sua parte informado por você. Prefere usar o capital social × a sua participação? Informe o capital
              social em Editar.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href={`/empresas/${id}/editar`} className="font-semibold text-accent">
                Informar o capital social
              </Link>
              <Link href={`/patrimonio/bens/${e.bem.id}`} className="font-semibold text-accent">
                Ver o valor informado
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              A empresa ainda não está no seu patrimônio. Informe o capital social: a sua parte (capital × {formatarPercentual(e.participacao)})
              entra na linha Empresas.
            </p>
            <Link href={`/empresas/${id}/editar`} className="font-semibold text-accent">
              Informar o capital social
            </Link>
          </>
        )}
      </section>

      <details className="rounded-xl border border-line p-5">
        <summary className="cursor-pointer font-display text-lg font-bold">Apagar empresa</summary>
        <div className="pt-3">
          <ExcluirEmpresa empresaId={id} temParticipacao={Boolean(e.bem)} />
        </div>
      </details>
    </div>
  );
}

export default function PaginaEmpresa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Busca }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Detalhe params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
