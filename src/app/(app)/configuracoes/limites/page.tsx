import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BarraLimite, descricaoDoLimite } from "@/components/limite";
import type { GrupoDeOpcoes } from "@/components/ui/campos";
import { Botao } from "@/components/ui/botao";
import { hojeEmSaoPaulo, nomeDoMes } from "@/lib/datas";
import { totaisDoMes, type LinhaResultado } from "@/lib/limites";
import { limitesDoMes } from "@/lib/limites-servidor";
import { createClient } from "@/lib/supabase/server";
import { removerLimite } from "./acoes";
import { FormLimite } from "./form-limite";

export const metadata: Metadata = { title: "Limites de gastos · Sobra Vida", robots: { index: false } };

type Busca = { editar?: string; salvo?: string; removido?: string; categoria?: string };

async function Conteudo({ searchParams }: { searchParams: Promise<Busca> }) {
  await connection();
  const { editar, salvo, removido, categoria } = await searchParams;
  const supabase = await createClient();
  const hoje = hojeEmSaoPaulo();
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));

  const [resultado, grupos, categorias] = await Promise.all([
    supabase.rpc("resultado_mensal", { p_ano: ano, p_visao: "previsto" }),
    supabase.from("grupos").select("id, nome, ordem").eq("natureza", "despesa").eq("ativo", true),
    supabase.from("categorias").select("id, nome, grupo_id").eq("ativa", true),
  ]);
  const linhas = (resultado.data ?? []) as LinhaResultado[];
  const limites = await limitesDoMes(supabase, hoje, linhas);
  const receitas = totaisDoMes(linhas, mes).receitas;

  const comLimite = new Set(limites.map((l) => l.categoria_id));
  // Nomes repetidos em grupos diferentes (ex.: Supermercado em Moradia e em Alimentação) levam o grupo no rótulo.
  const gruposDespesa = new Set((grupos.data ?? []).map((g) => g.id));
  const vezes = new Map<string, number>();
  for (const c of categorias.data ?? []) if (gruposDespesa.has(c.grupo_id)) vezes.set(c.nome, (vezes.get(c.nome) ?? 0) + 1);
  const opcoes: GrupoDeOpcoes[] = (grupos.data ?? [])
    .sort((a, b) => a.ordem - b.ordem)
    .map((g) => ({
      grupo: g.nome,
      opcoes: (categorias.data ?? [])
        .filter((c) => c.grupo_id === g.id)
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
        .map((c) => {
          const nome = (vezes.get(c.nome) ?? 0) > 1 ? `${c.nome} (${g.nome})` : c.nome;
          return { valor: c.id, rotulo: comLimite.has(c.id) ? `${nome} · já tem limite` : nome };
        }),
    }))
    .filter((g) => g.opcoes.length > 0);

  const emEdicao = editar ? limites.find((l) => l.id === editar) : undefined;

  return (
    <div className="flex flex-col gap-6">
      {salvo && (
        <p className="rounded-lg bg-pos/10 px-3 py-2 font-semibold text-pos" role="status">
          Limite salvo.
        </p>
      )}
      {removido && (
        <p className="rounded-lg bg-surface px-3 py-2 font-semibold" role="status">
          Limite removido. Os lançamentos continuam como estavam.
        </p>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="titulo-limites">
        <h2 id="titulo-limites" className="font-display text-xl font-bold">
          Uso em {nomeDoMes(hoje)}
        </h2>
        {limites.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-surface p-4 text-muted">
            Nenhum limite ainda. Cadastre o primeiro abaixo, por exemplo &quot;Supermercado: até R$ 1.500,00
            por mês&quot;.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {limites.map((l) => (
              <li key={l.id} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
                <BarraLimite nome={l.categoria} grupo={l.grupo} uso={l.uso} tipo={l.tipo} valor={l.valor} mostrarRegra={false} />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="text-sm text-muted">
                    Limite: {descricaoDoLimite(l.tipo, l.valor)}
                  </span>
                  <span className="flex gap-1">
                    <Link
                      href={`/configuracoes/limites?editar=${l.id}#formulario`}
                      className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-accent underline-offset-4 hover:underline"
                    >
                      Alterar
                    </Link>
                    <form action={removerLimite}>
                      <input type="hidden" name="id" value={l.id} />
                      <Botao type="submit" variante="discreto" className="text-neg">
                        Remover
                      </Botao>
                    </form>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="formulario" className="flex scroll-mt-20 flex-col gap-3" aria-labelledby="titulo-form">
        <h2 id="titulo-form" className="font-display text-xl font-bold">
          {emEdicao ? `Alterar o limite de ${emEdicao.categoria}` : "Novo limite"}
        </h2>
        {opcoes.length === 0 && !emEdicao ? (
          <p className="text-muted">
            Você ainda não tem categorias de despesa ativas. Crie em{" "}
            <Link href="/configuracoes/plano-de-contas" className="font-semibold text-accent underline">
              Plano de contas
            </Link>
            .
          </p>
        ) : (
          <FormLimite
            key={emEdicao?.id ?? "novo"}
            categorias={opcoes}
            receitasDoMes={receitas}
            categoriaInicial={categoria}
            inicial={emEdicao ? { categoria: emEdicao.categoria_id, tipo: emEdicao.tipo, valor: emEdicao.valor } : undefined}
          />
        )}
        {emEdicao && (
          <Link href="/configuracoes/limites" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
            Cancelar alteração
          </Link>
        )}
      </section>
    </div>
  );
}

export default function PaginaLimites({ searchParams }: { searchParams: Promise<Busca> }) {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-sm">
        <Link href="/configuracoes" className="font-semibold text-accent underline-offset-4 hover:underline">
          ← Configurações
        </Link>
      </p>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Limites de gastos</h1>
      <p className="text-muted">
        Defina quanto quer gastar por mês em cada categoria de despesa. Ao lançar uma despesa, o Sobra Vida
        mostra quanto do limite já foi usado e avisa quando chegar a 80%. Contam as despesas com vencimento
        no mês, pagas ou não.
      </p>
      <Suspense fallback={<p className="text-muted">Carregando limites…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
