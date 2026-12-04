"use client";

import { startTransition, useActionState, useState } from "react";
import { Botao } from "@/components/ui/botao";
import { CampoValor } from "@/components/ui/campos";
import { formatarData } from "@/lib/datas";
import { descricaoDosMeses, lerDia, lerMeses, primeiroMesSugerido, vencimentoNoMes } from "@/lib/contas-fixas";
import { salvarCategoria, salvarContaFixa, type EstadoCategoria, type EstadoFixa } from "../acoes";

const campo = (erro?: string) =>
  `min-h-11 w-full rounded-lg border bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
    erro ? "border-neg" : "border-line"
  }`;

function Erro({ id, texto }: { id: string; texto?: string }) {
  return texto ? (
    <p id={id} className="text-sm text-neg">
      {texto}
    </p>
  ) : null;
}

/** Nome e grupo da categoria. */
export function FormCategoria({
  id,
  nome,
  grupoId,
  grupos,
}: {
  id: string;
  nome: string;
  grupoId: string;
  grupos: { id: string; nome: string }[];
}) {
  const [estado, enviar, salvando] = useActionState<EstadoCategoria, FormData>(salvarCategoria, {});
  return (
    <form action={enviar} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4">
      <input type="hidden" name="id" value={id} />
      {estado.mensagem && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
          {estado.mensagem}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="nome" className="text-sm font-semibold">
          Nome
        </label>
        <input
          id="nome"
          name="nome"
          defaultValue={nome}
          maxLength={60}
          autoComplete="off"
          aria-invalid={Boolean(estado.erros?.nome)}
          aria-describedby="nome-erro"
          className={campo(estado.erros?.nome)}
        />
        <Erro id="nome-erro" texto={estado.erros?.nome} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="grupo_id" className="text-sm font-semibold">
          Grupo
        </label>
        <select
          id="grupo_id"
          name="grupo_id"
          defaultValue={grupoId}
          aria-invalid={Boolean(estado.erros?.grupo)}
          aria-describedby="grupo-ajuda"
          className={campo(estado.erros?.grupo)}
        >
          {grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome}
            </option>
          ))}
        </select>
        <p id="grupo-ajuda" className={`text-sm ${estado.erros?.grupo ? "text-neg" : "text-muted"}`}>
          {estado.erros?.grupo ?? "Ao mudar de grupo, os lançamentos desta categoria vão junto nos relatórios."}
        </p>
      </div>
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </Botao>
      </div>
    </form>
  );
}

export type ErrosFixa = EstadoFixa["erros"];
export type ValoresFixa = EstadoFixa["valores"];

/**
 * Campos da conta fixa (valor, dia, conta e, ao criar, o primeiro mês). Usados na
 * tela da categoria e no "+ Nova categoria" dos grupos de despesa.
 */
export function CamposContaFixa({
  contas,
  hoje,
  inicial,
  erros,
  valores,
  comInicio,
  inicioAtual,
}: {
  contas: { id: string; nome: string }[];
  hoje: string;
  inicial?: { valor: number; dia: number; conta: string; meses: number | null };
  erros?: ErrosFixa;
  valores?: ValoresFixa;
  comInicio: boolean;
  /** Primeiro mês já gravado ("AAAA-MM"), na edição. */
  inicioAtual?: string;
}) {
  const [dia, setDia] = useState<string>(valores?.dia ?? (inicial ? String(inicial.dia) : ""));
  const diaLido = lerDia(dia);
  const mesAtual = hoje.slice(0, 7);
  const [inicio, setInicio] = useState<string>(valores?.inicio ?? "");
  const inicioUsado = inicio || (diaLido ? primeiroMesSugerido(hoje, diaLido) : mesAtual);
  const [meses, setMeses] = useState<string>(valores?.meses ?? (inicial?.meses ? String(inicial.meses) : ""));
  const mesesLidos = lerMeses(meses);
  const n = "meses" in mesesLidos ? mesesLidos.meses : null;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor id="valor" rotulo="Valor de todo mês" valorInicial={inicial?.valor} erro={erros?.valor} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="dia" className="text-sm font-semibold">
            Dia do vencimento
          </label>
          <input
            id="dia"
            name="dia"
            inputMode="numeric"
            autoComplete="off"
            placeholder="10"
            value={dia}
            onChange={(e) => setDia(e.target.value)}
            aria-invalid={Boolean(erros?.dia)}
            aria-describedby="dia-ajuda"
            className={`${campo(erros?.dia)} max-w-28 text-right tabular-nums`}
          />
          <p id="dia-ajuda" className={`text-sm ${erros?.dia ? "text-neg" : "text-muted"}`}>
            {erros?.dia ?? (diaLido && diaLido >= 29 ? "Em mês mais curto, vence no último dia." : "De 1 a 31.")}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="conta" className="text-sm font-semibold">
          Sai da conta
        </label>
        <select
          id="conta"
          name="conta"
          defaultValue={valores?.conta ?? inicial?.conta ?? (contas.length === 1 ? contas[0].id : "")}
          aria-invalid={Boolean(erros?.conta)}
          aria-describedby="conta-erro"
          className={campo(erros?.conta)}
        >
          <option value="" disabled>
            Escolha…
          </option>
          {contas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <Erro id="conta-erro" texto={erros?.conta} />
      </div>
      {comInicio && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inicio" className="text-sm font-semibold">
            Primeira conta em
          </label>
          <input
            id="inicio"
            name="inicio"
            type="month"
            min={mesAtual}
            max="2100-12"
            value={inicioUsado}
            onChange={(e) => setInicio(e.target.value)}
            aria-invalid={Boolean(erros?.inicio)}
            aria-describedby="inicio-ajuda"
            className={`${campo(erros?.inicio)} max-w-56`}
          />
          <p id="inicio-ajuda" className={`text-sm ${erros?.inicio ? "text-neg" : "text-muted"}`}>
            {erros?.inicio ??
              (diaLido
                ? `A primeira despesa vence em ${formatarData(vencimentoNoMes(inicioUsado, diaLido))}. Se já lançou a deste mês, comece no próximo.`
                : "Se já lançou a deste mês, comece no próximo.")}
          </p>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="meses" className="text-sm font-semibold">
          Por quantos meses <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id="meses"
          name="meses"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Todo mês"
          value={meses}
          onChange={(e) => setMeses(e.target.value)}
          aria-invalid={Boolean(erros?.meses)}
          aria-describedby="meses-ajuda"
          className={`${campo(erros?.meses)} max-w-36 text-right tabular-nums`}
        />
        <p id="meses-ajuda" className={`text-sm ${erros?.meses ? "text-neg" : "text-muted"}`}>
          {erros?.meses ??
            (n
              ? `Fica ${descricaoDosMeses(comInicio ? inicioUsado : (inicioAtual ?? inicioUsado), n)}. Depois, para de criar.`
              : "Deixe vazio para todo mês, sem fim. Ex.: IPTU de março a dezembro = 10 meses começando em março.")}
        </p>
      </div>
    </>
  );
}

/** Conta fixa na tela da categoria: criar ou alterar. */
export function FormContaFixa({
  categoriaId,
  contas,
  hoje,
  inicial,
  inicioAtual,
}: {
  categoriaId: string;
  contas: { id: string; nome: string }[];
  hoje: string;
  inicial?: { valor: number; dia: number; conta: string; meses: number | null };
  inicioAtual?: string;
}) {
  const [estado, enviar, salvando] = useActionState<EstadoFixa, FormData>(salvarContaFixa, {});
  return (
    <form
      noValidate
      // Envio manual: com erro, os campos continuam como foram digitados.
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => enviar(dados));
      }}
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4"
    >
      <input type="hidden" name="categoria_id" value={categoriaId} />
      {estado.mensagem && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-neg" role="alert">
          {estado.mensagem}
        </p>
      )}
      <CamposContaFixa
        contas={contas}
        hoje={hoje}
        inicial={inicial}
        erros={estado.erros}
        valores={estado.valores}
        comInicio={!inicial}
        inicioAtual={inicioAtual}
      />
      <p className="text-sm text-muted">
        {inicial
          ? "Ao salvar, as despesas em aberto deste mês em diante passam a ter o valor, o dia e a conta novos. Se diminuir os meses, saem as em aberto depois do último mês. As já pagas não mudam."
          : "O Sobra Vida cria a despesa de cada mês, em aberto, até 12 meses à frente, e continua criando os meses seguintes. Você só marca como paga."}
      </p>
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : inicial ? "Salvar alteração" : "Salvar conta fixa"}
        </Botao>
      </div>
    </form>
  );
}
