-- Teste dos centros de custo e formas de pagamento dos novos cadastros. Termina com
-- um erro proposital que desfaz tudo (rollback): nada fica gravado no banco.
do $$
declare a uuid := gen_random_uuid(); r text := ''; t text;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','centros@exemplo.invalid','{"nome":"A"}',now(),now());
  select string_agg(nome, ',' order by nome) into t from public.centros_custo where usuario_id = a;
  r := r || ' 1-pessoal_e_profissional=' || (t = 'Pessoal,Profissional');
  r := r || ' 2-debito_e_credito=' || ((select count(*) from public.formas_pagamento where usuario_id = a and nome in ('Débito em conta', 'Crédito em conta')) = 2);
  r := r || ' 3-oito_formas=' || ((select count(*) from public.formas_pagamento where usuario_id = a) = 8);
  r := r || ' 4-plano_de_contas=' || ((select count(*) from public.grupos where usuario_id = a) = 13);
  raise exception 'RESULTADO %', r;
end $$;
