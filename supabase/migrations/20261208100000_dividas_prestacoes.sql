-- Sobra Vida · dívida em prestações (pedido do dono, 07/12/2026; regra R22)
-- Ao cadastrar uma dívida, o usuário escolhe "em prestações" ou "valor fixo".
-- Em prestações: total de prestações, número da próxima (dívida já em andamento:
-- "próxima é a 31 de 60"), valor (igual em todas), vencimento da próxima, conta e
-- categoria. O app cria de uma vez as despesas em aberto, de "31/60" a "60/60",
-- ligadas à dívida (lancamentos.divida_id). O usuário só marca cada uma como paga.
--   * Saldo devedor cai sozinho (decisão do dono, 08/12/2026): saldo numa data =
--     último saldo registrado até a data − valor das prestações pagas depois dele
--     (até a data). O cadastro registra o saldo inicial = prestações × valor; o
--     usuário ainda pode corrigir à mão pelo extrato do banco (novo registro).
--   * Mudou valor, conta ou categoria: mudam só as prestações em aberto do mês
--     atual em diante; as pagas não mudam (como nas contas fixas, R21).
--   * Quitada antes: saem as prestações em aberto com vencimento a partir da data
--     da quitação. Dívida excluída: saem todas as em aberto; as pagas ficam.

-- Financiamentos passam de 48 prestações (imóvel: até 420 meses).
alter table public.lancamentos drop constraint lancamento_parcelas;
alter table public.lancamentos add constraint lancamento_parcelas check (
  (parcela_num is null and parcela_total is null and grupo_parcelas_id is null)
  or (
    parcela_num is not null and parcela_total is not null and grupo_parcelas_id is not null
    and parcela_total between 2 and 600
    and parcela_num between 1 and parcela_total
  )
);

alter table public.dividas
  add column prestacoes_total   smallint,
  add column prestacao_inicial  smallint,
  add column valor_prestacao    numeric(14, 2),
  add column primeiro_vencimento date,
  add column conta_id           uuid,
  add column categoria_id       uuid,
  add constraint divida_prestacoes check (
    (prestacoes_total is null and prestacao_inicial is null and valor_prestacao is null
      and primeiro_vencimento is null and conta_id is null and categoria_id is null)
    or (
      prestacoes_total between 2 and 600
      and prestacao_inicial between 1 and prestacoes_total
      and valor_prestacao > 0 and valor_prestacao <= 999999999.99
      and primeiro_vencimento between date '2000-01-01' and date '2100-12-31'
      and conta_id is not null and categoria_id is not null
    )
  ),
  add constraint dividas_conta_fkey foreign key (usuario_id, conta_id)
    references public.contas_financeiras (usuario_id, id) on delete restrict,
  add constraint dividas_categoria_fkey foreign key (usuario_id, categoria_id)
    references public.categorias (usuario_id, id) on delete restrict;

comment on column public.dividas.prestacoes_total is 'Em prestações (R22): total de prestações do contrato; vazio = valor fixo.';
comment on column public.dividas.prestacao_inicial is 'Número da primeira prestação criada no app (dívida já em andamento).';
comment on column public.dividas.primeiro_vencimento is 'Vencimento da prestação prestacao_inicial; as seguintes, mês a mês no mesmo dia.';

create index dividas_conta on public.dividas (conta_id) where conta_id is not null;
create index dividas_categoria on public.dividas (categoria_id) where categoria_id is not null;

-- Prestação ligada à dívida. Se a dívida for apagada, a prestação paga continua,
-- só sem a ligação (as em aberto são apagadas antes, pelo app).
alter table public.lancamentos add column divida_id uuid;
alter table public.lancamentos
  add constraint lancamentos_divida_fkey
  foreign key (usuario_id, divida_id)
  references public.dividas (usuario_id, id) on delete set null (divida_id);
create index lancamentos_divida on public.lancamentos (divida_id) where divida_id is not null;

-- ---------------------------------------------------------------------------
-- Só categorias de despesa (mesma regra das contas fixas).
-- ---------------------------------------------------------------------------
create function public.divida_categoria_de_despesa()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.categoria_id is not null and not exists (
    select 1
    from public.categorias c
    join public.grupos g on g.id = c.grupo_id
    where c.id = new.categoria_id and g.natureza = 'despesa'
  ) then
    raise exception 'A categoria das prestações deve ser de despesa.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger dividas_categoria_despesa
  before insert or update of categoria_id on public.dividas
  for each row execute function public.divida_categoria_de_despesa();

revoke execute on function public.divida_categoria_de_despesa() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Saldo devedor de uma dívida numa data: último saldo registrado até a data,
-- menos o valor das prestações pagas depois dele (até a data). Nunca negativo.
-- Para dívidas de valor fixo (sem prestações ligadas) é só o último saldo.
-- ---------------------------------------------------------------------------
create function public.saldo_divida_na_data(p_divida uuid, p_data date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select greatest(0, s.saldo - coalesce((
      select sum(l.valor)
      from public.lancamentos l
      where l.divida_id = p_divida
        and l.data_pagamento > s.data
        and l.data_pagamento <= p_data
    ), 0))
  from public.saldos_dividas s
  where s.divida_id = p_divida and s.data <= p_data
  order by s.data desc
  limit 1;
$$;

revoke execute on function public.saldo_divida_na_data(uuid, date) from public, anon;
grant execute on function public.saldo_divida_na_data(uuid, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Saldo de hoje de todas as dívidas do usuário (lista e detalhe da tela).
-- data = data do último saldo registrado (a base do cálculo).
-- ---------------------------------------------------------------------------
create function public.saldos_das_dividas(p_hoje date)
returns table (divida_id uuid, data date, saldo numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.id, ult.data, public.saldo_divida_na_data(d.id, p_hoje)
  from public.dividas d
  join lateral (
    select s.data from public.saldos_dividas s
    where s.divida_id = d.id and s.data <= p_hoje
    order by s.data desc limit 1
  ) ult on true;
$$;

revoke execute on function public.saldos_das_dividas(date) from public, anon;
grant execute on function public.saldos_das_dividas(date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Cria as prestações que ainda não existem (da prestacao_inicial ao total).
-- Vencimento: mês a mês a partir do primeiro, no mesmo dia (ou o último dia do
-- mês, em meses mais curtos). security invoker: só enxerga as dívidas do dono.
-- Devolve quantas criou.
-- ---------------------------------------------------------------------------
create function public.gerar_prestacoes_divida(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_d       public.dividas;
  v_dia     smallint;
  v_mes     date;
  v_n       integer;
  v_criados integer;
begin
  select * into v_d from public.dividas where id = p_id for update;
  if not found or v_d.prestacoes_total is null then
    return 0;
  end if;
  if exists (select 1 from public.lancamentos where divida_id = p_id) then
    return 0;
  end if;

  v_dia := extract(day from v_d.primeiro_vencimento)::smallint;
  v_mes := date_trunc('month', v_d.primeiro_vencimento)::date;

  insert into public.lancamentos
    (usuario_id, tipo, data_vencimento, valor, categoria_id, conta_id, observacao,
     divida_id, grupo_parcelas_id, parcela_num, parcela_total)
  select v_d.usuario_id, 'despesa',
         public.vencimento_conta_fixa((v_mes + make_interval(months => n - v_d.prestacao_inicial))::date, v_dia),
         v_d.valor_prestacao, v_d.categoria_id, v_d.conta_id, left('Prestação: ' || v_d.nome, 500),
         v_d.id, v_d.id, n, v_d.prestacoes_total
  from generate_series(v_d.prestacao_inicial::int, v_d.prestacoes_total::int) as n;
  get diagnostics v_criados = row_count;

  -- Saldo inicial = prestações × valor, na véspera da primeira (ou hoje, se ela
  -- ainda vai vencer), para que cada pagamento desconte dele.
  v_n := v_d.prestacoes_total - v_d.prestacao_inicial + 1;
  insert into public.saldos_dividas (usuario_id, divida_id, data, saldo)
  values (v_d.usuario_id, v_d.id,
          least((now() at time zone 'America/Sao_Paulo')::date, v_d.primeiro_vencimento - 1),
          v_n * v_d.valor_prestacao)
  on conflict (divida_id, data) do update set saldo = excluded.saldo;

  return v_criados;
end;
$$;

-- ---------------------------------------------------------------------------
-- Depois de mudar valor, conta ou categoria: ajusta as prestações em aberto do
-- mês atual em diante e registra hoje o novo saldo (soma das em aberto).
-- Devolve quantas prestações mudaram.
-- ---------------------------------------------------------------------------
create function public.aplicar_prestacoes_divida(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_d      public.dividas;
  v_atual  date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
  v_hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  v_mudou  integer;
  v_valor_mudou boolean;
begin
  select * into v_d from public.dividas where id = p_id;
  if not found or v_d.prestacoes_total is null then
    return 0;
  end if;

  select exists (
    select 1 from public.lancamentos
    where divida_id = p_id and data_pagamento is null and data_vencimento >= v_atual
      and valor is distinct from v_d.valor_prestacao
  ) into v_valor_mudou;

  update public.lancamentos l
     set valor = v_d.valor_prestacao,
         conta_id = v_d.conta_id,
         categoria_id = v_d.categoria_id,
         atualizado_em = now()
   where l.divida_id = p_id
     and l.data_pagamento is null
     and l.data_vencimento >= v_atual
     and (l.valor, l.conta_id, l.categoria_id) is distinct from
         (v_d.valor_prestacao, v_d.conta_id, v_d.categoria_id);
  get diagnostics v_mudou = row_count;

  -- O saldo passa a ser o que falta pagar com o valor novo.
  if v_valor_mudou then
    insert into public.saldos_dividas (usuario_id, divida_id, data, saldo)
    select v_d.usuario_id, p_id, v_hoje, coalesce(sum(l.valor), 0)
    from public.lancamentos l
    where l.divida_id = p_id and (l.data_pagamento is null or l.data_pagamento > v_hoje)
    on conflict (divida_id, data) do update set saldo = excluded.saldo;
  end if;
  return v_mudou;
end;
$$;

-- ---------------------------------------------------------------------------
-- Quitada antes do fim: saem as prestações em aberto com vencimento a partir da
-- data da quitação. Devolve quantas apagou.
-- ---------------------------------------------------------------------------
create function public.quitar_prestacoes_divida(p_id uuid, p_data date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_apagados integer;
begin
  delete from public.lancamentos
   where divida_id = p_id and data_pagamento is null and data_vencimento >= p_data;
  get diagnostics v_apagados = row_count;
  return v_apagados;
end;
$$;

revoke execute on function public.gerar_prestacoes_divida(uuid)         from public, anon;
revoke execute on function public.aplicar_prestacoes_divida(uuid)       from public, anon;
revoke execute on function public.quitar_prestacoes_divida(uuid, date)  from public, anon;
grant execute on function public.gerar_prestacoes_divida(uuid)         to authenticated;
grant execute on function public.aplicar_prestacoes_divida(uuid)       to authenticated;
grant execute on function public.quitar_prestacoes_divida(uuid, date)  to authenticated;

-- ---------------------------------------------------------------------------
-- Patrimônio mês a mês: dívidas pelo saldo calculado (desconta prestações pagas).
-- ---------------------------------------------------------------------------
create or replace function public.patrimonio_mensal(p_meses integer, p_hoje date)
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
    select mm.mes, coalesce(sum(public.saldo_divida_na_data(d.id, mm.data)), 0) as total
    from meses mm
    left join public.dividas d
      on d.data_quitacao is null or d.data_quitacao > mm.data
    group by mm.mes
  )
  select mm.mes, mm.data, b.total, c.total, d.total, b.total + c.total - d.total
  from meses mm
  join v_bens b on b.mes = mm.mes
  join v_contas c on c.mes = mm.mes
  join v_dividas d on d.mes = mm.mes
  order by mm.mes;
$$;
