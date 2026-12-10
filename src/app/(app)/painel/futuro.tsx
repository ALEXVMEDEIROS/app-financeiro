import { CartaoPlanoFuturo } from "@/components/plano-futuro";
import { carregarDadosDoFuturo, carregarPlano, jaTemDoApp } from "@/lib/futuro-servidor";
import { createClient } from "@/lib/supabase/server";

// Cartão do plano "Pensando no futuro" no Painel (R18, etapa 2): só aparece com plano salvo.

export async function CartaoFuturo({ hoje }: { hoje: string }) {
  const supabase = await createClient();
  const plano = await carregarPlano(supabase);
  if (!plano) return null;
  const dados = await carregarDadosDoFuturo(supabase, hoje, false);
  return <CartaoPlanoFuturo plano={plano} temApp={jaTemDoApp(dados)} hoje={hoje} noPainel />;
}
