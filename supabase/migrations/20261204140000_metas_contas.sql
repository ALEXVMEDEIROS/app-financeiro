-- Sobra Vida · metas por conta (pedido do dono, 04/12/2026; regra R19)
-- Cada conta pode ter um propósito ("Viagem de fim de ano") e uma meta em reais.
-- O quanto já foi atingido é calculado pelo app a partir do saldo de hoje da conta
-- (função saldos_contas): saldo ÷ meta. Nada é gravado a cada lançamento, então
-- o percentual nunca fica desatualizado; retiradas da conta reduzem o percentual.
-- Os dois campos são opcionais e independentes (meta sem propósito usa o nome da conta).

alter table public.contas_financeiras
  add column proposito text
    check (proposito is null or char_length(btrim(proposito)) between 1 and 60),
  add column meta numeric(14, 2)
    check (meta is null or meta > 0);

comment on column public.contas_financeiras.proposito is 'Para que é o dinheiro da conta, ex.: Viagem de fim de ano (opcional).';
comment on column public.contas_financeiras.meta is 'Valor que se quer juntar na conta, em reais (opcional, maior que zero).';
