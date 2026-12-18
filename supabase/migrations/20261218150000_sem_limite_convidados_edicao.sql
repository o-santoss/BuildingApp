-- Sem limite de convidados com edição (pedido do Afonso, 18/12/2026).
-- Antes: no máximo 3 convidados com edição por projeto; o 4.º entrava só a ler e ficava à espera do administrador.
-- Agora: qualquer número de convidados pode ter as mesmas permissões. Fica só a regra do responsável.

create or replace function public.projeto_membros_validar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.papel = 'responsavel' and (not new.interno or new.user_id is null
     or not exists (select 1 from membros m where m.empresa_id = new.empresa_id and m.user_id = new.user_id and m.perfil <> 'cliente')) then
    raise exception 'O responsável do projeto tem de ser uma pessoa da empresa.';
  end if;
  if new.email is not null then new.email := lower(trim(new.email)); end if;
  -- um pedido antigo que passou a editar deixa de estar pendente
  if new.aprovacao = 'pendente' and public.convidado_edita(new.papel, new.escrever) then
    new.aprovacao := null; new.escrever_pedido := null;
  end if;
  return new;
end $$;

-- Os convites que estavam à espera por causa do limite recebem a edição que pediram.
update public.projeto_membros
   set escrever = escrever_pedido, escrever_pedido = null, aprovacao = 'aprovada'
 where aprovacao = 'pendente';
