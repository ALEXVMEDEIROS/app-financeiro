import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { descricaoDoLimite } from "@/components/limite";
import { Botao } from "@/components/ui/botao";
import { descricaoDaFixa, descricaoDosMeses } from "@/lib/contas-fixas";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarNumero } from "@/lib/dinheiro";
import { createClient } from "@/lib/supabase/server";
import { encerrarContaFixa } from "../acoes";
import { FormCategoria, FormContaFixa } from "./formularios-categoria";

export const metadata: Metadata = { title: "Editar categoria · Sobra Vida", robots: { index: false } };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ salvo?: string; encerrada?: string; erro?: string; fixa?: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const link = "font-semibold text-accent underline-offset-4 hover:underline";

async function Conteudo({ params, searchParams }: Props) {
  await connection();
  const { id } = await params;
  const { salvo, encerrada, erro, fixa: abrirFixa } = await searchParams;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: categoria } = await supabase
    .from("categorias")
    .select("id, nome, ativa, grupo_id, grupos(natureza)")
    .eq("id", id)
    .maybeSingle();
  if (!categoria) notFound();
  const natureza = (categoria.grupos as { natureza: string } | null)?.natureza === "receita" ? "receita" : "despesa";
  const despesa = natureza === "despesa";
  const hoje = hojeEmSaoPaulo();

  const [grupos, contas, fixa, limite] = await Promise.all([
    supabase.from("grupos").select("id, nome, ativo, ordem").eq("natureza", natureza).order("ordem").order("nome"),
    supabase.from("contas_financeiras").select("id, nome, ativa").order("nome"),
    despesa
      ? supabase.from("contas_fixas").select("id, valor, dia, conta_id, inicio, meses").eq("categoria_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
    despesa
      ? supabase.from("limites_gastos").select("id, tipo, valor").eq("categoria_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Próximas despesas em aberto criadas pela conta fixa.
  const proximas = fixa.data
    ? (
        await supabase
          .from("lancamentos")
          .select("id, data_vencimento, valor")
          .eq("conta_fixa_id", fixa.data.id)
          .is("data_pagamento", null)
          .order("data_vencimento")
          .limit(3)
      ).data ?? []
    : [];

  const opcoesGrupo = (grupos.data ?? []).filter((g) => g.ativo || g.id === categoria.grupo_id);
  const opcoesConta = (contas.data ?? []).filter((c) => c.ativa || c.id === fixa.data?.conta_id);
  const nomeConta = opcoesConta.find((c) => c.id === fixa.data?.conta_id)?.nome;

  return (
    <div className="flex flex-col gap-6">
      {salvo && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 font-semibold text-pos" role="status">
          {salvo === "fixa" ? "Conta fixa salva. As despesas dos próximos meses estão em Lançamentos." : "Categoria salva."}
        </p>
      )}
      {encerrada != null && (
        <p className="rounded-lg bg-surface px-3 py-2 font-semibold" role="status">
          Deixou de ser conta fixa.{" "}
          {Number(encerrada) > 0
            ? `${encerrada} ${Number(encerrada) === 1 ? "despesa em aberto foi retirada" : "despesas em aberto foram retiradas"}; as pagas continuam.`
            : "As despesas já pagas continuam."}
        </p>
      )}
      {erro && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
          {erro === "fixa"
            ? "A categoria foi criada, mas a conta fixa não foi salva. Preencha de novo abaixo."
            : "Não foi possível concluir agora. Tente de novo em alguns instantes."}
        </p>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="titulo-dados">
        <h2 id="titulo-dados" className="font-display text-xl font-bold">
          Nome e grupo
        </h2>
        <FormCategoria id={categoria.id} nome={categoria.nome} grupoId={categoria.grupo_id} grupos={opcoesGrupo} />
      </section>

      {despesa && (
        <section className="flex flex-col gap-3" aria-labelledby="titulo-fixa">
          <h2 id="titulo-fixa" className="font-display text-xl font-bold">
            Conta fixa
          </h2>
          {fixa.data ? (
            <>
              <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
                <p className="font-semibold">
                  {descricaoDaFixa(Number(fixa.data.valor), fixa.data.dia)}
                  {nomeConta && <span className="font-normal text-muted"> · sai de {nomeConta}</span>}
                </p>
                <p className="text-sm text-muted">
                  {fixa.data.meses
                    ? `Dura ${descricaoDosMeses(fixa.data.inicio.slice(0, 7), fixa.data.meses)}.`
                    : "Todo mês, sem fim."}
                </p>
                {proximas.length > 0 ? (
                  <p className="text-sm text-muted">
                    Próximas em aberto:{" "}
                    {proximas.map((l, i) => (
                      <span key={l.id}>
                        {i > 0 && ", "}
                        <Link href={`/lancamentos/${l.id}`} className={link}>
                          {formatarData(l.data_vencimento)}
                        </Link>{" "}
                        (R$ {formatarNumero(Number(l.valor))})
                      </span>
                    ))}
                  </p>
                ) : (
                  <p className="text-sm text-muted">Nenhuma despesa em aberto agora.</p>
                )}
                {!categoria.ativa && (
                  <p className="text-sm text-muted">A categoria está desativada: meses novos não são criados até reativar.</p>
                )}
              </div>
              <FormContaFixa
                categoriaId={categoria.id}
                contas={opcoesConta}
                hoje={hoje}
                inicial={{ valor: Number(fixa.data.valor), dia: fixa.data.dia, conta: fixa.data.conta_id, meses: fixa.data.meses }}
                inicioAtual={fixa.data.inicio.slice(0, 7)}
              />
              <form action={encerrarContaFixa} className="flex flex-col gap-1">
                <input type="hidden" name="id" value={fixa.data.id} />
                <input type="hidden" name="categoria_id" value={categoria.id} />
                <div>
                  <Botao type="submit" variante="discreto" className="px-0 text-neg">
                    Deixar de ser conta fixa
                  </Botao>
                </div>
                <p className="text-sm text-muted">
                  Retira as despesas em aberto deste mês em diante. As pagas e as atrasadas de meses anteriores continuam.
                </p>
              </form>
            </>
          ) : abrirFixa ? (
            opcoesConta.length === 0 ? (
              <p className="text-muted">
                Cadastre primeiro uma conta em{" "}
                <Link href="/contas" className={link}>
                  Contas
                </Link>
                .
              </p>
            ) : (
              <FormContaFixa categoriaId={categoria.id} contas={opcoesConta} hoje={hoje} />
            )
          ) : (
            <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line bg-surface p-4">
              <p className="text-muted">
                Para despesas que se repetem todo mês com o mesmo valor, como aluguel ou mensalidade. O Sobra Vida cria
                a despesa de cada mês sozinho, em aberto, e você só marca como paga.
              </p>
              <Link href={`/configuracoes/plano-de-contas/${categoria.id}?fixa=1#titulo-fixa`} className={`${link} self-start`}>
                Tornar conta fixa
              </Link>
            </div>
          )}
        </section>
      )}

      {despesa && (
        <section className="flex flex-col gap-2" aria-labelledby="titulo-limite">
          <h2 id="titulo-limite" className="font-display text-xl font-bold">
            Limite de gastos
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-3 text-muted">
            {limite.data
              ? `Limite: ${descricaoDoLimite(limite.data.tipo as "valor" | "percentual", Number(limite.data.valor))}.`
              : "Sem limite."}
            <Link
              href={
                limite.data
                  ? `/configuracoes/limites?editar=${limite.data.id}#formulario`
                  : `/configuracoes/limites?categoria=${categoria.id}#formulario`
              }
              className={link}
            >
              {limite.data ? "Alterar limite" : "Definir limite"}
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}

async function Titulo({ params }: Pick<Props, "params">) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("categorias").select("nome").eq("id", id).maybeSingle();
  return <>{data?.nome ?? "Categoria"}</>;
}

export default function PaginaEditarCategoria(props: Props) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-sm">
        <Link href="/configuracoes/plano-de-contas" className={link}>
          ← Plano de contas
        </Link>
      </p>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        <Suspense fallback="Categoria">
          <Titulo params={props.params} />
        </Suspense>
      </h1>
      <Suspense fallback={<p className="text-muted">Carregando categoria…</p>}>
        <Conteudo {...props} />
      </Suspense>
    </div>
  );
}
