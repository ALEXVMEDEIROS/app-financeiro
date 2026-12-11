-- Sobra Vida · Minhas empresas (R24), etapa 3 — mistura — 12/12/2026
--
-- Cada lançamento é de quem é a conta. Se a pessoa disser que uma despesa paga pela conta da
-- empresa é dela (ou o contrário, ou entre empresas), é mistura: lancamentos.misturado com o
-- dono certo em dono_empresa_id (nulo = a pessoa). O resultado mostra o lançamento na visão do
-- dono e, entre os dois, uma transferência com o acerto escolhido (tipo_retirada): pró-labore,
-- lucros ou empréstimo (empresa → pessoa); aporte ou empréstimo (pessoa → empresa). Sem acerto,
-- aparece como "Mistura a acertar". Saldos e fluxo de caixa não mudam (o dinheiro saiu de onde saiu).

alter table public.lancamentos
  drop constraint lancamentos_retirada_so_transferencia,
  drop constraint lancamentos_tipo_retirada_check,
  add column misturado boolean not null default false,
  add column dono_empresa_id uuid,
  add constraint lancamentos_usuario_id_dono_empresa_id_fkey
    foreign key (usuario_id, dono_empresa_id) references public.empresas (usuario_id, id) on delete set null (dono_empresa_id),
  add constraint lancamentos_tipo_retirada_check
    check (tipo_retirada in ('pro_labore', 'lucros', 'emprestimo', 'aporte')),
  add constraint lancamentos_mistura_so_receita_despesa check (not misturado or tipo in ('receita', 'despesa')),
  add constraint lancamentos_dono_so_na_mistura check (misturado or dono_empresa_id is null),
  add constraint lancamentos_acerto_so_transferencia_ou_mistura check (tipo_retirada is null or tipo = 'transferencia' or misturado);
create index lancamentos_misturado on public.lancamentos (usuario_id) where misturado;
comment on column public.lancamentos.misturado is 'Mistura (R24): o lançamento é de outro dono que não o da conta (dono em dono_empresa_id; nulo = a pessoa).';
comment on column public.lancamentos.dono_empresa_id is 'Na mistura (R24): a empresa dona do lançamento; nulo = a pessoa.';
comment on column public.lancamentos.tipo_retirada is 'Entre a pessoa e uma empresa (R24): pró-labore, lucros, empréstimo ou aporte. Na transferência ou no acerto da mistura.';

create or replace function public.resultado_mensal(p_ano integer, p_visao text default 'caixa', p_empresa uuid default null)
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
      -- Visão (R24): de quem é o lançamento. Por padrão, o dono da conta; na mistura (etapa 3),
      -- o dono informado. Sem empresa = pessoal.
      and (case when l.misturado then l.dono_empresa_id else c.empresa_id end) is not distinct from p_empresa
  ),
  -- Transferências e mistura (R24). Na mistura, o que a conta de um pagou ou recebeu pelo outro
  -- vira uma transferência entre os dois: despesa, de quem pagou para o dono; receita, do dono
  -- para quem recebeu. Assim o saldo de cada um continua batendo com o resultado.
  movimentos as (
    select co.empresa_id as de_empresa, cd.empresa_id as para_empresa, l.tipo_retirada,
           false as mistura, l.valor, l.data_pagamento, l.data_vencimento
    from public.lancamentos l
    join public.contas_financeiras co on co.id = l.conta_id
    join public.contas_financeiras cd on cd.id = l.conta_destino_id
    where l.tipo = 'transferencia'
    union all
    select
      case when l.tipo = 'despesa' then c.empresa_id else l.dono_empresa_id end,
      case when l.tipo = 'despesa' then l.dono_empresa_id else c.empresa_id end,
      l.tipo_retirada, true,
      case when l.data_pagamento is not null then l.valor - l.desconto + l.juros + l.multa else l.valor end,
      l.data_pagamento, l.data_vencimento
    from public.lancamentos l
    join public.contas_financeiras c on c.id = l.conta_id
    where l.tipo in ('receita', 'despesa') and l.misturado
  ),
  -- Transferências entre a pessoa e as empresas (R24): pró-labore, lucros e aportes.
  -- Entre contas do mesmo dono não entram (o dinheiro só mudou de lugar).
  retiradas as (
    select
      case when m.de_empresa is not distinct from p_empresa then 'despesa' else 'receita' end as natureza,
      m.de_empresa, m.para_empresa, m.tipo_retirada, m.mistura, m.valor,
      case when p_visao = 'previsto' then m.data_vencimento else m.data_pagamento end as data_ref
    from movimentos m
    where (p_visao = 'previsto' or m.data_pagamento is not null)
      and m.de_empresa is distinct from m.para_empresa
      and (m.de_empresa is not distinct from p_empresa or m.para_empresa is not distinct from p_empresa)
  ),
  retiradas_ano as (
    select r.*,
      -- a outra ponta: o nome da empresa (na visão pessoal) ou "sócio"
      (select e.nome from public.empresas e
        where e.id = case when r.natureza = 'despesa' then r.para_empresa else r.de_empresa end) as outra_empresa,
      case r.tipo_retirada
        when 'pro_labore' then 'Pró-labore'
        when 'lucros' then 'Distribuição de lucros'
        when 'emprestimo' then 'Empréstimo'
        when 'aporte' then 'Aporte'
        else case when r.mistura then 'Mistura a acertar' else 'Outras retiradas' end
      end as tipo_rotulo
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
        when p_empresa is null and (r.mistura or r.tipo_retirada is not null) then r.tipo_rotulo || ' · ' || coalesce(r.outra_empresa, 'empresa')
        when p_empresa is null then 'Dinheiro posto em ' || coalesce(r.outra_empresa, 'empresa')
        when r.natureza = 'despesa' and r.para_empresa is null then r.tipo_rotulo
        when r.natureza = 'receita' and r.de_empresa is null and (r.mistura or r.tipo_retirada is not null) then r.tipo_rotulo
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
  'Resultado do ano por grupo, categoria e mês (R7), da pessoa (p_empresa nulo) ou de uma empresa (R24). Visão caixa ou previsto (R3); juros e multas por atraso (R12), juros das prestações (R22), transferências entre a pessoa e as empresas e a mistura entre elas (R24) em linhas próprias.';
revoke execute on function public.resultado_mensal(integer, text, uuid) from public, anon;
grant execute on function public.resultado_mensal(integer, text, uuid) to authenticated, service_role;
