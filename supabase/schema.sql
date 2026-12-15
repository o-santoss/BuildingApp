-- LPJ Construction Desk · base de dados na cloud (Supabase)
-- Fase 1: contas reais, empresas separadas, perfis, dados e anexos na cloud.
-- Correr uma vez no SQL Editor do projeto Supabase.

create extension if not exists pgcrypto;

-- ---------- empresas e pessoas ----------
create table if not exists public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  nif text,
  plano text not null default 'fundador',
  ia_quota_mensal integer not null default 0,          -- pedidos de IA incluídos por mês (fase 3)
  ia_ao_esgotar text not null default 'parar' check (ia_ao_esgotar in ('parar','continuar')),
  ia_teto_mensal_eur numeric(10,2) not null default 0, -- teto do uso extra
  criado_em timestamptz not null default now()
);

create table if not exists public.membros (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  nome text,
  perfil text not null default 'construtor'
    check (perfil in ('admin','construtor','pm','arquiteto','engenheiro','encarregado','cliente')),
  papel text not null default 'membro' check (papel in ('admin','membro')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, user_id)
);

create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  email text not null,
  nome text,
  perfil text not null default 'construtor'
    check (perfil in ('admin','construtor','pm','arquiteto','engenheiro','encarregado','cliente')),
  papel text not null default 'membro' check (papel in ('admin','membro')),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  aceite_em timestamptz
);
create unique index if not exists convites_pendentes on public.convites (empresa_id, lower(email)) where aceite_em is null;

-- Se a base de dados já existia antes do perfil encarregado (pode correr-se mais do que uma vez):
alter table public.membros drop constraint if exists membros_perfil_check;
alter table public.membros add constraint membros_perfil_check check (perfil in ('admin','construtor','pm','arquiteto','engenheiro','encarregado','cliente'));
alter table public.convites drop constraint if exists convites_perfil_check;
alter table public.convites add constraint convites_perfil_check check (perfil in ('admin','construtor','pm','arquiteto','engenheiro','encarregado','cliente'));

-- ---------- dados da app ----------
-- Cada registo da app (obra, orçamento, auto, fatura, fotografia…) é uma linha.
-- "colecao" é o tipo de registo e "dados" o conteúdo; "obra_id" serve para partilhar por obra nas fases 3 e 4.
create table if not exists public.registos (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  colecao text not null,
  id text not null,
  obra_id text,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid(),
  primary key (empresa_id, colecao, id)
);
create index if not exists registos_obra on public.registos (empresa_id, obra_id);

-- ---------- registos de prova: vistos nos desenhos e decisões sobre autos ----------
-- "vistos": quem viu cada revisão aprovada de um desenho.
-- "aprovacoes": cada decisão sobre um auto (aprovado, devolvido ou aprovação anulada), com quem aprovou
--   (dono de obra ou fiscalização), a data da aprovação e quem a registou na app.
-- A base de dados escreve por cima quem registou (utilizador, nome e perfil da ficha de membro) e a data e hora do servidor,
-- para não depender do relógio nem do que o telemóvel envia. A hora do aparelho fica em "emAparelho".
-- Estes registos não se alteram nem se apagam, nem pelo administrador. Só desaparecem se a empresa for apagada.
-- Um auto só fica aprovado ou faturado se a última decisão registada para ele for "aprovado". Sem exceções.
-- Dados de exemplo: só existem no modo de demonstração (guardado no browser). A base de dados das contas reais recusa-os.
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
      if not exists (select 1 from registos r where r.empresa_id = new.empresa_id and r.colecao = 'autos' and r.id = new.dados ->> 'autoId'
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
drop trigger if exists registos_vistos on public.registos;
drop function if exists public.vistos_guardar();
drop trigger if exists registos_provas on public.registos;
create trigger registos_provas before insert or update or delete on public.registos
  for each row execute function public.provas_guardar();

-- ---------- projetos: quem entra em cada um e com que papel ----------
-- Um "projeto" é uma obra ou um projeto de arquitetura. "ref" é o id da obra ou do projeto (o mesmo valor de registos.obra_id).
-- Quem cria o projeto fica responsável: junta o cliente e convida outras pessoas.
-- interno = pessoa da empresa dona do projeto. Os convidados (interno = false) podem ser de outra empresa ou de nenhuma:
-- não pagam e só põem a sua própria informação.
-- "ver" e "escrever" vazios = o padrão do papel; o responsável pode mudá-los em cada projeto.
create table if not exists public.projeto_membros (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  ref text not null,
  user_id uuid references auth.users(id) on delete cascade,  -- vazio enquanto o convite não for aceite
  email text,
  nome text,
  papel text not null check (papel in ('responsavel','cliente','arquiteto','engenheiro','construtor','fiscalizacao','pm','encarregado','outro')),
  interno boolean not null default false,
  ver text[],
  escrever text[],
  adicionado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  aceite_em timestamptz
);
alter table public.projeto_membros add column if not exists escrever_pedido text[];
alter table public.projeto_membros add column if not exists aprovacao text check (aprovacao in ('pendente', 'aprovada', 'recusada'));
create unique index if not exists projeto_membros_pessoa on public.projeto_membros (empresa_id, ref, user_id) where user_id is not null;
create unique index if not exists projeto_membros_convite on public.projeto_membros (empresa_id, ref, lower(email)) where user_id is null;
create index if not exists projeto_membros_user on public.projeto_membros (user_id);
create index if not exists projeto_membros_email on public.projeto_membros (lower(email)) where user_id is null;

-- Quem estava atribuído a obras na versão anterior passa para aqui (pode correr-se mais do que uma vez).
do $$ begin
  if to_regclass('public.obra_membros') is not null
     and (select relkind from pg_class where oid = to_regclass('public.obra_membros')) = 'r' then
    insert into public.projeto_membros (empresa_id, ref, user_id, papel, interno, criado_em, aceite_em)
      select o.empresa_id, o.obra_id, o.user_id,
             case when o.perfil in ('cliente','arquiteto','engenheiro','construtor','pm','encarregado') then o.perfil else 'outro' end,
             o.perfil <> 'cliente', o.criado_em, o.criado_em
      from public.obra_membros o
      on conflict do nothing;
    drop table public.obra_membros;
  end if;
end $$;

-- Autor de cada registo: fica para sempre, mesmo que a pessoa saia do projeto.
alter table public.registos add column if not exists criado_por uuid default auth.uid();
alter table public.registos add column if not exists autor_nome text;

-- ---------- plano da empresa (subscrição) ----------
-- Paga-se por empresa, pelo número de projetos ativos e de utilizadores internos. Os convidados não contam.
-- Cada empresa nova começa no período experimental (30 dias, editável no catálogo). Quando acaba, ou sem plano,
-- a empresa continua a existir e as suas pessoas podem trabalhar como convidadas noutros projetos, mas não cria projetos próprios.
-- Os limites vêm do catálogo "planos"; limite_projetos e limite_internos na empresa, quando preenchidos, sobrepõem-se ao catálogo
-- (para um acordo especial). Planos fora do catálogo (ex.: fundador) não têm limites.
-- Só a LPJ Sports muda o plano de uma empresa (administradores da app, ou a chave de serviço).
alter table public.empresas add column if not exists limite_projetos integer;
alter table public.empresas add column if not exists limite_internos integer;
alter table public.empresas alter column plano set default 'experimental';
alter table public.empresas add column if not exists experimental_ate timestamptz;

-- Administradores da app (LPJ Sports): editam o catálogo de planos e atribuem planos às empresas.
create table if not exists public.admins_app (
  user_id uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);
-- Catálogo de planos. Preços e limites provisórios, editáveis pelo administrador da app.
-- Limite vazio = sem limite. "dias" só se usa no período experimental.
create table if not exists public.planos (
  id text primary key,
  nome text not null,
  preco_mensal numeric(10,2),
  limite_projetos integer,
  limite_internos integer,
  dias integer,
  ordem integer not null default 0,
  atualizado_em timestamptz not null default now()
);
insert into public.planos (id, nome, preco_mensal, limite_projetos, limite_internos, dias, ordem) values
  ('experimental', 'Período experimental', 0, 5, 3, 30, 1),
  ('base', 'Base', 150, 5, 3, null, 2),
  ('pro', 'Pro', 250, 15, 10, null, 3)
on conflict (id) do nothing;

-- Uso da IA própria, medido por empresa e utilizador (a IA entra na fase 3; a tabela fica pronta já).
create table if not exists public.ia_uso (
  id bigserial primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  tipo text not null,           -- ler_fatura, ata, relatorio, pergunta…
  modelo text,
  tokens_entrada integer not null default 0,
  tokens_saida integer not null default 0,
  custo_eur numeric(10,4) not null default 0,
  criado_em timestamptz not null default now()
);
create index if not exists ia_uso_mes on public.ia_uso (empresa_id, criado_em);

-- ---------- funções de apoio ----------
-- Membro interno da empresa (o perfil cliente não lê os dados internos; terá o portal na fase 4).
create or replace function public.eh_membro(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo and m.perfil <> 'cliente')
$$;
create or replace function public.eh_admin(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo and m.papel = 'admin')
$$;
-- Encarregado: no estaleiro só lê o que a Obra do dia precisa e só escreve presenças, fotografias e diário.
-- Não lê orçamentos, custos, faturas, propostas, mensagens com o cliente nem o histórico.
create or replace function public.eh_encarregado(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo and m.perfil = 'encarregado' and m.papel <> 'admin')
$$;
create or replace function public.pode_ler(e uuid, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_membro(e) and (not public.eh_encarregado(e)
    or c in ('config','obras','planos','presencas','equipas','fotos','diario','desenhos','tarefas','vistos','equipamentos','equiphoras','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos'))
$$;
-- Toda a gente da empresa, exceto o administrador, fica limitada aos projetos (obras e projetos de arquitetura) em que está.
create or replace function public.restrito(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not public.eh_admin(e)
$$;
create or replace function public.na_obra(e uuid, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select ob is null or not public.restrito(e)
    or exists (select 1 from projeto_membros o where o.empresa_id = e and o.ref = ob and o.user_id = auth.uid())
$$;
-- Equipa sem dados salariais: o encarregado vê o nome e a categoria dos trabalhadores, nunca o custo por hora.
create or replace function public.equipa_basica(p_empresa uuid) returns table (id text, dados jsonb)
language sql stable security definer set search_path = public as $$
  select r.id, jsonb_strip_nulls(jsonb_build_object('id', r.id, 'nome', r.dados -> 'nome', 'categoria', r.dados -> 'categoria', 'ativo', r.dados -> 'ativo'))
  from registos r where r.empresa_id = p_empresa and r.colecao = 'trabalhadores' and public.eh_membro(p_empresa)
$$;
-- Um anexo vê-se se a pessoa pode ler um registo que o usa (ou se foi ela que o carregou); o administrador vê todos. Vale também para convidados.
create or replace function public.pode_ver_anexo(p_nome text, p_dono uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare e uuid;
begin
  begin e := ((storage.foldername(p_nome))[1])::uuid; exception when others then return false; end;
  if not (public.eh_membro(e) or public.convidado_em(e)) then return false; end if;
  if public.eh_admin(e) or p_dono = auth.uid() then return true; end if;
  return exists (select 1 from registos r where r.empresa_id = e and public.pode_ler_reg(e, r.colecao, r.obra_id)
                 and position(('"' || p_nome || '"') in r.dados::text) > 0);
end $$;
create or replace function public.pode_escrever(e uuid, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_membro(e) and (not public.eh_encarregado(e) or c in ('presencas','fotos','diario','tarefas','historico','vistos','equiphoras','reunioes','ocorrencias','materiais'))
$$;
create or replace function public.pertence(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo)
$$;

-- ---------- papéis por projeto ----------
-- Coleções com valores (preços, custos, faturação, honorários). O encarregado nunca as vê, mesmo que o responsável o permita.
create or replace function public.colecoes_valores() returns text[] language sql immutable as $$
  select array['orcamentos','autos','custos','tma','parcelas','comissoes','propostas','pedidos','fases','partes','aprovacoes','equipcustos']
$$;
-- Dados internos da empresa: nunca para convidados.
create or replace function public.colecoes_internas() returns text[] language sql immutable as $$
  select array['config','clientes','fornecedores','subempreiteiros','trabalhadores','equipas','recursos','artigostipo','colaboradores','despesas','taxas','historico','equipamentos','equipcustos','equiphoras']
$$;
-- O que cada papel vê e escreve por omissão num projeto onde é convidado (o responsável pode mudar em cada projeto).
create or replace function public.padrao_ver(p text) returns text[] language sql immutable as $$
  select case p
    when 'cliente' then array['obras','projetos','autos','aprovacoes','parcelas','fotos','desenhos','documentos','docs','atas','etapas','mensagens','propostas','pedidos','escolhas','reunioes','fichas','media3d']
    when 'fiscalizacao' then array['obras','projetos','desenhos','vistos','tarefas','diario','fotos','atas','etapas','prazos','documentos','docs','mensagens','planos','autos','aprovacoes','reunioes','ocorrencias','fichas','mapas','media3d','modelos']
    when 'encarregado' then array['obras','planos','presencas','fotos','diario','desenhos','tarefas','vistos','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos']
    else array['obras','projetos','desenhos','vistos','tarefas','diario','fotos','atas','etapas','prazos','documentos','docs','mensagens','planos','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos']
  end
$$;
create or replace function public.padrao_escrever(p text) returns text[] language sql immutable as $$
  select case p
    when 'cliente' then array['aprovacoes','mensagens','escolhas']
    when 'fiscalizacao' then array['desenhos','vistos','tarefas','diario','fotos','atas','documentos','docs','mensagens','aprovacoes','reunioes','ocorrencias','fichas']
    when 'encarregado' then array['fotos','diario','tarefas','vistos','reunioes','ocorrencias','materiais']
    else array['desenhos','vistos','tarefas','diario','fotos','atas','documentos','docs','mensagens','reunioes','fichas','mapas','media3d','modelos']
  end
$$;
-- Este convidado pode editar (escrever mais do que o "visto" nos desenhos)?
create or replace function public.convidado_edita(papel text, escrever text[]) returns boolean language sql immutable as $$
  select coalesce(array_length(array_remove(coalesce(escrever, public.padrao_escrever(papel)), 'vistos'), 1), 0) > 0
$$;
-- A pessoa está neste projeto (como interna ou convidada)?
create or replace function public.no_projeto(e uuid, p_ref text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from projeto_membros m where m.empresa_id = e and m.ref = p_ref and m.user_id = auth.uid())
$$;
-- Pode gerir as pessoas e as permissões do projeto: o administrador da empresa ou o responsável do projeto.
create or replace function public.gere_projeto(e uuid, p_ref text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin(e) or exists (select 1 from projeto_membros m where m.empresa_id = e and m.ref = p_ref and m.user_id = auth.uid() and m.papel = 'responsavel' and m.interno)
$$;
-- É encarregado neste projeto (mesmo que noutros tenha outro papel)?
create or replace function public.encarregado_no_projeto(e uuid, p_ref text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_ref is not null and exists (select 1 from projeto_membros m where m.empresa_id = e and m.ref = p_ref and m.user_id = auth.uid() and m.papel = 'encarregado')
$$;
-- Convidado: o que o seu papel (ou o que o responsável definiu) deixa ver ou escrever neste projeto.
create or replace function public.convidado_pode(e uuid, c text, p_ref text, escrita boolean) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare m projeto_membros; lista text[];
begin
  if p_ref is null or auth.uid() is null or c = any(public.colecoes_internas()) then return false; end if;
  select * into m from projeto_membros x where x.empresa_id = e and x.ref = p_ref and x.user_id = auth.uid() and not x.interno limit 1;
  if not found then return false; end if;
  if m.papel = 'encarregado' and c = any(public.colecoes_valores()) then return false; end if;
  -- os convidados não registam horas (presenças da equipa)
  if escrita and c = 'presencas' then return false; end if;
  -- quem só lê pode, ainda assim, dar o "visto" nos desenhos que vê (é a prova de que os viu)
  if escrita and c = 'vistos' and 'desenhos' = any(coalesce(m.ver, public.padrao_ver(m.papel))) then return true; end if;
  lista := case when escrita then coalesce(m.escrever, public.padrao_escrever(m.papel)) else coalesce(m.ver, public.padrao_ver(m.papel)) end;
  return c = any(lista);
end $$;
-- Criar um projeto novo (obra ou projeto de arquitetura): quem o cria fica responsável.
-- Uma obra que já existe nunca conta como nova (o próprio registo da obra tem obra_id = id).
create or replace function public.projeto_novo(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select c in ('obras', 'projetos') and ob is not null and not exists (select 1 from registos r where r.empresa_id = e and r.obra_id = ob)
$$;
-- Regra única para ler, criar e alterar registos.
-- Pessoas da empresa: as regras de sempre (perfil, obras atribuídas) e, se forem encarregado no projeto, nunca valores.
-- Convidados: só o que o papel deixa, nunca dados internos, nunca criam obras nem projetos na empresa de outros,
-- e só alteram ou apagam o que eles próprios escreveram.
create or replace function public.pode_ler_reg(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(e)
    then public.pode_ler(e, c) and (public.na_obra(e, ob) or public.projeto_novo(e, c, ob))
         and not (c = any(public.colecoes_valores()) and public.encarregado_no_projeto(e, ob))
    else public.convidado_pode(e, c, ob, false) end
$$;
create or replace function public.pode_criar_reg(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(e)
    then public.pode_escrever(e, c) and not (c = any(public.colecoes_valores()) and public.encarregado_no_projeto(e, ob))
         and (public.na_obra(e, ob) or public.projeto_novo(e, c, ob))
    else c not in ('obras', 'projetos') and public.convidado_pode(e, c, ob, true) end
$$;
create or replace function public.pode_mudar_reg(e uuid, c text, ob text, autor uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.pode_ler_reg(e, c, ob) and public.pode_criar_reg(e, c, ob) and (public.eh_membro(e) or autor = auth.uid())
$$;
-- Convidado em algum projeto desta empresa (para ver o nome da empresa).
create or replace function public.convidado_em(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from projeto_membros m where m.empresa_id = e and m.user_id = auth.uid())
$$;

-- Quem cria uma obra ou um projeto fica responsável por ele.
create or replace function public.projeto_responsavel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Só num projeto novo: nunca dá entrada num projeto que já existe (mesmo que alguém grave "por cima").
  if new.colecao in ('obras', 'projetos') and auth.uid() is not null and new.obra_id = new.id
     and not exists (select 1 from registos r where r.empresa_id = new.empresa_id and r.obra_id = new.id)
     and public.pode_escrever(new.empresa_id, new.colecao) then
    insert into projeto_membros (empresa_id, ref, user_id, email, nome, papel, interno, aceite_em)
      select new.empresa_id, new.id, auth.uid(), m.email, m.nome, 'responsavel', true, now()
      from membros m where m.empresa_id = new.empresa_id and m.user_id = auth.uid()
      on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists registos_responsavel on public.registos;
-- Antes de gravar, para que quem cria o projeto o veja logo (a app grava com upsert).
create trigger registos_responsavel before insert on public.registos for each row execute function public.projeto_responsavel();

-- Coerência das entradas: o responsável é sempre uma pessoa da empresa; no máximo 3 convidados com edição por projeto.
-- (Quem é da empresa usa as regras da empresa; quem não é usa as de convidado, qualquer que seja a marca "interno".)
create or replace function public.projeto_membros_validar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.papel = 'responsavel' and (not new.interno or new.user_id is null
     or not exists (select 1 from membros m where m.empresa_id = new.empresa_id and m.user_id = new.user_id and m.perfil <> 'cliente')) then
    raise exception 'O responsável do projeto tem de ser uma pessoa da empresa.';
  end if;
  if new.email is not null then new.email := lower(trim(new.email)); end if;
  -- aprovado pelo administrador (aprovar_convite): passa do limite
  if coalesce(current_setting('lpj.aprovar', true), '') = '1' then return new; end if;
  -- decisão de 14/12/2026 (meio-termo): os convites seguem logo; só o que passa o limite de 3 convidados com edição
  -- fica à espera do administrador. Entretanto a pessoa entra só a ler.
  if not new.interno and new.papel <> 'cliente' and public.convidado_edita(new.papel, new.escrever)
     and (tg_op = 'INSERT' or not public.convidado_edita(old.papel, old.escrever))
     and (select count(*) from projeto_membros x where x.empresa_id = new.empresa_id and x.ref = new.ref and x.id <> new.id
            and not x.interno and x.papel <> 'cliente' and public.convidado_edita(x.papel, x.escrever)) >= 3 then
    new.escrever_pedido := coalesce(new.escrever, public.padrao_escrever(new.papel));
    new.escrever := case when tg_op = 'INSERT' then '{}'::text[] else old.escrever end;
    if tg_op = 'UPDATE' and public.convidado_edita(old.papel, old.escrever) then new.escrever := '{}'::text[]; end if;
    new.aprovacao := 'pendente';
  elsif new.aprovacao = 'pendente' and public.convidado_edita(new.papel, new.escrever) then
    new.aprovacao := null; new.escrever_pedido := null;
  end if;
  return new;
end $$;
drop trigger if exists projeto_membros_validar on public.projeto_membros;
create trigger projeto_membros_validar before insert or update on public.projeto_membros for each row execute function public.projeto_membros_validar();

-- o administrador aprova ou recusa a edição pedida para além do limite (fica no livro de obra como convite alterado)
create or replace function public.aprovar_convite(p_id uuid, p_aprovar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r projeto_membros;
begin
  select * into r from projeto_membros where id = p_id;
  if not found or not public.eh_admin(r.empresa_id) then raise exception 'Só o administrador da empresa aprova convites acima do limite.'; end if;
  if coalesce(r.aprovacao, '') <> 'pendente' then raise exception 'Este convite não está à espera de aprovação.'; end if;
  perform set_config('lpj.aprovar', '1', true);
  if p_aprovar then
    update projeto_membros set escrever = r.escrever_pedido, escrever_pedido = null, aprovacao = 'aprovada' where id = p_id;
  else
    update projeto_membros set escrever_pedido = null, aprovacao = 'recusada' where id = p_id;
  end if;
  perform set_config('lpj.aprovar', '0', true);
end $$;

-- ---------- limites do plano ----------
-- Projeto ativo: obra adjudicada, em curso ou suspensa; projeto de arquitetura adjudicado ou em curso.
-- Não contam: propostas, obras concluídas, em garantia, encerradas, canceladas e tudo o que estiver arquivado.
create or replace function public.projeto_ativo(c text, d jsonb) returns boolean language sql immutable as $$
  select coalesce(d ->> 'arquivada', 'false') <> 'true' and case c
    when 'obras' then coalesce(d ->> 'estado', 'proposta') in ('adjudicada', 'em-curso', 'suspensa')
    when 'projetos' then coalesce(d ->> 'estado', 'proposta') in ('adjudicado', 'em-curso')
    else false end
$$;
-- Administrador da app (LPJ Sports)?
create or replace function public.eh_admin_app() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins_app a where a.user_id = auth.uid())
$$;
-- Limites que valem agora para a empresa: override da empresa, senão o catálogo; bloqueada sem plano ou com o período experimental acabado.
create or replace function public.plano_efetivo(e uuid) returns table (plano text, nome text, preco_mensal numeric, limite_projetos integer, limite_internos integer, experimental_ate timestamptz, bloqueado boolean)
language sql stable security definer set search_path = public as $$
  select em.plano, coalesce(p.nome, em.plano), p.preco_mensal,
         coalesce(em.limite_projetos, p.limite_projetos), coalesce(em.limite_internos, p.limite_internos),
         case when em.plano = 'experimental' then coalesce(em.experimental_ate, em.criado_em + make_interval(days => coalesce(p.dias, 30))) end,
         em.plano = 'sem_plano' or (em.plano = 'experimental'
           and coalesce(em.experimental_ate, em.criado_em + make_interval(days => coalesce(p.dias, 30))) < now())
  from empresas em left join planos p on p.id = em.plano where em.id = e
$$;
create or replace function public.limites_projetos() returns trigger
language plpgsql security definer set search_path = public as $$
declare emp record; n integer;
begin
  if new.colecao not in ('obras', 'projetos') or coalesce(current_setting('lpj.anonimizar', true), '') = '1' then return new; end if;
  select * into emp from public.plano_efetivo(new.empresa_id);
  if emp.bloqueado and (tg_op = 'INSERT' or (public.projeto_ativo(new.colecao, new.dados) and not public.projeto_ativo(old.colecao, old.dados))) then
    raise exception '%', case when emp.plano = 'experimental'
      then 'O período experimental terminou. Para criar ou ativar projetos, escolha um plano. Os projetos que já tem continuam disponíveis, e pode continuar a trabalhar nos projetos para que foi convidado.'
      else 'Para criar projetos próprios a empresa precisa de um plano. Como convidado, pode continuar a trabalhar nos projetos para que foi convidado.' end;
  end if;
  if public.projeto_ativo(new.colecao, new.dados)
     and (tg_op = 'INSERT' or not public.projeto_ativo(old.colecao, old.dados))
     and emp.limite_projetos is not null then
    select count(*) into n from registos r
      where r.empresa_id = new.empresa_id and r.colecao in ('obras', 'projetos') and public.projeto_ativo(r.colecao, r.dados)
        and not (r.colecao = new.colecao and r.id = new.id);
    if n >= emp.limite_projetos then
      raise exception 'O plano da empresa permite % projeto(s) ativo(s) ao mesmo tempo. Conclua ou arquive um projeto, ou mude de plano.', emp.limite_projetos;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists registos_limites on public.registos;
create trigger registos_limites before insert or update on public.registos for each row execute function public.limites_projetos();

create or replace function public.internos_contar(e uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (select count(*) from membros m where m.empresa_id = e and m.ativo and m.perfil <> 'cliente')::int
       + (select count(*) from convites c where c.empresa_id = e and c.aceite_em is null and c.perfil <> 'cliente')::int
$$;
create or replace function public.limites_internos() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim integer; n integer;
begin
  if coalesce(current_setting('lpj.anonimizar', true), '') = '1' or new.perfil = 'cliente' then return new; end if;
  if tg_table_name = 'membros' then
    if not new.ativo then return new; end if;
    if tg_op = 'UPDATE' then
      if old.ativo and old.perfil <> 'cliente' then return new; end if;
    elsif exists (select 1 from convites c where c.empresa_id = new.empresa_id and lower(c.email) = lower(new.email) and c.aceite_em is null) then
      return new;  -- já contado quando o convite foi feito
    end if;
  end if;
  select limite_internos into lim from public.plano_efetivo(new.empresa_id);
  if lim is null then return new; end if;
  n := public.internos_contar(new.empresa_id);
  if n >= lim then
    raise exception 'O plano da empresa permite % utilizador(es) interno(s). Os convidados de projetos não contam. Mude de plano para juntar mais pessoas à empresa.', lim;
  end if;
  return new;
end $$;
drop trigger if exists membros_limites on public.membros;
create trigger membros_limites before insert or update on public.membros for each row execute function public.limites_internos();
drop trigger if exists convites_limites on public.convites;
create trigger convites_limites before insert on public.convites for each row execute function public.limites_internos();

-- O administrador da empresa muda o nome e o NIF, mas não o plano nem os limites.
create or replace function public.empresa_proteger_plano() returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' and not public.eh_admin_app() and (new.plano is distinct from old.plano
     or new.limite_projetos is distinct from old.limite_projetos or new.limite_internos is distinct from old.limite_internos
     or new.experimental_ate is distinct from old.experimental_ate
     or new.ia_quota_mensal is distinct from old.ia_quota_mensal or new.ia_teto_mensal_eur is distinct from old.ia_teto_mensal_eur
     or new.ia_ao_esgotar is distinct from old.ia_ao_esgotar) then
    raise exception 'O plano e os limites da empresa só são alterados pela LPJ Sports.';
  end if;
  return new;
end $$;
drop trigger if exists empresas_plano on public.empresas;
create trigger empresas_plano before update on public.empresas for each row execute function public.empresa_proteger_plano();

-- Só para a LPJ Sports (chave de serviço): ativar ou mudar o plano de uma empresa (limites vazios = os do catálogo).
create or replace function public.definir_plano(p_empresa uuid, p_plano text, p_projetos integer, p_internos integer) returns void
language sql security definer set search_path = public as $$
  update empresas set plano = p_plano, limite_projetos = p_projetos, limite_internos = p_internos where id = p_empresa
$$;
-- O mesmo, para os administradores da app (a partir da app). Pode também prolongar o período experimental.
create or replace function public.admin_definir_plano(p_empresa uuid, p_plano text, p_projetos integer default null, p_internos integer default null, p_experimental_ate timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin_app() then raise exception 'Só os administradores da app mudam planos.'; end if;
  if p_plano <> 'sem_plano' and not exists (select 1 from planos where id = p_plano) then raise exception 'Plano desconhecido: %', p_plano; end if;
  update empresas set plano = p_plano, limite_projetos = p_projetos, limite_internos = p_internos,
    experimental_ate = coalesce(p_experimental_ate, experimental_ate) where id = p_empresa;
end $$;
-- Lista de empresas com o uso do plano, para o ecrã do administrador da app.
create or replace function public.admin_empresas() returns table (id uuid, nome text, plano text, experimental_ate timestamptz, limite_projetos integer, limite_internos integer, projetos_ativos bigint, internos integer, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.nome, e.plano, e.experimental_ate, pe.limite_projetos, pe.limite_internos,
    (select count(*) from registos r where r.empresa_id = e.id and r.colecao in ('obras','projetos') and public.projeto_ativo(r.colecao, r.dados)),
    public.internos_contar(e.id), e.criado_em
  from empresas e cross join lateral public.plano_efetivo(e.id) pe
  where public.eh_admin_app() order by e.criado_em desc
$$;
-- Para a app mostrar o plano e o uso (membros da empresa).
create or replace function public.uso_do_plano(p_empresa uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(p_empresa) then jsonb_build_object(
    'plano', pe.plano, 'nome', pe.nome, 'preco_mensal', pe.preco_mensal, 'limite_projetos', pe.limite_projetos, 'limite_internos', pe.limite_internos,
    'experimental_ate', pe.experimental_ate, 'bloqueado', pe.bloqueado,
    'projetos_ativos', (select count(*) from registos r where r.empresa_id = p_empresa and r.colecao in ('obras','projetos') and public.projeto_ativo(r.colecao, r.dados)),
    'internos', public.internos_contar(p_empresa)) end
  from public.plano_efetivo(p_empresa) pe
$$;

-- ---------- decisões sobre autos tomadas por convidados (dono de obra, fiscalização) ----------
-- O convidado regista a decisão; a base de dados aplica-a ao auto (o convidado não pode mexer no auto em si).
-- Também serve para quem é da empresa: o auto fica sempre igual à última decisão registada.
create or replace function public.aprovacao_aplicar() returns trigger
language plpgsql security definer set search_path = public as $$
declare a record; d jsonb;
begin
  if new.colecao <> 'aprovacoes' then return new; end if;
  select * into a from registos r where r.empresa_id = new.empresa_id and r.colecao = 'autos' and r.id = new.dados ->> 'autoId';
  if not found then return new; end if;
  d := a.dados;
  if new.dados ->> 'decisao' = 'aprovado' and d ->> 'estado' = 'enviado' then
    d := d || jsonb_build_object('estado', 'aprovado',
      'aprovadoPor', coalesce(new.dados ->> 'nome', '') || case when new.dados ->> 'entidade' = 'fisc' then ' (fiscalização)' else '' end,
      'aprovadoEntidade', new.dados ->> 'entidade', 'dataAprov', new.dados ->> 'dataAprov', 'aprovacaoId', new.id);
  elsif new.dados ->> 'decisao' = 'devolvido' and d ->> 'estado' = 'enviado' then
    d := d || jsonb_build_object('estado', 'devolvido', 'motivo', new.dados ->> 'motivo');
  elsif new.dados ->> 'decisao' = 'anulado' and d ->> 'estado' = 'aprovado' then
    d := (d - 'aprovadoPor' - 'aprovadoEntidade' - 'dataAprov' - 'aprovacaoId') || jsonb_build_object('estado', 'enviado');
  else
    return new;
  end if;
  update registos set dados = d where empresa_id = new.empresa_id and colecao = 'autos' and id = a.id;
  return new;
end $$;
drop trigger if exists registos_aprovacao on public.registos;
create trigger registos_aprovacao after insert on public.registos for each row execute function public.aprovacao_aplicar();


-- ---------- equipamentos: horas de máquina passam logo a custo da obra ----------
-- "equipamentos" = ficha sem valores (o encarregado vê); "equipcustos" = valores (mesmo id; o encarregado nunca vê);
-- "equiphoras" = horas por máquina, obra e dia (o encarregado regista). Cada registo de horas cria ou atualiza,
-- do lado do servidor, um custo da obra com o id "eqh-<id das horas>". O custo à hora fica fixo no momento do registo.
-- Mesmo cálculo que a app (src/react/equip.ts): mudar os dois juntos.
create or replace function public.equip_num(t text) returns numeric language sql immutable as $$
  select case when t ~ '^\s*-?[0-9]+([.,][0-9]+)?\s*$' then replace(trim(t), ',', '.')::numeric end
$$;
create or replace function public.equip_custo_hora(eq jsonb, c jsonb) returns numeric language plpgsql immutable as $$
declare man numeric := public.equip_num(c ->> 'custoHora'); aq numeric; res numeric; vida numeric; ha numeric; h numeric;
begin
  if man is not null then return round(man, 2); end if;
  if coalesce(eq ->> 'regime', '') = 'alugado' then
    h := coalesce(nullif(public.equip_num(c ->> 'horasDia'), 0), 8);
    return round(public.equip_num(c ->> 'aluguerDia') / h, 2);
  end if;
  aq := public.equip_num(c ->> 'aquisicaoValor'); res := coalesce(public.equip_num(c ->> 'valorResidual'), 0);
  vida := public.equip_num(c ->> 'vidaUtilAnos'); ha := public.equip_num(c ->> 'horasAno');
  if aq is null or coalesce(vida, 0) <= 0 or coalesce(ha, 0) <= 0 then return null; end if;
  return round(((aq - res) / vida + coalesce(public.equip_num(c ->> 'manutencaoAno'), 0) + coalesce(public.equip_num(c ->> 'seguroAno'), 0)) / ha, 2);
end $$;
create or replace function public.equip_horas_custo() returns trigger
language plpgsql security definer set search_path = public as $$
declare eq jsonb; c jsonb; ch numeric; h numeric; cid text; nome text;
begin
  if coalesce(current_setting('lpj.anonimizar', true), '') = '1' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.colecao = 'equiphoras' then delete from registos where empresa_id = old.empresa_id and colecao = 'custos' and id = 'eqh-' || old.id; end if;
    return old;
  end if;
  if new.colecao <> 'equiphoras' then return new; end if;
  cid := 'eqh-' || new.id;
  h := coalesce(public.equip_num(new.dados ->> 'horas'), 0);
  if h <= 0 then delete from registos where empresa_id = new.empresa_id and colecao = 'custos' and id = cid; return new; end if;
  select dados into eq from registos where empresa_id = new.empresa_id and colecao = 'equipamentos' and id = new.dados ->> 'equipamentoId';
  select dados into c from registos where empresa_id = new.empresa_id and colecao = 'equipcustos' and id = new.dados ->> 'equipamentoId';
  -- numa correção de horas mantém o custo à hora com que foi registado
  select public.equip_num(r.dados ->> 'custoHora') into ch from registos r where r.empresa_id = new.empresa_id and r.colecao = 'custos' and r.id = cid;
  ch := coalesce(ch, public.equip_custo_hora(coalesce(eq, '{}'), coalesce(c, '{}')), 0);
  nome := coalesce(eq ->> 'designacao', eq ->> 'codigo', 'Equipamento');
  insert into registos (empresa_id, colecao, id, obra_id, dados) values (new.empresa_id, 'custos', cid, new.dados ->> 'obraId',
    jsonb_build_object('id', cid, 'obraId', new.dados ->> 'obraId', 'data', new.dados ->> 'data',
      'desc', 'Equipamento: ' || nome || ' · ' || replace(trim(to_char(h, 'FM9999990.0')), '.', ',') || ' h × ' || replace(to_char(ch, 'FM9999990.00'), '.', ',') || ' €/h',
      'entidade', case when eq ->> 'regime' = 'alugado' then 'Equipamento alugado' else 'Equipamento próprio' end,
      'artigoId', '', 'valor', round(h * ch, 2), 'origem', 'equipamento', 'equipamentoId', new.dados ->> 'equipamentoId',
      'horasId', new.id, 'horas', h, 'custoHora', ch))
  on conflict (empresa_id, colecao, id) do update set dados = excluded.dados, obra_id = excluded.obra_id;
  return new;
end $$;
drop trigger if exists registos_equip_horas on public.registos;
create trigger registos_equip_horas after insert or update or delete on public.registos for each row execute function public.equip_horas_custo();

-- Quem cria a conta pode criar a sua empresa (fica administrador). Começa no período experimental, que arranca sozinho.
create or replace function public.criar_empresa(p_nome text, p_nome_pessoa text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare e uuid;
begin
  if auth.uid() is null then raise exception 'sem sessão'; end if;
  if coalesce(trim(p_nome),'') = '' then raise exception 'indique o nome da empresa'; end if;
  insert into empresas (nome, plano, experimental_ate)
    values (trim(p_nome), 'experimental', now() + make_interval(days => coalesce((select dias from planos where id = 'experimental'), 30)))
    returning id into e;
  insert into membros (empresa_id, user_id, email, nome, perfil, papel)
    values (e, auth.uid(), auth.jwt() ->> 'email', p_nome_pessoa, 'admin', 'admin');
  return e;
end $$;

-- Ao entrar, os convites pendentes para o email da pessoa passam a acesso.
create or replace function public.aceitar_convites() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; c record; p record; em text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or em is null then return 0; end if;
  for c in select * from convites where lower(email) = em and aceite_em is null loop
    insert into membros (empresa_id, user_id, email, nome, perfil, papel)
      values (c.empresa_id, auth.uid(), em, c.nome, c.perfil, c.papel)
      on conflict (empresa_id, user_id) do update set perfil = excluded.perfil, papel = excluded.papel, ativo = true;
    update convites set aceite_em = now() where id = c.id;
    n := n + 1;
  end loop;
  -- convites para projetos (como convidado, ou como pessoa da empresa)
  for p in select * from projeto_membros where user_id is null and lower(email) = em loop
    if exists (select 1 from projeto_membros x where x.empresa_id = p.empresa_id and x.ref = p.ref and x.user_id = auth.uid()) then
      delete from projeto_membros where id = p.id;
    else
      update projeto_membros set user_id = auth.uid(), aceite_em = now() where id = p.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Autor: quem criou o registo fica para sempre (nome incluído), mesmo que saia do projeto; ninguém o muda.
-- Os convidados não registam horas: o tempo gasto numa tarefa só o põe quem é da empresa.
create or replace function public.tocar_registo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('lpj.anonimizar', true) = '1' then return new; end if;
  if new.colecao = 'tarefas' and auth.uid() is not null and not public.eh_membro(new.empresa_id)
     and coalesce(nullif(new.dados ->> 'gastasH', ''), '0') <> coalesce(nullif(case when tg_op = 'UPDATE' then old.dados ->> 'gastasH' end, ''), '0') then
    raise exception 'Os convidados não registam horas.';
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
drop trigger if exists registos_tocar on public.registos;
create trigger registos_tocar before insert or update on public.registos for each row execute function public.tocar_registo();

create or replace function public.planos_tocar() returns trigger language plpgsql as $$ begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists planos_tocar on public.planos;
create trigger planos_tocar before update on public.planos for each row execute function public.planos_tocar();


-- ---------- uso da IA, por empresa e por mês ----------
-- Cada pedido de IA conta 1 na empresa, no mês (hora de Lisboa). A cota de pedidos por mês vem do plano
-- (planos.ia_pedidos_mes, editável pelo administrador da app) ou de um acordo da empresa (empresas.ia_quota_mensal > 0).
-- Sem cota definida, conta mas não limita. Avisos aos 80 % e aos 100 %. Ao chegar aos 100 %:
-- "parar" (por omissão) recusa novos pedidos até ao mês seguinte; "continuar" deixa passar (uso extra, até ao teto em euros
-- quando os custos por pedido forem conhecidos, na fase 3).
-- Os tokens e o custo de cada pedido são preenchidos pelo servidor (função do Supabase com a chave de serviço) na fase 3.
alter table public.planos add column if not exists ia_pedidos_mes integer;
create or replace function public.ia_inicio_mes() returns timestamptz language sql stable as $$
  select (date_trunc('month', now() at time zone 'Europe/Lisbon')) at time zone 'Europe/Lisbon'
$$;
create or replace function public.ia_estado(e uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with q as (
    select nullif(em.ia_quota_mensal, 0) as acordo, p.ia_pedidos_mes as do_plano, em.ia_ao_esgotar, em.ia_teto_mensal_eur
    from empresas em left join planos p on p.id = em.plano where em.id = e),
  u as (select count(*)::int as n from ia_uso where empresa_id = e and criado_em >= public.ia_inicio_mes())
  select jsonb_build_object(
    'mes', to_char(now() at time zone 'Europe/Lisbon', 'YYYY-MM'),
    'usados', u.n,
    'quota', coalesce(q.acordo, q.do_plano),
    'pct', case when coalesce(q.acordo, q.do_plano, 0) > 0 then round(u.n * 100.0 / coalesce(q.acordo, q.do_plano), 1) end,
    'aviso', case when coalesce(q.acordo, q.do_plano, 0) <= 0 then null
                  when u.n >= coalesce(q.acordo, q.do_plano) then '100'
                  when u.n * 100 >= coalesce(q.acordo, q.do_plano) * 80 then '80' end,
    'ao_esgotar', q.ia_ao_esgotar,
    'teto_eur', q.ia_teto_mensal_eur)
  from q, u
$$;
-- Para a app: o estado deste mês (pessoas da empresa).
create or replace function public.ia_uso_mes(p_empresa uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(p_empresa) then public.ia_estado(p_empresa) end
$$;
-- Histórico por mês e por tipo (últimos 12 meses), para o ecrã do consumo.
create or replace function public.ia_uso_meses(p_empresa uuid) returns table (mes text, tipo text, pedidos bigint)
language sql stable security definer set search_path = public as $$
  select to_char(criado_em at time zone 'Europe/Lisbon', 'YYYY-MM'), tipo, count(*)
  from ia_uso where empresa_id = p_empresa and public.eh_membro(p_empresa) and criado_em >= public.ia_inicio_mes() - interval '11 months'
  group by 1, 2 order by 1 desc, 3 desc
$$;
-- Chamado pela app antes de cada pedido de IA: conta o pedido, ou recusa-o se a cota acabou e a empresa escolheu "parar".
create or replace function public.ia_registar_pedido(p_empresa uuid, p_tipo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st jsonb;
begin
  if auth.uid() is null or not public.eh_membro(p_empresa) then
    raise exception 'A IA da aplicação está disponível para as pessoas da empresa.';
  end if;
  st := public.ia_estado(p_empresa);
  if st ->> 'aviso' = '100' and coalesce(st ->> 'ao_esgotar', 'parar') = 'parar' then
    raise exception 'A empresa já usou os % pedidos de IA incluídos este mês. A IA volta no início do próximo mês, ou o administrador pode pedir mais à LPJ Sports.', st ->> 'quota';
  end if;
  insert into ia_uso (empresa_id, user_id, tipo) values (p_empresa, auth.uid(), left(coalesce(nullif(trim(p_tipo), ''), 'pedido'), 40));
  return public.ia_estado(p_empresa);
end $$;
-- Para o administrador da app: uso deste mês em todas as empresas.
create or replace function public.admin_ia_mes() returns table (empresa_id uuid, nome text, estado jsonb)
language sql stable security definer set search_path = public as $$
  select e.id, e.nome, public.ia_estado(e.id) from empresas e where public.eh_admin_app() order by e.nome
$$;
grant execute on function public.ia_uso_mes(uuid), public.ia_uso_meses(uuid), public.ia_registar_pedido(uuid, text), public.admin_ia_mes() to authenticated;
revoke execute on function public.ia_estado(uuid) from public, authenticated;


-- ---------- ligação ao TOConline (faturação certificada) ----------
-- As credenciais e os tokens de cada empresa só são lidos pela função do servidor (chave de serviço):
-- nenhuma regra de acesso dá leitura à app. A app vê apenas o estado, com toconline_estado().
-- Antes de dados reais: passar client_secret e tokens para o cofre do Supabase (Vault).
create table if not exists public.toconline_ligacoes (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  client_id text, client_secret text, oauth_url text, api_url text,
  access_token text, refresh_token text, expira_em timestamptz, refresh_ate timestamptz,
  regiao_iva text not null default 'PT' check (regiao_iva in ('PT','PT-MA','PT-AC')),
  serie text, ligado_em timestamptz, ultimo_erro text, atualizado_em timestamptz not null default now()
);
alter table public.toconline_ligacoes enable row level security;
revoke all on public.toconline_ligacoes from anon, authenticated;

-- Registo de cada fatura emitida (ou tentada). Um auto só pode ter uma fatura emitida ou em curso.
create table if not exists public.toconline_envios (
  id bigserial primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  colecao text not null, registo_id text not null,
  estado text not null check (estado in ('em_curso','ok','erro')),
  toc_id text, numero text, total numeric, erro text,
  por uuid, criado_em timestamptz not null default now()
);
create unique index if not exists toconline_envios_um_so on public.toconline_envios (empresa_id, colecao, registo_id) where estado in ('em_curso','ok');
alter table public.toconline_envios enable row level security;
drop policy if exists toconline_envios_ler on public.toconline_envios;
create policy toconline_envios_ler on public.toconline_envios for select to authenticated
  using (public.eh_membro(empresa_id) and not public.eh_encarregado(empresa_id));
grant select on public.toconline_envios to authenticated;
revoke insert, update, delete on public.toconline_envios from anon, authenticated;

-- Manter as ligações vivas (o refresh token do TOConline dura 8 horas). Depois de publicar a função, no Supabase:
--   select cron.schedule('toconline-manter', '0 */3 * * *', $$ select net.http_post(
--     url := 'https://<projeto>.supabase.co/functions/v1/toconline/manter',
--     headers := jsonb_build_object('x-cron-secret', '<TOC_STATE_SECRET>')) $$);
create or replace function public.toconline_estado(p_empresa uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(p_empresa) and not public.eh_encarregado(p_empresa) then
    coalesce((select jsonb_build_object(
      'configurado', l.client_id is not null and l.client_secret is not null and l.oauth_url is not null and l.api_url is not null,
      'ligado', l.refresh_token is not null and coalesce(l.refresh_ate, now()) > now(),
      'ligado_em', l.ligado_em, 'refresh_ate', l.refresh_ate, 'ultimo_erro', l.ultimo_erro,
      'regiao_iva', l.regiao_iva, 'serie', l.serie, 'pode_emitir', public.eh_admin(p_empresa))
      from toconline_ligacoes l where l.empresa_id = p_empresa),
      jsonb_build_object('configurado', false, 'ligado', false, 'pode_emitir', public.eh_admin(p_empresa)))
  end
$$;
grant execute on function public.toconline_estado(uuid) to authenticated;

-- ---------- regras de acesso (RLS) ----------
alter table public.empresas enable row level security;
alter table public.membros enable row level security;
alter table public.convites enable row level security;
alter table public.registos enable row level security;
alter table public.projeto_membros enable row level security;
alter table public.ia_uso enable row level security;
alter table public.planos enable row level security;
alter table public.admins_app enable row level security;
-- Catálogo: toda a gente com sessão vê os planos e preços; só os administradores da app os mudam.
drop policy if exists planos_ler on public.planos;
create policy planos_ler on public.planos for select to authenticated using (true);
drop policy if exists planos_gerir on public.planos;
create policy planos_gerir on public.planos for all to authenticated using (public.eh_admin_app()) with check (public.eh_admin_app());
-- Quem é administrador da app só se vê a si próprio; a lista muda-se só com a chave de serviço.
drop policy if exists admins_app_ler on public.admins_app;
create policy admins_app_ler on public.admins_app for select to authenticated using (user_id = auth.uid());

drop policy if exists empresas_ler on public.empresas;
create policy empresas_ler on public.empresas for select to authenticated using (public.pertence(id) or public.convidado_em(id) or public.eh_admin_app());
drop policy if exists empresas_alterar on public.empresas;
create policy empresas_alterar on public.empresas for update to authenticated using (public.eh_admin(id)) with check (public.eh_admin(id));

drop policy if exists membros_ler on public.membros;
create policy membros_ler on public.membros for select to authenticated using (user_id = auth.uid() or public.eh_membro(empresa_id));
drop policy if exists membros_gerir on public.membros;
create policy membros_gerir on public.membros for update to authenticated using (public.eh_admin(empresa_id)) with check (public.eh_admin(empresa_id));
drop policy if exists membros_apagar on public.membros;
create policy membros_apagar on public.membros for delete to authenticated using (public.eh_admin(empresa_id) and user_id <> auth.uid());

drop policy if exists convites_admin on public.convites;
create policy convites_admin on public.convites for all to authenticated using (public.eh_admin(empresa_id)) with check (public.eh_admin(empresa_id));

drop policy if exists registos_ler on public.registos;
create policy registos_ler on public.registos for select to authenticated using (public.pode_ler_reg(empresa_id, colecao, obra_id));
drop policy if exists registos_criar on public.registos;
create policy registos_criar on public.registos for insert to authenticated with check (public.pode_criar_reg(empresa_id, colecao, obra_id));
drop policy if exists registos_alterar on public.registos;
create policy registos_alterar on public.registos for update to authenticated using (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por)) with check (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por));
drop policy if exists registos_apagar on public.registos;
create policy registos_apagar on public.registos for delete to authenticated using (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por));

-- Pessoas do projeto: vê quem está no projeto (e o administrador); gere o responsável ou o administrador.
drop policy if exists projeto_membros_ler on public.projeto_membros;
create policy projeto_membros_ler on public.projeto_membros for select to authenticated
  using (user_id = auth.uid() or public.gere_projeto(empresa_id, ref) or public.no_projeto(empresa_id, ref));
drop policy if exists projeto_membros_gerir on public.projeto_membros;
create policy projeto_membros_gerir on public.projeto_membros for all to authenticated
  using (public.gere_projeto(empresa_id, ref)) with check (public.gere_projeto(empresa_id, ref));
-- Quem foi convidado pode sair do projeto (o que escreveu fica, com o seu nome como autor).
drop policy if exists projeto_membros_sair on public.projeto_membros;
create policy projeto_membros_sair on public.projeto_membros for delete to authenticated using (user_id = auth.uid() and papel <> 'responsavel');

-- Compatibilidade com a versão atual da app ("Obras de cada pessoa" em Definições): vista sobre projeto_membros.
create or replace view public.obra_membros with (security_invoker = true) as
  select empresa_id, ref as obra_id, user_id, case when papel in ('responsavel', 'fiscalizacao', 'outro') then 'construtor' else papel end as perfil, criado_em
  from public.projeto_membros where interno and user_id is not null;
create or replace function public.obra_membros_escrever() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into public.projeto_membros (empresa_id, ref, user_id, papel, interno, aceite_em)
      values (new.empresa_id, new.obra_id, new.user_id,
              case when new.perfil in ('cliente','arquiteto','engenheiro','construtor','pm','encarregado') then new.perfil else 'outro' end, true, now())
      on conflict do nothing;
    return new;
  end if;
  delete from public.projeto_membros where empresa_id = old.empresa_id and ref = old.obra_id and user_id = old.user_id and interno and papel <> 'responsavel';
  return old;
end $$;
drop trigger if exists obra_membros_escrever on public.obra_membros;
create trigger obra_membros_escrever instead of insert or delete on public.obra_membros for each row execute function public.obra_membros_escrever();

drop policy if exists ia_uso_ler on public.ia_uso;
create policy ia_uso_ler on public.ia_uso for select to authenticated using (public.eh_admin(empresa_id) or user_id = auth.uid());
-- O registo do uso de IA é feito só pelo servidor (função do Supabase com a chave de serviço): sem política de escrita.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.registos, public.membros, public.convites, public.projeto_membros to authenticated;
grant select, insert, delete on public.obra_membros to authenticated;
grant select, update on public.empresas to authenticated;
grant select, insert, update, delete on public.planos to authenticated;
grant select on public.admins_app to authenticated;
grant select on public.ia_uso to authenticated;
grant execute on function public.criar_empresa(text, text), public.aceitar_convites(), public.eh_membro(uuid), public.eh_admin(uuid), public.pertence(uuid), public.eh_encarregado(uuid), public.pode_ler(uuid, text), public.pode_escrever(uuid, text), public.restrito(uuid), public.na_obra(uuid, text), public.equipa_basica(uuid), public.pode_ver_anexo(text, uuid),
  public.no_projeto(uuid, text), public.gere_projeto(uuid, text), public.convidado_em(uuid), public.pode_ler_reg(uuid, text, text), public.pode_criar_reg(uuid, text, text), public.pode_mudar_reg(uuid, text, text, uuid), public.uso_do_plano(uuid),
  public.eh_admin_app(), public.admin_definir_plano(uuid, text, integer, integer, timestamptz), public.admin_empresas() to authenticated;
revoke execute on function public.plano_efetivo(uuid) from public, authenticated;
revoke execute on function public.definir_plano(uuid, text, integer, integer) from public, authenticated;

-- ---------- anexos (Storage) ----------
-- Ficheiros em anexos/<empresa_id>/...; cada pessoa só lê os anexos dos registos que pode ver (as suas obras).
-- Carregar: pessoas da empresa e convidados dos seus projetos. Apagar: o administrador ou quem carregou o ficheiro.
insert into storage.buckets (id, name, public) values ('anexos', 'anexos', false) on conflict (id) do nothing;
drop policy if exists anexos_ler on storage.objects;
create policy anexos_ler on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and public.pode_ver_anexo(name, owner));
drop policy if exists anexos_criar on storage.objects;
create policy anexos_criar on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and (public.eh_membro(((storage.foldername(name))[1])::uuid) or public.convidado_em(((storage.foldername(name))[1])::uuid)));
drop policy if exists anexos_apagar on storage.objects;
create policy anexos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and (public.eh_admin(((storage.foldername(name))[1])::uuid) or owner = auth.uid()));

-- ---------- tempo real ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'registos') then
    alter publication supabase_realtime add table public.registos;
  end if;
end $$;

-- Registos dos projetos de arquitetura gravados antes de 13/12/2026 ficaram sem "obra_id":
-- liga-os ao seu projeto, para as regras por projeto valerem também para eles (pode correr-se mais do que uma vez).
update public.registos set obra_id = id
  where colecao = 'projetos' and obra_id is null;
update public.registos set obra_id = dados->>'projetoId'
  where obra_id is null and colecao not in ('obras','projetos') and coalesce(dados->>'projetoId','') <> '';

-- ---------- RGPD: registo de acessos, exportar e apagar os dados de cada pessoa ----------
create table if not exists public.acessos (
  id bigserial primary key,
  empresa_id uuid references public.empresas(id) on delete cascade,
  user_id uuid,
  email text,
  evento text not null,   -- entrada, saida, exportou_dados, convite, perfil_alterado, removido, conta_apagada
  detalhe text,
  criado_em timestamptz not null default now()
);
create index if not exists acessos_empresa on public.acessos (empresa_id, criado_em desc);
create index if not exists acessos_pessoa on public.acessos (user_id, criado_em desc);
alter table public.acessos enable row level security;
drop policy if exists acessos_ler on public.acessos;
create policy acessos_ler on public.acessos for select to authenticated using (public.eh_admin(empresa_id) or user_id = auth.uid());
grant select on public.acessos to authenticated;
-- Escrita só pelas funções abaixo (sem política de insert): ninguém altera nem apaga o registo pela app.

create or replace function public.registar_acesso(p_empresa uuid, p_evento text, p_detalhe text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if p_evento not in ('entrada','saida') then raise exception 'evento não permitido'; end if;
  if p_empresa is not null and not public.pertence(p_empresa) then return; end if;
  insert into acessos (empresa_id, user_id, email, evento, detalhe)
    values (p_empresa, auth.uid(), auth.jwt() ->> 'email', p_evento, left(p_detalhe, 300));
end $$;

-- Convites e mudanças de acesso ficam registados sozinhos.
create or replace function public.reg_membros() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('lpj.anonimizar', true) = '1' then return coalesce(new, old); end if;
  if tg_table_name = 'convites' and tg_op = 'INSERT' then
    insert into acessos (empresa_id, user_id, email, evento, detalhe) values (new.empresa_id, auth.uid(), auth.jwt() ->> 'email', 'convite', new.email || ' como ' || new.perfil);
  elsif tg_table_name = 'membros' and tg_op = 'UPDATE' and (new.perfil is distinct from old.perfil or new.papel is distinct from old.papel) then
    insert into acessos (empresa_id, user_id, email, evento, detalhe) values (new.empresa_id, auth.uid(), auth.jwt() ->> 'email', 'perfil_alterado', coalesce(new.email,'') || ': ' || new.perfil || ' / ' || new.papel);
  elsif tg_table_name = 'membros' and tg_op = 'DELETE' then
    insert into acessos (empresa_id, user_id, email, evento, detalhe) values (old.empresa_id, auth.uid(), auth.jwt() ->> 'email', 'removido', coalesce(old.email,''));
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists convites_reg on public.convites;
create trigger convites_reg after insert on public.convites for each row execute function public.reg_membros();
drop trigger if exists membros_reg on public.membros;
create trigger membros_reg after update or delete on public.membros for each row execute function public.reg_membros();

-- Direito de acesso e portabilidade: tudo o que a base de dados guarda sobre a própria pessoa.
create or replace function public.os_meus_dados() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text := lower(auth.jwt() ->> 'email'); r jsonb;
begin
  if me is null then raise exception 'sem sessão'; end if;
  insert into acessos (empresa_id, user_id, email, evento) values (null, me, em, 'exportou_dados');
  select jsonb_build_object(
    'gerado_em', now(),
    'conta', (select jsonb_build_object('id', u.id, 'email', u.email, 'criada_em', u.created_at) from auth.users u where u.id = me),
    'empresas', coalesce((select jsonb_agg(jsonb_build_object('empresa', e.nome, 'perfil', m.perfil, 'papel', m.papel, 'nome', m.nome, 'desde', m.criado_em)) from membros m join empresas e on e.id = m.empresa_id where m.user_id = me), '[]'),
    'convites', coalesce((select jsonb_agg(jsonb_build_object('empresa', e.nome, 'perfil', c.perfil, 'criado_em', c.criado_em, 'aceite_em', c.aceite_em)) from convites c join empresas e on e.id = c.empresa_id where lower(c.email) = em), '[]'),
    'acessos', coalesce((select jsonb_agg(jsonb_build_object('evento', a.evento, 'detalhe', a.detalhe, 'em', a.criado_em) order by a.criado_em desc) from acessos a where a.user_id = me), '[]'),
    'uso_de_ia', coalesce((select jsonb_agg(jsonb_build_object('tipo', i.tipo, 'em', i.criado_em)) from ia_uso i where i.user_id = me), '[]'),
    'vistos_em_desenhos', coalesce((select jsonb_agg(jsonb_build_object('empresa', e.nome, 'desenho', g.dados ->> 'numero', 'revisao', g.dados ->> 'revisao', 'em', g.dados ->> 'em') order by g.dados ->> 'em') from registos g join empresas e on e.id = g.empresa_id where g.colecao = 'vistos' and g.dados ->> 'userId' = me::text), '[]'),
    'decisoes_em_autos_registadas', coalesce((select jsonb_agg(jsonb_build_object('empresa', e.nome, 'auto', g.dados ->> 'numero', 'decisao', g.dados ->> 'decisao', 'em', g.dados ->> 'em') order by g.dados ->> 'em') from registos g join empresas e on e.id = g.empresa_id where g.colecao = 'aprovacoes' and g.dados ->> 'userId' = me::text), '[]'),
    'projetos_em_que_participa', coalesce((select jsonb_agg(jsonb_build_object('empresa', e.nome, 'papel', p.papel, 'convidado', not p.interno, 'desde', p.criado_em)) from projeto_membros p join empresas e on e.id = p.empresa_id where p.user_id = me), '[]'),
    'registos_escritos_por_si', coalesce((select jsonb_agg(jsonb_build_object('empresa', x.nome, 'tipo', x.colecao, 'quantos', x.n)) from (select e.nome, g.colecao, count(*) n from registos g join empresas e on e.id = g.empresa_id where g.criado_por = me group by e.nome, g.colecao) x), '[]'),
    'registos_alterados_por_si', coalesce((select jsonb_agg(jsonb_build_object('empresa', x.nome, 'tipo', x.colecao, 'quantos', x.n)) from (select e.nome, g.colecao, count(*) n from registos g join empresas e on e.id = g.empresa_id where g.atualizado_por = me group by e.nome, g.colecao) x), '[]'),
    'nota', 'Os registos de obra (orçamentos, autos, fotografias…) pertencem à empresa e são exportados pelo administrador em Definições.'
  ) into r;
  return r;
end $$;

-- Direito ao apagamento: apaga a conta e tira o nome da pessoa do histórico.
-- Recusa se a pessoa for a única administradora de uma empresa com outras pessoas (tem de passar a administração antes).
create or replace function public.apagar_minha_conta() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); em text := lower(auth.jwt() ->> 'email'); e record;
begin
  if me is null then raise exception 'sem sessão'; end if;
  for e in select m.empresa_id from membros m where m.user_id = me and m.papel = 'admin' loop
    if not exists (select 1 from membros x where x.empresa_id = e.empresa_id and x.papel = 'admin' and x.user_id <> me and x.ativo)
       and exists (select 1 from membros x where x.empresa_id = e.empresa_id and x.user_id <> me) then
      raise exception 'É o único administrador de uma empresa com outras pessoas. Passe a administração a outra pessoa antes de apagar a conta.';
    end if;
  end loop;
  -- empresas onde é a única pessoa: apagam-se com os seus dados
  delete from empresas where id in (select m.empresa_id from membros m where m.user_id = me)
    and not exists (select 1 from membros x where x.empresa_id = empresas.id and x.user_id <> me);
  perform set_config('lpj.anonimizar', '1', true);
  update registos set atualizado_por = null where atualizado_por = me;
  -- o que escreveu fica nos projetos com o nome como autor (a confirmar pelo advogado); a ligação à conta apagada sai.
  update registos set criado_por = null where criado_por = me;
  update registos set dados = jsonb_set(dados, '{who}', '"Utilizador apagado"') where colecao = 'historico' and lower(dados ->> 'who') = em;
  -- vistos dos desenhos e aprovações de autos: o nome e a hora ficam como prova (a confirmar pelo advogado); a ligação à conta apagada sai.
  update registos set dados = dados - 'userId' where colecao in ('vistos', 'aprovacoes') and dados ->> 'userId' = me::text;
  update acessos set user_id = null, email = null where user_id = me;
  update acessos set email = null where lower(email) = em;
  update acessos set detalhe = replace(lower(detalhe), em, 'utilizador apagado') where lower(detalhe) like '%' || em || '%';
  perform public.livro_anonimizar(me, em);
  perform set_config('lpj.anonimizar', '1', true);
  delete from convites where lower(email) = em;
  delete from projeto_membros where user_id is null and lower(email) = em;
  insert into acessos (empresa_id, user_id, email, evento) values (null, null, null, 'conta_apagada');
  delete from auth.users where id = me;
  perform set_config('lpj.anonimizar', '0', true);
end $$;

-- Guardar o registo de acessos 12 meses (agendar no Supabase com pg_cron, uma vez por mês).
create or replace function public.limpar_acessos() returns integer
language sql security definer set search_path = public as $$
  with d as (delete from acessos where criado_em < now() - interval '12 months' returning 1) select count(*)::int from d
$$;

grant execute on function public.registar_acesso(uuid, text, text), public.os_meus_dados(), public.apagar_minha_conta() to authenticated;
revoke execute on function public.limpar_acessos() from public, authenticated;


-- ---------- desenhos: só versões em vigor para quem não é projetista; revisões nunca se apagam ----------
-- Em vigor = estado "aprovado" (ou sem estado: desenhos antigos, de antes das revisões).
-- Veem todas as revisões: o administrador, os arquitetos e engenheiros da empresa e os convidados com esse papel no projeto.
create or replace function public.ve_revisoes(e uuid, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin(e)
    or exists (select 1 from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo and m.perfil in ('arquiteto', 'engenheiro'))
    or exists (select 1 from projeto_membros p where p.empresa_id = e and p.ref = ob and p.user_id = auth.uid() and p.papel in ('arquiteto', 'engenheiro'))
$$;
create or replace function public.desenho_em_vigor(d jsonb) returns boolean language sql immutable set search_path = public as $$
  select coalesce(d ->> 'estado', '') in ('', 'aprovado')
$$;
-- 3D e vídeos (media3d): quem carrega escolhe os perfis que veem (dados.quemVe, ex.: ["cliente","construtor"]).
-- Veem sempre: o administrador, os arquitetos (da empresa ou convidados no projeto), o responsável do projeto e quem carregou.
create or replace function public.media_visivel(e uuid, ob text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin(e)
    or coalesce(d ->> 'autorId', '') = coalesce(auth.uid()::text, '-')
    or exists (select 1 from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo
               and (m.perfil = 'arquiteto' or m.perfil in (select jsonb_array_elements_text(case when jsonb_typeof(d -> 'quemVe') = 'array' then d -> 'quemVe' else '[]'::jsonb end))))
    or exists (select 1 from projeto_membros p where p.empresa_id = e and p.ref = ob and p.user_id = auth.uid()
               and (p.papel in ('responsavel', 'arquiteto') or p.papel in (select jsonb_array_elements_text(case when jsonb_typeof(d -> 'quemVe') = 'array' then d -> 'quemVe' else '[]'::jsonb end))))
$$;
create or replace function public.desenho_visivel(e uuid, c text, ob text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select case c
    when 'desenhos' then public.desenho_em_vigor(d) or public.ve_revisoes(e, ob)
    when 'media3d' then public.media_visivel(e, ob, d)
    else true end
$$;
drop policy if exists registos_ler on public.registos;
create policy registos_ler on public.registos for select to authenticated
  using (public.pode_ler_reg(empresa_id, colecao, obra_id) and public.desenho_visivel(empresa_id, colecao, obra_id, dados));
drop policy if exists registos_alterar on public.registos;
create policy registos_alterar on public.registos for update to authenticated
  using (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por) and public.desenho_visivel(empresa_id, colecao, obra_id, dados))
  with check (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por));
drop policy if exists registos_apagar on public.registos;
create policy registos_apagar on public.registos for delete to authenticated
  using (public.pode_mudar_reg(empresa_id, colecao, obra_id, criado_por) and public.desenho_visivel(empresa_id, colecao, obra_id, dados));
-- os ficheiros seguem a mesma regra: o anexo de uma revisão antiga também não chega a quem não é projetista
create or replace function public.pode_ver_anexo(p_nome text, p_dono uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare e uuid;
begin
  begin e := ((storage.foldername(p_nome))[1])::uuid; exception when others then return false; end;
  if not (public.eh_membro(e) or public.convidado_em(e)) then return false; end if;
  if public.eh_admin(e) or p_dono = auth.uid() then return true; end if;
  return exists (select 1 from registos r where r.empresa_id = e and public.pode_ler_reg(e, r.colecao, r.obra_id)
                 and public.desenho_visivel(e, r.colecao, r.obra_id, r.dados)
                 and position(('"' || p_nome || '"') in r.dados::text) > 0)
      -- a captura de uma pergunta vê-se por quem pode ler a pergunta no livro de obra
      or (to_regclass('public.livro_obra') is not null and exists (select 1 from livro_obra l where l.empresa_id = e
                 and public.livro_pode_ler(l.empresa_id, l.obra_id, l.tipo, l.quem, l.para, l.para_papeis, l.dados)
                 and position(('"' || p_nome || '"') in l.dados::text) > 0));
end $$;
-- uma revisão aprovada ou substituída não se apaga nem se reescreve: só pode passar de aprovada a substituída
create or replace function public.revisoes_guardar() returns trigger
language plpgsql security definer set search_path = public as $$
declare ea text; en text;
begin
  if coalesce(current_setting('lpj.anonimizar', true), '') = '1' then return coalesce(new, old); end if;
  if coalesce(old.colecao, '') <> 'desenhos' then return coalesce(new, old); end if;
  ea := coalesce(old.dados ->> 'estado', '');
  if ea not in ('aprovado', 'substituido') then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if not exists (select 1 from empresas where id = old.empresa_id) then return old; end if;
    raise exception 'As revisões aprovadas ou substituídas dos desenhos não se apagam: ficam no histórico, marcadas como substituídas.';
  end if;
  en := coalesce(new.dados ->> 'estado', '');
  if (new.dados - 'estado' - 'substituidoPor' - 'substituidoEm') is distinct from (old.dados - 'estado' - 'substituidoPor' - 'substituidoEm')
     or new.obra_id is distinct from old.obra_id
     or not (en = ea or (ea = 'aprovado' and en = 'substituido')) then
    raise exception 'Uma revisão aprovada ou substituída não se altera. Para mudar o desenho, crie uma revisão nova.';
  end if;
  return new;
end $$;
drop trigger if exists registos_revisoes on public.registos;
create trigger registos_revisoes before update or delete on public.registos for each row execute function public.revisoes_guardar();

-- ---------- livro de obra: perguntas, aprovações de materiais e convites (não se edita nem apaga) ----------
create table if not exists public.livro_obra (
  id bigserial primary key,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  obra_id text,
  tipo text not null check (tipo in ('pergunta', 'resposta', 'material_proposta', 'material_validado', 'material_aprovado', 'material_rejeitado',
                                     'convite_enviado', 'convite_aceite', 'convite_retirado', 'convite_alterado')),
  ref text,                 -- a que se refere (a pergunta respondida, a ficha técnica, o convite)
  quem uuid default auth.uid(),
  nome text,
  papel text,
  para uuid[],              -- a quem se dirige (perguntas)
  para_papeis text[],       -- ou a que papéis (ex.: quem aprova materiais nesta obra)
  texto text,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists livro_obra_obra on public.livro_obra (empresa_id, obra_id, criado_em);
alter table public.livro_obra enable row level security;

create or replace function public.livro_guardar() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if tg_op = 'INSERT' then
    -- quem, nome, papel e data vêm sempre do servidor
    new.criado_em := now();
    if auth.uid() is not null then
      new.quem := auth.uid();
      select coalesce(nullif(x.nome, ''), x.email) as nome, x.perfil as papel into m from membros x where x.empresa_id = new.empresa_id and x.user_id = auth.uid();
      if not found then
        select coalesce(nullif(x.nome, ''), x.email, auth.jwt() ->> 'email') as nome, x.papel into m from projeto_membros x
          where x.empresa_id = new.empresa_id and x.ref = new.obra_id and x.user_id = auth.uid() limit 1;
      end if;
      new.nome := coalesce(m.nome, auth.jwt() ->> 'email'); new.papel := m.papel;
    end if;
    return new;
  end if;
  if coalesce(current_setting('lpj.anonimizar', true), '') = '1' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' and not exists (select 1 from empresas where id = old.empresa_id) then return old; end if;
  raise exception 'O livro de obra (perguntas, aprovações de materiais e convites) não se altera nem se apaga.';
end $$;
drop trigger if exists livro_guardar on public.livro_obra;
create trigger livro_guardar before insert or update or delete on public.livro_obra for each row execute function public.livro_guardar();

create or replace function public.livro_pode_ler(e uuid, ob text, t text, q uuid, pa uuid[], pp text[], d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.eh_membro(e) then not public.eh_encarregado(e) or t in ('pergunta', 'resposta') and (q = auth.uid() or auth.uid() = any(coalesce(pa, '{}')))
    else exists (select 1 from projeto_membros p where p.empresa_id = e and p.ref = ob and p.user_id = auth.uid() and not p.interno and (
      q = auth.uid() or auth.uid() = any(coalesce(pa, '{}')) or p.papel = any(coalesce(pp, '{}'))
      or (t like 'convite%' and lower(coalesce(d ->> 'email', '')) = lower(coalesce(auth.jwt() ->> 'email', '')))))
  end
$$;
drop policy if exists livro_ler on public.livro_obra;
create policy livro_ler on public.livro_obra for select to authenticated
  using (public.livro_pode_ler(empresa_id, obra_id, tipo, quem, para, para_papeis, dados));
drop policy if exists livro_escrever on public.livro_obra;
create policy livro_escrever on public.livro_obra for insert to authenticated
  with check (tipo not like 'convite%' and (
    (public.eh_membro(empresa_id) and public.na_obra(empresa_id, obra_id))
    or (obra_id is not null and public.no_projeto(empresa_id, obra_id))));
grant select, insert on public.livro_obra to authenticated;
grant usage on sequence public.livro_obra_id_seq to authenticated;
revoke update, delete on public.livro_obra from anon, authenticated;

-- os convites para projetos entram sozinhos no livro de obra
create or replace function public.livro_convites() returns trigger
language plpgsql security definer set search_path = public as $$
declare r projeto_membros; t text;
begin
  if coalesce(current_setting('lpj.anonimizar', true), '') = '1' then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then r := new; t := 'convite_enviado';
  elsif tg_op = 'DELETE' then r := old; t := 'convite_retirado';
    if not exists (select 1 from empresas where id = old.empresa_id) then return old; end if;
  elsif old.user_id is null and new.user_id is not null then r := new; t := 'convite_aceite';
  elsif new.papel is distinct from old.papel or new.ver is distinct from old.ver or new.escrever is distinct from old.escrever or new.aprovacao is distinct from old.aprovacao then r := new; t := 'convite_alterado';
  else return new; end if;
  if r.papel = 'responsavel' and t = 'convite_enviado' then return coalesce(new, old); end if;
  insert into livro_obra (empresa_id, obra_id, tipo, ref, texto, dados)
    values (r.empresa_id, r.ref, t, r.id::text, coalesce(nullif(r.nome, ''), r.email),
            jsonb_build_object('email', r.email, 'papel', r.papel, 'interno', r.interno, 'ver', r.ver, 'escrever', r.escrever, 'aprovacao', r.aprovacao, 'pedido', r.escrever_pedido));
  return coalesce(new, old);
end $$;
drop trigger if exists projeto_membros_livro on public.projeto_membros;
create trigger projeto_membros_livro after insert or update or delete on public.projeto_membros for each row execute function public.livro_convites();

-- apagar a conta: no livro de obra fica "Utilizador apagado" (o registo mantém-se, como prova)
create or replace function public.livro_anonimizar(me uuid, em text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('lpj.anonimizar', '1', true);
  update livro_obra set quem = null, nome = 'Utilizador apagado' where quem = me;
  update livro_obra set para = array_remove(para, me) where me = any(coalesce(para, '{}'));
  update livro_obra set dados = jsonb_set(dados, '{email}', '"utilizador apagado"') where lower(dados ->> 'email') = em;
end $$;
revoke execute on function public.livro_anonimizar(uuid, text) from public, anon, authenticated;

-- ---------- proteções finais (correr sempre no fim) ----------
-- O Supabase dá acesso a "anon" (sem sessão) às funções novas: nenhuma função da app é para quem não entrou.
revoke execute on all functions in schema public from anon, public;
-- Funções internas e de gatilho: nunca chamadas diretamente pela app.
revoke execute on function public.plano_efetivo(uuid), public.definir_plano(uuid, text, integer, integer), public.limpar_acessos(),
  public.ia_estado(uuid), public.internos_contar(uuid), public.convidado_pode(uuid, text, text, boolean),
  public.encarregado_no_projeto(uuid, text), public.projeto_novo(uuid, text, text),
  public.provas_guardar(), public.projeto_responsavel(), public.projeto_membros_validar(), public.limites_projetos(),
  public.limites_internos(), public.aprovacao_aplicar(), public.equip_horas_custo(), public.tocar_registo(), public.reg_membros(),
  public.revisoes_guardar(), public.livro_guardar(), public.livro_convites(), public.ve_revisoes(uuid, text)
  from authenticated;
grant execute on function public.desenho_visivel(uuid, text, text, jsonb), public.livro_pode_ler(uuid, text, text, uuid, uuid[], text[], jsonb), public.aprovar_convite(uuid, boolean) to authenticated;
alter default privileges in schema public revoke execute on functions from anon, public;
-- Caminho de pesquisa fixo em todas as funções.
alter function public.convidado_edita(text, text[]) set search_path = public;
alter function public.padrao_ver(text) set search_path = public;
alter function public.padrao_escrever(text) set search_path = public;
alter function public.projeto_ativo(text, jsonb) set search_path = public;
alter function public.colecoes_valores() set search_path = public;
alter function public.colecoes_internas() set search_path = public;
alter function public.empresa_proteger_plano() set search_path = public;
alter function public.equip_num(text) set search_path = public;
alter function public.equip_custo_hora(jsonb, jsonb) set search_path = public;
alter function public.planos_tocar() set search_path = public;
alter function public.ia_inicio_mes() set search_path = public;
alter function public.obra_membros_escrever() set search_path = public;
-- Funções de cálculo sem acesso a dados: podem ser usadas por quem tem sessão.
grant execute on function public.padrao_ver(text), public.padrao_escrever(text), public.convidado_edita(text, text[]),
  public.colecoes_valores(), public.colecoes_internas(), public.projeto_ativo(text, jsonb), public.equip_num(text),
  public.equip_custo_hora(jsonb, jsonb), public.ia_inicio_mes(), public.desenho_em_vigor(jsonb) to authenticated;

-- ---------- ocorrências e materiais da obra (encarregado, 15/12/2026) ----------
-- Os materiais registam quantidades, entregas e faltas, nunca valores: o encarregado vê-os e atualiza-os.
-- Os preços ficam nas propostas, encomendas e custos (coleções com valores).
create or replace function public.materiais_sem_valores() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.colecao = 'materiais' and (new.dados ?| array['preco','precoUnit','valor','custo','total','iva','desconto']) then
    raise exception 'Os materiais não guardam valores: o preço fica na encomenda ou no custo da obra.';
  end if;
  return new;
end $$;
drop trigger if exists materiais_sem_valores on registos;
create trigger materiais_sem_valores before insert or update on registos
  for each row when (new.colecao = 'materiais') execute function public.materiais_sem_valores();

-- ---------- desenhos, fichas técnicas, 3D e IFC (arquiteto e engenheiro, 15/12/2026) ----------
-- Coleções novas em "registos":
--   fichas   fichas técnicas propostas para a obra (estado: proposta, validada, aprovada, rejeitada). Sem valores.
--   mapas    linhas dos mapas (vãos, paredes, pavimentos, revestimentos, sanitários, estrutura), com ID e ficha.
--   media3d  renders, vídeos e 360°; dados.quemVe diz que perfis veem (ver media_visivel).
--   modelos  modelos IFC e o link de partilha do BIMx.
-- Quem aprova materiais numa obra fica no registo da obra: dados.aprovaMateriais = ["arquiteto"] (um nível)
-- ou ["arquiteto","cliente"] (dois níveis: o primeiro valida, o segundo aprova). Sem nada, aprova o arquiteto.
-- As perguntas e as decisões sobre materiais ficam no livro de obra (livro_obra), que não se altera nem se apaga.

-- quem carrega um 3D ou vídeo fica sempre a vê-lo (o servidor escreve dados.autorId)
create or replace function public.media_autor() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.dados := new.dados || jsonb_build_object('autorId', auth.uid()::text);
    else new.dados := new.dados || jsonb_build_object('autorId', coalesce(old.dados -> 'autorId', to_jsonb(auth.uid()::text))); end if;
  end if;
  return new;
end $$;
drop trigger if exists media_autor on registos;
create trigger media_autor before insert or update on registos
  for each row when (new.colecao = 'media3d') execute function public.media_autor();

-- as fichas técnicas não guardam preços (o encarregado e o dono de obra também as veem)
create or replace function public.fichas_sem_valores() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.dados ?| array['preco','precoUnit','valor','custo','total','iva','desconto'] then
    raise exception 'As fichas técnicas não guardam valores: o preço fica na proposta ou no custo da obra.';
  end if;
  -- a decisão (validada, aprovada, rejeitada) só se faz com decidir_ficha, que a escreve no livro de obra
  if coalesce(current_setting('lpj.ficha_decisao', true), '') <> '1' then
    if coalesce(new.dados ->> 'estado', 'proposta') <> 'proposta'
       and (tg_op = 'INSERT' or coalesce(new.dados ->> 'estado', '') is distinct from coalesce(old.dados ->> 'estado', '')) then
      raise exception 'A aprovação de uma ficha técnica faz-se pelo botão Aprovar, por quem aprova materiais nesta obra.';
    end if;
    -- uma ficha já validada ou decidida não se altera (quem aprova a seguir tem de ver o mesmo que foi validado): propõe-se outra
    if tg_op = 'UPDATE' and coalesce(old.dados ->> 'estado', 'proposta') in ('validada', 'aprovada', 'rejeitada') and new.dados is distinct from old.dados then
      raise exception 'Uma ficha técnica validada, aprovada ou rejeitada não se altera: proponha uma ficha nova.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists fichas_sem_valores on registos;
create trigger fichas_sem_valores before insert or update on registos
  for each row when (new.colecao = 'fichas') execute function public.fichas_sem_valores();
create or replace function public.fichas_nao_apagar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('lpj.anonimizar', true), '') = '1' then return old; end if;
  if not exists (select 1 from empresas where id = old.empresa_id) then return old; end if;
  if coalesce(old.dados ->> 'estado', 'proposta') <> 'proposta' then
    raise exception 'Uma ficha técnica validada, aprovada ou rejeitada não se apaga: fica no histórico da obra.';
  end if;
  return old;
end $$;
drop trigger if exists fichas_nao_apagar on registos;
create trigger fichas_nao_apagar before delete on registos
  for each row when (old.colecao = 'fichas') execute function public.fichas_nao_apagar();

-- papéis da pessoa nesta obra (perfil na empresa, se estiver na obra, e papéis como convidada)
create or replace function public.papeis_na_obra(e uuid, ob text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x), '{}') from (
    select m.perfil as x from membros m where m.empresa_id = e and m.user_id = auth.uid() and m.ativo and public.na_obra(e, ob)
    union select p.papel from projeto_membros p where p.empresa_id = e and p.ref = ob and p.user_id = auth.uid()
  ) t where x is not null
$$;
-- Quem aprova materiais nesta obra: só arquiteto, project manager ou dono de obra, no máximo 2 níveis, sem repetidos.
-- Sem nada válido, aprova o arquiteto.
create or replace function public.niveis_materiais(e uuid, ob text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select array_agg(x order by n) from (
      select x, min(n) as n from registos o, jsonb_array_elements_text(case when jsonb_typeof(o.dados -> 'aprovaMateriais') = 'array' then o.dados -> 'aprovaMateriais' else '[]'::jsonb end) with ordinality as t(x, n)
      where o.empresa_id = e and o.colecao = 'obras' and o.id = ob and x in ('arquiteto', 'pm', 'cliente')
      group by x order by min(n) limit 2) v), array['arquiteto'])
$$;
-- Decidir uma ficha técnica: valida (1.º de 2 níveis), aprova ou rejeita. Fica no livro de obra.
create or replace function public.decidir_ficha(p_empresa uuid, p_id text, p_decisao text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r registos; niveis text[]; meus text[]; est text; novo text; tipo text; nivel text;
begin
  if p_decisao not in ('aprovar', 'rejeitar') then raise exception 'Decisão desconhecida.'; end if;
  select * into r from registos where empresa_id = p_empresa and colecao = 'fichas' and id = p_id;
  if not found or not public.pode_ler_reg(p_empresa, 'fichas', r.obra_id) then raise exception 'Ficha técnica não encontrada.'; end if;
  niveis := public.niveis_materiais(p_empresa, r.obra_id);
  est := coalesce(r.dados ->> 'estado', 'proposta');
  if est not in ('proposta', 'validada') then raise exception 'Esta ficha técnica já foi decidida.'; end if;
  meus := public.papeis_na_obra(p_empresa, r.obra_id);
  -- nível a decidir: o 1.º enquanto está proposta; o 2.º depois de validada
  -- (se entretanto a obra passou a ter um só nível, decide esse)
  nivel := case when est = 'validada' and array_length(niveis, 1) > 1 then niveis[2] else niveis[1] end;
  if not coalesce(nivel = any(meus), false) then
    raise exception 'Nesta obra, esta decisão cabe a: %.', nivel;
  end if;
  if p_decisao = 'rejeitar' then novo := 'rejeitada'; tipo := 'material_rejeitado';
  elsif est = 'proposta' and array_length(niveis, 1) > 1 then novo := 'validada'; tipo := 'material_validado';
  else novo := 'aprovada'; tipo := 'material_aprovado'; end if;
  perform set_config('lpj.ficha_decisao', '1', true);
  update registos set dados = dados || jsonb_build_object('estado', novo, 'decididoEm', now()) where empresa_id = p_empresa and colecao = 'fichas' and id = p_id;
  perform set_config('lpj.ficha_decisao', '', true);
  insert into livro_obra (empresa_id, obra_id, tipo, ref, texto, para_papeis, dados)
    values (p_empresa, r.obra_id, tipo, p_id, nullif(trim(coalesce(p_nota, '')), ''), niveis, jsonb_build_object('ficha', r.dados ->> 'nome', 'niveis', niveis));
  return jsonb_build_object('estado', novo);
end $$;
-- quem propõe uma ficha deixa a proposta no livro de obra (para quem aprova a ver)
create or replace function public.fichas_livro() returns trigger
language plpgsql security definer set search_path = public as $$
declare niveis text[];
begin
  if tg_op <> 'INSERT' then return new; end if;
  niveis := public.niveis_materiais(new.empresa_id, new.obra_id);
  insert into livro_obra (empresa_id, obra_id, tipo, ref, texto, para_papeis, dados)
    values (new.empresa_id, new.obra_id, 'material_proposta', new.id, new.dados ->> 'nome', niveis, jsonb_build_object('ficha', new.dados ->> 'nome'));
  return new;
end $$;
drop trigger if exists fichas_livro on registos;
create trigger fichas_livro after insert on registos
  for each row when (new.colecao = 'fichas') execute function public.fichas_livro();

-- os mapas também não guardam preços (o encarregado vê-os)
create or replace function public.mapas_sem_valores() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.dados ?| array['preco','precoUnit','valor','custo','total','iva','desconto'] then
    raise exception 'Os mapas não guardam valores: o preço fica na proposta ou no custo da obra.';
  end if;
  return new;
end $$;
drop trigger if exists mapas_sem_valores on registos;
create trigger mapas_sem_valores before insert or update on registos
  for each row when (new.colecao = 'mapas') execute function public.mapas_sem_valores();

revoke execute on function public.media_autor(), public.fichas_sem_valores(), public.fichas_nao_apagar(), public.fichas_livro(), public.mapas_sem_valores() from authenticated;
grant execute on function public.decidir_ficha(uuid, text, text, text), public.papeis_na_obra(uuid, text), public.media_visivel(uuid, text, jsonb), public.niveis_materiais(uuid, text) to authenticated;
