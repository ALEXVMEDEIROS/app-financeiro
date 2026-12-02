-- Sobra Vida · F5, sessão 20 · segurança (1)
-- Alerta do Supabase: a ligação lançamento → importação usa (usuario_id,
-- importacao_id), mas o índice cobria só importacao_id. O índice novo cobre a
-- ligação inteira, o que deixa rápido desfazer uma importação e apagar uma conta.

drop index if exists public.lancamentos_importacao;
create index lancamentos_usuario_importacao on public.lancamentos (usuario_id, importacao_id);
