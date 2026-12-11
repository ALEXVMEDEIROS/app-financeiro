"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { acertosPossiveis, ladosDaMistura, validarEmpresa, type ErrosEmpresa } from "@/lib/empresas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { validarValor } from "@/lib/patrimonio";
import { createClient } from "@/lib/supabase/server";

// Minhas empresas (R24). Cada consulta passa pela proteção por usuário do banco (RLS).

export type EstadoEmpresa = {
  mensagem?: string;
  erros?: ErrosEmpresa & { valor?: string; data?: string };
  valores?: Record<string, string>;
};

const CAMPOS = ["nome", "razao_social", "cnpj", "regime", "participacao", "atividade", "observacao", "data_saida", "valor", "data"];
const texto = (f: FormData, c: string) => String(f.get(c) ?? "");

function revalidar() {
  for (const p of ["/empresas", "/contas", "/patrimonio", "/painel", "/futuro"]) revalidatePath(p);
}

/** Cria (sem id) ou altera (com id) uma empresa. No cadastro, o valor da parte é opcional. */
export async function salvarEmpresa(_anterior: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const id = texto(formData, "id");
  const hoje = hojeEmSaoPaulo();
  const valores = Object.fromEntries(CAMPOS.map((c) => [c, texto(formData, c)]));
  const { erros, empresa } = validarEmpresa(
    {
      nome: valores.nome,
      razaoSocial: valores.razao_social,
      cnpj: valores.cnpj,
      regime: valores.regime,
      participacao: valores.participacao,
      atividade: valores.atividade,
      observacao: valores.observacao,
      dataSaida: valores.data_saida,
    },
    hoje,
  );
  // Valor da parte (só no cadastro): vira um bem do tipo "participação" no patrimônio.
  const comValor = !id && valores.valor.trim() !== "";
  const parte = comValor ? validarValor("bem", { valor: valores.valor, data: valores.data || hoje }, hoje) : null;
  const todos = { ...erros, ...(parte?.erros ?? {}) };
  if (!empresa || Object.keys(todos).length > 0) return { erros: todos, valores };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("empresas").update(empresa).eq("id", id).select("id").single()
    : await supabase.from("empresas").insert(empresa).select("id").single();
  if (error || !data) {
    if (error?.code === "23505") return { erros: { cnpj: "Você já cadastrou uma empresa com este CNPJ." }, valores };
    return { mensagem: mensagemDeErro(error), valores };
  }

  if (id) {
    // O nome do bem da participação acompanha o da empresa; encerrada, o bem sai na mesma data.
    await supabase
      .from("bens")
      .update({ nome: `Participação em ${empresa.nome}`, data_saida: empresa.data_saida, ativo: !empresa.data_saida })
      .eq("empresa_id", id);
  } else if (parte?.valor !== undefined) {
    const r = await criarParticipacao(supabase, data.id, empresa.nome, parte.valor, parte.data!);
    if (r) {
      await supabase.from("empresas").delete().eq("id", data.id);
      return { mensagem: r, valores };
    }
  }
  revalidar();
  redirect(`/empresas/${data.id}${id ? "" : "?criada=1"}`);
}

async function criarParticipacao(supabase: Awaited<ReturnType<typeof createClient>>, empresaId: string, nome: string, valor: number, data: string) {
  const { data: bem, error } = await supabase
    .from("bens")
    .insert({ nome: `Participação em ${nome}`.slice(0, 120), tipo: "participacao", empresa_id: empresaId, observacao: "Criado em Minhas empresas." })
    .select("id")
    .single();
  if (error || !bem) return mensagemDeErro(error);
  const r = await supabase.from("avaliacoes_bens").insert({ bem_id: bem.id, data, valor });
  if (r.error) {
    await supabase.from("bens").delete().eq("id", bem.id);
    return mensagemDeErro(r.error);
  }
  return null;
}

/** Informa o valor da parte de uma empresa que ainda não tem a participação no patrimônio. */
export async function informarParticipacao(_anterior: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const id = texto(formData, "id");
  const hoje = hojeEmSaoPaulo();
  const valores = { valor: texto(formData, "valor"), data: texto(formData, "data") || hoje };
  const parte = validarValor("bem", valores, hoje);
  if (parte.valor === undefined) return { erros: parte.erros, valores };
  const supabase = await createClient();
  const { data: empresa } = await supabase.from("empresas").select("id, nome").eq("id", id).maybeSingle();
  if (!empresa) return { mensagem: "Empresa não encontrada." };
  const r = await criarParticipacao(supabase, empresa.id, empresa.nome, parte.valor, parte.data!);
  if (r) return { mensagem: r, valores };
  revalidar();
  redirect(`/empresas/${id}`);
}

/** Liga (ou desliga) as contas marcadas a esta empresa. */
export async function ligarContas(_anterior: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const id = texto(formData, "id");
  const marcadas = formData.getAll("conta").map(String);
  const supabase = await createClient();
  const { data: empresa } = await supabase.from("empresas").select("id").eq("id", id).maybeSingle();
  if (!empresa) return { mensagem: "Empresa não encontrada." };
  const tirar = await supabase.from("contas_financeiras").update({ empresa_id: null }).eq("empresa_id", id);
  if (tirar.error) return { mensagem: mensagemDeErro(tirar.error) };
  if (marcadas.length) {
    // Só contas que não são de outra empresa nem de um investimento.
    const r = await supabase
      .from("contas_financeiras")
      .update({ empresa_id: id })
      .in("id", marcadas)
      .is("empresa_id", null)
      .eq("exclusiva_investimento", false);
    if (r.error) return { mensagem: mensagemDeErro(r.error) };
  }
  revalidar();
  redirect(`/empresas/${id}?contas=${marcadas.length}`);
}

/** Apaga a empresa. As contas voltam a ser pessoais; a participação sai do patrimônio só se a pessoa pedir. */
export async function excluirEmpresa(_anterior: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const id = texto(formData, "id");
  const supabase = await createClient();
  if (formData.get("apagar_participacao") === "sim") {
    const r = await supabase.from("bens").delete().eq("empresa_id", id);
    if (r.error) return { mensagem: mensagemDeErro(r.error) };
  }
  const { error } = await supabase.from("empresas").delete().eq("id", id);
  if (error) return { mensagem: mensagemDeErro(error) };
  revalidar();
  redirect("/empresas?excluida=1");
}

/**
 * Mistura (R24, etapa 3): grava o acerto de um lançamento misturado (pró-labore, lucros,
 * empréstimo ou aporte), conferindo se combina com o sentido do dinheiro.
 */
export async function acertarMistura(_anterior: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const empresaId = texto(formData, "empresa");
  const id = texto(formData, "id");
  const escolhido = texto(formData, "acerto");
  const supabase = await createClient();
  const { data: l } = await supabase
    .from("lancamentos")
    .select("id, tipo, misturado, dono_empresa_id, contas_financeiras!lancamentos_usuario_id_conta_id_fkey(empresa_id)")
    .eq("id", id)
    .maybeSingle();
  if (!l || !l.misturado) return { mensagem: "Lançamento não encontrado. Atualize a página." };
  const lados = ladosDaMistura(l.tipo === "receita" ? "receita" : "despesa", l.contas_financeiras?.empresa_id ?? null, l.dono_empresa_id);
  const acerto = acertosPossiveis(lados.de, lados.para).find((a) => a.valor === escolhido)?.valor ?? null;
  if (escolhido && !acerto) return { mensagem: "Esse acerto não combina com este lançamento." };
  const { error } = await supabase.from("lancamentos").update({ tipo_retirada: acerto }).eq("id", id);
  if (error) return { mensagem: mensagemDeErro(error) };
  revalidar();
  revalidatePath("/lancamentos");
  revalidatePath("/relatorios", "layout");
  redirect(`/empresas/${empresaId}?acerto=1#mistura`);
}
