-- Apagar a conta (17/12/2026): quem é a única pessoa da sua empresa não conseguia apagar a conta.
-- Ao apagar a empresa, os membros saem em cascata e o registo automático tentava escrever «removido»
-- no registo de acessos dessa empresa, que já não existe (erro acessos_empresa_id_fkey).
-- Agora, se a empresa já foi apagada, não se regista a saída (a empresa e o seu registo de acessos vão juntos).
create or replace function public.reg_membros() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('lpj.anonimizar', true) = '1' then return coalesce(new, old); end if;
  if tg_table_name = 'convites' and tg_op = 'INSERT' then
    insert into acessos (empresa_id, user_id, email, evento, detalhe) values (new.empresa_id, auth.uid(), auth.jwt() ->> 'email', 'convite', new.email || ' como ' || new.perfil);
  elsif tg_table_name = 'membros' and tg_op = 'UPDATE' and (new.perfil is distinct from old.perfil or new.papel is distinct from old.papel) then
    insert into acessos (empresa_id, user_id, email, evento, detalhe) values (new.empresa_id, auth.uid(), auth.jwt() ->> 'email', 'perfil_alterado', coalesce(new.email,'') || ': ' || new.perfil || ' / ' || new.papel);
  elsif tg_table_name = 'membros' and tg_op = 'DELETE' and exists (select 1 from empresas where id = old.empresa_id) then
    insert into acessos (empresa_id, user_id, email, evento, detalhe) values (old.empresa_id, auth.uid(), auth.jwt() ->> 'email', 'removido', coalesce(old.email,''));
  end if;
  return coalesce(new, old);
end $$;
