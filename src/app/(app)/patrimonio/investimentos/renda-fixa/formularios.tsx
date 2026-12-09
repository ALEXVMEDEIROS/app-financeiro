"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { AvisoErro, Campo } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { CampoData, CampoValor, SelecaoAgrupada, type GrupoDeOpcoes } from "@/components/ui/campos";
import { lerValor } from "@/lib/dinheiro";
import { INDEXADORES, TIPOS_RENDA_FIXA, type TipoMovimento } from "@/lib/renda-fixa";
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

export type DadosTitulo = {
  id?: string;
  tipo?: string;
  nome?: string;
  indexador?: string;
  taxa?: string;
  vencimento?: string | null;
  contaId?: string | null;
  observacao?: string | null;
  /** Só no cadastro: o título que a pessoa já tem entra com o saldo inicial. */
  saldoValor?: number;
  saldoData?: string;
  saldoInvestido?: number;
};

/** Cadastro e edição do título (tipo, nome, como rende, vencimento, conta). */
export function FormTitulo({ inicial = {}, contas, hoje }: { inicial?: DadosTitulo; contas: GrupoDeOpcoes[]; hoje?: string }) {
  const [estado, acao, salvando] = useActionState(salvarTitulo, {} as EstadoRendaFixa);
  const router = useRouter();
  const v = estado.valores;
  const e = estado.erros;
  const editando = Boolean(inicial.id);
  const temContas = contas[0]?.opcoes.length > 0;
  const [indexador, setIndexador] = useState(v?.indexador || inicial.indexador || "cdi");
  const taxa = ROTULO_TAXA[indexador] ?? ROTULO_TAXA.cdi;
  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <SelecaoAgrupada
        key={`tipo-${v?.tipo ?? ""}`}
        id="tipo"
        rotulo="Tipo"
        grupos={[{ grupo: "", opcoes: [...TIPOS_RENDA_FIXA] }]}
        valorInicial={v?.tipo ?? inicial.tipo}
        erro={e?.tipo}
      />
      <Campo
        key={`nome-${v?.nome ?? ""}`}
        id="nome"
        rotulo="Nome"
        autoComplete="off"
        valorInicial={v?.nome ?? inicial.nome}
        erro={e?.nome}
        dica='Do jeito que você reconhece, como "CDB Banco X 2028" ou "Tesouro IPCA+ 2035".'
      />
      <div className="flex flex-col gap-2">
        {temContas ? (
          <SelecaoAgrupada
            key={`conta-${v?.conta_id ?? inicial.contaId ?? ""}`}
            id="conta_id"
            rotulo="Banco ou corretora"
            grupos={contas}
            valorInicial={v?.conta_id ?? inicial.contaId ?? ""}
            erro={e?.conta_id}
            dica="A instituição onde a aplicação está. Aplicar e resgatar aqui não muda o saldo da conta."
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
            if (inicial.id) q.set("titulo", inicial.id);
            for (const c of ["tipo", "nome", "indexador", "taxa", "vencimento"]) if (campo(c)) q.set(c, campo(c));
            // O valor de hoje do título vai junto: na conta nova ele aparece já preenchido.
            if (campo("saldo_valor")) q.set("aplicado", campo("saldo_valor"));
            if (campo("saldo_data")) q.set("data", campo("saldo_data"));
            if (campo("saldo_investido")) q.set("investido", campo("saldo_investido"));
            router.push(`/contas/nova?${q.toString()}`);
          }}
          className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          + Cadastrar nova conta (banco ou corretora)
        </button>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
          Como rende
          <Ajuda titulo="Como rende">
            Está no comprovante da aplicação ou no app do banco ou da corretora. Pós-fixado acompanha o CDI ou a Selic
            (ex.: 100% do CDI); o atrelado à inflação paga o IPCA mais uma taxa; o prefixado paga uma taxa ao ano
            definida na compra.
          </Ajuda>
        </legend>
        <div className="flex flex-wrap gap-2">
          {INDEXADORES.map((i) => (
            <label key={i.valor} className={opcao(indexador === i.valor)}>
              <Radio name="indexador" value={i.valor} checked={indexador === i.valor} onChange={() => setIndexador(i.valor)} />
              {i.rotulo}
            </label>
          ))}
        </div>
        {e?.indexador && <p className="text-sm text-neg">{e.indexador}</p>}
      </fieldset>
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
      <CampoData
        key={`venc-${v?.vencimento ?? ""}`}
        id="vencimento"
        rotulo="Vencimento (opcional)"
        valorInicial={v?.vencimento ?? inicial.vencimento ?? ""}
        erro={e?.vencimento}
        dica="Depois do vencimento, o valor para de render. Deixe em branco se não tiver (liquidez diária sem prazo)."
      />
      {!editando && (
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Já tenho este título (opcional)</legend>
          <p className="text-sm text-muted">
            Se a aplicação já existe, informe o valor bruto do extrato e a data dele: o app começa a calcular daí. Se ainda
            vai aplicar, deixe em branco e registre a aplicação depois.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoValor
              id="saldo_valor"
              rotulo="Valor bruto na data"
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
            rotulo="Quanto aplicou no começo (opcional)"
            valorInicial={lerValor(v?.saldo_investido ?? "") ?? inicial.saldoInvestido}
            erro={e?.saldo_investido}
            dica="Sem esse valor, o rendimento é contado a partir do saldo de hoje."
          />
        </fieldset>
      )}
      <Observacao id="titulo_observacao" inicial={v?.observacao ?? inicial.observacao} erro={e?.observacao} />
      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : editando ? "Salvar alterações" : "Cadastrar título"}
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

/** Saldo inicial, aplicação, resgate ou valor do extrato. */
export function FormMovimento({
  tituloId,
  hoje,
  temSaldoInicial = false,
  semMovimentos = false,
  inicial,
}: {
  tituloId: string;
  hoje: string;
  temSaldoInicial?: boolean;
  semMovimentos?: boolean;
  /** Valor trazido do cadastro de conta (renda fixa que já existe). */
  inicial?: { tipo: TipoMovimento; valor?: number; data?: string; investido?: number };
}) {
  const [estado, acao, salvando] = useActionState(salvarMovimento, {} as EstadoRendaFixa);
  const v = estado.valores;
  const e = estado.erros;
  const [tipo, setTipo] = useState<TipoMovimento>(
    (v?.tipo as TipoMovimento) || inicial?.tipo || (semMovimentos ? "aplicacao" : "valor_informado"),
  );
  const [total, setTotal] = useState(v?.resgate_total === "sim");
  const r = ROTULOS[tipo];
  const opcoes: [TipoMovimento, string][] = [
    ...(temSaldoInicial ? [] : [["saldo_inicial", "Saldo inicial"] as [TipoMovimento, string]]),
    ["aplicacao", "Aplicação"],
    ["resgate", "Resgate"],
    ["valor_informado", "Valor do extrato"],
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
          Para o título que você já tem: o valor bruto que aparece no extrato numa data. Daí em diante o app calcula o
          rendimento. Se souber, informe também quanto aplicou no começo, para ver o rendimento total.
        </p>
      )}
      {tipo === "valor_informado" && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          O cálculo do app é uma estimativa. Quando quiser acertar, digite o valor bruto (antes do imposto) que aparece no
          extrato: ele substitui o calculado naquela data, e o rendimento continua a partir dele.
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
      {tipo === "resgate" && (
        <label className="flex cursor-pointer gap-3">
          <input type="checkbox" name="resgate_total" value="sim" checked={total} onChange={(x) => setTotal(x.target.checked)} className="mt-1" />
          <span>
            <span className="font-semibold">Resgatei tudo</span>
            <span className="block text-sm text-muted">O título fica zerado e vai para a lista dos encerrados.</span>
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
export function ExcluirTitulo({ id, nome }: { id: string; nome: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, acao, excluindo] = useActionState(excluirTitulo, {} as EstadoRendaFixa);
  if (!confirmando)
    return (
      <Botao variante="secundario" onClick={() => setConfirmando(true)}>
        Excluir título
      </Botao>
    );
  return (
    <form action={acao} className="flex flex-col gap-3 rounded-xl border border-neg/40 bg-neg/5 p-4">
      <input type="hidden" name="id" value={id} />
      <p className="font-semibold">Excluir {nome} de vez?</p>
      <p className="text-sm text-muted">
        Todas as aplicações, resgates e valores deste título somem, inclusive dos meses passados do gráfico do patrimônio.
        Se você resgatou tudo, prefira registrar o resgate: o histórico fica.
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
