import { modeloCsv } from "@/lib/importacao";

// Modelo de planilha para importar lançamentos (CSV com ponto e vírgula, que o
// Excel abre direto). Fica na área logada: o proxy exige login.
export function GET() {
  return new Response(modeloCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="modelo-importacao-sobra-vida.csv"',
      "Cache-Control": "private, max-age=3600",
    },
  });
}
