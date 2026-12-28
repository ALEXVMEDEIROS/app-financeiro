"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { CampoDeQuem, useDeQuem, type EmpresaDona } from "@/components/de-quem";
import { AvisoErro, Campo } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { Caixa } from "@/components/ui/caixa";
import { CampoData, CampoValor, SelecaoAgrupada } from "@/components/ui/campos";
import { Radio } from "@/components/ui/radio";
import { formatarData } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import {
  formatarCotacao,
  formatarDolar,
  GRUPOS_EXTERIOR,
  lerCotacao,
  lerDolar,
  TIPOS_COM_TAXA,
  TIPOS_COM_VENCIMENTO,
  type Dolar,
} from "@/lib/dolar";
import type { TipoMovimento } from "@/lib/renda-fixa";
import { dolarDoDia, excluirExterior, salvarExterior, salvarMovimentoExterior, type EstadoExterior } from "./acoes";

const opcao = (marcada: boolean) =>
  `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 font-semibold ${marcada ? "border-accent bg-accent/5" : "border-line"}`;

function CampoCotacao({ id, rotulo, texto, aoMudar, erro, dica }: { id: string; rotulo: string; texto: string; aoMudar: (t: string) => void; erro?: string; dica?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{rotulo}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">R$</span>
        <input
          id={id}
          name={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,0000"
          value={texto}
          onChange={(x) => aoMudar(x.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
          className={`min-h-11 w-full rounded-lg border bg-surface px-3 pl-10 text-right font-display text-lg font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-accent ${erro ? "border-neg" : "border-line"}`}
        />
      </div>
      {(erro || dica) && <p id={`${id}-ajuda`} className={`text-sm ${erro ? "text-neg" : "text-muted"}`}>{erro ?? dica}</p>}
    </div>
  );
}

/**
 * Data, quantidade de dólares e dólar do dia, com a conta em reais embaixo. O dólar vem do
 * Banco Central e acompanha a data, até a pessoa digitar outro.
 */
function SaldoEmDolar({
  rotuloValor,
  rotuloData,
  rotuloCotacao,
  dicaCotacao,
  valores: v,
  erros: e,
  hoje,
  dolar,
}: {
  rotuloValor: string;
  rotuloData: string;
  rotuloCotacao: string;
  dicaCotacao?: string;
  valores?: Record<string, string>;
  erros?: EstadoExterior["erros"];
  hoje: string;
  dolar: Dolar | null;
}) {
  const [valor, setValor] = useState<number | null>(lerDolar(v?.valor ?? ""));
  const [oficial, setOficial] = useState(dolar);
  const [cotacao, setCotacao] = useState(v?.cotacao ?? (dolar ? formatarCotacao(dolar.cotacao) : ""));
  const digitada = useRef(Boolean(v?.cotacao) && v?.cotacao !== (dolar ? formatarCotacao(dolar.cotacao) : ""));
  const pedido = useRef(0);
  async function mudarData(data: string) {
    const n = ++pedido.current;
    const novo = await dolarDoDia(data).catch(() => null);
    // Só a última data escolhida vale (respostas podem chegar fora de ordem).
    if (n !== pedido.current) return;
    setOficial(novo);
    if (novo && !digitada.current) setCotacao(formatarCotacao(novo.cotacao));
  }
  const lida = lerCotacao(cotacao);
  const fonte = oficial
    ? `Banco Central em ${formatarData(oficial.data)}: R$ ${formatarCotacao(oficial.cotacao)}.`
    : "Não achamos o dólar desta data no Banco Central: digite o valor.";
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor id="valor" rotulo={rotuloValor} prefixo="US$" ler={lerDolar} valorInicial={lerDolar(v?.valor ?? "") ?? undefined} erro={e?.valor} aoMudar={setValor} />
        <CampoData key={`data-${v?.data ?? ""}`} id="data" rotulo={rotuloData} valorInicial={v?.data || hoje} erro={e?.data} aoMudar={mudarData} />
      </div>
      <CampoCotacao
        id="cotacao"
        rotulo={rotuloCotacao}
        texto={cotacao}
        aoMudar={(t) => {
          digitada.current = t.trim() !== "";
          setCotacao(t);
        }}
        erro={e?.cotacao}
        dica={`${fonte}${dicaCotacao ? ` ${dicaCotacao}` : ""}`}
      />
      {valor !== null && valor > 0 && lida !== null && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm tabular-nums" aria-live="polite">
          {formatarDolar(valor)} × R$ {formatarCotacao(lida)} = <strong>{formatarMoeda(Math.round(valor * lida * 100) / 100)}</strong>
        </p>
      )}
    </>
  );
}

/** Quanto investiu no começo e o dólar médio pago (só no saldo inicial). */
function InvestidoNoComeco({ valores: v, erros: e }: { valores?: Record<string, string>; erros?: EstadoExterior["erros"] }) {
  const [compra, setCompra] = useState(v?.cotacao_compra ?? "");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CampoValor
        id="investido"
        rotulo="Quanto investiu (opcional)"
        prefixo="US$"
        ler={lerDolar}
        valorInicial={lerDolar(v?.investido ?? "") ?? undefined}
        erro={e?.investido}
        dica="Sem esse valor, o rendimento é contado a partir de hoje."
      />
      <CampoCotacao
        id="cotacao_compra"
        rotulo="Dólar médio que pagou (opcional)"
        texto={compra}
        aoMudar={setCompra}
        erro={e?.cotacao_compra}
        dica="Para ver também o ganho ou a perda com o dólar."
      />
    </div>
  );
}

function Observacao({ inicial, erro, id = "observacao" }: { inicial?: string | null; erro?: string; id?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        Observação <span className="font-normal text-muted">(opcional)</span>
      </label>
      <textarea
        id={id}
        name="observacao"
        rows={2}
        maxLength={500}
        defaultValue={inicial ?? ""}
        aria-invalid={Boolean(erro)}
        className="rounded-lg border border-line bg-surface px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      {erro && <p className="text-sm text-neg">{erro}</p>}
    </div>
  );
}

export type DadosExterior = {
  id: string;
  tipo: string;
  nome: string;
  instituicao: string | null;
  indexador: string;
  taxa: string;
  vencimento: string | null;
  observacao: string | null;
  empresa_id: string | null;
};

/** Cadastro (com o saldo de hoje) e edição do investimento em dólar. */
export function FormExterior({ inicial, hoje, dolar, empresas, empresaId }: { inicial?: DadosExterior; hoje: string; dolar: Dolar | null; empresas: EmpresaDona[]; empresaId?: string }) {
  const [estado, acao, salvando] = useActionState(salvarExterior, {} as EstadoExterior);
  const v = estado.valores;
  const e = estado.erros;
  const deQuem = useDeQuem(inicial?.empresa_id ?? empresaId, empresas);
  const [tipo, setTipo] = useState(v?.tipo || inicial?.tipo || "");
  const [indexador, setIndexador] = useState(v?.indexador || inicial?.indexador || "informado");
  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      {inicial && <input type="hidden" name="id" value={inicial.id} />}
      <SelecaoAgrupada
        key={`tipo-${v?.tipo ?? ""}`}
        id="tipo"
        rotulo="Tipo"
        grupos={GRUPOS_EXTERIOR}
        valorInicial={v?.tipo ?? inicial?.tipo}
        erro={e?.tipo}
        aoMudar={setTipo}
        ajuda={
          <Ajuda titulo="Tipos de investimento em dólar">
            Ações e ETF são negociados em bolsa. REIT é parecido com o nosso fundo imobiliário. Treasuries são os títulos do Tesouro
            americano; bonds, de empresas ou de outros governos. O CD lembra o CDB. Money market é um fundo de liquidez, usado
            para o dinheiro parado na corretora. O que não estiver na lista: &quot;Outro&quot;. Criptomoeda tem cadastro próprio, em reais, em &quot;+ Criptomoeda&quot;.
          </Ajuda>
        }
      />
      <Campo
        key={`nome-${v?.nome ?? ""}`}
        id="nome"
        rotulo="Nome"
        autoComplete="off"
        valorInicial={v?.nome ?? inicial?.nome}
        erro={e?.nome}
        dica='Do jeito que você reconhece, como "ETF S&P 500" ou "Treasury 2030".'
      />
      <Campo
        key={`inst-${v?.instituicao ?? ""}`}
        id="instituicao"
        rotulo="Corretora ou banco (opcional)"
        autoComplete="off"
        valorInicial={v?.instituicao ?? inicial?.instituicao ?? ""}
        erro={e?.instituicao}
      />
      <CampoDeQuem dono={deQuem.dono} aoMudar={deQuem.escolher} empresas={empresas} />
      {TIPOS_COM_TAXA.has(tipo) && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            Como acompanhar o saldo
            <Ajuda titulo="Como acompanhar o saldo">
              &quot;Só pelo saldo que eu informar&quot; não estima rendimento. Se houver uma taxa ao ano combinada, o app estima quantos
              dólares você tem entre uma atualização e outra. O valor que vale é o do extrato.
            </Ajuda>
          </legend>
          <div className="flex flex-wrap gap-2">
            {([["informado", "Só pelo saldo que eu informar"], ["prefixado", "Estimar por uma taxa ao ano"]] as const).map(([valor, rotulo]) => (
              <label key={valor} className={opcao(indexador === valor)}>
                <Radio name="indexador" value={valor} checked={indexador === valor} onChange={() => setIndexador(valor)} />
                {rotulo}
              </label>
            ))}
          </div>
          {indexador === "prefixado" && (
            <Campo
              key={`taxa-${v?.taxa ?? ""}`}
              id="taxa"
              rotulo="Taxa em dólar (% ao ano)"
              autoComplete="off"
              valorInicial={v?.taxa ?? inicial?.taxa}
              erro={e?.taxa}
              dica="Ex.: 4,5 para 4,5% ao ano."
            />
          )}
        </fieldset>
      )}
      {TIPOS_COM_VENCIMENTO.has(tipo) && (
        <CampoData
          key={`venc-${v?.vencimento ?? ""}`}
          id="vencimento"
          rotulo="Vencimento (opcional)"
          valorInicial={v?.vencimento ?? inicial?.vencimento ?? ""}
          erro={e?.vencimento}
        />
      )}
      {!inicial && (
        <fieldset className="flex flex-col gap-4 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Quanto você tem (opcional)</legend>
          <p className="text-sm text-muted">
            O saldo em dólar que aparece no extrato ou no app da corretora. Se ainda vai investir, deixe a quantidade em branco e registre
            a aplicação depois.
          </p>
          <SaldoEmDolar
            rotuloValor="Quantidade de dólares"
            rotuloData="Data desse saldo"
            rotuloCotacao="Dólar do dia"
            valores={v}
            erros={e}
            hoje={hoje}
            dolar={dolar}
          />
          <InvestidoNoComeco valores={v} erros={e} />
        </fieldset>
      )}
      <Observacao id="titulo_observacao" inicial={v?.observacao ?? inicial?.observacao} erro={e?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : inicial ? "Salvar alterações" : "Cadastrar investimento"}</Botao>
        <Link
          href={inicial ? `/patrimonio/investimentos/exterior/${inicial.id}` : "/patrimonio/investimentos"}
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}

const ROTULOS: Record<TipoMovimento, { opcao: string; botao: string; valor: string; data: string; cotacao: string; dica?: string; texto?: string }> = {
  valor_informado: {
    opcao: "Atualizar saldo",
    botao: "Atualizar saldo",
    valor: "Saldo em dólares",
    data: "Data do saldo",
    cotacao: "Dólar do dia",
    texto: "Digite quantos dólares você tem agora, somando rendimentos, dividendos e juros que ficaram na corretora. O novo saldo vale a partir dessa data.",
  },
  aplicacao: {
    opcao: "Aplicação",
    botao: "Registrar aplicação",
    valor: "Dólares aplicados",
    data: "Data da aplicação",
    cotacao: "Dólar que você pagou",
    dica: "Se souber quanto pagou com taxas e IOF, troque pelo valor certo.",
  },
  resgate: {
    opcao: "Resgate",
    botao: "Registrar resgate",
    valor: "Dólares resgatados",
    data: "Data do resgate",
    cotacao: "Dólar do resgate",
  },
  saldo_inicial: {
    opcao: "Saldo inicial",
    botao: "Registrar saldo inicial",
    valor: "Saldo em dólares",
    data: "Data do saldo",
    cotacao: "Dólar do dia",
  },
};

export function FormMovimentoExterior({
  tituloId,
  hoje,
  dolar,
  temSaldoInicial,
  semMovimentos,
}: {
  tituloId: string;
  hoje: string;
  dolar: Dolar | null;
  temSaldoInicial: boolean;
  semMovimentos: boolean;
}) {
  const [estado, acao, salvando] = useActionState(salvarMovimentoExterior, {} as EstadoExterior);
  const v = estado.valores;
  const e = estado.erros;
  const [tipo, setTipo] = useState<TipoMovimento>((v?.tipo as TipoMovimento) || (semMovimentos ? "aplicacao" : "valor_informado"));
  const [total, setTotal] = useState(v?.resgate_total === "sim");
  const r = ROTULOS[tipo];
  const opcoes = (["valor_informado", "aplicacao", "resgate", "saldo_inicial"] as TipoMovimento[]).filter((t) => t !== "saldo_inicial" || !temSaldoInicial);
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="titulo_id" value={tituloId} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-sm font-semibold">O que aconteceu</legend>
        {opcoes.map((t) => (
          <label key={t} className={opcao(tipo === t)}>
            <Radio name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
            {ROTULOS[t].opcao}
          </label>
        ))}
      </fieldset>
      {e?.tipo && <p className="text-sm text-neg">{e.tipo}</p>}
      {r.texto && <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">{r.texto}</p>}
      <SaldoEmDolar rotuloValor={r.valor} rotuloData={r.data} rotuloCotacao={r.cotacao} dicaCotacao={r.dica} valores={v} erros={e} hoje={hoje} dolar={dolar} />
      {tipo === "saldo_inicial" && <InvestidoNoComeco valores={v} erros={e} />}
      {tipo === "resgate" && (
        <label className="flex cursor-pointer gap-3">
          <Caixa name="resgate_total" value="sim" checked={total} onChange={(x) => setTotal(x.target.checked)} className="mt-1" />
          <span>
            <span className="font-semibold">Resgatei tudo</span>
            <span className="block text-sm text-muted">O investimento fica zerado e vai para a lista dos resgatados.</span>
          </span>
        </label>
      )}
      <Observacao inicial={v?.observacao} erro={e?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : r.botao}</Botao>
      </div>
    </form>
  );
}

/** Exclusão em dois passos. */
export function ExcluirExterior({ id, nome }: { id: string; nome: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, acao, excluindo] = useActionState(excluirExterior, {} as EstadoExterior);
  if (!confirmando) return <Botao variante="secundario" onClick={() => setConfirmando(true)}>Excluir investimento</Botao>;
  return (
    <form action={acao} className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-neg/5 p-4">
      <input type="hidden" name="id" value={id} />
      <p className="font-semibold">Excluir {nome} de vez?</p>
      <p className="text-sm text-muted">
        Todos os saldos, aplicações e resgates deste investimento somem, inclusive dos meses passados do gráfico do patrimônio. Se você
        resgatou tudo, prefira registrar o resgate: o histórico fica.
      </p>
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3">
        <Botao type="submit" variante="perigo" disabled={excluindo}>{excluindo ? "Excluindo…" : "Sim, excluir"}</Botao>
        <Botao variante="secundario" onClick={() => setConfirmando(false)}>Não excluir</Botao>
      </div>
    </form>
  );
}
