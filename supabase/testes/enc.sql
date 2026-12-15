\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','enc@exemplo.pt','encarregado');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{}'),(:'empresa','custos','c1','ob1','{"valor":100}'),(:'empresa','orcamentos','o1','ob1','{}'),(:'empresa','planos','p1','ob1','{}'),(:'empresa','trabalhadores','t1',null,'{}'),(:'empresa','mensagens','m1','ob1','{}');
insert into obra_membros(empresa_id,obra_id,user_id,perfil) values (:'empresa','ob1','44444444-4444-4444-4444-444444444444','encarregado');
select pg_temp.como('44444444-4444-4444-4444-444444444444','enc@exemplo.pt');
select public.aceitar_convites() as aceites;
select 'ENC perfil' t,perfil from membros where user_id=auth.uid();
select 'ENC lê (esperado ob1,p1; sem trabalhadores)' t,string_agg(id,',' order by id) from registos;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','presencas','pr1','ob1','{"estado":"presente"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','diario','ob1_d','ob1','{"texto":"x"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','fotos','f1','ob1','{}');
update registos set dados='{"estado":"falta"}' where id='pr1';
select 'ENC escreveu presença, diário e foto (3)' t,count(*) from registos where colecao in ('presencas','diario','fotos');
select 'ENC tenta criar custo (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','custos','hack','ob1','{}');
update registos set dados='{}' where id='c1';
delete from registos where id='ob1';
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'LUIS vê tudo (esperado 9)' t,count(*) from registos;
select 'custo intacto (100)' t,dados->>'valor' from registos where id='c1';
select 'obra intacta (1)' t,count(*) from registos where id='ob1';
select 'presença = falta' t,dados->>'estado' from registos where id='pr1';
