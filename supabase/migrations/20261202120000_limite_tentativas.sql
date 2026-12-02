-- Sobra Vida · F5, sessão 21 · limite de tentativas (entrar, cadastrar, recuperar senha)
--
-- O login passa pelo servidor do app (Vercel), então o Supabase vê quase todos os
-- pedidos vindos do mesmo endereço e não consegue separar uma pessoa da outra.
-- Este limite é do próprio app, por endereço IP do navegador e por e-mail + IP.
--
-- Privacidade: não guardamos IP nem e-mail. O app manda só um resumo (SHA-256) de
-- cada chave, e as linhas somem depois de 1 dia.

create table interno.tentativas (
  chave     text        not null check (chave ~ '^[0-9a-f]{64}$'),
  acao      text        not null check (acao in ('entrar', 'cadastrar', 'recuperar')),
  criado_em timestamptz not null default now()
);

create index tentativas_chave on interno.tentativas (chave, criado_em);
create index tentativas_criado on interno.tentativas (criado_em);

comment on table interno.tentativas is
  'Tentativas recentes de entrar, cadastrar e recuperar senha, por resumo SHA-256 de IP e de e-mail + IP. Apagadas após 1 dia.';

-- Registra uma tentativa e diz se ela pode seguir (true) ou passou do limite (false).
-- p_chaves: [resumo do IP] ou [resumo do IP, resumo do e-mail + IP], nessa ordem.
create function public.registrar_tentativa(p_acao text, p_chaves text[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_janela  interval;
  v_limites int[];
  v_i       int;
begin
  case p_acao
    when 'entrar'    then v_janela := interval '15 minutes'; v_limites := array[20, 8];
    when 'cadastrar' then v_janela := interval '1 hour';     v_limites := array[5];
    when 'recuperar' then v_janela := interval '1 hour';     v_limites := array[6, 3];
    else raise exception 'Ação inválida.' using errcode = '22023';
  end case;

  if p_chaves is null or cardinality(p_chaves) < 1 or cardinality(p_chaves) > cardinality(v_limites) then
    raise exception 'Chaves inválidas.' using errcode = '22023';
  end if;

  -- Limpeza das tentativas antigas (barata: usa o índice por data).
  delete from interno.tentativas where criado_em < now() - interval '1 day';

  for v_i in 1 .. cardinality(p_chaves) loop
    if p_chaves[v_i] is null or p_chaves[v_i] !~ '^[0-9a-f]{64}$' then
      raise exception 'Chaves inválidas.' using errcode = '22023';
    end if;
    if (select count(*) from interno.tentativas
         where chave = p_chaves[v_i] and acao = p_acao and criado_em > now() - v_janela) >= v_limites[v_i] then
      return false;
    end if;
  end loop;

  insert into interno.tentativas (chave, acao)
  select c, p_acao from unnest(p_chaves) as c;
  return true;
end;
$$;

revoke execute on function public.registrar_tentativa(text, text[]) from public;
grant execute on function public.registrar_tentativa(text, text[]) to anon, authenticated;
