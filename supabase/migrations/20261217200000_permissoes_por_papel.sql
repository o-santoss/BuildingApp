-- Permissões por papel (17/12/2026): cada papel (gestor de projeto, construtor, arquiteto, engenheiro, encarregado…)
-- tem permissões predefinidas para os funcionários da empresa, e o administrador pode mudá-las:
--   1. para toda a empresa, papel a papel (tabela papeis_permissoes, em Admin › Permissões);
--   2. para uma pessoa num projeto (projeto_membros.ver / escrever, em «Pessoas e convites» › «O que vê»).
-- Vale para as áreas de um projeto (colecoes_projeto). O administrador e o responsável do projeto têm tudo.
-- O encarregado nunca vê nem escreve valores, mesmo que se marque. Os convidados de fora continuam como estavam
-- (padrão do papel ou o que o responsável escolheu para eles).

create table if not exists public.papeis_permissoes (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  papel text not null check (papel in ('pm','construtor','arquiteto','engenheiro','fiscalizacao','encarregado','outro')),
  ver text[] not null,
  escrever text[] not null,
  atualizado_em timestamptz not null default now(),
  primary key (empresa_id, papel)
);
alter table public.papeis_permissoes enable row level security;
drop policy if exists papeis_permissoes_ler on public.papeis_permissoes;
create policy papeis_permissoes_ler on public.papeis_permissoes for select to authenticated using (public.eh_membro(empresa_id));
drop policy if exists papeis_permissoes_gerir on public.papeis_permissoes;
create policy papeis_permissoes_gerir on public.papeis_permissoes for all to authenticated
  using (public.eh_admin(empresa_id)) with check (public.eh_admin(empresa_id));
grant select, insert, update, delete on public.papeis_permissoes to authenticated;

-- Áreas de um projeto que se podem dar ou tirar (as mesmas de «O que vê»).
create or replace function public.colecoes_projeto() returns text[] language sql immutable as $$
  select array['desenhos','tarefas','diario','fotos','atas','documentos','docs','mensagens','planos','etapas','prazos',
               'orcamentos','propostas','pedidos','autos','aprovacoes','parcelas','tma','custos']
$$;
-- Padrão de cada papel para os funcionários da empresa.
create or replace function public.padrao_interno(p text, escrita boolean) returns text[] language sql immutable as $$
  select case
    when p in ('pm', 'construtor') then public.colecoes_projeto()
    when p = 'engenheiro' then case when escrita then public.padrao_escrever(p) || array['autos']
                                    else public.padrao_ver(p) || array['orcamentos','propostas','pedidos','autos','aprovacoes'] end
    when escrita then public.padrao_escrever(p)
    else public.padrao_ver(p)
  end
$$;
-- O que este funcionário vê (ou escreve) neste projeto; null se não está no projeto.
create or replace function public.interno_lista(e uuid, p_ref text, escrita boolean) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare m projeto_membros; emp text[]; lista text[];
begin
  select * into m from projeto_membros x where x.empresa_id = e and x.ref = p_ref and x.user_id = auth.uid() and x.interno limit 1;
  if not found then return null; end if;
  if m.papel = 'responsavel' then return public.colecoes_projeto(); end if;
  select case when escrita then pp.escrever else pp.ver end into emp from papeis_permissoes pp where pp.empresa_id = e and pp.papel = m.papel;
  lista := coalesce(case when escrita then m.escrever else m.ver end, emp, public.padrao_interno(m.papel, escrita));
  if m.papel = 'encarregado' then
    lista := array(select x from unnest(lista) x where not (x = any(public.colecoes_valores())));
  end if;
  return lista;
end $$;
create or replace function public.interno_pode(e uuid, c text, ob text, escrita boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin(e) or ob is null or not (c = any(public.colecoes_projeto()))
    or coalesce(c = any(public.interno_lista(e, ob, escrita)), true)
$$;

-- As regras únicas de ler e criar registos passam a contar com o papel no projeto (só funcionários).
create or replace function public.pode_ler_reg(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(e)
    then public.pode_ler(e, c) and (public.na_obra(e, ob) or public.projeto_novo(e, c, ob))
         and not (c = any(public.colecoes_valores()) and public.encarregado_no_projeto(e, ob))
         and public.interno_pode(e, c, ob, false)
    else public.convidado_pode(e, c, ob, false) end
$$;
create or replace function public.pode_criar_reg(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(e)
    then public.pode_escrever(e, c) and not (c = any(public.colecoes_valores()) and public.encarregado_no_projeto(e, ob))
         and (public.na_obra(e, ob) or public.projeto_novo(e, c, ob))
         and public.interno_pode(e, c, ob, true)
    else c not in ('obras', 'projetos') and public.convidado_pode(e, c, ob, true) end
$$;
