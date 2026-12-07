"use server";

import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { validarItem, validarValor, type ErrosItem, type Especie } from "@/lib/patrimonio";
import { createClient } from "@/lib/supabase/server";

// Ações da tela Patrimônio (R10). Cada consulta passa pela proteção por usuário do
// banco (RLS): só o dono lê e altera os próprios bens e dívidas.

export type EstadoItem = { mensagem?: string; erros?: ErrosItem };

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
  const primeiro = id ? null : validarValor(especie, { valor: texto(formData, "valor"), data: texto(formData, "data") }, hoje);
  const todos = { ...erros, ...(primeiro?.erros ?? {}) };
  if (!item || Object.keys(todos).length > 0) return { erros: todos };

  const supabase = await createClient();
  const bemLigado = texto(formData, "bem_id") || null;
  const { data, error } =
    especie === "bem"
      ? await (id
          ? supabase.from("bens").update({ nome: item.nome, tipo: item.tipo, observacao: item.observacao, data_saida: item.dataFim, ativo: !item.dataFim }).eq("id", id).select("id").single()
          : supabase.from("bens").insert({ nome: item.nome, tipo: item.tipo, observacao: item.observacao, data_saida: item.dataFim, ativo: !item.dataFim }).select("id").single())
      : await (id
          ? supabase.from("dividas").update({ nome: item.nome, tipo: item.tipo, observacao: item.observacao, data_quitacao: item.dataFim, bem_id: bemLigado, ativo: !item.dataFim }).eq("id", id).select("id").single()
          : supabase.from("dividas").insert({ nome: item.nome, tipo: item.tipo, observacao: item.observacao, data_quitacao: item.dataFim, bem_id: bemLigado, ativo: !item.dataFim }).select("id").single());
  if (error || !data) return { mensagem: mensagemDeErro(error) };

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
  const { error } = await supabase.from(especie === "bem" ? "bens" : "dividas").delete().eq("id", id);
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect(`/patrimonio?excluido=${especie}`);
}
