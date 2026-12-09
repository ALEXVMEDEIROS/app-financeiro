-- Sobra Vida · carteira de investimentos (R14), etapa 3: renda fixa — 09/12/2026
--
-- titulos_renda_fixa      : CDB, LCI/LCA, Tesouro, debêntures e outros, com o indexador
--                           (prefixado, % do CDI, % da Selic, IPCA +), a taxa e o vencimento.
-- movimentos_renda_fixa   : saldo inicial, aplicações, resgates e o "valor do extrato".
--
-- O valor de hoje é calculado no app (não no banco) pelas séries públicas do Banco
-- Central: CDI (SGS 12), Selic (SGS 11) e IPCA (SGS 433); prefixado pela própria taxa
-- em dias úteis (252). É uma estimativa bruta, antes do imposto de renda; o "valor do
-- extrato" informado pela pessoa substitui o calculado naquela data.

create table public.titulos_renda_fixa (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  tipo        text not null check (tipo in ('cdb', 'lci_lca', 'tesouro', 'debenture', 'cri_cra', 'outro')),
  nome        text not null check (char_length(nome) between 1 and 120),
  indexador   text not null check (indexador in ('prefixado', 'cdi', 'selic', 'ipca')),
  -- prefixado: % ao ano; cdi/selic: % do índice (ex.: 110); ipca: % ao ano além do IPCA.
  taxa        numeric(9, 4) not null check (taxa >= 0 and taxa <= 1000),
  vencimento  date check (vencimento between date '1990-01-01' and date '2100-12-31'),
  conta_id    uuid,
  observacao  text check (char_length(observacao) <= 500),
  criado_em   timestamptz not null default now(),
  unique (usuario_id, id),
  -- A conta (banco ou corretora) é só informativa: apagar a conta não apaga o título.
  foreign key (usuario_id, conta_id) references public.contas_financeiras (usuario_id, id) on delete set null (conta_id)
);

comment on table public.titulos_renda_fixa is 'Carteira de investimentos (R14): títulos de renda fixa do usuário.';
comment on column public.titulos_renda_fixa.taxa is 'Prefixado: % a.a.; CDI/Selic: % do índice; IPCA: % a.a. além do IPCA.';

create table public.movimentos_renda_fixa (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  titulo_id      uuid not null,
  tipo           text not null check (tipo in ('saldo_inicial', 'aplicacao', 'resgate', 'valor_informado')),
  data           date not null check (data between date '1990-01-01' and date '2100-12-31'),
  -- saldo_inicial e valor_informado: valor bruto na data; aplicação e resgate: o valor movimentado.
  valor          numeric(14, 2) not null check (valor >= 0),
  -- Só no saldo inicial (opcional): quanto foi aplicado originalmente.
  investido      numeric(14, 2) check (investido > 0),
  -- Só no resgate: true quando resgatou tudo (o título zera).
  resgate_total  boolean not null default false,
  observacao     text check (char_length(observacao) <= 500),
  criado_em      timestamptz not null default now(),
  foreign key (usuario_id, titulo_id) references public.titulos_renda_fixa (usuario_id, id) on delete cascade,
  check (investido is null or tipo = 'saldo_inicial'),
  check (not resgate_total or tipo = 'resgate'),
  check (valor > 0 or (tipo = 'resgate' and resgate_total) or tipo = 'valor_informado')
);

comment on table public.movimentos_renda_fixa is 'Saldo inicial, aplicações, resgates e valores do extrato de cada título de renda fixa (R14).';

create unique index movimentos_renda_fixa_um_saldo_inicial
  on public.movimentos_renda_fixa (titulo_id) where tipo = 'saldo_inicial';
create index movimentos_renda_fixa_titulo on public.movimentos_renda_fixa (titulo_id, data);

-- ---------------------------------------------------------------------------
-- Proteção por usuário: só o dono lê e mexe
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['titulos_renda_fixa', 'movimentos_renda_fixa'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%s: dono le" on public.%I for select to authenticated using (usuario_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: dono cria" on public.%I for insert to authenticated with check (usuario_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: dono altera" on public.%I for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: dono apaga" on public.%I for delete to authenticated using (usuario_id = (select auth.uid()))', t, t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end;
$$;
