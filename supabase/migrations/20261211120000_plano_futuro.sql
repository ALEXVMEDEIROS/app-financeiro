-- Sobra Vida · "Pensando no futuro" (R18), etapa 2: o plano salvo como meta — 10/12/2026
--
-- Um plano por pessoa: as premissas do cenário escolhido na calculadora. O progresso não é
-- gravado: o app recalcula a cada visita com os investimentos de hoje (carteira, renda fixa,
-- previdência e contas de investimento). Para respeitar o "já tem" que a pessoa ajustou à mão
-- (por exemplo, somando uma reserva), guarda também o valor que o app tinha calculado no dia
-- (ja_tem_app): o "já tem" de hoje = o do app hoje + (ja_tem − ja_tem_app).

create table public.planos_futuro (
  usuario_id     uuid primary key default auth.uid()
                 references auth.users (id) on delete cascade,
  idade_atual    smallint not null check (idade_atual between 14 and 100),
  idade_parar    smallint not null check (idade_parar between 15 and 100),
  idade_fim      smallint check (idade_fim between 16 and 120),
  renda_desejada numeric(14, 2) not null check (renda_desejada > 0),
  outra_renda    numeric(14, 2) not null default 0 check (outra_renda >= 0),
  ja_tem         numeric(14, 2) not null check (ja_tem >= 0),
  ja_tem_app     numeric(14, 2) not null check (ja_tem_app >= 0),
  aporte_mensal  numeric(14, 2) not null check (aporte_mensal >= 0),
  taxa_real      numeric(5, 2) not null check (taxa_real between 0 and 20),
  cenario        text not null check (char_length(cenario) between 1 and 30),
  salvo_em       date not null,
  criado_em      timestamptz not null default now(),
  check (idade_parar > idade_atual),
  check (idade_fim is null or idade_fim > idade_parar)
);

comment on table public.planos_futuro is 'Pensando no futuro (R18): o plano de viver de renda salvo pela pessoa (um por pessoa).';
comment on column public.planos_futuro.ja_tem_app is 'O "já tem" que o app calculou no dia do salvamento; a diferença para ja_tem é o ajuste feito pela pessoa.';

alter table public.planos_futuro enable row level security;
create policy "planos_futuro: dono le" on public.planos_futuro for select to authenticated using (usuario_id = (select auth.uid()));
create policy "planos_futuro: dono cria" on public.planos_futuro for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "planos_futuro: dono altera" on public.planos_futuro for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "planos_futuro: dono apaga" on public.planos_futuro for delete to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.planos_futuro from anon, authenticated;
grant select, insert, update, delete on public.planos_futuro to authenticated;
grant select, insert, update, delete on public.planos_futuro to service_role;
