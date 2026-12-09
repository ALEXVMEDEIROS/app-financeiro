"use server";

import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { validarMovimento, validarTitulo, type ErrosMovimento, type ErrosTitulo } from "@/lib/renda-fixa";
import { createClient } from "@/lib/supabase/server";

// Ações da renda fixa (R14, etapa 3). Tudo passa pela proteção por usuário do banco (RLS).

export type EstadoRendaFixa = {
  mensagem?: string;
  erros?: ErrosTitulo & ErrosMovimento & { conta_id?: string };
  valores?: Record<string, string>;
};

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");
const BASE = "/patrimonio/investimentos/renda-fixa";

/** Cria (sem id) ou altera (com id) um título. */
export async function salvarTitulo(_anterior: EstadoRendaFixa, formData: FormData): Promise<EstadoRendaFixa> {
  const id = texto(formData, "id");
  const valores = Object.fromEntries(
    ["tipo", "nome", "indexador", "taxa", "vencimento", "conta_id", "observacao"].map((c) => [c, texto(formData, c)]),
  );
  const { erros, titulo } = validarTitulo({
    tipo: valores.tipo,
    nome: valores.nome,
    indexador: valores.indexador,
    taxa: valores.taxa,
    vencimento: valores.vencimento,
    observacao: valores.observacao,
  });
  // Toda aplicação fica numa instituição (banco ou corretora), cadastrada como conta.
  const todos: EstadoRendaFixa["erros"] = { ...erros };
  if (!valores.conta_id) todos.conta_id = "Escolha o banco ou a corretora onde a aplicação está (ou cadastre uma conta nova).";
  if (!titulo || Object.keys(todos).length) return { erros: todos, valores };
  const campos = { ...titulo, conta_id: valores.conta_id };
  const supabase = await createClient();
  const { data, error } = await (id
    ? supabase.from("titulos_renda_fixa").update(campos).eq("id", id).select("id").single()
    : supabase.from("titulos_renda_fixa").insert(campos).select("id").single());
  if (error || !data) return { mensagem: mensagemDeErro(error), valores };
  redirect(`${BASE}/${data.id}${id ? "?salvo=titulo" : "?novo=1"}`);
}

/** Exclui o título com todos os movimentos. */
export async function excluirTitulo(_anterior: EstadoRendaFixa, formData: FormData): Promise<EstadoRendaFixa> {
  const id = texto(formData, "id");
  const supabase = await createClient();
  const { error } = await supabase.from("titulos_renda_fixa").delete().eq("id", id);
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect("/patrimonio/investimentos?excluido=renda-fixa");
}

/** Saldo inicial, aplicação, resgate ou valor do extrato. */
export async function salvarMovimento(_anterior: EstadoRendaFixa, formData: FormData): Promise<EstadoRendaFixa> {
  const tituloId = texto(formData, "titulo_id");
  const valores = Object.fromEntries(
    ["tipo", "data", "valor", "investido", "resgate_total", "observacao"].map((c) => [c, texto(formData, c)]),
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
  if (!movimento) return { erros, valores };
  const supabase = await createClient();
  const { error } = await supabase.from("movimentos_renda_fixa").insert({
    titulo_id: tituloId,
    tipo: movimento.tipo,
    data: movimento.data,
    valor: movimento.valor,
    investido: movimento.investido,
    resgate_total: movimento.resgateTotal,
    observacao: movimento.observacao,
  });
  if (error) {
    if (error.code === "23505" && (error.message ?? "").includes("saldo_inicial"))
      return { mensagem: "Este título já tem saldo inicial. Para mudar, apague o atual no histórico e registre de novo.", valores };
    return { mensagem: mensagemDeErro(error), valores };
  }
  redirect(`${BASE}/${tituloId}?salvo=${movimento.tipo}&n=${Date.now()}`);
}

export async function apagarMovimento(tituloId: string, movimentoId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("movimentos_renda_fixa").delete().eq("id", movimentoId);
  if (error) redirect(`${BASE}/${tituloId}?erro=${encodeURIComponent(mensagemDeErro(error))}`);
  redirect(`${BASE}/${tituloId}?apagado=1`);
}
