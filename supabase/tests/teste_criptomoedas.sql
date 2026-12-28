-- Teste das criptomoedas. Termina com um erro proposital que
-- desfaz tudo (rollback): nada fica gravado no banco.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); t uuid; n int; r text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
    (a,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','cripto-a@exemplo.invalid','{"nome":"A"}',now(),now()),
    (b,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','cripto-b@exemplo.invalid','{"nome":"B"}',now(),now());
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  set local role authenticated;
  insert into public.ativos (tipo, codigo) values ('cripto', 'BTC') returning id into t;
  insert into public.operacoes_ativos (ativo_id, tipo, data, quantidade, preco) values (t, 'compra', '2026-12-01', 0.00012345, 500000);
  select (quantidade = 0.00012345)::int into n from public.operacoes_ativos where ativo_id = t; r := r || ' 1-guarda_a_fracao=' || (n = 1);
  insert into public.cotacoes_ativos (ativo_id, data, preco) values (t, '2026-12-20', 600000);
  r := r || ' 2-entra_no_patrimonio=' || (round(public.valor_investimentos_na_data('2026-12-31'), 2) = 74.07);
  begin insert into public.ativos (tipo, codigo) values ('xyz', 'X'); r := r || ' 3=false';
  exception when check_violation then r := r || ' 3-tipo_desconhecido_barrado=true'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  select count(*) into n from public.ativos; r := r || ' 4-outro_usuario_nao_ve=' || (n = 0);
  raise exception 'RESULTADO %', r;
end $$;
