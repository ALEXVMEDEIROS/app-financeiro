// Bloqueios da área logada, decididos no proxy (src/proxy.ts) ANTES de a página
// começar. O layout da área logada repete a checagem, mas ele roda em paralelo
// com a página, que chegava a enviar os dados antes do redirecionamento.

/** Caminhos liberados para conta com exclusão pedida: cancelar, baixar os dados. */
const LIVRES_NA_EXCLUSAO = ["/conta-em-exclusao", "/configuracoes/meus-dados/exportar"];
/** Caminhos liberados para quem ainda não aceitou a versão atual dos termos. */
const LIVRES_SEM_ACEITE = ["/aceitar-termos", "/conta-em-exclusao", "/configuracoes/meus-dados/exportar"];

const dentro = (caminho: string, lista: string[]) =>
  lista.some((p) => caminho === p || caminho.startsWith(`${p}/`));

export type PerfilBloqueio = { exclusao_pedida_em: string | null; termos_versao: string | null } | null;

/**
 * Para onde mandar a pessoa logada que pediu `caminho` (área logada), ou null se
 * pode seguir. `busca` é o "?..." do pedido, levado de volta depois do aceite.
 */
export function destinoDoBloqueio(
  caminho: string,
  busca: string,
  perfil: PerfilBloqueio,
  versaoTermos: string,
): string | null {
  if (!perfil) return null;
  if (perfil.exclusao_pedida_em) {
    return dentro(caminho, LIVRES_NA_EXCLUSAO) ? null : "/conta-em-exclusao";
  }
  if (perfil.termos_versao !== versaoTermos) {
    if (dentro(caminho, LIVRES_SEM_ACEITE)) return null;
    return `/aceitar-termos?proxima=${encodeURIComponent(caminho + busca)}`;
  }
  return null;
}
