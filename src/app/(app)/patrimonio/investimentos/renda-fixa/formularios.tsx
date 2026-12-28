"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { CampoDeQuem, useDeQuem, type EmpresaDona } from "@/components/de-quem";
import { AvisoErro, Campo } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { Caixa } from "@/components/ui/caixa";
import { CampoData, CampoValor, SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { lerValor } from "@/lib/dinheiro";
import { INDEXADORES, INDEXADORES_PREVIDENCIA, PLANOS, TABELAS_IR, TIPO_FUNDO, TIPOS_RENDA_FIXA, type TipoMovimento } from "@/lib/renda-fixa";
import { excluirTitulo, salvarMovimento, salvarTitulo, type EstadoRendaFixa } from "./acoes";
import { Radio } from "@/components/ui/radio";

const estiloCampo = (erro?: string) =>
  `min-h-11 w-full rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
    erro ? "border-neg" : "border-line"
  }`;

const opcao = (marcada: boolean) =>
  `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 font-semibold ${marcada ? "border-accent bg-accent/5" : "border-line"}`;

/** O id muda entre os formulários da mesma página; o nome do campo é sempre "observacao". */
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

const ROTULO_TAXA: Record<string, { rotulo: string; dica: string; sufixo: string }> = {
  cdi: { rotulo: "Percentual do CDI", dica: "Ex.: 100 para \"100% do CDI\", 110,5 para \"110,5% do CDI\".", sufixo: "% do CDI" },
  selic: { rotulo: "Percentual da Selic", dica: "No Tesouro Selic, use 100.", sufixo: "% da Selic" },
  ipca: { rotulo: "Taxa além do IPCA", dica: "Ex.: 6,25 para \"IPCA + 6,25% ao ano\".", sufixo: "% ao ano" },
  prefixado: { rotulo: "Taxa ao ano", dica: "Ex.: 12,5 para \"12,5% ao ano\".", sufixo: "% ao ano" },
};

const TAXA_PREVIDENCIA: Record<string, { rotulo: string; dica: string; sufixo: string }> = {
  cdi: { rotulo: "Percentual do CDI (aproximado)", dica: "Uma referência só para estimar entre um extrato e outro, como 90 ou 100.", sufixo: "% do CDI" },
  prefixado: { rotulo: "Taxa ao ano (aproximada)", dica: "Uma referência só para estimar entre um extrato e outro, como 8.", sufixo: "% ao ano" },
};

export type DadosTitulo = {
  id?: string;
  tipo?: string;
  nome?: string;
  indexador?: string;
  taxa?: string;
  vencimento?: string | null;
  contaId?: string | null;
  empresaId?: string | null;
  observacao?: string | null;
  /** Só no cadastro: o título que a pessoa já tem entra com o saldo inicial. */
  saldoValor?: number;
  saldoData?: string;
  saldoInvestido?: number;
  plano?: string | null;
  tabelaIr?: string | null;
};

/** Cadastro e edição do título (tipo, nome, como rende, vencimento, conta). */
export function FormTitulo({ inicial = {}, contas, empresas, hoje }: { inicial?: DadosTitulo; contas: GrupoDeOpcoes[]; empresas: EmpresaDona[]; hoje?: string }) {
  const [estado, acao, salvando] = useActionState(salvarTitulo, {} as EstadoRendaFixa);
  const router = useRouter();
  const v = estado.valores;
  const e = estado.erros;
  const editando = Boolean(inicial.id);
  const temContas = contas[0]?.opcoes.length > 0;
  const previdencia = (v?.tipo || inicial.tipo) === "previdencia";
  const [tipo, setTipo] = useState(v?.tipo || inicial.tipo || "");
  const fundo = tipo === TIPO_FUNDO;
  // Enquanto a pessoa não escolhe como rende, o fundo começa pelo extrato e os títulos pelo CDI.
  const [escolhido, setIndexador] = useState(v?.indexador || inicial.indexador || "");
  const indexador = escolhido || (previdencia || fundo ? "informado" : "cdi");
  const taxa = (previdencia ? TAXA_PREVIDENCIA[indexador] : ROTULO_TAXA[indexador]) ?? ROTULO_TAXA.cdi;
  const deQuem = useDeQuem(inicial.empresaId, empresas);
  const [plano, setPlano] = useState(v?.plano || inicial.plano || "");
  const [tabelaIr, setTabelaIr] = useState(v?.tabela_ir ?? inicial.tabelaIr ?? "");
  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      {previdencia ? (
        <input type="hidden" name="tipo" value="previdencia" />
      ) : (
        <SelecaoAgrupada
          key={`tipo-${v?.tipo ?? ""}`}
          id="tipo"
          rotulo="Tipo"
          grupos={[{ grupo: "", opcoes: [...TIPOS_RENDA_FIXA] }]}
          valorInicial={v?.tipo ?? inicial.tipo}
          erro={e?.tipo}
          aoMudar={setTipo}
        />
      )}
      <Campo
        key={`nome-${v?.nome ?? ""}`}
        id="nome"
        rotulo="Nome"
        autoComplete="off"
        valorInicial={v?.nome ?? inicial.nome}
        erro={e?.nome}
        dica={previdencia ? 'Do jeito que você reconhece, como "Previdência Banco X".' : fundo ? 'Do jeito que você reconhece, como "Fundo Banco X DI" ou "Fundo Multimercado Y".' : 'Do jeito que você reconhece, como "CDB Banco X 2028" ou "Tesouro IPCA+ 2035".'}
      />
      {previdencia && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
              Plano
              <Ajuda titulo="PGBL ou VGBL">
                Está no extrato ou no contrato do plano. No PGBL, as contribuições podem ser deduzidas na declaração completa do
                imposto de renda (até 12% da renda tributável), e o imposto do resgate incide sobre o valor todo. No VGBL não há
                dedução, e o imposto do resgate incide só sobre o rendimento.
              </Ajuda>
            </legend>
            <div className="flex flex-wrap gap-2">
              {PLANOS.map((p) => (
                <label key={p.valor} className={opcao(plano === p.valor)}>
                  <Radio name="plano" value={p.valor} checked={plano === p.valor} onChange={() => setPlano(p.valor)} />
                  {p.rotulo}
                </label>
              ))}
            </div>
            {e?.plano && <p className="text-sm text-neg">{e.plano}</p>}
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
              Tabela do imposto de renda <span className="font-normal text-muted">(opcional)</span>
              <Ajuda titulo="Tabela do imposto de renda">
                Escolhida quando o plano foi contratado; aparece no extrato. Aqui ela fica só anotada: o app não calcula o imposto do
                resgate.
              </Ajuda>
            </legend>
            <div className="flex flex-wrap gap-2">
              {[{ valor: "", rotulo: "Não sei" }, ...TABELAS_IR].map((t) => (
                <label key={t.valor || "nao-sei"} className={opcao(tabelaIr === t.valor)}>
                  <Radio name="tabela_ir" value={t.valor} checked={tabelaIr === t.valor} onChange={() => setTabelaIr(t.valor)} />
                  {t.rotulo}
                </label>
              ))}
            </div>
            {e?.tabela_ir && <p className="text-sm text-neg">{e.tabela_ir}</p>}
          </fieldset>
        </>
      )}
      <div className="flex flex-col gap-2">
        {temContas ? (
          <SelecaoAgrupada
            key={`conta-${v?.conta_id ?? inicial.contaId ?? ""}`}
            id="conta_id"
            rotulo={previdencia ? "Banco ou seguradora" : "Banco ou corretora"}
            grupos={contas}
            valorInicial={v?.conta_id ?? inicial.contaId ?? ""}
            erro={e?.conta_id}
            aoMudar={deQuem.aoMudarConta}
            dica={
              previdencia
                ? "A instituição onde o plano está. O saldo do plano não entra no saldo dessa conta."
                : "A instituição onde a aplicação está. Aplicar e resgatar aqui não muda o saldo da conta."
            }
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-semibold">Banco ou corretora</p>
            <p className={`text-sm ${e?.conta_id ? "text-neg" : "text-muted"}`}>
              {e?.conta_id ?? "Você ainda não tem contas cadastradas. Cadastre a do banco ou da corretora onde a aplicação está."}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={(x) => {
            // Leva o que já foi digitado, para voltar com tudo preenchido e a conta nova escolhida.
            const f = x.currentTarget.form!;
            const campo = (n: string) => String(new FormData(f).get(n) ?? "").trim();
            const q = new URLSearchParams({ de: "renda-fixa" });
            if (previdencia) q.set("previdencia", "1");
            if (inicial.id) q.set("titulo", inicial.id);
            for (const c of ["tipo", "nome", "indexador", "taxa", "vencimento", "plano", "tabela_ir", "empresa_id"]) if (campo(c)) q.set(c, campo(c));
            // O valor de hoje do título vai junto: na conta nova ele aparece já preenchido.
            if (campo("saldo_valor")) q.set("aplicado", campo("saldo_valor"));
            if (campo("saldo_data")) q.set("data", campo("saldo_data"));
            if (campo("saldo_investido")) q.set("investido", campo("saldo_investido"));
            router.push(`/contas/nova?${q.toString()}`);
          }}
          className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          {previdencia ? "+ Cadastrar nova conta (banco ou seguradora)" : "+ Cadastrar nova conta (banco ou corretora)"}
        </button>
      </div>
      {!previdencia && <CampoDeQuem dono={deQuem.dono} aoMudar={deQuem.escolher} empresas={empresas} />}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
          {previdencia ? "Como acompanhar o valor" : "Como rende"}
          {previdencia ? (
            <Ajuda titulo="Como acompanhar o valor">
              O valor que vale é o do extrato da seguradora ou do banco. &quot;Só pelo extrato&quot; mostra o último saldo informado
              mais as contribuições depois dele. Se preferir, escolha um rendimento aproximado para o app estimar entre um extrato e
              outro; é só uma referência, não o rendimento real do plano.
            </Ajuda>
          ) : (
          <Ajuda titulo="Como rende">
            Está no comprovante da aplicação ou no app do banco ou da corretora. Pós-fixado acompanha o CDI ou a Selic
            (ex.: 100% do CDI); o atrelado à inflação paga o IPCA mais uma taxa; o prefixado paga uma taxa ao ano
            definida na compra. Fundos não têm taxa combinada: o valor segue a cota, que pode subir ou cair. Se for um
            fundo, ou se você não souber como rende, marque &quot;Não sei&quot; e informe o valor do extrato.
          </Ajuda>
          )}
        </legend>
        <div className="flex flex-wrap gap-2">
          {(previdencia ? INDEXADORES_PREVIDENCIA : INDEXADORES).map((i) => (
            <label key={i.valor} className={opcao(indexador === i.valor)}>
              <Radio name="indexador" value={i.valor} checked={indexador === i.valor} onChange={() => setIndexador(i.valor)} />
              {i.rotulo}
            </label>
          ))}
        </div>
        {!previdencia && indexador === "informado" && (
          <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
            Sem problema: o app mostra o último valor que você informar, sem estimar rendimento. De vez em quando, abra
            {fundo ? " o fundo" : " o título"} e registre o &quot;Valor do extrato&quot;. Se descobrir como rende, é só mudar aqui depois.
          </p>
        )}
        {!previdencia && fundo && indexador !== "informado" && (
          <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
            Em fundos, esse rendimento é só uma aproximação para o app estimar entre um extrato e outro. O valor que vale é o do extrato.
          </p>
        )}
        {e?.indexador && <p className="text-sm text-neg">{e.indexador}</p>}
      </fieldset>
      {indexador === "informado" ? (
        <input type="hidden" name="taxa" value="0" />
      ) : (
      <div className="flex flex-col gap-1.5">
        <label htmlFor="taxa" className="text-sm font-semibold">
          {taxa.rotulo}
        </label>
        <div className="relative max-w-xs">
          <input
            key={`taxa-${v?.taxa ?? ""}`}
            id="taxa"
            name="taxa"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={v?.taxa ?? inicial.taxa ?? ""}
            aria-invalid={Boolean(e?.taxa)}
            aria-describedby="taxa-ajuda"
            className={`${estiloCampo(e?.taxa)} pr-28 text-right tabular-nums`}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{taxa.sufixo}</span>
        </div>
        <p id="taxa-ajuda" className={`text-sm ${e?.taxa ? "text-neg" : "text-muted"}`}>
          {e?.taxa ?? taxa.dica}
        </p>
      </div>
      )}
      {!previdencia && (
      <CampoData
        key={`venc-${v?.vencimento ?? ""}`}
        id="vencimento"
        rotulo="Vencimento (opcional)"
        valorInicial={v?.vencimento ?? inicial.vencimento ?? ""}
        erro={e?.vencimento}
        dica="Depois do vencimento, o valor para de render. Deixe em branco se não tiver (liquidez diária sem prazo)."
      />
      )}
      {!editando && (
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold">{previdencia ? "Saldo do plano hoje (opcional)" : fundo ? "Já tenho este fundo (opcional)" : "Já tenho este título (opcional)"}</legend>
          <p className="text-sm text-muted">
            {previdencia
              ? "Informe o saldo do último extrato e a data dele. Se o plano ainda vai começar, deixe em branco e registre a primeira contribuição depois."
              : indexador === "informado"
                ? "Se a aplicação já existe, informe o valor bruto do extrato e a data dele. Se ainda vai aplicar, deixe em branco e registre a aplicação depois."
                : "Se a aplicação já existe, informe o valor bruto do extrato e a data dele: o app começa a calcular daí. Se ainda vai aplicar, deixe em branco e registre a aplicação depois."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoValor
              id="saldo_valor"
              rotulo={previdencia ? "Saldo no extrato" : "Valor bruto na data"}
              valorInicial={lerValor(v?.saldo_valor ?? "") ?? inicial.saldoValor}
              erro={e?.saldo_valor}
            />
            <CampoData
              id="saldo_data"
              rotulo="Data desse valor"
              valorInicial={v?.saldo_data || inicial.saldoData || hoje || ""}
              erro={e?.saldo_data}
            />
          </div>
          <CampoValor
            id="saldo_investido"
            rotulo={previdencia ? "Quanto já contribuiu no total (opcional)" : "Quanto aplicou no começo (opcional)"}
            valorInicial={lerValor(v?.saldo_investido ?? "") ?? inicial.saldoInvestido}
            erro={e?.saldo_investido}
            dica={
              previdencia
                ? "Aparece no extrato como total de contribuições. Sem esse valor, o rendimento é contado a partir do saldo de hoje."
                : "Sem esse valor, o rendimento é contado a partir do saldo de hoje."
            }
          />
        </fieldset>
      )}
      <Observacao id="titulo_observacao" inicial={v?.observacao ?? inicial.observacao} erro={e?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : editando ? "Salvar alterações" : previdencia ? "Cadastrar plano" : fundo ? "Cadastrar fundo" : "Cadastrar título"}
        </Botao>
        <Link
          href={editando ? `/patrimonio/investimentos/renda-fixa/${inicial.id}` : "/patrimonio/investimentos"}
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}

const ROTULOS: Record<TipoMovimento, { botao: string; valor: string; data: string }> = {
  saldo_inicial: { botao: "Registrar saldo inicial", valor: "Valor bruto na data", data: "Data do saldo" },
  aplicacao: { botao: "Registrar aplicação", valor: "Valor aplicado", data: "Data da aplicação" },
  resgate: { botao: "Registrar resgate", valor: "Valor resgatado (bruto)", data: "Data do resgate" },
  valor_informado: { botao: "Atualizar pelo extrato", valor: "Valor bruto no extrato", data: "Data do extrato" },
};

const ROTULOS_PREVIDENCIA: Record<TipoMovimento, { botao: string; valor: string; data: string }> = {
  saldo_inicial: { botao: "Registrar saldo inicial", valor: "Saldo no extrato", data: "Data do saldo" },
  aplicacao: { botao: "Registrar contribuição", valor: "Valor da contribuição", data: "Data da contribuição" },
  resgate: { botao: "Registrar resgate", valor: "Valor resgatado (bruto)", data: "Data do resgate" },
  valor_informado: { botao: "Atualizar pelo extrato", valor: "Saldo no extrato", data: "Data do extrato" },
};

/** Para a contribuição da previdência virar também uma despesa paga. */
export type OpcoesDespesa = { contas: GrupoDeOpcoes[]; categorias: GrupoDeOpcoes[]; contaSugerida?: string; categoriaSugerida?: string };

/** Saldo inicial, aplicação (contribuição, na previdência), resgate ou valor do extrato. */
export function FormMovimento({
  tituloId,
  hoje,
  temSaldoInicial = false,
  semMovimentos = false,
  inicial,
  previdencia,
  soExtrato = false,
}: {
  tituloId: string;
  hoje: string;
  temSaldoInicial?: boolean;
  semMovimentos?: boolean;
  /** Valor trazido do cadastro de conta (renda fixa que já existe). */
  inicial?: { tipo: TipoMovimento; valor?: number; data?: string; investido?: number };
  /** Plano de previdência: contribuição em vez de aplicação, com a despesa em Lançamentos. */
  previdencia?: OpcoesDespesa;
  /** Sem estimativa: o valor é o do último extrato. */
  soExtrato?: boolean;
}) {
  const [estado, acao, salvando] = useActionState(salvarMovimento, {} as EstadoRendaFixa);
  const v = estado.valores;
  const e = estado.erros;
  const [tipo, setTipo] = useState<TipoMovimento>(
    (v?.tipo as TipoMovimento) || inicial?.tipo || (semMovimentos ? "aplicacao" : "valor_informado"),
  );
  const [total, setTotal] = useState(v?.resgate_total === "sim");
  const [despesa, setDespesa] = useState(v ? v.lancar_despesa === "sim" : true);
  const r = (previdencia ? ROTULOS_PREVIDENCIA : ROTULOS)[tipo];
  const opcoes: [TipoMovimento, string][] = [
    ...(temSaldoInicial ? [] : [["saldo_inicial", "Saldo inicial"] as [TipoMovimento, string]]),
    ["aplicacao", previdencia ? "Contribuição" : "Aplicação"],
    ["resgate", "Resgate"],
    ["valor_informado", previdencia ? "Saldo do extrato" : "Valor do extrato"],
  ];
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="titulo_id" value={tituloId} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-sm font-semibold">O que aconteceu</legend>
        {opcoes.map(([valor, rotulo]) => (
          <label key={valor} className={opcao(tipo === valor)}>
            <Radio name="tipo" value={valor} checked={tipo === valor} onChange={() => setTipo(valor)} />
            {rotulo}
          </label>
        ))}
      </fieldset>
      {e?.tipo && <p className="text-sm text-neg">{e.tipo}</p>}
      {tipo === "saldo_inicial" && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          {previdencia
            ? "Para o plano que você já tem: o saldo que aparece no extrato numa data. Se souber, informe também quanto já contribuiu no total, para ver o rendimento."
            : soExtrato
              ? "Para a aplicação que você já tem: o valor bruto que aparece no extrato numa data. Se souber, informe também quanto aplicou no começo, para ver o rendimento."
              : "Para o título que você já tem: o valor bruto que aparece no extrato numa data. Daí em diante o app calcula o rendimento. Se souber, informe também quanto aplicou no começo, para ver o rendimento total."}
        </p>
      )}
      {tipo === "valor_informado" && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          {previdencia
            ? "Digite o saldo que aparece no extrato do plano: ele passa a valer a partir daquela data."
            : soExtrato
              ? "Digite o valor bruto (antes do imposto) que aparece no extrato: ele passa a valer a partir daquela data."
              : "O cálculo do app é uma estimativa. Quando quiser acertar, digite o valor bruto (antes do imposto) que aparece no extrato: ele substitui o calculado naquela data, e o rendimento continua a partir dele."}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoData id="data" rotulo={r.data} valorInicial={v?.data || inicial?.data || hoje} erro={e?.data} />
        <CampoValor key={`valor-${tipo}`} id="valor" rotulo={r.valor} valorInicial={lerValor(v?.valor ?? "") ?? inicial?.valor} erro={e?.valor} />
      </div>
      {tipo === "saldo_inicial" && (
        <CampoValor
          id="investido"
          rotulo="Quanto aplicou no começo (opcional)"
          valorInicial={lerValor(v?.investido ?? "") ?? inicial?.investido}
          erro={e?.investido}
          dica="Sem esse valor, o rendimento é contado a partir do saldo inicial."
        />
      )}
      {previdencia && tipo === "aplicacao" && (
        <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <label className="flex cursor-pointer gap-3">
            <Caixa name="lancar_despesa" value="sim" checked={despesa} onChange={(x) => setDespesa(x.target.checked)} className="mt-1" />
            <span>
              <span className="font-semibold">Lançar também como despesa paga</span>
              <span className="block text-sm text-muted">
                Cria a despesa em Lançamentos, na conta de onde o dinheiro saiu. Desmarque se ela já está lançada (por exemplo, veio
                no extrato importado).
              </span>
            </span>
          </label>
          {despesa && (
            <div className="grid gap-4 sm:grid-cols-2">
              <SelecaoAgrupada
                key={`dconta-${v?.despesa_conta_id ?? ""}`}
                id="despesa_conta_id"
                rotulo="Conta de onde saiu"
                grupos={previdencia.contas}
                valorInicial={v?.despesa_conta_id ?? previdencia.contaSugerida ?? ""}
                erro={e?.despesa_conta_id}
              />
              <SelecaoAgrupada
                key={`dcat-${v?.despesa_categoria_id ?? ""}`}
                id="despesa_categoria_id"
                rotulo="Categoria da despesa"
                grupos={previdencia.categorias}
                valorInicial={v?.despesa_categoria_id ?? previdencia.categoriaSugerida ?? ""}
                erro={e?.despesa_categoria_id}
              />
            </div>
          )}
        </div>
      )}
      {tipo === "resgate" && (
        <label className="flex cursor-pointer gap-3">
          <Caixa name="resgate_total" value="sim" checked={total} onChange={(x) => setTotal(x.target.checked)} className="mt-1" />
          <span>
            <span className="font-semibold">Resgatei tudo</span>
            <span className="block text-sm text-muted">
              {previdencia ? "O plano fica zerado e vai para a lista dos encerrados." : "O título fica zerado e vai para a lista dos encerrados."}
            </span>
          </span>
        </label>
      )}
      <Observacao inicial={v?.observacao} erro={e?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : r.botao}
        </Botao>
      </div>
    </form>
  );
}

/** Exclusão em dois passos. */
export function ExcluirTitulo({ id, nome, previdencia = false }: { id: string; nome: string; previdencia?: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, acao, excluindo] = useActionState(excluirTitulo, {} as EstadoRendaFixa);
  if (!confirmando)
    return (
      <Botao variante="secundario" onClick={() => setConfirmando(true)}>
        {previdencia ? "Excluir plano" : "Excluir título"}
      </Botao>
    );
  return (
    <form action={acao} className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-neg/5 p-4">
      <input type="hidden" name="id" value={id} />
      {previdencia && <input type="hidden" name="previdencia" value="1" />}
      <p className="font-semibold">Excluir {nome} de vez?</p>
      <p className="text-sm text-muted">
        {previdencia
          ? "Todas as contribuições, resgates e saldos deste plano somem, inclusive dos meses passados do gráfico do patrimônio. As despesas das contribuições continuam em Lançamentos. Se você resgatou tudo, prefira registrar o resgate: o histórico fica."
          : "Todas as aplicações, resgates e valores deste título somem, inclusive dos meses passados do gráfico do patrimônio. Se você resgatou tudo, prefira registrar o resgate: o histórico fica."}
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
