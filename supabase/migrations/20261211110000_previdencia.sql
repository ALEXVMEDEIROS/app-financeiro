-- Sobra Vida · previdência privada (PGBL/VGBL) na carteira de investimentos (R14) — 10/12/2026
--
-- Entra como um tipo de título da renda fixa (mesmas telas, movimentos e conta exclusiva),
-- com o que é próprio da previdência:
-- * tipo 'previdencia', com o plano (PGBL ou VGBL) e a tabela do imposto de renda
--   (progressiva ou regressiva; só informativa);
-- * indexador 'informado': o valor é o do último extrato, mais as contribuições e menos os
--   resgates depois dele (sem estimativa). Quem quiser, escolhe % do CDI ou uma taxa ao ano
--   para o app estimar entre um extrato e outro (decisão do dono, 10/12/2026).
-- * movimentos_renda_fixa.lancamento_id: a contribuição também vira uma despesa paga em
--   Lançamentos (decisão do dono, 10/12/2026). Apagar a contribuição apaga a despesa (no app);
--   apagar a despesa só desfaz a ligação.

alter table public.titulos_renda_fixa drop constraint titulos_renda_fixa_tipo_check;
alter table public.titulos_renda_fixa
  add constraint titulos_renda_fixa_tipo_check
    check (tipo in ('cdb', 'lci_lca', 'tesouro', 'debenture', 'cri_cra', 'outro', 'previdencia'));

alter table public.titulos_renda_fixa drop constraint titulos_renda_fixa_indexador_check;
alter table public.titulos_renda_fixa
  add constraint titulos_renda_fixa_indexador_check
    check (indexador in ('prefixado', 'cdi', 'selic', 'ipca', 'informado'));

alter table public.titulos_renda_fixa
  add column plano text check (plano in ('pgbl', 'vgbl')),
  add column tabela_ir text check (tabela_ir in ('progressiva', 'regressiva')),
  -- O plano é obrigatório na previdência e só existe nela.
  add constraint titulos_renda_fixa_plano_previdencia check ((tipo = 'previdencia') = (plano is not null)),
  add constraint titulos_renda_fixa_tabela_previdencia check (tabela_ir is null or tipo = 'previdencia');

comment on column public.titulos_renda_fixa.plano is 'Previdência: PGBL ou VGBL.';
comment on column public.titulos_renda_fixa.tabela_ir is 'Previdência: tabela do imposto de renda escolhida (progressiva ou regressiva). Informativa.';
comment on column public.titulos_renda_fixa.indexador is 'cdi, selic, ipca, prefixado; informado = só pelo valor do extrato, sem estimativa.';

alter table public.movimentos_renda_fixa
  add column lancamento_id uuid,
  add constraint movimentos_renda_fixa_usuario_id_lancamento_id_fkey
    foreign key (usuario_id, lancamento_id) references public.lancamentos (usuario_id, id) on delete set null (lancamento_id);

create index movimentos_renda_fixa_lancamento on public.movimentos_renda_fixa (lancamento_id) where lancamento_id is not null;
