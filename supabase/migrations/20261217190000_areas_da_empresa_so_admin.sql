-- Dois menus (17/12/2026): só o administrador da empresa (conta subscrita) gere a empresa.
-- Quem não é administrador vê apenas os projetos onde está, com o papel que tem em cada projeto.
-- Por isso, os dados internos da empresa (clientes, fornecedores, trabalhadores e salários, equipas de custos,
-- despesas, taxas, histórico, definições…) deixam de ser lidos e escritos por quem não é administrador.
-- Ficam as exceções de que o trabalho nos projetos precisa: ler as definições, as equipas e os equipamentos
-- (para as presenças e as horas das máquinas) e registar histórico e horas de equipamentos.
-- O nome e a categoria dos trabalhadores continuam a chegar pela função equipa_basica (sem custos).
-- As regras do encarregado (nunca valores) não mudam.

create or replace function public.interno_permitido(e uuid, c text, escrita boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin(e) or not (c = any(public.colecoes_internas()))
    or (not escrita and c in ('config', 'equipas', 'equipamentos', 'equiphoras'))
    or (escrita and c in ('historico', 'equiphoras'))
$$;

create or replace function public.pode_ler(e uuid, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_membro(e) and public.interno_permitido(e, c, false) and (not public.eh_encarregado(e)
    or c in ('config','obras','planos','presencas','equipas','fotos','diario','desenhos','tarefas','vistos','equipamentos','equiphoras','reunioes','ocorrencias','materiais','fichas','mapas','media3d','modelos'))
$$;

create or replace function public.pode_escrever(e uuid, c text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_membro(e) and public.interno_permitido(e, c, true)
    and (not public.eh_encarregado(e) or c in ('presencas','fotos','diario','tarefas','historico','vistos','equiphoras','reunioes','ocorrencias','materiais'))
$$;

