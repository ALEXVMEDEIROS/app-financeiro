"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AvisoErro, Campo } from "@/components/campo";
import { CampoDeQuem, useDeQuem, type EmpresaDona } from "@/components/de-quem";
import { Botao } from "@/components/ui/botao";
import { Caixa } from "@/components/ui/caixa";
import { CampoData, CampoValor, SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { lerValor } from "@/lib/dinheiro";
import { acertosPossiveis } from "@/lib/empresas";
import { ETAPAS, PLANOS } from "@/lib/imoveis-venda";
import { excluirImovel, passarParaBens, registrarVenda, salvarGasto, salvarImovel, type EstadoImovel } from "./acoes";

export type DadosImovel = {
  id: string;
  nome: string;
  empresa_id: string | null;
  unidades: number;
  saldo_inicial: number;
  data_saldo_inicial: string;
  valor_previsto: number | null;
  plano: string;
  total_previsto: number | null;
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
  const [plano, setPlano] = useState(v?.plano ?? inicial?.plano ?? "decidir");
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
        dica='Do jeito que você reconhece, como "Terreno do Lago", "Casa da Rua das Flores" ou "Residencial das Flores".'
      />
      <CampoDeQuem dono={deQuem.dono} aoMudar={deQuem.escolher} empresas={empresas} />
      <SelecaoAgrupada
        key={`plano-${v?.plano ?? ""}`}
        id="plano"
        rotulo="O que pretende fazer com ele"
        grupos={[{ grupo: "", opcoes: [...PLANOS] }]}
        valorInicial={v?.plano || inicial?.plano || "decidir"}
        erro={e?.plano}
        aoMudar={setPlano}
        dica="Serve só para organizar: dá para mudar quando quiser."
      />
      <Quantidade
        id="unidades"
        rotulo="Número de unidades"
        inicial={v?.unidades ?? String(inicial?.unidades ?? 1)}
        max={1000}
        erro={e?.unidades}
        dica="Um terreno ou uma casa é 1. Um prédio com 4 apartamentos são 4: o custo é dividido por igual e você vende um a um."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor
          id="saldo_inicial"
          rotulo="Saldo inicial (já investido)"
          valorInicial={lerValor(v?.saldo_inicial ?? "") ?? inicial?.saldo_inicial ?? 0}
          erro={e?.saldo_inicial}
          dica="Tudo o que já pagou neste imóvel até agora. Começando do zero, deixe 0,00."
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
        id="total_previsto"
        rotulo="Quanto vai investir ao todo (opcional)"
        valorInicial={lerValor(v?.total_previsto ?? "") ?? inicial?.total_previsto ?? undefined}
        erro={e?.total_previsto}
        dica="O preço do terreno que está pagando em parcelas ou o orçamento da obra. O app mostra quanto falta."
      />
      {plano !== "ficar" && <CampoValor
        id="valor_previsto"
        rotulo="Por quanto espera vender tudo (opcional)"
        valorInicial={lerValor(v?.valor_previsto ?? "") ?? inicial?.valor_previsto ?? undefined}
        erro={e?.valor_previsto}
        dica="Some todas as unidades. Serve para ver o lucro previsto enquanto a obra anda; dá para mudar depois."
      />}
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
  conta?: string;
  /** Dono do imóvel e de cada conta: id da empresa, ou nulo se for da pessoa. */
  dono: string | null;
  donoDaConta: Record<string, string | null>;
};

/** De qual conta saiu (ou em qual entrou) o dinheiro: uma transferência entre a conta e o imóvel. */
function PelaConta({ venda, estado, opcoes }: { venda: boolean; estado: EstadoImovel; opcoes: OpcoesLancamento }) {
  const v = estado.valores;
  const e = estado.erros;
  const [lancar, setLancar] = useState(v ? v.lancar === "sim" : true);
  const [conta, setConta] = useState(v?.conta_id ?? opcoes.conta ?? "");
  // Os dois formulários ficam na mesma página: cada um com os seus nomes de campo.
  const prefixo = venda ? "venda" : "gasto";
  const donoDaConta = opcoes.donoDaConta[conta] ?? null;
  const acertos = !conta ? [] : venda ? acertosPossiveis(opcoes.dono, donoDaConta) : acertosPossiveis(donoDaConta, opcoes.dono);
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <Caixa name="lancar" value="sim" checked={lancar} onChange={(x) => setLancar(x.target.checked)} className="mt-1.5 shrink-0" />
        <span>
          <span className="font-semibold">{venda ? "O dinheiro entrou numa conta do app" : "O dinheiro saiu de uma conta do app"}</span>
          <span className="block text-sm text-muted">
            {venda
              ? "O valor inteiro vai do imóvel para a conta e aumenta o saldo dela. Não entra como receita: o lucro aparece aqui, no resultado da venda. Desmarque se vai receber em partes ou por fora."
              : "Vai da conta para o imóvel, como uma transferência: o saldo da conta diminui e o valor investido aumenta. Não entra como despesa. Desmarque se pagou por fora do app."}
          </span>
        </span>
      </label>
      {lancar && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelecaoAgrupada
            key={`${prefixo}-conta-${v?.conta_id ?? ""}`}
            id={`${prefixo}_conta_id`}
            rotulo={venda ? "Conta em que entrou" : "Conta de onde saiu"}
            grupos={opcoes.contas}
            valorInicial={v?.conta_id ?? opcoes.conta ?? ""}
            erro={e?.conta_id}
            aoMudar={setConta}
          />
          {acertos.length > 0 && (
            <SelecaoAgrupada
              key={`${prefixo}-acerto-${v?.acerto ?? ""}-${conta}`}
              id={`${prefixo}_acerto`}
              rotulo="Como fica entre os donos (opcional)"
              grupos={[{ grupo: "", opcoes: acertos }]}
              vazio="Decidir depois"
              opcional
              valorInicial={v?.acerto}
              dica="A conta e o imóvel são de donos diferentes. Isto organiza o dinheiro entre você e a empresa."
            />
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
      <PelaConta venda={false} estado={estado} opcoes={opcoes} />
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
        Digite o valor cheio da venda. Corretagem, cartório e impostos da venda entram em &ldquo;Registrar pagamento&rdquo;, como custos da
        venda, antes ou depois: o resultado se ajusta.
      </p>
      <PelaConta venda estado={estado} opcoes={opcoes} />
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
        A lista de pagamentos, as vendas e a apuração deste imóvel somem. As transferências continuam em Lançamentos, para o saldo das contas não mudar. Se você vendeu,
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

/** O imóvel ficou com a pessoa: passa para os bens materiais. */
export function FormFicou({ imovelId, hoje, valor }: { imovelId: string; hoje: string; valor: number }) {
  const [estado, acao, salvando] = useActionState(passarParaBens, {} as EstadoImovel);
  const v = estado.valores;
  const e = estado.erros;
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="imovel_id" value={imovelId} />
      <p className="text-sm text-muted">
        Use quando terminar de pagar ou de construir e resolver ficar com ele. O imóvel sai dos investimentos e entra em Bens materiais,
        sem contar duas vezes. O histórico dos pagamentos continua aqui, e dá para desfazer.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor
          id="valor_bem"
          rotulo="Quanto vale"
          valorInicial={lerValor(v?.valor_bem ?? "") ?? (valor > 0 ? valor : undefined)}
          erro={e?.valor_bem}
          dica="Já vem com o que investiu. Se souber o preço de mercado, pode trocar."
        />
        <CampoData key={`db-${v?.data_bem ?? ""}`} id="data_bem" rotulo="A partir de" valorInicial={v?.data_bem || hoje} erro={e?.data_bem} />
      </div>
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Passar para bens materiais"}</Botao>
      </div>
    </form>
  );
}
