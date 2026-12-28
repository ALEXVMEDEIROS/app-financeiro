import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SeloDaEmpresa } from "@/components/de-quem";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { apurar, fraseDoPlano, nomeDaEtapa, totaisAcumulados } from "@/lib/imoveis-venda";
import { lerTudo } from "@/lib/imoveis-venda-servidor";
import { createClient } from "@/lib/supabase/server";
import { carregarContas, carregarEmpresasDonas } from "../../dados";
import { apagarGasto, desfazerVenda, voltarDosBens } from "../acoes";
import { ExcluirImovel, FormFicou, FormGasto, FormImovel, FormVenda } from "../formularios";

export const metadata: Metadata = { title: "Investimento em imóvel · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{ id: string }>;
type Busca = Promise<{ salvo?: string; novo?: string; erro?: string; n?: string }>;

const AVISOS: Record<string, string> = {
  gasto: "Pagamento registrado. O valor investido foi atualizado.",
  custo: "Custo da venda registrado. O resultado foi atualizado.",
  apagado: "Pagamento apagado.",
  venda: "Venda registrada. Veja abaixo o resultado.",
  desfeita: "Venda desfeita. A unidade voltou para as que estão à venda.",
  imovel: "Imóvel alterado.",
  bem: "Pronto: o imóvel agora está em Bens materiais.",
  voltou: "O imóvel voltou para os investimentos.",
};

const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const sinal = (n: number) => `${n > 0 ? "+ " : n < 0 ? "− " : ""}${formatarMoeda(Math.abs(n))}`;
const cor = (n: number) => (n > 0 ? "text-pos" : n < 0 ? "text-neg" : "");

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const carregarGastos = (supabase: Awaited<ReturnType<typeof createClient>>, id: string) =>
  lerTudo<{
    id: string;
    etapa: string;
    data: string;
    valor: number;
    credor: string | null;
    descricao: string | null;
    venda_id: string | null;
    lancamento_id: string | null;
  }>((de, ate) =>
    supabase
      .from("gastos_imoveis")
      .select("id, etapa, data, valor, credor, descricao, venda_id, lancamento_id")
      .eq("imovel_id", id)
      .order("data", { ascending: false })
      .order("criado_em", { ascending: false })
      .order("id")
      .range(de, ate),
  );

async function Detalhe({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  await connection();
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const { data: imovel } = await supabase
    .from("imoveis_venda")
    .select("id, nome, empresa_id, unidades, saldo_inicial, data_saldo_inicial, valor_previsto, total_previsto, plano, bem_id, data_bem, observacao")
    .eq("id", id)
    .maybeSingle();
  if (!imovel) notFound();
  const [gastos, vendasR, contas, empresas] = await Promise.all([
    carregarGastos(supabase, id),
    supabase.from("vendas_imoveis").select("id, descricao, unidades, data, valor, lancamento_id").eq("imovel_id", id),
    carregarContas(supabase),
    carregarEmpresasDonas(supabase),
  ]);
  if (vendasR.error) throw new Error(`vendas_imoveis: ${vendasR.error.code}`);
  const vendas = vendasR.data;
  const a = apurar(imovel, gastos, vendas);
  const varias = imovel.unidades > 1;
  const nomeDaVenda = (v: { descricao: string | null; unidades: number }) => v.descricao ?? (varias ? plural(v.unidades, "unidade", "unidades") : "Venda do imóvel");
  const acumulado = totaisAcumulados(imovel.saldo_inicial, gastos);
  const credores = [...new Set(gastos.flatMap((g) => g.credor ?? []))].slice(0, 200);
  const preco = imovel.valor_previsto === null ? null : Math.round((Number(imovel.valor_previsto) / imovel.unidades) * 100) / 100;

  // Primeiro as contas do dono do imóvel; as outras continuam possíveis (passa entre os donos, R24).
  const deEmpresa = new Set(empresas.flatMap((e) => e.contas));
  const doDono = (conta: string) =>
    imovel.empresa_id ? Boolean(empresas.find((e) => e.id === imovel.empresa_id)?.contas.includes(conta)) : !deEmpresa.has(conta);
  const todas = contas[0]?.opcoes ?? [];
  const suas = todas.filter((o) => doDono(o.valor));
  const outras = todas.filter((o) => !doDono(o.valor));
  const nomeDono = empresas.find((e) => e.id === imovel.empresa_id)?.nome;
  const gruposDeContas = outras.length
    ? [
        { grupo: nomeDono ? `Contas da ${nomeDono}` : "Suas contas", opcoes: suas },
        { grupo: "Outras contas", opcoes: outras },
      ].filter((g) => g.opcoes.length)
    : [{ grupo: "", opcoes: suas }];
  // A conta do último pagamento vira a sugestão do próximo.
  const ultima = gastos.find((g) => g.lancamento_id)?.lancamento_id;
  const { data: anterior } = ultima
    ? await supabase.from("lancamentos").select("conta_id").eq("id", ultima).maybeSingle()
    : { data: null };
  const opcoes = {
    contas: gruposDeContas,
    conta: anterior?.conta_id ?? (suas.length === 1 ? suas[0].valor : undefined),
    dono: imovel.empresa_id,
    donoDaConta: Object.fromEntries(empresas.flatMap((e) => e.contas.map((c) => [c, e.id]))),
  };
  const noPatrimonio = Boolean(imovel.bem_id);
  const plano = fraseDoPlano(imovel.plano);

  const aviso = busca.erro ? null : busca.novo ? "Imóvel cadastrado. Agora registre cada pagamento novo da obra." : busca.salvo ? AVISOS[busca.salvo] : null;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {aviso && <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">{aviso}</p>}
      {busca.erro && (
        <p className="rounded-lg bg-neg/10 px-4 py-3 text-neg" role="alert">
          {busca.erro === "venda" ? "Não foi possível desfazer a venda agora." : busca.erro === "bem" ? "Não foi possível voltar o imóvel agora." : "Não foi possível apagar esse pagamento agora."} Tente de novo em alguns instantes.
        </p>
      )}
      <div className="flex flex-col gap-1">
        <Link href="/patrimonio/investimentos" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Investimentos
        </Link>
        <h1 className="break-words font-display text-3xl font-extrabold tracking-tight">{imovel.nome}</h1>
        <p className="text-sm text-muted">Investimento em imóvel{plano && !a.vendido && !noPatrimonio ? ` ${plano}` : ""} · {noPatrimonio ? `ficou com você em ${formatarData(imovel.data_bem!)}` : varias ? `${plural(a.unidadesVendidas, "vendida", "vendidas")} de ${imovel.unidades} unidades` : a.vendido ? `vendido em ${formatarData(a.ultimaVenda!)}` : "em andamento"}</p>
        <SeloDaEmpresa empresa={empresas.find((e) => e.id === imovel.empresa_id)} />
        {imovel.observacao && <p className="whitespace-pre-line text-sm text-muted">{imovel.observacao}</p>}
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Resultado">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          {a.vendido ? (a.lucro! < 0 ? "Resultado da venda: prejuízo" : "Resultado da venda: lucro") : "Total investido"}
          <Ajuda titulo={a.vendido ? "Resultado da venda" : "Total investido"}>
            {a.vendido
              ? "O que você recebeu menos tudo o que investiu, inclusive os custos lançados depois da venda, como corretagem e impostos. O retorno compara o resultado com o que foi investido. É um controle seu: não apura o imposto da venda nem substitui a contabilidade."
              : "O saldo inicial mais cada pagamento registrado. É o dinheiro que está aplicado neste imóvel; o resultado aparece na venda."}
          </Ajuda>
        </p>
        <p className={`font-display text-3xl font-bold tabular-nums ${a.vendido ? cor(a.lucro!) : ""}`}>
          {a.vendido ? sinal(a.lucro!) : formatarMoeda(a.investido)}
        </p>
        <dl className={`grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:gap-2 ${a.vendido ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
          {(a.vendido
            ? [
                [varias ? "Total das vendas" : "Venda", formatarMoeda(a.recebido)],
                ["Total investido", formatarMoeda(a.investido)],
                ["Retorno sobre o investido", a.retorno === null ? "—" : pct(a.retorno)],
                ["Do início à venda", a.meses === null ? "—" : a.meses < 1 ? "menos de 1 mês" : a.meses === 1 ? "1 mês" : `${a.meses} meses`],
              ]
            : [
                [`Saldo inicial em ${formatarData(imovel.data_saldo_inicial)}`, formatarMoeda(Number(imovel.saldo_inicial))],
                ["Pagamentos registrados", formatarMoeda(a.pagamentos)],
                ...(varias ? [["Custo de cada unidade", formatarMoeda(a.custoPorUnidade)]] : []),
                ...(a.unidadesVendidas ? [["Investido no que falta vender", formatarMoeda(a.emAberto)]] : []),
                ...(a.faltaInvestir !== null && !noPatrimonio
                  ? [
                      ["Vai investir ao todo", formatarMoeda(Number(imovel.total_previsto))],
                      ["Falta investir", formatarMoeda(a.faltaInvestir)],
                    ]
                  : []),
                ...(a.lucroPrevisto !== null && !noPatrimonio
                  ? [
                      ["Espera vender por", formatarMoeda(Number(imovel.valor_previsto))],
                      ["Lucro previsto", sinal(a.lucroPrevisto)],
                    ]
                  : []),
              ]
          ).map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline justify-between gap-3 sm:block">
              <dt className="text-xs text-muted">{rotulo}</dt>
              <dd className="shrink-0 font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
        {a.lucroPrevisto !== null && !noPatrimonio && (
          <p className="text-xs text-muted">
            O lucro previsto é o que espera receber {varias ? "por todas as unidades " : ""}menos{" "}
            {a.faltaInvestir ? "tudo o que vai investir, já contando o que falta." : "o total investido até agora. O que ainda falta pagar diminui esse lucro."}
          </p>
        )}
        {noPatrimonio && (
          <div className="flex flex-col gap-2 rounded-lg bg-accent/5 p-4 text-sm">
            <p>
              Você ficou com este imóvel. Ele agora conta em{" "}
              <Link href={`/patrimonio/bens/${imovel.bem_id}`} className="font-semibold text-accent underline underline-offset-4">
                Bens materiais
              </Link>
              , onde você atualiza o valor dele. Aqui fica o histórico do que investiu.
            </p>
            <form action={voltarDosBens.bind(null, id)}>
              <button type="submit" className="min-h-11 text-left font-semibold text-accent underline-offset-4 hover:underline">
                Voltar para os investimentos e apagar o bem criado
              </button>
            </form>
          </div>
        )}
      </section>

      {vendas.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Vendas">
          <h2 className="flex items-center gap-2 border-b border-line pb-2 font-display text-lg font-bold">
            {varias ? `Vendas (${a.unidadesVendidas} de ${imovel.unidades})` : "Venda"}
            <Ajuda titulo="Resultado de cada venda">
              O preço menos o custo {varias ? "da unidade (o total investido dividido por igual entre todas) " : "do imóvel "}e menos os custos
              só dessa venda, como corretagem. Se a obra ainda tiver pagamentos, o custo sobe e o resultado das vendas já feitas se ajusta.
            </Ajuda>
          </h2>
          <ul className="flex flex-col gap-3">
            {a.vendas.map((r) => {
              const v = vendas.find((x) => x.id === r.id)!;
              return (
                <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block break-words font-semibold">{nomeDaVenda(v)}</span>
                      <span className="text-xs text-muted">
                        {formatarData(v.data)}
                        {v.unidades > 1 && v.descricao && ` · ${v.unidades} unidades`}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={`block font-display text-lg font-bold tabular-nums ${cor(r.lucro)}`}>{sinal(r.lucro)}</span>
                      <span className="text-xs text-muted">
                        {r.lucro < 0 ? "prejuízo" : "lucro"}
                        {r.retorno !== null && ` de ${pct(Math.abs(r.retorno))}`}
                      </span>
                    </span>
                  </div>
                  <dl className="grid grid-cols-1 gap-1 border-t border-line pt-2 text-sm tabular-nums sm:grid-cols-3">
                    {[
                      ["Preço de venda", formatarMoeda(Number(v.valor))],
                      [varias ? (v.unidades > 1 ? "Custo das unidades" : "Custo da unidade") : "Total investido", `− ${formatarMoeda(r.custo)}`],
                      ["Custos desta venda", r.custosDaVenda ? `− ${formatarMoeda(r.custosDaVenda)}` : formatarMoeda(0)],
                    ].map(([rotulo, valor]) => (
                      <div key={rotulo} className="flex items-baseline justify-between gap-3 sm:block">
                        <dt className="text-xs text-muted">{rotulo}</dt>
                        <dd className="font-semibold">{valor}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex flex-wrap items-center gap-x-4">
                    {v.lancamento_id && (
                      <Link href={`/lancamentos/${v.lancamento_id}`} className="inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline">
                        Ver em Lançamentos
                      </Link>
                    )}
                    <form action={desfazerVenda.bind(null, id, v.id)}>
                      <button type="submit" className="min-h-11 text-sm font-semibold text-accent underline-offset-4 hover:underline">
                        Desfazer a venda{v.lancamento_id ? " e tirar o valor da conta" : ""}
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
          {!a.vendido && (
            <p className="flex justify-between gap-3 text-sm font-semibold">
              <span>Resultado do que já vendeu</span>
              <span className={`tabular-nums ${cor(a.lucro!)}`}>{sinal(a.lucro!)}</span>
            </p>
          )}
        </section>
      )}

      {a.porEtapa.length > 0 && (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Investido por etapa">
          <h2 className="font-display text-lg font-bold">Onde o dinheiro foi</h2>
          <ul className="flex flex-col gap-3 text-sm">
            {a.porEtapa.map((e) => (
              <li key={e.etapa} className="flex flex-col gap-1">
                <span className="flex justify-between gap-3">
                  <span>{nomeDaEtapa(e.etapa)}</span>
                  <span className="shrink-0 tabular-nums">
                    <strong>{formatarMoeda(e.valor)}</strong> <span className="text-muted">{pct(e.percentual)}</span>
                  </span>
                </span>
                <span className="h-2 rounded-full bg-bg" aria-hidden="true">
                  <span className="block h-2 rounded-full bg-accent" style={{ width: `${Math.max(1, e.percentual)}%` }} />
                </span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatarMoeda(a.investido)}</span>
            </li>
          </ul>
        </section>
      )}

      {!noPatrimonio && <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Registrar pagamento">
        <h2 className="font-display text-lg font-bold">Registrar pagamento</h2>
        <FormGasto
          key={`gasto-${busca.n ?? ""}`}
          imovelId={id}
          hoje={hoje}
          credores={credores}
          vendas={varias ? a.vendas.map((r) => vendas.find((v) => v.id === r.id)!).reverse().map((v) => ({ valor: v.id, rotulo: `${nomeDaVenda(v)}, ${formatarData(v.data)}` })) : []}
          opcoes={opcoes}
        />
      </section>}

      {!a.vendido && !noPatrimonio && (
        <details className="rounded-xl border border-line bg-surface p-5">
          <summary className="cursor-pointer font-display text-lg font-bold">{varias ? "Vendi uma unidade" : "Vendi este imóvel"}</summary>
          <div className="pt-4">
            <FormVenda
              key={`venda-${busca.n ?? ""}`}
              imovelId={id}
              hoje={hoje}
              previsto={preco}
              unidades={imovel.unidades}
              restantes={imovel.unidades - a.unidadesVendidas}
              opcoes={opcoes}
            />
          </div>
        </details>
      )}

      {!a.vendido && !noPatrimonio && !imovel.empresa_id && (
        <details className="rounded-xl border border-line bg-surface p-5">
          <summary className="cursor-pointer font-display text-lg font-bold">Vou ficar com este imóvel</summary>
          <div className="pt-4">
            <FormFicou imovelId={id} hoje={hoje} valor={a.emAberto} />
          </div>
        </details>
      )}

      <section className="flex flex-col gap-3" aria-label="Pagamentos">
        <h2 className="border-b border-line pb-2 font-display text-lg font-bold">Pagamentos ({gastos.length})</h2>
        {gastos.length === 0 ? (
          <p className="text-sm text-muted">Nenhum pagamento registrado ainda{Number(imovel.saldo_inicial) > 0 ? ", só o saldo inicial" : ""}.</p>
        ) : (
          <ul className="flex flex-col">
            {gastos.map((g) => (
              <li key={g.id} className="flex items-center gap-3 border-b border-line py-2 text-sm">
                <span className="w-20 shrink-0 tabular-nums text-muted">{formatarData(g.data)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{g.descricao ?? nomeDaEtapa(g.etapa)}</span>
                  <span className="block break-words text-xs text-muted">
                    {[g.descricao && nomeDaEtapa(g.etapa), g.credor, g.venda_id && varias && nomeDaVenda(vendas.find((v) => v.id === g.venda_id)!)].filter(Boolean).join(" · ")}
                  </span>
                  {g.lancamento_id && (
                    <Link href={`/lancamentos/${g.lancamento_id}`} className="block text-xs text-accent underline-offset-4 hover:underline">
                      ver em Lançamentos
                    </Link>
                  )}
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block font-semibold">{formatarMoeda(Number(g.valor))}</span>
                  <span className="block text-xs text-muted" title="Total investido até este pagamento">total {formatarMoeda(acumulado.get(g.id)!)}</span>
                </span>
                {!noPatrimonio && <form action={apagarGasto.bind(null, id, g.id)}>
                  <button
                    type="submit"
                    aria-label={`Apagar o pagamento de ${formatarMoeda(Number(g.valor))} de ${formatarData(g.data)}${g.lancamento_id ? " e devolver à conta" : ""}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:text-neg"
                  >
                    ✕
                  </button>
                </form>}
              </li>
            ))}
          </ul>
        )}
        {gastos.some((g) => g.lancamento_id) && (
          <p className="text-xs text-muted">
            Ao apagar um pagamento que saiu de uma conta, o dinheiro volta para o saldo dela. Para corrigir um valor, apague e registre de novo.
          </p>
        )}
      </section>

      {!noPatrimonio && <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer font-semibold">Editar imóvel</summary>
        <div className="mt-3 flex flex-col gap-4">
          <FormImovel
            hoje={hoje}
            inicial={{ ...imovel, saldo_inicial: Number(imovel.saldo_inicial), total_previsto: imovel.total_previsto === null ? null : Number(imovel.total_previsto), valor_previsto: imovel.valor_previsto === null ? null : Number(imovel.valor_previsto) }}
            empresas={empresas}
          />
          <div>
            <ExcluirImovel id={id} nome={imovel.nome} />
          </div>
        </div>
      </details>}
    </div>
  );
}

export default function PaginaImovel({ params, searchParams }: { params: Parametros; searchParams: Busca }) {
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Detalhe params={params} searchParams={searchParams} />
    </Suspense>
  );
}
