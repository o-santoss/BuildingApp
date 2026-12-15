\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('55555555-5555-5555-5555-555555555555','enc2@exemplo.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Vistos Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,nome,perfil) values (:'empresa','enc2@exemplo.pt','Rui Encarregado','encarregado');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{}'),(:'empresa','desenhos','d1','ob1','{"numero":"A-1","revisao":"1","estado":"aprovado"}');
insert into obra_membros(empresa_id,obra_id,user_id,perfil) values (:'empresa','ob1','55555555-5555-5555-5555-555555555555','encarregado');
select pg_temp.como('55555555-5555-5555-5555-555555555555','enc2@exemplo.pt');
select public.aceitar_convites() as aceites;
update membros set nome='Rui Encarregado' where user_id=auth.uid();
-- o telemóvel tenta mentir no nome e na hora
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','vistos','d1__x','ob1','{"desenhoId":"d1","nome":"Outra Pessoa","em":"2020-01-01T00:00:00Z"}');
select 'ENC gravou visto; nome do servidor (Rui Encarregado)' t,dados->>'nome',dados->>'perfil' from registos where id='d1__x';
select 'hora do servidor (hoje)' t,(dados->>'em')::timestamptz::date=current_date ok,dados->>'emAparelho' aparelho from registos where id='d1__x';
select 'ENC tenta alterar o visto (deve falhar)' t;
update registos set dados='{}' where id='d1__x';
delete from registos where id='d1__x';
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'ADMIN vê o visto' t,count(*) from registos where colecao='vistos';
select 'ADMIN tenta apagar o visto (deve falhar)' t;
delete from registos where id='d1__x';
update registos set dados=dados||'{"nome":"x"}' where id='d1__x';
select 'visto intacto (Rui Encarregado)' t,dados->>'nome' from registos where id='d1__x';
reset role;
select set_config('lpj.anonimizar','1',false);
delete from empresas where id=:'empresa';
select 'empresa apagada leva os vistos (0)' t,count(*) from registos where empresa_id=:'empresa';
