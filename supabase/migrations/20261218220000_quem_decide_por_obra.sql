-- «Quem decide» em cada obra (18/12/2026, decisão do Luís): o administrador ou o responsável da obra pode
-- entregar a uma pessoa três decisões. Ficam guardadas na própria obra, em dados -> 'decide':
--   {"tma": "<user_id>", "desenhos": "<user_id>", "autos": "<user_id>"}
--   tma       quem aprova os trabalhos a mais em nome da empresa
--   desenhos  quem publica uma revisão para obra (passa a «aprovado»)
--   autos     quem valida ou devolve os autos (fiscalização)
-- Sem nome escolhido, fica tudo como estava. O administrador decide sempre. O dono de obra continua a aprovar
-- na área dele o que é dele (trabalhos a mais e autos). «Ver cotações» não é aqui: segue as permissões da
-- pessoa na obra (projeto_membros.ver), que a base de dados já garante.
create or replace function public.decisoes_delegadas() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb; quem text; chave text;
begin
  if auth.uid() is null or public.eh_admin(new.empresa_id) then return new; end if;
  -- só o administrador ou o responsável da obra muda quem decide
  if new.colecao = 'obras' then
    if (tg_op = 'INSERT' and new.dados -> 'decide' is not null)
       or (tg_op = 'UPDATE' and (new.dados -> 'decide') is distinct from (old.dados -> 'decide')) then
      if not public.gere_projeto(new.empresa_id, new.id) then
        raise exception 'Só o administrador ou o responsável da obra muda quem decide.';
      end if;
    end if;
    return new;
  end if;
  if new.colecao in ('tma', 'desenhos') and coalesce(new.dados ->> 'estado', '') = 'aprovado'
     and (tg_op = 'INSERT' or coalesce(old.dados ->> 'estado', '') <> 'aprovado') then
    chave := new.colecao;
  elsif new.colecao = 'aprovacoes' and tg_op = 'INSERT' and coalesce(new.dados ->> 'autoId', '') <> '' then
    chave := 'autos';
  else
    return new;
  end if;
  select r.dados -> 'decide' into d from registos r where r.empresa_id = new.empresa_id and r.colecao = 'obras' and r.id = new.obra_id;
  quem := coalesce(d ->> chave, '');
  if quem = '' or quem = auth.uid()::text then return new; end if;
  if chave in ('tma', 'autos') and exists (select 1 from projeto_membros m where m.empresa_id = new.empresa_id and m.ref = new.obra_id
                                           and m.user_id = auth.uid() and m.papel = 'cliente') then
    return new;
  end if;
  raise exception 'Nesta obra, esta decisão foi entregue a outra pessoa.';
end $$;
drop trigger if exists registos_decisoes on public.registos;
create trigger registos_decisoes before insert or update on public.registos
  for each row execute function public.decisoes_delegadas();
