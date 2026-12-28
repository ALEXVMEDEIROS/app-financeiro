"use server";

import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { nomeDaEtapa, validarGasto, validarImovel, validarVenda, type ErrosImovel } from "@/lib/imoveis-venda";
import { createClient } from "@/lib/supabase/server";

// Ações dos imóveis para venda. Tudo passa pela proteção por usuário do banco (RLS).

export type EstadoImovel = {
  mensagem?: string;
  erros?: ErrosImovel & { conta_id?: string; categoria_id?: string };
  valores?: Record<string, string>;
};

type Cliente = Awaited<ReturnType<typeof createClient>>;
const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");
const ler = (f: FormData, campos: string[]) => Object.fromEntries(campos.map((c) => [c, texto(f, c)]));
const BASE = "/patrimonio/investimentos/imoveis";

/** Cria (sem id) ou altera (com id) o imóvel. */
export async function salvarImovel(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const id = texto(formData, "id");
  const valores = ler(formData, ["nome", "empresa_id", "valor_previsto", "observacao"]);
  const { erros, imovel } = validarImovel({ nome: valores.nome, valorPrevisto: valores.valor_previsto, observacao: valores.observacao });
  if (!imovel) return { erros, valores };
  const campos = { ...imovel, empresa_id: valores.empresa_id || null };
  const supabase = await createClient();
  const { data, error } = await (id
    ? supabase.from("imoveis_venda").update(campos).eq("id", id).select("id").single()
    : supabase.from("imoveis_venda").insert(campos).select("id").single());
  if (error || !data) return { mensagem: mensagemDeErro(error), valores };
  redirect(`${BASE}/${data.id}?${id ? "salvo=imovel" : "novo=1"}`);
}

/**
 * Cria em Lançamentos a despesa (ou receita) já paga. Se a conta for de um dono e o imóvel de
 * outro, entra como mistura (R24), para a pessoa acertar na tela da empresa.
 */
async function lancar(
  supabase: Cliente,
  l: { tipo: "despesa" | "receita"; data: string; valor: number; conta: string; categoria: string; dono: string | null; observacao: string },
) {
  const { data: conta } = await supabase.from("contas_financeiras").select("empresa_id").eq("id", l.conta).maybeSingle();
  if (!conta) return { mensagem: "Conta não encontrada. Atualize a página e escolha de novo." };
  const misturado = conta.empresa_id !== l.dono;
  const { data, error } = await supabase
    .from("lancamentos")
    .insert({
      tipo: l.tipo,
      data_lancamento: hojeEmSaoPaulo(),
      data_vencimento: l.data,
      data_pagamento: l.data,
      valor: l.valor,
      conta_id: l.conta,
      categoria_id: l.categoria,
      misturado,
      dono_empresa_id: misturado ? l.dono : null,
      observacao: l.observacao.slice(0, 500),
    })
    .select("id")
    .single();
  return error || !data ? { mensagem: mensagemDeErro(error) } : { id: data.id };
}

const errosDoLancamento = (valores: Record<string, string>, tipo: "despesa" | "receita") => ({
  ...(valores.conta_id ? {} : { conta_id: tipo === "despesa" ? "Escolha a conta de onde saiu o dinheiro." : "Escolha a conta em que o dinheiro entrou." }),
  ...(valores.categoria_id ? {} : { categoria_id: `Escolha a categoria da ${tipo}.` }),
});

/** Registra um gasto; se a pessoa quiser, ele vira também uma despesa paga em Lançamentos. */
export async function salvarGasto(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const imovelId = texto(formData, "imovel_id");
  const valores = ler(formData, ["etapa", "data", "valor", "descricao", "lancar"]);
  Object.assign(valores, { conta_id: texto(formData, "gasto_conta_id"), categoria_id: texto(formData, "gasto_categoria_id") });
  const { erros, gasto } = validarGasto({ etapa: valores.etapa, data: valores.data, valor: valores.valor, descricao: valores.descricao }, hojeEmSaoPaulo());
  const comDespesa = valores.lancar === "sim";
  const todos: EstadoImovel["erros"] = { ...erros, ...(comDespesa ? errosDoLancamento(valores, "despesa") : {}) };
  if (!gasto || Object.keys(todos).length) return { erros: todos, valores };
  const supabase = await createClient();
  const { data: imovel } = await supabase.from("imoveis_venda").select("nome, empresa_id").eq("id", imovelId).maybeSingle();
  if (!imovel) return { mensagem: "Imóvel não encontrado. Atualize a página.", valores };
  let lancamentoId: string | null = null;
  if (comDespesa) {
    const r = await lancar(supabase, {
      tipo: "despesa",
      data: gasto.data,
      valor: gasto.valor,
      conta: valores.conta_id,
      categoria: valores.categoria_id,
      dono: imovel.empresa_id,
      observacao: `${imovel.nome}: ${gasto.descricao ?? nomeDaEtapa(gasto.etapa)}`,
    });
    if (!r.id) return { mensagem: r.mensagem, valores };
    lancamentoId = r.id;
  }
  const { error } = await supabase.from("gastos_imoveis").insert({ ...gasto, imovel_id: imovelId, lancamento_id: lancamentoId });
  if (error) {
    // Sem o gasto, a despesa ficaria solta: desfaz.
    if (lancamentoId) await supabase.from("lancamentos").delete().eq("id", lancamentoId);
    return { mensagem: mensagemDeErro(error), valores };
  }
  redirect(`${BASE}/${imovelId}?salvo=gasto&n=${Date.now()}`);
}

/** Apaga o gasto e a despesa criada junto com ele. */
export async function apagarGasto(imovelId: string, gastoId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("gastos_imoveis").delete().eq("id", gastoId).eq("imovel_id", imovelId).select("lancamento_id").maybeSingle();
  if (!data) redirect(`${BASE}/${imovelId}?erro=apagar`);
  if (data.lancamento_id) await supabase.from("lancamentos").delete().eq("id", data.lancamento_id);
  redirect(`${BASE}/${imovelId}?salvo=apagado`);
}

/** Registra a venda; se a pessoa quiser, o valor vira também uma receita em Lançamentos. */
export async function registrarVenda(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const imovelId = texto(formData, "imovel_id");
  const valores = ler(formData, ["data_venda", "valor_venda", "lancar"]);
  Object.assign(valores, { conta_id: texto(formData, "venda_conta_id"), categoria_id: texto(formData, "venda_categoria_id") });
  const { erros, venda } = validarVenda({ data: valores.data_venda, valor: valores.valor_venda }, hojeEmSaoPaulo());
  const comReceita = valores.lancar === "sim";
  const todos: EstadoImovel["erros"] = { ...erros, ...(comReceita ? errosDoLancamento(valores, "receita") : {}) };
  if (!venda || Object.keys(todos).length) return { erros: todos, valores };
  const supabase = await createClient();
  const { data: imovel } = await supabase.from("imoveis_venda").select("nome, empresa_id, data_venda").eq("id", imovelId).maybeSingle();
  if (!imovel) return { mensagem: "Imóvel não encontrado. Atualize a página.", valores };
  if (imovel.data_venda) return { mensagem: "A venda deste imóvel já está registrada. Atualize a página.", valores };
  let lancamentoId: string | null = null;
  if (comReceita) {
    const r = await lancar(supabase, {
      tipo: "receita",
      data: venda.data_venda,
      valor: venda.valor_venda,
      conta: valores.conta_id,
      categoria: valores.categoria_id,
      dono: imovel.empresa_id,
      observacao: `Venda: ${imovel.nome}`,
    });
    if (!r.id) return { mensagem: r.mensagem, valores };
    lancamentoId = r.id;
  }
  // Só grava se ainda não estiver vendido (dois cliques não criam duas receitas).
  const { data, error } = await supabase
    .from("imoveis_venda")
    .update({ ...venda, venda_lancamento_id: lancamentoId })
    .eq("id", imovelId)
    .is("data_venda", null)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (lancamentoId) await supabase.from("lancamentos").delete().eq("id", lancamentoId);
    return { mensagem: error ? mensagemDeErro(error) : "A venda deste imóvel já está registrada. Atualize a página.", valores };
  }
  redirect(`${BASE}/${imovelId}?salvo=venda`);
}

/** Volta o imóvel para "em andamento"; a receita criada com a venda sai junto. */
export async function desfazerVenda(imovelId: string) {
  const supabase = await createClient();
  const { data: imovel } = await supabase.from("imoveis_venda").select("venda_lancamento_id").eq("id", imovelId).maybeSingle();
  const { error } = await supabase
    .from("imoveis_venda")
    .update({ data_venda: null, valor_venda: null, venda_lancamento_id: null })
    .eq("id", imovelId);
  if (error) redirect(`${BASE}/${imovelId}?erro=venda`);
  if (imovel?.venda_lancamento_id) await supabase.from("lancamentos").delete().eq("id", imovel.venda_lancamento_id);
  redirect(`${BASE}/${imovelId}?salvo=desfeita`);
}

/** Exclui o imóvel e os gastos. As despesas e receitas ficam em Lançamentos. */
export async function excluirImovel(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const supabase = await createClient();
  const { error } = await supabase.from("imoveis_venda").delete().eq("id", texto(formData, "id"));
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect("/patrimonio/investimentos?excluido=imovel");
}
