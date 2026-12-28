"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { CampoDeQuem, useDeQuem, type EmpresaDona } from "@/components/de-quem";
import { AvisoErro, Campo } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { CampoData, CampoValor, SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { formatarMoeda, lerValor } from "@/lib/dinheiro";
import { formatarDecimal, lerDecimal, formatarPreco, TIPOS_ATIVO, TIPOS_PROVENTO } from "@/lib/investimentos";
import { excluirAtivo, salvarAtivo, salvarCotacao, salvarOperacao, type EstadoInvestimento } from "./acoes";
import { Radio } from "@/components/ui/radio";

const estiloCampo = (erro?: string) =>
  `min-h-11 w-full rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
    erro ? "border-neg" : "border-line"
  }`;

/** Número com até 8 casas (quantidade, preço por unidade). */
function CampoDecimal({
  id,
  rotulo,
  valorInicial,
  erro,
  dica,
  reais = false,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  valorInicial?: string;
  erro?: string;
  dica?: string;
  reais?: boolean;
  aoMudar?: (v: number | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      <div className="relative">
        {reais && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">R$</span>}
        <input
          id={id}
          name={id}
          inputMode="decimal"
          autoComplete="off"
          defaultValue={valorInicial}
          onChange={(e) => aoMudar?.(lerDecimal(e.target.value))}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
          className={`${estiloCampo(erro)} text-right tabular-nums ${reais ? "pl-10" : ""}`}
        />
      </div>
      {(erro || dica) && (
        <p id={`${id}-ajuda`} className={`text-sm ${erro ? "text-neg" : "text-muted"}`}>
          {erro ?? dica}
        </p>
      )}
    </div>
  );
}

function Observacao({ inicial, erro }: { inicial?: string | null; erro?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="observacao" className="text-sm font-semibold">
        Observação <span className="font-normal text-muted">(opcional)</span>
      </label>
      <textarea
        id="observacao"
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

export type DadosAtivo = { id?: string; tipo?: string; codigo?: string; nome?: string | null; contaId?: string | null; empresaId?: string | null; observacao?: string | null };

/** Cadastro e edição do ativo (código, tipo, corretora). */
export function FormAtivo({ inicial = {}, contas, empresas }: { inicial?: DadosAtivo; contas: GrupoDeOpcoes[]; empresas: EmpresaDona[] }) {
  const [estado, acao, salvando] = useActionState(salvarAtivo, {} as EstadoInvestimento);
  const router = useRouter();
  const v = estado.valores;
  const editando = Boolean(inicial.id);
  const deQuem = useDeQuem(inicial.empresaId, empresas);
  const [tipo, setTipo] = useState(v?.tipo ?? inicial.tipo ?? "");
  const cripto = tipo === "cripto";
  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <SelecaoAgrupada
        key={`tipo-${v?.tipo ?? ""}`}
        id="tipo"
        rotulo="Tipo"
        grupos={[{ grupo: "", opcoes: [...TIPOS_ATIVO] }]}
        valorInicial={v?.tipo ?? inicial.tipo}
        erro={estado.erros?.tipo}
        aoMudar={setTipo}
      />
      <Campo
        key={`codigo-${v?.codigo ?? ""}`}
        id="codigo"
        rotulo={cripto ? "Sigla da moeda" : "Código de negociação"}
        autoComplete="off"
        valorInicial={v?.codigo ?? inicial.codigo}
        erro={estado.erros?.codigo}
        dica={cripto ? "Como aparece na corretora, por exemplo BTC ou ETH." : "Como aparece na nota de corretagem ou no extrato da corretora."}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="nome" className="text-sm font-semibold">
          Nome <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          key={`nome-${v?.nome ?? ""}`}
          id="nome"
          name="nome"
          autoComplete="off"
          maxLength={120}
          defaultValue={v?.nome ?? inicial.nome ?? ""}
          className={estiloCampo(estado.erros?.nome)}
        />
        {estado.erros?.nome && <p className="text-sm text-neg">{estado.erros.nome}</p>}
      </div>
      <div className="flex flex-col gap-2">
        {contas[0]?.opcoes.length > 0 && (
          <SelecaoAgrupada
            key={`conta-${v?.conta_id ?? inicial.contaId ?? ""}`}
            id="conta_id"
            rotulo="Conta na corretora (opcional)"
            grupos={contas}
            valorInicial={v?.conta_id ?? inicial.contaId ?? ""}
            vazio="Não informar"
            opcional
            aoMudar={deQuem.aoMudarConta}
            dica="Onde o ativo está guardado; também é a conta sugerida para receber os proventos. Comprar e vender não muda o saldo dela."
          />
        )}
        <button
          type="button"
          onClick={(e) => {
            // Leva o que já foi digitado, para voltar com tudo preenchido e a conta nova escolhida.
            const f = e.currentTarget.form!;
            const campo = (n: string) => String(new FormData(f).get(n) ?? "").trim();
            const q = new URLSearchParams({ de: "investimentos" });
            if (inicial.id) q.set("ativo", inicial.id);
            for (const c of ["tipo", "codigo", "nome", "empresa_id"]) if (campo(c)) q.set(c, campo(c));
            router.push(`/contas/nova?${q.toString()}`);
          }}
          className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          + Cadastrar nova conta da corretora
        </button>
      </div>
      <CampoDeQuem dono={deQuem.dono} aoMudar={deQuem.escolher} empresas={empresas} />
      <Observacao inicial={v?.observacao ?? inicial.observacao} erro={estado.erros?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : editando ? "Salvar alterações" : "Cadastrar ativo"}
        </Botao>
        <Link
          href={editando ? `/patrimonio/investimentos/${inicial.id}` : "/patrimonio/investimentos"}
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}

export type OpcoesReceita = { contas: GrupoDeOpcoes[]; categorias: GrupoDeOpcoes[]; sugerida?: string; contaDoAtivo?: string | null };

/** Compra, venda ou provento. */
export function FormOperacao({
  ativoId,
  hoje,
  opcoes,
  cripto = false,
  temSaldoInicial = false,
  semOperacoes = false,
}: {
  ativoId: string;
  hoje: string;
  opcoes: OpcoesReceita;
  /** Criptomoeda: muda só os textos e o tipo de provento. */
  cripto?: boolean;
  /** Já tem saldo inicial: a opção some (um por ativo). */
  temSaldoInicial?: boolean;
  /** Ativo novo: começa pelo saldo inicial. */
  semOperacoes?: boolean;
}) {
  const [estado, acao, salvando] = useActionState(salvarOperacao, {} as EstadoInvestimento);
  const v = estado.valores;
  const [tipo, setTipo] = useState(v?.tipo || (semOperacoes && !temSaldoInicial ? "saldo_inicial" : "compra"));
  const [lancar, setLancar] = useState((v?.lancar ?? "sim") === "sim");
  const [quantidade, setQuantidade] = useState<number | null>(lerDecimal(v?.quantidade ?? ""));
  const [preco, setPreco] = useState<number | null>(lerDecimal(v?.preco ?? ""));
  const [custos, setCustos] = useState<number | null>(lerValor(v?.custos ?? ""));
  const e = estado.erros;
  const bruto = quantidade && preco ? quantidade * preco : null;
  const total = bruto === null ? null : tipo === "saldo_inicial" ? bruto : tipo === "compra" ? bruto + (custos ?? 0) : bruto - (custos ?? 0);
  const podeLancar = opcoes.contas[0]?.opcoes.length > 0 && opcoes.categorias.length > 0;

  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="ativo_id" value={ativoId} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-sm font-semibold">O que aconteceu</legend>
        {(
          [
            ...(temSaldoInicial ? [] : [["saldo_inicial", "Saldo inicial"] as const]),
            ["compra", "Compra"] as const,
            ["venda", "Venda"] as const,
            ["provento", cripto ? "Rendimento" : "Provento"] as const,
          ]
        ).map(([valor, rotulo]) => (
          <label
            key={valor}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 font-semibold ${tipo === valor ? "border-accent bg-accent/5" : "border-line"}`}
          >
            <Radio name="tipo" value={valor} checked={tipo === valor} onChange={() => setTipo(valor)} />
            {rotulo}
          </label>
        ))}
      </fieldset>
      {e?.tipo && <p className="text-sm text-neg">{e.tipo}</p>}

      {tipo === "saldo_inicial" && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          Para o ativo que você já tem: a quantidade e o preço médio que aparecem na corretora (ou no informe de
          rendimentos), numa data. As compras registradas depois refazem o preço médio; as vendas baixam a quantidade.
          Até você informar um preço de mercado, o valor do ativo é calculado pelo preço médio.
        </p>
      )}
      <CampoData
        id="data"
        rotulo={tipo === "provento" ? "Data do pagamento" : tipo === "saldo_inicial" ? "Data do saldo" : "Data do negócio"}
        valorInicial={v?.data || hoje}
        erro={e?.data}
        dica={tipo === "saldo_inicial" ? "Use uma data anterior às compras e vendas que você ainda vai registrar." : undefined}
      />

      {tipo === "provento" ? (
        <>
          {cripto ? <input type="hidden" name="tipo_provento" value="outro" /> : <SelecaoAgrupada
            key={`tp-${v?.tipo_provento ?? ""}`}
            id="tipo_provento"
            rotulo="Tipo de provento"
            grupos={[{ grupo: "", opcoes: [...TIPOS_PROVENTO] }]}
            valorInicial={v?.tipo_provento ?? ""}
            erro={e?.tipo_provento}
          />}
          <CampoValor id="valor" rotulo="Valor recebido (líquido)" erro={e?.valor} dica={cripto ? "O que recebeu em reais por deixar a moeda rendendo (staking). Se recebeu em moeda, registre como compra, com o preço do dia." : "O que caiu na conta, já com o imposto descontado (no JCP, por exemplo)."} />
          {podeLancar ? (
            <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-3">
              <legend className="px-1 text-sm font-semibold">Lançamentos</legend>
              <label className="flex cursor-pointer gap-3">
                <input type="checkbox" name="lancar" value="sim" checked={lancar} onChange={(x) => setLancar(x.target.checked)} className="mt-1" />
                <span>
                  <span className="font-semibold">Lançar também como receita recebida</span>
                  <span className="block text-sm text-muted">
                    Deixe marcado se o dinheiro caiu numa conta que você acompanha aqui. Se o extrato dessa conta já é importado, desmarque para não contar duas vezes.
                  </span>
                </span>
              </label>
              {lancar && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelecaoAgrupada
                    key={`conta-${v?.conta_id ?? ""}`}
                    id="conta_id"
                    rotulo="Conta"
                    grupos={opcoes.contas}
                    valorInicial={v?.conta_id || opcoes.contaDoAtivo || ""}
                    erro={e?.conta_id}
                  />
                  <SelecaoAgrupada
                    key={`cat-${v?.categoria_id ?? ""}`}
                    id="categoria_id"
                    rotulo="Categoria"
                    grupos={opcoes.categorias}
                    valorInicial={v?.categoria_id || opcoes.sugerida || ""}
                    erro={e?.categoria_id}
                  />
                </div>
              )}
            </fieldset>
          ) : (
            <p className="text-sm text-muted">Para lançar o provento como receita, cadastre uma conta e uma categoria de receita.</p>
          )}
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoDecimal id="quantidade" rotulo="Quantidade" valorInicial={v?.quantidade} erro={e?.quantidade} dica={cripto ? "Pode ser uma fração, com até 8 casas: 0,00012345." : undefined} aoMudar={setQuantidade} />
            <CampoDecimal
              id="preco"
              rotulo={tipo === "saldo_inicial" ? "Preço médio" : "Preço por unidade"}
              reais
              valorInicial={v?.preco}
              erro={e?.preco}
              aoMudar={setPreco}
            />
          </div>
          {tipo !== "saldo_inicial" && (
          <CampoValor
            id="custos"
            rotulo="Taxas e custos (opcional)"
            erro={e?.custos}
            aoMudar={setCustos}
            ajuda={
              <Ajuda titulo="Taxas e custos">
                {cripto ? "A taxa cobrada pela corretora." : "Corretagem, emolumentos e taxa de liquidação, como estão na nota de corretagem."} Na compra, entram no preço
                médio; na venda, saem do valor recebido.
              </Ajuda>
            }
          />
          )}
          {total !== null && (
            <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm" role="status">
              {tipo === "saldo_inicial" ? "Custo do saldo inicial" : tipo === "compra" ? "Total pago" : "Total recebido"}: <strong className="tabular-nums">{formatarMoeda(total)}</strong>
              {quantidade ? <> ({formatarDecimal(quantidade)} × {formatarPreco(preco ?? 0)}{custos && tipo !== "saldo_inicial" ? `, ${tipo === "compra" ? "mais" : "menos"} ${formatarMoeda(custos)} de taxas` : ""})</> : null}
            </p>
          )}
        </>
      )}
      <Observacao inicial={v?.observacao} erro={e?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : tipo === "saldo_inicial" ? "Registrar saldo inicial" : tipo === "compra" ? "Registrar compra" : tipo === "venda" ? "Registrar venda" : cripto ? "Registrar rendimento" : "Registrar provento"}
        </Botao>
      </div>
    </form>
  );
}

/** Cotação digitada pela pessoa (por ora não há busca automática). */
export function FormCotacao({ ativoId, hoje, cripto = false }: { ativoId: string; hoje: string; cripto?: boolean }) {
  const [estado, acao, salvando] = useActionState(salvarCotacao, {} as EstadoInvestimento);
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="ativo_id" value={ativoId} />
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Ids próprios: o formulário de operações está na mesma página. */}
        <CampoDecimal id="cotacao_preco" rotulo="Preço por unidade" reais valorInicial={estado.valores?.preco} erro={estado.erros?.preco} />
        <CampoData id="cotacao_data" rotulo="Data do preço" valorInicial={estado.valores?.data || hoje} erro={estado.erros?.data} />
      </div>
      <p className="text-xs text-muted">
        {cripto ? "Use o preço em reais de uma unidade inteira, como aparece na corretora." : "Use o preço de fechamento que aparece no app da sua corretora."} Na mesma data, o preço novo substitui o anterior.
      </p>
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Atualizar preço"}
        </Botao>
      </div>
    </form>
  );
}

/** Exclusão em dois passos. */
export function ExcluirAtivo({ id, codigo }: { id: string; codigo: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, acao, excluindo] = useActionState(excluirAtivo, {} as EstadoInvestimento);
  if (!confirmando)
    return (
      <Botao variante="secundario" onClick={() => setConfirmando(true)}>
        Excluir ativo
      </Botao>
    );
  return (
    <form action={acao} className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-neg/5 p-4">
      <input type="hidden" name="id" value={id} />
      <p className="font-semibold">Excluir {codigo} de vez?</p>
      <p className="text-sm text-muted">
        Todas as compras, vendas, proventos e preços deste ativo somem, inclusive dos meses passados do gráfico do patrimônio.
        As receitas de proventos já lançadas continuam em Lançamentos. Se você vendeu tudo, prefira registrar a venda: o histórico fica.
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
