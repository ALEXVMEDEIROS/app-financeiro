-- Teste de isolamento entre dois logins (sessão F5-20). Roda só na HOMOLOGAÇÃO e desfaz tudo no fim (rollback):
--   npx.cmd supabase db query --remote=vrphyuecrarshififyfl --output-format json --yes -f supabase/testes/isolamento.sql
-- Pega os dois usuários com mais lançamentos (A e B) e tenta, como A, ler, alterar, apagar e usar dados de B.
-- Esperado: zeros nas leituras e alterações, "bloqueado" nas tentativas de gravar e "sim" nas conferências.
begin;
create temp table ids as
  select (select usuario_id from public.lancamentos group by usuario_id order by count(*) desc limit 1) as a,
         (select usuario_id from public.lancamentos group by usuario_id order by count(*) desc offset 1 limit 1) as b;
alter table ids add column conta_b uuid, add column cat_b uuid;
update ids set conta_b = (select id from public.contas_financeiras where usuario_id = ids.b limit 1),
               cat_b = (select id from public.categorias where usuario_id = ids.b limit 1);
create temp table log(teste text, resultado text);
create temp table totais as select (select count(*) from public.lancamentos where usuario_id=(select b from ids)) as lanc_b,
  (select count(*) from public.pessoas where usuario_id=(select b from ids)) as pess_b;
grant all on ids, log to authenticated;
select set_config('request.jwt.claims', json_build_object('sub',(select a from ids),'role','authenticated')::text, true);
set local role authenticated;
insert into log select 'A vê linhas de B: '||t, n::text from (
  select 'perfis' t, count(*) n from public.perfis where id=(select b from ids)
  union all select 'lancamentos', count(*) from public.lancamentos where usuario_id=(select b from ids)
  union all select 'contas', count(*) from public.contas_financeiras where usuario_id=(select b from ids)
  union all select 'categorias', count(*) from public.categorias where usuario_id=(select b from ids)
  union all select 'grupos', count(*) from public.grupos where usuario_id=(select b from ids)
  union all select 'pessoas', count(*) from public.pessoas where usuario_id=(select b from ids)
  union all select 'centros', count(*) from public.centros_custo where usuario_id=(select b from ids)
  union all select 'formas', count(*) from public.formas_pagamento where usuario_id=(select b from ids)
  union all select 'bens', count(*) from public.bens where usuario_id=(select b from ids)
  union all select 'importacoes', count(*) from public.importacoes where usuario_id=(select b from ids)
  union all select 'avaliacoes_bens', count(*) from public.avaliacoes_bens where usuario_id=(select b from ids)
  union all select 'dividas', count(*) from public.dividas where usuario_id=(select b from ids)
  union all select 'saldos_dividas', count(*) from public.saldos_dividas where usuario_id=(select b from ids)
  union all select 'A vê as próprias (lancamentos)', count(*) from public.lancamentos where usuario_id=(select a from ids)) x;
with u as (update public.lancamentos set observacao='invadido' where usuario_id=(select b from ids) returning 1) insert into log select 'A altera lançamentos de B', count(*)::text from u;
with d as (delete from public.pessoas where usuario_id=(select b from ids) returning 1) insert into log select 'A apaga pessoas de B', count(*)::text from d;
with u as (update public.perfis set nome='invadido' where id=(select b from ids) returning 1) insert into log select 'A altera perfil de B', count(*)::text from u;
do $$ begin
  insert into public.centros_custo(usuario_id, nome) values ((select b from ids), 'invasao');
  insert into log values ('A cria registro em nome de B', 'PASSOU (falha!)');
exception when others then insert into log values ('A cria registro em nome de B', 'bloqueado '||sqlstate); end $$;
do $$ begin
  insert into public.lancamentos select (jsonb_populate_record(null::public.lancamentos,
    to_jsonb(l) - 'id' || jsonb_build_object('id', gen_random_uuid(), 'conta_id', (select conta_b from ids)))).*
    from public.lancamentos l where usuario_id=(select a from ids) and conta_destino_id is null limit 1;
  insert into log values ('A lança na conta de B', 'PASSOU (falha!)');
exception when others then insert into log values ('A lança na conta de B', 'bloqueado '||sqlstate); end $$;
do $$ begin
  update public.lancamentos set categoria_id=(select cat_b from ids) where id=(select id from public.lancamentos where usuario_id=(select a from ids) and categoria_id is not null limit 1);
  insert into log values ('A usa categoria de B', 'PASSOU (falha!)');
exception when others then insert into log values ('A usa categoria de B', 'bloqueado '||sqlstate); end $$;
reset role;
insert into log select 'conferência: lançamentos de B intactos', case when (select count(*) from public.lancamentos where usuario_id=(select b from ids) and observacao='invadido')=0 and (select count(*) from public.lancamentos where usuario_id=(select b from ids))=(select lanc_b from totais) then 'sim' else 'NÃO' end;
insert into log select 'conferência: pessoas de B intactas', case when (select count(*) from public.pessoas where usuario_id=(select b from ids))=(select pess_b from totais) then 'sim' else 'NÃO' end;
select * from log;
rollback;
