\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Autos Teste, Lda','Luís Jasmins') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{}'),(:'empresa','autos','au1','ob1','{"numero":1,"estado":"enviado"}');
select 'tenta aprovar sem registo (deve falhar)' t;
update registos set dados=dados||'{"estado":"aprovado"}' where id='au1';
update registos set dados=dados||'{"estado":"faturado"}' where id='au1';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','autos','au9','ob1','{"numero":9,"estado":"faturado"}');
select 'auto continua enviado' t,dados->>'estado' from registos where id='au1';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','ap1','ob1','{"autoId":"au1","decisao":"aprovado","entidade":"fisc","nome":"Eng.ª Fiscal","dataAprov":"2026-12-12","registadoPor":"Outro","em":"2020-01-01T00:00:00Z"}');
select 'registo com quem registou e hora do servidor' t,dados->>'registadoPor',(dados->>'em')::timestamptz::date=current_date hoje,dados->>'entidade' from registos where id='ap1';
update registos set dados=dados||'{"estado":"aprovado"}' where id='au1';
select 'com registo, aprova' t,dados->>'estado' from registos where id='au1';
update registos set dados=dados||'{"estado":"faturado"}' where id='au1';
select 'e fatura' t,dados->>'estado' from registos where id='au1';
select 'tenta alterar ou apagar a aprovação (deve falhar)' t;
update registos set dados=dados||'{"nome":"x"}' where id='ap1';
delete from registos where id='ap1';
-- anulação
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','autos','au2','ob1','{"numero":2,"estado":"enviado"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','ap2','ob1','{"autoId":"au2","decisao":"aprovado"}');
select pg_sleep(1.1);
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','ap3','ob1','{"autoId":"au2","decisao":"anulado","motivo":"engano"}');
select 'depois de anulada não aprova (deve falhar)' t;
update registos set dados=dados||'{"estado":"aprovado"}' where id='au2';
select 'au2 continua enviado' t,dados->>'estado' from registos where id='au2';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','autos','ex1','ob1','{"numero":5,"estado":"faturado","exemplo":true}');
select 'auto de exemplo recusado (0)' t,count(*) from registos where id='ex1';
reset role;
select set_config('lpj.anonimizar','1',false);
delete from empresas where id=:'empresa';
select 'empresa apagada leva tudo (0)' t,count(*) from registos where empresa_id=:'empresa';
