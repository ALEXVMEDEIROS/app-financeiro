-- Resumo da estrutura do banco, para comparar o oficial com a homologação (só leitura).
-- Rodar com: npx supabase db query --remote[=<ref>] --read-only -f supabase/tests/estrutura.sql
select 'tabela' as tipo, c.relname || case when c.relrowsecurity then ' (protegida)' else ' (SEM PROTEÇÃO)' end as nome
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
union all
select 'regra', tablename || '.' || policyname from pg_policies where schemaname = 'public'
union all
select 'funcao', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
  || case when p.prosecdef then ' definer' else ' invoker' end
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
union all
select 'gatilho', event_object_schema || '.' || event_object_table || '.' || trigger_name
  from information_schema.triggers where event_object_schema in ('public', 'auth')
union all
select 'restricao', conrelid::regclass::text || '.' || conname
  from pg_constraint where connamespace = 'public'::regnamespace
union all
select 'indice', indexname from pg_indexes where schemaname = 'public'
union all
select 'permissao', grantee || ' ' || privilege_type || ' ' || table_name
  from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated')
union all
select 'execucao', r.rolname || ' executa ' || p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  cross join (values ('anon'), ('authenticated')) v(r0) join pg_roles r on r.rolname = v.r0
  where n.nspname = 'public' and has_function_privilege(r.oid, p.oid, 'execute')
order by 1, 2;
