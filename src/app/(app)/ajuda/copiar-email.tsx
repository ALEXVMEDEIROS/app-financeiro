"use client";

import { useState } from "react";
import { Botao } from "@/components/ui/botao";

/** Para quem não tem programa de e-mail no aparelho: copia o endereço. */
export function CopiarEmail({ email }: { email: string }) {
  const [aviso, setAviso] = useState("");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setAviso("E-mail copiado.");
    } catch {
      setAviso("Não foi possível copiar. Selecione o endereço acima.");
    }
  };
  return (
    <>
      <Botao variante="secundario" onClick={copiar}>
        Copiar e-mail
      </Botao>
      <span role="status" className="text-sm text-muted">
        {aviso}
      </span>
    </>
  );
}
