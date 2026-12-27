"use client";

import { useActionState } from "react";
import { CaixaAceite } from "@/app/cadastrar/form-cadastro";
import { CaixaOfertas } from "@/components/caixa-ofertas";
import { AvisoErro, BotaoEnviar } from "@/components/campo";
import { aceitarTermos, type EstadoAceite } from "./acoes";

const estadoInicial: EstadoAceite = {};

export function FormAceite({ proxima, pedirOfertas }: { proxima: string; pedirOfertas: boolean }) {
  const [estado, acao, enviando] = useActionState(aceitarTermos, estadoInicial);
  return (
    <form action={acao} noValidate className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6">
      <input type="hidden" name="proxima" value={proxima} />
      <CaixaAceite erro={estado.erro} />
      {pedirOfertas && <CaixaOfertas marcada={estado.ofertas} />}
      <AvisoErro mensagem={estado.mensagem} />
      <BotaoEnviar enviando={enviando} texto="Continuar" textoEnviando="Gravando…" />
    </form>
  );
}
