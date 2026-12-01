import type { NextRequest } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { resultadoCsv } from "@/lib/exportar";
import { mesesParaMedia, montarDre } from "@/lib/relatorios";
import { createClient } from "@/lib/supabase/server";

// Resultado do ano em CSV, com o mesmo ano e a mesma visão (realizado ou
// previsto) da tela. Fica na área logada: o proxy exige login, e a função do
// banco só soma os lançamentos de quem está logado.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const hoje = hojeEmSaoPaulo();
  const pedido = Number(params.get("ano"));
  const ano = Number.isInteger(pedido) && pedido >= 2000 && pedido <= 2100 ? pedido : Number(hoje.slice(0, 4));
  const visao = params.get("visao") === "previsto" ? "previsto" : "caixa";

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: visao });
  if (error) {
    return new Response("Não foi possível montar o relatório agora. Tente de novo em alguns instantes.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const mesesMedia = visao === "previsto" ? 12 : mesesParaMedia(ano, hoje);
  const nome = `resultado-${ano}-${visao === "previsto" ? "previsto" : "realizado"}.csv`;
  return new Response(resultadoCsv(montarDre(data ?? []), mesesMedia), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
