"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AvisoErro, Campo } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { CampoData, CampoValor, SelecaoAgrupada } from "@/components/ui/campos";
import { TIPOS_CREDITO } from "@/lib/credito";
import { formatarData } from "@/lib/datas";
import { formatarMoeda, lerValor } from "@/lib/dinheiro";
import { resumoDasPrestacoes, TIPOS_BEM, TIPOS_DIVIDA, validarPrestacoes, type Especie } from "@/lib/patrimonio";
import { excluirItem, registrarValor, salvarItem, type EstadoItem } from "./acoes";
import type { OpcoesPrestacoes } from "./opcoes-prestacoes";
import { Radio } from "@/components/ui/radio";

export type DadosItem = {
  id?: string;
  nome?: string;
  tipo?: string;
  observacao?: string | null;
  dataFim?: string | null;
  bemId?: string | null;
  /** Dívida em prestações (R22). */
  prestacoes?: {
    valorDivida: number | null;
    total: number;
    inicial: number;
    valor: number;
    vencimento: string;
    contaId: string;
    categoriaId: string;
    /** Para comparar os juros com a média do Banco Central (R23). */
    tipoCredito?: string | null;
    dataContrato?: string | null;
    taxaContrato?: number | null;
    taxaContratoPeriodo?: string | null;
  } | null;
};

/** Prévia do que será criado: quantas despesas, de quando a quando, e o saldo inicial. */
const paraTexto = (v: number | null) => (v != null ? String(v).replace(".", ",") : "");

/** Prévia: soma do contrato, juros (custo da dívida), o que será criado e o saldo inicial. */
function PreviaPrestacoes({ valorDivida, total, proxima, valor, vencimento }: { valorDivida: number | null; total: string; proxima: string; valor: number | null; vencimento: string }) {
  const r = validarPrestacoes({ valorDivida: paraTexto(valorDivida), total, proxima, valor: paraTexto(valor), vencimento, contaId: "x", categoriaId: "x" });
  if (!r.prestacoes) {
    const maior = r.erros.valor_divida?.includes("soma");
    return (
      <p className={`rounded-lg px-3 py-2 text-sm ${maior ? "bg-neg/10 text-neg" : "bg-bg text-muted"}`}>
        {maior ? r.erros.valor_divida : "Preencha o valor da dívida, o total, o valor das prestações e o vencimento para ver os juros e o que será criado."}
      </p>
    );
  }
  const x = resumoDasPrestacoes(r.prestacoes);
  const { inicial, total: n } = r.prestacoes;
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-accent/10 px-3 py-3 text-sm" role="status">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        <dt>Soma das {n} prestações ({n} × {formatarMoeda(r.prestacoes.valor)})</dt>
        <dd className="text-right tabular-nums">{formatarMoeda(x.somaContrato)}</dd>
        <dt>Valor da dívida</dt>
        <dd className="text-right tabular-nums">− {formatarMoeda(r.prestacoes.valorDivida)}</dd>
        <dt className="font-semibold">Juros (custo da dívida)</dt>
        <dd className="text-right font-semibold tabular-nums text-neg">{formatarMoeda(x.juros)}</dd>
        <dt className="text-muted">Juros em cada prestação</dt>
        <dd className="text-right tabular-nums text-muted">{formatarMoeda(x.jurosPorPrestacao)}</dd>
      </dl>
      <p>
        Serão criadas <strong>{x.quantidade} despesas em aberto</strong> em Lançamentos ({inicial}/{n} a {n}/{n}), de{" "}
        {formatarData(r.prestacoes.vencimento)} a {formatarData(x.ultimoVencimento)}. Saldo devedor inicial (sem os juros):{" "}
        <strong>{formatarMoeda(x.saldo)}</strong>, que cai a cada prestação paga.
      </p>
    </div>
  );
}

/** Campos opcionais para "Meus juros estão justos?" (R23): tipo de crédito, data e taxa do contrato. */
function CamposJurosContrato({
  inicial,
  erros,
  valores,
}: {
  inicial?: DadosItem["prestacoes"];
  erros?: EstadoItem["erros"];
  valores?: Record<string, string>;
}) {
  const taxaInicial = valores?.taxa_contrato ?? (inicial?.taxaContrato != null ? String(inicial.taxaContrato).replace(".", ",") : "");
  const periodoInicial = valores?.taxa_contrato_periodo || inicial?.taxaContratoPeriodo || "mes";
  return (
    <fieldset className="flex flex-col gap-4 border-t border-line pt-4">
      <legend className="sr-only">Comparar os juros com o mercado</legend>
      <div>
        <p className="font-semibold">Comparar os juros com o mercado <span className="font-normal text-muted">(opcional)</span></p>
        <p className="text-sm text-muted">
          Com o tipo de crédito, o app compara a taxa de juros desta dívida com a taxa média cobrada pelos bancos, publicada
          pelo Banco Central, no mês do contrato.
        </p>
      </div>
      <SelecaoAgrupada
        id="tipo_credito"
        rotulo="Tipo de crédito"
        grupos={[{ grupo: "", opcoes: TIPOS_CREDITO.map((c) => ({ valor: c.valor, rotulo: c.rotulo })) }]}
        valorInicial={valores?.tipo_credito ?? inicial?.tipoCredito ?? ""}
        vazio="Não informar"
        opcional
        erro={erros?.tipo_credito}
      />
      <CampoData
        id="data_contrato"
        rotulo="Data do contrato (opcional)"
        valorInicial={valores?.data_contrato ?? inicial?.dataContrato ?? ""}
        erro={erros?.data_contrato}
        dica="Em branco, o app estima pela data das prestações."
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="taxa_contrato" className="text-sm font-semibold">
          Taxa de juros do contrato <span className="font-normal text-muted">(opcional)</span>
        </label>
        <div className="flex gap-2">
          <input
            id="taxa_contrato"
            name="taxa_contrato"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ex.: 1,99"
            defaultValue={taxaInicial}
            aria-invalid={Boolean(erros?.taxa_contrato)}
            aria-describedby="taxa_contrato-ajuda"
            className={`min-h-11 w-32 rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${erros?.taxa_contrato ? "border-neg" : "border-line"}`}
          />
          <select
            name="taxa_contrato_periodo"
            aria-label="Período da taxa"
            defaultValue={periodoInicial}
            className="min-h-11 rounded-lg border border-line bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="mes">% ao mês</option>
            <option value="ano">% ao ano</option>
          </select>
        </div>
        <p id="taxa_contrato-ajuda" className={`text-sm ${erros?.taxa_contrato ? "text-neg" : "text-muted"}`}>
          {erros?.taxa_contrato ?? "Está no contrato ou no app do banco. Em branco, o app usa a taxa calculada pelas prestações."}
        </p>
      </div>
    </fieldset>
  );
}

/** Campos das prestações: no cadastro (todos) ou na edição (valor, conta e categoria). */
function CamposPrestacoes({
  editando,
  inicial,
  opcoes,
  erros,
  valores,
  hoje,
}: {
  editando: boolean;
  inicial?: DadosItem["prestacoes"];
  opcoes: OpcoesPrestacoes;
  erros?: EstadoItem["erros"];
  valores?: Record<string, string>;
  hoje: string;
}) {
  const [total, setTotal] = useState(valores?.prestacoes_total ?? "");
  const [proxima, setProxima] = useState(valores?.prestacao_inicial ?? "");
  const [valor, setValor] = useState<number | null>(valores?.valor_prestacao ? lerValor(valores.valor_prestacao) : null);
  const [valorDivida, setValorDivida] = useState<number | null>(valores?.valor_divida ? lerValor(valores.valor_divida) : null);
  const [vencimento, setVencimento] = useState(valores?.primeiro_vencimento ?? "");
  const semContas = opcoes.contas[0]?.opcoes.length === 0;
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line p-4">
      {!editando && (
        <>
          <CampoValor
            id="valor_divida"
            rotulo="Valor da dívida"
            valorInicial={valorDivida ?? undefined}
            erro={erros?.valor_divida}
            aoMudar={setValorDivida}
            dica="Quanto você pegou emprestado ou financiou no contrato (sem os juros)."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prestacoes_total" className="text-sm font-semibold">Total de prestações do contrato</label>
              <input
                id="prestacoes_total"
                name="prestacoes_total"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Ex.: 60"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                aria-invalid={Boolean(erros?.prestacoes_total)}
                className={`min-h-11 rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${erros?.prestacoes_total ? "border-neg" : "border-line"}`}
              />
              {erros?.prestacoes_total && <p className="text-sm text-neg">{erros.prestacoes_total}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prestacao_inicial" className="text-sm font-semibold">Próxima a pagar (nº)</label>
              <input
                id="prestacao_inicial"
                name="prestacao_inicial"
                inputMode="numeric"
                autoComplete="off"
                placeholder="1"
                value={proxima}
                onChange={(e) => setProxima(e.target.value)}
                aria-invalid={Boolean(erros?.prestacao_inicial)}
                aria-describedby="prestacao_inicial-ajuda"
                className={`min-h-11 rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${erros?.prestacao_inicial ? "border-neg" : "border-line"}`}
              />
              <p id="prestacao_inicial-ajuda" className={`text-sm ${erros?.prestacao_inicial ? "text-neg" : "text-muted"}`}>
                {erros?.prestacao_inicial ?? "Dívida nova: deixe em branco. Já pagou algumas? Ex.: faltam 30 de 60, a próxima é a 31."}
              </p>
            </div>
          </div>
          <CampoValor id="valor_prestacao" rotulo="Valor de cada prestação" valorInicial={valor ?? undefined} erro={erros?.valor_prestacao} aoMudar={setValor} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="primeiro_vencimento" className="text-sm font-semibold">Vencimento da próxima prestação</label>
            <input
              id="primeiro_vencimento"
              name="primeiro_vencimento"
              type="date"
              value={vencimento}
              min="2000-01-01"
              max="2100-12-31"
              onChange={(e) => setVencimento(e.target.value)}
              aria-invalid={Boolean(erros?.primeiro_vencimento)}
              className={`min-h-11 rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${erros?.primeiro_vencimento ? "border-neg" : "border-line"}`}
            />
            <p className={`text-sm ${erros?.primeiro_vencimento ? "text-neg" : "text-muted"}`}>
              {erros?.primeiro_vencimento ?? `As seguintes vencem todo mês no mesmo dia (hoje é ${formatarData(hoje)}).`}
            </p>
          </div>
        </>
      )}
      {editando && inicial && (
        <>
          <p className="text-sm text-muted">
            Prestações {inicial.inicial}/{inicial.total} a {inicial.total}/{inicial.total}, a partir de {formatarData(inicial.vencimento)}.
            Mudar os valores, a conta ou a categoria muda só as prestações <strong>em aberto deste mês em diante</strong>; as pagas não mudam.
          </p>
          <CampoValor
            id="valor_divida"
            rotulo="Valor da dívida"
            valorInicial={inicial.valorDivida ?? undefined}
            erro={erros?.valor_divida}
            dica="Quanto pegou ou financiou no contrato. Com ele o app calcula os juros de cada prestação."
          />
          <CampoValor id="valor_prestacao" rotulo="Valor de cada prestação" valorInicial={inicial.valor} erro={erros?.valor_prestacao} />
        </>
      )}
      {semContas ? (
        <p className="text-sm text-neg">
          Cadastre antes uma conta em <Link href="/contas/nova" className="underline">Contas</Link>: as prestações saem dela.
        </p>
      ) : (
        <SelecaoAgrupada
          key={`conta-${valores?.conta_id ?? ""}`}
          id="conta_id"
          rotulo="Sai da conta"
          grupos={opcoes.contas}
          valorInicial={valores?.conta_id || inicial?.contaId}
          erro={erros?.conta_id}
        />
      )}
      <SelecaoAgrupada
        key={`categoria-${valores?.categoria_id ?? ""}`}
        id="categoria_id"
        rotulo="Categoria das prestações"
        grupos={opcoes.categorias}
        valorInicial={valores?.categoria_id || inicial?.categoriaId || opcoes.sugerida}
        erro={erros?.categoria_id}
        dica="Pode criar uma categoria como “Financiamento do carro” em Configurações › Plano de contas."
      />
      {!editando && <PreviaPrestacoes valorDivida={valorDivida} total={total} proxima={proxima} valor={valor} vencimento={vencimento} />}
      {/* A chave recria os campos depois de um erro, para voltarem com o que foi digitado. */}
      <CamposJurosContrato key={valores ? JSON.stringify(valores) : "inicio"} inicial={inicial} erros={erros} valores={valores} />
    </div>
  );
}

const TEXTOS = {
  bem: {
    valor: "Quanto vale hoje",
    dicaValor: "Uma estimativa honesta basta: o preço de venda de um parecido, a tabela FIPE do carro.",
    dataValor: "Data da avaliação",
    fim: "Vendido, doado ou baixado em",
    dicaFim: "Deixe em branco enquanto o bem for seu. Com a data, ele deixa de contar no patrimônio a partir dela.",
    cadastrar: "Cadastrar bem",
    nome: "Ex.: Apartamento, Carro, Sala comercial.",
  },
  divida: {
    valor: "Quanto falta pagar hoje",
    dicaValor: "O saldo devedor: veja no app do banco ou no extrato do financiamento.",
    dataValor: "Data do saldo",
    fim: "Quitada em",
    dicaFim: "Deixe em branco enquanto houver saldo a pagar. Com a data, ela deixa de contar a partir dela.",
    cadastrar: "Cadastrar dívida",
    nome: "Ex.: Financiamento do apartamento, Empréstimo consignado.",
  },
};

/** Cadastro (com o primeiro valor) ou edição (sem valor) de um bem ou dívida. */
export function FormItem({
  especie,
  inicial,
  hoje,
  bens = [],
  opcoes,
  preenchido,
}: {
  especie: Especie;
  inicial: DadosItem;
  hoje: string;
  /** Para ligar a dívida a um bem (opcional). */
  bens?: { id: string; nome: string }[];
  /** Contas e categorias para as prestações (só dívidas). */
  opcoes?: OpcoesPrestacoes;
  /** Campos já preenchidos (ex.: vindos do simulador "Cabe no meu bolso?"). */
  preenchido?: Record<string, string>;
}) {
  const [estado, acao, salvando] = useActionState(salvarItem, (preenchido ? { valores: preenchido } : {}) as EstadoItem);
  const editando = Boolean(inicial.id);
  const [forma, setForma] = useState<"prestacoes" | "fixo">("prestacoes");
  const emPrestacoes = especie === "divida" && (editando ? Boolean(inicial.prestacoes) : forma === "prestacoes");
  const t = TEXTOS[especie];
  const voltar = editando ? `/patrimonio/${especie === "bem" ? "bens" : "dividas"}/${inicial.id}` : "/patrimonio";

  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      <input type="hidden" name="especie" value={especie} />
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Campo id="nome" rotulo="Nome" autoComplete="off" valorInicial={inicial.nome} erro={estado.erros?.nome} dica={t.nome} />
      <SelecaoAgrupada
        id="tipo"
        rotulo="Tipo"
        grupos={[
          {
            grupo: "",
            // Bens materiais: participação em empresa agora fica em Minhas empresas; a opção só
            // aparece para quem já tem um bem desse tipo.
            opcoes: especie === "bem" ? TIPOS_BEM.filter((x) => x.valor !== "participacao" || inicial.tipo === "participacao") : [...TIPOS_DIVIDA],
          },
        ]}
        valorInicial={inicial.tipo}
        erro={estado.erros?.tipo}
      />
      {especie === "divida" && bens.length > 0 && (
        <SelecaoAgrupada
          id="bem_id"
          rotulo="Ligada ao bem (opcional)"
          grupos={[{ grupo: "", opcoes: bens.map((b) => ({ valor: b.id, rotulo: b.nome })) }]}
          valorInicial={inicial.bemId ?? ""}
          vazio="Nenhum"
          opcional
          dica="Só para mostrar juntos, como o apartamento e o financiamento dele. Não muda a conta."
        />
      )}
      {especie === "divida" && !editando && opcoes && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">Como você paga</legend>
          {(
            [
              ["prestacoes", "Em prestações", "O app cria as prestações futuras em Lançamentos; você só marca cada uma como paga."],
              ["fixo", "Valor fixo", "Só o saldo devedor, que você atualiza quando quiser (ex.: dívida sem parcelas definidas)."],
            ] as const
          ).map(([valor, rotulo, dica]) => (
            <label key={valor} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${forma === valor ? "border-accent bg-accent/5" : "border-line"}`}>
              <Radio name="forma" value={valor} checked={forma === valor} onChange={() => setForma(valor)} className="mt-1" />
              <span>
                <span className="font-semibold">{rotulo}</span>
                <span className="block text-sm text-muted">{dica}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {emPrestacoes && opcoes && (
        <CamposPrestacoes
          editando={editando}
          inicial={inicial.prestacoes}
          opcoes={opcoes}
          erros={estado.erros}
          valores={estado.valores}
          hoje={hoje}
        />
      )}
      {!editando && !emPrestacoes && (
        <>
          <CampoValor id="valor" rotulo={t.valor} erro={estado.erros?.valor} dica={t.dicaValor} />
          <CampoData
            id="data"
            rotulo={t.dataValor}
            valorInicial={hoje}
            erro={estado.erros?.data}
            ajuda={
              <Ajuda titulo={t.dataValor}>
                O patrimônio de cada mês usa o valor mais recente até o fim daquele mês. Para ver a
                evolução desde antes, cadastre com uma data passada e depois acrescente os valores
                seguintes.
              </Ajuda>
            }
          />
        </>
      )}
      {editando && <CampoData id="data_fim" rotulo={t.fim} valorInicial={inicial.dataFim ?? ""} erro={estado.erros?.data_fim} dica={emPrestacoes ? `${t.dicaFim} As prestações em aberto que vencem a partir dessa data saem de Lançamentos; as pagas ficam.` : t.dicaFim} />}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="observacao" className="text-sm font-semibold">
          Observação <span className="font-normal text-muted">(opcional)</span>
        </label>
        <textarea
          id="observacao"
          name="observacao"
          rows={2}
          maxLength={500}
          defaultValue={inicial.observacao ?? ""}
          aria-invalid={Boolean(estado.erros?.observacao)}
          className="rounded-lg border border-line bg-surface px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        {estado.erros?.observacao && <p className="text-sm text-neg">{estado.erros.observacao}</p>}
      </div>
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : editando ? "Salvar alterações" : t.cadastrar}
        </Botao>
        <Link href={voltar} className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

/** Novo valor do bem ou novo saldo da dívida. */
export function FormValor({ especie, id, hoje, prestacoes = false }: { especie: Especie; id: string; hoje: string; prestacoes?: boolean }) {
  const [estado, acao, salvando] = useActionState(registrarValor, {} as EstadoItem);
  const t = TEXTOS[especie];
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="especie" value={especie} />
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor id="valor" rotulo={especie === "bem" ? "Novo valor" : "Novo saldo devedor"} erro={estado.erros?.valor} />
        <CampoData id="data" rotulo={t.dataValor} valorInicial={hoje} erro={estado.erros?.data} />
      </div>
      <p className="text-xs text-muted">
        Na mesma data, o valor novo substitui o anterior.
        {prestacoes && " O saldo já cai sozinho a cada prestação paga; use isto só para acertar pelo extrato do banco (os juros fazem a diferença). As prestações pagas depois dessa data continuam descontando."}
      </p>
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Registrar valor"}
        </Botao>
      </div>
    </form>
  );
}

/** Exclusão em dois passos, para evitar clique acidental. */
export function ExcluirItem({ especie, id }: { especie: Especie; id: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, acao, excluindo] = useActionState(excluirItem, {} as EstadoItem);
  const nome = especie === "bem" ? "bem" : "dívida";
  if (!confirmando) {
    return (
      <Botao variante="secundario" onClick={() => setConfirmando(true)}>
        Excluir {nome}
      </Botao>
    );
  }
  return (
    <form action={acao} className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-neg/5 p-4">
      <input type="hidden" name="especie" value={especie} />
      <input type="hidden" name="id" value={id} />
      <p className="font-semibold">Excluir {especie === "bem" ? "este bem" : "esta dívida"} de vez?</p>
      <p className="text-sm text-muted">
        Todo o histórico de valores some, inclusive dos meses passados do gráfico.{" "}
        {especie === "bem" ? "Se você vendeu o bem" : "Se você quitou a dívida"}, prefira informar a
        data no formulário acima: o histórico continua.
      </p>
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3">
        <Botao type="submit" variante="perigo" disabled={excluindo}>
          {excluindo ? "Excluindo…" : "Sim, excluir"}
        </Botao>
        <Botao variante="secundario" onClick={() => setConfirmando(false)}>
          Não excluir
        </Botao>
      </div>
    </form>
  );
}
