// Minhas empresas (R24): leitura das empresas com as contas e a participação no patrimônio.

import type { SupabaseClient } from "@supabase/supabase-js";
import { valorDaParte } from "./empresas";
import { valorNaData } from "./patrimonio";
import type { Database } from "./supabase/tipos";

export type ContaDaEmpresa = { id: string; nome: string; saldo: number; ativa: boolean };
export type EmpresaResumo = {
  id: string;
  nome: string;
  razao_social: string | null;
  cnpj: string | null;
  regime: string;
  participacao: number;
  /** Capital social da empresa (total), se informado. */
  capital_social: number | null;
  atividade: string | null;
  observacao: string | null;
  data_saida: string | null;
  contas: ContaDaEmpresa[];
  /** Soma do saldo de hoje das contas ativas da empresa. */
  saldoContas: number;
  /** Participação no patrimônio (bem ligado à empresa), se houver. */
  bem: { id: string; valor: number | null; data: string | null } | null;
  /** O que entra no patrimônio: capital social × participação; sem capital, o valor informado da participação. */
  valorParte: number | null;
};

export async function carregarEmpresas(supabase: SupabaseClient<Database>, hoje: string, id?: string): Promise<EmpresaResumo[]> {
  let consulta = supabase
    .from("empresas")
    .select("id, nome, razao_social, cnpj, regime, participacao, capital_social, atividade, observacao, data_saida")
    .order("nome");
  if (id) consulta = consulta.eq("id", id);
  const [empresasR, contasR, saldosR, bensR] = await Promise.all([
    consulta,
    supabase.from("contas_financeiras").select("id, empresa_id").not("empresa_id", "is", null),
    supabase.rpc("saldos_contas", { p_data_atual: hoje, p_data_prevista: hoje }),
    supabase.from("bens").select("id, empresa_id").not("empresa_id", "is", null),
  ]);
  const bens = bensR.data ?? [];
  const avaliacoes = bens.length
    ? ((await supabase.from("avaliacoes_bens").select("bem_id, data, valor").in("bem_id", bens.map((b) => b.id))).data ?? [])
    : [];
  const saldos = new Map((saldosR.data ?? []).map((s) => [s.conta_id, s]));
  return (empresasR.data ?? []).map((e) => {
    const contas = (contasR.data ?? [])
      .filter((c) => c.empresa_id === e.id)
      .map((c) => {
        const s = saldos.get(c.id);
        return {
          id: c.id,
          nome: s ? (s.instituicao ? `${s.instituicao} · ${s.nome}` : s.nome) : "Conta",
          saldo: Number(s?.saldo_atual ?? 0),
          ativa: s?.ativa ?? false,
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const b = bens.find((x) => x.empresa_id === e.id);
    const v = b
      ? valorNaData(
          avaliacoes.filter((a) => a.bem_id === b.id).map((a) => ({ data: a.data, valor: Number(a.valor) })),
          hoje,
        )
      : null;
    const capital = e.capital_social === null ? null : Number(e.capital_social);
    return {
      ...e,
      participacao: Number(e.participacao),
      capital_social: capital,
      valorParte: capital !== null ? valorDaParte(capital, Number(e.participacao)) : (v?.valor ?? null),
      contas,
      saldoContas: Math.round(contas.filter((c) => c.ativa).reduce((s, c) => s + c.saldo * 100, 0)) / 100,
      bem: b ? { id: b.id, valor: v?.valor ?? null, data: v?.data ?? null } : null,
    };
  });
}
