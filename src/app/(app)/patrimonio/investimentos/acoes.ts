"use server";

import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import {
  nomeDoProvento,
  validarAtivo,
  validarCotacao,
  validarOperacao,
  type ErrosAtivo,
  type ErrosOperacao,
} from "@/lib/investimentos";
import { createClient } from "@/lib/supabase/server";
import type { TablesInsert } from "@/lib/supabase/tipos";

// Ações da carteira de investimentos (R14). Tudo passa pela proteção por usuário do
// banco (RLS); a venda maior que a quantidade em carteira é recusada pelo próprio banco.

export type EstadoInvestimento = {
  mensagem?: string;
  erros?: ErrosAtivo & ErrosOperacao & { conta_id?: string; categoria_id?: string };
  valores?: Record<string, string>;
};

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");
const BASE = "/patrimonio/investimentos";

/** Mensagens do banco próprias da carteira. */
function erroDaCarteira(erro: { code?: string; message?: string } | null): string {
  if (erro?.message?.includes("quantidade negativa"))
    return "Essa venda deixaria a quantidade abaixo de zero em alguma data. Confira as datas e as quantidades das compras e vendas.";
  return mensagemDeErro(erro, { "23505": "Já existe um ativo com esse código para o mesmo dono." });
}

/** Cria (sem id) ou altera (com id) um ativo. */
export async function salvarAtivo(_anterior: EstadoInvestimento, formData: FormData): Promise<EstadoInvestimento> {
  const id = texto(formData, "id");
  const valores = Object.fromEntries(["tipo", "codigo", "nome", "conta_id", "empresa_id", "observacao"].map((c) => [c, texto(formData, c)]));
  const { erros, ativo } = validarAtivo({
    tipo: valores.tipo,
    codigo: valores.codigo,
    nome: valores.nome,
    observacao: valores.observacao,
  });
  if (!ativo) return { erros, valores };
  const campos = { ...ativo, conta_id: valores.conta_id || null, empresa_id: valores.empresa_id || null };
  const supabase = await createClient();
  const { data, error } = await (id
    ? supabase.from("ativos").update(campos).eq("id", id).select("id").single()
    : supabase.from("ativos").insert(campos).select("id").single());
  if (error || !data) return { mensagem: erroDaCarteira(error), valores };
  redirect(`${BASE}/${data.id}${id ? "" : "?novo=1"}`);
}

/** Exclui o ativo com todas as operações e cotações (as receitas de proventos ficam em Lançamentos). */
export async function excluirAtivo(_anterior: EstadoInvestimento, formData: FormData): Promise<EstadoInvestimento> {
  const id = texto(formData, "id");
  const supabase = await createClient();
  const { error } = await supabase.from("ativos").delete().eq("id", id);
  if (error) return { mensagem: erroDaCarteira(error) };
  redirect(`${BASE}?excluido=1`);
}

/** Registra compra, venda ou provento. O provento pode virar uma receita já recebida. */
export async function salvarOperacao(_anterior: EstadoInvestimento, formData: FormData): Promise<EstadoInvestimento> {
  const ativoId = texto(formData, "ativo_id");
  const valores = Object.fromEntries(
    ["tipo", "data", "quantidade", "preco", "custos", "valor", "tipo_provento", "observacao", "lancar", "conta_id", "categoria_id"].map((c) => [c, texto(formData, c)]),
  );
  const { erros, operacao } = validarOperacao(
    {
      tipo: valores.tipo,
      data: valores.data,
      quantidade: valores.quantidade,
      preco: valores.preco,
      custos: valores.custos,
      valor: valores.valor,
      tipoProvento: valores.tipo_provento,
      observacao: valores.observacao,
    },
    hojeEmSaoPaulo(),
  );
  const lancar = operacao?.tipo === "provento" && valores.lancar === "sim";
  const todos: EstadoInvestimento["erros"] = { ...erros };
  if (lancar && !valores.conta_id) todos.conta_id = "Escolha a conta em que o dinheiro caiu.";
  if (lancar && !valores.categoria_id) todos.categoria_id = "Escolha a categoria da receita.";
  if (!operacao || Object.keys(todos).length) return { erros: todos, valores };

  const supabase = await createClient();
  let lancamentoId: string | null = null;
  if (operacao.tipo === "provento" && lancar) {
    const { data: ativo } = await supabase.from("ativos").select("codigo").eq("id", ativoId).maybeSingle();
    const { data, error } = await supabase
      .from("lancamentos")
      .insert({
        tipo: "receita",
        data_lancamento: hojeEmSaoPaulo(),
        data_vencimento: operacao.data,
        data_pagamento: operacao.data,
        valor: operacao.valor,
        conta_id: valores.conta_id,
        categoria_id: valores.categoria_id,
        observacao: `${nomeDoProvento(operacao.tipoProvento)} de ${ativo?.codigo ?? "investimento"}`.slice(0, 500),
      })
      .select("id")
      .single();
    if (error || !data) return { mensagem: mensagemDeErro(error), valores };
    lancamentoId = data.id;
  }

  const linha: TablesInsert<"operacoes_ativos"> =
    operacao.tipo === "provento"
      ? { ativo_id: ativoId, tipo: "provento", data: operacao.data, valor: operacao.valor, tipo_provento: operacao.tipoProvento, observacao: operacao.observacao, lancamento_id: lancamentoId }
      : { ativo_id: ativoId, tipo: operacao.tipo, data: operacao.data, quantidade: operacao.quantidade, preco: operacao.preco, custos: operacao.custos, observacao: operacao.observacao };
  const { error } = await supabase.from("operacoes_ativos").insert(linha);
  if (error) {
    if (lancamentoId) await supabase.from("lancamentos").delete().eq("id", lancamentoId);
    if (jaTemSaldoInicial(error))
      return { mensagem: "Este ativo já tem saldo inicial. Para mudar, apague o atual no histórico e registre de novo.", valores };
    return { mensagem: erroDaCarteira(error), valores };
  }
  redirect(`${BASE}/${ativoId}?salvo=${operacao.tipo}&n=${Date.now()}`);
}

/** Mensagem do banco para o segundo saldo inicial do mesmo ativo. */
function jaTemSaldoInicial(erro: { code?: string; message?: string } | null) {
  return erro?.code === "23505" && (erro.message ?? "").includes("saldo_inicial");
}

/** Apaga uma operação; a receita criada junto com o provento sai também. */
export async function apagarOperacao(ativoId: string, operacaoId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("operacoes_ativos").select("lancamento_id").eq("id", operacaoId).maybeSingle();
  const { error } = await supabase.from("operacoes_ativos").delete().eq("id", operacaoId);
  if (error) redirect(`${BASE}/${ativoId}?erro=${encodeURIComponent(erroDaCarteira(error))}`);
  if (data?.lancamento_id) await supabase.from("lancamentos").delete().eq("id", data.lancamento_id);
  redirect(`${BASE}/${ativoId}?apagado=1`);
}

/** Cotação digitada. Na mesma data, substitui a anterior. */
export async function salvarCotacao(_anterior: EstadoInvestimento, formData: FormData): Promise<EstadoInvestimento> {
  const ativoId = texto(formData, "ativo_id");
  const valores = { data: texto(formData, "cotacao_data"), preco: texto(formData, "cotacao_preco") };
  const { erros, cotacao } = validarCotacao(valores, hojeEmSaoPaulo());
  if (!cotacao) return { erros, valores };
  const supabase = await createClient();
  const { error } = await supabase
    .from("cotacoes_ativos")
    .upsert({ ativo_id: ativoId, data: cotacao.data, preco: cotacao.preco, origem: "manual" }, { onConflict: "ativo_id,data" });
  if (error) return { mensagem: erroDaCarteira(error), valores };
  redirect(`${BASE}/${ativoId}?salvo=cotacao&n=${Date.now()}`);
}

export async function apagarCotacao(ativoId: string, cotacaoId: string) {
  const supabase = await createClient();
  await supabase.from("cotacoes_ativos").delete().eq("id", cotacaoId);
  redirect(`${BASE}/${ativoId}?apagado=1`);
}
