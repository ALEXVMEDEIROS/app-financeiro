-- R14 (pedido do dono, 08/12/2026): saldo inicial do ativo.
-- Quem já tem o ativo informa a quantidade e o preço médio numa data; daí em diante
-- as compras refazem o preço médio e as vendas baixam a quantidade, como numa compra.
-- Um saldo inicial por ativo, sem taxas (o preço médio da corretora já as inclui).

alter table public.operacoes_ativos drop constraint operacoes_ativos_tipo_check;
alter table public.operacoes_ativos
  add constraint operacoes_ativos_tipo_check
  check (tipo in ('saldo_inicial', 'compra', 'venda', 'provento'));

alter table public.operacoes_ativos drop constraint operacoes_ativos_check;
alter table public.operacoes_ativos
  add constraint operacoes_ativos_campos_check
  check (
    (tipo in ('compra', 'venda') and quantidade is not null and preco is not null and valor is null and tipo_provento is null)
    or (tipo = 'saldo_inicial' and quantidade is not null and preco is not null and valor is null and tipo_provento is null and custos = 0)
    or (tipo = 'provento' and quantidade is null and preco is null and valor is not null and tipo_provento is not null and custos = 0)
  );

create unique index operacoes_ativos_um_saldo_inicial
  on public.operacoes_ativos (ativo_id) where tipo = 'saldo_inicial';

comment on table public.operacoes_ativos is 'Saldo inicial, compras, vendas e proventos de cada ativo (R14).';

-- Venda nunca deixa a quantidade negativa; no mesmo dia: saldo inicial, compras, vendas.
create or replace function public.conferir_quantidade_ativo()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ativo uuid := coalesce(new.ativo_id, old.ativo_id);
  v_minimo numeric;
begin
  select min(acumulado) into v_minimo
  from (
    select sum(case when o.tipo = 'venda' then -o.quantidade else o.quantidade end)
             over (order by o.data, case o.tipo when 'saldo_inicial' then 0 when 'compra' then 1 else 2 end, o.criado_em, o.id) as acumulado
    from public.operacoes_ativos o
    where o.ativo_id = v_ativo and o.tipo in ('saldo_inicial', 'compra', 'venda')
  ) s;
  if v_minimo < 0 then
    raise exception 'A venda deixaria a quantidade negativa: confira as datas e as quantidades.'
      using errcode = '23514';
  end if;
  return null;
end;
$$;

-- Valor da carteira: o saldo inicial soma na quantidade e seu preço médio vale como
-- preço até haver compra, venda ou cotação mais nova.
create or replace function public.valor_investimentos_na_data(p_data date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(round(q.quantidade * p.preco, 2)), 0)
  from (
    select o.ativo_id, sum(case when o.tipo = 'venda' then -o.quantidade else o.quantidade end) as quantidade
    from public.operacoes_ativos o
    where o.tipo in ('saldo_inicial', 'compra', 'venda') and o.data <= p_data
    group by o.ativo_id
  ) q
  cross join lateral (
    select x.preco from (
      select c.data, c.preco, 1 as prioridade from public.cotacoes_ativos c
      where c.ativo_id = q.ativo_id and c.data <= p_data
      union all
      select o.data, o.preco, 0 from public.operacoes_ativos o
      where o.ativo_id = q.ativo_id and o.tipo in ('saldo_inicial', 'compra', 'venda') and o.data <= p_data and o.preco > 0
    ) x
    order by x.data desc, x.prioridade desc
    limit 1
  ) p
  where q.quantidade > 0;
$$;
