-- R23 — "Meus juros estão justos?" (análise dos juros do contrato), 09/12/2026.
-- Dados opcionais da dívida em prestações para comparar a taxa de juros com a
-- média de mercado do Banco Central: tipo de crédito, data do contrato e a taxa
-- escrita no contrato (se o usuário souber), ao mês ou ao ano.
-- A taxa média vem da API pública do Banco Central (SGS) e não fica no banco.

alter table public.dividas
  add column tipo_credito text
    constraint dividas_tipo_credito_valido
    check (tipo_credito in ('veiculos', 'consignado_inss', 'consignado', 'pessoal', 'cartao_parcelado', 'imobiliario', 'outro')),
  add column data_contrato date
    constraint dividas_data_contrato_valida check (data_contrato between date '1990-01-01' and date '2100-12-31'),
  add column taxa_contrato numeric(9, 4)
    constraint dividas_taxa_contrato_valida check (taxa_contrato > 0 and taxa_contrato < 10000),
  add column taxa_contrato_periodo text
    constraint dividas_taxa_contrato_periodo_valido check (taxa_contrato_periodo in ('mes', 'ano')),
  add constraint dividas_taxa_contrato_com_periodo check ((taxa_contrato is null) = (taxa_contrato_periodo is null));

comment on column public.dividas.tipo_credito is 'R23: tipo de crédito para comparar com a média do Banco Central (null = não informado).';
comment on column public.dividas.data_contrato is 'R23: data do contrato (null = estimada pelo vencimento das prestações).';
comment on column public.dividas.taxa_contrato is 'R23: taxa de juros escrita no contrato, em %, se o usuário souber.';
comment on column public.dividas.taxa_contrato_periodo is 'R23: período da taxa do contrato: mes (% a.m.) ou ano (% a.a.).';
