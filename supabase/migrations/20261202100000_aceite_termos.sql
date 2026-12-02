-- Sobra Vida · F5, sessão 19 · aceite dos Termos de uso e da Política de privacidade
-- O perfil guarda qual versão a pessoa aceitou e quando. A data vem do banco
-- (now()), não do navegador.
--
-- Cadastro por e-mail: o formulário só envia com a caixa de aceite marcada, e a
-- versão aceita vai junto no cadastro (raw_user_meta_data.termos_versao); o
-- gatilho grava a versão e a data na criação do perfil.
-- Login com Google e contas antigas: o app pede o aceite no primeiro acesso e
-- grava pela função aceitar_termos.

alter table public.perfis
  add column termos_versao text,
  add column termos_aceitos_em timestamptz;

comment on column public.perfis.termos_versao is
  'Versão dos Termos de uso e da Política de privacidade aceita pela pessoa. Vazio = ainda não aceitou.';
comment on column public.perfis.termos_aceitos_em is
  'Quando a pessoa aceitou a versão em termos_versao.';

create or replace function interno.ao_criar_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_versao text := nullif(btrim(new.raw_user_meta_data ->> 'termos_versao'), '');
begin
  if v_versao is not null and v_versao !~ '^[0-9]{1,3}$' then
    v_versao := null;
  end if;

  insert into public.perfis (id, nome, termos_versao, termos_aceitos_em)
  values (
    new.id,
    left(btrim(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      ''
    )), 120),
    v_versao,
    case when v_versao is null then null else now() end
  );

  perform interno.criar_dados_iniciais(new.id);
  return new;
end;
$$;

revoke execute on function interno.ao_criar_usuario() from public, anon, authenticated;

-- Grava o aceite da versão informada para a própria conta e devolve a data.
create function public.aceitar_termos(p_versao text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão expirada.' using errcode = '42501';
  end if;
  if p_versao is null or p_versao !~ '^[0-9]{1,3}$' then
    raise exception 'Versão inválida.' using errcode = '22023';
  end if;
  update public.perfis
     set termos_versao = p_versao,
         termos_aceitos_em = now()
   where id = (select auth.uid())
  returning termos_aceitos_em into v_data;
  if v_data is null then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;
  return v_data;
end;
$$;

revoke execute on function public.aceitar_termos(text) from public, anon;
grant execute on function public.aceitar_termos(text) to authenticated;
