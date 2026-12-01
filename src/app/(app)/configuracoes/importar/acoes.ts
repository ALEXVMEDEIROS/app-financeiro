"use server";

import { hojeEmSaoPaulo } from "@/lib/datas";
import {
  conferirImportacao,
  decodificarArquivo,
  LIMITE_BYTES,
  type Cadastro,
  type ErroDeLinha,
} from "@/lib/importacao";
import { createClient } from "@/lib/supabase/server";

/** Uma linha da amostra mostrada na prévia, já com os nomes (não os ids). */
export type LinhaPrevia = {
  linha: number;
  tipo: "receita" | "despesa" | "transferencia";
  vencimento: string;
  pagamento: string | null;
  valor: number; // valor efetivo: valor + juros + multa - desconto
  categoria: string;
  conta: string;
  pessoa: string | null;
};

export type EstadoPrevia = {
  arquivo?: string;
  erroGeral?: string;
  total?: number;
  validas?: number;
  erros?: ErroDeLinha[];
  pessoasNovas?: string[];
  colunasIgnoradas?: string[];
  receitas?: number;
  despesas?: number;
  transferencias?: number;
  emAberto?: number;
  periodo?: { de: string; ate: string } | null;
  amostra?: LinhaPrevia[];
};

const TAMANHO_AMOSTRA = 15;

/**
 * Lê o arquivo enviado e confere todas as linhas, sem gravar nada.
 * Devolve o resumo, os erros de cada linha e uma amostra das linhas certas.
 */
export async function previsualizarImportacao(_anterior: EstadoPrevia, formData: FormData): Promise<EstadoPrevia> {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { erroGeral: "Escolha o arquivo CSV com os lançamentos." };
  }
  const nome = arquivo.name;
  if (!/\.(csv|txt)$/i.test(nome)) {
    return {
      arquivo: nome,
      erroGeral: "O arquivo precisa ser CSV. No Excel: Arquivo → Salvar como → \"CSV UTF-8\" ou \"CSV (separado por vírgulas)\".",
    };
  }
  if (arquivo.size > LIMITE_BYTES) {
    return { arquivo: nome, erroGeral: "O arquivo passa de 2 MB. Divida os lançamentos em mais de um arquivo." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { erroGeral: "Sua sessão expirou. Entre de novo para importar." };

  const [categorias, contas, centros, formas, pessoas] = await Promise.all([
    supabase.from("categorias").select("id, nome, ativa, grupos(nome, natureza, ativo)"),
    supabase.from("contas_financeiras").select("id, nome, instituicao, ativa"),
    supabase.from("centros_custo").select("id, nome, ativo"),
    supabase.from("formas_pagamento").select("id, nome, ativa"),
    supabase.from("pessoas").select("id, nome"),
  ]);
  if (categorias.error || contas.error || centros.error || formas.error || pessoas.error) {
    return { arquivo: nome, erroGeral: "Não foi possível ler o seu cadastro agora. Tente de novo em alguns instantes." };
  }

  const cadastro: Cadastro = {
    categorias: (categorias.data ?? []).flatMap((c) => {
      const g = c.grupos;
      if (!g || (g.natureza !== "receita" && g.natureza !== "despesa")) return [];
      return [{ id: c.id, nome: c.nome, grupo: g.nome, natureza: g.natureza, ativa: c.ativa && g.ativo }];
    }),
    contas: contas.data ?? [],
    centros: centros.data ?? [],
    formas: formas.data ?? [],
    pessoas: pessoas.data ?? [],
  };

  const texto = decodificarArquivo(new Uint8Array(await arquivo.arrayBuffer()));
  const r = conferirImportacao(texto, cadastro, hojeEmSaoPaulo());
  if (r.erroGeral) return { arquivo: nome, erroGeral: r.erroGeral };

  const nomeCategoria = new Map(cadastro.categorias.map((c) => [c.id, c.nome]));
  const nomeConta = new Map(cadastro.contas.map((c) => [c.id, c.instituicao ? `${c.instituicao} · ${c.nome}` : c.nome]));
  const nomePessoa = new Map(cadastro.pessoas.map((p) => [p.id, p.nome]));
  const centavos = (n: number) => Math.round(n * 100);
  const efetivo = (l: (typeof r.linhas)[number]) =>
    (centavos(l.valor) + centavos(l.juros) + centavos(l.multa) - centavos(l.desconto)) / 100;
  const somar = (tipo: string) =>
    r.linhas.filter((l) => l.tipo === tipo).reduce((s, l) => s + centavos(efetivo(l)), 0) / 100;
  const datas = r.linhas.map((l) => l.data_vencimento).sort();

  return {
    arquivo: nome,
    total: r.linhas.length + r.erros.length,
    validas: r.linhas.length,
    erros: r.erros,
    pessoasNovas: r.pessoasNovas,
    colunasIgnoradas: r.colunasIgnoradas,
    receitas: somar("receita"),
    despesas: somar("despesa"),
    transferencias: r.linhas.filter((l) => l.tipo === "transferencia").length,
    emAberto: r.linhas.filter((l) => l.data_pagamento === null).length,
    periodo: datas.length ? { de: datas[0], ate: datas[datas.length - 1] } : null,
    amostra: r.linhas.slice(0, TAMANHO_AMOSTRA).map((l) => ({
      linha: l.linha,
      tipo: l.tipo,
      vencimento: l.data_vencimento,
      pagamento: l.data_pagamento,
      valor: efetivo(l),
      categoria:
        l.tipo === "transferencia"
          ? `→ ${nomeConta.get(l.conta_destino_id ?? "") ?? ""}`
          : (nomeCategoria.get(l.categoria_id ?? "") ?? ""),
      conta: nomeConta.get(l.conta_id) ?? "",
      pessoa: l.pessoa_id ? (nomePessoa.get(l.pessoa_id) ?? null) : l.pessoa_nova,
    })),
  };
}
