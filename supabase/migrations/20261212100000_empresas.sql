-- Sobra Vida · Minhas empresas (R24), etapa 1 — 11/12/2026
--
-- empresas: as empresas de que a pessoa é dona (nome, razão social, CNPJ, regime,
-- % de participação, atividade). Visão gerencial: o app não faz a contabilidade da empresa.
-- contas_financeiras.empresa_id: a conta é da empresa. O dinheiro dela é da empresa e fica
-- FORA do saldo e do patrimônio pessoais (sem contar duas vezes): o que entra no patrimônio
-- pessoal é a participação, um bem do tipo "participacao" ligado à empresa (bens.empresa_id),
-- com o valor informado pela pessoa (decisão do dono, 11/12/2026).

create table public.empresas (
  id           uuid primary key default gen_random_uuid(),
  usuario_id   uuid not null default auth.uid()
               references auth.users (id) on delete cascade,
  nome         text not null check (char_length(btrim(nome)) between 1 and 120),
  razao_social text check (razao_social is null or char_length(btrim(razao_social)) between 1 and 160),
  cnpj         text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  regime       text not null check (regime in ('mei', 'simples', 'presumido', 'real', 'outro')),
  participacao numeric(5, 2) not null check (participacao > 0 and participacao <= 100),
  atividade    text check (atividade is null or char_length(atividade) <= 120),
  observacao   text check (observacao is null or char_length(observacao) <= 500),
  data_saida   date check (data_saida is null or data_saida >= date '1990-01-01'),
  criado_em    timestamptz not null default now(),
  unique (usuario_id, id)
);

comment on table public.empresas is 'Minhas empresas (R24): empresas de que a pessoa é dona. Visão gerencial.';
comment on column public.empresas.data_saida is 'Quando a pessoa saiu da sociedade ou a empresa foi encerrada.';

create unique index empresas_um_cnpj on public.empresas (usuario_id, cnpj) where cnpj is not null;

alter table public.empresas enable row level security;
create policy "empresas: dono le" on public.empresas for select to authenticated using (usuario_id = (select auth.uid()));
create policy "empresas: dono cria" on public.empresas for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "empresas: dono altera" on public.empresas for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "empresas: dono apaga" on public.empresas for delete to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.empresas from anon, authenticated;
grant select, insert, update, delete on public.empresas to authenticated;
grant select, insert, update, delete on public.empresas to service_role;

-- Apagar a empresa só desfaz as ligações: as contas e o bem continuam.
alter table public.contas_financeiras
  add column empresa_id uuid,
  add constraint contas_financeiras_usuario_id_empresa_id_fkey
    foreign key (usuario_id, empresa_id) references public.empresas (usuario_id, id) on delete set null (empresa_id);
create index contas_financeiras_empresa on public.contas_financeiras (empresa_id) where empresa_id is not null;

alter table public.bens
  add column empresa_id uuid,
  add constraint bens_usuario_id_empresa_id_fkey
    foreign key (usuario_id, empresa_id) references public.empresas (usuario_id, id) on delete set null (empresa_id),
  add constraint bens_empresa_so_participacao check (empresa_id is null or tipo = 'participacao');
create unique index bens_uma_participacao_por_empresa on public.bens (empresa_id) where empresa_id is not null;

-- Patrimônio: as contas da empresa saem da soma das contas (o valor dela entra pela participação).
create or replace function public.patrimonio_mensal(p_meses integer, p_hoje date)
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
