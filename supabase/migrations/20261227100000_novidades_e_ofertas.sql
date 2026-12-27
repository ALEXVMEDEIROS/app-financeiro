-- Sobra Vida · autorização opcional para receber novidades e ofertas por e-mail
-- (LGPD, art. 7º, I, e art. 8º). Pedido do dono em 27/12/2026.
--
-- Autorizado = ofertas_aceitas_em preenchido e ofertas_retiradas_em vazio.
-- Quem retira a autorização mantém a data em que aceitou, para comprovar que os
-- e-mails enviados até ali estavam autorizados. As datas vêm do banco (now()).
--
-- Cadastro por e-mail: a escolha vai junto (raw_user_meta_data.ofertas = 'sim')
-- e o gatilho grava. Login com Google e contas antigas: na tela de aceite dos
-- termos ou em Configurações › Novidades e ofertas, pela função definir_ofertas.

alter table public.perfis
  add column ofertas_aceitas_em timestamptz,
  add column ofertas_retiradas_em timestamptz,
  add constraint perfis_ofertas_retirada_exige_aceite
    check (ofertas_retiradas_em is null or ofertas_aceitas_em is not null);

comment on column public.perfis.ofertas_aceitas_em is
  'Quando a pessoa autorizou receber novidades e ofertas por e-mail. Vazio = nunca autorizou.';
comment on column public.perfis.ofertas_retiradas_em is
  'Quando a pessoa retirou a autorização. Só enviar se estiver vazio e ofertas_aceitas_em preenchido.';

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

  insert into public.perfis (id, nome, termos_versao, termos_aceitos_em, ofertas_aceitas_em)
  values (
    new.id,
    left(btrim(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      ''
    )), 120),
    v_versao,
    case when v_versao is null then null else now() end,
    case when new.raw_user_meta_data ->> 'ofertas' = 'sim' then now() end
  );

  perform interno.criar_dados_iniciais(new.id);
  return new;
end;
$$;

revoke execute on function interno.ao_criar_usuario() from public, anon, authenticated;

-- Liga ou desliga a autorização da própria conta. Repetir a mesma escolha não
-- muda as datas. Devolve se ficou autorizado.
create function public.definir_ofertas(p_aceita boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then
    raise exception 'Sessão expirada.' using errcode = '42501';
  end if;
  if p_aceita is null then
    raise exception 'Escolha inválida.' using errcode = '22023';
  end if;

  if p_aceita then
    update public.perfis
       set ofertas_aceitas_em = now(), ofertas_retiradas_em = null
     where id = v_id
       and (ofertas_aceitas_em is null or ofertas_retiradas_em is not null);
  else
    update public.perfis
       set ofertas_retiradas_em = now()
     where id = v_id
       and ofertas_aceitas_em is not null and ofertas_retiradas_em is null;
  end if;

  if not exists (select 1 from public.perfis where id = v_id) then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;
  return p_aceita;
end;
$$;

revoke execute on function public.definir_ofertas(boolean) from public, anon;
grant execute on function public.definir_ofertas(boolean) to authenticated;
