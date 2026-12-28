import type { createClient } from "@/lib/supabase/server";
import { intervaloDoMes } from "@/lib/datas";
import { acertosPossiveis, ladosDaMistura, type Acerto } from "@/lib/empresas";

// Mistura (R24, etapa 3): receitas e despesas de um dono lançadas na conta de outro.
// Aqui ficam o resumo do mês e a lista do que falta acertar, por empresa.

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type ItemMistura = {
  id: string;
  tipo: "receita" | "despesa";
  data: string;
  valor: number;
  observacao: string | null;
  categoria: string;
  conta: string;
  /** Dono da conta e dono do lançamento (null = a pessoa). */
  donoDaConta: string | null;
  dono: string | null;
  acerto: Acerto | null;
  acertos: { valor: Acerto; rotulo: string }[];
};

export type ResumoMistura = {
  /** Despesas da pessoa pagas pela conta da empresa. */
  empresaPagouSuas: number;
  /** Despesas da empresa pagas por uma conta pessoal. */
  vocePagouDela: number;
  /** Receitas da empresa que entraram numa conta pessoal. */
  receitasDelaComVoce: number;
  /** Receitas da pessoa que entraram na conta da empresa. */
  receitasSuasNaEmpresa: number;
  /** Entre esta empresa e outra empresa (os dois sentidos). */
  entreEmpresas: number;
};

const centavos = (v: number) => Math.round(v * 100);

/** Valor que de fato passou: pago, com desconto, juros e multa; em aberto, o valor do lançamento. */
const valorEfetivo = (l: { valor: number; desconto: number; juros: number; multa: number; data_pagamento: string | null }) =>
  l.data_pagamento ? Number(l.valor) - Number(l.desconto) + Number(l.juros) + Number(l.multa) : Number(l.valor);

/** Lançamentos misturados que envolvem a empresa (na conta dela ou sendo dela). */
export async function carregarMistura(supabase: Cliente, empresaId: string, hoje: string) {
  const { data: contas } = await supabase.from("contas_financeiras").select("id, nome, instituicao, empresa_id");
  const daEmpresa = (contas ?? []).filter((c) => c.empresa_id === empresaId).map((c) => c.id);
  const filtro = daEmpresa.length ? `dono_empresa_id.eq.${empresaId},conta_id.in.(${daEmpresa.join(",")})` : `dono_empresa_id.eq.${empresaId}`;
  const { data } = await supabase
    .from("lancamentos")
    .select("id, tipo, valor, desconto, juros, multa, data_vencimento, data_pagamento, observacao, conta_id, dono_empresa_id, tipo_retirada, categorias(nome)")
    .eq("misturado", true)
    .or(filtro)
    .order("data_vencimento", { ascending: false })
    .limit(500);

  const porConta = new Map((contas ?? []).map((c) => [c.id, c]));
  const itens: ItemMistura[] = (data ?? []).map((l) => {
    const conta = porConta.get(l.conta_id ?? "");
    const donoDaConta = conta?.empresa_id ?? null;
    const tipo = l.tipo === "receita" ? "receita" : "despesa";
    const lados = ladosDaMistura(tipo, donoDaConta, l.dono_empresa_id);
    return {
      id: l.id,
      tipo,
      data: l.data_pagamento ?? l.data_vencimento,
      valor: valorEfetivo(l),
      observacao: l.observacao,
      categoria: l.categorias?.nome ?? "Sem categoria",
      conta: conta ? (conta.instituicao ? `${conta.instituicao} · ${conta.nome}` : conta.nome) : "",
      donoDaConta,
      dono: l.dono_empresa_id,
      acerto: (l.tipo_retirada as Acerto | null) ?? null,
      acertos: acertosPossiveis(lados.de, lados.para),
    };
  });

  // Resumo do mês atual, pela data do pagamento (ou do vencimento, se em aberto).
  const { inicio, fim } = intervaloDoMes(`${hoje.slice(0, 7)}-01`);
  const soma: Record<keyof ResumoMistura, number> = {
    empresaPagouSuas: 0,
    vocePagouDela: 0,
    receitasDelaComVoce: 0,
    receitasSuasNaEmpresa: 0,
    entreEmpresas: 0,
  };
  for (const i of itens) {
    if (i.data < inicio || i.data > fim) continue;
    const v = centavos(i.valor);
    const outra = i.donoDaConta === empresaId ? i.dono : i.donoDaConta;
    if (outra) soma.entreEmpresas += v;
    else if (i.tipo === "despesa" && i.donoDaConta === empresaId) soma.empresaPagouSuas += v;
    else if (i.tipo === "despesa") soma.vocePagouDela += v;
    else if (i.donoDaConta === empresaId) soma.receitasSuasNaEmpresa += v;
    else soma.receitasDelaComVoce += v;
  }
  const resumo = Object.fromEntries(Object.entries(soma).map(([k, v]) => [k, v / 100])) as ResumoMistura;
  const pendentes = itens.filter((i) => !i.acerto);
  return { itens, pendentes, resumo };
}

/** Quantos lançamentos misturados estão sem acerto, e o valor, por empresa envolvida (para o painel). */
export async function misturaSemAcerto(supabase: Cliente) {
  const { data } = await supabase
    .from("lancamentos")
    .select("valor, desconto, juros, multa, data_pagamento, dono_empresa_id, contas_financeiras!lancamentos_usuario_id_conta_id_fkey(empresa_id)")
    .eq("misturado", true)
    .is("tipo_retirada", null)
    .limit(1000);
  const porEmpresa = new Map<string, { quantos: number; valor: number }>();
  for (const l of data ?? []) {
    const empresa = l.dono_empresa_id ?? l.contas_financeiras?.empresa_id;
    if (!empresa) continue;
    const atual = porEmpresa.get(empresa) ?? { quantos: 0, valor: 0 };
    atual.quantos += 1;
    atual.valor += centavos(valorEfetivo(l));
    porEmpresa.set(empresa, atual);
  }
  return [...porEmpresa.entries()].map(([empresa, x]) => ({ empresa, quantos: x.quantos, valor: x.valor / 100 }));
}
