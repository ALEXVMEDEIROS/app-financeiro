import Link from "next/link";
import { connection } from "next/server";
import { textoPercentual } from "@/lib/limites";
import { limitesDoMes } from "@/lib/limites-servidor";
import { createClient } from "@/lib/supabase/server";
import { fraseDoUso } from "./limite";
import { nomeDoMes } from "@/lib/datas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

const ESTILO = {
  ok: "border-line bg-surface",
  alerta: "border-warn bg-warn/10",
  estourado: "border-neg bg-neg/10",
  "sem-receita": "border-line bg-surface",
} as const;

/**
 * Depois de salvar uma despesa (R20): quanto do limite da categoria já foi usado
 * no mês do vencimento. Só aparece se a categoria tiver limite.
 */
export async function AvisoLimite({ categoria, vencimento }: { categoria?: string; vencimento?: string }) {
  if (!categoria || !vencimento || !UUID.test(categoria) || !DATA.test(vencimento)) return null;
  await connection();
  const supabase = await createClient();
  const [limite] = await limitesDoMes(supabase, vencimento, undefined, categoria);
  if (!limite) return null;
  const { uso } = limite;

  const titulo =
    uso.nivel === "estourado"
      ? `Atenção: o limite de ${limite.categoria} passou de 100% (${textoPercentual(uso.usado)}).`
      : uso.nivel === "alerta"
        ? `Atenção: ${limite.categoria} já usou ${textoPercentual(uso.usado)} do limite.`
        : uso.nivel === "sem-receita"
          ? `${limite.categoria}: o limite depende das receitas do mês.`
          : `${limite.categoria}: ${textoPercentual(uso.usado)} do limite usado.`;

  return (
    <div
      className={`flex flex-col gap-1 rounded-lg border px-4 py-3 ${ESTILO[uso.nivel]}`}
      role={uso.nivel === "alerta" || uso.nivel === "estourado" ? "alert" : "status"}
    >
      <p className={`font-semibold ${uso.nivel === "estourado" ? "text-neg" : uso.nivel === "alerta" ? "text-warn" : ""}`}>
        {titulo}
      </p>
      <p className="text-sm text-muted">
        Em {nomeDoMes(vencimento)}: {fraseDoUso(uso)}{" "}
        <Link href="/configuracoes/limites" className="font-semibold text-accent underline-offset-4 hover:underline">
          Ver limites
        </Link>
      </p>
    </div>
  );
}
