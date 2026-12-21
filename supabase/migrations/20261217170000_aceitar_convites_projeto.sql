-- Convites para projetos com aceitação (17/12/2026): quem é convidado para um projeto só entra depois de aceitar.
-- Recebe um email e vê o convite na app, com «Aceitar» e «Recusar». Até aceitar, o convite fica sem pessoa
-- (user_id vazio) e, por isso, as regras de acesso de sempre não lhe dão nada do projeto.
-- Os convites para a empresa (Admin › Pessoas › Criar conta) continuam a entrar sozinhos ao entrar na app.

-- Ao entrar: só os acessos à empresa. Os convites para projetos já não entram sozinhos.
create or replace function public.aceitar_convites() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; c record; em text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or em is null then return 0; end if;
  for c in select * from convites where lower(email) = em and aceite_em is null loop
    insert into membros (empresa_id, user_id, email, nome, perfil, papel)
      values (c.empresa_id, auth.uid(), em, c.nome, c.perfil, c.papel)
      on conflict (empresa_id, user_id) do update set perfil = excluded.perfil, papel = excluded.papel, ativo = true;
    update convites set aceite_em = now() where id = c.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Os convites para projetos à espera desta pessoa (pelo email da conta), com o nome do projeto e de quem convidou.
create or replace function public.meus_convites_projeto()
returns table (id uuid, empresa_id uuid, empresa text, ref text, projeto text, papel text, convidado_por text, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.empresa_id, e.nome, p.ref,
         coalesce((select coalesce(nullif(r.dados ->> 'designacao', ''), nullif(r.dados ->> 'nome', ''), r.dados ->> 'codigo')
                   from registos r where r.empresa_id = p.empresa_id and r.colecao in ('obras', 'projetos') and r.id = p.ref limit 1), 'Projeto'),
         p.papel,
         (select coalesce(nullif(m.nome, ''), m.email) from membros m where m.empresa_id = p.empresa_id and m.user_id = p.adicionado_por),
         p.criado_em
  from projeto_membros p join empresas e on e.id = p.empresa_id
  where p.user_id is null and auth.uid() is not null and lower(p.email) = lower(auth.jwt() ->> 'email')
  order by p.criado_em
$$;

-- Aceitar ou recusar um convite (p_id vazio = todos os desta pessoa). Recusar apaga o convite.
create or replace function public.responder_convite_projeto(p_id uuid, p_aceitar boolean default true) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; p record; em text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or em is null then raise exception 'sem sessão'; end if;
  for p in select * from projeto_membros x where x.user_id is null and lower(x.email) = em and (p_id is null or x.id = p_id) loop
    if not p_aceitar
       or exists (select 1 from projeto_membros x where x.empresa_id = p.empresa_id and x.ref = p.ref and x.user_id = auth.uid()) then
      delete from projeto_membros where id = p.id;
    else
      update projeto_membros set user_id = auth.uid(), aceite_em = now() where id = p.id;
    end if;
    n := n + 1;
  end loop;
  if p_id is not null and n = 0 then raise exception 'Este convite já não existe.'; end if;
  return n;
end $$;

revoke execute on function public.meus_convites_projeto(), public.responder_convite_projeto(uuid, boolean) from public, anon;
grant execute on function public.meus_convites_projeto(), public.responder_convite_projeto(uuid, boolean) to authenticated;
