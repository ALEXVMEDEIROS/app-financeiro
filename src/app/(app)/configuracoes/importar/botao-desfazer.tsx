"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { desfazerImportacao } from "./acoes";

function Confirmar({ quantidade }: { quantidade: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-neg px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
    >
      {pending ? "Desfazendo…" : `Sim, apagar ${quantidade} ${quantidade === 1 ? "lançamento" : "lançamentos"}`}
    </button>
  );
}

/** Desfazer em dois passos: o primeiro clique só pede confirmação. */
export function BotaoDesfazer({ id, quantidade }: { id: string; quantidade: number }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold hover:border-neg hover:text-neg"
      >
        Desfazer
      </button>
    );
  }
  return (
    <form action={desfazerImportacao} className="flex flex-col gap-2 sm:items-end">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-muted sm:text-right">
        Apaga os lançamentos desta importação, mesmo os que você editou depois, e as pessoas que ela cadastrou (se não
        forem usadas em outro lançamento).
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold hover:border-muted"
        >
          Cancelar
        </button>
        <Confirmar quantidade={quantidade} />
      </div>
    </form>
  );
}
