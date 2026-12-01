"use server";

import { redirect } from "next/navigation";
import { enviarEmail, htmlSimples } from "@/lib/email";
import { confirmaEmail, dataBrasilia, dataDaExclusao, PRAZO_EXCLUSAO_DIAS } from "@/lib/exclusao";
import { origemDoPedido } from "@/lib/origem";
import { createClient } from "@/lib/supabase/server";

export type EstadoExclusao = { mensagem?: string };

/** Pede a exclusão da conta: grava a data, avisa por e-mail e leva para a tela da conta bloqueada. */
export async function pedirExclusao(_anterior: EstadoExclusao, formData: FormData): Promise<EstadoExclusao> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = String(claims?.claims?.email ?? "");
  if (!claims?.claims?.sub) return { mensagem: "Sua sessão expirou. Entre de novo." };

  if (!confirmaEmail(String(formData.get("confirmacao") ?? ""), email)) {
    return { mensagem: "Digite o e-mail da sua conta, exatamente como aparece acima, para confirmar." };
  }

  const { data: pedidaEm, error } = await supabase.rpc("pedir_exclusao_conta");
  if (error || !pedidaEm) {
    console.error("pedir_exclusao_conta", error?.code, error?.message);
    return { mensagem: "Não foi possível registrar o pedido agora. Tente de novo em alguns instantes." };
  }

  const dia = dataBrasilia(dataDaExclusao(pedidaEm));
  const origem = await origemDoPedido();
  await enviarEmail({
    para: email,
    assunto: "Pedido de exclusão da sua conta no Sobra Vida",
    texto: [
      "Recebemos o pedido para excluir a sua conta no Sobra Vida.",
      `A conta e todos os dados dela serão apagados de vez em ${dia}. Até lá, ela fica bloqueada.`,
      `Mudou de ideia ou não foi você? Entre no Sobra Vida até ${dia} e clique em "Cancelar exclusão": ${origem}/entrar`,
    ].join("\n\n"),
    html: htmlSimples(
      "Pedido de exclusão recebido",
      [
        "Recebemos o pedido para excluir a sua conta no Sobra Vida.",
        `A conta e todos os dados dela serão apagados de vez em <strong>${dia}</strong> (${PRAZO_EXCLUSAO_DIAS} dias). Até lá, ela fica bloqueada.`,
        `Mudou de ideia ou não foi você? Entre no Sobra Vida até ${dia} e clique em <strong>Cancelar exclusão</strong>.`,
      ],
      { texto: "Entrar no Sobra Vida", url: `${origem}/entrar` },
    ),
  });

  redirect("/conta-em-exclusao");
}
