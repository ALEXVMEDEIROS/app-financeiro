import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Ajuda } from "@/components/ui/ajuda";
import { Valor } from "@/components/ui/valor";
import { SeletorVisao } from "@/components/seletor-visao";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda, formatarNumero } from "@/lib/dinheiro";
import { montarPorCentro, type Resumo } from "@/lib/relatorios";
import { createClient } from "@/lib/supabase/server";
import { lerVisao, pEmpresa } from "@/lib/visao";
import { AbasRelatorios } from "../abas";

export const metadata: Metadata = { title: "Por centro de custo · Sobra Vida", robots: { index: false } };

// Resultado por centro de custo (R26): quanto entrou, saiu e sobrou em cada um.

type Parametros = Promise<{ ano?: string; visao?: string; mes?: string; empresa?: string }>;
type Visao = "caixa" | "previsto";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Receitas, despesas e sobra de um centro; com link, o valor abre os lançamentos. */
function Quadro({ nome, resumo, link, children }: {
  nome: string;
  resumo: Resumo;
  link?: (natureza: "receita" | "despesa") => string;
  children?: React.ReactNode;
}) {
  const linha = (rotulo: string, natureza: "receita" | "despesa", valor: number) => (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted">{rotulo}</dt>
      <dd className="tabular-nums">
        {link && valor !== 0 ? (
          <Link
            href={link(natureza)}
            aria-label={`${rotulo} de ${nome}: ${formatarMoeda(valor)}. Ver os lançamentos`}
            className="inline-flex min-h-9 items-center underline decoration-line decoration-dotted underline-offset-4 hover:text-accent hover:decoration-accent"
          >
            {formatarMoeda(valor)}
          </Link>
        ) : (
          formatarMoeda(valor)
        )}
      </dd>
    </div>
  );
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
      <h2 className="font-display text-lg font-bold">{nome}</h2>
      <dl className="flex flex-col gap-1">
        {linha("Receitas", "receita", resumo.receitas)}
        {linha("Despesas", "despesa", resumo.despesas)}
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
          <dt className="font-semibold">{resumo.resultado < 0 ? "Faltou" : "Sobrou"}</dt>
          <dd><Valor valor={resumo.resultado} className="text-lg" /></dd>
        </div>
      </dl>
      {children}
    </section>
  );
}

async function Relatorio({ searchParams }: { searchParams: Parametros }) {
  await connection();
  const anoHoje = Number(hojeEmSaoPaulo().slice(0, 4));
  const p = await searchParams;
  const visao: Visao = p.visao === "previsto" ? "previsto" : "caixa";
  const pedido = Number(p.ano);
  const ano = Number.isInteger(pedido) && pedido >= 2000 && pedido <= 2100 ? pedido : anoHoje;
  const mesPedido = Number(p.mes);
  const mes = Number.isInteger(mesPedido) && mesPedido >= 1 && mesPedido <= 12 ? mesPedido : undefined;

  const supabase = await createClient();
  // De quem são os números (R24): pessoal (padrão) ou de uma empresa.
  const dono = await lerVisao(supabase, p.empresa);
  const consulta = { p_ano: ano, p_visao: visao, ...pEmpresa(dono) };
  const [porCentro, doAno, centros] = await Promise.all([
    supabase.rpc("resultado_por_centro", consulta),
    supabase.rpc("resultado_mensal", consulta),
    supabase.from("centros_custo").select("id, nome, ativo"),
  ]);

  const endereco = (caminho: string, o: { ano?: number; mes?: number; visao?: Visao; extra?: Record<string, string> }) => {
    const q = new URLSearchParams();
    const a = o.ano ?? ano;
    if (a !== anoHoje || o.extra) q.set("ano", String(a));
    if (o.mes) q.set("mes", String(o.mes));
    if ((o.visao ?? visao) === "previsto") q.set("visao", "previsto");
    if (dono.empresa) q.set("empresa", dono.empresa.id);
    for (const [k, v] of Object.entries(o.extra ?? {})) q.set(k, v);
    const t = q.toString();
    return t ? `${caminho}?${t}` : caminho;
  };
  const para = (o: { ano?: number; mes?: number; visao?: Visao }) => endereco("/relatorios/centros", o);

  const botao =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-surface px-3 font-semibold hover:border-muted";
  const topo = (
    <>
      <SeletorVisao
        visao={dono}
        base="/relatorios/centros"
        rotuloPessoal="Minhas contas"
        params={{ ano: ano === anoHoje ? undefined : String(ano), mes: mes ? String(mes) : undefined, visao: visao === "previsto" ? "previsto" : undefined }}
      />
      <nav className="flex items-center gap-2" aria-label="Mudar de ano">
        <Link href={para({ ano: ano - 1, mes })} className={botao} aria-label="Ano anterior">‹</Link>
        <p className="min-w-0 flex-1 text-center font-display text-xl font-bold">{ano}</p>
        <Link href={para({ ano: ano + 1, mes })} className={botao} aria-label="Ano seguinte">›</Link>
        {ano !== anoHoje && <Link href={para({ ano: anoHoje, mes })} className={`${botao} text-sm`}>Este ano</Link>}
      </nav>
      <nav className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1 sm:w-80" aria-label="Visão">
        {(["caixa", "previsto"] as const).map((v) => (
          <Link
            key={v}
            href={para({ mes, visao: v })}
            aria-current={visao === v ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-md text-sm font-semibold ${visao === v ? "bg-fg text-bg" : "text-muted"}`}
          >
            {v === "caixa" ? "Realizado" : "Previsto"}
          </Link>
        ))}
      </nav>
      <nav className="flex flex-wrap gap-1" aria-label="Período">
        {[undefined, ...MESES.keys()].map((i) => {
          const m = i === undefined ? undefined : i + 1;
          return (
            <Link
              key={m ?? "ano"}
              href={para({ mes: m })}
              aria-current={m === mes ? "page" : undefined}
              className={`inline-flex min-h-10 min-w-11 items-center justify-center rounded-full px-3 text-sm font-semibold ${m === mes ? "bg-accent/10 text-accent" : "text-muted hover:text-fg"}`}
            >
              {i === undefined ? "Ano todo" : MESES[i]}
            </Link>
          );
        })}
      </nav>
    </>
  );

  if (porCentro.error || doAno.error || centros.error) {
    return (
      <>
        {topo}
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
          Não foi possível montar o relatório agora. Atualize a página em alguns instantes.
        </p>
      </>
    );
  }

  const r = montarPorCentro(porCentro.data ?? [], doAno.data ?? [], centros.data ?? [], mes);
  const semNada = (doAno.data ?? []).length === 0;
  const colunas = [
    ...r.centros.map((c) => ({ chave: c.id ?? "sem", nome: c.id ? c.nome : "Sem centro", sobras: c.sobras })),
    ...(r.sobrasEmpresas.some((v) => v !== 0) ? [{ chave: "empresas", nome: "Empresas", sobras: r.sobrasEmpresas }] : []),
    { chave: "total", nome: "Total", sobras: r.sobrasTotal },
  ];
  const somar = (l: number[]) => l.reduce((s, v) => s + Math.round(v * 100), 0) / 100;
  const celula = (chave: string, v: number, forte: boolean) => (
    <td key={chave} className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${forte ? "font-semibold" : ""} ${v < 0 ? "text-neg" : v > 0 ? "text-pos" : "text-muted"}`}>
      {v === 0 ? "—" : formatarNumero(v)}
    </td>
  );

  return (
    <>
      {topo}
      <p className="text-sm text-muted">
        {visao === "caixa"
          ? "Realizado: o que de fato entrou e saiu, pela data do pagamento."
          : "Previsto: pelo vencimento, incluindo o que ainda está em aberto."}
        {mes ? " Toque num valor para ver os lançamentos." : " Escolha um mês para ver os lançamentos de cada valor."}
      </p>
      {semNada ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-muted">
          Nenhuma receita ou despesa {visao === "caixa" ? "paga" : "com vencimento"} em {ano}.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {r.centros.filter((c) => c.id !== null || c.resumo.receitas !== 0 || c.resumo.despesas !== 0).map((c) => (
              <Quadro
                key={c.id ?? "sem"}
                nome={c.nome}
                resumo={c.resumo}
                link={mes ? (natureza) => endereco("/relatorios/centros/detalhe", { mes, extra: { natureza, centro: c.id ?? "sem" } }) : undefined}
              >
                {c.id === null && (
                  <p className="text-sm text-muted">
                    Para separar, abra o lançamento, toque em Editar e escolha o centro de custo em Mais detalhes.
                  </p>
                )}
              </Quadro>
            ))}
            {r.empresas && (
              <Quadro nome={dono.empresa ? "Entre a empresa e o sócio" : "Entre você e as empresas"} resumo={r.empresas}>
                <p className="text-sm text-muted">Pró-labore, lucros e aportes são transferências, que não têm centro de custo.</p>
              </Quadro>
            )}
            <Quadro nome={mes ? `Total de ${MESES[mes - 1]}/${ano}` : `Total de ${ano}`} resumo={r.total}>
              <p className="text-sm text-muted">Igual ao do Resultado do ano.</p>
            </Quadro>
          </div>
          <section className="flex flex-col gap-2">
            <h2 className="font-display text-xl font-bold">Quanto sobrou em cada mês de {ano}</h2>
            <div className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Sobra de cada centro de custo por mês de {ano}, em reais</caption>
                <thead>
                  <tr className="text-xs text-muted">
                    <th scope="col" className="sticky left-0 bg-surface px-3 py-2 text-left font-semibold">Mês</th>
                    {colunas.map((c) => (
                      <th key={c.chave} scope="col" className="whitespace-nowrap px-3 py-2 text-right font-semibold">{c.nome}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MESES.map((nome, i) => (
                    <tr key={nome} className="border-t border-line">
                      <th scope="row" className="sticky left-0 bg-surface px-3 py-2 text-left font-normal">{nome}</th>
                      {colunas.map((c) => celula(c.chave, c.sobras[i], c.chave === "total"))}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-line">
                    <th scope="row" className="sticky left-0 bg-surface px-3 py-2 text-left font-semibold">Ano</th>
                    {colunas.map((c) => celula(c.chave, somar(c.sobras), true))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default function PaginaPorCentro({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight">
        Por centro de custo
        <Ajuda titulo="Por centro de custo">
          Separa as receitas e despesas pelo centro escolhido em cada lançamento, como Pessoal e
          Profissional. Juros, multas e descontos entram no centro do próprio lançamento.
          É comum o Pessoal ficar negativo: é o que você ganha no Profissional que paga as despesas de casa.
        </Ajuda>
      </h1>
      <AbasRelatorios atual="/relatorios/centros" />
      <Suspense fallback={<p className="text-muted">Montando o relatório…</p>}>
        <Relatorio searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
