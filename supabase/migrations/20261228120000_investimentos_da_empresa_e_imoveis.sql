-- Investimentos da empresa e imóveis construídos para vender (pedidos do dono em 28/12/2026).
--
-- 1) ativos.empresa_id e titulos_renda_fixa.empresa_id: o investimento é da empresa. Como as contas
--    dela (R24), fica FORA dos investimentos e do patrimônio pessoais; no patrimônio entra só a parte
--    da pessoa na empresa (capital social × participação), sem contar duas vezes.
-- 2) imoveis_venda + gastos_imoveis: a pessoa (ou a empresa dela) compra o terreno, constrói,
--    regulariza e vende. Cada pagamento é um gasto; na venda, lucro = venda − gastos.
--    Imóvel pessoal ainda não vendido entra nos investimentos pelo total gasto (o custo).

alter table public.ativos
  add column empresa_id uuid,
  add constraint ativos_usuario_id_empresa_id_fkey
    foreign key (usuario_id, empresa_id) references public.empresas (usuario_id, id) on delete set null (empresa_id),
  -- O mesmo código pode existir na carteira da pessoa e na da empresa.
  drop constraint ativos_usuario_id_codigo_key,
  add constraint ativos_codigo_por_dono unique nulls not distinct (usuario_id, codigo, empresa_id);
create index ativos_empresa on public.ativos (empresa_id) where empresa_id is not null;
comment on column public.ativos.empresa_id is 'Investimento da empresa (R24): fora do patrimônio pessoal. Nulo = da pessoa.';

alter table public.titulos_renda_fixa
  add column empresa_id uuid,
  add constraint titulos_renda_fixa_usuario_id_empresa_id_fkey
    foreign key (usuario_id, empresa_id) references public.empresas (usuario_id, id) on delete set null (empresa_id),
  -- Previdência é sempre da pessoa.
  add constraint titulos_renda_fixa_previdencia_pessoal check (empresa_id is null or tipo <> 'previdencia');
create index titulos_renda_fixa_empresa on public.titulos_renda_fixa (empresa_id) where empresa_id is not null;
comment on column public.titulos_renda_fixa.empresa_id is 'Investimento da empresa (R24): fora do patrimônio pessoal. Nulo = da pessoa.';

create table public.imoveis_venda (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  empresa_id     uuid,
  nome           text not null check (char_length(btrim(nome)) between 1 and 120),
  valor_previsto numeric(14, 2) check (valor_previsto is null or valor_previsto > 0),
  observacao     text check (observacao is null or char_length(observacao) <= 500),
  data_venda     date check (data_venda is null or data_venda >= date '1990-01-01'),
  valor_venda    numeric(14, 2) check (valor_venda is null or valor_venda > 0),
  venda_lancamento_id uuid,
  criado_em      timestamptz not null default now(),
  unique (usuario_id, id),
  constraint imoveis_venda_empresa_fkey
    foreign key (usuario_id, empresa_id) references public.empresas (usuario_id, id) on delete set null (empresa_id),
  constraint imoveis_venda_lancamento_fkey
    foreign key (usuario_id, venda_lancamento_id) references public.lancamentos (usuario_id, id) on delete set null (venda_lancamento_id),
  constraint imoveis_venda_data_e_valor check ((data_venda is null) = (valor_venda is null)),
  constraint imoveis_venda_receita_so_com_venda check (venda_lancamento_id is null or data_venda is not null)
);
create index imoveis_venda_empresa on public.imoveis_venda (empresa_id) where empresa_id is not null;
create index imoveis_venda_lancamento on public.imoveis_venda (venda_lancamento_id) where venda_lancamento_id is not null;
comment on table public.imoveis_venda is 'Imóveis construídos ou reformados para vender: junta os gastos e apura o lucro na venda. Visão gerencial.';
comment on column public.imoveis_venda.valor_previsto is 'Por quanto a pessoa espera vender (opcional), para o lucro previsto.';

create table public.gastos_imoveis (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  imovel_id     uuid not null,
  etapa         text not null check (etapa in ('terreno', 'projeto', 'material', 'mao_de_obra', 'regularizacao', 'impostos', 'venda', 'outros')),
  data          date not null check (data >= date '1990-01-01'),
  valor         numeric(14, 2) not null check (valor > 0),
  descricao     text check (descricao is null or char_length(descricao) <= 200),
  lancamento_id uuid,
  criado_em     timestamptz not null default now(),
  constraint gastos_imoveis_imovel_fkey
    foreign key (usuario_id, imovel_id) references public.imoveis_venda (usuario_id, id) on delete cascade,
  constraint gastos_imoveis_lancamento_fkey
    foreign key (usuario_id, lancamento_id) references public.lancamentos (usuario_id, id) on delete set null (lancamento_id)
);
create index gastos_imoveis_imovel on public.gastos_imoveis (imovel_id, data);
create index gastos_imoveis_usuario on public.gastos_imoveis (usuario_id);
create index gastos_imoveis_lancamento on public.gastos_imoveis (lancamento_id) where lancamento_id is not null;
comment on table public.gastos_imoveis is 'Gastos de cada imóvel para venda. lancamento_id: a despesa paga criada junto em Lançamentos.';

alter table public.imoveis_venda enable row level security;
create policy "imoveis_venda: dono le" on public.imoveis_venda for select to authenticated using (usuario_id = (select auth.uid()));
create policy "imoveis_venda: dono cria" on public.imoveis_venda for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "imoveis_venda: dono altera" on public.imoveis_venda for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "imoveis_venda: dono apaga" on public.imoveis_venda for delete to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.imoveis_venda from anon, authenticated;
grant select, insert, update, delete on public.imoveis_venda to authenticated, service_role;

alter table public.gastos_imoveis enable row level security;
create policy "gastos_imoveis: dono le" on public.gastos_imoveis for select to authenticated using (usuario_id = (select auth.uid()));
create policy "gastos_imoveis: dono cria" on public.gastos_imoveis for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "gastos_imoveis: dono altera" on public.gastos_imoveis for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "gastos_imoveis: dono apaga" on public.gastos_imoveis for delete to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.gastos_imoveis from anon, authenticated;
grant select, insert, update, delete on public.gastos_imoveis to authenticated, service_role;

-- Investimentos da pessoa na data: a carteira dela + os imóveis dela ainda não vendidos, pelo custo.
-- O que é da empresa fica de fora.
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
    select sum(g.valor)
    from public.gastos_imoveis g
    join public.imoveis_venda i on i.id = g.imovel_id
    where i.empresa_id is null and g.data <= p_data and (i.data_venda is null or i.data_venda > p_data)
  ), 0);
$$;

-- Proventos da B3: com o mesmo código na carteira da pessoa e na da empresa, vale o da pessoa.
create or replace function public.importar_proventos(
  p_arquivo    text,
  p_assinatura text,
  p_conta      uuid,
  p_categoria  uuid,
  p_ativos     jsonb,
  p_linhas     jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_hoje     date := (now() at time zone 'America/Sao_Paulo')::date;
  v_id       uuid;
  v_criados  uuid[] := '{}';
  v_aid      uuid;
  v_lid      uuid;
  v_ativo    record;
  v_linha    record;
  v_qtd      integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão expirada.' using errcode = '42501';
  end if;
  if jsonb_array_length(p_linhas) not between 1 and 5000 then
    raise exception 'A importação precisa ter de 1 a 5000 proventos.' using errcode = 'check_violation';
  end if;
  -- A categoria precisa ser de receita (e do próprio usuário: a RLS já filtra).
  if not exists (
    select 1 from public.categorias c join public.grupos g on g.id = c.grupo_id
    where c.id = p_categoria and g.natureza = 'receita'
  ) then
    raise exception 'Escolha uma categoria de receita.' using errcode = 'check_violation';
  end if;

  for v_ativo in
    select x.codigo, x.nome, x.tipo from jsonb_to_recordset(coalesce(p_ativos, '[]'::jsonb)) as x(codigo text, nome text, tipo text)
  loop
    if not exists (select 1 from public.ativos a where a.codigo = v_ativo.codigo) then
      insert into public.ativos (tipo, codigo, nome, conta_id)
      values (v_ativo.tipo, v_ativo.codigo, nullif(btrim(v_ativo.nome), ''), p_conta)
      returning id into v_aid;
      v_criados := v_criados || v_aid;
    end if;
  end loop;

  if exists (
    select 1 from jsonb_to_recordset(p_linhas) as l(codigo text)
    where not exists (select 1 from public.ativos a where a.codigo = l.codigo)
  ) then
    raise exception 'Há proventos de ativos que não foram encontrados.' using errcode = 'P0001';
  end if;

  -- Só o que ainda não está registrado (mesmo ativo, data, tipo e valor).
  select count(*) into v_qtd
  from jsonb_to_recordset(p_linhas) as l(codigo text, data date, tipo_provento text, valor numeric)
  join public.ativos a on a.id = (
      select x.id from public.ativos x where x.codigo = l.codigo order by x.empresa_id nulls first, x.id limit 1)
  where not exists (
    select 1 from public.operacoes_ativos o
    where o.ativo_id = a.id and o.tipo = 'provento' and o.data = l.data
      and o.tipo_provento = l.tipo_provento and o.valor = round(l.valor, 2)
  );
  if v_qtd = 0 then
    raise exception 'Todos os proventos deste arquivo já estão registrados.' using errcode = 'P0001';
  end if;

  insert into public.importacoes (arquivo, assinatura, quantidade, origem, ativos_criados)
  values (p_arquivo, p_assinatura, v_qtd, 'proventos_b3', v_criados)
  returning id into v_id;

  -- O laço lê os dados como estavam no início do comando: o que ele mesmo grava não
  -- conta como "já registrado" (duas linhas iguais no arquivo entram as duas).
  for v_linha in
    select a.id as ativo_id, l.data, l.tipo_provento, round(l.valor, 2) as valor, l.observacao
    from jsonb_array_elements(p_linhas) with ordinality as e(item, ordem)
    cross join lateral jsonb_to_record(e.item) as l(codigo text, data date, tipo_provento text, valor numeric, observacao text)
    join public.ativos a on a.id = (
      select x.id from public.ativos x where x.codigo = l.codigo order by x.empresa_id nulls first, x.id limit 1)
    where not exists (
      select 1 from public.operacoes_ativos o
      where o.ativo_id = a.id and o.tipo = 'provento' and o.data = l.data
        and o.tipo_provento = l.tipo_provento and o.valor = round(l.valor, 2)
    )
    order by e.ordem
  loop
    insert into public.lancamentos (
      tipo, data_lancamento, data_vencimento, data_pagamento, valor, categoria_id, conta_id, observacao, importacao_id
    ) values (
      'receita', v_hoje, v_linha.data, v_linha.data, v_linha.valor, p_categoria, p_conta, left(v_linha.observacao, 500), v_id
    ) returning id into v_lid;

    insert into public.operacoes_ativos (ativo_id, tipo, data, valor, tipo_provento, lancamento_id, importacao_id)
    values (v_linha.ativo_id, 'provento', v_linha.data, v_linha.valor, v_linha.tipo_provento, v_lid, v_id);
  end loop;

  return v_qtd;
end;
$$;
