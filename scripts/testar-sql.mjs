// Roda um teste de supabase/tests num Postgres local (PGlite) montado com todas as migrações.
// Não toca em nenhum banco de verdade. Uso: node scripts/testar-sql.mjs supabase/tests/<teste>.sql
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const MIGRACOES = join(resolve(import.meta.dirname, ".."), "supabase", "migrations");
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  grant usage on schema auth, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, instance_id uuid, aud text, role text, email text, created_at timestamptz default now(),
    updated_at timestamptz default now(), raw_user_meta_data jsonb default '{}'::jsonb, raw_app_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  create schema cron;
  create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
`);
for (const m of readdirSync(MIGRACOES).filter((a) => a.endsWith(".sql")).sort()) {
  try {
    await db.exec(readFileSync(join(MIGRACOES, m), "utf8").replace(/create extension if not exists pg_cron[^;]*;/gi, ""));
  } catch (e) {
    console.error(`A estrutura não montou na migração ${m}: ${e.message}`);
    process.exit(1);
  }
}
for (const arquivo of process.argv.slice(2)) {
  try {
    await db.exec(readFileSync(arquivo, "utf8"));
    console.log(`${arquivo}: terminou sem RESULTADO`);
  } catch (e) {
    console.log(`${arquivo}:\n${e.message.replace(/ (?=\d+[-=])/g, "\n  ")}`);
    if (!e.message.startsWith("RESULTADO") || /=false/.test(e.message)) process.exitCode = 1;
  }
}
