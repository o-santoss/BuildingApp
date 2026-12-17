\set ON_ERROR_STOP 0
-- Áreas da empresa por pessoa (17/12/2026): o administrador dá a faturação à contabilidade.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Admin') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','conta@exemplo.pt','construtor');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{}'),(:'empresa','autos','a1','ob1','{}'),(:'empresa','custos','c1','ob1','{}'),
 (:'empresa','clientes','cl1',null,'{}'),(:'empresa','trabalhadores','w1',null,'{"custoHora":10}');
select pg_temp.como('22222222-2222-2222-2222-222222222222','conta@exemplo.pt');
select public.aceitar_convites() as a;
select 'sem áreas: não vê obras nem autos' t, count(*) as "esperado 0" from registos where colecao in ('obras','autos','custos','clientes');
-- a própria pessoa não se dá áreas (não muda nada)
update membros set areas='{"fat":2,"pess":2}' where user_id=auth.uid();
select 'continua sem autos' t, count(*) as "esperado 0" from registos where colecao='autos';
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update membros set areas='{"fat":1}' where email='conta@exemplo.pt';
select pg_temp.como('22222222-2222-2222-2222-222222222222','conta@exemplo.pt');
select 'vê os autos de todas as obras' t, count(*) as "esperado 1" from registos where colecao='autos';
select 'vê as obras e os clientes (para a faturação)' t, count(*) as "esperado 2" from registos where colecao in ('obras','clientes');
select 'não vê custos nem trabalhadores' t, count(*) as "esperado 0" from registos where colecao in ('custos','trabalhadores');
-- só vê: não cria autos (falha)
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','autos','a2','ob1','{}');
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update membros set areas='{"fat":2}' where email='conta@exemplo.pt';
select pg_temp.como('22222222-2222-2222-2222-222222222222','conta@exemplo.pt');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','autos','a3','ob1','{}');
select 'com edição já cria autos' t, count(*) as "esperado 2" from registos where colecao='autos';
-- mas não cria obras (falha)
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"x":1}') on conflict (empresa_id,colecao,id) do update set dados=excluded.dados;
