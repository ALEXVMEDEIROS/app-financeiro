"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Ajuda } from "@/components/ui/ajuda";

/** Empresa da pessoa (R24), com as contas dela. */
export type EmpresaDona = { id: string; nome: string; contas: string[] };

/**
 * De quem é o investimento. Enquanto a pessoa não escolhe, acompanha a conta: conta da empresa,
 * investimento da empresa.
 */
export function useDeQuem(inicial: string | null | undefined, empresas: EmpresaDona[]) {
  const [dono, setDono] = useState(inicial ?? "");
  const [escolheu, setEscolheu] = useState(Boolean(inicial));
  return {
    dono,
    escolher: (id: string) => {
      setEscolheu(true);
      setDono(id);
    },
    aoMudarConta: (conta: string) => {
      if (!escolheu) setDono(empresas.find((e) => e.contas.includes(conta))?.id ?? "");
    },
  };
}

/** Campo "De quem é", nos cadastros de investimento. Sem empresa cadastrada, só um aviso curto. */
export function CampoDeQuem({
  dono,
  aoMudar,
  empresas,
}: {
  dono: string;
  aoMudar: (id: string) => void;
  empresas: EmpresaDona[];
}) {
  // Depois do envio o React limpa o formulário: a opção inicial acompanha a escolha (ver Radio).
  const ref = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    for (const o of ref.current?.options ?? []) o.defaultSelected = o.value === dono;
  }, [dono]);
  if (empresas.length === 0)
    return (
      <p className="text-sm text-muted">
        É de uma empresa sua?{" "}
        <Link href="/empresas/nova" className="font-semibold text-accent underline-offset-4 hover:underline">
          Cadastre a empresa
        </Link>{" "}
        primeiro, para não misturar com o que é seu.
      </p>
    );
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="empresa_id" className="flex items-center gap-2 text-sm font-semibold">
        De quem é
        <Ajuda titulo="De quem é">
          O que é da empresa aparece separado, com o total dela em destaque, e fica fora do total dos seus investimentos e do seu
          patrimônio (no patrimônio entra a sua parte na empresa). Dá para mudar quando quiser.
        </Ajuda>
      </label>
      <select
        ref={ref}
        id="empresa_id"
        name="empresa_id"
        value={dono}
        onChange={(e) => aoMudar(e.target.value)}
        className="min-h-11 rounded-lg border border-line bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <option value="">Meu (pessoa física)</option>
        {empresas.map((e) => (
          <option key={e.id} value={e.id}>
            Da empresa {e.nome}
          </option>
        ))}
      </select>
      {dono && <p className="text-sm text-muted">Fica fora dos seus investimentos e do seu patrimônio pessoal.</p>}
    </div>
  );
}

/** Aviso no alto das telas de um investimento da empresa. */
export function SeloDaEmpresa({ empresa }: { empresa: { id: string; nome: string } | null | undefined }) {
  if (!empresa) return null;
  return (
    <p className="self-start rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
      Da empresa{" "}
      <Link href={`/empresas/${empresa.id}`} className="font-semibold text-accent underline-offset-4 hover:underline">
        {empresa.nome}
      </Link>
      : não soma nos seus investimentos nem no seu patrimônio pessoal.
    </p>
  );
}
