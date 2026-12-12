"use client";

import { useEffect } from "react";

/**
 * Leva à seção pedida no endereço (#bens-materiais, do menu) depois que o conteúdo do
 * patrimônio aparece: vindo de outra tela, o navegador procura a seção antes de ela existir.
 */
export function RolarParaSecao() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}
