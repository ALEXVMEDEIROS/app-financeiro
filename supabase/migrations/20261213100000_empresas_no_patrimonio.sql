-- Empresas no patrimônio (pedido do dono em 11/12/2026).
--
-- empresas.capital_social: capital social da empresa (o total, de todos os sócios).
-- A parte da pessoa = capital social × participação (%). Entra numa linha própria,
-- "empresas", em patrimonio_mensal.
--
-- Regras da linha "empresas":
--   * empresa com capital social informado: capital × participação, do dia do cadastro até a
--     data de saída;
--   * bens do tipo "participacao" (cotas e ações fora da corretora, ou o "valor da sua parte"
--     do cadastro antigo da empresa) saem da linha "bens" e entram em "empresas"; se a empresa
--     ligada ao bem tiver capital social, o bem não conta (o capital vale no lugar), para não
--     contar duas vezes.
-- A linha "bens" (na tela, "Bens materiais") fica com imóveis, veículos e outros bens.

alter table public.empresas
  add column capital_social numeric(15, 2)
  check (capital_social is null or (capital_social >= 0 and capital_social <= 999999999999.99));

comment on column public.empresas.capital_social is
  'Capital social da empresa (total). A parte da pessoa no patrimônio = capital_social × participacao / 100.';

drop function public.patrimonio_mensal(integer, date);

create function public.patrimonio_mensal(p_meses integer, p_hoje date)
returns table (
  mes            date,
  data           date,
  bens           numeric,
  contas         numeric,
  investimentos  numeric,
  empresas       numeric,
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
            and not c2.exclusiva_investimento
            and c2.empresa_id is null
            and mv.data_pagamento >= c2.data_saldo_inicial
            and mv.data_pagamento <= mm.data
        ), 0) as total
    from meses mm
    left join public.contas_financeiras c on c.data_saldo_inicial <= mm.data and not c.exclusiva_investimento and c.empresa_id is null
    group by mm.mes, mm.data
  ),
  v_bens as (
    select mm.mes, coalesce(sum(ult.valor), 0) as total
    from meses mm
    left join public.bens b
      on (b.data_saida is null or b.data_saida > mm.data) and b.tipo <> 'participacao'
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
  v_empresas as (
    select mm.mes,
      coalesce((
        select sum(round(e.capital_social * e.participacao / 100, 2))
        from public.empresas e
        where e.capital_social is not null
          -- conta a partir do dia em que a empresa foi cadastrada (como um bem, que conta da 1ª avaliação)
          and (e.criado_em at time zone 'America/Sao_Paulo')::date <= mm.data
          and (e.data_saida is null or e.data_saida > mm.data)
      ), 0)
      + coalesce((
        select sum(ult.valor)
        from public.bens b
        left join public.empresas e on e.id = b.empresa_id
        cross join lateral (
          select a.valor from public.avaliacoes_bens a
          where a.bem_id = b.id and a.data <= mm.data
          order by a.data desc limit 1
        ) ult
        where b.tipo = 'participacao'
          and (b.data_saida is null or b.data_saida > mm.data)
          and (e.id is null or e.capital_social is null)
      ), 0) as total
    from meses mm
  ),
  v_investimentos as (
    select mm.mes, public.valor_investimentos_na_data(mm.data) as total
    from meses mm
  )
  select mm.mes, mm.data, b.total, c.total, i.total, e.total, d.total, b.total + c.total + i.total + e.total - d.total
  from meses mm
  join v_bens b on b.mes = mm.mes
  join v_contas c on c.mes = mm.mes
  join v_investimentos i on i.mes = mm.mes
  join v_empresas e on e.mes = mm.mes
  join v_dividas d on d.mes = mm.mes
  order by mm.mes;
$$;

comment on function public.patrimonio_mensal(integer, date) is
  'Patrimônio de cada mês: bens materiais + contas pessoais + investimentos + empresas (capital social × participação, ou o valor da participação) − dívidas.';

revoke execute on function public.patrimonio_mensal(integer, date) from public, anon;
grant execute on function public.patrimonio_mensal(integer, date) to authenticated, service_role;
