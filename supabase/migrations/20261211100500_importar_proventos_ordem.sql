-- Correção da importação de proventos (10/12/2026): a ordem das linhas vem de
-- jsonb_array_elements ... with ordinality (jsonb_to_recordset não aceita with ordinality
-- junto com a lista de colunas).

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
  join public.ativos a on a.codigo = l.codigo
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
    join public.ativos a on a.codigo = l.codigo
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
