"use server";

import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { acertosPossiveis } from "@/lib/empresas";
import { nomeDaEtapa, validarBem, validarGasto, validarImovel, validarVenda, type ErrosImovel } from "@/lib/imoveis-venda";
import { createClient } from "@/lib/supabase/server";

// Ações do investimento em imóveis. Tudo passa pela proteção por usuário do banco (RLS).

export type EstadoImovel = {
  mensagem?: string;
  erros?: ErrosImovel & { conta_id?: string };
  valores?: Record<string, string>;
};

type Cliente = Awaited<ReturnType<typeof createClient>>;
const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");
const ler = (f: FormData, campos: string[]) => Object.fromEntries(campos.map((c) => [c, texto(f, c)]));
const BASE = "/patrimonio/investimentos/imoveis";

/** Cria (sem id) ou altera (com id) o imóvel. */
export async function salvarImovel(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const id = texto(formData, "id");
  const valores = ler(formData, ["nome", "empresa_id", "unidades", "saldo_inicial", "data_saldo_inicial", "valor_previsto", "plano", "total_previsto", "observacao"]);
  const { erros, imovel } = validarImovel(
    {
      nome: valores.nome,
      unidades: valores.unidades,
      saldoInicial: valores.saldo_inicial,
      dataSaldo: valores.data_saldo_inicial,
      valorPrevisto: valores.valor_previsto,
      plano: valores.plano,
      totalPrevisto: valores.total_previsto,
      observacao: valores.observacao,
    },
    hojeEmSaoPaulo(),
  );
  if (!imovel) return { erros, valores };
  const campos = { ...imovel, empresa_id: valores.empresa_id || null };
  const supabase = await createClient();
  const { data, error } = await (id
    ? supabase.from("imoveis_venda").update(campos).eq("id", id).select("id").single()
    : supabase.from("imoveis_venda").insert(campos).select("id").single());
  if (error || !data) {
    const vendidas = error?.message?.includes("Unidades vendidas");
    if (vendidas) return { erros: { unidades: "Já foram vendidas mais unidades do que isso. Confira as vendas." }, valores };
    return { mensagem: mensagemDeErro(error), valores };
  }
  redirect(`${BASE}/${data.id}?${id ? "salvo=imovel" : "novo=1"}`);
}

/**
 * Leva o dinheiro da conta para o imóvel, ou do imóvel para a conta na venda: uma transferência, que
 * muda o saldo e não é despesa nem receita. Se a conta é de um dono e o imóvel de outro (R24), o
 * dinheiro passou entre os dois, e o acerto diz como (aporte, lucros, empréstimo…).
 */
async function transferir(
  supabase: Cliente,
  t: { sentido: "para_o_imovel" | "para_a_conta"; imovelId: string; data: string; valor: number; conta: string; acerto: string; dono: string | null; observacao: string },
) {
  const { data: conta } = await supabase.from("contas_financeiras").select("empresa_id").eq("id", t.conta).maybeSingle();
  if (!conta) return { mensagem: "Conta não encontrada. Atualize a página e escolha de novo." };
  const sai = t.sentido === "para_o_imovel";
  const acertos = sai ? acertosPossiveis(conta.empresa_id, t.dono) : acertosPossiveis(t.dono, conta.empresa_id);
  const { data, error } = await supabase
    .from("lancamentos")
    .insert({
      tipo: "transferencia",
      investimento_imovel: true,
      imovel_id: t.imovelId,
      data_lancamento: hojeEmSaoPaulo(),
      data_vencimento: t.data,
      data_pagamento: t.data,
      valor: t.valor,
      conta_id: sai ? t.conta : null,
      conta_destino_id: sai ? null : t.conta,
      tipo_retirada: acertos.find((a) => a.valor === t.acerto)?.valor ?? null,
      observacao: t.observacao.slice(0, 500),
    })
    .select("id")
    .single();
  return error || !data ? { mensagem: mensagemDeErro(error) } : { id: data.id };
}

/** Registra um pagamento; se ele saiu de uma conta do app, o dinheiro vai dela para o imóvel (não é despesa). */
export async function salvarGasto(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const imovelId = texto(formData, "imovel_id");
  const valores = ler(formData, ["etapa", "data", "valor", "credor", "descricao", "venda_id", "lancar"]);
  Object.assign(valores, { conta_id: texto(formData, "gasto_conta_id"), acerto: texto(formData, "gasto_acerto") });
  const { erros, gasto } = validarGasto({ etapa: valores.etapa, data: valores.data, valor: valores.valor, credor: valores.credor, descricao: valores.descricao }, hojeEmSaoPaulo());
  const pelaConta = valores.lancar === "sim";
  const todos: EstadoImovel["erros"] = { ...erros, ...(pelaConta && !valores.conta_id ? { conta_id: "Escolha a conta de onde saiu o dinheiro." } : {}) };
  if (!gasto || Object.keys(todos).length) return { erros: todos, valores };
  const supabase = await createClient();
  const { data: imovel } = await supabase.from("imoveis_venda").select("nome, empresa_id").eq("id", imovelId).maybeSingle();
  if (!imovel) return { mensagem: "Imóvel não encontrado. Atualize a página.", valores };
  let lancamentoId: string | null = null;
  if (pelaConta) {
    const r = await transferir(supabase, {
      sentido: "para_o_imovel",
      imovelId,
      data: gasto.data,
      valor: gasto.valor,
      conta: valores.conta_id,
      acerto: valores.acerto,
      dono: imovel.empresa_id,
      observacao: `${imovel.nome}: ${gasto.descricao ?? nomeDaEtapa(gasto.etapa)}${gasto.credor ? ` (${gasto.credor})` : ""}`,
    });
    if (!r.id) return { mensagem: r.mensagem, valores };
    lancamentoId = r.id;
  }
  const { error } = await supabase.from("gastos_imoveis").insert({ ...gasto, imovel_id: imovelId, lancamento_id: lancamentoId, venda_id: gasto.etapa === "venda" ? valores.venda_id || null : null });
  if (error) {
    // Sem o pagamento, a transferência ficaria solta: desfaz.
    if (lancamentoId) await supabase.from("lancamentos").delete().eq("id", lancamentoId);
    return { mensagem: mensagemDeErro(error), valores };
  }
  redirect(`${BASE}/${imovelId}?salvo=${gasto.etapa === "venda" ? "custo" : "gasto"}&n=${Date.now()}`);
}

/** Apaga o pagamento e a transferência criada com ele: o dinheiro volta para o saldo da conta. */
export async function apagarGasto(imovelId: string, gastoId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("gastos_imoveis").delete().eq("id", gastoId).eq("imovel_id", imovelId).select("lancamento_id").maybeSingle();
  if (!data) redirect(`${BASE}/${imovelId}?erro=apagar`);
  if (data.lancamento_id) await supabase.from("lancamentos").delete().eq("id", data.lancamento_id);
  redirect(`${BASE}/${imovelId}?salvo=apagado`);
}

/** Registra a venda (do imóvel ou de unidades); se o dinheiro entrou numa conta do app, vai do imóvel para ela. */
export async function registrarVenda(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const imovelId = texto(formData, "imovel_id");
  const valores = ler(formData, ["data_venda", "valor_venda", "unidades_venda", "descricao_venda", "lancar"]);
  Object.assign(valores, { conta_id: texto(formData, "venda_conta_id"), acerto: texto(formData, "venda_acerto") });
  const supabase = await createClient();
  const [{ data: imovel }, { data: vendas }] = await Promise.all([
    supabase.from("imoveis_venda").select("nome, empresa_id, unidades").eq("id", imovelId).maybeSingle(),
    supabase.from("vendas_imoveis").select("unidades").eq("imovel_id", imovelId),
  ]);
  if (!imovel || !vendas) return { mensagem: "Imóvel não encontrado. Atualize a página.", valores };
  const restantes = imovel.unidades - vendas.reduce((s, v) => s + v.unidades, 0);
  if (restantes < 1) return { mensagem: "Tudo já está vendido. Atualize a página.", valores };
  const { erros, venda } = validarVenda(
    { data: valores.data_venda, valor: valores.valor_venda, unidades: valores.unidades_venda || "1", descricao: valores.descricao_venda },
    hojeEmSaoPaulo(),
    restantes,
  );
  const pelaConta = valores.lancar === "sim";
  const todos: EstadoImovel["erros"] = { ...erros, ...(pelaConta && !valores.conta_id ? { conta_id: "Escolha a conta em que o dinheiro entrou." } : {}) };
  if (!venda || Object.keys(todos).length) return { erros: todos, valores };
  // A venda entra primeiro: se o banco recusar (tudo já vendido), nada muda na conta.
  const { data: nova, error } = await supabase.from("vendas_imoveis").insert({ ...venda, imovel_id: imovelId }).select("id").single();
  if (error || !nova) {
    return { mensagem: error?.message?.includes("Unidades vendidas") ? "Essas unidades já foram vendidas. Atualize a página." : mensagemDeErro(error), valores };
  }
  if (pelaConta) {
    const r = await transferir(supabase, {
      sentido: "para_a_conta",
      imovelId,
      data: venda.data,
      valor: venda.valor,
      conta: valores.conta_id,
      acerto: valores.acerto,
      dono: imovel.empresa_id,
      observacao: `Venda: ${imovel.nome}${venda.descricao ? `, ${venda.descricao}` : ""}`,
    });
    const ligada = r.id ? await supabase.from("vendas_imoveis").update({ lancamento_id: r.id }).eq("id", nova.id) : null;
    if (!r.id || ligada?.error) {
      if (r.id) await supabase.from("lancamentos").delete().eq("id", r.id);
      await supabase.from("vendas_imoveis").delete().eq("id", nova.id);
      return { mensagem: r.mensagem ?? mensagemDeErro(ligada?.error), valores };
    }
  }
  redirect(`${BASE}/${imovelId}?salvo=venda&n=${Date.now()}`);
}

/** Desfaz uma venda; a transferência criada com ela sai junto. Os custos dela continuam no imóvel. */
export async function desfazerVenda(imovelId: string, vendaId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("vendas_imoveis").delete().eq("id", vendaId).eq("imovel_id", imovelId).select("lancamento_id").maybeSingle();
  if (!data) redirect(`${BASE}/${imovelId}?erro=venda`);
  if (data.lancamento_id) await supabase.from("lancamentos").delete().eq("id", data.lancamento_id);
  redirect(`${BASE}/${imovelId}?salvo=desfeita`);
}

/** Exclui o imóvel e os pagamentos. As transferências ficam em Lançamentos: o saldo das contas não muda. */
export async function excluirImovel(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const supabase = await createClient();
  const { error } = await supabase.from("imoveis_venda").delete().eq("id", texto(formData, "id"));
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect("/patrimonio/investimentos?excluido=imovel");
}

/** O imóvel ficou com a pessoa: vira um bem material e deixa de somar nos investimentos. */
export async function passarParaBens(_anterior: EstadoImovel, formData: FormData): Promise<EstadoImovel> {
  const imovelId = texto(formData, "imovel_id");
  const valores = ler(formData, ["valor_bem", "data_bem"]);
  const { erros, bem } = validarBem({ data: valores.data_bem, valor: valores.valor_bem }, hojeEmSaoPaulo());
  if (!bem) return { erros, valores };
  const supabase = await createClient();
  const { data: imovel } = await supabase.from("imoveis_venda").select("nome, empresa_id, bem_id").eq("id", imovelId).maybeSingle();
  if (!imovel) return { mensagem: "Imóvel não encontrado. Atualize a página.", valores };
  if (imovel.bem_id) return { mensagem: "Este imóvel já está nos bens materiais. Atualize a página.", valores };
  if (imovel.empresa_id) return { mensagem: "Este imóvel é da empresa, e os bens materiais são só os seus.", valores };
  const { data: novo, error } = await supabase.from("bens").insert({ nome: imovel.nome, tipo: "imovel" }).select("id").single();
  if (error || !novo) return { mensagem: mensagemDeErro(error), valores };
  const avaliacao = await supabase.from("avaliacoes_bens").insert({ bem_id: novo.id, data: bem.data, valor: bem.valor });
  // Só grava se ainda não passou (dois cliques não criam dois bens).
  const ligado = avaliacao.error
    ? null
    : await supabase.from("imoveis_venda").update({ bem_id: novo.id, data_bem: bem.data }).eq("id", imovelId).is("bem_id", null).select("id").maybeSingle();
  if (!ligado?.data) {
    await supabase.from("bens").delete().eq("id", novo.id);
    return { mensagem: mensagemDeErro(avaliacao.error ?? ligado?.error), valores };
  }
  redirect(`${BASE}/${imovelId}?salvo=bem`);
}

/** Volta o imóvel para os investimentos e apaga o bem criado. */
export async function voltarDosBens(imovelId: string) {
  const supabase = await createClient();
  const { data: imovel } = await supabase.from("imoveis_venda").select("bem_id").eq("id", imovelId).maybeSingle();
  const { error } = imovel?.bem_id ? await supabase.from("bens").delete().eq("id", imovel.bem_id) : { error: null };
  redirect(`${BASE}/${imovelId}?${error ? "erro=bem" : "salvo=voltou"}`);
}
