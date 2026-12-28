-- Investimento em imóveis (pedido do dono em 28/12/2026): pagar o imóvel não é despesa.
--
-- 1) O pagamento é uma transferência da conta para o imóvel, e o que se recebe na venda, do imóvel
--    para a conta. Em lancamentos: investimento_imovel, com um dos lados (conta de saída ou de
--    destino) vazio e o imóvel em imovel_id. As funções de saldo já tratam cada lado sozinho.
--    Conta de um dono e imóvel de outro: transferência entre os dois (R24), com o acerto.
-- 2) O imóvel pode ser para vender, para ficar ou a decidir (plano), ter um total previsto (preço
--    do terreno parcelado, orçamento da obra) e passar para os bens materiais da pessoa (bem_id).

alter table public.imoveis_venda
  add column plano text not null default 'decidir' check (plano in ('vender', 'ficar', 'decidir')),
  add column total_previsto numeric(14, 2) check (total_previsto is null or total_previsto > 0),
  add column bem_id uuid,
  add column data_bem date,
  add constraint imoveis_venda_bem_fkey
    foreign key (usuario_id, bem_id) references public.bens (usuario_id, id) on delete set null (bem_id),
  add constraint imoveis_venda_bem_com_data check (bem_id is null or data_bem is not null),
  add constraint imoveis_venda_bem_so_da_pessoa check (bem_id is null or empresa_id is null);
create index imoveis_venda_bem on public.imoveis_venda (bem_id) where bem_id is not null;
comment on table public.imoveis_venda is 'Investimento em imóveis: junta o que foi posto em cada um e apura o resultado na venda. Visão gerencial.';
comment on column public.imoveis_venda.total_previsto is 'Quanto a pessoa pretende investir ao todo (preço parcelado ou orçamento da obra).';
comment on column public.imoveis_venda.bem_id is 'O imóvel ficou com a pessoa: conta em bens a partir de data_bem. Apagar o bem devolve aos investimentos.';

alter table public.lancamentos
  alter column conta_id drop not null,
  add column investimento_imovel boolean not null default false,
  add column imovel_id uuid,
  add constraint lancamentos_imovel_fkey
    foreign key (usuario_id, imovel_id) references public.imoveis_venda (usuario_id, id) on delete set null (imovel_id),
  add constraint lancamentos_imovel_so_no_investimento check (imovel_id is null or investimento_imovel),
  drop constraint lancamento_tipo_coerente,
  add constraint lancamento_tipo_coerente check (
    case
      when tipo = 'transferencia' and investimento_imovel then
        categoria_id is null and (conta_id is null) <> (conta_destino_id is null)
        and juros = 0 and multa = 0 and desconto = 0
      when tipo = 'transferencia' then
        categoria_id is null
        and conta_id is not null and conta_destino_id is not null
        and conta_destino_id <> conta_id
        and juros = 0 and multa = 0 and desconto = 0
      else
        categoria_id is not null and conta_id is not null
        and conta_destino_id is null and not investimento_imovel
    end
  );
create index lancamentos_imovel on public.lancamentos (imovel_id) where imovel_id is not null;
comment on column public.lancamentos.investimento_imovel is 'Transferência entre uma conta e um imóvel (um dos lados fica vazio). Imóvel excluído: imovel_id nulo.';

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
    where i.empresa_id is null and (i.bem_id is null or i.data_bem > p_data)
  ), 0);
$$;

create or replace function public.extrato_conta(p_conta uuid, p_inicio date, p_fim date)
returns table (
  ordem            integer,
  lancamento_id    uuid,
  data             date,
  tipo             text,
  categoria        text,
  pessoa           text,
  outra_conta      text,
  observacao       text,
  valor            numeric,
  saldo            numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with conta as (
    select c.id, c.saldo_inicial, c.data_saldo_inicial
    from public.contas_financeiras c
    where c.id = p_conta
  ),
  validos as (
    select m.*
    from public.movimentos_contas() m
    join conta c on c.id = m.conta_id
    where m.data_pagamento is not null and m.data_pagamento >= c.data_saldo_inicial
  ),
  anterior as (
    select c.saldo_inicial + coalesce((select sum(v.delta) from validos v where v.data_pagamento < p_inicio), 0) as saldo
    from conta c
  ),
  periodo as (
    select v.*, row_number() over (order by v.data_pagamento, v.lancamento_id) as n
    from validos v
    where v.data_pagamento between p_inicio and p_fim
  )
  select 0, null::uuid, p_inicio, 'saldo_anterior', null, null, null, null, 0::numeric, a.saldo
  from anterior a
  union all
  select p.n::integer, p.lancamento_id, p.data_pagamento, p.tipo,
         cat.nome, pes.nome,
         case when oc.id is not null then coalesce(oc.instituicao || ' · ', '') || oc.nome
              when l.investimento_imovel then coalesce(i.nome, 'imóvel excluído') end,
         p.observacao, p.delta,
         a.saldo + sum(p.delta) over (order by p.n)
  from periodo p
  cross join anterior a
  left join public.categorias cat on cat.id = p.categoria_id
  left join public.pessoas pes on pes.id = p.pessoa_id
  left join public.contas_financeiras oc on oc.id = p.outra_conta_id
  left join public.lancamentos l on l.id = p.lancamento_id
  left join public.imoveis_venda i on i.id = l.imovel_id
  order by 1;
$$;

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
    -- Investimento em imóvel: do outro lado está o imóvel, e o dono é o dele. Imóvel excluído:
    -- vale o dono da conta (nada entra no resultado).
    select
      case when l.conta_id is not null then co.empresa_id when i.id is not null then i.empresa_id else cd.empresa_id end as de_empresa,
      case when l.conta_destino_id is not null then cd.empresa_id when i.id is not null then i.empresa_id else co.empresa_id end as para_empresa,
      l.tipo_retirada, false as mistura, l.valor, l.data_pagamento, l.data_vencimento
    from public.lancamentos l
    left join public.contas_financeiras co on co.id = l.conta_id
    left join public.contas_financeiras cd on cd.id = l.conta_destino_id
    left join public.imoveis_venda i on i.id = l.imovel_id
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
