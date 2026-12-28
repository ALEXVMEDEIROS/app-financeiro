"use server";

import { redirect } from "next/navigation";
import { dataValida, hojeEmSaoPaulo } from "@/lib/datas";
import {
  dolarNaData,
  validarExterior,
  validarMovimentoDolar,
  type Dolar,
  type ErrosExterior,
  type ErrosMovimentoDolar,
} from "@/lib/dolar";
import { mensagemDeErro } from "@/lib/erros-banco";
import { carregarDolar } from "@/lib/indices-bcb";
import { createClient } from "@/lib/supabase/server";

// Ações dos investimentos em dólar (R14). Tudo passa pela proteção por usuário do banco (RLS).

export type EstadoExterior = {
  mensagem?: string;
  erros?: ErrosExterior & ErrosMovimentoDolar;
  valores?: Record<string, string>;
};

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? "");
const ler = (f: FormData, campos: string[]) => Object.fromEntries(campos.map((c) => [c, texto(f, c)]));
const BASE = "/patrimonio/investimentos/exterior";

/** Dólar do Banco Central na data (a última cotação publicada até ela). Dado público. */
export async function dolarDoDia(data: string): Promise<Dolar | null> {
  const hoje = hojeEmSaoPaulo();
  if (typeof data !== "string" || !dataValida(data) || data > hoje || data < "1995-01-01") return null;
  return dolarNaData(await carregarDolar(data, hoje), data);
}

/** Cria (sem id) ou altera (com id) um investimento em dólar. No cadastro, o saldo entra junto. */
export async function salvarExterior(_anterior: EstadoExterior, formData: FormData): Promise<EstadoExterior> {
  const id = texto(formData, "id");
  const valores = ler(formData, [
    "tipo", "nome", "instituicao", "indexador", "taxa", "vencimento", "observacao", "valor", "data", "cotacao", "investido", "cotacao_compra", "empresa_id",
  ]);
  const { erros, titulo } = validarExterior({
    tipo: valores.tipo,
    nome: valores.nome,
    instituicao: valores.instituicao,
    indexador: valores.indexador,
    taxa: valores.taxa,
    vencimento: valores.vencimento,
    observacao: valores.observacao,
  });
  const todos: EstadoExterior["erros"] = { ...erros };
  const comSaldo = !id && Boolean(valores.valor.trim());
  // Quem informou o investido sem o saldo provavelmente esqueceu o saldo.
  if (!id && !comSaldo && valores.investido.trim()) todos.valor = "Digite a quantidade de dólares que você tem hoje.";
  let saldo: ReturnType<typeof validarMovimentoDolar>["movimento"];
  if (comSaldo) {
    const r = validarMovimentoDolar(
      {
        tipo: "saldo_inicial",
        data: valores.data,
        valor: valores.valor,
        cotacao: valores.cotacao,
        investido: valores.investido,
        cotacaoCompra: valores.cotacao_compra,
        resgateTotal: false,
        observacao: "",
      },
      hojeEmSaoPaulo(),
    );
    Object.assign(todos, r.erros);
    saldo = r.movimento;
  }
  if (!titulo || Object.keys(todos).length) return { erros: todos, valores };
  const campos = { ...titulo, empresa_id: valores.empresa_id || null };
  const supabase = await createClient();
  const { data, error } = await (id
    ? supabase.from("titulos_renda_fixa").update(campos).eq("id", id).eq("moeda", "USD").select("id").single()
    : supabase.from("titulos_renda_fixa").insert(campos).select("id").single());
  if (error || !data) return { mensagem: mensagemDeErro(error), valores };
  if (saldo) {
    const { error: erroSaldo } = await supabase.from("movimentos_renda_fixa").insert({ ...saldo, titulo_id: data.id });
    if (erroSaldo) {
      // Sem o saldo, o investimento ficaria zerado: desfaz para a pessoa tentar de novo.
      await supabase.from("titulos_renda_fixa").delete().eq("id", data.id);
      return { mensagem: mensagemDeErro(erroSaldo), valores };
    }
  }
  redirect(`${BASE}/${data.id}${id ? "?salvo=titulo" : saldo ? "?salvo=saldo_inicial" : "?novo=1"}`);
}

/** Aplicação, resgate, saldo inicial ou saldo atualizado, em dólar. */
export async function salvarMovimentoExterior(_anterior: EstadoExterior, formData: FormData): Promise<EstadoExterior> {
  const tituloId = texto(formData, "titulo_id");
  const valores = ler(formData, ["tipo", "data", "valor", "cotacao", "investido", "cotacao_compra", "resgate_total", "observacao"]);
  const { erros, movimento } = validarMovimentoDolar(
    {
      tipo: valores.tipo,
      data: valores.data,
      valor: valores.valor,
      cotacao: valores.cotacao,
      investido: valores.investido,
      cotacaoCompra: valores.cotacao_compra,
      resgateTotal: valores.resgate_total === "sim",
      observacao: valores.observacao,
    },
    hojeEmSaoPaulo(),
  );
  if (!movimento) return { erros, valores };
  const supabase = await createClient();
  const { data: titulo } = await supabase.from("titulos_renda_fixa").select("id").eq("id", tituloId).eq("moeda", "USD").maybeSingle();
  if (!titulo) return { mensagem: "Investimento em dólar não encontrado.", valores };
  const { error } = await supabase.from("movimentos_renda_fixa").insert({ ...movimento, titulo_id: tituloId });
  if (error) {
    if (error.code === "23505" && (error.message ?? "").includes("saldo_inicial"))
      return { mensagem: "Este investimento já tem saldo inicial. Para mudar, apague o atual no histórico e registre de novo.", valores };
    return { mensagem: mensagemDeErro(error), valores };
  }
  redirect(`${BASE}/${tituloId}?salvo=${movimento.tipo}&n=${Date.now()}`);
}

export async function excluirExterior(_anterior: EstadoExterior, formData: FormData): Promise<EstadoExterior> {
  const supabase = await createClient();
  const { error } = await supabase.from("titulos_renda_fixa").delete().eq("id", texto(formData, "id")).eq("moeda", "USD");
  if (error) return { mensagem: mensagemDeErro(error) };
  redirect("/patrimonio/investimentos?excluido=dolar");
}

export async function apagarMovimentoExterior(tituloId: string, movimentoId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("movimentos_renda_fixa").delete().eq("id", movimentoId).eq("titulo_id", tituloId);
  redirect(`${BASE}/${tituloId}?${error ? `erro=${encodeURIComponent(mensagemDeErro(error))}` : "apagado=1"}`);
}
