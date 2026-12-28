import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { dataValida, hojeEmSaoPaulo } from "@/lib/datas";
import { lerValor } from "@/lib/dinheiro";
import { createClient } from "@/lib/supabase/server";
import { carregarContas, carregarEmpresasDonas } from "../../dados";
import { FormTitulo } from "../formularios";

export const metadata: Metadata = { title: "Nova renda fixa ou fundo · Sobra Vida", robots: { index: false } };

// Pode voltar do cadastro de conta (+ Cadastrar nova conta) com o que já tinha sido digitado.
type Busca = Promise<{
  conta?: string;
  tipo?: string;
  nome?: string;
  indexador?: string;
  taxa?: string;
  vencimento?: string;
  aplicado?: string;
  data?: string;
  investido?: string;
  plano?: string;
  tabela_ir?: string;
  empresa_id?: string;
}>;

async function Formulario({ searchParams }: { searchParams: Busca }) {
  await connection();
  const supabase = await createClient();
  const b = await searchParams;
  const curto = (v?: string) => (v ?? "").slice(0, 120);
  const [contas, empresas] = await Promise.all([carregarContas(supabase), carregarEmpresasDonas(supabase)]);
  const conta = contas[0]?.opcoes.some((o) => o.valor === b.conta) ? b.conta : undefined;
  return (
    <>
      {conta && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 text-sm font-semibold text-pos" role="status">
          Conta cadastrada e já escolhida abaixo.{" "}
          {lerValor(b.aplicado ?? "") && b.tipo !== "previdencia" ? "O valor aplicado está em \"Já tenho este título\". " : ""}Confira os dados e salve.
        </p>
      )}
      <FormTitulo
        key={conta ?? ""}
        inicial={{
          tipo: curto(b.tipo) || undefined,
          nome: curto(b.nome) || undefined,
          indexador: curto(b.indexador) || undefined,
          taxa: curto(b.taxa) || undefined,
          vencimento: /^\d{4}-\d{2}-\d{2}$/.test(b.vencimento ?? "") ? b.vencimento : undefined,
          contaId: conta,
          empresaId: empresas.find((e) => e.id === b.empresa_id)?.id,
          saldoValor: lerValor(b.aplicado ?? "") ?? undefined,
          saldoData: dataValida(b.data ?? "") ? b.data : undefined,
          saldoInvestido: lerValor(b.investido ?? "") ?? undefined,
          plano: curto(b.plano) || undefined,
          tabelaIr: curto(b.tabela_ir) || undefined,
        }}
        contas={contas}
        empresas={empresas}
        hoje={hojeEmSaoPaulo()}
      />
    </>
  );
}

async function Cabecalho({ searchParams }: { searchParams: Busca }) {
  const { tipo } = await searchParams;
  if (tipo === "previdencia")
    return (
      <>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Nova previdência</h1>
        <p className="text-sm text-muted">
          Plano de previdência privada (PGBL ou VGBL). Cadastre onde está e o saldo do último extrato; depois registre as
          contribuições e, de vez em quando, o saldo de um extrato novo.
        </p>
      </>
    );
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Nova renda fixa ou fundo</h1>
      <p className="text-sm text-muted">
        CDB, LCI, LCA, Tesouro Direto, debêntures, fundos de investimento e outros títulos. Cadastre onde está e como o título rende; depois
        registre a aplicação (ou o saldo de hoje, se você já tem o título). O app calcula o valor sozinho pelo CDI, pela
        Selic, pelo IPCA ou pela taxa prefixada. Não sabe como rende? Marque &quot;Não sei&quot; e acompanhe pelo extrato.
      </p>
    </>
  );
}

export default function PaginaNovaRendaFixa({ searchParams }: { searchParams: Busca }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Suspense fallback={<h1 className="font-display text-3xl font-extrabold tracking-tight">Novo investimento</h1>}>
        <Cabecalho searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
