-- Sobra Vida · patrimônio (R10), antecipado em 07/12/2026 (ver Decisões)
--
-- Patrimônio líquido = bens + saldos das contas − dívidas.
--
-- bens              : cadastro (nome, tipo). O valor sai da tabela bens e passa para o
--                     histórico avaliacoes_bens (data, valor): vale a avaliação mais recente
--                     até a data. data_saida = vendido/doado/baixado: deixa de contar a partir dela.
-- dividas           : financiamentos, empréstimos e outras (opcionalmente ligadas a um bem).
--                     O saldo devedor fica no histórico saldos_dividas (data, saldo).
--                     data_quitacao: deixa de contar a partir dela.
-- patrimonio_mensal : o patrimônio de cada mês (no último dia do mês, ou "hoje" no mês atual),
--                     para a tela e o gráfico de evolução.
--
-- No oficial e na homologação a tabela bens estava vazia (conferido em 07/12/2026), então as
-- colunas de valor podem sair sem migrar dados.

-- ---------------------------------------------------------------------------
-- bens: o valor vai para o histórico
-- ---------------------------------------------------------------------------
alter table public.bens drop column valor_avaliacao;
alter table public.bens drop column data_avaliacao;
alter table public.bens add column data_saida date;
alter table public.bens add column observacao text check (char_length(observacao) <= 500);

comment on column public.bens.data_saida is 'Vendido, doado ou baixado: o bem deixa de contar no patrimônio a partir desta data.';

create table public.avaliacoes_bens (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  bem_id      uuid not null,
  data        date not null,
  valor       numeric(14, 2) not null check (valor >= 0),
  criado_em   timestamptz not null default now(),
  unique (bem_id, data),
  foreign key (usuario_id, bem_id) references public.bens (usuario_id, id) on delete cascade
);

comment on table public.avaliacoes_bens is 'Histórico de valores de cada bem (R10): vale a avaliação mais recente até a data.';

-- ---------------------------------------------------------------------------
-- dívidas e o histórico do saldo devedor
-- ---------------------------------------------------------------------------
create table public.dividas (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  nome           text not null check (char_length(btrim(nome)) between 1 and 120),
  tipo           text not null check (tipo in ('financiamento', 'emprestimo', 'outro')),
  bem_id         uuid,
  data_quitacao  date,
  observacao     text check (char_length(observacao) <= 500),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  unique (usuario_id, id),
  -- Apagar o bem não apaga a dívida (ela continua existindo): só desfaz a ligação.
  foreign key (usuario_id, bem_id) references public.bens (usuario_id, id) on delete set null (bem_id)
);

comment on table public.dividas is 'Dívidas que entram subtraindo do patrimônio (R10).';
comment on column public.dividas.data_quitacao is 'Quitada: deixa de contar no patrimônio a partir desta data.';

create table public.saldos_dividas (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  divida_id   uuid not null,
  data        date not null,
  saldo       numeric(14, 2) not null check (saldo >= 0),
  criado_em   timestamptz not null default now(),
  unique (divida_id, data),
  foreign key (usuario_id, divida_id) references public.dividas (usuario_id, id) on delete cascade
);

comment on table public.saldos_dividas is 'Histórico do saldo devedor de cada dívida (R10): vale o mais recente até a data.';

create index avaliacoes_bens_bem on public.avaliacoes_bens (bem_id, data desc);
create index saldos_dividas_divida on public.saldos_dividas (divida_id, data desc);
create index dividas_bem on public.dividas (bem_id) where bem_id is not null;

-- ---------------------------------------------------------------------------
-- Proteção por usuário: só o dono lê e mexe
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['avaliacoes_bens', 'dividas', 'saldos_dividas'] loop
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
-- patrimonio_mensal: um registro por mês, do mais antigo ao atual
-- ---------------------------------------------------------------------------
-- p_meses : quantos meses mostrar, terminando no mês de p_hoje (1 a 120).
-- p_hoje  : o dia de hoje em São Paulo, enviado pelo app (o relógio do banco está em UTC).
-- Cada mês é medido no último dia dele; o mês atual, em p_hoje.
-- Contas: saldo inicial + o que foi PAGO até a data (como o "saldo atual" de saldos_contas),
--         só das contas cujo saldo inicial já existia na data.
-- Roda com os direitos de quem chama (security invoker): vale a proteção por usuário.
create function public.patrimonio_mensal(p_meses integer, p_hoje date)
returns table (
  mes      date,
  data     date,
  bens     numeric,
  contas   numeric,
  dividas  numeric,
  liquido  numeric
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
    select mm.mes, coalesce(sum(ult.saldo), 0) as total
    from meses mm
    left join public.dividas d
      on d.data_quitacao is null or d.data_quitacao > mm.data
    left join lateral (
      select s.saldo from public.saldos_dividas s
      where s.divida_id = d.id and s.data <= mm.data
      order by s.data desc limit 1
    ) ult on true
    group by mm.mes
  )
  select mm.mes, mm.data, b.total, c.total, d.total, b.total + c.total - d.total
  from meses mm
  join v_bens b on b.mes = mm.mes
  join v_contas c on c.mes = mm.mes
  join v_dividas d on d.mes = mm.mes
  order by mm.mes;
$$;

comment on function public.patrimonio_mensal(integer, date) is
  'Patrimônio líquido mês a mês (R10): bens + contas − dívidas. O app envia "hoje" no horário de São Paulo.';

revoke execute on function public.patrimonio_mensal(integer, date) from public, anon;
grant execute on function public.patrimonio_mensal(integer, date) to authenticated, service_role;
