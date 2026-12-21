-- Áreas da empresa por pessoa (17/12/2026): o administrador pode dar a um funcionário que não é administrador
-- acesso a áreas da empresa, para ver ou para editar. Ex.: a contabilidade vê a faturação sem gerir pessoas.
-- membros.areas = {"fat": 1, "custos": 2, ...} com 1 = vê e 2 = edita. Áreas:
--   fat    Faturação a clientes (autos, aprovações, pagamentos, trabalhos a mais, de todas as obras)
--   custos Custos (faturas recebidas, despesas, contas com o Estado, resultados, de todas as obras)
--   cad    Registos (clientes, fornecedores, subempreiteiros)
--   pess   Equipas (trabalhadores e salários, equipas)
--   precos Base de preços
-- Quem vê faturação ou custos vê também a lista das obras e dos projetos (só ler), para saber de que obra é cada valor.
-- Só o administrador muda as áreas (a regra membros_gerir já o garante). O encarregado da empresa continua sem valores.

alter table public.membros add column if not exists areas jsonb not null default '{}'::jsonb;

create or replace function public.colecoes_da_area(a text, escrita boolean) returns text[] language sql immutable as $$
  select case a
    when 'fat' then array['autos','aprovacoes','parcelas','tma'] || case when escrita then array[]::text[] else array['obras','projetos','clientes'] end
    when 'custos' then array['custos','despesas','taxas','comissoes','fases','partes'] || case when escrita then array[]::text[] else array['obras','projetos','fornecedores','subempreiteiros'] end
    when 'cad' then array['clientes','fornecedores','subempreiteiros']
    when 'pess' then array['trabalhadores','equipas','recursos','colaboradores']
    when 'precos' then array['artigostipo']
    else array[]::text[] end
$$;
-- Esta pessoa recebeu do administrador acesso a esta coleção (em todas as obras)?
create or replace function public.por_area(e uuid, c text, escrita boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from membros m, jsonb_each_text(m.areas) a
    where m.empresa_id = e and m.user_id = auth.uid() and m.ativo and m.perfil <> 'cliente'
      and a.value ~ '^[0-9]+$' and a.value::int >= case when escrita then 2 else 1 end
      and c = any(public.colecoes_da_area(a.key, escrita)))
$$;

create or replace function public.interno_permitido(e uuid, c text, escrita boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin(e) or not (c = any(public.colecoes_internas()))
    or (not escrita and c in ('config', 'equipas', 'equipamentos', 'equiphoras'))
    or (escrita and c in ('historico', 'equiphoras'))
    or public.por_area(e, c, escrita)
$$;

create or replace function public.pode_ler_reg(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(e)
    then public.pode_ler(e, c)
         and (((public.na_obra(e, ob) or public.projeto_novo(e, c, ob)) and public.interno_pode(e, c, ob, false))
              or public.por_area(e, c, false))
         and not (c = any(public.colecoes_valores()) and public.encarregado_no_projeto(e, ob))
    else public.convidado_pode(e, c, ob, false) end
$$;
create or replace function public.pode_criar_reg(e uuid, c text, ob text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.eh_membro(e)
    then public.pode_escrever(e, c) and not (c = any(public.colecoes_valores()) and public.encarregado_no_projeto(e, ob))
         and (((public.na_obra(e, ob) or public.projeto_novo(e, c, ob)) and public.interno_pode(e, c, ob, true))
              or public.por_area(e, c, true))
    else c not in ('obras', 'projetos') and public.convidado_pode(e, c, ob, true) end
$$;
