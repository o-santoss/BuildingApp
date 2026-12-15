\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Exemplos Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
select 'tenta gravar dados de exemplo (devem falhar todos)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ex1','ex1','{"nome":"Obra (exemplo)","exemplo":true}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','autos','ex2','ob1','{"numero":1,"estado":"faturado","exemplo":true}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','clientes','ex3',null,'{"nome":"x","exemplo":"sim"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"nome":"Obra real"}');
update registos set dados=dados||'{"exemplo":true}' where id='ob1';
select 'só ficou a obra real, sem marca de exemplo' t,string_agg(id||':'||coalesce(dados->>'exemplo','-'),',') from registos where empresa_id=:'empresa';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob2','ob2','{"nome":"Outra","exemplo":false}');
select 'exemplo:false é aceite' t,count(*) from registos where id='ob2';
