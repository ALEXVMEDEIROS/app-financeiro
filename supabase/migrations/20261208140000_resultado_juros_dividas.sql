-- Sobra Vida · juros das prestações em linha própria no resultado (pedido do dono, 08/12/2026; R22)
-- A parte de juros contida em cada prestação de dívida (lancamentos.juros_embutidos)
-- sai da categoria da prestação e vai para "Juros de financiamentos e empréstimos",
-- no grupo Despesas financeiras. Se o usuário tiver uma categoria de despesa com esse
-- nome, os valores entram nela; senão, numa linha sem categoria com esse rótulo
-- (mesma regra dos juros e multas por atraso). O total do mês não muda.
-- Vale nas duas visões: caixa (só as pagas, pela data do pagamento) e previsto
-- (todas, pelo vencimento).

create or replace function public.resultado_mensal(p_ano integer, p_visao text default 'caixa')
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
    where l.tipo in ('receita', 'despesa')
      and (p_visao = 'previsto' or l.data_pagamento is not null)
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
    select b.natureza, b.categoria_id, null::text as rotulo,
           extract(month from b.data_ref)::integer as mes,
           case when b.pago then b.valor - b.desconto else b.valor end - b.juros_embutidos as valor
    from no_ano b
    union all
    -- juros + multa por atraso na linha própria
    select b.natureza, a.categoria_id, a.rotulo,
           extract(month from b.data_ref)::integer,
           b.juros + b.multa
    from no_ano b
    join alvo a on a.natureza = b.natureza and a.tipo_alvo = 'atraso'
    where b.pago and b.juros + b.multa > 0
    union all
    -- juros contidos nas prestações de dívidas (R22)
    select b.natureza, a.categoria_id, a.rotulo,
           extract(month from b.data_ref)::integer,
           b.juros_embutidos
    from no_ano b
    join alvo a on a.natureza = b.natureza and a.tipo_alvo = 'divida'
    where b.juros_embutidos > 0
  )
  select
    l.natureza,
    g.id,
    coalesce(g.nome, case when l.natureza = 'despesa' then 'Despesas financeiras' else 'Outras receitas' end),
    coalesce(g.ordem, 999),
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

comment on function public.resultado_mensal(integer, text) is
  'Resultado do ano do usuário logado por grupo, categoria e mês (R7). Visão caixa (data de pagamento) ou previsto (vencimento) (R3); juros e multas por atraso (R12) e juros das prestações de dívidas (R22) em linhas próprias.';
