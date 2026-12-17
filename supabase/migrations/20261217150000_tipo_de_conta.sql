-- Subscrever (17/12/2026): quem subscreve regista uma empresa ou trabalha em nome próprio
-- (independente ou funcionário). Em nome próprio, o nome da "empresa" é o nome da pessoa.
-- Não muda nenhuma regra de acesso: só acrescenta o tipo de conta e o NIF ao criar.
alter table public.empresas add column if not exists tipo text not null default 'empresa';
alter table public.empresas drop constraint if exists empresas_tipo_check;
alter table public.empresas add constraint empresas_tipo_check check (tipo in ('empresa', 'individual'));

-- A função antiga tinha 2 argumentos; a nova tem 4 (os novos são opcionais). Tira-se a antiga para não haver duas.
drop function if exists public.criar_empresa(text, text);
create or replace function public.criar_empresa(p_nome text, p_nome_pessoa text default null, p_tipo text default 'empresa', p_nif text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare e uuid; t text := coalesce(nullif(trim(p_tipo), ''), 'empresa'); n text := trim(coalesce(p_nome, ''));
begin
  if auth.uid() is null then raise exception 'sem sessão'; end if;
  if t not in ('empresa', 'individual') then raise exception 'tipo de conta desconhecido'; end if;
  if t = 'individual' and n = '' then n := trim(coalesce(p_nome_pessoa, '')); end if;
  if n = '' then raise exception '%', case when t = 'individual' then 'indique o seu nome' else 'indique o nome da empresa' end; end if;
  insert into empresas (nome, nif, tipo, plano, experimental_ate)
    values (n, nullif(trim(coalesce(p_nif, '')), ''), t, 'experimental', now() + make_interval(days => coalesce((select dias from planos where id = 'experimental'), 30)))
    returning id into e;
  insert into membros (empresa_id, user_id, email, nome, perfil, papel)
    values (e, auth.uid(), auth.jwt() ->> 'email', nullif(trim(coalesce(p_nome_pessoa, '')), ''), 'admin', 'admin');
  return e;
end $$;
revoke execute on function public.criar_empresa(text, text, text, text) from public;
grant execute on function public.criar_empresa(text, text, text, text) to authenticated;
