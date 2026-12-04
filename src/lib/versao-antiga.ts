// Quando sai uma versão nova do site, uma aba aberta antes continua com a versão
// antiga: ao clicar em Entrar, Salvar etc., ela chama ações e arquivos que não
// existem mais e cai na tela "Algo deu errado". Recarregar a página resolve.

const SINAIS = [
  /Server Action/i, // "Failed to find Server Action ..." (ação da versão antiga)
  /ChunkLoadError/i,
  /Loading (CSS )?chunk/i,
  /dynamically imported module/i,
  /deployment/i,
];

/** O erro parece ser de uma aba aberta antes da versão nova do site. */
export function ehVersaoAntiga(erro: { name?: string; message?: string } | null | undefined): boolean {
  if (!erro) return false;
  const texto = `${erro.name ?? ""} ${erro.message ?? ""}`;
  return SINAIS.some((s) => s.test(texto));
}

const CHAVE = "sv_recarregou_em";

/**
 * Recarrega a página uma vez (no máximo a cada 30 segundos, para nunca entrar
 * em repetição). Devolve true se recarregou.
 */
export function recarregarUmaVez(agora = Date.now()): boolean {
  try {
    const antes = Number(sessionStorage.getItem(CHAVE) ?? 0);
    if (agora - antes < 30_000) return false;
    sessionStorage.setItem(CHAVE, String(agora));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
