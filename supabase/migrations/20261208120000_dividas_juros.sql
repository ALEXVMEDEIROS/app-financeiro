-- Sobra Vida · juros da dívida em prestações (pedido do dono, 08/12/2026; regra R22)
-- O usuário informa também o VALOR DA DÍVIDA (quanto pegou emprestado / financiou).
-- Juros (custo da dívida) = soma de todas as prestações do contrato − valor da dívida,
-- divididos em partes iguais entre as prestações (a última absorve o arredondamento).
-- Cada prestação guarda a parte de juros contida no valor (juros_embutidos); o resto
-- é amortização, e é só ela que reduz o saldo devedor.
--   * lancamentos.juros continua sendo o juro por ATRASO (R12), informado ao pagar.
--   * Dívida em andamento ("próxima é a 31 de 60"): saldo inicial = amortização das
--     prestações que faltam (31 a 60).
--   * Dívidas em prestações sem valor da dívida (criadas antes): juros zero.

alter table public.dividas
  add column valor_divida numeric(14, 2) check (valor_divida is null or (valor_divida > 0 and valor_divida <= 999999999.99));

comment on column public.dividas.valor_divida is 'Em prestações (R22): quanto foi emprestado/financiado; juros = prestações × valor − valor_divida.';

alter table public.lancamentos
  add column juros_embutidos numeric(14, 2) not null default 0;
alter table public.lancamentos
  add constraint lancamento_juros_embutidos check (juros_embutidos >= 0 and juros_embutidos <= valor);

-- Se o usuário editar a prestação para um valor menor que os juros dela, os juros
-- acompanham (em vez de dar erro).
create function public.limitar_juros_embutidos()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.juros_embutidos > new.valor then
    new.juros_embutidos := new.valor;
  end if;
  return new;
end;
$$;

create trigger lancamentos_limitar_juros_embutidos
  before insert or update of valor, juros_embutidos on public.lancamentos
  for each row execute function public.limitar_juros_embutidos();

revoke execute on function public.limitar_juros_embutidos() from public, anon, authenticated;

comment on column public.lancamentos.juros_embutidos is 'Prestação de dívida (R22): parte do valor que é juros do financiamento; o resto amortiza o saldo.';

-- ---------------------------------------------------------------------------
-- Juros contidos na prestação nº p_num: (total × valor − valor da dívida) ÷ total,
-- em centavos; a última leva a diferença do arredondamento. Nunca passa do valor.
-- ---------------------------------------------------------------------------
create function public.juros_da_prestacao(p_total integer, p_valor numeric, p_divida numeric, p_num integer)
returns numeric
language sql
immutable
set search_path = ''
as $$
  with j as (
    select greatest(0, round(p_total * p_valor * 100) - round(coalesce(p_divida, p_total * p_valor) * 100))::bigint as cent
  )
  select least(p_valor,
    (case when p_num = p_total then j.cent - (j.cent / p_total) * (p_total - 1) else j.cent / p_total end) / 100.0)
  from j;
$$;

-- ---------------------------------------------------------------------------
-- Saldo devedor: desconta só a amortização (valor − juros embutidos) das pagas.
-- ---------------------------------------------------------------------------
create or replace function public.saldo_divida_na_data(p_divida uuid, p_data date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select greatest(0, s.saldo - coalesce((
      select sum(l.valor - l.juros_embutidos)
      from public.lancamentos l
      where l.divida_id = p_divida
        and l.data_pagamento > s.data
        and l.data_pagamento <= p_data
    ), 0))
  from public.saldos_dividas s
  where s.divida_id = p_divida and s.data <= p_data
  order by s.data desc
  limit 1;
$$;

create or replace function public.gerar_prestacoes_divida(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_d       public.dividas;
  v_dia     smallint;
  v_mes     date;
  v_criados integer;
begin
  select * into v_d from public.dividas where id = p_id for update;
  if not found or v_d.prestacoes_total is null then
    return 0;
  end if;
  if exists (select 1 from public.lancamentos where divida_id = p_id) then
    return 0;
  end if;

  v_dia := extract(day from v_d.primeiro_vencimento)::smallint;
  v_mes := date_trunc('month', v_d.primeiro_vencimento)::date;

  insert into public.lancamentos
    (usuario_id, tipo, data_vencimento, valor, juros_embutidos, categoria_id, conta_id, observacao,
     divida_id, grupo_parcelas_id, parcela_num, parcela_total)
  select v_d.usuario_id, 'despesa',
         public.vencimento_conta_fixa((v_mes + make_interval(months => n - v_d.prestacao_inicial))::date, v_dia),
         v_d.valor_prestacao,
         public.juros_da_prestacao(v_d.prestacoes_total, v_d.valor_prestacao, v_d.valor_divida, n),
         v_d.categoria_id, v_d.conta_id, left('Prestação: ' || v_d.nome, 500),
         v_d.id, v_d.id, n, v_d.prestacoes_total
  from generate_series(v_d.prestacao_inicial::int, v_d.prestacoes_total::int) as n;
  get diagnostics v_criados = row_count;

  -- Saldo inicial = amortização das prestações que faltam, na véspera da primeira
  -- (ou hoje, se ela ainda vai vencer), para que cada pagamento desconte dele.
  insert into public.saldos_dividas (usuario_id, divida_id, data, saldo)
  select v_d.usuario_id, v_d.id,
         least((now() at time zone 'America/Sao_Paulo')::date, v_d.primeiro_vencimento - 1),
         sum(l.valor - l.juros_embutidos)
  from public.lancamentos l
  where l.divida_id = p_id
  on conflict (divida_id, data) do update set saldo = excluded.saldo;

  return v_criados;
end;
$$;

create or replace function public.aplicar_prestacoes_divida(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_d      public.dividas;
  v_atual  date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
  v_hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  v_mudou  integer;
  v_valor_mudou boolean;
begin
  select * into v_d from public.dividas where id = p_id;
  if not found or v_d.prestacoes_total is null then
    return 0;
  end if;

  select exists (
    select 1 from public.lancamentos l
    where l.divida_id = p_id and l.data_pagamento is null and l.data_vencimento >= v_atual
      and (l.valor, l.juros_embutidos) is distinct from
          (v_d.valor_prestacao,
           public.juros_da_prestacao(v_d.prestacoes_total, v_d.valor_prestacao, v_d.valor_divida, l.parcela_num))
  ) into v_valor_mudou;

  -- juros_embutidos vai a zero antes, para o novo valor nunca ficar menor que ele.
  update public.lancamentos l
     set juros_embutidos = 0,
         valor = v_d.valor_prestacao,
         conta_id = v_d.conta_id,
         categoria_id = v_d.categoria_id,
         atualizado_em = now()
   where l.divida_id = p_id
     and l.data_pagamento is null
     and l.data_vencimento >= v_atual
     and (l.valor, l.juros_embutidos, l.conta_id, l.categoria_id) is distinct from
         (v_d.valor_prestacao,
          public.juros_da_prestacao(v_d.prestacoes_total, v_d.valor_prestacao, v_d.valor_divida, l.parcela_num),
          v_d.conta_id, v_d.categoria_id);
  get diagnostics v_mudou = row_count;
  update public.lancamentos l
     set juros_embutidos = public.juros_da_prestacao(v_d.prestacoes_total, v_d.valor_prestacao, v_d.valor_divida, l.parcela_num)
   where l.divida_id = p_id
     and l.data_pagamento is null
     and l.data_vencimento >= v_atual
     and l.juros_embutidos = 0;

  -- O saldo passa a ser a amortização que falta pagar com os valores novos.
  if v_valor_mudou then
    insert into public.saldos_dividas (usuario_id, divida_id, data, saldo)
    select v_d.usuario_id, p_id, v_hoje, coalesce(sum(l.valor - l.juros_embutidos), 0)
    from public.lancamentos l
    where l.divida_id = p_id and (l.data_pagamento is null or l.data_pagamento > v_hoje)
    on conflict (divida_id, data) do update set saldo = excluded.saldo;
  end if;
  return v_mudou;
end;
$$;

-- ---------------------------------------------------------------------------
-- Juros das dívidas no painel: pagos no mês e no ano (pela data do pagamento) e
-- o que ainda falta pagar (prestações em aberto).
-- ---------------------------------------------------------------------------
create function public.juros_das_dividas(p_hoje date)
returns table (pagos_mes numeric, pagos_ano numeric, a_pagar numeric, prestacoes_abertas integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(l.juros_embutidos) filter (where l.data_pagamento >= date_trunc('month', p_hoje)::date and l.data_pagamento <= p_hoje), 0),
    coalesce(sum(l.juros_embutidos) filter (where l.data_pagamento >= date_trunc('year', p_hoje)::date and l.data_pagamento <= p_hoje), 0),
    coalesce(sum(l.juros_embutidos) filter (where l.data_pagamento is null), 0),
    (count(*) filter (where l.data_pagamento is null))::integer
  from public.lancamentos l
  where l.divida_id is not null and l.juros_embutidos > 0;
$$;

revoke execute on function public.juros_da_prestacao(integer, numeric, numeric, integer) from public, anon;
grant execute on function public.juros_da_prestacao(integer, numeric, numeric, integer) to authenticated, service_role;
revoke execute on function public.juros_das_dividas(date) from public, anon;
grant execute on function public.juros_das_dividas(date) to authenticated, service_role;
