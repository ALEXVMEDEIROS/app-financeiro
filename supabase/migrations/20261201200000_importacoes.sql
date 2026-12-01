-- Sobra Vida · F5, sessão 12 · importação (3): gravação em lote, histórico e desfazer
-- Desenho em docs/PLANO-TECNICO-F4.md ("Mudanças no banco").
--
-- * importacoes: uma linha por arquivo importado (nome, quantidade, quando),
--   com a mesma proteção por usuário das outras tabelas.
-- * lancamentos.importacao_id: de qual importação o lançamento veio.
-- * importar_lancamentos(): grava pessoas novas, a importação e todos os
--   lançamentos num único comando. Se uma linha falhar, nada é gravado.
-- * desfazer_importacao(): apaga os lançamentos daquele lote e as pessoas que a
--   importação cadastrou (se nenhum outro lançamento as usar). A linha da
--   importação fica no histórico, marcada como desfeita.
-- As duas funções rodam com as permissões de quem chama (security invoker):
-- a proteção por usuário (RLS) vale para tudo o que fazem.

create table public.importacoes (
  id               uuid primary key default gen_random_uuid(),
  usuario_id       uuid not null default auth.uid()
                   references auth.users (id) on delete cascade,
  arquivo          text not null check (char_length(arquivo) between 1 and 255),
  assinatura       text not null check (assinatura ~ '^[0-9a-f]{64}$'),
  quantidade       integer not null check (quantidade between 1 and 5000),
  pessoas_criadas  uuid[] not null default '{}',
  criado_em        timestamptz not null default now(),
  desfeita_em      timestamptz,
  unique (usuario_id, id)
);

comment on table public.importacoes is
  'Arquivos CSV importados. assinatura = SHA-256 do conteúdo, para não importar o mesmo arquivo duas vezes.';
comment on column public.importacoes.pessoas_criadas is
  'Pessoas cadastradas pela importação; o desfazer as apaga se nenhum outro lançamento as usar.';

create index importacoes_usuario on public.importacoes (usuario_id, criado_em desc);
-- O mesmo arquivo não entra duas vezes (a não ser que a importação anterior tenha sido desfeita).
-- Também evita gravar em dobro com dois cliques seguidos.
create unique index importacoes_arquivo_unico on public.importacoes (usuario_id, assinatura)
  where desfeita_em is null;

alter table public.importacoes enable row level security;
create policy "importacoes: dono le" on public.importacoes
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "importacoes: dono cria" on public.importacoes
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "importacoes: dono altera" on public.importacoes
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

revoke all on public.importacoes from anon, authenticated;
grant select, insert on public.importacoes to authenticated;
grant update (desfeita_em) on public.importacoes to authenticated;
grant select, insert, update, delete on public.importacoes to service_role;

-- ---------------------------------------------------------------------------
-- lancamentos.importacao_id
-- ---------------------------------------------------------------------------
alter table public.lancamentos
  add column importacao_id uuid,
  add constraint lancamentos_usuario_id_importacao_id_fkey
    foreign key (usuario_id, importacao_id) references public.importacoes (usuario_id, id);

comment on column public.lancamentos.importacao_id is
  'Importação de onde o lançamento veio (vazio = lançado na tela).';

create index lancamentos_importacao on public.lancamentos (importacao_id)
  where importacao_id is not null;

-- ---------------------------------------------------------------------------
-- Gravação em lote
-- p_pessoas: [{ "nome": "...", "tipo": "cliente|fornecedor|ambos" }]
-- p_linhas:  [{ tipo, data_lancamento, data_vencimento, data_pagamento, valor,
--              juros, multa, desconto, categoria_id, conta_id, conta_destino_id,
--              centro_custo_id, forma_pagamento_id, pessoa_id, pessoa_nova,
--              observacao }]
-- ---------------------------------------------------------------------------
create function public.importar_lancamentos(
  p_arquivo    text,
  p_assinatura text,
  p_pessoas    jsonb,
  p_linhas     jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id       uuid;
  v_qtd      integer;
  v_pessoa   record;
  v_pid      uuid;
  v_criadas  uuid[] := '{}';
  v_mapa     jsonb := '{}';
  v_gravados integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão expirada.' using errcode = '42501';
  end if;

  v_qtd := jsonb_array_length(p_linhas);
  if v_qtd < 1 or v_qtd > 5000 then
    raise exception 'A importação precisa ter de 1 a 5000 lançamentos.' using errcode = 'check_violation';
  end if;

  for v_pessoa in
    select x.nome, x.tipo from jsonb_to_recordset(coalesce(p_pessoas, '[]'::jsonb)) as x(nome text, tipo text)
  loop
    insert into public.pessoas (nome, tipo)
    values (btrim(v_pessoa.nome), v_pessoa.tipo)
    returning id into v_pid;
    v_criadas := v_criadas || v_pid;
    v_mapa := v_mapa || jsonb_build_object(v_pessoa.nome, v_pid);
  end loop;

  insert into public.importacoes (arquivo, assinatura, quantidade, pessoas_criadas)
  values (p_arquivo, p_assinatura, v_qtd, v_criadas)
  returning id into v_id;

  insert into public.lancamentos (
    tipo, data_lancamento, data_vencimento, data_pagamento,
    valor, juros, multa, desconto,
    categoria_id, conta_id, conta_destino_id, centro_custo_id, forma_pagamento_id, pessoa_id,
    observacao, importacao_id
  )
  select
    l.tipo, l.data_lancamento, l.data_vencimento, l.data_pagamento,
    l.valor, coalesce(l.juros, 0), coalesce(l.multa, 0), coalesce(l.desconto, 0),
    l.categoria_id, l.conta_id, l.conta_destino_id, l.centro_custo_id, l.forma_pagamento_id,
    coalesce(l.pessoa_id, (v_mapa ->> l.pessoa_nova)::uuid),
    l.observacao, v_id
  from jsonb_to_recordset(p_linhas) as l(
    tipo text, data_lancamento date, data_vencimento date, data_pagamento date,
    valor numeric, juros numeric, multa numeric, desconto numeric,
    categoria_id uuid, conta_id uuid, conta_destino_id uuid, centro_custo_id uuid,
    forma_pagamento_id uuid, pessoa_id uuid, pessoa_nova text, observacao text
  );

  get diagnostics v_gravados = row_count;
  if v_gravados <> v_qtd then
    raise exception 'Gravação incompleta (% de %).', v_gravados, v_qtd;
  end if;

  return v_id;
end;
$$;

comment on function public.importar_lancamentos(text, text, jsonb, jsonb) is
  'Grava uma importação inteira (pessoas novas e lançamentos) num único comando; tudo ou nada.';

-- ---------------------------------------------------------------------------
-- Desfazer
-- Devolve quantos lançamentos foram apagados.
-- ---------------------------------------------------------------------------
create function public.desfazer_importacao(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_criadas  uuid[];
  v_apagados integer;
begin
  update public.importacoes
     set desfeita_em = now()
   where id = p_id
     and desfeita_em is null
  returning pessoas_criadas into v_criadas;

  if not found then
    raise exception 'Importação não encontrada ou já desfeita.' using errcode = 'P0002';
  end if;

  delete from public.lancamentos where importacao_id = p_id;
  get diagnostics v_apagados = row_count;

  delete from public.pessoas p
   where p.id = any (v_criadas)
     and not exists (select 1 from public.lancamentos l where l.pessoa_id = p.id);

  return v_apagados;
end;
$$;

comment on function public.desfazer_importacao(uuid) is
  'Apaga os lançamentos de uma importação e as pessoas que ela cadastrou (se não usadas em outro lançamento).';

revoke execute on function public.importar_lancamentos(text, text, jsonb, jsonb) from public, anon;
revoke execute on function public.desfazer_importacao(uuid) from public, anon;
grant execute on function public.importar_lancamentos(text, text, jsonb, jsonb) to authenticated;
grant execute on function public.desfazer_importacao(uuid) to authenticated;
