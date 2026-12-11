"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AvisoErro } from "@/components/campo";
import { Ajuda } from "@/components/ui/ajuda";
import { Botao } from "@/components/ui/botao";
import { CampoData, CampoValor } from "@/components/ui/campos";
import { lerValor } from "@/lib/dinheiro";
import { REGIMES, formatarCnpj } from "@/lib/empresas";
import { acertarMistura, excluirEmpresa, informarParticipacao, ligarContas, salvarEmpresa, type EstadoEmpresa } from "./acoes";

export type DadosEmpresa = {
  id?: string;
  nome?: string;
  razao_social?: string | null;
  cnpj?: string | null;
  regime?: string;
  participacao?: number;
  atividade?: string | null;
  observacao?: string | null;
  data_saida?: string | null;
};

const estiloCampo = (erro?: string) =>
  `min-h-11 rounded-lg border bg-surface px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-accent ${erro ? "border-neg" : "border-line"}`;

/** Campo de texto com rótulo, dica e erro (pode ser opcional). */
function CampoTexto({
  id,
  rotulo,
  valorInicial,
  erro,
  dica,
  obrigatorio = false,
  modo,
  ajuda,
}: {
  id: string;
  rotulo: string;
  valorInicial?: string;
  erro?: string;
  dica?: string;
  obrigatorio?: boolean;
  modo?: "decimal" | "numeric";
  ajuda?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
        {rotulo}
        {!obrigatorio && <span className="font-normal text-muted">(opcional)</span>}
        {ajuda}
      </label>
      <input
        id={id}
        name={id}
        defaultValue={valorInicial}
        required={obrigatorio}
        autoComplete="off"
        inputMode={modo}
        aria-invalid={Boolean(erro)}
        aria-describedby={erro || dica ? `${id}-ajuda` : undefined}
        className={estiloCampo(erro)}
      />
      {(erro || dica) && (
        <p id={`${id}-ajuda`} className={`text-sm ${erro ? "text-neg" : "text-muted"}`}>
          {erro ?? dica}
        </p>
      )}
    </div>
  );
}

const numero = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));

export function FormEmpresa({ inicial, hoje }: { inicial: DadosEmpresa; hoje: string }) {
  const [estado, acao, salvando] = useActionState(salvarEmpresa, {} as EstadoEmpresa);
  const v = estado.valores;
  const e = estado.erros ?? {};
  const editando = Boolean(inicial.id);
  const [encerrada, setEncerrada] = useState(Boolean(inicial.data_saida));
  const regimeInicial = v?.regime ?? inicial.regime ?? "";
  return (
    <form action={acao} className="flex flex-col gap-4" noValidate>
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <CampoTexto
        id="nome"
        rotulo="Nome da empresa"
        obrigatorio
        valorInicial={v?.nome ?? inicial.nome ?? ""}
        erro={e.nome}
        dica="O nome com que você chama a empresa, como o nome fantasia."
      />
      <CampoTexto id="razao_social" rotulo="Razão social" valorInicial={v?.razao_social ?? inicial.razao_social ?? ""} erro={e.razao_social} />
      <CampoTexto
        id="cnpj"
        rotulo="CNPJ"
        modo="numeric"
        valorInicial={v?.cnpj ?? formatarCnpj(inicial.cnpj)}
        erro={e.cnpj}
        dica="Só para você identificar a empresa. O app confere os números, mas não consulta nada fora."
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="regime" className="flex items-center gap-2 text-sm font-semibold">
          Regime de tributação
          <Ajuda titulo="Regime de tributação">
            Está no cartão do CNPJ ou com o seu contador. Serve só para organizar: o app não calcula os impostos da empresa.
          </Ajuda>
        </label>
        <select
          id="regime"
          name="regime"
          defaultValue={regimeInicial}
          key={regimeInicial}
          aria-invalid={Boolean(e.regime)}
          className={estiloCampo(e.regime)}
        >
          <option value="" disabled>
            Escolha…
          </option>
          {REGIMES.map((r) => (
            <option key={r.valor} value={r.valor}>
              {r.rotulo}
            </option>
          ))}
        </select>
        {e.regime && <p className="text-sm text-neg">{e.regime}</p>}
      </div>
      <CampoTexto
        id="participacao"
        rotulo="Sua participação (%)"
        obrigatorio
        modo="decimal"
        valorInicial={v?.participacao ?? (numero(inicial.participacao) || (editando ? "" : "100"))}
        erro={e.participacao}
        dica="100 se a empresa é só sua; 50 se você tem metade das cotas."
      />
      <CampoTexto id="atividade" rotulo="Atividade" valorInicial={v?.atividade ?? inicial.atividade ?? ""} erro={e.atividade} dica="Ex.: consultório odontológico, escritório de advocacia." />
      <CampoTexto id="observacao" rotulo="Observação" valorInicial={v?.observacao ?? inicial.observacao ?? ""} erro={e.observacao} />

      {!editando && (
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
            Quanto vale a sua parte (opcional)
            <Ajuda titulo="Quanto vale a sua parte">
              Entra no seu patrimônio como &ldquo;Participação em&rdquo; esta empresa. Pode ser o capital social da sua parte,
              uma avaliação ou uma estimativa sua; dá para atualizar quando quiser. O dinheiro nas contas da empresa não
              entra no seu patrimônio pessoal, para não contar duas vezes.
            </Ajuda>
          </legend>
          <CampoValor id="valor" rotulo="Valor da sua parte" valorInicial={v?.valor ? (lerValor(v.valor) ?? undefined) : undefined} erro={e.valor} dica="Ex.: 50.000,00. Em branco, você informa depois." />
          <CampoData id="data" rotulo="Data do valor" valorInicial={v?.data || hoje} erro={e.data} />
        </fieldset>
      )}

      {editando && (
        <label className="flex cursor-pointer gap-3 rounded-lg border border-line p-4">
          <input type="checkbox" checked={encerrada} onChange={(x) => setEncerrada(x.target.checked)} className="mt-1" />
          <span>
            <span className="font-semibold">Saí da sociedade ou a empresa foi encerrada</span>
            <span className="block text-sm text-muted">A participação sai do patrimônio a partir da data. O histórico continua.</span>
          </span>
        </label>
      )}
      {editando && encerrada && (
        <CampoData id="data_saida" rotulo="Desde quando" valorInicial={v?.data_saida || inicial.data_saida || hoje} erro={e.data_saida} />
      )}

      <AvisoErro mensagem={estado.mensagem} />
      <div className="flex flex-wrap gap-3 pt-2">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : editando ? "Salvar alterações" : "Cadastrar empresa"}
        </Botao>
        <Link href={inicial.id ? `/empresas/${inicial.id}` : "/empresas"} className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

export type ContaParaLigar = { id: string; nome: string; daEmpresa: boolean; deOutra: string | null };

/** Marca quais contas são desta empresa. */
export function LigarContas({ empresaId, contas }: { empresaId: string; contas: ContaParaLigar[] }) {
  const [estado, acao, salvando] = useActionState(ligarContas, {} as EstadoEmpresa);
  if (contas.length === 0)
    return (
      <p className="text-sm text-muted">
        Você ainda não tem contas cadastradas. <Link href="/contas/nova" className="font-semibold text-accent underline">Cadastrar conta</Link>
      </p>
    );
  return (
    <form action={acao} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={empresaId} />
      <ul className="flex flex-col gap-1">
        {contas.map((c) => (
          <li key={c.id}>
            <label className={`flex min-h-11 items-center gap-3 rounded-lg px-2 ${c.deOutra ? "text-muted" : "cursor-pointer hover:bg-bg"}`}>
              <input type="checkbox" name="conta" value={c.id} defaultChecked={c.daEmpresa} disabled={Boolean(c.deOutra)} />
              <span>
                {c.nome}
                {c.deOutra && <span className="block text-xs">É da empresa {c.deOutra}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" variante="secundario" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar contas da empresa"}
        </Botao>
      </div>
    </form>
  );
}

/** Informa o valor da parte quando a empresa ainda não está no patrimônio. */
export function InformarParticipacao({ empresaId, hoje }: { empresaId: string; hoje: string }) {
  const [estado, acao, salvando] = useActionState(informarParticipacao, {} as EstadoEmpresa);
  return (
    <form action={acao} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={empresaId} />
      <CampoValor id="valor" rotulo="Valor da sua parte" valorInicial={estado.valores?.valor ? (lerValor(estado.valores.valor) ?? undefined) : undefined} erro={estado.erros?.valor} dica="Capital social da sua parte, uma avaliação ou uma estimativa sua." />
      <CampoData id="data" rotulo="Data do valor" valorInicial={estado.valores?.data || hoje} erro={estado.erros?.data} />
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Colocar no patrimônio"}
        </Botao>
      </div>
    </form>
  );
}

export function ExcluirEmpresa({ empresaId, temParticipacao }: { empresaId: string; temParticipacao: boolean }) {
  const [estado, acao, excluindo] = useActionState(excluirEmpresa, {} as EstadoEmpresa);
  const [certeza, setCerteza] = useState(false);
  return (
    <form action={acao} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={empresaId} />
      <p className="text-sm text-muted">
        As contas da empresa continuam, com todos os lançamentos, e voltam a contar como suas. Se você só saiu da
        sociedade, prefira marcar isso em &ldquo;Editar&rdquo;.
      </p>
      {temParticipacao && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name="apagar_participacao" value="sim" />
          Apagar também a participação do patrimônio, com o histórico de valores
        </label>
      )}
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={certeza} onChange={(x) => setCerteza(x.target.checked)} />
        Quero apagar esta empresa
      </label>
      <AvisoErro mensagem={estado.mensagem} />
      <div>
        <Botao type="submit" variante="perigo" disabled={!certeza || excluindo}>
          {excluindo ? "Apagando…" : "Apagar empresa"}
        </Botao>
      </div>
    </form>
  );
}

/** Acerto de um lançamento misturado (R24, etapa 3), na tela da empresa. */
export function AcertarMistura({
  empresaId,
  id,
  acerto,
  acertos,
}: {
  empresaId: string;
  id: string;
  acerto: string | null;
  acertos: { valor: string; rotulo: string }[];
}) {
  const [estado, acao, salvando] = useActionState(acertarMistura, {} as EstadoEmpresa);
  return (
    <form action={acao} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="empresa" value={empresaId} />
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`acerto-${id}`} className="sr-only">
        Como acertar
      </label>
      <select
        id={`acerto-${id}`}
        name="acerto"
        defaultValue={acerto ?? ""}
        className="min-h-10 w-full min-w-0 max-w-full rounded-lg border border-line bg-surface px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-auto"
      >
        <option value="">Decidir depois</option>
        {acertos.map((a) => (
          <option key={a.valor} value={a.valor}>
            {a.rotulo}
          </option>
        ))}
      </select>
      <Botao type="submit" variante="secundario" disabled={salvando}>
        {salvando ? "Salvando…" : "Salvar acerto"}
      </Botao>
      <AvisoErro mensagem={estado.mensagem} />
    </form>
  );
}
