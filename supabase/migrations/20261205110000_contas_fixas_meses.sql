-- Sobra Vida · conta fixa por um número de meses (pedido do dono, 05/12/2026; R21)
-- Algumas despesas fixas não duram o ano todo (ex.: IPTU de março a dezembro,
-- IPVA de janeiro a julho). meses = quantas despesas mensais a conta fixa cria,
-- a partir do primeiro mês (inicio). Vazio = todo mês, sem fim.
--   * Último mês = inicio + (meses - 1).
--   * Diminuiu: as despesas em aberto depois do novo último mês saem (as pagas ficam).
--   * Aumentou: os meses que faltam são criados.

alter table public.contas_fixas
  add column meses smallint check (meses is null or meses between 1 and 600);

comment on column public.contas_fixas.meses is 'Quantos meses a conta fixa dura a partir de inicio; vazio = sem fim.';

-- Primeiro mês depois do fim (null = sem fim).
create function public.fim_conta_fixa(p_inicio date, p_meses smallint)
returns date
language sql
immutable
set search_path = ''
as $$
  select case when p_meses is null then null else (p_inicio + make_interval(months => p_meses))::date end;
$$;

create or replace function public.gerar_meses_conta_fixa(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fixa   public.contas_fixas;
  v_ativa  boolean;
  v_atual  date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
  v_limite date;
  v_mes    date;
  v_criados integer := 0;
begin
  select * into v_fixa from public.contas_fixas where id = p_id for update;
  if not found then
    return 0;
  end if;

  select c.ativa and g.ativo into v_ativa
  from public.categorias c join public.grupos g on g.id = c.grupo_id
  where c.id = v_fixa.categoria_id;
  if not coalesce(v_ativa, false) then
    return 0;
  end if;

  -- Até 12 meses à frente, sem passar do último mês da conta fixa.
  v_limite := (v_atual + interval '11 months')::date;
  if v_fixa.meses is not null then
    v_limite := least(v_limite, (public.fim_conta_fixa(v_fixa.inicio, v_fixa.meses) - interval '1 month')::date);
  end if;
  v_mes := case
    when v_fixa.gerado_ate is null then v_fixa.inicio
    else greatest(v_fixa.inicio, (v_fixa.gerado_ate + interval '1 month')::date)
  end;

  while v_mes <= v_limite loop
    insert into public.lancamentos
      (usuario_id, tipo, data_vencimento, valor, categoria_id, conta_id, conta_fixa_id)
    values
      (v_fixa.usuario_id, 'despesa', public.vencimento_conta_fixa(v_mes, v_fixa.dia),
       v_fixa.valor, v_fixa.categoria_id, v_fixa.conta_id, v_fixa.id);
    v_criados := v_criados + 1;
    v_mes := (v_mes + interval '1 month')::date;
  end loop;

  if v_criados > 0 then
    update public.contas_fixas set gerado_ate = (v_mes - interval '1 month')::date where id = p_id;
  end if;
  return v_criados;
end;
$$;

create or replace function public.aplicar_conta_fixa(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fixa  public.contas_fixas;
  v_atual date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date;
  v_fim   date;
begin
  select * into v_fixa from public.contas_fixas where id = p_id;
  if not found then
    raise exception 'Conta fixa não encontrada.' using errcode = 'P0002';
  end if;
  v_fim := public.fim_conta_fixa(v_fixa.inicio, v_fixa.meses);

  -- Diminuiu o número de meses: saem as em aberto depois do último mês, e os
  -- meses voltam a poder ser criados se o número aumentar de novo.
  if v_fim is not null then
    delete from public.lancamentos
     where conta_fixa_id = p_id and data_pagamento is null and data_vencimento >= v_fim;
    if v_fixa.gerado_ate is not null and v_fixa.gerado_ate >= v_fim then
      update public.contas_fixas set gerado_ate = (v_fim - interval '1 month')::date where id = p_id;
    end if;
  end if;

  update public.lancamentos l
     set valor = v_fixa.valor,
         conta_id = v_fixa.conta_id,
         data_vencimento = public.vencimento_conta_fixa(date_trunc('month', l.data_vencimento)::date, v_fixa.dia)
   where l.conta_fixa_id = p_id
     and l.data_pagamento is null
     and l.data_vencimento >= v_atual
     and (l.valor, l.conta_id, l.data_vencimento) is distinct from
         (v_fixa.valor, v_fixa.conta_id,
          public.vencimento_conta_fixa(date_trunc('month', l.data_vencimento)::date, v_fixa.dia));

  return public.gerar_meses_conta_fixa(p_id);
end;
$$;
