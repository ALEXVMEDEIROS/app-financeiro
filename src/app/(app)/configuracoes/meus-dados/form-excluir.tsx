"use client";

import { useActionState } from "react";
import { AvisoErro } from "@/components/campo";
import { pedirExclusao, type EstadoExclusao } from "./acoes";

export function FormExcluir({ email }: { email: string }) {
  const [estado, acao, enviando] = useActionState(pedirExclusao, {} as EstadoExclusao);
  return (
    <form action={acao} className="flex flex-col gap-3">
      <label htmlFor="confirmacao" className="text-sm font-semibold">
        Para confirmar, digite o e-mail da sua conta: <span className="break-all font-normal">{email}</span>
      </label>
      <input
        id="confirmacao"
        name="confirmacao"
        type="email"
        autoComplete="off"
        required
        className="min-h-11 rounded-lg border border-line bg-bg px-3"
      />
      <AvisoErro mensagem={estado.mensagem} />
      <button
        type="submit"
        disabled={enviando}
        className="inline-flex min-h-11 w-fit items-center justify-center rounded-lg bg-neg px-5 font-semibold text-white hover:opacity-90 disabled:opacity-60"
      >
        {enviando ? "Registrando…" : "Pedir a exclusão da conta"}
      </button>
    </form>
  );
}
