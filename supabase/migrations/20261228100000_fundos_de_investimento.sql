-- Sobra Vida · fundos de investimento na renda fixa (R14) — 28/12/2026
--
-- Pedido do dono: fundos (renda fixa, multimercado, ações, cambial…) não tinham onde entrar.
-- Entram como mais um tipo de título, nas mesmas telas. O jeito "Não sei" (valor só pelo
-- extrato) usa o indexador 'informado', que já existe desde a previdência.

alter table public.titulos_renda_fixa drop constraint titulos_renda_fixa_tipo_check;
alter table public.titulos_renda_fixa
  add constraint titulos_renda_fixa_tipo_check
    check (tipo in ('cdb', 'lci_lca', 'tesouro', 'debenture', 'cri_cra', 'fundo', 'outro', 'previdencia'));
