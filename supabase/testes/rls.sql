\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
-- Luís cria a empresa
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','PM@exemplo.pt','pm');
insert into convites(empresa_id,email,perfil) values (:'empresa','cliente@exemplo.pt','cliente');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"codigo":"OB-1"}'),(:'empresa','custos','c1','ob1','{"valor":100}');
insert into storage.objects(bucket_id,name) values ('anexos',:'empresa'||'/x.pdf');
select 'luis registos' t,count(*) from registos;
-- PM aceita o convite
select pg_temp.como('22222222-2222-2222-2222-222222222222','pm@exemplo.pt');
select 'pm antes' t,count(*) from registos;
select public.aceitar_convites() as aceites;
select 'pm depois (0: ainda sem obras atribuídas)' t,count(*) from registos;
select 'pm perfil' t,perfil,papel from membros where user_id=auth.uid();
insert into registos(empresa_id,colecao,id,dados) values (:'empresa','tma','t1','{}');
select 'pm pode convidar? (deve falhar)' t;
insert into convites(empresa_id,email) values (:'empresa','x@y.pt');
-- outra pessoa sem convite
select pg_temp.como('33333333-3333-3333-3333-333333333333','outra@empresa.pt');
select 'estranho registos (0)' t,count(*) from registos;
select 'estranho empresas (0)' t,count(*) from empresas;
select 'estranho anexos (0)' t,count(*) from storage.objects;
insert into registos(empresa_id,colecao,id,dados) values (:'empresa','obras','hack','{}');
select 'estranho cria a sua empresa' t, public.criar_empresa('Outra Lda') is not null;
select 'estranho continua sem ver a 1.ª' t,count(*) from registos;
-- cliente aceita convite mas não lê dados internos
select pg_temp.como('44444444-4444-4444-4444-444444444444','cliente@exemplo.pt');
select public.aceitar_convites();
select 'cliente registos (0)' t,count(*) from registos;
select 'cliente vê empresa (1)' t,count(*) from empresas;
-- Luís vê tudo e o anexo
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'luis registos (3)' t,count(*) from registos;select 'luis anexos (1)' t,count(*) from storage.objects;
select 'membros' t,email,perfil,papel from membros order by email;
select 'atualizado_por' t,count(*) from registos where atualizado_por is not null;
