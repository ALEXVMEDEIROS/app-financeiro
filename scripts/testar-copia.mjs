// Teste de restauração de uma cópia de segurança do Sobra Vida.
//
// Uso:  npm run testar-copia                    → testa a cópia mais recente de Documentos\Sobra Vida - copias
//       npm run testar-copia -- "<pasta da cópia>"
//
// Monta um banco Postgres SÓ NA MEMÓRIA deste computador (PGlite), cria a estrutura pelas
// migrações do projeto (supabase/migrations), decifra a cópia e restaura os dados nele.
// Confere: linhas por tabela contra o resumo da cópia, soma dos valores dos lançamentos e
// se as funções do painel rodam para cada usuário. Nada é gravado em disco nem enviado;
// o oficial e a homologação não são tocados.
//
// Limitação conhecida: a cópia não tem senhas nem a ligação com o login do Google (de
// propósito). Numa restauração real os dados voltam, mas cada pessoa entra de novo.

import { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { EXTENSAO, decifrar, senhaDasCopias } from "./cifra-copia.mjs";

const PROJETO = resolve(import.meta.dirname, "..");
const MIGRACOES = join(PROJETO, "supabase", "migrations");

// Mesma ordem do copia-banco.mjs (pais antes dos filhos).
const ORDEM = [
  "perfis",
  "grupos",
  "categorias",
  "centros_custo",
  "formas_pagamento",
  "empresas", // antes das contas e dos bens, que apontam para a empresa (R24)
  "contas_financeiras",
  "pessoas",
  "bens",
  "avaliacoes_bens",
  "importacoes",
  "dividas", // antes dos lançamentos: as prestações apontam para a dívida (R22)
  "contas_fixas",
  "imoveis_venda", // investimento em imóveis: depois dos bens e antes dos lançamentos, que apontam para ele
  "lancamentos",
  "limites_gastos",
  "saldos_dividas",
  "ativos", // carteira de investimentos (R14)
  "operacoes_ativos", // depois dos lançamentos: o provento pode apontar para a receita
  "cotacoes_ativos",
  "titulos_renda_fixa", // renda fixa (R14, etapa 3)
  "movimentos_renda_fixa",
  "vendas_imoveis", // antes dos gastos, que podem apontar para uma venda
  "gastos_imoveis",
  "planos_futuro", // Pensando no futuro (R18, etapa 2)
];

function pastaDaCopia() {
  if (process.argv[2]) return resolve(process.argv[2]);
  const base = join(homedir(), "Documents", "Sobra Vida - copias");
  const copias = existsSync(base) ? readdirSync(base).filter((n) => /^\d{4}-\d{2}-\d{2}_\d{4}$/.test(n)).sort() : [];
  if (copias.length === 0) {
    console.error(`Nenhuma cópia em ${base}. Rode antes: npm run copia-banco`);
    process.exit(1);
  }
  return join(base, copias.at(-1));
}

const COPIA = pastaDaCopia();
if (!existsSync(join(COPIA, "_resumo.json"))) {
  console.error(`Não é uma pasta de cópia (falta _resumo.json): ${COPIA}`);
  process.exit(1);
}
console.log(`Cópia testada: ${COPIA}\n`);

const senha = senhaDasCopias();
const resumo = JSON.parse(readFileSync(join(COPIA, "_resumo.json"), "utf8"));
const ler = (tabela) =>
  JSON.parse(decifrar(readFileSync(join(COPIA, `${tabela.replace(".", "_")}.json${EXTENSAO}`)), senha).toString("utf8"));

const db = new PGlite();
const problemas = [];

// O que o Supabase já traz pronto e as migrações supõem: papéis, auth.users, auth.uid() e pg_cron.
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz default now(),
    raw_user_meta_data jsonb default '{}'::jsonb, raw_app_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema cron;
  create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
`);

const migracoes = readdirSync(MIGRACOES).filter((a) => a.endsWith(".sql")).sort();
for (const m of migracoes) {
  const sql = readFileSync(join(MIGRACOES, m), "utf8").replace(/create extension if not exists pg_cron[^;]*;/gi, "");
  try {
    await db.exec(sql);
  } catch (e) {
    console.error(`A estrutura não montou na migração ${m}: ${e.message}`);
    process.exit(1);
  }
}
console.log(`Estrutura: ${migracoes.length} migrações aplicadas.`);

// Tabela nova que o copia-banco ainda não copia aparece aqui.
const tabelas = (
  await db.query("select table_name as t from information_schema.tables where table_schema='public' and table_type='BASE TABLE'")
).rows.map((r) => r.t);
const fora = tabelas.filter((t) => !ORDEM.includes(t));
if (fora.length) problemas.push(`tabelas fora da cópia: ${fora.join(", ")} (incluir em ORDEM no copia-banco e aqui)`);

// Usuários sem o gatilho de cadastro (ele criaria os dados iniciais, que já estão na cópia).
await db.exec("alter table auth.users disable trigger user");
await db.query(
  "insert into auth.users (id, email, created_at) select id, email, created_at from json_populate_recordset(null::auth.users, $1::json)",
  [JSON.stringify(ler("auth.users"))],
);
await db.exec("alter table auth.users enable trigger user");

for (const t of ORDEM.filter((t) => tabelas.includes(t))) {
  // Cópia feita antes de a tabela existir: não tem o arquivo nem a contagem; conta como vazia.
  const semArquivo = !existsSync(join(COPIA, `${t}.json${EXTENSAO}`));
  if (semArquivo && resumo.tabelas[t] === undefined) {
    console.log(`${t.padEnd(20)}      — (tabela mais nova que a cópia)`);
    continue;
  }
  const linhas = ler(t);
  const colunas = (
    await db.query(
      `select column_name from information_schema.columns
        where table_schema='public' and table_name=$1 and is_generated='NEVER'
          and coalesce(identity_generation,'') <> 'ALWAYS' order by ordinal_position`,
      [t],
    )
  ).rows
    // Só as colunas que existem na cópia: coluna mais nova que ela fica com o valor padrão.
    .filter((r) => linhas.length === 0 || linhas.some((l) => Object.hasOwn(l, r.column_name)))
    .map((r) => `"${r.column_name}"`)
    .join(", ");
  try {
    await db.query(
      `insert into public.${t} (${colunas}) select ${colunas} from json_populate_recordset(null::public.${t}, $1::json)`,
      [JSON.stringify(linhas)],
    );
  } catch (e) {
    problemas.push(`${t}: não restaurou (${e.message})`);
    console.log(`${t.padEnd(20)}  ERRO`);
    continue;
  }
  const [{ n }] = (await db.query(`select count(*)::int as n from public.${t}`)).rows;
  const ok = n === linhas.length && n === resumo.tabelas[t];
  if (!ok) problemas.push(`${t}: restauradas ${n}, na cópia ${linhas.length}, no resumo ${resumo.tabelas[t]}`);
  console.log(`${t.padEnd(20)} ${String(n).padStart(6)} linhas ${ok ? "ok" : "DIFERENTE"}`);
}

// Valores: soma dos lançamentos na cópia × no banco restaurado (em centavos).
const somaCopia = ler("lancamentos").reduce((s, l) => s + BigInt(Math.round(Number(l.valor) * 100)), 0n);
const [{ s }] = (await db.query("select coalesce(sum(round(valor * 100)), 0)::bigint as s from public.lancamentos")).rows;
const somaOk = somaCopia === BigInt(s);
if (!somaOk) problemas.push("a soma dos valores dos lançamentos não confere");
console.log(`\nSoma dos valores dos lançamentos: ${somaOk ? "confere" : "NÃO confere"}`);

// Funções do painel, como cada usuário que tem lançamentos.
const donos = (await db.query("select distinct usuario_id from public.lancamentos")).rows;
for (const { usuario_id } of donos) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [usuario_id]);
  for (const [nome, sql] of [
    ["saldos_contas", "select count(*) from public.saldos_contas(null, null)"],
    ["resultado_mensal", "select count(*) from public.resultado_mensal(extract(year from now())::int, null)"],
    ["patrimonio_mensal", "select count(*) from public.patrimonio_mensal(12, current_date)"],
  ]) {
    try {
      await db.query(sql);
    } catch (e) {
      problemas.push(`${nome} falhou: ${e.message}`);
    }
  }
}
console.log(`Funções do painel testadas para ${donos.length} usuário(s).`);

await db.close();
if (problemas.length) {
  console.error(`\nPROBLEMAS:\n- ${problemas.join("\n- ")}`);
  process.exit(1);
}
console.log("\nRestauração completa, sem problemas.");
