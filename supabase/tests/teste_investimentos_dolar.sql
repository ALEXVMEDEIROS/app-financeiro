-- Teste dos fundos e dos investimentos em dólar. Termina com um erro proposital que
-- desfaz tudo (rollback): nada fica gravado no banco.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); t uuid; n int; r text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
    (a,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','dolar-a@exemplo.invalid','{"nome":"A"}',now(),now()),
    (b,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','dolar-b@exemplo.invalid','{"nome":"B"}',now(),now());
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  set local role authenticated;
  insert into public.titulos_renda_fixa (tipo,nome,indexador,taxa,moeda) values ('ext_etf','E','informado',0,'USD') returning id into t;
  insert into public.movimentos_renda_fixa (titulo_id,tipo,data,valor,cotacao,cotacao_compra) values (t,'saldo_inicial','2026-12-01',100,5.6779,5);
  r := r || ' 1-cria=true';
  insert into public.titulos_renda_fixa (tipo,nome,indexador,taxa) values ('fundo','F','informado',0);
  r := r || ' 2-fundo_em_reais=true';
  begin insert into public.titulos_renda_fixa (tipo,nome,indexador,taxa) values ('ext_etf','E','informado',0); r := r || ' 3=false';
  exception when check_violation then r := r || ' 3-exterior_exige_usd=true'; end;
  begin insert into public.titulos_renda_fixa (tipo,nome,indexador,taxa,moeda) values ('cdb','C','cdi',100,'USD'); r := r || ' 4=false';
  exception when check_violation then r := r || ' 4-cdb_nao_e_usd=true'; end;
  begin insert into public.titulos_renda_fixa (tipo,nome,indexador,taxa,moeda) values ('ext_cd','C','cdi',100,'USD'); r := r || ' 5=false';
  exception when check_violation then r := r || ' 5-usd_sem_cdi=true'; end;
  begin insert into public.movimentos_renda_fixa (titulo_id,tipo,data,valor,cotacao) values (t,'aplicacao','2026-12-02',1,0); r := r || ' 6=false';
  exception when check_violation then r := r || ' 6-cotacao_positiva=true'; end;
  begin insert into public.movimentos_renda_fixa (titulo_id,tipo,data,valor,cotacao_compra) values (t,'aplicacao','2026-12-02',1,5); r := r || ' 7=false';
  exception when check_violation then r := r || ' 7-compra_so_no_inicial=true'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  select count(*) into n from public.titulos_renda_fixa; r := r || ' 8-outro_usuario_nao_ve=' || (n = 0);
  raise exception 'RESULTADO %', r;
end $$;
