\set ON_ERROR_STOP 0
\pset footer off
-- Convites de projeto sem limite de convidados com edição (18/12/2026): seguem logo e todos editam.
-- Antes havia um limite de 3 (decisão de 14/12/2026). Erros esperados: 1 (marcado "deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('d1000000-0000-0000-0000-000000000001','pm@empresa.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','pm@empresa.pt','pm');
select pg_temp.como('d1000000-0000-0000-0000-000000000001','pm@empresa.pt'); select public.aceitar_convites();
-- o PM cria a obra (fica responsável) e convida 5 engenheiros com edição
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob1','e1@fora.pt','E1','engenheiro'),(:'empresa','ob1','e2@fora.pt','E2','engenheiro'),
 (:'empresa','ob1','e3@fora.pt','E3','engenheiro'),(:'empresa','ob1','e4@fora.pt','E4','engenheiro'),
 (:'empresa','ob1','e5@fora.pt','E5','engenheiro');
select 'os 5 convites seguem logo' t,count(*) as "esperado 5" from projeto_membros where ref='ob1' and not interno;
select 'todos editam' t,count(*) filter (where public.convidado_edita(papel,escrever)) as "esperado 5" from projeto_membros where ref='ob1' and not interno;
select 'nenhum fica pendente' t,count(*) as "esperado 0" from projeto_membros where aprovacao='pendente';
-- vários convidados com as mesmas permissões
update projeto_membros set escrever=array['desenhos','tarefas'] where ref='ob1' and not interno;
select 'os 5 com as mesmas permissões' t,count(distinct escrever) as "esperado 1",count(*) as "esperado 5" from projeto_membros where ref='ob1' and not interno and escrever=array['desenhos','tarefas'];
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'o administrador tenta aprovar um convite que não está pendente (deve falhar)' t;
select public.aprovar_convite((select id from projeto_membros where email='e5@fora.pt'),true);
