-- Teste do relatório por centro de custo. Termina com um erro proposital que
-- desfaz tudo (rollback): nada fica gravado no banco.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r text := ''; n int;
  pes uuid; pro uuid; k uuid; k2 uuid; ke uuid; emp uuid; hon uuid; mer uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
    (a,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','centro-a@exemplo.invalid','{"nome":"A"}',now(),now()),
    (b,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','centro-b@exemplo.invalid','{"nome":"B"}',now(),now());
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  select id into pes from public.centros_custo where nome = 'Pessoal';
  select id into pro from public.centros_custo where nome = 'Profissional';
  select id into hon from public.categorias where nome = 'Honorários e serviços';
  select id into mer from public.categorias where nome = 'Supermercado';
  insert into public.empresas (nome, regime, participacao) values ('Empresa X', 'simples', 100) returning id into emp;
  insert into public.contas_financeiras (nome, tipo, saldo_inicial, data_saldo_inicial) values ('K','banco',0,'2025-01-01') returning id into k;
  insert into public.contas_financeiras (nome, tipo, saldo_inicial, data_saldo_inicial) values ('K2','banco',0,'2025-01-01') returning id into k2;
  insert into public.contas_financeiras (nome, tipo, saldo_inicial, data_saldo_inicial, empresa_id) values ('KE','banco',0,'2025-01-01',emp) returning id into ke;
  insert into public.lancamentos (tipo, data_vencimento, data_pagamento, valor, juros, multa, desconto, categoria_id, conta_id, conta_destino_id, centro_custo_id) values
    ('receita','2026-03-05','2026-03-05',1000,0,0,0,hon,k,null,pro),
    ('receita','2026-03-20',null,500,0,0,0,hon,k,null,pro),
    ('despesa','2026-02-10','2026-03-26',320,5.01,6.40,0,mer,k,null,pes),
    ('despesa','2026-03-10','2026-03-10',200,0,0,10,mer,k,null,null),
    ('despesa','2025-12-30','2026-01-02',50,0,0,0,mer,k,null,pes),
    ('despesa','2026-03-11','2026-03-11',70,0,0,0,mer,ke,null,pro),
    ('transferencia','2026-03-15','2026-03-15',999,0,0,0,null,k,k2,null);
  r := r || ' 1-caixa_profissional=' || ((select sum(valor) from public.resultado_por_centro(2026) where centro_id = pro) = 1000);
  r := r || ' 2-previsto_soma_em_aberto=' || ((select sum(valor) from public.resultado_por_centro(2026,'previsto') where centro_id = pro) = 1500);
  r := r || ' 3-juros_e_multa_na_data_paga=' || ((select valor from public.resultado_por_centro(2026) where centro_id = pes and mes = 3) = 331.41);
  r := r || ' 4-sem_centro_com_desconto=' || ((select valor from public.resultado_por_centro(2026) where centro_id is null) = 190);
  r := r || ' 5-empresa_separada=' || ((select sum(valor) from public.resultado_por_centro(2026,'caixa',emp)) = 70);
  select count(*) into n from (values ('caixa', null::uuid), ('previsto', null), ('caixa', emp), ('previsto', emp)) v (visao, e)
   where (select sum(case when natureza='receita' then valor else -valor end) from public.resultado_por_centro(2026, v.visao, v.e))
      <> (select sum(case when natureza='receita' then valor else -valor end) from public.resultado_mensal(2026, v.visao, v.e));
  r := r || ' 6-fecha_com_o_resultado_do_ano=' || (n = 0);
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  select count(*) into n from public.resultado_por_centro(2026); r := r || ' 7-outro_usuario_nao_ve=' || (n = 0);
  reset role;
  r := r || ' 8-visitante_sem_acesso=' || not has_function_privilege('anon', 'public.resultado_por_centro(integer,text,uuid)', 'execute');
  raise exception 'RESULTADO %', r;
end $$;
