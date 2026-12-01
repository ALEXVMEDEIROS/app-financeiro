-- Sobra Vida · F5, sessão 17 · exclusão definitiva da conta (LGPD)
-- Quem pediu a exclusão (sessão 16) tem 30 dias para desistir. Depois disso,
-- uma tarefa diária apaga o usuário em auth.users; todas as tabelas do app
-- apontam para ele com ON DELETE CASCADE, então os dados vão junto (perfil,
-- contas, plano de contas, pessoas, lançamentos, importações), assim como as
-- sessões e os logins (e-mail e Google) do Supabase Auth.
--
-- O registro do que foi apagado guarda só o código (id) do usuário e as datas,
-- sem nome nem e-mail: serve para provar que a exclusão foi feita.

create extension if not exists pg_cron with schema pg_catalog;

create table interno.exclusoes_realizadas (
  usuario_id   uuid primary key,
  pedida_em    timestamptz not null,
  excluida_em  timestamptz not null default now()
);

comment on table interno.exclusoes_realizadas is
  'Contas apagadas pela tarefa diária: só id e datas, sem dado pessoal (LGPD).';

revoke all on interno.exclusoes_realizadas from public, anon, authenticated;

-- Apaga as contas com pedido de exclusão há 30 dias ou mais.
-- Por segurança, no máximo 50 por execução (o resto fica para o dia seguinte).
-- Devolve quantas contas foram apagadas.
create function interno.excluir_contas_vencidas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select coalesce(array_agg(id), '{}')
    into v_ids
    from (
      select p.id
        from public.perfis p
       where p.exclusao_pedida_em is not null
         and p.exclusao_pedida_em <= now() - interval '30 days'
       order by p.exclusao_pedida_em
       limit 50
    ) vencidas;

  if cardinality(v_ids) = 0 then
    return 0;
  end if;

  insert into interno.exclusoes_realizadas (usuario_id, pedida_em)
  select p.id, p.exclusao_pedida_em from public.perfis p where p.id = any (v_ids)
  on conflict (usuario_id) do nothing;

  delete from auth.users where id = any (v_ids);

  return cardinality(v_ids);
end;
$$;

comment on function interno.excluir_contas_vencidas() is
  'Tarefa diária (pg_cron): apaga as contas com pedido de exclusão há 30 dias ou mais.';

revoke execute on function interno.excluir_contas_vencidas() from public, anon, authenticated;

-- Todo dia às 06:00 UTC (03:00 em Brasília). Com o mesmo nome, reagendar substitui.
select cron.schedule(
  'excluir-contas-vencidas',
  '0 6 * * *',
  $job$select interno.excluir_contas_vencidas()$job$
);
