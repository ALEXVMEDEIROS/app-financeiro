-- Teste dos investimentos da empresa e dos imóveis para venda. Termina com um erro proposital
-- que desfaz tudo (rollback): nada fica gravado no banco.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); e uuid; atp uuid; ate uuid; im uuid; ime uuid; pr uuid; ve uuid; cta uuid; cat uuid; lid uuid; n int; v numeric; r text := '';
begin
  insert into auth.users (id, email) values (a, 'inv-a@exemplo.invalid'), (b, 'inv-b@exemplo.invalid');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  insert into public.empresas (nome, regime, participacao) values ('Construtora', 'presumido', 100) returning id into e;
  insert into public.ativos (tipo, codigo) values ('acao', 'ABCD3') returning id into atp;
  insert into public.ativos (tipo, codigo, empresa_id) values ('acao', 'ABCD3', e) returning id into ate;
  r := r || ' 1-mesmo_codigo_dois_donos=true';
  begin insert into public.ativos (tipo, codigo) values ('acao', 'ABCD3'); r := r || ' 2=false';
  exception when unique_violation then r := r || ' 2-repetido_do_mesmo_dono_recusado=true'; end;
  insert into public.operacoes_ativos (ativo_id, tipo, data, quantidade, preco, custos) values
    (atp, 'compra', '2026-01-10', 10, 10, 0), (ate, 'compra', '2026-01-10', 100, 10, 0);
  r := r || ' 3-so_o_pessoal_soma=' || (public.valor_investimentos_na_data('2026-12-28') = 100);
  insert into public.imoveis_venda (nome) values ('Casa') returning id into im;
  insert into public.imoveis_venda (nome, empresa_id) values ('Casa da empresa', e) returning id into ime;
  insert into public.gastos_imoveis (imovel_id, etapa, data, valor) values
    (im, 'terreno', '2026-02-01', 500), (im, 'material', '2026-03-01', 300), (ime, 'terreno', '2026-02-01', 9000);
  r := r || ' 4-imovel_pessoal_pelo_custo=' || (public.valor_investimentos_na_data('2026-02-15') = 600 and public.valor_investimentos_na_data('2026-12-28') = 900);
  insert into public.vendas_imoveis (imovel_id, data, valor) values (im, '2026-06-01', 2000);
  r := r || ' 5-vendido_sai_na_data=' || (public.valor_investimentos_na_data('2026-05-31') = 900 and public.valor_investimentos_na_data('2026-06-01') = 100);
  select investimentos into v from public.patrimonio_mensal(1, '2026-12-28'); r := r || ' 6-patrimonio=' || (v = 100);
  begin insert into public.vendas_imoveis (imovel_id, data, valor) values (im, '2026-06-02', 1); r := r || ' 7=false';
  exception when check_violation then r := r || ' 7-nao_vende_duas_vezes=true'; end;
  begin insert into public.titulos_renda_fixa (tipo, nome, indexador, taxa, plano, empresa_id) values ('previdencia', 'P', 'informado', 0, 'vgbl', e); r := r || ' 8=false';
  exception when check_violation then r := r || ' 8-previdencia_so_pessoal=true'; end;
  -- Proventos da B3 com o mesmo código nos dois donos: entra só no da pessoa.
  insert into public.contas_financeiras (nome, tipo, saldo_inicial, data_saldo_inicial) values ('C', 'corretora', 0, '2026-01-01') returning id into cta;
  select c.id into cat from public.categorias c join public.grupos g on g.id = c.grupo_id where g.natureza = 'receita' limit 1;
  n := public.importar_proventos('x.xlsx', repeat('a', 64), cta, cat, '[]', '[{"codigo":"ABCD3","data":"2026-05-01","tipo_provento":"dividendo","valor":7,"observacao":"x"}]');
  select count(*) into n from public.operacoes_ativos where ativo_id = atp and tipo = 'provento';
  r := r || ' 9-provento_no_pessoal=' || (n = 1);
  select count(*) into n from public.operacoes_ativos where ativo_id = ate and tipo = 'provento';
  r := r || ' 10-e_nao_no_da_empresa=' || (n = 0);
  -- Prédio com 3 unidades, saldo inicial e custo próprio de uma venda.
  insert into public.imoveis_venda (nome, unidades, saldo_inicial, data_saldo_inicial) values ('Prédio', 3, 1000, '2026-08-01') returning id into pr;
  insert into public.gastos_imoveis (imovel_id, etapa, credor, data, valor) values (pr, 'administracao', 'Mestre', '2026-08-10', 200);
  r := r || ' 17-saldo_inicial_conta_na_data=' || (public.valor_investimentos_na_data('2026-07-31') = 100 and public.valor_investimentos_na_data('2026-08-05') = 1100 and public.valor_investimentos_na_data('2026-08-10') = 1300);
  insert into public.vendas_imoveis (imovel_id, data, valor, descricao) values (pr, '2026-09-01', 900, 'Apto 01') returning id into ve;
  insert into public.gastos_imoveis (imovel_id, etapa, data, valor, venda_id) values (pr, 'venda', '2026-09-02', 50, ve);
  r := r || ' 18-sai_so_a_parte_vendida=' || (public.valor_investimentos_na_data('2026-09-05') = 900);
  begin update public.imoveis_venda set unidades = 0 where id = pr; r := r || ' 19=false';
  exception when check_violation then r := r || ' 19-nao_reduz_abaixo_do_vendido=true'; end;
  begin insert into public.vendas_imoveis (imovel_id, data, valor, unidades) values (pr, '2026-09-03', 900, 3); r := r || ' 20=false';
  exception when check_violation then r := r || ' 20-nao_passa_do_total=true'; end;
  begin insert into public.gastos_imoveis (imovel_id, etapa, data, valor, venda_id) values (im, 'venda', '2026-09-02', 50, ve); r := r || ' 21=false';
  exception when foreign_key_violation then r := r || ' 21-custo_so_da_venda_do_mesmo_imovel=true'; end;
  begin insert into public.gastos_imoveis (imovel_id, etapa, data, valor, venda_id) values (pr, 'material', '2026-09-02', 50, ve); r := r || ' 22=false';
  exception when check_violation then r := r || ' 22-material_nao_e_custo_de_venda=true'; end;
  delete from public.vendas_imoveis where id = ve;
  r := r || ' 23-desfazer_devolve_e_o_custo_continua=' || (public.valor_investimentos_na_data('2026-09-05') = 1350);
  delete from public.imoveis_venda where id = pr;
  -- Apagar a despesa só desliga o gasto; apagar o imóvel leva os gastos.
  insert into public.lancamentos (tipo, data_lancamento, data_vencimento, data_pagamento, valor, conta_id, categoria_id) values ('despesa', '2026-07-01', '2026-07-01', '2026-07-01', 5, cta, (select c.id from public.categorias c join public.grupos g on g.id = c.grupo_id where g.natureza = 'despesa' limit 1)) returning id into lid;
  insert into public.gastos_imoveis (imovel_id, etapa, data, valor, lancamento_id) values (ime, 'outros', '2026-07-01', 5, lid);
  delete from public.lancamentos where id = lid;
  select count(*) into n from public.gastos_imoveis where imovel_id = ime; r := r || ' 11-gasto_continua=' || (n = 2);
  begin
    delete from public.empresas where id = e; r := r || ' 12=false';
  exception when unique_violation then r := r || ' 12-codigo_repetido_segura_a_exclusao=true'; end;
  delete from public.ativos where id = ate;
  delete from public.empresas where id = e;
  select count(*) into n from public.imoveis_venda where empresa_id is null; r := r || ' 13-volta_a_ser_da_pessoa=' || (n = 2);
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  select (select count(*) from public.imoveis_venda) + (select count(*) from public.gastos_imoveis) + (select count(*) from public.vendas_imoveis) into n; r := r || ' 14-outro_usuario_nao_ve=' || (n = 0);
  begin insert into public.gastos_imoveis (imovel_id, etapa, data, valor) values (ime, 'outros', '2026-07-01', 5); r := r || ' 15=false';
  exception when foreign_key_violation then r := r || ' 15-nem_grava_no_de_outro=true'; end;
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  delete from public.imoveis_venda; select (select count(*) from public.gastos_imoveis) + (select count(*) from public.vendas_imoveis) into n; r := r || ' 16-apagar_leva_os_gastos=' || (n = 0);
  raise exception 'RESULTADO %', r;
end $$;
