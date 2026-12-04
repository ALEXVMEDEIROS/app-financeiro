"use server";

import { redirect } from "next/navigation";
import { lerValor } from "@/lib/dinheiro";
import { mensagemDeErro } from "@/lib/erros-banco";
import { createClient } from "@/lib/supabase/server";

export type EstadoLimite = {
  mensagem?: string;
  erros?: Partial<Record<"categoria" | "tipo" | "valor" | "percentual", string>>;
  valores?: { categoria?: string; tipo?: string; valor?: string; percentual?: string };
};

const CAMINHO = "/configuracoes/limites";

/** Cria ou troca o limite de uma categoria de despesa (R20). Uma categoria tem um limite só. */
export async function salvarLimite(_anterior: EstadoLimite, formData: FormData): Promise<EstadoLimite> {
  const categoria = String(formData.get("categoria") ?? "");
  const tipo = String(formData.get("tipo") ?? "");
  const textoValor = String(formData.get("valor") ?? "").trim();
  const textoPercentual = String(formData.get("percentual") ?? "").trim();
  const valores = { categoria, tipo, valor: textoValor, percentual: textoPercentual };
  const erros: EstadoLimite["erros"] = {};

  if (!categoria) erros.categoria = "Escolha a categoria de despesa.";
  if (tipo !== "valor" && tipo !== "percentual") erros.tipo = "Escolha como quer definir o limite.";

  let valor: number | null = null;
  if (tipo === "valor") {
    valor = lerValor(textoValor);
    if (valor == null || valor <= 0) erros.valor = "Informe quanto quer gastar por mês, como 1.500,00.";
    else if (valor > 999_999_999.99) erros.valor = "Valor grande demais.";
  } else if (tipo === "percentual") {
    valor = lerValor(textoPercentual.replace("%", ""));
    if (valor == null || valor <= 0 || valor > 100) {
      erros.percentual = "Informe um percentual entre 0,01 e 100, como 20.";
    }
  }
  if (Object.keys(erros).length) return { erros, valores };

  const supabase = await createClient();
  const { error } = await supabase
    .from("limites_gastos")
    .upsert({ categoria_id: categoria, tipo, valor: valor! }, { onConflict: "usuario_id,categoria_id" });
  if (error) {
    return {
      mensagem: mensagemDeErro(error, {
        "23514": "Limites só valem para categorias de despesa. Escolha outra categoria.",
        "23503": "Essa categoria não foi encontrada. Atualize a página e tente de novo.",
      }),
      valores,
    };
  }
  redirect(`${CAMINHO}?salvo=1`);
}

/** Tira o limite de uma categoria. Os lançamentos não mudam. */
export async function removerLimite(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (id) {
    const supabase = await createClient();
    await supabase.from("limites_gastos").delete().eq("id", id);
  }
  redirect(`${CAMINHO}?removido=1`);
}
