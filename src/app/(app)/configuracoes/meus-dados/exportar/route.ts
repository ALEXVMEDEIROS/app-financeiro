import { arquivosMeusDados, TABELAS, type Linha, type NomeTabela } from "@/lib/meus-dados";
import { createClient } from "@/lib/supabase/server";
import { criarZip } from "@/lib/zip";

// "Baixar meus dados" (LGPD): um .zip com todas as tabelas da pessoa logada.
// Cada consulta passa pela proteção por usuário do banco (RLS): só vêm as
// linhas da própria pessoa. Fica na área logada (o proxy exige login).

const ORIGEM: Record<NomeTabela, string> = {
  perfil: "perfis",
  contas: "contas_financeiras",
  grupos: "grupos",
  categorias: "categorias",
  centros_de_custo: "centros_custo",
  formas_de_pagamento: "formas_pagamento",
  pessoas: "pessoas",
  empresas: "empresas",
  bens: "bens",
  avaliacoes_de_bens: "avaliacoes_bens",
  dividas: "dividas",
  saldos_de_dividas: "saldos_dividas",
  lancamentos: "lancamentos",
  importacoes: "importacoes",
  limites_de_gastos: "limites_gastos",
  contas_fixas: "contas_fixas",
  ativos: "ativos",
  operacoes_de_ativos: "operacoes_ativos",
  cotacoes_de_ativos: "cotacoes_ativos",
  titulos_de_renda_fixa: "titulos_renda_fixa",
  movimentos_de_renda_fixa: "movimentos_renda_fixa",
  investimento_em_imoveis: "imoveis_venda",
  vendas_dos_imoveis: "vendas_imoveis",
  gastos_dos_imoveis: "gastos_imoveis",
  plano_para_o_futuro: "planos_futuro",
};

const POR_PAGINA = 1000; // limite de linhas por consulta da API do Supabase

export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const usuario = claims?.claims;
  if (!usuario?.sub) return new Response("Entre de novo para baixar seus dados.", { status: 401 });

  const dados = {} as Record<NomeTabela, Linha[]>;
  for (const nome of Object.keys(TABELAS) as NomeTabela[]) {
    const linhas: Linha[] = [];
    for (let inicio = 0; ; inicio += POR_PAGINA) {
      const { data, error } = await supabase
        .from(ORIGEM[nome] as "pessoas")
        .select(TABELAS[nome].join(", "))
        .order(TABELAS[nome][0])
        .range(inicio, inicio + POR_PAGINA - 1);
      if (error) {
        console.error("meus-dados", nome, error.code, error.message);
        return new Response("Não foi possível montar o arquivo agora. Tente de novo em alguns instantes.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
      const pagina = (data ?? []) as unknown as Linha[];
      linhas.push(...pagina);
      if (pagina.length < POR_PAGINA) break;
    }
    dados[nome] = linhas;
  }

  const agora = new Date();
  const geradoEm = agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const dia = agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD
  const zip = criarZip(arquivosMeusDados(dados, String(usuario.email ?? ""), geradoEm), agora);

  return new Response(zip as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="sobra-vida-meus-dados-${dia}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
