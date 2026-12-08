"use server";

import { redirect } from "next/navigation";
import { validarJurosContrato, type ErrosJurosContrato } from "@/lib/credito";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import {
  validarItem,
  validarPrestacoes,
  validarValor,
  type ErrosItem,
  type ErrosPrestacoes,
  type Especie,
} from "@/lib/patrimonio";
import { createClient } from "@/lib/supabase/server";

// Ações da tela Patrimônio (R10). Cada consulta passa pela proteção por usuário do
// banco (RLS): só o dono lê e altera os próprios bens e dívidas.

export type EstadoItem = {
  mensagem?: string;
  erros?: ErrosItem & ErrosPrestacoes & ErrosJurosContrato;
  /** O que foi digitado, para não perder os campos quando houver erro. */
  valores?: Record<string, string>;
};

const CAMPOS_PRESTACOES = ["forma", "valor_divida", "prestacoes_total", "prestacao_inicial", "valor_prestacao", "primeiro_vencimento", "conta_id", "categoria_id", "tipo_credito", "data_contrato", "taxa_contrato", "taxa_contrato_periodo"];

/** Lê e valida as prestações do formulário (R22). */
function lerPrestacoes(formData: FormData) {
  return validarPrestacoes({
    valorDivida: texto(formData, "valor_divida"),
    total: texto(formData, "prestacoes_total"),
    proxima: texto(formData, "prestacao_inicial"),
    valor: texto(formData, "valor_prestacao"),
    vencimento: texto(formData, "primeiro_vencimento"),
    contaId: texto(formData, "conta_id"),
    categoriaId: texto(formData, "categoria_id"),
  });
}

const especieDe = (v: FormDataEntryValue | null): Especie => (v === "divida" ? "divida" : "bem");
const caminho = (especie: Especie, id: string) => `/patrimonio/${especie === "bem" ? "bens" : "dividas"}/${id}`;
const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");

/** Cria (sem id, com o primeiro valor) ou altera (com id) um bem ou dívida. */
export async function salvarItem(_anterior: EstadoItem, formData: FormData): Promise<EstadoItem> {
  const especie = especieDe(formData.get("especie"));
  const id = texto(formData, "id");
  const hoje = hojeEmSaoPaulo();
  const { erros, item } = validarItem(especie, {
    nome: texto(formData, "nome"),
    tipo: texto(formData, "tipo"),
    observacao: texto(formData, "observacao"),
    dataFim: texto(formData, "data_fim"),
  });
  const supabase = await createClient();
  const valores = Object.fromEntries(CAMPOS_PRESTACOES.map((c) => [c, texto(formData, c)]));

  // Dívida em prestações (R22): no cadastro, escolhida em "forma"; na edição, vem do banco.
  let anterior: { prestacoes_total: number | null; prestacao_inicial: number | null; primeiro_vencimento: string | null; data_quitacao: string | null } | null = null;
  if (especie === "divida" && id) {
    const { data: atual } = await supabase
      .from("dividas")
      .select("prestacoes_total, prestacao_inicial, primeiro_vencimento, data_quitacao")
      .eq("id", id)
      .maybeSingle();
    anterior = atual;
  }
  const emPrestacoes = especie === "divida" && (id ? Boolean(anterior?.prestacoes_total) : texto(formData, "forma") === "prestacoes");
  const lidas = emPrestacoes
    ? id
      ? validarPrestacoes({
          valorDivida: texto(formData, "valor_divida"),
          total: String(anterior!.prestacoes_total),
          proxima: String(anterior!.prestacao_inicial),
          vencimento: anterior!.primeiro_vencimento ?? "",
          valor: texto(formData, "valor_prestacao"),
          contaId: texto(formData, "conta_id"),
          categoriaId: texto(formData, "categoria_id"),
        })
      : lerPrestacoes(formData)
    : null;

  // Para comparar os juros com a média do Banco Central (R23); tudo opcional.
  const juros = emPrestacoes
    ? validarJurosContrato(
        { tipo: texto(formData, "tipo_credito"), data: texto(formData, "data_contrato"), taxa: texto(formData, "taxa_contrato"), periodo: texto(formData, "taxa_contrato_periodo") },
        hoje,
      )
    : null;

  const primeiro = id || emPrestacoes ? null : validarValor(especie, { valor: texto(formData, "valor"), data: texto(formData, "data") }, hoje);
  const todos = { ...erros, ...(primeiro?.erros ?? {}), ...(lidas?.erros ?? {}), ...(juros?.erros ?? {}) };
  if (!item || Object.keys(todos).length > 0) return { erros: todos, valores };
  const p = lidas?.prestacoes;
  const j = juros?.dados;

  const bemLigado = texto(formData, "bem_id") || null;
  const camposDivida = {
    nome: item.nome,
    tipo: item.tipo,
    observacao: item.observacao,
    data_quitacao: item.dataFim,
    bem_id: bemLigado,
    ativo: !item.dataFim,
    ...(p
      ? id
        ? { valor_divida: p.valorDivida, valor_prestacao: p.valor, conta_id: p.contaId, categoria_id: p.categoriaId }
        : {
            valor_divida: p.valorDivida,
            prestacoes_total: p.total,
            prestacao_inicial: p.inicial,
            valor_prestacao: p.valor,
            primeiro_vencimento: p.vencimento,
            conta_id: p.contaId,
            categoria_id: p.categoriaId,
          }
      : {}),
    ...(p && j
      ? { tipo_credito: j.tipoCredito, data_contrato: j.dataContrato, taxa_contrato: j.taxaContrato, taxa_contrato_periodo: j.taxaContratoPeriodo }
      : {}),
  };
  const { data, error } =
    especie === "bem"
      ? await (id
          ? supabase.from("bens").update({ nome: item.nome, tipo: item.tipo, observacao: item.observacao, data_saida: item.dataFim, ativo: !item.dataFim }).eq("id", id).select("id").single()
          : supabase.from("bens").insert({ nome: item.nome, tipo: item.tipo, observacao: item.observacao, data_saida: item.dataFim, ativo: !item.dataFim }).select("id").single())
      : await (id
          ? supabase.from("dividas").update(camposDivida).eq("id", id).select("id").single()
          : supabase.from("dividas").insert(camposDivida).select("id").single());
  if (error || !data) return { mensagem: mensagemDeErro(error), valores };

  if (p && !id) {
    // Cria todas as prestações em aberto e o saldo inicial (prestações × valor).
    const r = await supabase.rpc("gerar_prestacoes_divida", { p_id: data.id });
    if (r.error) {
      await supabase.from("dividas").delete().eq("id", data.id);
      return { mensagem: mensagemDeErro(r.error), valores };
    }
    redirect(`${caminho(especie, data.id)}?criadas=${r.data ?? 0}`);
  }
  if (p && id) {
    // Valor, conta ou categoria: mudam as em aberto do mês atual em diante.
    const r = await supabase.rpc("aplicar_prestacoes_divida", { p_id: id });
    if (r.error) return { mensagem: mensagemDeErro(r.error), valores };
    // Quitada antes do fim: saem as em aberto a partir da data da quitação.
    if (item.dataFim && item.dataFim !== anterior?.data_quitacao) {
      const q = await supabase.rpc("quitar_prestacoes_divida", { p_id: id, p_data: item.dataFim });
      if (q.error) return { mensagem: mensagemDeErro(q.error), valores };
    }
  }

  if (primeiro) {
    const r =
      especie === "bem"
        ? await supabase.from("avaliacoes_bens").insert({ bem_id: data.id, data: primeiro.data!, valor: primeiro.valor! })
        : await supabase.from("saldos_dividas").insert({ divida_id: data.id, data: primeiro.data!, saldo: primeiro.valor! });
    if (r.error) {
      // Sem o valor, o cadastro ficaria pela metade: desfaz.
      await supabase.from(especie === "bem" ? "bens" : "dividas").delete().eq("id", data.id);
      return { mensagem: mensagemDeErro(r.error) };
    }
    redirect(`/patrimonio?salvo=${especie}`);
  }
  redirect(caminho(especie, data.id));
}

/** Registra um novo valor (bem) ou saldo devedor (dívida). Na mesma data, substitui. */
export async function registrarValor(_anterior: EstadoItem, formData: FormData): Promise<EstadoItem> {
  const especie = especieDe(formData.get("especie"));
  const id = texto(formData, "id");
  const { erros, valor, data } = validarValor(especie, { valor: texto(formData, "valor"), data: texto(formData, "data") }, hojeEmSaoPaulo());
  if (valor === undefined || !data) return { erros };

  const supabase = await createClient();
  const { error } =
    especie === "bem"
      ? await supabase.from("avaliacoes_bens").upsert({ bem_id: id, data, valor }, { onConflict: "bem_id,data" })
      : await supabase.from("saldos_dividas").upsert({ divida_id: id, data, saldo: valor }, { onConflict: "divida_id,data" });
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect(caminho(especie, id));
}

/** Apaga um registro do histórico (o primeiro valor não pode ficar sem nenhum). */
export async function apagarValor(especie: Especie, itemId: string, registroId: string) {
  const supabase = await createClient();
  const { count } =
    especie === "bem"
      ? await supabase.from("avaliacoes_bens").select("id", { count: "exact", head: true }).eq("bem_id", itemId)
      : await supabase.from("saldos_dividas").select("id", { count: "exact", head: true }).eq("divida_id", itemId);
  if ((count ?? 0) > 1) await supabase.from(especie === "bem" ? "avaliacoes_bens" : "saldos_dividas").delete().eq("id", registroId);
  redirect(caminho(especie, itemId));
}

/** Exclui o bem ou a dívida com todo o histórico. */
export async function excluirItem(_anterior: EstadoItem, formData: FormData): Promise<EstadoItem> {
  const especie = especieDe(formData.get("especie"));
  const id = texto(formData, "id");
  const supabase = await createClient();
  if (especie === "divida") {
    // Prestações em aberto saem junto; as pagas ficam em Lançamentos (sem a ligação).
    const r = await supabase.from("lancamentos").delete().eq("divida_id", id).is("data_pagamento", null);
    if (r.error) return { mensagem: mensagemDeErro(r.error) };
  }
  const { error } = await supabase.from(especie === "bem" ? "bens" : "dividas").delete().eq("id", id);
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect(`/patrimonio?excluido=${especie}`);
}
