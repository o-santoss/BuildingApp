-- O meu perfil (17/12/2026): cada pessoa muda o seu próprio nome, e os colegas passam a vê-lo
-- (lista de utilizadores e convidados dos projetos). Só mexe no nome das linhas da própria pessoa:
-- não muda perfil, papel, ativo nem qualquer regra de acesso.
create or replace function public.mudar_meu_nome(p_nome text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := nullif(btrim(coalesce(p_nome, '')), '');
begin
  if auth.uid() is null then raise exception 'sem sessão'; end if;
  if n is null then raise exception 'nome vazio'; end if;
  n := left(n, 120);
  update membros set nome = n where user_id = auth.uid() and nome is distinct from n;
  update projeto_membros set nome = n where user_id = auth.uid() and nome is distinct from n;
end $$;
revoke execute on function public.mudar_meu_nome(text) from public;
grant execute on function public.mudar_meu_nome(text) to authenticated;
