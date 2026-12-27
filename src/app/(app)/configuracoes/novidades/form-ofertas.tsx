"use client";

import { useActionState } from "react";
import { AvisoErro, BotaoEnviar } from "@/components/campo";
import { definirOfertas, type EstadoOfertas } from "./acoes";

const estadoInicial: EstadoOfertas = {};

export function FormOfertas({ ligado }: { ligado: boolean }) {
  const [estado, acao, enviando] = useActionState(definirOfertas, estadoInicial);
  return (
    <form action={acao} className="flex flex-col items-start gap-3">
      <input type="hidden" name="ofertas" value={ligado ? "nao" : "sim"} />
      <AvisoErro mensagem={estado.mensagem} />
      <BotaoEnviar enviando={enviando} texto={ligado ? "Parar de receber" : "Quero receber"} textoEnviando="Gravando…" />
    </form>
  );
}
