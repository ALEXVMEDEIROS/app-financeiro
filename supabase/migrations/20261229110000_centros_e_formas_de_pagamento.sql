-- Sobra Vida · centros de custo e formas de pagamento (pedido do dono em 29/12/2026)
--   1. os centros de custo Casa e Trabalho passam a se chamar Pessoal e Profissional;
--   2. entram as formas de pagamento "Débito em conta" e "Crédito em conta".
-- Vale para quem já tem conta e para os novos cadastros. O centro é só renomeado:
-- os lançamentos continuam ligados a ele. Quem já tem um nome igual não ganha outro.

update public.centros_custo c
   set nome = case lower(btrim(c.nome)) when 'casa' then 'Pessoal' else 'Profissional' end
 where lower(btrim(c.nome)) in ('casa', 'trabalho')
   and not exists (
     select 1 from public.centros_custo o
      where o.usuario_id = c.usuario_id
        and lower(btrim(o.nome)) = case lower(btrim(c.nome)) when 'casa' then 'pessoal' else 'profissional' end
   );

insert into public.formas_pagamento (usuario_id, nome, parcelas_max, dias_recebimento)
select u.id, f.nome, 1, 0
  from auth.users u
 cross join (values ('Débito em conta'), ('Crédito em conta')) as f (nome)
 where not exists (
   select 1 from public.formas_pagamento x
    where x.usuario_id = u.id and lower(btrim(x.nome)) = lower(f.nome)
 );

-- Dados iniciais dos novos cadastros (igual à versão anterior, fora os nomes acima).
create or replace function interno.criar_dados_iniciais(p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plano jsonb := $json$
  [
    {"natureza": "receita", "grupo": "Trabalho",
     "categorias": ["Honorários e serviços", "Salário ou pró-labore", "Comissões", "Distribuição de lucros"]},
    {"natureza": "receita", "grupo": "Rendimentos",
     "categorias": ["Rendimentos de aplicações", "Aluguéis recebidos"]},
    {"natureza": "receita", "grupo": "Outras receitas",
     "categorias": ["Reembolsos", "Presentes recebidos", "Juros e multas recebidos", "Outras receitas"]},

    {"natureza": "despesa", "grupo": "Moradia",
     "categorias": ["Aluguel ou financiamento", "Condomínio", "Energia", "Água", "Internet e telefone", "Manutenção da casa"]},
    {"natureza": "despesa", "grupo": "Alimentação",
     "categorias": ["Supermercado", "Restaurantes e delivery"]},
    {"natureza": "despesa", "grupo": "Transporte",
     "categorias": ["Combustível", "Aplicativos e transporte público", "Manutenção do veículo", "Seguro do veículo"]},
    {"natureza": "despesa", "grupo": "Saúde",
     "categorias": ["Plano de saúde", "Consultas e exames", "Farmácia"]},
    {"natureza": "despesa", "grupo": "Educação",
     "categorias": ["Escola e cursos", "Livros e materiais"]},
    {"natureza": "despesa", "grupo": "Trabalho",
     "categorias": ["Aluguel de sala", "Softwares e assinaturas", "Contabilidade", "Anuidade do conselho de classe", "Material de escritório"]},
    {"natureza": "despesa", "grupo": "Impostos e taxas",
     "categorias": ["Imposto de renda e carnê-leão", "IPTU", "IPVA"]},
    {"natureza": "despesa", "grupo": "Despesas financeiras",
     "categorias": ["Juros e multas por atraso", "Juros de cheque especial", "Juros de cartão de crédito", "Tarifas bancárias"]},
    {"natureza": "despesa", "grupo": "Pessoal e lazer",
     "categorias": ["Lazer e viagens", "Vestuário", "Cuidados pessoais", "Assinaturas pessoais"]},
    {"natureza": "despesa", "grupo": "Família",
     "categorias": ["Filhos", "Animais de estimação", "Presentes e doações"]}
  ]
  $json$;
  v_item   jsonb;
  v_ordem  integer := 0;
  v_grupo  uuid;
begin
  for v_item in select * from jsonb_array_elements(v_plano) loop
    v_ordem := v_ordem + 1;

    insert into public.grupos (usuario_id, nome, natureza, ordem)
    values (p_usuario, v_item ->> 'grupo', v_item ->> 'natureza', v_ordem)
    returning id into v_grupo;

    insert into public.categorias (usuario_id, grupo_id, nome)
    select p_usuario, v_grupo, cat
      from jsonb_array_elements_text(v_item -> 'categorias') as cat;
  end loop;

  insert into public.centros_custo (usuario_id, nome)
  values (p_usuario, 'Pessoal'), (p_usuario, 'Profissional');

  insert into public.formas_pagamento (usuario_id, nome, parcelas_max, dias_recebimento)
  values
    (p_usuario, 'Dinheiro',               1,  0),
    (p_usuario, 'Pix',                    1,  0),
    (p_usuario, 'Cartão de débito',       1,  0),
    (p_usuario, 'Cartão de crédito',     12, 30),
    (p_usuario, 'Boleto',                 1,  0),
    (p_usuario, 'Transferência bancária', 1,  0),
    (p_usuario, 'Débito em conta',        1,  0),
    (p_usuario, 'Crédito em conta',       1,  0);
end;
$$;
