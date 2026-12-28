-- Criptomoedas na renda variável (pedido do dono): mesmo modelo da bolsa (quantidade e preço com até
-- 8 casas, em reais, cotação digitada), com tipo próprio para aparecer num bloco separado.
alter table public.ativos
  drop constraint ativos_tipo_check,
  add constraint ativos_tipo_check check (tipo in ('acao', 'fii', 'etf', 'bdr', 'cripto', 'outro'));
