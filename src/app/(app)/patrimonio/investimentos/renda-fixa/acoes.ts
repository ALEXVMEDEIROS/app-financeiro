"use server";

import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { TIPO_PREVIDENCIA, validarMovimento, validarTitulo, type ErrosMovimento, type ErrosTitulo } from "@/lib/renda-fixa";
import { createClient } from "@/lib/supabase/server";

// Ações da renda fixa (R14, etapa 3). Tudo passa pela proteção por usuário do banco (RLS).

export type EstadoRendaFixa = {
  mensagem?: string;
  erros?: ErrosTitulo &
    ErrosMovimento & {
      conta_id?: string;
      saldo_valor?: string;
      saldo_data?: string;
      saldo_investido?: string;
      despesa_conta_id?: string;
      despesa_categoria_id?: string;
    };
  valores?: Record<string, string>;
};

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");
const BASE = "/patrimonio/investimentos/renda-fixa";

/** Cria (sem id) ou altera (com id) um título. */
export async function salvarTitulo(_anterior: EstadoRendaFixa, formData: FormData): Promise<EstadoRendaFixa> {
  const id = texto(formData, "id");
  const valores = Object.fromEntries(
    ["tipo", "nome", "indexador", "taxa", "vencimento", "conta_id", "empresa_id", "observacao", "saldo_valor", "saldo_data", "saldo_investido", "plano", "tabela_ir"].map((c) => [
      c,
      texto(formData, c),
    ]),
  );
  const { erros, titulo } = validarTitulo({
    tipo: valores.tipo,
    nome: valores.nome,
    indexador: valores.indexador,
    taxa: valores.taxa,
    vencimento: valores.vencimento,
    observacao: valores.observacao,
    plano: valores.plano,
    tabelaIr: valores.tabela_ir,
  });
  const previdencia = valores.tipo === TIPO_PREVIDENCIA;
  // Toda aplicação fica numa instituição (banco ou corretora), cadastrada como conta.
  const todos: EstadoRendaFixa["erros"] = { ...erros };
  if (!valores.conta_id)
    todos.conta_id = previdencia
      ? "Escolha o banco ou a seguradora onde o plano está (ou cadastre uma conta nova)."
      : "Escolha o banco ou a corretora onde a aplicação está (ou cadastre uma conta nova).";
  // Título que a pessoa já tem: o valor de hoje entra junto, como saldo inicial.
  let saldo: ReturnType<typeof validarMovimento>["movimento"];
  if (!id && valores.saldo_valor.trim()) {
    const r = validarMovimento(
      {
        tipo: "saldo_inicial",
        data: valores.saldo_data,
        valor: valores.saldo_valor,
        investido: valores.saldo_investido,
        resgateTotal: false,
        observacao: "",
      },
      hojeEmSaoPaulo(),
    );
    if (r.erros.valor) todos.saldo_valor = r.erros.valor;
    if (r.erros.data) todos.saldo_data = r.erros.data;
    if (r.erros.investido) todos.saldo_investido = r.erros.investido;
    saldo = r.movimento;
  }
  if (!titulo || Object.keys(todos).length) return { erros: todos, valores };
  // Previdência é sempre da pessoa.
  const campos = { ...titulo, conta_id: valores.conta_id, empresa_id: previdencia ? null : valores.empresa_id || null };
  const supabase = await createClient();
  const { data, error } = await (id
    ? supabase.from("titulos_renda_fixa").update(campos).eq("id", id).select("id").single()
    : supabase.from("titulos_renda_fixa").insert(campos).select("id").single());
  if (error || !data) return { mensagem: mensagemDeErro(error), valores };
  if (saldo) {
    const { error: erroSaldo } = await supabase.from("movimentos_renda_fixa").insert({
      titulo_id: data.id,
      tipo: "saldo_inicial",
      data: saldo.data,
      valor: saldo.valor,
      investido: saldo.investido,
      resgate_total: false,
    });
    if (erroSaldo) {
      // Sem o saldo, o título ficaria zerado: desfaz para a pessoa tentar de novo.
      await supabase.from("titulos_renda_fixa").delete().eq("id", data.id);
      return { mensagem: mensagemDeErro(erroSaldo), valores };
    }
  }
  redirect(`${BASE}/${data.id}${id ? "?salvo=titulo" : saldo ? "?salvo=saldo_inicial" : "?novo=1"}`);
}

/** Exclui o título com todos os movimentos. */
export async function excluirTitulo(_anterior: EstadoRendaFixa, formData: FormData): Promise<EstadoRendaFixa> {
  const id = texto(formData, "id");
  const supabase = await createClient();
  const { error } = await supabase.from("titulos_renda_fixa").delete().eq("id", id);
  if (error) return { mensagem: mensagemDeErro(error) };
  // A despesa das contribuições fica em Lançamentos (só perde a ligação com o plano).
  redirect(`/patrimonio/investimentos?excluido=${texto(formData, "previdencia") ? "previdencia" : "renda-fixa"}`);
}

/** Saldo inicial, aplicação, resgate ou valor do extrato. */
export async function salvarMovimento(_anterior: EstadoRendaFixa, formData: FormData): Promise<EstadoRendaFixa> {
  const tituloId = texto(formData, "titulo_id");
  const valores = Object.fromEntries(
    ["tipo", "data", "valor", "investido", "resgate_total", "observacao", "lancar_despesa", "despesa_conta_id", "despesa_categoria_id"].map((c) => [
      c,
      texto(formData, c),
    ]),
  );
  const { erros, movimento } = validarMovimento(
    {
      tipo: valores.tipo,
      data: valores.data,
      valor: valores.valor,
      investido: valores.investido,
      resgateTotal: valores.resgate_total === "sim",
      observacao: valores.observacao,
    },
    hojeEmSaoPaulo(),
  );
  // Previdência: a contribuição também vira uma despesa paga em Lançamentos (decisão do dono, 10/12/2026).
  const comDespesa = valores.tipo === "aplicacao" && valores.lancar_despesa === "sim";
  const todos: EstadoRendaFixa["erros"] = { ...erros };
  if (comDespesa && !valores.despesa_conta_id) todos.despesa_conta_id = "Escolha a conta de onde saiu o dinheiro.";
  if (comDespesa && !valores.despesa_categoria_id) todos.despesa_categoria_id = "Escolha a categoria da despesa.";
  if (!movimento || Object.keys(todos).length) return { erros: todos, valores };
  const supabase = await createClient();
  let lancamentoId: string | null = null;
  if (comDespesa) {
    const { data: titulo } = await supabase.from("titulos_renda_fixa").select("nome, tipo").eq("id", tituloId).maybeSingle();
    if (!titulo || titulo.tipo !== TIPO_PREVIDENCIA) return { mensagem: "Plano de previdência não encontrado.", valores };
    const { data: lancamento, error: erroLancamento } = await supabase
      .from("lancamentos")
      .insert({
        tipo: "despesa",
        data_lancamento: hojeEmSaoPaulo(),
        data_vencimento: movimento.data,
        data_pagamento: movimento.data,
        valor: movimento.valor,
        conta_id: valores.despesa_conta_id,
        categoria_id: valores.despesa_categoria_id,
        observacao: `Contribuição à previdência: ${titulo.nome}`.slice(0, 500),
      })
      .select("id")
      .single();
    if (erroLancamento || !lancamento) return { mensagem: mensagemDeErro(erroLancamento), valores };
    lancamentoId = lancamento.id;
  }
  const { error } = await supabase.from("movimentos_renda_fixa").insert({
    lancamento_id: lancamentoId,
    titulo_id: tituloId,
    tipo: movimento.tipo,
    data: movimento.data,
    valor: movimento.valor,
    investido: movimento.investido,
    resgate_total: movimento.resgateTotal,
    observacao: movimento.observacao,
  });
  if (error) {
    // Sem o registro no plano, a despesa ficaria solta: desfaz.
    if (lancamentoId) await supabase.from("lancamentos").delete().eq("id", lancamentoId);
    if (error.code === "23505" && (error.message ?? "").includes("saldo_inicial"))
      return { mensagem: "Este título já tem saldo inicial. Para mudar, apague o atual no histórico e registre de novo.", valores };
    return { mensagem: mensagemDeErro(error), valores };
  }
  redirect(`${BASE}/${tituloId}?salvo=${movimento.tipo}&n=${Date.now()}`);
}

export async function apagarMovimento(tituloId: string, movimentoId: string) {
  const supabase = await createClient();
  const { data: movimento } = await supabase.from("movimentos_renda_fixa").select("lancamento_id").eq("id", movimentoId).maybeSingle();
  const { error } = await supabase.from("movimentos_renda_fixa").delete().eq("id", movimentoId);
  // A contribuição da previdência leva junto a despesa que ela criou em Lançamentos.
  if (!error && movimento?.lancamento_id) await supabase.from("lancamentos").delete().eq("id", movimento.lancamento_id);
  if (error) redirect(`${BASE}/${tituloId}?erro=${encodeURIComponent(mensagemDeErro(error))}`);
  redirect(`${BASE}/${tituloId}?apagado=1`);
}
