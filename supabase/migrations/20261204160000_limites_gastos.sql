-- Sobra Vida · limites de gastos por categoria (pedido do dono, 04/12/2026; regra R20)
-- O usuário define quanto quer gastar por mês numa categoria de despesa
-- (ex.: Supermercado), de um destes jeitos:
--   valor      : um valor fixo em reais por mês (ex.: 2.000,00);
--   percentual : uma parte das receitas do mês (ex.: 20%). O limite acompanha as
--                receitas: com 10.000 recebidos, 20% = 2.000; entrando mais 5.000,
--                o limite passa a 3.000.
-- O quanto já foi gasto e o limite do mês são calculados pelo app a partir de
-- resultado_mensal (visão "previsto": o mês pelo vencimento, pago ou em aberto).
-- Uma categoria tem no máximo um limite. Apagar a categoria apaga o limite.

create table public.limites_gastos (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  categoria_id  uuid not null,
  tipo          text not null check (tipo in ('valor', 'percentual')),
  valor         numeric(14, 2) not null check (valor > 0),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (tipo <> 'percentual' or valor <= 100),
  unique (usuario_id, categoria_id),
  foreign key (usuario_id, categoria_id)
    references public.categorias (usuario_id, id) on delete cascade
);

comment on table public.limites_gastos is 'Limite mensal de gasto por categoria de despesa (R20).';
comment on column public.limites_gastos.valor is 'Em reais (tipo valor) ou em % das receitas do mês (tipo percentual, até 100).';

create index limites_gastos_categoria on public.limites_gastos (categoria_id);

-- Só categorias de despesa podem ter limite.
create function public.limite_so_em_despesa()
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
    raise exception 'Limites só valem para categorias de despesa.' using errcode = '23514';
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger limites_gastos_so_despesa
  before insert or update on public.limites_gastos
  for each row execute function public.limite_so_em_despesa();

alter table public.limites_gastos enable row level security;

create policy "limites: dono le" on public.limites_gastos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "limites: dono cria" on public.limites_gastos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "limites: dono altera" on public.limites_gastos
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));
create policy "limites: dono apaga" on public.limites_gastos
  for delete to authenticated using (usuario_id = (select auth.uid()));

revoke all on public.limites_gastos from anon, authenticated;
grant select, insert, update, delete on public.limites_gastos to authenticated;
grant select, insert, update, delete on public.limites_gastos to service_role;
revoke execute on function public.limite_so_em_despesa() from public, anon;
