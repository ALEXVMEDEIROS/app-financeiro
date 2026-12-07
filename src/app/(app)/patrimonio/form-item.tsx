"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AvisoErro, Campo } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { CampoData, CampoValor, SelecaoAgrupada } from "@/components/ui/campos";
import { TIPOS_BEM, TIPOS_DIVIDA, type Especie } from "@/lib/patrimonio";
import { excluirItem, registrarValor, salvarItem, type EstadoItem } from "./acoes";

export type DadosItem = {
  id?: string;
  nome?: string;
  tipo?: string;
  observacao?: string | null;
  dataFim?: string | null;
  bemId?: string | null;
};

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
}: {
  especie: Especie;
  inicial: DadosItem;
  hoje: string;
  /** Para ligar a dívida a um bem (opcional). */
  bens?: { id: string; nome: string }[];
}) {
  const [estado, acao, salvando] = useActionState(salvarItem, {} as EstadoItem);
  const editando = Boolean(inicial.id);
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
        grupos={[{ grupo: "", opcoes: [...(especie === "bem" ? TIPOS_BEM : TIPOS_DIVIDA)] }]}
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
      {!editando && (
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
      {editando && <CampoData id="data_fim" rotulo={t.fim} valorInicial={inicial.dataFim ?? ""} erro={estado.erros?.data_fim} dica={t.dicaFim} />}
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
export function FormValor({ especie, id, hoje }: { especie: Especie; id: string; hoje: string }) {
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
      <p className="text-xs text-muted">Na mesma data, o valor novo substitui o anterior.</p>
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
