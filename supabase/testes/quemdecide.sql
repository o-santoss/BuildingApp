\set ON_ERROR_STOP 0
\pset footer off
-- «Quem decide» por obra (18/12/2026). Erros esperados: 3 ("deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select public.criar_empresa('Construções D, Lda','Admin') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','ana@exemplo.pt','pm'),(:'empresa','rui@exemplo.pt','construtor');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}'),
 (:'empresa','tma','t1','ob1','{"desig":"Pavimento","estado":"proposto","valor":800}'),
 (:'empresa','tma','t2','ob1','{"desig":"Rodapé","estado":"proposto","valor":100}'),
 (:'empresa','desenhos','d1','ob1','{"numero":"A01","estado":"estudo"}');
select pg_temp.como('22222222-2222-2222-2222-222222222222','ana@exemplo.pt'); select public.aceitar_convites() as a;
select pg_temp.como('33333333-3333-3333-3333-333333333333','rui@exemplo.pt'); select public.aceitar_convites() as a;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values
 (:'empresa','ob1','22222222-2222-2222-2222-222222222222','pm',true),(:'empresa','ob1','33333333-3333-3333-3333-333333333333','construtor',true);
-- sem ninguém escolhido, qualquer pessoa com acesso aprova (como antes)
select pg_temp.como('33333333-3333-3333-3333-333333333333','rui@exemplo.pt');
update registos set dados=dados||'{"estado":"aprovado"}' where id='t2';
select 'sem delegação, o Rui aprova' t, dados->>'estado' as "esperado aprovado" from registos where id='t2';
select 'o Rui não é responsável: mudar quem decide (deve falhar)' t;
update registos set dados=dados||'{"decide":{"tma":"33333333-3333-3333-3333-333333333333"}}' where colecao='obras' and id='ob1';
-- o administrador entrega os trabalhos a mais e os desenhos à Ana
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update registos set dados=dados||'{"decide":{"tma":"22222222-2222-2222-2222-222222222222","desenhos":"22222222-2222-2222-2222-222222222222"}}' where colecao='obras' and id='ob1';
select pg_temp.como('33333333-3333-3333-3333-333333333333','rui@exemplo.pt');
select 'com delegação, o Rui aprovar um trabalho a mais (deve falhar)' t;
update registos set dados=dados||'{"estado":"aprovado"}' where id='t1';
select 'o Rui publicar um desenho (deve falhar)' t;
update registos set dados=dados||'{"estado":"aprovado"}' where id='d1';
update registos set dados=dados||'{"valor":850}' where id='t1';
select 'o Rui continua a editar o resto' t, dados->>'valor' as "esperado 850", dados->>'estado' as "esperado proposto" from registos where id='t1';
select pg_temp.como('22222222-2222-2222-2222-222222222222','ana@exemplo.pt');
update registos set dados=dados||'{"estado":"aprovado"}' where id in ('t1','d1');
select 'a Ana aprova os dois' t, count(*) as "esperado 2" from registos where id in ('t1','d1') and dados->>'estado'='aprovado';
