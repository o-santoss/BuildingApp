-- Novas fases da obra (18/12/2026): cotações de fornecedores e resposta do dono de obra à proposta.
--
-- 1) «cotacoes»: pedidos de cotação a vários fornecedores, por obra. Têm preços, por isso entram nas coleções
--    com valores: o encarregado nunca as vê, mesmo que o responsável do projeto o permita. Quem tem a área
--    «custos» da empresa passa a vê-las (e a editá-las, se tiver edição). Os convidados não as veem
--    (não estão no padrão de nenhum papel).
-- 2) O dono de obra pode responder à proposta da obra na área dele (aceitar ou pedir alterações). Fica como
--    registo de prova em «aprovacoes», com tipo «proposta», e só é aceite quando a obra tem uma proposta enviada
--    e ainda não foi adjudicada. A regra dos autos fica igual.
--
-- O resto das novidades (primeiro contacto, cronograma, garantia, autos de subempreiteiro, autoliquidação do IVA)
-- usa coleções que já existem (obras, etapas, ocorrencias, custos) e não precisa de mexer na base de dados.

create or replace function public.colecoes_valores() returns text[] language sql immutable as $$
  select array['orcamentos','autos','custos','tma','parcelas','comissoes','propostas','pedidos','fases','partes','aprovacoes','equipcustos','cotacoes']
$$;

create or replace function public.colecoes_da_area(a text, escrita boolean) returns text[] language sql immutable as $$
  select case a
    when 'fat' then array['autos','aprovacoes','parcelas','tma'] || case when escrita then array[]::text[] else array['obras','projetos','clientes'] end
    when 'custos' then array['custos','despesas','taxas','comissoes','fases','partes','cotacoes'] || case when escrita then array[]::text[] else array['obras','projetos','fornecedores','subempreiteiros'] end
    when 'cad' then array['clientes','fornecedores','subempreiteiros']
    when 'pess' then array['trabalhadores','equipas','recursos','colaboradores']
    when 'precos' then array['artigostipo']
    else array[]::text[] end
$$;

create or replace function public.provas_guardar() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record; ult text;
begin
  if tg_op in ('INSERT', 'UPDATE') and coalesce(new.dados ->> 'exemplo', '') not in ('', 'false') then
    raise exception 'Os dados de exemplo só existem no modo de demonstração e não podem entrar nas contas reais.';
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.colecao = 'autos'
     and coalesce(new.dados ->> 'estado', '') in ('aprovado', 'faturado')
     and (tg_op = 'INSERT' or coalesce(old.dados ->> 'estado', '') not in ('aprovado', 'faturado'))
     and coalesce(current_setting('lpj.anonimizar', true), '') <> '1' then
    select r.dados ->> 'decisao' into ult from registos r
      where r.empresa_id = new.empresa_id and r.colecao = 'aprovacoes' and r.dados ->> 'autoId' = new.id
      order by r.dados ->> 'em' desc limit 1;
    if coalesce(ult, '') <> 'aprovado' then
      raise exception 'Este auto não tem a aprovação do dono de obra ou da fiscalização registada. Registe a aprovação antes de o aprovar ou faturar.';
    end if;
  end if;
  if tg_op = 'INSERT' then
    if new.colecao not in ('vistos', 'aprovacoes') then return new; end if;
    select nome, email, perfil, true as interno into m from membros where empresa_id = new.empresa_id and user_id = auth.uid() and perfil <> 'cliente';
    if not found then
      -- convidado do projeto: o nome e o papel vêm do projeto
      select p.nome, coalesce(p.email, auth.jwt() ->> 'email') as email, p.papel as perfil, false as interno into m
        from projeto_membros p where p.empresa_id = new.empresa_id and p.ref = new.obra_id and p.user_id = auth.uid() limit 1;
    end if;
    if new.colecao = 'aprovacoes' and auth.uid() is not null and not coalesce(m.interno, false) then
      -- convidados só aprovam ou devolvem, como a entidade que são no projeto, autos enviados deste projeto
      if coalesce(m.perfil, '') not in ('cliente', 'fiscalizacao') then
        raise exception 'Só o dono de obra ou a fiscalização aprovam ou devolvem autos.';
      end if;
      if coalesce(new.dados ->> 'decisao', '') not in ('aprovado', 'devolvido') then
        raise exception 'Um convidado só pode aprovar ou devolver um auto.';
      end if;
      if coalesce(new.dados ->> 'tipo', '') = 'proposta' then
        -- resposta à proposta da obra (18/12/2026): só o dono de obra, e só com uma proposta enviada e ainda por adjudicar
        if coalesce(m.perfil, '') <> 'cliente' then
          raise exception 'Só o dono de obra responde à proposta.';
        end if;
        if not exists (select 1 from registos r where r.empresa_id = new.empresa_id and r.colecao = 'obras' and r.id = new.obra_id
                       and coalesce(r.dados ->> 'propostaEnviada', '') <> '' and r.dados ->> 'estado' in ('contacto', 'proposta')) then
          raise exception 'Esta obra não tem uma proposta à espera de resposta.';
        end if;
      elsif not exists (select 1 from registos r where r.empresa_id = new.empresa_id and r.colecao = 'autos' and r.id = new.dados ->> 'autoId'
                     and r.obra_id = new.obra_id and r.dados ->> 'estado' = 'enviado') then
        raise exception 'Este auto não está à espera de aprovação neste projeto.';
      end if;
      new.dados := new.dados || jsonb_build_object('entidade', case m.perfil when 'cliente' then 'dono' else 'fisc' end,
        'nome', coalesce(nullif(m.nome, ''), m.email), 'meio', 'portal', 'dataAprov', to_char(now() at time zone 'utc', 'YYYY-MM-DD'));
    end if;
    new.dados := coalesce(new.dados, '{}'::jsonb)
      || jsonb_build_object('emAparelho', new.dados -> 'em')
      || jsonb_build_object('userId', auth.uid(), 'perfil', m.perfil,
                            'em', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
    if new.colecao = 'vistos' then
      new.dados := new.dados || jsonb_build_object('nome', coalesce(nullif(m.nome, ''), m.email, auth.jwt() ->> 'email', 'Desconhecido'));
    else
      new.dados := new.dados || jsonb_build_object('registadoPor', coalesce(nullif(m.nome, ''), m.email, auth.jwt() ->> 'email', 'Desconhecido'));
    end if;
    return new;
  end if;
  if old.colecao in ('vistos', 'aprovacoes')
     and coalesce(current_setting('lpj.anonimizar', true), '') <> '1'
     and exists (select 1 from empresas where id = old.empresa_id) then
    raise exception 'Os registos de prova (vistos nos desenhos e aprovações de autos) não se alteram nem se apagam.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
