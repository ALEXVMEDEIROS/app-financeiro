-- Sobra Vida · Minhas empresas (R24), etapa 2 — separar os números — 12/12/2026
--
-- Cada lançamento é de quem é a conta: da pessoa (conta sem empresa) ou de uma empresa.
-- p_empresa nulo = visão "Pessoal" (o padrão: quem chama sem o parâmetro vê só o pessoal);
-- com uma empresa = só as contas dela. Quem não tem empresa não vê diferença nenhuma.
-- Transferências entre a pessoa e uma empresa entram no resultado em grupos próprios
-- (pró-labore, lucros, aportes), marcadas em lancamentos.tipo_retirada.

alter table public.lancamentos
  add column tipo_retirada text check (tipo_retirada in ('pro_labore', 'lucros')),
  add constraint lancamentos_retirada_so_transferencia check (tipo_retirada is null or tipo = 'transferencia');
comment on column public.lancamentos.tipo_retirada is 'Transferência da empresa para a pessoa (R24): pró-labore ou distribuição de lucros.';

drop function public.resultado_mensal(integer, text);
create function public.resultado_mensal(p_ano integer, p_visao text default 'caixa', p_empresa uuid default null)
returns table (
  natureza         text,
  grupo_id         uuid,
  grupo            text,
  grupo_ordem      integer,
  grupo_ativo      boolean,
  categoria_id     uuid,
  categoria        text,
  categoria_ativa  boolean,
  mes              integer,
  valor            numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select
      l.tipo as natureza,
      l.categoria_id,
      l.valor, l.juros, l.multa, l.desconto, l.juros_embutidos,
      l.data_pagamento is not null as pago,
      case when p_visao = 'previsto' then l.data_vencimento else l.data_pagamento end as data_ref
    from public.lancamentos l
    join public.contas_financeiras c on c.id = l.conta_id
    where l.tipo in ('receita', 'despesa')
      and (p_visao = 'previsto' or l.data_pagamento is not null)
      -- Visão (R24): sem empresa, só as contas pessoais; com empresa, só as contas dela.
      and c.empresa_id is not distinct from p_empresa
  ),
  -- Transferências entre a pessoa e as empresas (R24): pró-labore, lucros e aportes.
  -- Entre contas do mesmo dono não entram (o dinheiro só mudou de lugar).
  retiradas as (
    select
      case when co.empresa_id is not distinct from p_empresa then 'despesa' else 'receita' end as natureza,
      co.empresa_id as de_empresa, cd.empresa_id as para_empresa,
      l.tipo_retirada, l.valor,
      case when p_visao = 'previsto' then l.data_vencimento else l.data_pagamento end as data_ref
    from public.lancamentos l
    join public.contas_financeiras co on co.id = l.conta_id
    join public.contas_financeiras cd on cd.id = l.conta_destino_id
    where l.tipo = 'transferencia'
      and (p_visao = 'previsto' or l.data_pagamento is not null)
      and co.empresa_id is distinct from cd.empresa_id
      and (co.empresa_id is not distinct from p_empresa or cd.empresa_id is not distinct from p_empresa)
  ),
  retiradas_ano as (
    select r.*,
      -- a outra ponta: o nome da empresa (na visão pessoal) ou "sócio"
      (select e.nome from public.empresas e
        where e.id = case when r.natureza = 'despesa' then r.para_empresa else r.de_empresa end) as outra_empresa,
      case r.tipo_retirada when 'pro_labore' then 'Pró-labore' when 'lucros' then 'Distribuição de lucros' else 'Outras retiradas' end as tipo_rotulo
    from retiradas r
    where r.data_ref >= make_date(p_ano, 1, 1) and r.data_ref < make_date(p_ano + 1, 1, 1)
  ),
  no_ano as (
    select * from base
    where data_ref >= make_date(p_ano, 1, 1) and data_ref < make_date(p_ano + 1, 1, 1)
  ),
  -- Onde ficam os encargos: a categoria do usuário com o nome combinado, se existir.
  alvo as (
    select n.tipo_alvo, n.natureza, n.rotulo, c.id as categoria_id
    from (values
      ('atraso',  'despesa', 'Juros e multas por atraso'),
      ('atraso',  'receita', 'Juros e multas recebidos'),
      ('divida',  'despesa', 'Juros de financiamentos e empréstimos')
    ) as n (tipo_alvo, natureza, rotulo)
    left join lateral (
      select c.id
      from public.categorias c
      join public.grupos g on g.id = c.grupo_id
      where g.natureza = n.natureza and lower(btrim(c.nome)) = lower(n.rotulo)
      order by c.ativa desc, g.ativo desc, c.criado_em
      limit 1
    ) c on true
  ),
  linhas as (
    -- valor principal na categoria de origem (com o desconto, se pago; sem os juros da dívida)
    select b.natureza, b.categoria_id, null::text as rotulo, null::text as grupo_rotulo,
           extract(month from b.data_ref)::integer as mes,
           case when b.pago then b.valor - b.desconto else b.valor end - b.juros_embutidos as valor
    from no_ano b
    union all
    -- juros + multa por atraso na linha própria
    select b.natureza, a.categoria_id, a.rotulo, null,
           extract(month from b.data_ref)::integer,
           b.juros + b.multa
    from no_ano b
    join alvo a on a.natureza = b.natureza and a.tipo_alvo = 'atraso'
    where b.pago and b.juros + b.multa > 0
    union all
    -- juros contidos nas prestações de dívidas (R22)
    select b.natureza, a.categoria_id, a.rotulo, null,
           extract(month from b.data_ref)::integer,
           b.juros_embutidos
    from no_ano b
    join alvo a on a.natureza = b.natureza and a.tipo_alvo = 'divida'
    where b.juros_embutidos > 0
    union all
    -- pessoa e empresas (R24), em grupos próprios
    select r.natureza, null,
      case
        when p_empresa is null and r.natureza = 'receita' then r.tipo_rotulo || ' · ' || coalesce(r.outra_empresa, 'empresa')
        when p_empresa is null then 'Dinheiro posto em ' || coalesce(r.outra_empresa, 'empresa')
        when r.natureza = 'despesa' and r.para_empresa is null then r.tipo_rotulo
        when r.natureza = 'receita' and r.de_empresa is null then 'Aportes e empréstimos do sócio'
        when r.natureza = 'despesa' then 'Para ' || coalesce(r.outra_empresa, 'outra empresa')
        else 'De ' || coalesce(r.outra_empresa, 'outra empresa')
      end,
      case
        when p_empresa is null and r.natureza = 'receita' then 'Recebido das empresas'
        when p_empresa is null then 'Enviado às empresas'
        when r.natureza = 'despesa' and r.para_empresa is null then 'Retiradas do sócio'
        when r.natureza = 'receita' and r.de_empresa is null then 'Dinheiro posto pelo sócio'
        when r.natureza = 'despesa' then 'Enviado a outras empresas'
        else 'Recebido de outras empresas'
      end,
      extract(month from r.data_ref)::integer,
      r.valor
    from retiradas_ano r
  )
  select
    l.natureza,
    g.id,
    coalesce(g.nome, l.grupo_rotulo, case when l.natureza = 'despesa' then 'Despesas financeiras' else 'Outras receitas' end),
    coalesce(g.ordem, case when l.grupo_rotulo is not null then 900 else 999 end),
    coalesce(g.ativo, true),
    c.id,
    coalesce(c.nome, l.rotulo, 'Sem categoria'),
    coalesce(c.ativa, true),
    l.mes,
    sum(l.valor)
  from linhas l
  left join public.categorias c on c.id = l.categoria_id
  left join public.grupos g on g.id = c.grupo_id
  group by 1, 2, 3, 4, 5, 6, 7, 8, 9
  having sum(l.valor) <> 0
  order by l.natureza desc, 4, 3, 7, 9;
$$;
comment on function public.resultado_mensal(integer, text, uuid) is
  'Resultado do ano por grupo, categoria e mês (R7), da pessoa (p_empresa nulo) ou de uma empresa (R24). Visão caixa ou previsto (R3); juros e multas por atraso (R12), juros das prestações (R22) e transferências entre a pessoa e as empresas (R24) em linhas próprias.';
revoke execute on function public.resultado_mensal(integer, text, uuid) from public, anon;
grant execute on function public.resultado_mensal(integer, text, uuid) to authenticated, service_role;

drop function public.fluxo_diario(date, date, date, uuid);
create function public.fluxo_diario(p_inicio date, p_fim date, p_hoje date, p_conta uuid default null, p_empresa uuid default null)
returns table (
  dia                 date,
  entradas            numeric,
  saidas              numeric,
  saldo               numeric,
  previsto            boolean,
  entradas_previstas  numeric,
  saidas_previstas    numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with contas as (
    select c.id, c.saldo_inicial, c.data_saldo_inicial
    from public.contas_financeiras c
    where (p_conta is null and c.ativa and not c.exclusiva_investimento and not c.fora_do_saldo
           and c.empresa_id is not distinct from p_empresa)
       or c.id = p_conta
  ),
  movs as (
    select
      case when m.data_pagamento is not null then m.data_pagamento
           else greatest(m.data_vencimento, p_hoje) end as data_ef,
      m.data_pagamento is null as aberto,
      m.delta
    from public.movimentos_contas() m
    join contas c on c.id = m.conta_id
    -- Na visão de todas as contas, transferência entre duas delas se anula; para uma conta de
    -- fora (reserva, investimento, desativada) é saída ou entrada de verdade.
    where (p_conta is not null or m.tipo <> 'transferencia'
           or not exists (select 1 from contas c2 where c2.id = m.outra_conta_id))
      and coalesce(m.data_pagamento, m.data_vencimento) >= c.data_saldo_inicial
  ),
  inicial as (
    select (select coalesce(sum(saldo_inicial), 0) from contas)
         + coalesce((select sum(delta) from movs where data_ef < p_inicio), 0) as saldo
  ),
  dias as (
    select d::date as dia from generate_series(p_inicio, p_fim, interval '1 day') as d
  ),
  por_dia as (
    select d.dia,
           coalesce(sum(m.delta) filter (where m.delta > 0), 0) as entradas,
           coalesce(-sum(m.delta) filter (where m.delta < 0), 0) as saidas,
           coalesce(sum(m.delta) filter (where m.delta > 0 and m.aberto), 0) as entradas_previstas,
           coalesce(-sum(m.delta) filter (where m.delta < 0 and m.aberto), 0) as saidas_previstas
    from dias d
    left join movs m on m.data_ef = d.dia
    group by d.dia
  )
  select p.dia, p.entradas, p.saidas,
         i.saldo + sum(p.entradas - p.saidas) over (order by p.dia),
         p.dia > p_hoje,
         p.entradas_previstas, p.saidas_previstas
  from por_dia p
  cross join inicial i
  order by p.dia;
$$;
revoke execute on function public.fluxo_diario(date, date, date, uuid, uuid) from public, anon;
grant execute on function public.fluxo_diario(date, date, date, uuid, uuid) to authenticated, service_role;

drop function public.encargos_por_mes(integer);
create function public.encargos_por_mes(p_ano integer, p_empresa uuid default null)
returns table (
  mes                   integer,
  juros_pagos           numeric,
  multas_pagas          numeric,
  descontos_obtidos     numeric,
  juros_recebidos       numeric,
  multas_recebidas      numeric,
  descontos_concedidos  numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select extract(month from l.data_pagamento)::integer,
         coalesce(sum(l.juros)    filter (where l.tipo = 'despesa'), 0),
         coalesce(sum(l.multa)    filter (where l.tipo = 'despesa'), 0),
         coalesce(sum(l.desconto) filter (where l.tipo = 'despesa'), 0),
         coalesce(sum(l.juros)    filter (where l.tipo = 'receita'), 0),
         coalesce(sum(l.multa)    filter (where l.tipo = 'receita'), 0),
         coalesce(sum(l.desconto) filter (where l.tipo = 'receita'), 0)
  from public.lancamentos l
  join public.contas_financeiras c on c.id = l.conta_id
  where l.data_pagamento >= make_date(p_ano, 1, 1)
    and l.data_pagamento <  make_date(p_ano + 1, 1, 1)
    and l.juros + l.multa + l.desconto > 0
    and c.empresa_id is not distinct from p_empresa
  group by 1
  order by 1;
$$;
comment on function public.encargos_por_mes(integer, uuid) is
  'Juros, multas e descontos pagos e recebidos por mês do pagamento (R12), da pessoa (p_empresa nulo) ou de uma empresa (R24).';
revoke execute on function public.encargos_por_mes(integer, uuid) from public, anon;
grant execute on function public.encargos_por_mes(integer, uuid) to authenticated, service_role;
