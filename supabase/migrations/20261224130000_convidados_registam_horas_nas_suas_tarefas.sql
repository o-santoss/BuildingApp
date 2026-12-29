-- Convidados registam horas nas suas tarefas (24/12/2026, pedido da Beatriz).
-- Até aqui, quem é convidado num projeto não podia mudar o tempo gasto ("gastasH") de nenhuma tarefa.
-- Agora pode, mas só nas tarefas que são dele: as que criou, aquelas em que é o responsável
-- (o seu nome no projeto está em "responsavel" ou na lista "responsaveis") ou aquelas em que tem o cronómetro a contar.
-- Nas tarefas dos outros a regra fica como estava. O resto da função não muda.
create or replace function public.tocar_registo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dele boolean := false;
begin
  if current_setting('lpj.anonimizar', true) = '1' then return new; end if;
  if new.colecao = 'tarefas' and auth.uid() is not null and not public.eh_membro(new.empresa_id)
     and coalesce(nullif(new.dados ->> 'gastasH', ''), '0') <> coalesce(nullif(case when tg_op = 'UPDATE' then old.dados ->> 'gastasH' end, ''), '0') then
    if tg_op = 'INSERT' then
      dele := true;
    else
      dele := old.criado_por = auth.uid()
           or coalesce(old.dados -> 'cronoPor' ->> 'id', '') = auth.uid()::text;
    end if;
    dele := dele
         or coalesce(new.dados -> 'cronoPor' ->> 'id', '') = auth.uid()::text
         or public.responsavel_da_tarefa(new.empresa_id, new.obra_id, new.dados);
    if not dele then
      raise exception 'Os convidados só registam horas nas suas tarefas.';
    end if;
  end if;
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid();
    new.autor_nome := coalesce(
      (select coalesce(nullif(m.nome, ''), m.email) from membros m where m.empresa_id = new.empresa_id and m.user_id = auth.uid()),
      (select coalesce(nullif(p.nome, ''), p.email) from projeto_membros p where p.empresa_id = new.empresa_id and p.ref = new.obra_id and p.user_id = auth.uid() limit 1),
      auth.jwt() ->> 'email');
  else
    new.criado_por := old.criado_por; new.autor_nome := old.autor_nome;
  end if;
  new.atualizado_em := now(); new.atualizado_por := auth.uid(); return new;
end $$;

-- Um convidado também pode mudar as tarefas em que é o responsável, mesmo que tenha sido outra pessoa a criá-las
-- (estado, data, prioridade, tempo). Até aqui só mudava as que ele próprio criou. Só nas obras em que pode ver e
-- escrever tarefas; não pode passar a tarefa para outra obra nem tirar-se de responsável e continuar a mexer-lhe.
create or replace function public.responsavel_da_tarefa(e uuid, ob text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projeto_membros p
    where p.empresa_id = e and p.ref = ob and p.user_id = auth.uid()
      and exists (
        select 1 from (
          select d ->> 'responsavel' as n
          union all
          select jsonb_array_elements_text(case when jsonb_typeof(d -> 'responsaveis') = 'array' then d -> 'responsaveis' else '[]'::jsonb end)
        ) r
        where lower(trim(coalesce(r.n, ''))) <> ''
          and lower(trim(r.n)) in (lower(trim(coalesce(p.nome, ''))), lower(trim(coalesce(p.email, ''))))
      )
  )
$$;
drop policy if exists registos_alterar_tarefa_do_responsavel on public.registos;
create policy registos_alterar_tarefa_do_responsavel on public.registos for update to authenticated
  using (colecao = 'tarefas' and public.pode_ler_reg(empresa_id, colecao, obra_id) and public.pode_criar_reg(empresa_id, colecao, obra_id)
         and public.responsavel_da_tarefa(empresa_id, obra_id, dados))
  with check (colecao = 'tarefas' and public.pode_criar_reg(empresa_id, colecao, obra_id)
         and public.responsavel_da_tarefa(empresa_id, obra_id, dados));
