"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

/**
 * Botão de opção controlado que sobrevive ao "reset" do formulário.
 *
 * Com <form action={...}> o React limpa o formulário depois de cada envio, e o
 * botão de opção volta para o que estava marcado quando a tela abriu (o atributo
 * checked inicial), enquanto o estado da tela continua com a escolha da pessoa.
 * Resultado: depois de um erro, a tela mostrava "Receita" e o formulário mandava
 * "Despesa". Aqui o atributo inicial acompanha a escolha atual, e o reset devolve
 * a opção certa.
 */
export function Radio({ checked, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { checked: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.defaultChecked = checked;
  }, [checked]);
  return <input ref={ref} type="radio" checked={checked} {...props} />;
}
