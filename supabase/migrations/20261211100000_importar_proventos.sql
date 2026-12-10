-- Sobra Vida · importação de proventos pela planilha "Movimentação" da B3 (R14) — 10/12/2026
--
-- Decisões do dono (10/12/2026): cada provento importado entra no histórico do ativo
-- E vira uma receita já recebida em Lançamentos, na conta escolhida; ativo que ainda
-- não existe no app é cadastrado sozinho (só com os proventos).
--
-- * importacoes.origem: 'lancamentos' (CSV de lançamentos) ou 'proventos_b3'.
-- * importacoes.ativos_criados: ativos cadastrados pela importação (o desfazer apaga
--   os que ficaram sem nenhuma operação).
-- * operacoes_ativos.importacao_id: de qual importação o provento veio.
-- * importar_proventos(): grava ativos novos, a importação, as receitas e os
--   proventos num único comando (tudo ou nada). Provento igual a um já registrado
--   (mesmo ativo, data, tipo e valor) é pulado.
-- * desfazer_importacao(): passa a apagar também os proventos e os ativos criados.

alter table public.importacoes
  add column origem text not null default 'lancamentos' check (origem in ('lancamentos', 'proventos_b3')),
  add column ativos_criados uuid[] not null default '{}';

comment on column public.importacoes.origem is 'lancamentos = CSV de lançamentos; proventos_b3 = planilha de movimentação da B3.';

alter table public.operacoes_ativos
  add column importacao_id uuid,
  add constraint operacoes_ativos_usuario_id_importacao_id_fkey
    foreign key (usuario_id, importacao_id) references public.importacoes (usuario_id, id);

create index operacoes_ativos_importacao on public.operacoes_ativos (importacao_id) where importacao_id is not null;

-- ---------------------------------------------------------------------------
-- Importar
-- p_ativos: [{codigo, nome, tipo}] dos que ainda não existem.
-- p_linhas: [{codigo, data, tipo_provento, valor, observacao}].
-- Devolve quantos proventos foram gravados.
-- ---------------------------------------------------------------------------
create function public.importar_proventos(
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
    from jsonb_to_recordset(p_linhas) with ordinality as l(codigo text, data date, tipo_provento text, valor numeric, observacao text, ordem bigint)
    join public.ativos a on a.codigo = l.codigo
    where not exists (
      select 1 from public.operacoes_ativos o
      where o.ativo_id = a.id and o.tipo = 'provento' and o.data = l.data
        and o.tipo_provento = l.tipo_provento and o.valor = round(l.valor, 2)
    )
    order by l.ordem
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
comment on function public.importar_proventos(text, text, uuid, uuid, jsonb, jsonb) is
  'Grava proventos da planilha da B3 (ativos novos, receitas e proventos) num único comando; tudo ou nada.';

-- ---------------------------------------------------------------------------
-- Desfazer: também os proventos e os ativos que a importação criou.
-- ---------------------------------------------------------------------------
create or replace function public.desfazer_importacao(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_criadas  uuid[];
  v_ativos   uuid[];
  v_apagados integer;
begin
  update public.importacoes
     set desfeita_em = now()
   where id = p_id
     and desfeita_em is null
  returning pessoas_criadas, ativos_criados into v_criadas, v_ativos;

  if not found then
    raise exception 'Importação não encontrada ou já desfeita.' using errcode = 'P0002';
  end if;

  delete from public.operacoes_ativos where importacao_id = p_id;
  delete from public.lancamentos where importacao_id = p_id;
  get diagnostics v_apagados = row_count;

  delete from public.pessoas p
   where p.id = any (v_criadas)
     and not exists (select 1 from public.lancamentos l where l.pessoa_id = p.id);

  delete from public.ativos a
   where a.id = any (v_ativos)
     and not exists (select 1 from public.operacoes_ativos o where o.ativo_id = a.id);

  return v_apagados;
end;
$$;

revoke execute on function public.importar_proventos(text, text, uuid, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.importar_proventos(text, text, uuid, uuid, jsonb, jsonb) to authenticated;
