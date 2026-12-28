"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AvisoErro, Campo } from "@/components/campo";
import { CampoDeQuem, useDeQuem, type EmpresaDona } from "@/components/de-quem";
import { Botao } from "@/components/ui/botao";
import { Caixa } from "@/components/ui/caixa";
import { CampoData, CampoValor, SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { lerValor } from "@/lib/dinheiro";
import { ETAPAS } from "@/lib/imoveis-venda";
import { excluirImovel, registrarVenda, salvarGasto, salvarImovel, type EstadoImovel } from "./acoes";

export type DadosImovel = {
  id: string;
  nome: string;
  empresa_id: string | null;
  unidades: number;
  saldo_inicial: number;
  data_saldo_inicial: string;
  valor_previsto: number | null;
  observacao: string | null;
};

/** Campo de texto curto, opcional. */
function Texto({ id, rotulo, inicial, erro, dica, max, lista }: { id: string; rotulo: string; inicial?: string; erro?: string; dica: string; max: number; lista?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo} <span className="font-normal text-muted">(opcional)</span>
      </label>
      <input
        key={inicial ?? ""}
        id={id}
        name={id}
        autoComplete="off"
        maxLength={max}
        list={lista}
        defaultValue={inicial ?? ""}
        aria-describedby={`${id}-ajuda`}
        className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      <p id={`${id}-ajuda`} className={`text-sm ${erro ? "text-neg" : "text-muted"}`}>{erro ?? dica}</p>
    </div>
  );
}

function Quantidade({ id, rotulo, inicial, max, erro, dica }: { id: string; rotulo: string; inicial: string; max: number; erro?: string; dica?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{rotulo}</label>
      <input
        key={inicial}
        id={id}
        name={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        defaultValue={inicial}
        aria-invalid={Boolean(erro)}
        aria-describedby={`${id}-ajuda`}
        className={`min-h-11 w-full rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${erro ? "border-neg" : "border-line"}`}
      />
      <p id={`${id}-ajuda`} className={`text-sm ${erro ? "text-neg" : "text-muted"}`}>{erro ?? dica}</p>
    </div>
  );
}

/** Cadastro e edição do imóvel. */
export function FormImovel({ inicial, empresas, empresaId, hoje }: { inicial?: DadosImovel; empresas: EmpresaDona[]; empresaId?: string; hoje: string }) {
  const [estado, acao, salvando] = useActionState(salvarImovel, {} as EstadoImovel);
  const v = estado.valores;
  const e = estado.erros;
  const deQuem = useDeQuem(inicial?.empresa_id ?? empresaId, empresas);
  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      {inicial && <input type="hidden" name="id" value={inicial.id} />}
      <Campo
        key={`nome-${v?.nome ?? ""}`}
        id="nome"
        rotulo="Nome do imóvel"
        autoComplete="off"
        valorInicial={v?.nome ?? inicial?.nome}
        erro={e?.nome}
        dica='Do jeito que você reconhece, como "Casa da Rua das Flores" ou "Residencial das Flores".'
      />
      <CampoDeQuem dono={deQuem.dono} aoMudar={deQuem.escolher} empresas={empresas} />
      <Quantidade
        id="unidades"
        rotulo="Número de unidades"
        inicial={v?.unidades ?? String(inicial?.unidades ?? 1)}
        max={1000}
        erro={e?.unidades}
        dica="Uma casa é 1. Um prédio com 4 apartamentos são 4: o custo é dividido por igual e você vende um a um."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor
          id="saldo_inicial"
          rotulo="Saldo inicial (já investido)"
          valorInicial={lerValor(v?.saldo_inicial ?? "") ?? inicial?.saldo_inicial ?? 0}
          erro={e?.saldo_inicial}
          dica="Tudo o que já gastou neste imóvel até agora. Começando do zero, deixe 0,00."
        />
        <CampoData
          key={`ds-${v?.data_saldo_inicial ?? ""}`}
          id="data_saldo_inicial"
          rotulo="Data do saldo inicial"
          valorInicial={v?.data_saldo_inicial || inicial?.data_saldo_inicial || hoje}
          erro={e?.data_saldo_inicial}
          dica="Depois desta data, registre cada pagamento novo."
        />
      </div>
      <CampoValor
        id="valor_previsto"
        rotulo="Por quanto espera vender tudo (opcional)"
        valorInicial={lerValor(v?.valor_previsto ?? "") ?? inicial?.valor_previsto ?? undefined}
        erro={e?.valor_previsto}
        dica="Some todas as unidades. Serve para ver o lucro previsto enquanto a obra anda; dá para mudar depois."
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="imovel_observacao" className="text-sm font-semibold">
          Observação <span className="font-normal text-muted">(opcional)</span>
        </label>
        <textarea
          key={`obs-${v?.observacao ?? ""}`}
          id="imovel_observacao"
          name="observacao"
          rows={2}
          maxLength={500}
          defaultValue={v?.observacao ?? inicial?.observacao ?? ""}
          className="rounded-lg border border-line bg-surface px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        {e?.observacao && <p className="text-sm text-neg">{e.observacao}</p>}
      </div>
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : inicial ? "Salvar alterações" : "Cadastrar imóvel"}</Botao>
        <Link
          href={inicial ? `/patrimonio/investimentos/imoveis/${inicial.id}` : "/patrimonio/investimentos"}
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}

export type OpcoesLancamento = {
  contas: GrupoDeOpcoes[];
  categorias: GrupoDeOpcoes[];
  conta?: string;
  categoria?: string;
  /** Contas do mesmo dono do imóvel; com outra, o lançamento entra como mistura. */
  contasDoDono: string[];
};

/** "Lançar também em Lançamentos", com a conta e a categoria. */
function TambemLancar({ tipo, estado, opcoes }: { tipo: "despesa" | "receita"; estado: EstadoImovel; opcoes: OpcoesLancamento }) {
  const v = estado.valores;
  const e = estado.erros;
  const [lancar, setLancar] = useState(v ? v.lancar === "sim" : true);
  const [conta, setConta] = useState(v?.conta_id ?? opcoes.conta ?? "");
  const despesa = tipo === "despesa";
  // Os dois formulários ficam na mesma página: cada um com os seus nomes de campo.
  const prefixo = despesa ? "gasto" : "venda";
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <label className="flex cursor-pointer gap-3">
        <Caixa name="lancar" value="sim" checked={lancar} onChange={(x) => setLancar(x.target.checked)} className="mt-1" />
        <span>
          <span className="font-semibold">{despesa ? "Lançar também como despesa paga" : "Lançar também como receita recebida"}</span>
          <span className="block text-sm text-muted">
            {despesa
              ? "Você digita uma vez só: a despesa entra em Lançamentos e sai do saldo da conta. Desmarque se ela já está lançada."
              : "O valor inteiro entra em Lançamentos e no saldo da conta. Desmarque se já está lançado ou se vai receber em partes."}
          </span>
        </span>
      </label>
      {lancar && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelecaoAgrupada
            key={`${prefixo}-conta-${v?.conta_id ?? ""}`}
            id={`${prefixo}_conta_id`}
            rotulo={despesa ? "Conta de onde saiu" : "Conta em que entrou"}
            grupos={opcoes.contas}
            valorInicial={v?.conta_id ?? opcoes.conta ?? ""}
            erro={e?.conta_id}
            aoMudar={setConta}
          />
          <SelecaoAgrupada
            key={`${prefixo}-cat-${v?.categoria_id ?? ""}`}
            id={`${prefixo}_categoria_id`}
            rotulo={`Categoria da ${tipo}`}
            grupos={opcoes.categorias}
            valorInicial={v?.categoria_id ?? opcoes.categoria ?? ""}
            erro={e?.categoria_id}
          />
          {conta && !opcoes.contasDoDono.includes(conta) && (
            <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm sm:col-span-2" role="status">
              Esta conta não é do mesmo dono do imóvel. O lançamento entra como mistura, e você escolhe como acertar na tela da empresa.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** vendas: as já registradas, quando há mais de uma unidade, para ligar o custo à venda certa. */
export function FormGasto({
  imovelId,
  hoje,
  opcoes,
  credores,
  vendas,
}: {
  imovelId: string;
  hoje: string;
  opcoes: OpcoesLancamento;
  credores: string[];
  vendas: { valor: string; rotulo: string }[];
}) {
  const [estado, acao, salvando] = useActionState(salvarGasto, {} as EstadoImovel);
  const v = estado.valores;
  const e = estado.erros;
  const [etapa, setEtapa] = useState(v?.etapa ?? "");
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="imovel_id" value={imovelId} />
      <SelecaoAgrupada
        key={`etapa-${v?.etapa ?? ""}`}
        id="etapa"
        rotulo="Com o que foi"
        grupos={[{ grupo: "", opcoes: [...ETAPAS] }]}
        valorInicial={v?.etapa}
        erro={e?.etapa}
        aoMudar={setEtapa}
      />
      {etapa === "venda" && vendas.length > 0 && (
        <SelecaoAgrupada
          key={`venda-${v?.venda_id ?? ""}`}
          id="venda_id"
          rotulo="De qual venda"
          grupos={[{ grupo: "", opcoes: vendas }]}
          vazio="De todas as unidades"
          opcional
          valorInicial={v?.venda_id ?? vendas[0].valor}
          dica="O custo sai só do resultado dessa venda."
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoData key={`data-${v?.data ?? ""}`} id="data" rotulo="Data do pagamento" valorInicial={v?.data || hoje} erro={e?.data} />
        <CampoValor id="valor" rotulo="Valor pago" valorInicial={lerValor(v?.valor ?? "") ?? undefined} erro={e?.valor} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Texto id="credor" rotulo="Credor" inicial={v?.credor} erro={e?.credor} dica="Quem recebeu: loja, pedreiro, cartório." max={120} lista="lista-credores" />
        <Texto id="descricao" rotulo="Histórico" inicial={v?.descricao} erro={e?.descricao} dica="Ex.: cimento e areia, semana 12, habite-se." max={200} />
      </div>
      <datalist id="lista-credores">
        {credores.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <TambemLancar tipo="despesa" estado={estado} opcoes={opcoes} />
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Registrar pagamento"}</Botao>
      </div>
    </form>
  );
}

/** previsto: por unidade. restantes: unidades ainda à venda. */
export function FormVenda({
  imovelId,
  hoje,
  previsto,
  unidades,
  restantes,
  opcoes,
}: {
  imovelId: string;
  hoje: string;
  previsto: number | null;
  unidades: number;
  restantes: number;
  opcoes: OpcoesLancamento;
}) {
  const [estado, acao, salvando] = useActionState(registrarVenda, {} as EstadoImovel);
  const v = estado.valores;
  const e = estado.erros;
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="imovel_id" value={imovelId} />
      {unidades > 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Texto id="descricao_venda" rotulo="O que vendeu" inicial={v?.descricao_venda} erro={e?.descricao_venda} dica="Ex.: Apto 01." max={120} />
          <Quantidade
            id="unidades_venda"
            rotulo="Quantas unidades"
            inicial={v?.unidades_venda ?? "1"}
            max={restantes}
            erro={e?.unidades_venda}
            dica={restantes === 1 ? "Falta vender 1." : `Faltam vender ${restantes}.`}
          />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoData key={`dv-${v?.data_venda ?? ""}`} id="data_venda" rotulo="Data da venda" valorInicial={v?.data_venda || hoje} erro={e?.data_venda} />
        <CampoValor id="valor_venda" rotulo="Valor da venda" valorInicial={lerValor(v?.valor_venda ?? "") ?? previsto ?? undefined} erro={e?.valor_venda} />
      </div>
      <p className="text-sm text-muted">
        Digite o valor cheio da venda. Corretagem, cartório e impostos entram em &ldquo;Registrar pagamento&rdquo;, como custos da
        venda, antes ou depois: o resultado se ajusta.
      </p>
      <TambemLancar tipo="receita" estado={estado} opcoes={opcoes} />
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Registrar venda e ver o resultado"}</Botao>
      </div>
    </form>
  );
}

/** Exclusão em dois passos. */
export function ExcluirImovel({ id, nome }: { id: string; nome: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, acao, excluindo] = useActionState(excluirImovel, {} as EstadoImovel);
  if (!confirmando) return <Botao variante="secundario" onClick={() => setConfirmando(true)}>Excluir imóvel</Botao>;
  return (
    <form action={acao} className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-neg/5 p-4">
      <input type="hidden" name="id" value={id} />
      <p className="font-semibold">Excluir {nome} de vez?</p>
      <p className="text-sm text-muted">
        A lista de pagamentos, as vendas e a apuração deste imóvel somem. As despesas e receitas que foram para Lançamentos continuam lá. Se você vendeu,
        prefira registrar a venda: o histórico fica.
      </p>
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3">
        <Botao type="submit" variante="perigo" disabled={excluindo}>{excluindo ? "Excluindo…" : "Sim, excluir"}</Botao>
        <Botao variante="secundario" onClick={() => setConfirmando(false)}>Não excluir</Botao>
      </div>
    </form>
  );
}
