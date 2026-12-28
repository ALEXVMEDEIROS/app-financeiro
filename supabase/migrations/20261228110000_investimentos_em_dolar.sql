-- Sobra Vida · investimentos em dólar (R14) — 28/12/2026
--
-- Pedido do dono: aplicações no exterior (ações, ETF, REIT, fundos, títulos do Tesouro
-- americano, bonds, CD, money market, dólar em conta). Usam as mesmas tabelas da renda fixa,
-- com o valor em DÓLAR e a cotação do dia de cada registro:
-- * titulos_renda_fixa.moeda = 'USD' e tipo 'ext_…'; instituição em texto livre (as contas do
--   app são em reais); rendimento 'informado' (só pelo saldo) ou 'prefixado' (taxa ao ano).
-- * movimentos_renda_fixa.valor e investido em dólar; cotacao = reais por dólar no registro;
--   cotacao_compra = dólar médio pago, só no saldo inicial.
-- O valor de hoje em reais é calculado no app: saldo em dólar × dólar do Banco Central (PTAX,
-- venda, série 1 do SGS) ou o dólar que a pessoa digitou, o que for mais recente.

alter table public.titulos_renda_fixa
  add column moeda text not null default 'BRL' check (moeda in ('BRL', 'USD')),
  add column instituicao text check (char_length(instituicao) between 1 and 80);

alter table public.titulos_renda_fixa drop constraint titulos_renda_fixa_tipo_check;
alter table public.titulos_renda_fixa
  add constraint titulos_renda_fixa_tipo_check
    check (tipo in ('cdb', 'lci_lca', 'tesouro', 'debenture', 'cri_cra', 'fundo', 'outro', 'previdencia',
                    'ext_acao', 'ext_etf', 'ext_reit', 'ext_fundo', 'ext_treasury', 'ext_bond', 'ext_cd',
                    'ext_money_market', 'ext_conta', 'ext_outro')),
  -- Tipo do exterior é sempre em dólar, e só ele.
  add constraint titulos_renda_fixa_moeda_tipo check ((moeda = 'USD') = (left(tipo, 4) = 'ext_')),
  add constraint titulos_renda_fixa_moeda_indexador check (moeda = 'BRL' or indexador in ('informado', 'prefixado'));

alter table public.movimentos_renda_fixa
  add column cotacao numeric(10, 4) check (cotacao > 0 and cotacao <= 100),
  add column cotacao_compra numeric(10, 4) check (cotacao_compra > 0 and cotacao_compra <= 100),
  add constraint movimentos_renda_fixa_cotacao_compra check (cotacao_compra is null or tipo = 'saldo_inicial');

comment on column public.titulos_renda_fixa.moeda is 'BRL ou USD (investimento em dólar: valores dos movimentos em dólar).';
comment on column public.movimentos_renda_fixa.cotacao is 'Investimento em dólar: reais por dólar neste registro.';
comment on column public.movimentos_renda_fixa.cotacao_compra is 'Investimento em dólar, saldo inicial: dólar médio pago pelo que foi investido.';
