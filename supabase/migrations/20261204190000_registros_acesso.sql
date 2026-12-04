-- Sobra Vida · registros de acesso por 6 meses (Marco Civil da Internet, art. 15; 04/12/2026)
--
-- O provedor de aplicação deve guardar, em sigilo e por 6 meses, a data e a hora de uso
-- da aplicação a partir de cada endereço IP. Aqui fica o mínimo: conta, IP, data e hora.
-- Nenhuma página visitada, nenhum valor, nenhum lançamento.
--
-- Sigilo: a tabela fica no esquema interno (fora da API). Ninguém lê pelo app, nem o
-- próprio usuário; consulta só no painel do Supabase, para atender ordem judicial.
-- Sem ligação com auth.users de propósito: depois da exclusão da conta, o registro
-- continua até completar 6 meses (obrigação legal, LGPD art. 16, I), e então é apagado.

create table interno.registros_acesso (
  id            bigint generated always as identity primary key,
  usuario_id    uuid        not null,
  ip            inet        not null,
  registrado_em timestamptz not null default now()
);

create index registros_acesso_usuario on interno.registros_acesso (usuario_id, registrado_em);
create index registros_acesso_data on interno.registros_acesso (registrado_em);

comment on table interno.registros_acesso is
  'Marco Civil, art. 15: data, hora e IP de uso da aplicação por conta, guardados por 6 meses (no máximo um por conta, IP e dia). Sigilosa: só para ordem judicial.';

revoke all on interno.registros_acesso from public, anon, authenticated;

-- Chamado pelo servidor do app (proxy) para quem está logado, uma vez por IP e por dia.
-- A conta é sempre a do token (auth.uid()), nunca um parâmetro.
create function public.registrar_acesso(p_ip text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_ip      inet;
begin
  if v_usuario is null then
    raise exception 'Sem login.' using errcode = '42501';
  end if;
  begin
    v_ip := p_ip::inet;
  exception when others then
    raise exception 'IP inválido.' using errcode = '22023';
  end;

  -- No máximo um registro por conta, IP e dia (horário de Brasília).
  if exists (
    select 1 from interno.registros_acesso
    where usuario_id = v_usuario and ip = v_ip
      and registrado_em >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
  ) then
    return;
  end if;

  insert into interno.registros_acesso (usuario_id, ip) values (v_usuario, v_ip);
end;
$$;

revoke execute on function public.registrar_acesso(text) from public, anon;
grant execute on function public.registrar_acesso(text) to authenticated;

-- Apaga os registros com mais de 6 meses.
create function interno.apagar_registros_acesso_antigos()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from interno.registros_acesso where registrado_em < now() - interval '6 months';
$$;

revoke execute on function interno.apagar_registros_acesso_antigos() from public, anon, authenticated;

-- Todo dia às 06:30 UTC (03:30 em Brasília).
select cron.schedule(
  'apagar-registros-acesso-antigos',
  '30 6 * * *',
  $job$select interno.apagar_registros_acesso_antigos()$job$
);
