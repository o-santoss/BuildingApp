-- Responsável da obra sem custos e encarregado com a conversa interna (18/12/2026, decisões do Luís).
--
-- 1) O responsável de uma obra continua a ver a obra toda, MENOS os custos e as cotações. Passa a vê-los só
--    quando o administrador os liga para essa pessoa nessa obra (projeto_membros.ver / escrever). Só o
--    administrador pode fazer essa mudança: o responsável não a pode dar a si próprio.
-- 2) As cotações («cotacoes») passam a ser uma área do projeto, como os custos: seguem as permissões do papel.
-- 3) O encarregado passa a ler e escrever mensagens, mas SÓ as da conversa interna da equipa (canal «interno»).
--    Nunca vê a conversa com o cliente nem os anexos dela. Continua sem ver valores.
--    (O planeamento da equipa, «planos», já era visível para o encarregado.)

create or replace function public.pode_ler(e uuid, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_membro(e) and public.interno_permitido(e, c, false) and (not public.eh_encarregado(e)
    or c in ('config','obras','planos','presencas','equipas','fotos','diario','desenhos','tarefas','vistos','equipamentos','equiphoras','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos','mensagens'))
$$;

create or replace function public.pode_escrever(e uuid, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_membro(e) and public.interno_permitido(e, c, true)
    and (not public.eh_encarregado(e) or c in ('presencas','fotos','diario','tarefas','historico','vistos','equiphoras','reunioes','ocorrencias','materiais','mensagens'))
$$;

create or replace function public.padrao_ver(p text) returns text[] language sql immutable as $$
  select case p
    when 'cliente' then array['obras','projetos','autos','aprovacoes','parcelas','fotos','desenhos','documentos','docs','atas','etapas','mensagens','propostas','pedidos','escolhas','reunioes','fichas','media3d']
    when 'fiscalizacao' then array['obras','projetos','desenhos','vistos','tarefas','diario','fotos','atas','etapas','prazos','documentos','docs','mensagens','planos','autos','aprovacoes','reunioes','ocorrencias','fichas','mapas','media3d','modelos']
    when 'encarregado' then array['obras','planos','presencas','fotos','diario','desenhos','tarefas','vistos','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos','mensagens']
    else array['obras','projetos','desenhos','vistos','tarefas','diario','fotos','atas','etapas','prazos','documentos','docs','mensagens','planos','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos']
  end
$$;

create or replace function public.padrao_escrever(p text) returns text[] language sql immutable as $$
  select case p
    when 'cliente' then array['aprovacoes','mensagens','escolhas']
    when 'fiscalizacao' then array['desenhos','vistos','tarefas','diario','fotos','atas','documentos','docs','mensagens','aprovacoes','reunioes','ocorrencias','fichas']
    when 'encarregado' then array['fotos','diario','tarefas','vistos','reunioes','ocorrencias','materiais','mensagens']
    else array['desenhos','vistos','tarefas','diario','fotos','atas','documentos','docs','mensagens','reunioes','fichas','mapas','media3d','modelos']
  end
$$;

create or replace function public.colecoes_projeto() returns text[] language sql immutable as $$
  select array['desenhos','tarefas','diario','fotos','atas','documentos','docs','mensagens','planos','etapas','prazos',
               'orcamentos','propostas','pedidos','autos','aprovacoes','parcelas','tma','custos','cotacoes']
$$;

create or replace function public.interno_lista(e uuid, p_ref text, escrita boolean) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare m projeto_membros; emp text[]; lista text[];
begin
  select * into m from projeto_membros x where x.empresa_id = e and x.ref = p_ref and x.user_id = auth.uid() and x.interno limit 1;
  if not found then return null; end if;
  if m.papel = 'responsavel' then
    -- o responsável vê a obra toda, menos os custos e as cotações; esses só se o administrador os ligar para ele
    return array(select x from unnest(public.colecoes_projeto()) x
                 where x not in ('custos', 'cotacoes')
                    or x = any(coalesce(case when escrita then m.escrever else m.ver end, array[]::text[])));
  end if;
  select case when escrita then pp.escrever else pp.ver end into emp from papeis_permissoes pp where pp.empresa_id = e and pp.papel = m.papel;
  lista := coalesce(case when escrita then m.escrever else m.ver end, emp, public.padrao_interno(m.papel, escrita));
  if m.papel = 'encarregado' then
    lista := array(select x from unnest(lista) x where not (x = any(public.colecoes_valores())));
  end if;
  return lista;
end $$;

-- Uma mensagem vê-se se não for da conversa com o cliente, ou se a pessoa não for encarregado
-- (da empresa ou deste projeto, funcionário ou convidado).
create or replace function public.mensagem_visivel(e uuid, c text, ob text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select c <> 'mensagens' or coalesce(d ->> 'canal', 'cliente') = 'interno'
    or not (public.eh_encarregado(e) or public.encarregado_no_projeto(e, ob))
$$;
grant execute on function public.mensagem_visivel(uuid, text, text, jsonb) to authenticated;

drop policy if exists registos_ler on public.registos;
create policy registos_ler on public.registos for select to authenticated
  using (public.pode_ler_reg(empresa_id, colecao, obra_id) and public.mensagem_visivel(empresa_id, colecao, obra_id, dados));
drop policy if exists registos_criar on public.registos;
create policy registos_criar on public.registos for insert to authenticated
  with check (public.pode_criar_reg(empresa_id, colecao, obra_id) and public.mensagem_visivel(empresa_id, colecao, obra_id, dados));
drop policy if exists registos_alterar on public.registos;
create policy registos_alterar on public.registos for update to authenticated
  using (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por) and public.mensagem_visivel(empresa_id, colecao, obra_id, dados))
  with check (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por) and public.mensagem_visivel(empresa_id, colecao, obra_id, dados));
drop policy if exists registos_apagar on public.registos;
create policy registos_apagar on public.registos for delete to authenticated
  using (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por) and public.mensagem_visivel(empresa_id, colecao, obra_id, dados));

create or replace function public.pode_ver_anexo(p_nome text, p_dono uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare e uuid;
begin
  begin e := ((storage.foldername(p_nome))[1])::uuid; exception when others then return false; end;
  if not (public.eh_membro(e) or public.convidado_em(e)) then return false; end if;
  if public.eh_admin(e) or p_dono = auth.uid() then return true; end if;
  return exists (select 1 from registos r where r.empresa_id = e and public.pode_ler_reg(e, r.colecao, r.obra_id) and public.mensagem_visivel(e, r.colecao, r.obra_id, r.dados)
                 and position(('"' || p_nome || '"') in r.dados::text) > 0);
end $$;

-- Só o administrador da empresa muda o que o responsável vê (para ele não se dar os custos a si próprio).
create or replace function public.responsavel_so_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.eh_admin(new.empresa_id) then return new; end if;
  if new.papel = 'responsavel' and (
       (tg_op = 'INSERT' and (new.ver is not null or new.escrever is not null))
    or (tg_op = 'UPDATE' and (new.ver is distinct from old.ver or new.escrever is distinct from old.escrever))) then
    raise exception 'Só o administrador da empresa muda o que o responsável da obra vê.';
  end if;
  return new;
end $$;
drop trigger if exists projeto_membros_responsavel on public.projeto_membros;
create trigger projeto_membros_responsavel before insert or update on public.projeto_membros
  for each row execute function public.responsavel_so_admin();
