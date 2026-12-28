import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { destinoSeguro } from "@/components/campo";
import { Botao } from "@/components/ui/botao";
import { Valor } from "@/components/ui/valor";
import { formatarData, hojeEmSaoPaulo, situacao } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { valorEfetivo } from "@/lib/parcelas";
import { createClient } from "@/lib/supabase/server";
import { desfazerPagamento } from "../quitar";
import { ExcluirLancamento, type ResumoParcelas } from "./excluir";
import { FormQuitar } from "./form-quitar";
import { nomeDoAcerto } from "@/lib/empresas";

export const metadata: Metadata = { title: "Lançamento · Sobra Vida", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ voltar?: string }> };

const NOME_TIPO = { receita: "Receita", despesa: "Despesa", transferencia: "Transferência" } as const;
type Tipo = keyof typeof NOME_TIPO;

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted">{rotulo}</dt>
      <dd className="min-w-0 text-right font-semibold">{children}</dd>
    </div>
  );
}

async function Detalhe({ params, searchParams }: Props) {
  await connection();
  const { id } = await params;
  const { voltar: textoVoltar } = await searchParams;
  const supabase = await createClient();
  const { data: l } = await supabase
    .from("lancamentos")
    .select(
      "id, tipo, valor, juros, multa, desconto, data_vencimento, data_pagamento, parcela_num, parcela_total, grupo_parcelas_id, categoria_id, conta_id, conta_destino_id, pessoa_id, observacao, conta_fixa_id, divida_id, juros_embutidos, tipo_retirada, misturado, dono_empresa_id, investimento_imovel, imovel_id, imoveis_venda!lancamentos_imovel_fkey(nome)",
    )
    .eq("id", id)
    .maybeSingle();

  // A proteção por usuário faz o lançamento de outra pessoa simplesmente não aparecer.
  if (!l) notFound();

  const hoje = hojeEmSaoPaulo();
  const tipo = l.tipo as Tipo;
  const voltar = destinoSeguro(textoVoltar, `/lancamentos?mes=${l.data_vencimento.slice(0, 7)}`);

  const idsContas = [l.conta_id, l.conta_destino_id].filter((x): x is string => Boolean(x));
  const [categoria, contas, pessoa, grupo] = await Promise.all([
    l.categoria_id
      ? supabase.from("categorias").select("nome").eq("id", l.categoria_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("contas_financeiras").select("id, instituicao, nome, empresa_id, empresas(nome)").in("id", idsContas),
    l.pessoa_id
      ? supabase.from("pessoas").select("nome").eq("id", l.pessoa_id).maybeSingle()
      : Promise.resolve({ data: null }),
    l.grupo_parcelas_id
      ? supabase.from("lancamentos").select("parcela_num, data_pagamento").eq("grupo_parcelas_id", l.grupo_parcelas_id)
      : Promise.resolve({ data: null }),
  ]);

  // Mistura (R24): nomes da empresa da conta e da empresa dona do lançamento.
  const contaDaEmpresa = contas.data?.find((c) => c.id === l.conta_id)?.empresas?.nome ?? null;
  const donoNome = l.dono_empresa_id
    ? ((await supabase.from("empresas").select("nome").eq("id", l.dono_empresa_id).maybeSingle()).data?.nome ?? null)
    : null;

  // Para a exclusão perguntar o alcance e avisar das parcelas já pagas.
  let resumoParcelas: ResumoParcelas | undefined;
  if (grupo.data && l.parcela_num && l.parcela_total) {
    const seguintes = grupo.data.filter((p) => (p.parcela_num ?? 0) >= (l.parcela_num ?? 0));
    resumoParcelas = {
      numero: l.parcela_num,
      total: l.parcela_total,
      seguintes: seguintes.length,
      todas: grupo.data.length,
      pagasSeguintes: seguintes.filter((p) => p.data_pagamento && p.parcela_num !== l.parcela_num).length,
      pagasTodas: grupo.data.filter((p) => p.data_pagamento && p.parcela_num !== l.parcela_num).length,
    };
  }
  const nomeConta = new Map(
    (contas.data ?? []).map((c) => [c.id, c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome]),
  );

  const valor = Number(l.valor);
  const efetivo = valorEfetivo(valor, Number(l.juros), Number(l.multa), Number(l.desconto));
  const sit = situacao(l.data_vencimento, l.data_pagamento, hoje);
  const textoPagar = tipo === "receita" ? "Marcar como recebido" : tipo === "despesa" ? "Marcar como pago" : "Marcar como feita";
  const desfazer = desfazerPagamento.bind(null, l.id, voltar);

  // Dinheiro posto num imóvel (ou recebido na venda dele): o outro lado é o imóvel.
  const doImovel = l.imovel_id ? (
    <Link href={`/patrimonio/investimentos/imoveis/${l.imovel_id}`} className="text-accent underline underline-offset-4">
      {l.imoveis_venda?.nome ?? "Imóvel"}
    </Link>
  ) : (
    "Imóvel excluído"
  );

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{NOME_TIPO[tipo]}</p>
        <p className="font-display text-xl font-bold">
          {tipo === "transferencia"
            ? l.investimento_imovel
              ? l.conta_id ? "Investimento em imóvel" : "Venda de imóvel"
              : l.tipo_retirada === "pro_labore"
              ? "Transferência · pró-labore"
              : l.tipo_retirada === "lucros"
                ? "Transferência · distribuição de lucros"
                : "Transferência"
            : categoria.data?.nome ?? "Sem categoria"}
          {l.parcela_num && <span className="font-normal text-muted"> · parcela {l.parcela_num}/{l.parcela_total}</span>}
          {l.divida_id && (
            <span className="font-normal text-muted">
              {" "}·{" "}
              <Link href={`/patrimonio/dividas/${l.divida_id}`} className="text-accent underline underline-offset-4">
                prestação da dívida
              </Link>
              {Number(l.juros_embutidos) > 0 && <> (inclui {formatarMoeda(Number(l.juros_embutidos))} de juros do financiamento)</>}
            </span>
          )}
          {l.conta_fixa_id && l.categoria_id && (
            <span className="font-normal text-muted">
              {" "}· conta fixa (
              <Link href={`/configuracoes/plano-de-contas/${l.categoria_id}`} className="text-accent underline underline-offset-4">
                alterar todos os meses
              </Link>
              )
            </span>
          )}
        </p>
        <Valor valor={efetivo} tipo={tipo} className="font-display text-3xl" />
        <dl className="mt-2 divide-y divide-line">
          {tipo === "transferencia" ? (
            <>
              <Linha rotulo="Saiu de">{l.conta_id ? (nomeConta.get(l.conta_id) ?? "—") : doImovel}</Linha>
              <Linha rotulo={l.investimento_imovel && l.conta_id ? "Foi para" : "Entrou em"}>{l.conta_destino_id ? (nomeConta.get(l.conta_destino_id) ?? "—") : doImovel}</Linha>
              {l.investimento_imovel && l.tipo_retirada && <Linha rotulo="Entre os donos">{nomeDoAcerto(l.tipo_retirada, false)}</Linha>}
            </>
          ) : (
            <>
              <Linha rotulo={tipo === "receita" ? "Entrou na conta" : "Saiu da conta"}>
                {nomeConta.get(l.conta_id ?? "") ?? "—"}
              </Linha>
              {l.misturado && (
                <Linha rotulo="De quem é">
                  {/* Mistura (R24, etapa 3): o dono é outro que não o da conta. */}
                  {l.dono_empresa_id ? `Empresa ${donoNome ?? "—"}` : "Sua (pessoa física)"}
                  <span className="block text-sm text-warn">
                    Mistura: a conta é {contaDaEmpresa ? `da ${contaDaEmpresa}` : "sua"} · acerto: {nomeDoAcerto(l.tipo_retirada, true).toLowerCase()}
                  </span>
                </Linha>
              )}
              {pessoa.data && (
                <Linha rotulo={tipo === "receita" ? "Recebido de" : "Pago a"}>
                  <Link
                    href={`/configuracoes/pessoas/${l.pessoa_id}`}
                    className="text-accent underline underline-offset-4"
                    title="Ver todas as operações com esta pessoa"
                  >
                    {pessoa.data.nome}
                  </Link>
                </Linha>
              )}
            </>
          )}
          <Linha rotulo="Vencimento">{formatarData(l.data_vencimento)}</Linha>
          {l.data_pagamento && <Linha rotulo="Pago em">{formatarData(l.data_pagamento)}</Linha>}
          {efetivo !== valor && (
            <>
              <Linha rotulo="Valor original">{formatarMoeda(valor)}</Linha>
              {Number(l.juros) > 0 && <Linha rotulo="Juros">+ {formatarMoeda(Number(l.juros))}</Linha>}
              {Number(l.multa) > 0 && <Linha rotulo="Multa">+ {formatarMoeda(Number(l.multa))}</Linha>}
              {Number(l.desconto) > 0 && <Linha rotulo="Desconto">− {formatarMoeda(Number(l.desconto))}</Linha>}
            </>
          )}
          {l.observacao && <Linha rotulo="Observação">{l.observacao}</Linha>}
          <Linha rotulo="Situação">
            <span className={sit === "atrasado" ? "text-neg" : sit === "em_aberto" ? "text-warn" : ""}>
              {sit === "pago" ? "Pago" : sit === "atrasado" ? "Atrasado" : "Em aberto"}
            </span>
          </Linha>
        </dl>
      </section>

      {l.investimento_imovel ? (
        <p className="rounded-xl border border-line p-5 text-sm text-muted">
          {l.imovel_id
            ? "Não é despesa nem receita: o dinheiro passou entre a conta e o imóvel. Para corrigir ou apagar, abra o imóvel acima; o saldo da conta acompanha."
            : "O imóvel deste lançamento foi excluído. O lançamento ficou para o saldo da conta não mudar; se ele foi um engano, exclua abaixo."}
        </p>
      ) : l.data_pagamento ? (
        <section className="flex flex-col gap-3 rounded-xl border border-line p-5">
          <h2 className="font-display text-lg font-bold">Desfazer pagamento</h2>
          <p className="text-sm text-muted">
            Use se marcou por engano. O lançamento volta a ficar em aberto e juros, multa e desconto são zerados.
          </p>
          <form action={desfazer}>
            <Botao type="submit" variante="secundario">Desfazer pagamento</Botao>
          </form>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-display text-lg font-bold">{textoPagar}</h2>
          <FormQuitar
            id={l.id}
            valor={valor}
            hoje={hoje}
            transferencia={tipo === "transferencia"}
            vencimento={l.data_vencimento}
            textoBotao={textoPagar}
            voltar={voltar}
          />
        </section>
      )}

      {!l.investimento_imovel && <div className="flex flex-wrap gap-3">
        <Link
          href={`/lancamentos/${l.id}/editar?voltar=${encodeURIComponent(voltar)}`}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line bg-surface px-4 font-semibold hover:border-muted"
        >
          Editar
        </Link>
        <Link
          href={`/lancamentos/novo?duplicar=${l.id}`}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line bg-surface px-4 font-semibold hover:border-muted"
        >
          Duplicar
        </Link>
      </div>}
      {!l.imovel_id && <ExcluirLancamento id={l.id} voltar={voltar} parcelas={resumoParcelas} />}

      <Link href={voltar} className="inline-flex min-h-11 items-center font-semibold text-accent">
        ← Voltar para a lista
      </Link>
    </div>
  );
}

export default function PaginaLancamento(props: Props) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Lançamento</h1>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Detalhe {...props} />
      </Suspense>
    </div>
  );
}
