import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Valor } from "@/components/ui/valor";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarCnpj, nomeDoRegime } from "@/lib/empresas";
import { carregarEmpresas } from "@/lib/empresas-servidor";
import { createClient } from "@/lib/supabase/server";
import { ExcluirEmpresa, InformarParticipacao, LigarContas, type ContaParaLigar } from "../formularios";

export const metadata: Metadata = { title: "Empresa · Sobra Vida", robots: { index: false } };

type Busca = Promise<{ criada?: string; contas?: string }>;

async function Detalhe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Busca }) {
  await connection();
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const [[e], todasR, empresasR] = await Promise.all([
    carregarEmpresas(supabase, hoje, id),
    supabase.from("contas_financeiras").select("id, instituicao, nome, ativa, empresa_id, exclusiva_investimento").order("nome"),
    supabase.from("empresas").select("id, nome"),
  ]);
  if (!e) notFound();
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

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-bold">Sua parte no patrimônio</h2>
        {e.bem ? (
          <>
            <p>
              {e.bem.valor != null ? <Valor valor={e.bem.valor} className="font-display text-2xl" /> : "Sem valor"}
              {e.bem.data && <span className="ml-2 text-sm text-muted">em {formatarData(e.bem.data)}</span>}
            </p>
            <p className="text-sm text-muted">Entra no patrimônio como &ldquo;Participação em {e.nome}&rdquo;.</p>
            <Link href={`/patrimonio/bens/${e.bem.id}`} className="font-semibold text-accent">
              Atualizar o valor ou ver o histórico
            </Link>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              Quanto vale a sua parte? Pode ser o capital social da sua parte, uma avaliação ou uma estimativa sua.
            </p>
            <InformarParticipacao empresaId={id} hoje={hoje} />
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
