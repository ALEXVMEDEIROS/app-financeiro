"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { nomeDoProvento } from "@/lib/investimentos";
import { chaveDoProvento, lerMovimentacaoB3, type ProventoB3 } from "@/lib/proventos-b3";
import { createClient } from "@/lib/supabase/server";
import { lerXlsx } from "@/lib/xlsx";
import { carregarCategoriasDeReceita } from "../dados";

// Importação de proventos pela planilha "Movimentação" da B3 (R14). Decisões do dono
// (10/12/2026): cada provento vai para o histórico do ativo e vira receita recebida na
// conta escolhida; ativo que ainda não existe é cadastrado sozinho.

const LIMITE_BYTES = 2 * 1024 * 1024;
const BASE = "/patrimonio/investimentos/importar-proventos";

export type PorAtivo = { codigo: string; nome: string | null; tipo: string; novo: boolean; quantidade: number; valor: number };

export type EstadoProventos = {
  arquivo?: string;
  erroGeral?: string;
  erros?: { conta_id?: string; categoria_id?: string };
  valores?: { conta_id: string; categoria_id: string };
  novos?: number;
  repetidos?: number;
  periodo?: { de: string; ate: string } | null;
  porTipo?: { tipo: string; quantidade: number; valor: number }[];
  total?: number;
  porAtivo?: PorAtivo[];
  instituicoes?: string[];
  foraDoEscopo?: { tipo: string; quantidade: number }[];
  problemas?: { linha: number; motivo: string }[];
};

type Conferido =
  | { erro: EstadoProventos }
  | {
      nome: string;
      bytes: Uint8Array;
      supabase: Awaited<ReturnType<typeof createClient>>;
      valores: { conta_id: string; categoria_id: string };
      novos: ProventoB3[];
      ativosNovos: { codigo: string; nome: string | null; tipo: string }[];
      previa: EstadoProventos;
    };

async function lerEConferir(formData: FormData): Promise<Conferido> {
  const valores = { conta_id: String(formData.get("conta_id") ?? ""), categoria_id: String(formData.get("categoria_id") ?? "") };
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { erro: { valores, erroGeral: "Escolha a planilha de movimentação baixada da B3." } };
  }
  const nome = arquivo.name;
  if (!/\.xlsx$/i.test(nome)) {
    return { erro: { valores, arquivo: nome, erroGeral: "O arquivo precisa ser a planilha Excel (.xlsx) baixada da B3, sem converter." } };
  }
  if (arquivo.size > LIMITE_BYTES) {
    return { erro: { valores, arquivo: nome, erroGeral: "O arquivo passa de 2 MB. Baixe um período menor na B3 (por exemplo, um ano)." } };
  }

  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  let linhas: string[][];
  try {
    linhas = lerXlsx(bytes);
  } catch {
    return { erro: { valores, arquivo: nome, erroGeral: "Não deu para abrir a planilha. Baixe de novo da B3, em Excel, e envie sem abrir e salvar por cima." } };
  }
  const leitura = lerMovimentacaoB3(linhas);
  if (leitura.erroGeral) return { erro: { valores, arquivo: nome, erroGeral: leitura.erroGeral } };
  if (leitura.proventos.length === 0) {
    return { erro: { valores, arquivo: nome, erroGeral: "A planilha não tem dividendos, JCP nem rendimentos recebidos nesse período." } };
  }
  if (leitura.proventos.length > 5000) {
    return { erro: { valores, arquivo: nome, erroGeral: "A planilha tem mais de 5.000 proventos. Baixe um período menor na B3." } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { erro: { valores, erroGeral: "Sua sessão expirou. Entre de novo para importar." } };

  const [ativosR, proventosR] = await Promise.all([
    supabase.from("ativos").select("id, codigo, empresa_id").order("id"),
    supabase.from("operacoes_ativos").select("ativo_id, data, tipo_provento, valor").eq("tipo", "provento"),
  ]);
  if (ativosR.error || proventosR.error) {
    return { erro: { valores, arquivo: nome, erroGeral: "Não foi possível ler a sua carteira agora. Tente de novo em alguns instantes." } };
  }
  // Mesmo código na carteira da pessoa e na da empresa: os proventos são do ativo da pessoa (igual ao banco).
  const ordenados = [...(ativosR.data ?? [])].sort((a, b) => (a.empresa_id ?? "").localeCompare(b.empresa_id ?? ""));
  const escolhido = new Map<string, string>();
  for (const a of ordenados) if (!escolhido.has(a.codigo)) escolhido.set(a.codigo, a.id);
  const codigoDoAtivo = new Map([...escolhido].map(([codigo, id]) => [id, codigo]));
  const existentes = new Set(
    (proventosR.data ?? []).map((o) => chaveDoProvento(codigoDoAtivo.get(o.ativo_id) ?? "", o.data, o.tipo_provento ?? "", Number(o.valor))),
  );
  const jaTem = new Set((ativosR.data ?? []).map((a) => a.codigo));

  const novos = leitura.proventos.filter((p) => !existentes.has(chaveDoProvento(p.codigo, p.data, p.tipoProvento, p.valor)));
  const ativosNovos = [...new Map(novos.filter((p) => !jaTem.has(p.codigo)).map((p) => [p.codigo, { codigo: p.codigo, nome: p.nome, tipo: p.tipoAtivo }])).values()];

  const centavos = (n: number) => Math.round(n * 100);
  const porTipo = new Map<string, { quantidade: number; centavos: number }>();
  const porAtivo = new Map<string, PorAtivo & { c: number }>();
  for (const p of novos) {
    const t = porTipo.get(p.tipoProvento) ?? { quantidade: 0, centavos: 0 };
    porTipo.set(p.tipoProvento, { quantidade: t.quantidade + 1, centavos: t.centavos + centavos(p.valor) });
    const a = porAtivo.get(p.codigo) ?? { codigo: p.codigo, nome: p.nome, tipo: p.tipoAtivo, novo: !jaTem.has(p.codigo), quantidade: 0, valor: 0, c: 0 };
    a.quantidade++;
    a.c += centavos(p.valor);
    porAtivo.set(p.codigo, a);
  }
  const datas = novos.map((p) => p.data).sort();
  const previa: EstadoProventos = {
    arquivo: nome,
    valores,
    novos: novos.length,
    repetidos: leitura.proventos.length - novos.length,
    periodo: datas.length ? { de: datas[0], ate: datas[datas.length - 1] } : null,
    porTipo: [...porTipo].map(([tipo, t]) => ({ tipo: nomeDoProvento(tipo), quantidade: t.quantidade, valor: t.centavos / 100 })),
    total: novos.reduce((s, p) => s + centavos(p.valor), 0) / 100,
    porAtivo: [...porAtivo.values()]
      .map(({ c, ...a }) => ({ ...a, valor: c / 100 }))
      .sort((x, y) => y.valor - x.valor),
    instituicoes: [...new Set(leitura.proventos.map((p) => p.instituicao).filter(Boolean))],
    foraDoEscopo: leitura.foraDoEscopo,
    problemas: leitura.problemas,
  };
  return { nome, bytes, supabase, valores, novos, ativosNovos, previa };
}

/** Confere a planilha sem gravar nada. */
async function conferir(formData: FormData): Promise<EstadoProventos> {
  const c = await lerEConferir(formData);
  return "erro" in c ? c.erro : c.previa;
}

/** Grava: confere de novo (vale o que está no servidor) e grava tudo num único comando. */
async function gravar(formData: FormData): Promise<EstadoProventos> {
  const c = await lerEConferir(formData);
  if ("erro" in c) return c.erro;
  const { nome, bytes, supabase, valores, novos, ativosNovos, previa } = c;
  if (novos.length === 0) return { ...previa, erroGeral: "Todos os proventos desta planilha já estão registrados." };

  const erros: EstadoProventos["erros"] = {};
  const [contaR, categorias] = await Promise.all([
    valores.conta_id ? supabase.from("contas_financeiras").select("id").eq("id", valores.conta_id).eq("ativa", true).maybeSingle() : null,
    carregarCategoriasDeReceita(supabase),
  ]);
  if (!contaR?.data) erros.conta_id = "Escolha a conta em que os proventos caem.";
  if (!categorias.categorias.some((g) => g.opcoes.some((o) => o.valor === valores.categoria_id)))
    erros.categoria_id = "Escolha a categoria de receita.";
  if (Object.keys(erros).length) return { ...previa, erros };

  const assinatura = createHash("sha256").update(bytes).digest("hex");
  const { data: anterior } = await supabase
    .from("importacoes")
    .select("criado_em")
    .eq("assinatura", assinatura)
    .is("desfeita_em", null)
    .maybeSingle();
  if (anterior) return { ...previa, erroGeral: jaImportado(anterior.criado_em) };

  const { data, error } = await supabase.rpc("importar_proventos", {
    p_arquivo: nome.slice(0, 255),
    p_assinatura: assinatura,
    p_conta: valores.conta_id,
    p_categoria: valores.categoria_id,
    p_ativos: ativosNovos,
    p_linhas: novos.map((p) => ({
      codigo: p.codigo,
      data: p.data,
      tipo_provento: p.tipoProvento,
      valor: p.valor,
      observacao: `${nomeDoProvento(p.tipoProvento).replace(/ \(.*\)$/, "")} de ${p.codigo} (B3)`,
    })),
  });
  if (error) {
    if (error.code === "23505") return { ...previa, erroGeral: jaImportado(null) };
    if (error.code === "P0001" || error.code === "23514") return { ...previa, erroGeral: error.message };
    console.error("importar_proventos", error.code, error.message);
    return { ...previa, erroGeral: "Não foi possível gravar a importação. Nada foi gravado; tente de novo em alguns instantes." };
  }
  redirect(`${BASE}?gravados=${data ?? novos.length}&ativos=${ativosNovos.length}`);
}

function jaImportado(quando: string | null): string {
  const dia = quando ? ` em ${new Date(quando).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "";
  return `Esta planilha já foi importada${dia}. Para importar de novo, desfaça a importação anterior no histórico abaixo.`;
}

/** Um só ponto de entrada para o formulário: "conferir" ou "gravar". */
export async function processarProventos(_anterior: EstadoProventos, formData: FormData): Promise<EstadoProventos> {
  return formData.get("modo") === "gravar" ? gravar(formData) : conferir(formData);
}

/** Desfaz uma importação de proventos: apaga proventos, receitas e os ativos que ela cadastrou. */
export async function desfazerProventos(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect(`${BASE}?desfeita=erro`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("desfazer_importacao", { p_id: id });
  if (error) {
    console.error("desfazer_importacao", error.code, error.message);
    redirect(`${BASE}?desfeita=erro`);
  }
  redirect(`${BASE}?desfeita=${data ?? 0}`);
}
