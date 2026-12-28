import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { dataValida, hojeEmSaoPaulo } from "@/lib/datas";
import { lerValor } from "@/lib/dinheiro";
import { FormConta } from "../form-conta";
import { empresasDoUsuario, instituicoesDoUsuario, nomeDaPessoa } from "../instituicoes";

export const metadata: Metadata = { title: "Nova conta · Sobra Vida", robots: { index: false } };

type Parametros = Promise<{
  de?: string;
  tipo?: string;
  codigo?: string;
  nome?: string;
  ativo?: string;
  indexador?: string;
  taxa?: string;
  vencimento?: string;
  titulo?: string;
  aplicado?: string;
  data?: string;
  investido?: string;
  plano?: string;
  tabela_ir?: string;
  /** Dono escolhido no investimento, para voltar com ele (R24). */
  empresa_id?: string;
  /** Conta nova de uma empresa (R24). */
  empresa?: string;
}>;

async function Formulario({ searchParams }: { searchParams: Parametros }) {
  await connection();
  const busca = await searchParams;
  const instituicoes = await instituicoesDoUsuario();
  const [empresas, nomePessoal] = await Promise.all([empresasDoUsuario(), nomeDaPessoa()]);
  if (busca.de === "investimentos") {
    // Vindo do cadastro de um ativo (R14): conta de investimentos e, depois, volta ao ativo.
    const dados = new URLSearchParams();
    for (const c of ["tipo", "codigo", "nome", "ativo", "empresa_id"] as const) {
      const v = (busca[c] ?? "").slice(0, 120);
      if (v) dados.set(c, v);
    }
    return (
      <>
        <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm" role="status">
          Conta da corretora: depois de salvar, você volta ao cadastro do ativo com esta conta já escolhida.
        </p>
        <FormConta
          inicial={{ tipo: "corretora", saldo: 0 }}
          hoje={hojeEmSaoPaulo()}
          instituicoes={instituicoes}
          volta="investimentos"
          voltaDados={dados.toString()}
        />
      </>
    );
  }
  if (busca.de === "renda-fixa") {
    // Vindo do cadastro de um título de renda fixa (R14): depois de salvar, volta ao título.
    const dados = new URLSearchParams();
    for (const c of ["tipo", "nome", "indexador", "taxa", "vencimento", "titulo", "investido", "plano", "tabela_ir", "empresa_id"] as const) {
      const v = (busca[c] ?? "").slice(0, 120);
      if (v) dados.set(c, v);
    }
    return (
      <>
        <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm" role="status">
          {busca.tipo === "previdencia"
            ? "Conta do banco ou da seguradora onde o plano de previdência está. Depois de salvar, você volta ao cadastro do plano com esta conta já escolhida."
            : "Conta do banco ou da corretora onde a aplicação está. Depois de salvar, você volta ao cadastro da renda fixa com esta conta já escolhida e o valor aplicado como saldo inicial do título."}
        </p>
        <FormConta
          inicial={{
            saldo: lerValor(busca.aplicado ?? "") ?? undefined,
            data: dataValida(busca.data ?? "") ? busca.data : undefined,
          }}
          hoje={hojeEmSaoPaulo()}
          instituicoes={instituicoes}
          volta="renda-fixa"
          voltaDados={dados.toString()}
        />
      </>
    );
  }
  // Vindo das boas-vindas, volta para lá depois de salvar (próximo passo).
  return (
    <FormConta
      inicial={{ empresa_id: empresas.some((e) => e.id === busca.empresa) ? busca.empresa : null }}
      hoje={hojeEmSaoPaulo()}
      instituicoes={instituicoes}
      empresas={empresas}
      nomePessoal={nomePessoal}
      volta={busca.de === "boas-vindas" ? "boas-vindas" : undefined}
    />
  );
}

export default function PaginaNovaConta({ searchParams }: { searchParams: Parametros }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Nova conta</h1>
      <p className="text-muted">Informe o saldo de hoje. Os lançamentos vão atualizá-lo daqui para frente.</p>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
