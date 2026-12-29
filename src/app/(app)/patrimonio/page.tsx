import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { InvestimentosDasEmpresas } from "@/components/investimentos-da-empresa";
import { Ajuda } from "@/components/ui/ajuda";
import { DistribuicaoPatrimonio } from "@/components/distribuicao-patrimonio";
import { BalaoComposicao } from "@/components/balao-composicao";
import { Valor } from "@/components/ui/valor";
import { carregarComposicao } from "@/lib/composicao-patrimonio";
import { formatarData, hojeEmSaoPaulo } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { calcularPosicao, formatarDecimal, formatarPreco, nomeDoTipoAtivo, type Operacao } from "@/lib/investimentos";
import { comRendaFixa, contaNaData, nomeDoTipo, serieDoPatrimonio, valorNaData, variacao } from "@/lib/patrimonio";
import { caminhoDoTitulo, ehEmDolar, formatarDolar, nomeDoTipoExterior } from "@/lib/dolar";
import { descreverTaxa, nomeDoTipoRendaFixa } from "@/lib/renda-fixa";
import { carregarImoveis, encerrado } from "@/lib/imoveis-venda-servidor";
import { carregarInvestimentosDasEmpresas } from "@/lib/investimentos-empresas";
import { carregarRendaFixa } from "@/lib/renda-fixa-servidor";
import { createClient } from "@/lib/supabase/server";
import { GraficoPatrimonio } from "./grafico-patrimonio";
import { RolarParaSecao } from "./rolar-para-secao";

export const metadata: Metadata = { title: "Patrimônio · Sobra Vida", robots: { index: false } };

// Patrimônio (R10): bens materiais + saldos das contas + investimentos (R14) + empresas − dívidas,
// com a evolução mês a mês.

const MESES_GRAFICO = 12;

type Linha = {
  id: string;
  nome: string;
  tipo: string;
  fim: string | null;
  valor: number | null;
  dataValor: string | null;
  ligadoA?: string | null;
};

function CartaoItem({ item, href, negativo = false }: { item: Linha; href: string; negativo?: boolean }) {
  return (
    <li className="min-w-0">
      <Link
        href={href}
        className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold" title={item.nome}>{item.nome}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{nomeDoTipo(item.tipo)}</p>
          {item.ligadoA && <p className="truncate text-xs text-muted">Ligada a: {item.ligadoA}</p>}
          {item.fim && <p className="text-xs text-muted">{negativo ? "Quitada" : "Saiu"} em {formatarData(item.fim)}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <span className={`font-semibold tabular-nums ${negativo ? "text-neg" : "text-fg"}`}>
            {item.valor === null ? "—" : `${negativo ? "− " : ""}${formatarMoeda(item.valor)}`}
          </span>
          {item.dataValor && <span className="text-xs text-muted">em {formatarData(item.dataValor)}</span>}
        </div>
      </Link>
    </li>
  );
}

function Secao({
  id,
  titulo,
  ajuda,
  novo,
  rotuloNovo,
  total,
  negativo = false,
  itens,
  encerrados,
  rotuloEncerrados,
  base,
  vazio,
}: {
  id?: string;
  titulo: string;
  ajuda: React.ReactNode;
  novo: string;
  rotuloNovo: string;
  total: number;
  negativo?: boolean;
  itens: Linha[];
  encerrados: Linha[];
  rotuloEncerrados: string;
  base: string;
  vazio: string;
}) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-3" aria-label={titulo}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          {titulo} {ajuda}
        </h2>
        <div className="flex items-center gap-3">
          <span className={`whitespace-nowrap font-semibold tabular-nums ${negativo ? "text-neg" : ""}`}>
            {negativo && total > 0 ? "− " : ""}
            {formatarMoeda(total)}
          </span>
          <Link href={novo} className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            {rotuloNovo}
          </Link>
        </div>
      </div>
      {itens.length === 0 ? (
        <p className="text-sm text-muted">{vazio}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {itens.map((i) => (
            <CartaoItem key={i.id} item={i} href={`${base}/${i.id}`} negativo={negativo} />
          ))}
        </ul>
      )}
      {encerrados.length > 0 && (
        <details className="rounded-xl border border-line p-4">
          <summary className="cursor-pointer font-semibold text-muted">
            {rotuloEncerrados} ({encerrados.length})
          </summary>
          <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
            {encerrados.map((i) => (
              <CartaoItem key={i.id} item={i} href={`${base}/${i.id}`} negativo={negativo} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

async function Conteudo() {
  // "Hoje" depende do momento do acesso: a tela é montada a cada visita.
  await connection();
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const [serieR, bensR, avaliacoesR, dividasR, saldosR, ativosR, operacoesR, cotacoesR, todosImoveis] = await Promise.all([
    supabase.rpc("patrimonio_mensal", { p_meses: MESES_GRAFICO, p_hoje: hoje }),
    supabase.from("bens").select("id, nome, tipo, data_saida").order("nome"),
    supabase.from("avaliacoes_bens").select("bem_id, data, valor"),
    supabase.from("dividas").select("id, nome, tipo, data_quitacao, bem_id").order("nome"),
    // Saldo de hoje já descontando as prestações pagas (R22).
    supabase.rpc("saldos_das_dividas", { p_hoje: hoje }),
    // Carteira (R14): cada ativo com a posição de hoje.
    supabase.from("ativos").select("id, codigo, nome, tipo").is("empresa_id", null).order("codigo"),
    supabase.from("operacoes_ativos").select("ativo_id, tipo, data, quantidade, preco, custos, valor, criado_em"),
    supabase.from("cotacoes_ativos").select("ativo_id, data, preco"),
    carregarImoveis(supabase),
  ]);

  if (serieR.error || bensR.error || avaliacoesR.error || dividasR.error || saldosR.error) {
    return (
      <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
        Não foi possível carregar seu patrimônio agora. Atualize a página em alguns instantes.
      </p>
    );
  }

  const bruta = serieDoPatrimonio(serieR.data ?? []);
  // Renda fixa (R14): calculada no app pelos índices do Banco Central, mês a mês.
  const rendaFixa = await carregarRendaFixa(supabase, bruta.map((m) => m.data), hoje);
  const serie = comRendaFixa(bruta, rendaFixa.total);
  const titulos = rendaFixa.titulos.filter((t) => (t.situacao.get(hoje)?.valor ?? 0) > 0);
  const agora = serie[serie.length - 1];
  const itens = await carregarComposicao(supabase, hoje, rendaFixa);
  const imoveis = todosImoveis.filter((i) => !i.empresa_id && !encerrado(i));
  const dasEmpresas = await carregarInvestimentosDasEmpresas(supabase, hoje, { titulos: rendaFixa.dasEmpresas, imoveis: todosImoveis });
  const nomeDoBem = new Map((bensR.data ?? []).map((b) => [b.id, b.nome]));

  const bens: Linha[] = (bensR.data ?? []).map((b) => {
    const v = valorNaData(
      (avaliacoesR.data ?? []).filter((a) => a.bem_id === b.id).map((a) => ({ data: a.data, valor: Number(a.valor) })),
      hoje,
    );
    return { id: b.id, nome: b.nome, tipo: b.tipo, fim: b.data_saida, valor: v?.valor ?? null, dataValor: v?.data ?? null };
  });
  const dividas: Linha[] = (dividasR.data ?? []).map((d) => {
    const s = (saldosR.data ?? []).find((x) => x.divida_id === d.id);
    const v = s ? { valor: Number(s.saldo), data: hoje } : null;
    return {
      id: d.id,
      nome: d.nome,
      tipo: d.tipo,
      fim: d.data_quitacao,
      valor: v?.valor ?? null,
      dataValor: v?.data ?? null,
      ligadoA: d.bem_id ? nomeDoBem.get(d.bem_id) : null,
    };
  });
  const ativos = (ativosR.data ?? [])
    .map((a) => ({
      ...a,
      posicao: calcularPosicao(
        (operacoesR.data ?? []).filter((o) => o.ativo_id === a.id) as Operacao[],
        (cotacoesR.data ?? []).filter((c) => c.ativo_id === a.id),
      ),
    }))
    .filter((a) => a.posicao.quantidade > 0);
  // Participação em empresa conta na linha Empresas, não nos bens materiais.
  const materiais = bens.filter((b) => b.tipo !== "participacao");
  const bensAtuais = materiais.filter((b) => contaNaData(b.fim, hoje));
  const dividasAtuais = dividas.filter((d) => contaNaData(d.fim, hoje));
  const mudou = variacao(serie.filter((m) => m.bens !== 0 || m.contas !== 0 || m.investimentos !== 0 || m.empresas !== 0 || m.dividas !== 0));

  return (
    <div className="flex flex-col gap-6">
      <RolarParaSecao />
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Patrimônio líquido">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          Patrimônio líquido hoje
          <Ajuda titulo="Patrimônio líquido">
            Tudo o que você tem menos o que deve: o valor dos seus bens materiais, mais o saldo de
            hoje das contas (o que já foi pago ou recebido), mais a carteira de investimentos, mais a
            sua parte nas empresas, menos o que falta pagar das dívidas. Um
            apartamento de R$ 400 mil com R$ 250 mil de financiamento conta R$ 150 mil.
          </Ajuda>
        </p>
        <Valor valor={agora.liquido} className="font-display text-3xl" />
        {mudou && (
          <p className="text-sm text-muted">
            {mudou.valor >= 0 ? "Subiu" : "Caiu"} {formatarMoeda(Math.abs(mudou.valor))} desde o primeiro mês do gráfico
            (inclui os bens, empresas e dívidas que você foi cadastrando).
          </p>
        )}
        <dl className="grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:grid-cols-5 sm:gap-2">
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Bens materiais</dt>
            <dd className="font-semibold"><BalaoComposicao titulo="Bens materiais" total={agora.bens} itens={itens.bens} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">
              <Link href="/contas" className="underline-offset-4 hover:underline">Contas</Link>
            </dt>
            <dd className="font-semibold"><BalaoComposicao titulo="Contas" total={agora.contas} itens={itens.contas} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">
              <Link href="/patrimonio/investimentos" className="underline-offset-4 hover:underline">Investimentos</Link>
            </dt>
            <dd className="font-semibold">
              <BalaoComposicao titulo="Investimentos" total={agora.investimentos} itens={itens.investimentos} />
            </dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">
              <Link href="/empresas" className="underline-offset-4 hover:underline">Empresas</Link>
            </dt>
            <dd className="font-semibold">
              <BalaoComposicao titulo="Empresas" total={agora.empresas} itens={itens.empresas} />
            </dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Dívidas</dt>
            <dd className="whitespace-nowrap font-semibold text-neg">
              <BalaoComposicao titulo="Dívidas" total={agora.dividas} itens={itens.dividas} negativo />
            </dd>
          </div>
        </dl>
      </section>

      <DistribuicaoPatrimonio totais={agora} itens={itens} />

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Evolução">
        <h2 className="font-display text-lg font-bold">Evolução nos últimos {MESES_GRAFICO} meses</h2>
        <GraficoPatrimonio meses={serie} />
      </section>

      <Secao
        id="bens-materiais"
        titulo="Bens materiais"
        ajuda={
          <Ajuda titulo="Bens materiais">
            O que você tem e dá para ver e tocar: imóveis, veículos, joias, equipamentos e outros
            bens de valor. Atualize o valor de vez em quando (o carro desvaloriza, o imóvel
            valoriza): o histórico fica guardado e aparece no gráfico. O dinheiro em contas entra
            pelas Contas; ações, FII, ETF e criptomoedas, pelos Investimentos; a sua parte nas empresas, por
            Empresas.
          </Ajuda>
        }
        novo="/patrimonio/bens/novo"
        rotuloNovo="+ Novo bem"
        total={bensAtuais.reduce((s, b) => s + (b.valor ?? 0), 0)}
        itens={bensAtuais}
        encerrados={materiais.filter((b) => !contaNaData(b.fim, hoje))}
        rotuloEncerrados="Vendidos ou baixados"
        base="/patrimonio/bens"
        vazio="Nenhum bem cadastrado ainda."
      />

      <section className="flex flex-col gap-3" aria-label="Empresas">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            Empresas
            <Ajuda titulo="Empresas">
              A sua parte nas empresas de que você é sócio: o capital social da empresa vezes a sua
              participação. Você informa o capital social em Minhas empresas. O dinheiro nas contas
              da empresa não entra aqui, para não contar duas vezes.
            </Ajuda>
          </h2>
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap font-semibold tabular-nums">{formatarMoeda(agora.empresas)}</span>
            <Link href="/empresas" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              Minhas empresas
            </Link>
          </div>
        </div>
        {itens.empresas.length === 0 ? (
          <p className="text-sm text-muted">
            Nenhuma empresa no patrimônio. Em{" "}
            <Link href="/empresas" className="font-semibold text-accent underline-offset-4 hover:underline">
              Minhas empresas
            </Link>
            , informe o capital social de cada empresa.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {itens.empresas.map((e) => (
              <li key={e.nome} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold" title={e.nome}>{e.nome}</p>
                  {e.nota && <p className="text-xs text-muted">{e.nota}</p>}
                </div>
                <span className="shrink-0 font-semibold tabular-nums">{formatarMoeda(e.valor)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Investimentos">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            Investimentos
            <Ajuda titulo="Investimentos">
              Ações, fundos imobiliários (FII), ETFs, BDRs e criptomoedas: você registra as compras, vendas e
              proventos e informa o preço de vez em quando. Renda fixa (CDB, LCI, LCA, Tesouro) e fundos de investimento:
              você registra as aplicações e o app calcula o valor pelo CDI, Selic, IPCA ou taxa
              prefixada, ou usa o valor do extrato. Em dólar: você
              informa o saldo em dólar e o app converte para reais. Imóveis em que você investe contam pelo que já
              foi investido. O que é da empresa fica de fora.
            </Ajuda>
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <span className="whitespace-nowrap font-semibold tabular-nums">{formatarMoeda(agora.investimentos)}</span>
            <Link href="/patrimonio/investimentos/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Ação, FII ou ETF
            </Link>
            <Link href="/patrimonio/investimentos/novo?tipo=cripto" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Criptomoeda
            </Link>
            <Link href="/patrimonio/investimentos/renda-fixa/nova" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Renda fixa ou fundo
            </Link>
            <Link href="/patrimonio/investimentos/exterior/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Investimento em dólar
            </Link>
            <Link href="/patrimonio/investimentos/previdencia/nova" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Nova previdência
            </Link>
            <Link href="/patrimonio/investimentos/imoveis/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Investimento em imóvel
            </Link>
            <Link href="/patrimonio/investimentos/importar-proventos" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              Importar proventos da B3
            </Link>
            <Link href="/patrimonio/investimentos" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              Ver carteira
            </Link>
          </div>
        </div>
        {ativos.length === 0 && titulos.length === 0 && imoveis.length === 0 ? (
          <p className="text-sm text-muted">
            Nenhum investimento cadastrado.{" "}
            <Link href="/patrimonio/investimentos/novo" className="font-semibold text-accent underline-offset-4 hover:underline">
              Cadastrar ativo
            </Link>{" "}
            ou{" "}
            <Link href="/patrimonio/investimentos/renda-fixa/nova" className="font-semibold text-accent underline-offset-4 hover:underline">
              renda fixa ou fundo
            </Link>
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {titulos.map((t) => (
              <li key={t.id} className="min-w-0">
                <Link
                  href={caminhoDoTitulo(t)}
                  className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold" title={t.nome}>{t.nome}</p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{ehEmDolar(t) ? nomeDoTipoExterior(t.tipo) : nomeDoTipoRendaFixa(t.tipo)}</p>
                    <p className="text-xs text-muted">{ehEmDolar(t) ? formatarDolar(t.situacao.get(hoje)!.dolar?.valor ?? 0) : descreverTaxa(t.indexador, t.taxa)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="font-semibold tabular-nums">{formatarMoeda(t.situacao.get(hoje)!.valor)}</span>
                    <span className="text-xs text-muted">{ehEmDolar(t) ? "em reais hoje" : t.indexador === "informado" ? "pelo extrato" : "estimado hoje"}</span>
                  </div>
                </Link>
              </li>
            ))}
            {imoveis.map((i) => (
              <li key={i.id} className="min-w-0">
                <Link
                  href={`/patrimonio/investimentos/imoveis/${i.id}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold" title={i.nome}>{i.nome}</p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">Investimento em imóvel</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="font-semibold tabular-nums">{formatarMoeda(i.apuracao.emAberto)}</span>
                    <span className="text-xs text-muted">{i.apuracao.unidadesVendidas ? "investido no que falta vender" : "investido até agora"}</span>
                  </div>
                </Link>
              </li>
            ))}
            {ativos.map((a) => (
              <li key={a.id} className="min-w-0">
                <Link
                  href={`/patrimonio/investimentos/${a.id}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold" title={a.nome ?? a.codigo}>
                      {a.codigo}
                      {a.nome && <span className="font-normal text-muted"> · {a.nome}</span>}
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{nomeDoTipoAtivo(a.tipo)}</p>
                    <p className="text-xs text-muted tabular-nums">
                      {formatarDecimal(a.posicao.quantidade)} {a.posicao.quantidade === 1 ? "unidade" : "unidades"}
                      {a.posicao.precoMedio !== null && <> · preço médio {formatarPreco(a.posicao.precoMedio)}</>}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="font-semibold tabular-nums">
                      {a.posicao.valorAtual === null ? "—" : formatarMoeda(a.posicao.valorAtual)}
                    </span>
                    {a.posicao.ultimoPreco && (
                      <span className="text-xs text-muted">preço de {formatarData(a.posicao.ultimoPreco.data)}</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <InvestimentosDasEmpresas empresas={dasEmpresas} />
      </section>

      <Secao
        titulo="Dívidas"
        ajuda={
          <Ajuda titulo="Dívidas">
            Financiamentos, empréstimos e outras dívidas, pelo saldo que falta pagar. As parcelas
            continuam sendo lançadas como despesa; aqui você atualiza o saldo devedor de vez em
            quando, olhando o app do banco.
          </Ajuda>
        }
        novo="/patrimonio/dividas/novo"
        rotuloNovo="+ Nova dívida"
        total={dividasAtuais.reduce((s, d) => s + (d.valor ?? 0), 0)}
        negativo
        itens={dividasAtuais}
        encerrados={dividas.filter((d) => !contaNaData(d.fim, hoje))}
        rotuloEncerrados="Quitadas"
        base="/patrimonio/dividas"
        vazio="Nenhuma dívida cadastrada."
      />
      <Link href="/credito-consciente" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Crédito consciente: meus juros estão justos?
      </Link>
      <Link href="/futuro" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Pensando no futuro: quanto preciso para viver de renda?
      </Link>
    </div>
  );
}

type Busca = Promise<{ salvo?: string; excluido?: string }>;

async function Aviso({ searchParams }: { searchParams: Busca }) {
  const { salvo, excluido } = await searchParams;
  const texto =
    salvo === "bem" ? "Bem cadastrado." :
    salvo === "divida" ? "Dívida cadastrada." :
    excluido === "bem" ? "Bem excluído." :
    excluido === "divida" ? "Dívida excluída." : null;
  if (!texto) return null;
  return (
    <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">
      {texto} O patrimônio abaixo já está atualizado.
    </p>
  );
}

export default function PaginaPatrimonio({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={null}>
        <Aviso searchParams={searchParams} />
      </Suspense>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Patrimônio</h1>
      <Suspense fallback={<p className="text-muted">Carregando patrimônio…</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
