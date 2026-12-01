/** Situação de quem está começando, para decidir se o painel mostra as boas-vindas. */
export type Comeco = { boasVindasEm: string | null; contas: number; lancamentos: number };

/**
 * O painel leva às boas-vindas só enquanto a pessoa não as concluiu (nem pulou)
 * e ainda falta o básico: uma conta e um lançamento. Quem já tem os dois segue
 * direto para o painel, mesmo sem ter passado pela tela.
 */
export function precisaDeBoasVindas({ boasVindasEm, contas, lancamentos }: Comeco): boolean {
  return boasVindasEm === null && (contas === 0 || lancamentos === 0);
}
