-- Sobra Vida · F5, sessão 16 · pedido de exclusão da conta (LGPD)
-- A pessoa pede a exclusão; a conta fica bloqueada no app e é apagada de vez
-- 30 dias depois (tarefa diária da sessão 17). Até lá ela pode desistir.
--
-- A data do pedido é gravada pelo banco (now()), não pelo navegador, por isso
-- o pedido e o cancelamento passam por funções em vez de um UPDATE direto.

alter table public.perfis add column exclusao_pedida_em timestamptz;

comment on column public.perfis.exclusao_pedida_em is
  'Quando a pessoa pediu a exclusão da conta. Vazio = conta normal. A exclusão definitiva acontece 30 dias depois.';

create index perfis_exclusao_pedida on public.perfis (exclusao_pedida_em)
  where exclusao_pedida_em is not null;

-- Pede a exclusão da própria conta. Se já havia pedido, mantém a data original.
create function public.pedir_exclusao_conta()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão expirada.' using errcode = '42501';
  end if;
  update public.perfis
     set exclusao_pedida_em = coalesce(exclusao_pedida_em, now())
   where id = (select auth.uid())
  returning exclusao_pedida_em into v_data;
  if v_data is null then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;
  return v_data;
end;
$$;

-- Desiste da exclusão da própria conta.
create function public.cancelar_exclusao_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão expirada.' using errcode = '42501';
  end if;
  update public.perfis set exclusao_pedida_em = null where id = (select auth.uid());
end;
$$;

revoke execute on function public.pedir_exclusao_conta()    from public, anon;
revoke execute on function public.cancelar_exclusao_conta() from public, anon;
grant execute on function public.pedir_exclusao_conta()    to authenticated;
grant execute on function public.cancelar_exclusao_conta() to authenticated;
