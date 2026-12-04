"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { lerDia, lerMes, lerMeses } from "@/lib/contas-fixas";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "@/lib/dinheiro";
import { mensagemDeErro } from "@/lib/erros-banco";
import { createClient } from "@/lib/supabase/server";

// Plano de contas (R5): grupos (com natureza receita ou despesa) e categorias.
// Nada é apagado: desativar tira das listas do lançamento e mantém o histórico.

export type EstadoNome = {
  erro?: string;
  ok?: number;
  /** Só no "+ Nova categoria" com conta fixa. */
  errosFixa?: EstadoFixa["erros"];
  valoresFixa?: EstadoFixa["valores"];
  nome?: string;
};

const CAMINHO = "/configuracoes/plano-de-contas";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function lerNome(formData: FormData): { nome: string } | { erro: string } {
  const nome = String(formData.get("nome") ?? "").replace(/\s+/g, " ").trim();
  if (!nome) return { erro: "Digite um nome." };
  if (nome.length > 60) return { erro: "Use no máximo 60 caracteres." };
  return { nome };
}

const repetido = (oQue: "categoria" | "grupo") =>
  oQue === "categoria" ? "Já existe uma categoria com esse nome neste grupo." : "Já existe um grupo com esse nome.";

/** Cria uma categoria dentro de um grupo. */
export async function criarCategoria(_anterior: EstadoNome, formData: FormData): Promise<EstadoNome> {
  const lido = lerNome(formData);
  if ("erro" in lido) return lido;
  const grupoId = String(formData.get("grupo_id") ?? "");
  if (!UUID.test(grupoId)) return { erro: "Grupo inválido. Atualize a página." };

  const fixa = formData.get("fixa") === "1" ? lerCamposFixa(formData, true) : null;
  if (fixa && !fixa.dados) return { errosFixa: fixa.erros, valoresFixa: fixa.valores, nome: lido.nome };

  const supabase = await createClient();
  const { data: criada, error } = await supabase
    .from("categorias")
    .insert({ grupo_id: grupoId, nome: lido.nome })
    .select("id")
    .single();
  if (error) {
    return {
      erro: mensagemDeErro(error, { "23505": repetido("categoria") }),
      valoresFixa: fixa?.valores,
      nome: lido.nome,
    };
  }
  revalidatePath(CAMINHO);
  if (!fixa?.dados) return { ok: Date.now() };

  // Categoria criada; agora a conta fixa. Se falhar, a categoria fica e o
  // usuário termina na tela dela.
  const { data: nova, error: erroFixa } = await supabase
    .from("contas_fixas")
    .insert({ ...fixa.dados, inicio: fixa.dados.inicio!, categoria_id: criada.id })
    .select("id")
    .single();
  if (erroFixa) redirect(`${CAMINHO}/${criada.id}?fixa=1&erro=fixa`);
  await supabase.rpc("aplicar_conta_fixa", { p_id: nova.id });
  redirect(`${CAMINHO}/${criada.id}?salvo=fixa`);
}

/** Cria um grupo novo, no fim da lista da natureza escolhida. */
export async function criarGrupo(_anterior: EstadoNome, formData: FormData): Promise<EstadoNome> {
  const lido = lerNome(formData);
  if ("erro" in lido) return lido;
  const natureza = String(formData.get("natureza") ?? "");
  if (natureza !== "receita" && natureza !== "despesa") return { erro: "Natureza inválida. Atualize a página." };

  const supabase = await createClient();
  const { data: ultimo } = await supabase
    .from("grupos")
    .select("ordem")
    .eq("natureza", natureza)
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("grupos")
    .insert({ nome: lido.nome, natureza, ordem: (ultimo?.ordem ?? 0) + 1 });
  if (error) return { erro: mensagemDeErro(error, { "23505": repetido("grupo") }) };
  revalidatePath(CAMINHO);
  return { ok: Date.now() };
}

/** Renomeia um grupo ou uma categoria (o histórico passa a mostrar o nome novo). */
export async function renomear(_anterior: EstadoNome, formData: FormData): Promise<EstadoNome> {
  const lido = lerNome(formData);
  if ("erro" in lido) return lido;
  const id = String(formData.get("id") ?? "");
  const oQue = formData.get("tabela") === "grupos" ? "grupo" : "categoria";

  const supabase = await createClient();
  const { error } =
    oQue === "grupo"
      ? await supabase.from("grupos").update({ nome: lido.nome }).eq("id", id)
      : await supabase.from("categorias").update({ nome: lido.nome }).eq("id", id);
  if (error) return { erro: mensagemDeErro(error, { "23505": repetido(oQue) }) };
  revalidatePath(CAMINHO);
  return { ok: Date.now() };
}

/** Desativa ou reativa uma categoria. */
export async function alternarCategoria(id: string, ativa: boolean) {
  const supabase = await createClient();
  await supabase.from("categorias").update({ ativa }).eq("id", id);
  revalidatePath(CAMINHO);
}

/** Desativa ou reativa um grupo: as categorias dele saem (ou voltam) das listas junto. */
export async function alternarGrupo(id: string, ativo: boolean) {
  const supabase = await createClient();
  await supabase.from("grupos").update({ ativo }).eq("id", id);
  revalidatePath(CAMINHO);
}

// ---------------------------------------------------------------------------
// Tela de editar uma categoria: nome, grupo e conta fixa (R21).
// ---------------------------------------------------------------------------

export type EstadoCategoria = { mensagem?: string; erros?: Partial<Record<"nome" | "grupo", string>> };

/** Salva nome e grupo de uma categoria (o grupo precisa ser da mesma natureza). */
export async function salvarCategoria(_anterior: EstadoCategoria, formData: FormData): Promise<EstadoCategoria> {
  const id = String(formData.get("id") ?? "");
  const grupoId = String(formData.get("grupo_id") ?? "");
  const lido = lerNome(formData);
  const erros: EstadoCategoria["erros"] = {};
  if ("erro" in lido) erros.nome = lido.erro;
  if (!UUID.test(grupoId)) erros.grupo = "Escolha o grupo.";
  if (!UUID.test(id)) return { mensagem: "Categoria inválida. Atualize a página." };
  if (Object.keys(erros).length) return { erros };

  const supabase = await createClient();
  const { error } = await supabase
    .from("categorias")
    .update({ nome: (lido as { nome: string }).nome, grupo_id: grupoId })
    .eq("id", id);
  if (error) {
    return {
      mensagem: mensagemDeErro(error, {
        "23505": "Já existe uma categoria com esse nome no grupo escolhido.",
        "23514": "A categoria só pode ir para um grupo do mesmo tipo (despesa ou receita).",
      }),
    };
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}/${id}?salvo=categoria`);
}

export type EstadoFixa = {
  mensagem?: string;
  erros?: Partial<Record<"valor" | "dia" | "conta" | "inicio" | "meses", string>>;
  valores?: { valor?: string; dia?: string; conta?: string; inicio?: string; meses?: string };
};

/** Cria ou altera a conta fixa de uma categoria de despesa e cria/ajusta os meses. */
export async function salvarContaFixa(_anterior: EstadoFixa, formData: FormData): Promise<EstadoFixa> {
  const categoria = String(formData.get("categoria_id") ?? "");
  const lido = lerCamposFixa(formData, formData.has("inicio"));
  const valores = lido.valores;
  if (!UUID.test(categoria)) return { mensagem: "Categoria inválida. Atualize a página.", valores };
  if (!lido.dados) return { erros: lido.erros, valores };

  const supabase = await createClient();
  const { inicio, ...dados } = lido.dados;
  let id: string | undefined;
  if (inicio) {
    const { data, error } = await supabase
      .from("contas_fixas")
      .insert({ ...dados, inicio, categoria_id: categoria })
      .select("id")
      .single();
    if (error) return { mensagem: erroDaFixa(error), valores };
    id = data.id;
  } else {
    const { data, error } = await supabase
      .from("contas_fixas")
      .update(dados)
      .eq("categoria_id", categoria)
      .select("id")
      .maybeSingle();
    if (error) return { mensagem: erroDaFixa(error), valores };
    if (!data) return { mensagem: "Essa conta fixa não foi encontrada. Atualize a página.", valores };
    id = data.id;
  }

  const { error: erroAplicar } = await supabase.rpc("aplicar_conta_fixa", { p_id: id });
  if (erroAplicar) {
    return {
      mensagem: "A conta fixa foi salva, mas não foi possível criar as despesas dos meses agora. Salve de novo em alguns instantes.",
      valores,
    };
  }
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}/${categoria}?salvo=fixa`);
}

/** Lê e confere os campos da conta fixa (valor, dia, conta e, ao criar, o primeiro mês). */
function lerCamposFixa(formData: FormData, comInicio: boolean) {
  const textoValor = String(formData.get("valor") ?? "").trim();
  const textoDia = String(formData.get("dia") ?? "").trim();
  const conta = String(formData.get("conta") ?? "");
  const textoInicio = comInicio ? String(formData.get("inicio") ?? "") : undefined;
  const textoMeses = String(formData.get("meses") ?? "").trim();
  const valores = { valor: textoValor, dia: textoDia, conta, inicio: textoInicio, meses: textoMeses };
  const erros: NonNullable<EstadoFixa["erros"]> = {};

  const valor = lerValor(textoValor);
  if (valor == null || valor <= 0) erros.valor = "Informe o valor de todo mês, como 1.500,00.";
  else if (valor > VALOR_MAXIMO) erros.valor = TEXTO_VALOR_MAXIMO;
  const dia = lerDia(textoDia);
  if (dia == null) erros.dia = "Informe um dia de 1 a 31.";
  if (!UUID.test(conta)) erros.conta = "Escolha de qual conta sai o pagamento.";
  const meses = lerMeses(textoMeses);
  if ("erro" in meses) erros.meses = meses.erro;
  let inicio: string | null = null;
  if (comInicio) {
    inicio = lerMes(textoInicio ?? "");
    if (inicio == null) erros.inicio = "Escolha o mês da primeira conta.";
    else if (inicio < hojeEmSaoPaulo().slice(0, 7)) erros.inicio = "O primeiro mês não pode ser anterior ao mês atual.";
  }
  if (Object.keys(erros).length) return { erros, valores, dados: null };
  return {
    erros,
    valores,
    dados: {
      valor: valor!,
      dia: dia!,
      conta_id: conta,
      meses: "meses" in meses ? meses.meses : null,
      ...(inicio ? { inicio: `${inicio}-01` } : {}),
    } as {
      valor: number;
      dia: number;
      conta_id: string;
      meses: number | null;
      inicio?: string;
    },
  };
}

function erroDaFixa(error: { code?: string; message: string }) {
  return mensagemDeErro(error, {
    "23505": "Essa categoria já é uma conta fixa. Atualize a página.",
    "23514": "Só categorias de despesa podem ser contas fixas.",
    "23503": "A conta escolhida não foi encontrada. Atualize a página e tente de novo.",
  });
}

/** Deixa de ser fixa: apaga as despesas em aberto do mês atual em diante. */
export async function encerrarContaFixa(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const categoria = String(formData.get("categoria_id") ?? "");
  if (!UUID.test(id) || !UUID.test(categoria)) redirect(CAMINHO);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("encerrar_conta_fixa", { p_id: id });
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}/${categoria}?${error ? "erro=encerrar" : `encerrada=${data ?? 0}`}`);
}

/**
 * Exclui uma categoria sem lançamentos. Com lançamentos, o banco recusa (a
 * categoria precisa continuar nos relatórios): nesse caso, só desativar.
 * O limite de gastos e a conta fixa dela, se houver, saem junto.
 */
export async function excluirCategoria(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const natureza = formData.get("natureza") === "receita" ? "receita" : "despesa";
  const volta = `${CAMINHO}?natureza=${natureza}`;
  if (!UUID.test(id)) redirect(volta);

  const supabase = await createClient();
  const { data, error } = await supabase.from("categorias").delete().eq("id", id).select("nome").maybeSingle();
  revalidatePath(CAMINHO);
  if (error) redirect(`${volta}&erro=${error.code === "23503" ? "em-uso" : "excluir"}`);
  redirect(data ? `${volta}&excluida=${encodeURIComponent(data.nome)}` : volta);
}
