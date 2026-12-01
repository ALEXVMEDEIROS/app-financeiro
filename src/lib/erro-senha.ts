/** Erro devolvido pelo Supabase ao trocar a senha (só o que interessa aqui). */
export type ErroTrocaSenha = { code?: string; status?: number; message: string };

export type MotivoErroSenha = "mesma-senha" | "sessao-expirada" | "outro";

/**
 * Classifica o erro da troca de senha.
 * "mesma-senha": a pessoa escolheu exatamente a senha que já tem. O Supabase
 * recusa, mas para quem pediu recuperação isso não é erro: a senha dela já é
 * essa, então o app trata como sucesso.
 */
export function motivoErroSenha(erro: ErroTrocaSenha): MotivoErroSenha {
  const texto = erro.message.toLowerCase();
  if (erro.code === "same_password" || texto.includes("same") || texto.includes("different")) {
    return "mesma-senha";
  }
  if (erro.code === "session_not_found" || texto.includes("session") || erro.status === 401) {
    return "sessao-expirada";
  }
  return "outro";
}
