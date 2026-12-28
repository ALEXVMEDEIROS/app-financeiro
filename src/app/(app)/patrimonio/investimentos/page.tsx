import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { InvestimentosDasEmpresas } from "@/components/investimentos-da-empresa";
import { Ajuda } from "@/components/ui/ajuda";
import { formatarData, hojeEmSaoPaulo, somarMeses } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { carregarImoveis, encerrado, textoDasUnidades, type ImovelCarregado } from "@/lib/imoveis-venda-servidor";
import { fraseDoPlano } from "@/lib/imoveis-venda";
import { carregarInvestimentosDasEmpresas } from "@/lib/investimentos-empresas";
import { calcularPosicao, ehCripto, formatarDecimal, formatarPreco, nomeDoTipoAtivo, totaisDaCarteira, type Posicao } from "@/lib/investimentos";
import { caminhoDoTitulo, ehEmDolar, formatarDolar, nomeDoTipoExterior } from "@/lib/dolar";
import { descreverTaxa, nomeDoTipoRendaFixa, TIPO_PREVIDENCIA } from "@/lib/renda-fixa";
import { carregarRendaFixa, type TituloCarregado } from "@/lib/renda-fixa-servidor";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Investimentos · Sobra Vida", robots: { index: false } };

// Carteira de investimentos (R14): ações, FII, ETF e BDR, com o preço digitado (etapa 1), e
// renda fixa com o valor calculado pelos índices do Banco Central (etapa 3).

function Resultado({ valor }: { valor: number }) {
  return (
    <span className={`tabular-nums ${valor > 0 ? "text-pos" : valor < 0 ? "text-neg" : ""}`}>
      {valor > 0 ? "+ " : valor < 0 ? "− " : ""}
      {formatarMoeda(Math.abs(valor))}
    </span>
  );
}

type Item = { id: string; codigo: string; nome: string | null; tipo: string; posicao: Posicao };

function CartaoAtivo({ item }: { item: Item }) {
  const p = item.posicao;
  return (
    <li>
      <Link
        href={`/patrimonio/investimentos/${item.id}`}
        className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="min-w-0">
          <p className="font-semibold">{item.codigo}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{nomeDoTipoAtivo(item.tipo)}</p>
          {item.nome && <p className="truncate text-xs text-muted" title={item.nome}>{item.nome}</p>}
          <p className="text-xs text-muted tabular-nums">
            {formatarDecimal(p.quantidade)} {p.quantidade === 1 ? "unidade" : "unidades"}
            {p.precoMedio !== null && <> · preço médio {formatarPreco(p.precoMedio)}</>}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className="font-semibold tabular-nums">{p.valorAtual === null ? "—" : formatarMoeda(p.valorAtual)}</span>
          {p.resultadoAberto !== null && p.quantidade > 0 && (
            <span className="text-xs">
              <Resultado valor={p.resultadoAberto} />
            </span>
          )}
          {p.ultimoPreco && <span className="text-xs text-muted">preço de {formatarData(p.ultimoPreco.data)}</span>}
        </div>
      </Link>
    </li>
  );
}

function CartaoTitulo({ titulo, hoje }: { titulo: TituloCarregado; hoje: string }) {
  const s = titulo.situacao.get(hoje)!;
  return (
    <li className="min-w-0">
      <Link
        href={caminhoDoTitulo(titulo)}
        className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold" title={titulo.nome}>{titulo.nome}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            {ehEmDolar(titulo) ? nomeDoTipoExterior(titulo.tipo) : nomeDoTipoRendaFixa(titulo.tipo)}
            {titulo.plano && ` ${titulo.plano.toUpperCase()}`}
          </p>
          <p className="text-xs text-muted">
            {s.dolar ? <>{formatarDolar(s.dolar.valor)}{titulo.instituicao && <> · {titulo.instituicao}</>}</> : titulo.tipo === TIPO_PREVIDENCIA && titulo.indexador !== "informado" ? `estimativa por ${descreverTaxa(titulo.indexador, titulo.taxa)}` : descreverTaxa(titulo.indexador, titulo.taxa)}
            {titulo.vencimento && <> · vence {formatarData(titulo.vencimento)}</>}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className="font-semibold tabular-nums">{s.comecou ? formatarMoeda(s.valor) : "—"}</span>
          {s.comecou && !s.encerrado && s.rendimento !== 0 && (
            <span className="text-xs">
              <Resultado valor={s.rendimento} />
            </span>
          )}
          {!s.comecou && <span className="text-xs text-muted">sem aplicação</span>}
        </div>
      </Link>
    </li>
  );
}

function CartaoImovel({ imovel }: { imovel: ImovelCarregado }) {
  const a = imovel.apuracao;
  return (
    <li className="min-w-0">
      <Link
        href={`/patrimonio/investimentos/imoveis/${imovel.id}`}
        className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold" title={imovel.nome}>{imovel.nome}</p>
          <p className="text-xs text-muted">{a.vendido ? `vendido em ${formatarData(a.ultimaVenda!)}` : [imovel.bem_id ? "está em Bens materiais" : "em andamento", !imovel.bem_id && fraseDoPlano(imovel.plano), textoDasUnidades(imovel)].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className="font-semibold tabular-nums">{a.vendido ? <Resultado valor={a.lucro!} /> : formatarMoeda(imovel.bem_id ? a.investido : a.emAberto)}</span>
          <span className="text-xs text-muted">{a.vendido ? (a.lucro! < 0 ? "prejuízo" : "lucro") : imovel.bem_id ? "investido ao todo" : a.unidadesVendidas ? "investido no que falta vender" : "investido até agora"}</span>
        </div>
      </Link>
    </li>
  );
}

async function Conteudo() {
  await connection();
  const hoje = hojeEmSaoPaulo();
  const supabase = await createClient();
  const [ativosR, operacoesR, cotacoesR, rendaFixa, todosImoveis] = await Promise.all([
    // Só os da pessoa; os das empresas vêm à parte, no quadro delas (R24).
    supabase.from("ativos").select("id, codigo, nome, tipo").is("empresa_id", null).order("codigo"),
    supabase.from("operacoes_ativos").select("ativo_id, tipo, data, quantidade, preco, custos, valor, criado_em"),
    supabase.from("cotacoes_ativos").select("ativo_id, data, preco"),
    carregarRendaFixa(supabase, [hoje], hoje),
    carregarImoveis(supabase),
  ]);
  if (ativosR.error || operacoesR.error || cotacoesR.error) {
    return (
      <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
        Não foi possível carregar seus investimentos agora. Atualize a página em alguns instantes.
      </p>
    );
  }
  const dasEmpresas = await carregarInvestimentosDasEmpresas(supabase, hoje, { titulos: rendaFixa.dasEmpresas, imoveis: todosImoveis });
  // Investimento em imóveis da pessoa: contam pelo que foi investido no que ainda não foi vendido.
  const imoveis = todosImoveis.filter((i) => !i.empresa_id);
  const emObra = imoveis.filter((i) => !encerrado(i));
  const imoveisVendidos = imoveis.filter(encerrado);
  const totalImoveis = Math.round(emObra.reduce((soma, i) => soma + i.apuracao.emAberto * 100, 0)) / 100;
  const todos: Item[] = (ativosR.data ?? []).map((a) => ({
    ...a,
    posicao: calcularPosicao(
      (operacoesR.data ?? []).filter((o) => o.ativo_id === a.id) as Parameters<typeof calcularPosicao>[0],
      (cotacoesR.data ?? []).filter((c) => c.ativo_id === a.id),
    ),
  }));
  // Criptomoedas: mesmo cálculo, em bloco próprio, fora do total da bolsa.
  const criptos = todos.filter(ehCripto);
  const criptosEmCarteira = criptos.filter((i) => i.posicao.quantidade > 0);
  const criptosZeradas = criptos.filter((i) => i.posicao.quantidade === 0);
  const tc = totaisDaCarteira(criptos.map((i) => i.posicao));
  const itens = todos.filter((i) => !ehCripto(i));
  const emCarteira = itens.filter((i) => i.posicao.quantidade > 0);
  const zerados = itens.filter((i) => i.posicao.quantidade === 0);
  const t = totaisDaCarteira(itens.map((i) => i.posicao));
  // Previdência (PGBL/VGBL) fica num bloco à parte, fora da soma da renda fixa.
  const ehPrevidencia = (x: { tipo: string }) => x.tipo === TIPO_PREVIDENCIA;
  const aberto = (x: TituloCarregado) => { const s = x.situacao.get(hoje)!; return !s.comecou || !s.encerrado; };
  const valorHoje = (lista: TituloCarregado[]) => Math.round(lista.reduce((soma, x) => soma + (x.situacao.get(hoje)?.valor ?? 0), 0) * 100) / 100;
  const titulos = rendaFixa.titulos.filter((x) => !ehPrevidencia(x) && !ehEmDolar(x));
  // Investimentos em dólar: bloco próprio, com o total em dólar e em reais.
  const exterior = rendaFixa.titulos.filter(ehEmDolar);
  const exteriorAtivos = exterior.filter(aberto);
  const exteriorEncerrados = exterior.filter((x) => !aberto(x));
  const totalExterior = valorHoje(exterior);
  const totalEmDolar = Math.round(exterior.reduce((soma, x) => soma + (x.situacao.get(hoje)?.dolar?.valor ?? 0), 0) * 100) / 100;
  const rendimentoExterior = Math.round(exteriorAtivos.reduce((soma, x) => soma + (x.situacao.get(hoje)?.rendimento ?? 0), 0) * 100) / 100;
  const planos = rendaFixa.titulos.filter(ehPrevidencia);
  const titulosAtivos = titulos.filter(aberto);
  const titulosEncerrados = titulos.filter((x) => !aberto(x));
  const planosAtivos = planos.filter(aberto);
  const planosEncerrados = planos.filter((x) => !aberto(x));
  const totalRendaFixa = valorHoje(titulos);
  const totalPrevidencia = valorHoje(planos);
  const rendimentoRendaFixa = Math.round(titulosAtivos.reduce((soma, x) => soma + (x.situacao.get(hoje)?.rendimento ?? 0), 0) * 100) / 100;
  const antigos = emCarteira.filter((i) => i.posicao.ultimoPreco).sort((a, b) => a.posicao.ultimoPreco!.data.localeCompare(b.posicao.ultimoPreco!.data));

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-5" aria-label="Total dos investimentos">
        <p className="text-sm font-semibold text-muted">{dasEmpresas.length > 0 ? "Total dos seus investimentos (pessoa física)" : "Total dos investimentos"}</p>
        <p className="font-display text-3xl font-bold tabular-nums">{formatarMoeda(t.valorAtual + tc.valorAtual + totalRendaFixa + totalPrevidencia + totalExterior + totalImoveis)}</p>
        <p className="flex flex-wrap gap-x-4 text-sm tabular-nums text-muted">
          <span>Bolsa <strong className="text-fg">{formatarMoeda(t.valorAtual)}</strong></span>
          {criptos.length > 0 && <span>Criptomoedas <strong className="text-fg">{formatarMoeda(tc.valorAtual)}</strong></span>}
          <span>Renda fixa e fundos <strong className="text-fg">{formatarMoeda(totalRendaFixa)}</strong></span>
          {planos.length > 0 && <span>Previdência <strong className="text-fg">{formatarMoeda(totalPrevidencia)}</strong></span>}
          {exterior.length > 0 && <span>Em dólar <strong className="text-fg">{formatarMoeda(totalExterior)}</strong></span>}
          {emObra.length > 0 && <span>Imóveis <strong className="text-fg">{formatarMoeda(totalImoveis)}</strong></span>}
        </p>
      </section>

      <InvestimentosDasEmpresas empresas={dasEmpresas} />

      <h2 className="-mb-3 font-display text-xl font-bold">Bolsa: ações, FII, ETF e BDR</h2>
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Resumo da bolsa">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          Valor na bolsa
          <Ajuda titulo="Valor na bolsa">
            A quantidade de cada ativo vezes o último preço que você informou (ou o preço da última compra ou venda). O
            app não busca cotações sozinho: atualize o preço de vez em quando, olhando o app da sua corretora. Esse valor
            entra no seu patrimônio.
          </Ajuda>
        </p>
        <p className="font-display text-3xl font-bold tabular-nums">{formatarMoeda(t.valorAtual)}</p>
        <dl className="grid grid-cols-1 gap-1 border-t border-line pt-3 text-sm tabular-nums sm:grid-cols-4 sm:gap-2">
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Custo (preço médio)</dt>
            <dd className="font-semibold">{formatarMoeda(t.custo)}</dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Resultado em aberto</dt>
            <dd className="font-semibold"><Resultado valor={t.resultadoAberto} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Ganho nas vendas</dt>
            <dd className="font-semibold"><Resultado valor={t.ganhoRealizado} /></dd>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <dt className="text-xs text-muted">Proventos recebidos</dt>
            <dd className="font-semibold">{formatarMoeda(t.proventos)}</dd>
          </div>
        </dl>
        {t.semPreco > 0 && <p className="text-sm text-muted">{t.semPreco} ativo(s) sem preço não entram no valor.</p>}
        {antigos.length > 0 && antigos[0].posicao.ultimoPreco!.data < somarMeses(hoje, -1) && (
          <p className="text-sm text-muted">
            O preço de {antigos[0].codigo} é de {formatarData(antigos[0].posicao.ultimoPreco!.data)}. Atualize para o valor ficar mais perto do real.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Ativos">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="font-display text-lg font-bold">Ativos na bolsa</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/patrimonio/investimentos/importar-proventos" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              Importar proventos da B3
            </Link>
            <Link href="/patrimonio/investimentos/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
              + Novo ativo
            </Link>
          </div>
        </div>
        {emCarteira.length === 0 ? (
          <p className="text-sm text-muted">
            {itens.length === 0
              ? "Nenhum ativo cadastrado ainda. Cadastre o código e depois registre as compras."
              : "Nenhum ativo com quantidade em carteira."}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {emCarteira.map((i) => (
              <CartaoAtivo key={i.id} item={i} />
            ))}
          </ul>
        )}
        {zerados.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Sem quantidade (vendidos ou ainda sem compra) ({zerados.length})</summary>
            <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
              {zerados.map((i) => (
                <CartaoAtivo key={i.id} item={i} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Criptomoedas">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            Criptomoedas
            <Ajuda titulo="Criptomoedas">
              A quantidade de cada moeda, com até 8 casas decimais, vezes o último preço em reais que você informou. O app não
              busca cotações sozinho, e o preço muda o dia todo: atualize de vez em quando. Esse valor entra no seu patrimônio.
            </Ajuda>
          </h2>
          <Link href="/patrimonio/investimentos/novo?tipo=cripto" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            + Criptomoeda
          </Link>
        </div>
        {criptos.length > 0 && (
          <p className="flex flex-wrap gap-x-4 text-sm tabular-nums text-muted">
            <span>Valor <strong className="text-fg">{formatarMoeda(tc.valorAtual)}</strong></span>
            <span>Custo <strong className="text-fg">{formatarMoeda(tc.custo)}</strong></span>
            <span>Resultado em aberto <strong><Resultado valor={tc.resultadoAberto} /></strong></span>
            {tc.ganhoRealizado !== 0 && <span>Ganho nas vendas <strong><Resultado valor={tc.ganhoRealizado} /></strong></span>}
            {tc.proventos > 0 && <span>Rendimentos <strong className="text-fg">{formatarMoeda(tc.proventos)}</strong></span>}
          </p>
        )}
        {criptosEmCarteira.length === 0 ? (
          <p className="text-sm text-muted">
            {criptos.length === 0 ? "Nenhuma criptomoeda cadastrada ainda." : "Nenhuma criptomoeda com quantidade em carteira."}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {criptosEmCarteira.map((i) => (
              <CartaoAtivo key={i.id} item={i} />
            ))}
          </ul>
        )}
        {criptosZeradas.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Sem quantidade (vendidas ou ainda sem compra) ({criptosZeradas.length})</summary>
            <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
              {criptosZeradas.map((i) => (
                <CartaoAtivo key={i.id} item={i} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Renda fixa e fundos">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            Renda fixa e fundos
            <Ajuda titulo="Renda fixa e fundos">
              CDB, LCI, LCA, Tesouro Direto, fundos de investimento e outros títulos. O app calcula o valor de cada um pelo rendimento contratado
              (CDI, Selic, IPCA ou taxa prefixada), com os índices publicados pelo Banco Central. É uma estimativa bruta,
              antes do imposto de renda; para acertar, registre de vez em quando o valor do extrato.
              Nos fundos, e quando você não souber como a aplicação rende, vale o último valor do extrato informado.
            </Ajuda>
          </h2>
          <Link href="/patrimonio/investimentos/renda-fixa/nova" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            + Renda fixa ou fundo
          </Link>
        </div>
        {rendaFixa.erro && (
          <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">Não foi possível carregar a renda fixa agora.</p>
        )}
        {rendaFixa.semIndice && (
          <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">
            Não foi possível buscar os índices no Banco Central agora: alguns valores estão sem o rendimento recente. Atualize a página mais tarde.
          </p>
        )}
        {titulosAtivos.length > 0 && (
          <p className="flex flex-wrap gap-x-4 text-sm tabular-nums text-muted">
            <span>Valor estimado <strong className="text-fg">{formatarMoeda(totalRendaFixa)}</strong></span>
            <span>Rendimento bruto <strong><Resultado valor={rendimentoRendaFixa} /></strong></span>
          </p>
        )}
        {titulosAtivos.length === 0 ? (
          <p className="text-sm text-muted">
            {titulos.length === 0 ? "Nenhuma renda fixa ou fundo cadastrado ainda." : "Nenhum título com saldo."}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {titulosAtivos.map((x) => (
              <CartaoTitulo key={x.id} titulo={x} hoje={hoje} />
            ))}
          </ul>
        )}
        {titulosEncerrados.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Resgatados ({titulosEncerrados.length})</summary>
            <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
              {titulosEncerrados.map((x) => (
                <CartaoTitulo key={x.id} titulo={x} hoje={hoje} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Investimentos em dólar">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            Investimentos em dólar
            <Ajuda titulo="Investimentos em dólar">
              O que você tem no exterior ou em dólar: ações, ETF, REIT, fundos, Tesouro americano, bonds, CD, money market e
              dólar em conta. Você informa o saldo em dólar e o app converte para reais pelo dólar do Banco Central (PTAX,
              venda). BDR e ETF comprados na B3 são em reais: cadastre em &quot;+ Novo ativo&quot;. Criptomoeda tem bloco próprio.
            </Ajuda>
          </h2>
          <Link href="/patrimonio/investimentos/exterior/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            + Investimento em dólar
          </Link>
        </div>
        {exteriorAtivos.some((x) => x.situacao.get(hoje)?.semIndice) && (
          <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">
            Não foi possível buscar o dólar no Banco Central agora: usamos o último dólar que você informou. Atualize a página mais tarde.
          </p>
        )}
        {exteriorAtivos.length > 0 && (
          <p className="flex flex-wrap gap-x-4 text-sm tabular-nums text-muted">
            <span>Em dólar <strong className="text-fg">{formatarDolar(totalEmDolar)}</strong></span>
            <span>Em reais <strong className="text-fg">{formatarMoeda(totalExterior)}</strong></span>
            <span>Resultado em reais <strong><Resultado valor={rendimentoExterior} /></strong></span>
          </p>
        )}
        {exteriorAtivos.length === 0 ? (
          <p className="text-sm text-muted">{exterior.length === 0 ? "Nenhum investimento em dólar cadastrado ainda." : "Nenhum investimento em dólar com saldo."}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {exteriorAtivos.map((x) => (
              <CartaoTitulo key={x.id} titulo={x} hoje={hoje} />
            ))}
          </ul>
        )}
        {exteriorEncerrados.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Resgatados ({exteriorEncerrados.length})</summary>
            <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
              {exteriorEncerrados.map((x) => (
                <CartaoTitulo key={x.id} titulo={x} hoje={hoje} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Investimento em imóveis">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            Investimento em imóveis
            <Ajuda titulo="Investimento em imóveis">
              Terreno que está pagando, casa ou prédio em construção, para vender ou para ficar. Informe quanto já investiu e registre cada pagamento novo (material, mão de obra,
              regularização): tudo vira o valor investido. Pagar não é despesa: o dinheiro sai da conta e vira valor do imóvel. Na venda, o app mostra o resultado; se ficar com ele,
              passa para Bens materiais. Se ele
              também estiver em Bens materiais, contaria duas vezes: escolha um dos dois lugares.
            </Ajuda>
          </h2>
          <Link href="/patrimonio/investimentos/imoveis/novo" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            + Investimento em imóvel
          </Link>
        </div>
        {emObra.length === 0 ? (
          <p className="text-sm text-muted">
            {todosImoveis.length === 0
              ? "Nenhum investimento em imóvel cadastrado ainda."
              : todosImoveis.some((i) => i.empresa_id)
                ? "Nenhum imóvel seu em andamento. Os da empresa estão no quadro dela, acima."
                : "Nenhum imóvel em andamento."}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {emObra.map((i) => (
              <CartaoImovel key={i.id} imovel={i} />
            ))}
          </ul>
        )}
        {imoveisVendidos.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Vendidos ou que ficaram com você ({imoveisVendidos.length})</summary>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {imoveisVendidos.map((i) => (
                <CartaoImovel key={i.id} imovel={i} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Previdência">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            Previdência
            <Ajuda titulo="Previdência">
              Planos de previdência privada (PGBL e VGBL). O saldo é o do último extrato que você registrar, mais as
              contribuições depois dele; se quiser, o app estima o rendimento entre um extrato e outro. Cada contribuição pode
              virar também uma despesa paga em Lançamentos.
            </Ajuda>
          </h2>
          <Link href="/patrimonio/investimentos/previdencia/nova" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-muted">
            + Nova previdência
          </Link>
        </div>
        {planosAtivos.length === 0 ? (
          <p className="text-sm text-muted">{planos.length === 0 ? "Nenhum plano de previdência cadastrado ainda." : "Nenhum plano com saldo."}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {planosAtivos.map((x) => (
              <CartaoTitulo key={x.id} titulo={x} hoje={hoje} />
            ))}
          </ul>
        )}
        {planosEncerrados.length > 0 && (
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer font-semibold text-muted">Resgatados ({planosEncerrados.length})</summary>
            <ul className="mt-3 grid gap-3 opacity-70 sm:grid-cols-2">
              {planosEncerrados.map((x) => (
                <CartaoTitulo key={x.id} titulo={x} hoje={hoje} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <p className="rounded-lg bg-bg px-4 py-3 text-sm text-muted">
        Compras, vendas, aplicações e resgates registrados aqui não mexem no saldo das contas (só o que você marcar no próprio registro). Se você já acompanha o valor dos investimentos
        pelo saldo de uma conta da corretora, ele contaria duas vezes no patrimônio: escolha um dos dois jeitos. O Sobra
        Vida só organiza o que você informa; não recomenda nem avalia investimentos.
      </p>
    </div>
  );
}

type Busca = Promise<{ excluido?: string }>;

async function Aviso({ searchParams }: { searchParams: Busca }) {
  const { excluido } = await searchParams;
  if (!excluido) return null;
  return (
    <p className="rounded-lg bg-pos/10 px-4 py-3 font-semibold text-pos" role="status">
      {excluido === "renda-fixa" ? "Título de renda fixa excluído." : excluido === "previdencia" ? "Plano de previdência excluído." : excluido === "imovel" ? "Imóvel excluído." : excluido === "dolar" ? "Investimento em dólar excluído." : "Ativo excluído."}
    </p>
  );
}

export default function PaginaInvestimentos({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={null}>
        <Aviso searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-col gap-1">
        <Link href="/patrimonio" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Patrimônio
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Investimentos</h1>
      </div>
      <Suspense fallback={<p className="text-muted">Carregando investimentos…</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}
