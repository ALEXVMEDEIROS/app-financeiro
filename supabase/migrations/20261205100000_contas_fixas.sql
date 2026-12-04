-- Sobra Vida · contas fixas (pedido do dono, 04/12/2026; regra R21)
-- Uma categoria de despesa pode ser "fixa": valor, dia do vencimento e conta de
-- onde sai o dinheiro (ex.: Aluguel, R$ 1.500,00, todo dia 10). O Sobra Vida cria
-- sozinho a despesa de cada mês, em aberto, até 12 meses à frente (mês atual + 11).
--   * Os meses já criados ficam em gerado_ate; um mês apagado pelo usuário não volta.
--   * Mudou valor, dia ou conta: mudam as despesas em aberto do mês atual em diante.
--   * Deixou de ser fixa: saem as despesas em aberto do mês atual em diante; as pagas
--     e as atrasadas de meses anteriores ficam.
--   * Categoria desativada: para de criar meses novos.
-- Uma rotina diária (pg_cron) completa os meses de todas as contas fixas.

create table public.contas_fixas (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  categoria_id  uuid not null,
  conta_id      uuid not null,
  valor         numeric(14, 2) not null check (valor > 0 and valor <= 999999999.99),
  dia           smallint not null check (dia between 1 and 31),
  inicio        date not null check (extract(day from inicio) = 1),
  gerado_ate    date check (gerado_ate is null or extract(day from gerado_ate) = 1),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (usuario_id, id),
  unique (usuario_id, categoria_id),
  foreign key (usuario_id, categoria_id)
    references public.categorias (usuario_id, id) on delete cascade,
  foreign key (usuario_id, conta_id)
    references public.contas_financeiras (usuario_id, id) on delete restrict
);

comment on table public.contas_fixas is 'Despesa fixa mensal de uma categoria; gera os lançamentos de cada mês (R21).';
comment on column public.contas_fixas.inicio is 'Primeiro mês (dia 1) em que a despesa é criada.';
comment on column public.contas_fixas.gerado_ate is 'Último mês (dia 1) já criado; meses até aqui não são criados de novo.';

create index contas_fixas_conta on public.contas_fixas (conta_id);

-- Lançamento criado por uma conta fixa. Se a conta fixa for apagada, o
-- lançamento continua, só sem a ligação.
alter table public.lancamentos add column conta_fixa_id uuid;
alter table public.lancamentos
  add constraint lancamentos_conta_fixa_fkey
  foreign key (usuario_id, conta_fixa_id)
  references public.contas_fixas (usuario_id, id) on delete set null (conta_fixa_id);
create index lancamentos_conta_fixa on public.lancamentos (conta_fixa_id) where conta_fixa_id is not null;

-- Só categorias de despesa podem ser fixas.
create function public.conta_fixa_so_em_despesa()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.categorias c
    join public.grupos g on g.id = c.grupo_id
    where c.id = new.categoria_id and g.natureza = 'despesa'
  ) then
    raise exception 'Só categorias de despesa podem ser contas fixas.' using errcode = '23514';
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger contas_fixas_so_despesa
  before insert or update on public.contas_fixas
  for each row execute function public.conta_fixa_so_em_despesa();

alter table public.contas_fixas enable row level security;

create policy "contas fixas: dono le" on public.contas_fixas
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "contas fixas: dono cria" on public.contas_fixas
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "contas fixas: dono altera" on public.contas_fixas
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));
create policy "contas fixas: dono apaga" on public.contas_fixas
  for delete to authenticated using (usuario_id = (select auth.uid()));

revoke all on public.contas_fixas from anon, authenticated;
grant select, insert, update, delete on public.contas_fixas to authenticated;
grant select, insert, update, delete on public.contas_fixas to service_role;
revoke execute on function public.conta_fixa_so_em_despesa() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Vencimento de uma conta fixa num mês: o dia escolhido, ou o último dia do mês
-- quando ele é mais curto (dia 31 em fevereiro vence no dia 28 ou 29).
-- ---------------------------------------------------------------------------
create function public.vencimento_conta_fixa(p_mes date, p_dia smallint)
returns date
language sql
immutable
set search_path = ''
as $$
  select make_date(
    extract(year from p_mes)::int,
    extract(month from p_mes)::int,
    least(p_dia::int, extract(day from (date_trunc('month', p_mes) + interval '1 month - 1 day'))::int)
  );
$$;

-- ---------------------------------------------------------------------------
-- Cria os meses que faltam de uma conta fixa, até o mês atual + 11.
-- security invoker: chamada pelo app, só enxerga as contas fixas do próprio
-- usuário (RLS); chamada pela rotina diária, enxerga todas.
-- Devolve quantos lançamentos criou.
-- ---------------------------------------------------------------------------
create function public.gerar_meses_conta_fixa(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fixa   public.contas_fixas;
  v_ativa  boolean;
  v_atual  date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
  v_limite date;
  v_mes    date;
  v_criados integer := 0;
begin
  select * into v_fixa from public.contas_fixas where id = p_id for update;
  if not found then
    return 0;
  end if;

  select c.ativa and g.ativo into v_ativa
  from public.categorias c join public.grupos g on g.id = c.grupo_id
  where c.id = v_fixa.categoria_id;
  if not coalesce(v_ativa, false) then
    return 0;
  end if;

  v_limite := (v_atual + interval '11 months')::date;
  v_mes := case
    when v_fixa.gerado_ate is null then v_fixa.inicio
    else greatest(v_fixa.inicio, (v_fixa.gerado_ate + interval '1 month')::date)
  end;

  while v_mes <= v_limite loop
    insert into public.lancamentos
      (usuario_id, tipo, data_vencimento, valor, categoria_id, conta_id, conta_fixa_id)
    values
      (v_fixa.usuario_id, 'despesa', public.vencimento_conta_fixa(v_mes, v_fixa.dia),
       v_fixa.valor, v_fixa.categoria_id, v_fixa.conta_id, v_fixa.id);
    v_criados := v_criados + 1;
    v_mes := (v_mes + interval '1 month')::date;
  end loop;

  if v_criados > 0 then
    update public.contas_fixas set gerado_ate = (v_mes - interval '1 month')::date where id = p_id;
  end if;
  return v_criados;
end;
$$;

-- ---------------------------------------------------------------------------
-- Depois de criar ou alterar uma conta fixa: ajusta as despesas em aberto do mês
-- atual em diante (valor, conta e dia) e cria os meses que faltam.
-- ---------------------------------------------------------------------------
create function public.aplicar_conta_fixa(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fixa  public.contas_fixas;
  v_atual date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
begin
  select * into v_fixa from public.contas_fixas where id = p_id;
  if not found then
    raise exception 'Conta fixa não encontrada.' using errcode = 'P0002';
  end if;

  update public.lancamentos l
     set valor = v_fixa.valor,
         conta_id = v_fixa.conta_id,
         data_vencimento = public.vencimento_conta_fixa(date_trunc('month', l.data_vencimento)::date, v_fixa.dia)
   where l.conta_fixa_id = p_id
     and l.data_pagamento is null
     and l.data_vencimento >= v_atual
     and (l.valor, l.conta_id, l.data_vencimento) is distinct from
         (v_fixa.valor, v_fixa.conta_id,
          public.vencimento_conta_fixa(date_trunc('month', l.data_vencimento)::date, v_fixa.dia));

  return public.gerar_meses_conta_fixa(p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Deixar de ser fixa: apaga as despesas em aberto do mês atual em diante e a
-- conta fixa. As pagas e as atrasadas de meses anteriores ficam (sem a ligação).
-- Devolve quantos lançamentos apagou.
-- ---------------------------------------------------------------------------
create function public.encerrar_conta_fixa(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_atual date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
  v_apagados integer;
begin
  delete from public.lancamentos
   where conta_fixa_id = p_id and data_pagamento is null and data_vencimento >= v_atual;
  get diagnostics v_apagados = row_count;
  delete from public.contas_fixas where id = p_id;
  return v_apagados;
end;
$$;

revoke execute on function public.gerar_meses_conta_fixa(uuid) from public, anon;
revoke execute on function public.aplicar_conta_fixa(uuid)     from public, anon;
revoke execute on function public.encerrar_conta_fixa(uuid)    from public, anon;
grant execute on function public.gerar_meses_conta_fixa(uuid) to authenticated;
grant execute on function public.aplicar_conta_fixa(uuid)     to authenticated;
grant execute on function public.encerrar_conta_fixa(uuid)    to authenticated;

-- ---------------------------------------------------------------------------
-- Rotina diária: completa os meses de todas as contas fixas (ex.: na virada do
-- mês entra o 12º mês à frente). Roda como dono do banco, fora da API.
-- ---------------------------------------------------------------------------
create function interno.gerar_todas_contas_fixas()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in select id from public.contas_fixas loop
    v_total := v_total + public.gerar_meses_conta_fixa(v_id);
  end loop;
  return v_total;
end;
$$;

revoke execute on function interno.gerar_todas_contas_fixas() from public, anon, authenticated;

select cron.schedule(
  'gerar-contas-fixas',
  '15 6 * * *',
  $$select interno.gerar_todas_contas_fixas()$$
);
