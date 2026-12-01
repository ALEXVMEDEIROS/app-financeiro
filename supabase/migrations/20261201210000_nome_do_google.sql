-- Sobra Vida · F5, sessão 14 · login com Google
-- No cadastro por e-mail o nome vem em raw_user_meta_data.nome. No login com
-- Google, o Supabase guarda o nome da conta Google em full_name (e em name).
-- O perfil passa a usar o primeiro que existir. O resto do gatilho não muda.

create or replace function interno.ao_criar_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfis (id, nome)
  values (
    new.id,
    left(btrim(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      ''
    )), 120)
  );

  perform interno.criar_dados_iniciais(new.id);
  return new;
end;
$$;

revoke execute on function interno.ao_criar_usuario() from public, anon, authenticated;
