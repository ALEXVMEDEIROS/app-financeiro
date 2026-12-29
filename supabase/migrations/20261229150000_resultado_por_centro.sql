-- Relatório por centro de custo (pedido do dono em 29/12/2026): quanto entrou, saiu e sobrou
-- em cada centro (Pessoal, Profissional...) e no que ficou sem centro.
--
-- Mesmas regras de data, valor e dono da função resultado_mensal: caixa pela data do pagamento,
-- previsto pelo vencimento; o que foi pago entra com juros, multa e desconto; na mistura (R24),
-- vale o dono informado. Transferências não têm centro de custo e não entram aqui.
create function public.resultado_por_centro(p_ano integer, p_visao text default 'caixa', p_empresa uuid default null)
returns table (
  centro_id  uuid,
  natureza   text,
  mes        integer,
  valor      numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select
      l.centro_custo_id, l.tipo,
      case when l.data_pagamento is not null then l.valor - l.desconto + l.juros + l.multa else l.valor end as total,
      case when p_visao = 'previsto' then l.data_vencimento else l.data_pagamento end as data_ref
    from public.lancamentos l
    join public.contas_financeiras c on c.id = l.conta_id
    where l.tipo in ('receita', 'despesa')
      and (p_visao = 'previsto' or l.data_pagamento is not null)
      and (case when l.misturado then l.dono_empresa_id else c.empresa_id end) is not distinct from p_empresa
  )
  select b.centro_custo_id, b.tipo, extract(month from b.data_ref)::integer, sum(b.total)
  from base b
  where b.data_ref >= make_date(p_ano, 1, 1) and b.data_ref < make_date(p_ano + 1, 1, 1)
  group by 1, 2, 3
  having sum(b.total) <> 0
  order by 3, 2 desc, 1;
$$;

revoke execute on function public.resultado_por_centro(integer, text, uuid) from public, anon;
grant execute on function public.resultado_por_centro(integer, text, uuid) to authenticated, service_role;
