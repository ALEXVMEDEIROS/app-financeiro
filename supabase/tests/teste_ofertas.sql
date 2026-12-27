-- Teste da autorização de novidades e ofertas. Termina com um erro proposital
-- que desfaz tudo (rollback): nada fica gravado no banco.
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  p public.perfis;
  r text := '';
  negado boolean;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
    (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ofertas-a@exemplo.invalid',
     '{"nome":"A","termos_versao":"5","ofertas":"sim"}', now(), now()),
    (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ofertas-b@exemplo.invalid',
     '{"nome":"B","termos_versao":"5"}', now(), now());

  select * into p from public.perfis where id = a;
  r := r || ' 1-marcou=' || (p.ofertas_aceitas_em is not null and p.ofertas_retiradas_em is null and p.termos_versao = '5');
  select * into p from public.perfis where id = b;
  r := r || ' 2-nao_marcou=' || (p.ofertas_aceitas_em is null and p.termos_versao = '5');

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.definir_ofertas(false);
  select * into p from public.perfis where id = b;
  r := r || ' 3-desligar_sem_ter=' || (p.ofertas_aceitas_em is null and p.ofertas_retiradas_em is null);
  perform public.definir_ofertas(true);
  select * into p from public.perfis where id = b;
  r := r || ' 4-ligou=' || (p.ofertas_aceitas_em is not null and p.ofertas_retiradas_em is null);
  perform public.definir_ofertas(false);
  select * into p from public.perfis where id = b;
  r := r || ' 5-desligou_guarda_aceite=' || (p.ofertas_aceitas_em is not null and p.ofertas_retiradas_em is not null);
  perform public.definir_ofertas(true);
  select * into p from public.perfis where id = b;
  r := r || ' 6-religou=' || (p.ofertas_retiradas_em is null);

  negado := false;
  begin update public.perfis set ofertas_aceitas_em = null where id = b;
  exception when insufficient_privilege then negado := true; end;
  r := r || ' 7-escrita_direta_negada=' || negado;

  reset role;
  select * into p from public.perfis where id = a;
  r := r || ' 8-outra_conta_intacta=' || (p.ofertas_aceitas_em is not null and p.ofertas_retiradas_em is null);

  set local role anon;
  negado := false;
  begin perform public.definir_ofertas(true);
  exception when insufficient_privilege then negado := true; end;
  reset role;
  r := r || ' 9-anonimo_negado=' || negado;

  raise exception 'RESULTADO%', r;
end
$$;
