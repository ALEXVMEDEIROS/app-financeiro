"use server";

import { revalidatePath } from "next/cache";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { mensagemDeErro } from "@/lib/erros-banco";
import { validarPremissas, type Premissas } from "@/lib/futuro";
import { carregarDadosDoFuturo, jaTemDoApp } from "@/lib/futuro-servidor";
import { createClient } from "@/lib/supabase/server";

// "Pensando no futuro" (R18, etapa 2): salvar o cenário escolhido como o plano da pessoa.

export type EstadoPlano = { ok?: boolean; mensagem?: string };

const CENARIOS = ["Cauteloso", "Intermediário", "Otimista"];

export async function salvarPlano(premissas: Premissas, cenario: string): Promise<EstadoPlano> {
  const erro = validarPremissas(premissas);
  if (erro) return { mensagem: erro };
  if (!CENARIOS.includes(cenario)) return { mensagem: "Escolha um dos cenários." };
  const supabase = await createClient();
  const hoje = hojeEmSaoPaulo();
  // O "já tem" do app hoje: guarda junto para separar o ajuste feito à mão.
  const dados = await carregarDadosDoFuturo(supabase, hoje, false);
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims.sub;
  if (!usuario) return { mensagem: "Sua sessão expirou. Entre de novo." };
  const { error } = await supabase.from("planos_futuro").upsert({
    usuario_id: usuario,
    idade_atual: premissas.idadeAtual,
    idade_parar: premissas.idadeParar,
    idade_fim: premissas.idadeFim,
    renda_desejada: Math.round(premissas.rendaDesejada * 100) / 100,
    outra_renda: Math.round(premissas.outraRenda * 100) / 100,
    ja_tem: Math.round(premissas.jaTem * 100) / 100,
    ja_tem_app: Math.max(0, jaTemDoApp(dados)),
    aporte_mensal: Math.round(premissas.aporteMensal * 100) / 100,
    taxa_real: Math.round(premissas.taxaRealAa * 100) / 100,
    cenario,
    salvo_em: hoje,
  });
  if (error) return { mensagem: mensagemDeErro(error) };
  revalidatePath("/futuro");
  revalidatePath("/painel");
  return { ok: true };
}

export async function apagarPlano(): Promise<EstadoPlano> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims.sub;
  if (!usuario) return { mensagem: "Sua sessão expirou. Entre de novo." };
  const { error } = await supabase.from("planos_futuro").delete().eq("usuario_id", usuario);
  if (error) return { mensagem: mensagemDeErro(error) };
  revalidatePath("/futuro");
  revalidatePath("/painel");
  return { ok: true };
}
