\set ON_ERROR_STOP 1
\pset footer off
insert into auth.users values ('a1000000-0000-0000-0000-0000000000a1','a@x.pt') on conflict do nothing;
select set_config('request.jwt.claim.sub','a1000000-0000-0000-0000-0000000000a1',false), set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-0000000000a1","email":"a@x.pt"}',false) \gset
set role authenticated;
select public.criar_empresa('Ateliê','Ana') as e \gset
reset role; select public.definir_plano(:'e','teste',null,null);
alter table public.registos disable trigger user;
insert into public.registos(empresa_id,colecao,id,obra_id,dados) values (:'e','projetos','pj1',null,'{"id":"pj1"}'),(:'e','fases','f1',null,'{"id":"f1","projetoId":"pj1"}'),(:'e','docs','d1',null,'{"id":"d1","projetoId":"pj1"}'),(:'e','despesas','x1',null,'{"id":"x1"}');
alter table public.registos enable trigger user;
\o /dev/null
\i supabase/migrations/20261216000000_estado_inicial.sql
\o
select string_agg(colecao||'='||coalesce(obra_id,'-'),' ' order by colecao) as "esperado: despesas=- docs=pj1 fases=pj1 projetos=pj1" from public.registos where empresa_id=:'e' and colecao in ('projetos','fases','docs','despesas');
