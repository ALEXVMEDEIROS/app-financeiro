"use server";

import { redirect } from "next/navigation";
import { dataValida } from "@/lib/datas";
import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "@/lib/dinheiro";
import { mensagemDeErro } from "@/lib/erros-banco";
import { createClient } from "@/lib/supabase/server";

export type EstadoConta = {
  mensagem?: string;
  erros?: {
    instituicao?: string;
    codigo_banco?: string;
    agencia?: string;
    numero_conta?: string;
    nome?: string;
    tipo?: string;
    saldo?: string;
    data?: string;
    proposito?: string;
    meta?: string;
  };
};

const TIPOS = ["banco", "corretora", "carteira", "caixa"] as const;
type TipoConta = (typeof TIPOS)[number];

/** Cria (sem id) ou altera (com id) uma conta. */
export async function salvarConta(_anterior: EstadoConta, formData: FormData): Promise<EstadoConta> {
  const id = String(formData.get("id") ?? "");
  const instituicao = String(formData.get("instituicao") ?? "").trim().replace(/\s+/g, " ");
  const codigoBanco = String(formData.get("codigo_banco") ?? "").replace(/\s/g, "");
  const agencia = String(formData.get("agencia") ?? "").replace(/\s/g, "");
  const numeroConta = String(formData.get("numero_conta") ?? "").replace(/\s/g, "");
  const nome = String(formData.get("nome") ?? "").trim();
  const tipo = String(formData.get("tipo") ?? "");
  const textoSaldo = String(formData.get("saldo") ?? "").trim();
  const data = String(formData.get("data") ?? "");
  const proposito = String(formData.get("proposito") ?? "").trim().replace(/\s+/g, " ");
  const textoMeta = String(formData.get("meta") ?? "").trim();

  const erros: EstadoConta["erros"] = {};
  if (instituicao.length > 60) erros.instituicao = "Use no máximo 60 caracteres.";
  if (codigoBanco && !/^[0-9]{3}$/.test(codigoBanco))
    erros.codigo_banco = "O código do banco tem 3 números, como 033 (Santander) ou 341 (Itaú).";
  if (agencia && !/^[0-9][0-9xX.-]{0,9}$/.test(agencia))
    erros.agencia = "Use só números, com dígito se houver: 1234 ou 1234-5.";
  if (numeroConta && !/^[0-9][0-9xX.-]{0,19}$/.test(numeroConta))
    erros.numero_conta = "Use só números, com dígito: 012345-6.";
  if (!nome) erros.nome = "Dê um nome à conta, como \"Itaú\" ou \"Carteira\".";
  else if (nome.length > 80) erros.nome = "Use no máximo 80 caracteres.";
  if (!TIPOS.includes(tipo as TipoConta)) erros.tipo = "Escolha o tipo da conta.";
  const saldo = textoSaldo === "" ? 0 : lerValor(textoSaldo);
  if (saldo === null) erros.saldo = "Informe um valor como 1.234,56 (use - na frente se estiver negativo).";
  else if (Math.abs(saldo) > VALOR_MAXIMO) erros.saldo = TEXTO_VALOR_MAXIMO;
  // Vindo da renda fixa (R14): a conta é exclusiva daquele investimento. O valor digitado
  // é o que já está aplicado: vira o saldo da conta e também o saldo inicial do título.
  // O patrimônio, o saldo de hoje e o fluxo contam esse dinheiro uma vez só, pelo investimento.
  const paraRendaFixa = !id && formData.get("volta") === "renda-fixa";
  if (paraRendaFixa && saldo !== null && saldo < 0) erros.saldo = "O valor aplicado não pode ser negativo.";
  if (!dataValida(data)) erros.data = "Escolha uma data válida.";
  if (proposito.length > 60) erros.proposito = "Use no máximo 60 caracteres.";
  const meta = textoMeta === "" ? null : lerValor(textoMeta);
  if (textoMeta !== "" && (meta === null || meta <= 0)) erros.meta = "Informe a meta como 10.000,00 (maior que zero).";
  else if (meta !== null && meta > VALOR_MAXIMO) erros.meta = TEXTO_VALOR_MAXIMO;
  if (Object.keys(erros).length > 0) return { erros };

  const supabase = await createClient();
  // Conta da renda fixa: exclusiva do investimento. As outras: reserva só se a pessoa marcar.
  const marcas: { exclusiva_investimento?: boolean; fora_do_saldo?: boolean } = paraRendaFixa
    ? { exclusiva_investimento: true }
    : { fora_do_saldo: formData.get("fora_do_saldo") === "sim" };
  // Minhas empresas (R24): só muda quando o campo aparece na tela.
  const empresa: { empresa_id?: string | null } =
    formData.get("tem_empresa") === "sim" ? { empresa_id: String(formData.get("empresa_id") ?? "") || null } : {};
  const dados = {
    ...empresa,
    instituicao: instituicao || null,
    codigo_banco: codigoBanco || null,
    agencia: agencia || null,
    numero_conta: numeroConta || null,
    nome,
    tipo: tipo as TipoConta,
    saldo_inicial: saldo as number,
    ...marcas,
    data_saldo_inicial: data,
    proposito: proposito || null,
    meta,
  };
  const { data: salva, error } = id
    ? await supabase.from("contas_financeiras").update(dados).eq("id", id).select("id").single()
    : await supabase.from("contas_financeiras").insert(dados).select("id").single();

  if (error) {
    if (error.code === "23505") {
      return {
        erros: {
          nome: instituicao
            ? `Você já tem uma conta com esse nome em ${instituicao}.`
            : "Você já tem uma conta com esse nome sem instituição.",
        },
      };
    }
    return { mensagem: mensagemDeErro(error) };
  }
  // Editando: volta ao extrato da conta; criando: vai para a lista (ou ao roteiro
  // de primeiros passos, se veio de lá).
  if (!id && formData.get("volta") === "boas-vindas") redirect("/boas-vindas");
  // Conta nova da empresa (R24): volta para a tela da empresa.
  if (!id && empresa.empresa_id && formData.get("volta_empresa") === "sim") redirect(`/empresas/${empresa.empresa_id}`);
  // Vindo do cadastro de um ativo (R14): volta para ele com a conta nova escolhida.
  if (!id && formData.get("volta") === "investimentos" && salva) {
    const de = new URLSearchParams(String(formData.get("volta_dados") ?? ""));
    const ativo = de.get("ativo") ?? "";
    const volta = new URLSearchParams({ conta: salva.id });
    for (const c of ["tipo", "codigo", "nome", "empresa_id"]) {
      const v = (de.get(c) ?? "").slice(0, 120);
      if (v) volta.set(c, v);
    }
    redirect(
      /^[0-9a-f-]{36}$/.test(ativo)
        ? `/patrimonio/investimentos/${ativo}?conta=${salva.id}`
        : `/patrimonio/investimentos/novo?${volta.toString()}`,
    );
  }
  // Vindo do cadastro de um título de renda fixa (R14): volta para ele com a conta nova escolhida.
  if (paraRendaFixa && salva) {
    const de = new URLSearchParams(String(formData.get("volta_dados") ?? ""));
    const titulo = de.get("titulo") ?? "";
    const volta = new URLSearchParams({ conta: salva.id });
    for (const c of ["tipo", "nome", "indexador", "taxa", "vencimento", "investido", "plano", "tabela_ir", "empresa_id"]) {
      const v = (de.get(c) ?? "").slice(0, 120);
      if (v) volta.set(c, v);
    }
    // O valor aplicado volta para o título, com a data, para virar o saldo inicial dele.
    if (saldo) {
      volta.set("aplicado", String(saldo).replace(".", ","));
      volta.set("data", data);
    }
    if (/^[0-9a-f-]{36}$/.test(titulo)) volta.delete("tipo");
    redirect(
      /^[0-9a-f-]{36}$/.test(titulo)
        ? `/patrimonio/investimentos/renda-fixa/${titulo}?${volta.toString()}`
        : `/patrimonio/investimentos/renda-fixa/nova?${volta.toString()}`,
    );
  }
  redirect(id ? `/contas/${id}` : "/contas");
}

/** Desativa ou reativa uma conta (contas com lançamentos não são apagadas). */
export async function alternarAtiva(id: string, ativa: boolean) {
  const supabase = await createClient();
  await supabase.from("contas_financeiras").update({ ativa }).eq("id", id);
  redirect(`/contas/${id}`);
}

export type EstadoExcluir = { mensagem?: string };

/** Apaga uma conta sem lançamentos. Com lançamentos, o banco recusa. */
export async function excluirConta(_anterior: EstadoExcluir, formData: FormData): Promise<EstadoExcluir> {
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("contas_financeiras").delete().eq("id", id);
  if (error) {
    return {
      mensagem: mensagemDeErro(error, {
        "23503": "Esta conta já tem lançamentos e não pode ser excluída. Desative-a para que ela saia das listas.",
      }),
    };
  }
  redirect("/contas");
}
