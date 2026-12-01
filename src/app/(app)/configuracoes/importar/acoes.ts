"use server";

import { hojeEmSaoPaulo } from "@/lib/datas";
import {
  conferirImportacao,
  decodificarArquivo,
  LIMITE_BYTES,
  type Cadastro,
  type ErroDeLinha,
  type ResultadoImportacao,
} from "@/lib/importacao";
import { createClient } from "@/lib/supabase/server";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";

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
  /** Preenchido depois de gravar. */
  gravada?: { quantidade: number; pessoas: number };
};

const TAMANHO_AMOSTRA = 15;

type Conferido =
  | { erro: EstadoPrevia }
  | { nome: string; bytes: Uint8Array; cadastro: Cadastro; r: ResultadoImportacao; supabase: Awaited<ReturnType<typeof createClient>> };

/** Lê o arquivo enviado e confere todas as linhas contra o cadastro do usuário. */
async function lerEConferir(formData: FormData): Promise<Conferido> {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { erro: { erroGeral: "Escolha o arquivo CSV com os lançamentos." } };
  }
  const nome = arquivo.name;
  if (!/\.(csv|txt)$/i.test(nome)) {
    return { erro: {
      arquivo: nome,
      erroGeral: "O arquivo precisa ser CSV. No Excel: Arquivo → Salvar como → \"CSV UTF-8\" ou \"CSV (separado por vírgulas)\".",
    } };
  }
  if (arquivo.size > LIMITE_BYTES) {
    return { erro: { arquivo: nome, erroGeral: "O arquivo passa de 2 MB. Divida os lançamentos em mais de um arquivo." } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { erro: { erroGeral: "Sua sessão expirou. Entre de novo para importar." } };

  const [categorias, contas, centros, formas, pessoas] = await Promise.all([
    supabase.from("categorias").select("id, nome, ativa, grupos(nome, natureza, ativo)"),
    supabase.from("contas_financeiras").select("id, nome, instituicao, ativa"),
    supabase.from("centros_custo").select("id, nome, ativo"),
    supabase.from("formas_pagamento").select("id, nome, ativa"),
    supabase.from("pessoas").select("id, nome"),
  ]);
  if (categorias.error || contas.error || centros.error || formas.error || pessoas.error) {
    return { erro: { arquivo: nome, erroGeral: "Não foi possível ler o seu cadastro agora. Tente de novo em alguns instantes." } };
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

  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const r = conferirImportacao(decodificarArquivo(bytes), cadastro, hojeEmSaoPaulo());
  if (r.erroGeral) return { erro: { arquivo: nome, erroGeral: r.erroGeral } };
  return { nome, bytes, cadastro, r, supabase };
}

/**
 * Confere o arquivo sem gravar nada: resumo, erros de cada linha e uma amostra
 * das linhas certas.
 */
export async function previsualizarImportacao(_anterior: EstadoPrevia, formData: FormData): Promise<EstadoPrevia> {
  const c = await lerEConferir(formData);
  if ("erro" in c) return c.erro;
  const { nome, cadastro, r } = c;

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

/**
 * Grava a importação: confere o arquivo de novo (o que está no servidor é o que
 * vale) e, só se nenhuma linha tiver erro, grava tudo num único comando.
 */
export async function gravarImportacao(_anterior: EstadoPrevia, formData: FormData): Promise<EstadoPrevia> {
  const c = await lerEConferir(formData);
  if ("erro" in c) return c.erro;
  const { nome, bytes, r, supabase } = c;
  if (r.erros.length > 0) {
    return {
      arquivo: nome,
      erroGeral: `O arquivo tem ${r.erros.length} ${r.erros.length === 1 ? "linha" : "linhas"} com erro. Corrija e confira de novo antes de importar.`,
    };
  }

  const assinatura = createHash("sha256").update(bytes).digest("hex");
  const { data: anterior } = await supabase
    .from("importacoes")
    .select("criado_em")
    .eq("assinatura", assinatura)
    .is("desfeita_em", null)
    .maybeSingle();
  if (anterior) {
    return { arquivo: nome, erroGeral: jaImportado(anterior.criado_em) };
  }

  // Tipo da pessoa nova pelo uso no arquivo: só receitas = cliente, só despesas = fornecedor.
  const usos = new Map<string, Set<string>>();
  for (const l of r.linhas) {
    if (l.pessoa_nova) usos.set(l.pessoa_nova, (usos.get(l.pessoa_nova) ?? new Set()).add(l.tipo));
  }
  const pessoas = r.pessoasNovas.map((n) => {
    const tipos = usos.get(n) ?? new Set();
    const tipo = tipos.size === 1 && tipos.has("receita") ? "cliente" : tipos.size === 1 && tipos.has("despesa") ? "fornecedor" : "ambos";
    return { nome: n, tipo };
  });
  // O campo "linha" (número no arquivo) vai junto e é ignorado pela função do banco.
  const linhas = r.linhas;

  const { error } = await supabase.rpc("importar_lancamentos", {
    p_arquivo: nome.slice(0, 255),
    p_assinatura: assinatura,
    p_pessoas: pessoas,
    p_linhas: linhas,
  });
  if (error) {
    if (error.code === "23505") return { arquivo: nome, erroGeral: jaImportado(null) };
    console.error("importar_lancamentos", error.code, error.message);
    return { arquivo: nome, erroGeral: "Não foi possível gravar a importação. Nada foi gravado; tente de novo em alguns instantes." };
  }
  return { arquivo: nome, gravada: { quantidade: linhas.length, pessoas: pessoas.length } };
}

function jaImportado(quando: string | null): string {
  const dia = quando ? ` em ${new Date(quando).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "";
  return `Este arquivo já foi importado${dia}. Para importar de novo, desfaça a importação anterior no histórico abaixo.`;
}

/** Desfaz uma importação: apaga os lançamentos dela e as pessoas que ela cadastrou. */
export async function desfazerImportacao(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/configuracoes/importar?desfeita=erro");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("desfazer_importacao", { p_id: id });
  if (error) {
    console.error("desfazer_importacao", error.code, error.message);
    redirect("/configuracoes/importar?desfeita=erro");
  }
  redirect(`/configuracoes/importar?desfeita=${data ?? 0}`);
}

/** Um só ponto de entrada para o formulário: "conferir" ou "gravar". */
export async function processarImportacao(anterior: EstadoPrevia, formData: FormData): Promise<EstadoPrevia> {
  return formData.get("modo") === "gravar"
    ? gravarImportacao(anterior, formData)
    : previsualizarImportacao(anterior, formData);
}
