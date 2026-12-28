-- Imóveis para venda, do jeito que o dono controla a obra (pedido de 28/12/2026):
-- 1) saldo inicial: o que já estava investido ao cadastrar (pode ser zero). Investido = saldo + pagamentos.
-- 2) unidades: um prédio tem várias, vendidas uma a uma. O custo é dividido por igual entre elas.
-- 3) vendas_imoveis: cada venda tem o seu resultado = preço − custo das unidades − custos daquela venda.
-- 4) credor em cada pagamento e a etapa "administração da obra".

alter table public.imoveis_venda
  add column unidades integer not null default 1 check (unidades between 1 and 1000),
  add column saldo_inicial numeric(14, 2) not null default 0 check (saldo_inicial >= 0),
  add column data_saldo_inicial date not null default (now() at time zone 'America/Sao_Paulo')::date check (data_saldo_inicial >= date '1990-01-01');
comment on column public.imoveis_venda.saldo_inicial is 'O que já estava investido no imóvel antes do primeiro pagamento registrado no app.';
comment on column public.imoveis_venda.valor_previsto is 'Por quanto a pessoa espera vender tudo (todas as unidades), para o lucro previsto.';

create table public.vendas_imoveis (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  imovel_id     uuid not null,
  descricao     text check (descricao is null or char_length(descricao) <= 120),
  unidades      integer not null default 1 check (unidades >= 1),
  data          date not null check (data >= date '1990-01-01'),
  valor         numeric(14, 2) not null check (valor > 0),
  lancamento_id uuid,
  criado_em     timestamptz not null default now(),
  unique (usuario_id, imovel_id, id),
  constraint vendas_imoveis_imovel_fkey
    foreign key (usuario_id, imovel_id) references public.imoveis_venda (usuario_id, id) on delete cascade,
  constraint vendas_imoveis_lancamento_fkey
    foreign key (usuario_id, lancamento_id) references public.lancamentos (usuario_id, id) on delete set null (lancamento_id)
);
create index vendas_imoveis_lancamento on public.vendas_imoveis (lancamento_id) where lancamento_id is not null;
comment on table public.vendas_imoveis is 'Vendas de cada imóvel, por unidade. lancamento_id: a receita criada junto em Lançamentos.';

alter table public.vendas_imoveis enable row level security;
create policy "vendas_imoveis: dono le" on public.vendas_imoveis for select to authenticated using (usuario_id = (select auth.uid()));
create policy "vendas_imoveis: dono cria" on public.vendas_imoveis for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "vendas_imoveis: dono altera" on public.vendas_imoveis for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "vendas_imoveis: dono apaga" on public.vendas_imoveis for delete to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.vendas_imoveis from anon, authenticated;
grant select, insert, update, delete on public.vendas_imoveis to authenticated, service_role;

-- As vendas já registradas (do imóvel inteiro) passam para a tabela nova.
insert into public.vendas_imoveis (usuario_id, imovel_id, data, valor, lancamento_id)
select usuario_id, id, data_venda, valor_venda, venda_lancamento_id from public.imoveis_venda where data_venda is not null;

-- Não dá para vender mais unidades do que existem, nem reduzir abaixo do que já foi vendido.
create or replace function public.conferir_unidades_vendidas()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_total integer;
  v_vendidas integer;
begin
  if tg_table_name = 'imoveis_venda' then
    v_total := new.unidades;
    select coalesce(sum(v.unidades), 0) into v_vendidas from public.vendas_imoveis v where v.imovel_id = new.id;
  else
    -- Trava o imóvel: duas vendas ao mesmo tempo não passam do total.
    select i.unidades into v_total from public.imoveis_venda i where i.id = new.imovel_id for update;
    select coalesce(sum(v.unidades), 0) + new.unidades into v_vendidas
    from public.vendas_imoveis v where v.imovel_id = new.imovel_id and v.id <> new.id;
  end if;
  if v_vendidas > v_total then
    raise exception 'Unidades vendidas acima do total do imóvel.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.conferir_unidades_vendidas() from public, anon, authenticated;
create trigger vendas_imoveis_unidades before insert or update on public.vendas_imoveis
  for each row execute function public.conferir_unidades_vendidas();
create trigger imoveis_venda_unidades before update of unidades on public.imoveis_venda
  for each row execute function public.conferir_unidades_vendidas();

alter table public.gastos_imoveis
  add column credor text check (credor is null or char_length(credor) <= 120),
  add column venda_id uuid,
  -- O custo de uma venda só pode ser de uma venda do mesmo imóvel.
  add constraint gastos_imoveis_venda_fkey
    foreign key (usuario_id, imovel_id, venda_id) references public.vendas_imoveis (usuario_id, imovel_id, id) on delete set null (venda_id),
  add constraint gastos_imoveis_venda_so_custo_da_venda check (venda_id is null or etapa = 'venda'),
  drop constraint gastos_imoveis_etapa_check,
  add constraint gastos_imoveis_etapa_check
    check (etapa in ('terreno', 'projeto', 'material', 'mao_de_obra', 'administracao', 'regularizacao', 'impostos', 'venda', 'outros'));
create index gastos_imoveis_venda on public.gastos_imoveis (venda_id) where venda_id is not null;
comment on column public.gastos_imoveis.credor is 'Quem recebeu o pagamento.';
comment on column public.gastos_imoveis.venda_id is 'Custo só desta venda (corretagem, por exemplo); nulo = dividido entre todas as unidades.';

-- Imóvel pessoal: vale o que custou, só das unidades ainda não vendidas na data.
create or replace function public.valor_investimentos_na_data(p_data date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((
    select sum(round(q.quantidade * p.preco, 2))
    from (
      select o.ativo_id, sum(case when o.tipo = 'venda' then -o.quantidade else o.quantidade end) as quantidade
      from public.operacoes_ativos o
      join public.ativos a on a.id = o.ativo_id and a.empresa_id is null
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
    where q.quantidade > 0
  ), 0)
  + coalesce((
    select sum(round(
      ((case when i.data_saldo_inicial <= p_data then i.saldo_inicial else 0 end)
        + coalesce((select sum(g.valor) from public.gastos_imoveis g where g.imovel_id = i.id and g.venda_id is null and g.data <= p_data), 0))
      * (i.unidades - coalesce((select sum(v.unidades) from public.vendas_imoveis v where v.imovel_id = i.id and v.data <= p_data), 0))
      / i.unidades, 2))
    from public.imoveis_venda i
    where i.empresa_id is null
  ), 0);
$$;

alter table public.imoveis_venda
  drop constraint imoveis_venda_receita_so_com_venda,
  drop constraint imoveis_venda_data_e_valor,
  drop constraint imoveis_venda_lancamento_fkey,
  drop column data_venda,
  drop column valor_venda,
  drop column venda_lancamento_id;
