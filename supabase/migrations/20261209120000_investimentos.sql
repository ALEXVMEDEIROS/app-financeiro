-- Sobra Vida · carteira de investimentos (R14), etapa 1 — 09/12/2026
--
-- ativos             : o que o usuário tem (ação, FII, ETF, BDR; depois cripto e renda fixa).
-- operacoes_ativos   : compras, vendas e proventos de cada ativo.
-- cotacoes_ativos    : histórico de cotações (por enquanto digitadas pelo usuário; depois, de um
--                      serviço de cotações). Vale a mais recente até a data.
-- valor_investimentos_na_data : quantidade na data × preço mais recente até a data (cotação
--                      ou preço de uma operação). Entra no patrimônio (patrimonio_mensal).
--
-- Decisão de 08/12/2026: sem serviço de cotação por enquanto (licença da B3 e custo); a
-- cotação é digitada pelo usuário. Compras e vendas não mexem no saldo das contas nesta
-- etapa; proventos podem virar receita em Lançamentos (lancamento_id).

create table public.ativos (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  tipo        text not null check (tipo in ('acao', 'fii', 'etf', 'bdr', 'outro')),
  codigo      text not null check (codigo ~ '^[A-Z0-9][A-Z0-9.\-]{0,19}$'),
  nome        text check (char_length(nome) <= 120),
  conta_id    uuid,
  observacao  text check (char_length(observacao) <= 500),
  criado_em   timestamptz not null default now(),
  unique (usuario_id, id),
  unique (usuario_id, codigo),
  -- A corretora é só informativa: apagar a conta não apaga o ativo.
  foreign key (usuario_id, conta_id) references public.contas_financeiras (usuario_id, id) on delete set null (conta_id)
);

comment on table public.ativos is 'Carteira de investimentos (R14): ativos do usuário.';
comment on column public.ativos.codigo is 'Código na bolsa em maiúsculas (PETR4, MXRF11, BOVA11).';

create table public.operacoes_ativos (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  ativo_id       uuid not null,
  tipo           text not null check (tipo in ('compra', 'venda', 'provento')),
  data           date not null check (data between date '1990-01-01' and date '2100-12-31'),
  quantidade     numeric(24, 8) check (quantidade > 0),
  preco          numeric(18, 8) check (preco >= 0),
  custos         numeric(14, 2) not null default 0 check (custos >= 0),
  -- Provento: valor recebido (líquido) e o tipo.
  valor          numeric(14, 2) check (valor > 0),
  tipo_provento  text check (tipo_provento in ('dividendo', 'jcp', 'rendimento', 'outro')),
  lancamento_id  uuid,
  observacao     text check (char_length(observacao) <= 500),
  criado_em      timestamptz not null default now(),
  foreign key (usuario_id, ativo_id) references public.ativos (usuario_id, id) on delete cascade,
  -- Apagar o lançamento do provento só desfaz a ligação.
  foreign key (usuario_id, lancamento_id) references public.lancamentos (usuario_id, id) on delete set null (lancamento_id),
  check (
    (tipo in ('compra', 'venda') and quantidade is not null and preco is not null and valor is null and tipo_provento is null)
    or (tipo = 'provento' and quantidade is null and preco is null and valor is not null and tipo_provento is not null and custos = 0)
  )
);

comment on table public.operacoes_ativos is 'Compras, vendas e proventos de cada ativo (R14).';

create table public.cotacoes_ativos (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  ativo_id    uuid not null,
  data        date not null check (data between date '1990-01-01' and date '2100-12-31'),
  preco       numeric(18, 8) not null check (preco > 0),
  origem      text not null default 'manual' check (origem in ('manual', 'servico')),
  criado_em   timestamptz not null default now(),
  unique (ativo_id, data),
  foreign key (usuario_id, ativo_id) references public.ativos (usuario_id, id) on delete cascade
);

comment on table public.cotacoes_ativos is 'Cotações de cada ativo (R14): vale a mais recente até a data.';

create index operacoes_ativos_ativo on public.operacoes_ativos (ativo_id, data);
create index cotacoes_ativos_ativo on public.cotacoes_ativos (ativo_id, data desc);
create index operacoes_ativos_lancamento on public.operacoes_ativos (lancamento_id) where lancamento_id is not null;

-- ---------------------------------------------------------------------------
-- Venda nunca deixa a quantidade negativa (em nenhuma data, compras do dia antes das vendas).
-- ---------------------------------------------------------------------------
create function public.conferir_quantidade_ativo()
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
    select sum(case o.tipo when 'compra' then o.quantidade else -o.quantidade end)
             over (order by o.data, case o.tipo when 'compra' then 0 else 1 end, o.criado_em, o.id) as acumulado
    from public.operacoes_ativos o
    where o.ativo_id = v_ativo and o.tipo in ('compra', 'venda')
  ) s;
  if v_minimo < 0 then
    raise exception 'A venda deixaria a quantidade negativa: confira as datas e as quantidades.'
      using errcode = '23514';
  end if;
  return null;
end;
$$;

create constraint trigger operacoes_ativos_quantidade
  after insert or update or delete on public.operacoes_ativos
  deferrable initially immediate
  for each row execute function public.conferir_quantidade_ativo();

-- ---------------------------------------------------------------------------
-- Proteção por usuário: só o dono lê e mexe
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['ativos', 'operacoes_ativos', 'cotacoes_ativos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%s: dono le" on public.%I for select to authenticated using (usuario_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: dono cria" on public.%I for insert to authenticated with check (usuario_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: dono altera" on public.%I for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: dono apaga" on public.%I for delete to authenticated using (usuario_id = (select auth.uid()))', t, t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Valor da carteira numa data: quantidade × preço mais recente até a data
-- (cotação digitada ou preço de compra/venda, o que for mais novo).
-- ---------------------------------------------------------------------------
create function public.valor_investimentos_na_data(p_data date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(round(q.quantidade * p.preco, 2)), 0)
  from (
    select o.ativo_id, sum(case o.tipo when 'compra' then o.quantidade else -o.quantidade end) as quantidade
    from public.operacoes_ativos o
    where o.tipo in ('compra', 'venda') and o.data <= p_data
    group by o.ativo_id
  ) q
  cross join lateral (
    select x.preco from (
      select c.data, c.preco, 1 as prioridade from public.cotacoes_ativos c
      where c.ativo_id = q.ativo_id and c.data <= p_data
      union all
      select o.data, o.preco, 0 from public.operacoes_ativos o
      where o.ativo_id = q.ativo_id and o.tipo in ('compra', 'venda') and o.data <= p_data and o.preco > 0
    ) x
    order by x.data desc, x.prioridade desc
    limit 1
  ) p
  where q.quantidade > 0;
$$;

comment on function public.valor_investimentos_na_data(date) is
  'Valor de mercado da carteira (R14) numa data: quantidade × preço mais recente (cotação ou operação).';

revoke execute on function public.valor_investimentos_na_data(date) from public, anon;
grant execute on function public.valor_investimentos_na_data(date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Patrimônio mês a mês, agora com os investimentos.
-- O tipo de retorno muda (coluna nova): precisa recriar a função.
-- ---------------------------------------------------------------------------
drop function public.patrimonio_mensal(integer, date);

create function public.patrimonio_mensal(p_meses integer, p_hoje date)
returns table (
  mes            date,
  data           date,
  bens           numeric,
  contas         numeric,
  investimentos  numeric,
  dividas        numeric,
  liquido        numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with meses as (
    select
      m::date as mes,
      least((m + interval '1 month - 1 day')::date, p_hoje) as data
    from generate_series(
      date_trunc('month', p_hoje) - make_interval(months => greatest(1, least(p_meses, 120)) - 1),
      date_trunc('month', p_hoje),
      interval '1 month'
    ) as m
  ),
  movimentos as (
    select l.conta_id as conta, l.data_pagamento,
      case l.tipo
        when 'receita' then  (l.valor + l.juros + l.multa - l.desconto)
        when 'despesa' then -(l.valor + l.juros + l.multa - l.desconto)
        else -l.valor
      end as delta
    from public.lancamentos l
    where l.data_pagamento is not null
    union all
    select l.conta_destino_id, l.data_pagamento, l.valor
    from public.lancamentos l
    where l.tipo = 'transferencia' and l.data_pagamento is not null
  ),
  v_contas as (
    select mm.mes,
      coalesce(sum(c.saldo_inicial), 0)
      + coalesce((
          select sum(mv.delta)
          from public.contas_financeiras c2
          join movimentos mv on mv.conta = c2.id
          where c2.data_saldo_inicial <= mm.data
            and mv.data_pagamento >= c2.data_saldo_inicial
            and mv.data_pagamento <= mm.data
        ), 0) as total
    from meses mm
    left join public.contas_financeiras c on c.data_saldo_inicial <= mm.data
    group by mm.mes, mm.data
  ),
  v_bens as (
    select mm.mes, coalesce(sum(ult.valor), 0) as total
    from meses mm
    left join public.bens b
      on b.data_saida is null or b.data_saida > mm.data
    left join lateral (
      select a.valor from public.avaliacoes_bens a
      where a.bem_id = b.id and a.data <= mm.data
      order by a.data desc limit 1
    ) ult on true
    group by mm.mes
  ),
  v_dividas as (
    select mm.mes, coalesce(sum(public.saldo_divida_na_data(d.id, mm.data)), 0) as total
    from meses mm
    left join public.dividas d
      on d.data_quitacao is null or d.data_quitacao > mm.data
    group by mm.mes
  ),
  v_investimentos as (
    select mm.mes, public.valor_investimentos_na_data(mm.data) as total
    from meses mm
  )
  select mm.mes, mm.data, b.total, c.total, i.total, d.total, b.total + c.total + i.total - d.total
  from meses mm
  join v_bens b on b.mes = mm.mes
  join v_contas c on c.mes = mm.mes
  join v_investimentos i on i.mes = mm.mes
  join v_dividas d on d.mes = mm.mes
  order by mm.mes;
$$;

comment on function public.patrimonio_mensal(integer, date) is
  'Patrimônio líquido mês a mês (R10 + R14): bens + contas + investimentos − dívidas. O app envia "hoje" no horário de São Paulo.';

revoke execute on function public.patrimonio_mensal(integer, date) from public, anon;
grant execute on function public.patrimonio_mensal(integer, date) to authenticated, service_role;
