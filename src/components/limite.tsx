import { formatarNumero } from "@/lib/dinheiro";
import { textoPercentual, type TipoLimite, type UsoDoLimite } from "@/lib/limites";

const COR_BARRA = { ok: "bg-accent", alerta: "bg-warn", estourado: "bg-neg", "sem-receita": "bg-muted" } as const;
const COR_TEXTO = { ok: "text-fg", alerta: "text-warn", estourado: "text-neg", "sem-receita": "text-muted" } as const;

/** "R$ 2.000,00 por mês" ou "20% das receitas do mês". */
export function descricaoDoLimite(tipo: TipoLimite, valor: number): string {
  return tipo === "valor" ? `R$ ${formatarNumero(valor)} por mês` : `${textoPercentual(valor)} das receitas do mês`;
}

/** Frase curta do uso, para avisos e para a linha abaixo da barra. */
export function fraseDoUso(uso: UsoDoLimite): string {
  const gasto = `R$ ${formatarNumero(uso.gasto)}`;
  if (uso.nivel === "sem-receita") return `${gasto} gastos; ainda não há receitas no mês para calcular o limite.`;
  const base = `${gasto} de R$ ${formatarNumero(uso.limite)}`;
  if (uso.nivel === "estourado") return `${base}: passou R$ ${formatarNumero(uso.excesso)} do limite.`;
  return `${base}: ainda pode gastar R$ ${formatarNumero(uso.resta)}.`;
}

/** Barra de uso do limite (R20): cinza-azulado até 80%, laranja a partir de 80%, vermelho ao passar. */
export function BarraLimite({
  nome,
  grupo,
  uso,
  tipo,
  valor,
  mostrarRegra = true,
}: {
  nome: string;
  /** Grupo da categoria, para diferenciar nomes iguais (ex.: Supermercado em Alimentação ou em Moradia). */
  grupo?: string;
  uso: UsoDoLimite;
  tipo: TipoLimite;
  valor: number;
  /** Mostra "Limite: 20% das receitas do mês" abaixo da barra. */
  mostrarRegra?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate" title={grupo ? `${nome} (${grupo})` : nome}>
          <span className="font-semibold">{nome}</span>
          {grupo && <span className="text-sm text-muted"> · {grupo}</span>}
        </span>
        <span className={`shrink-0 font-semibold tabular-nums ${COR_TEXTO[uso.nivel]}`}>
          {uso.nivel === "sem-receita" ? "—" : textoPercentual(uso.usado)}
        </span>
      </p>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(uso.barra)}
        aria-label={`${nome}: ${textoPercentual(uso.usado)} do limite`}
      >
        <div className={`h-full rounded-full ${COR_BARRA[uso.nivel]}`} style={{ width: `${uso.barra}%` }} />
      </div>
      <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted tabular-nums">
        <span>{fraseDoUso(uso)}</span>
        {mostrarRegra && tipo === "percentual" && <span>Limite: {descricaoDoLimite(tipo, valor)}</span>}
      </p>
    </div>
  );
}
