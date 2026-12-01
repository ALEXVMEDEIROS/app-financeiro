-- Sobra Vida · F5, sessão 8 · boas-vindas
-- Guarda quando a pessoa concluiu (ou pulou) os primeiros passos.
-- Vazio = ainda não viu: o painel leva à tela /boas-vindas enquanto faltar
-- conta ou lançamento. Pode ser revista pelo menu Configurações.

alter table public.perfis
  add column boas_vindas_em timestamptz;

comment on column public.perfis.boas_vindas_em is
  'Quando a pessoa concluiu ou pulou a tela de boas-vindas. Vazio = ainda não viu.';

-- Quem já usava o app antes desta mudança não precisa das boas-vindas.
update public.perfis set boas_vindas_em = criado_em where boas_vindas_em is null;

-- A pessoa marca a própria conclusão (a política "perfil: dono altera" já
-- limita a alteração ao próprio perfil).
grant update (boas_vindas_em) on public.perfis to authenticated;
