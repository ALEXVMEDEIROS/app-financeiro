"use server";

import { headers } from "next/headers";
import { MENSAGEM_LIMITE, permitirTentativa } from "@/lib/limite";
import { createClient } from "@/lib/supabase/server";
import { TERMOS_VERSAO } from "@/lib/termos";

export type EstadoCadastro = {
  status: "inicial" | "erro" | "enviado";
  mensagem?: string;
  erros?: { nome?: string; email?: string; senha?: string; confirmacao?: string; aceite?: string };
  valores?: { nome: string; email: string; ofertas: boolean };
  emailEnviado?: string;
};

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function cadastrar(
  _anterior: EstadoCadastro,
  formData: FormData,
): Promise<EstadoCadastro> {
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const confirmacao = String(formData.get("confirmacao") ?? "");
  const aceitou = formData.get("aceite") === "sim";
  const ofertas = formData.get("ofertas") === "sim"; // opcional: novidades e ofertas por e-mail

  const erros: EstadoCadastro["erros"] = {};
  if (nome.length === 0) erros.nome = "Informe seu nome.";
  else if (nome.length > 120) erros.nome = "Use no máximo 120 caracteres.";
  if (!EMAIL_VALIDO.test(email)) erros.email = "Informe um e-mail válido, como nome@exemplo.com.";
  if (senha.length < 8) erros.senha = "A senha precisa ter pelo menos 8 caracteres.";
  else if (senha.length > 72) erros.senha = "Use no máximo 72 caracteres.";
  if (confirmacao !== senha) erros.confirmacao = "As duas senhas não são iguais.";
  if (!aceitou) erros.aceite = "Para criar a conta, marque que leu e aceita os Termos de uso e a Política de privacidade.";

  if (Object.keys(erros).length > 0) {
    return { status: "erro", erros, valores: { nome, email, ofertas } };
  }

  const cabecalhos = await headers();
  const origem =
    cabecalhos.get("origin") ??
    `https://${cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host")}`;

  const supabase = await createClient();
  if (!(await permitirTentativa(supabase, "cadastrar"))) {
    return { status: "erro", mensagem: MENSAGEM_LIMITE.cadastrar, valores: { nome, email, ofertas } };
  }
  const { error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: {
      // A versão aceita e a escolha das ofertas vão junto; o banco grava as datas no perfil.
      data: { nome, termos_versao: TERMOS_VERSAO, ...(ofertas ? { ofertas: "sim" } : {}) },
      emailRedirectTo: `${origem}/auth/confirmar`,
    },
  });

  if (error) {
    const texto = error.message.toLowerCase();
    let mensagem = "Não foi possível criar a conta agora. Tente de novo em alguns minutos.";
    if (texto.includes("rate limit") || error.status === 429) {
      mensagem =
        "Muitas tentativas de cadastro em pouco tempo. Espere alguns minutos e tente de novo.";
    } else if (texto.includes("password")) {
      mensagem = "Essa senha não foi aceita. Use uma senha mais longa, misturando letras e números.";
    } else if (texto.includes("email")) {
      mensagem = "Esse e-mail não foi aceito. Confira se está escrito certo.";
    }
    return { status: "erro", mensagem, valores: { nome, email, ofertas } };
  }

  // Por segurança, a resposta é a mesma para e-mail novo e para e-mail já
  // cadastrado: assim ninguém descobre quem tem conta no Sobra Vida.
  return { status: "enviado", emailEnviado: email };
}
