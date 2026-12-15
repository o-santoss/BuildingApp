\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','enc@exemplo.pt','encarregado'),(:'empresa','pm@exemplo.pt','pm');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"codigo":"OB-1"}'),(:'empresa','obras','ob2','ob2','{"codigo":"OB-2"}'),
 (:'empresa','trabalhadores','t1',null,'{"nome":"António","categoria":"Pedreiro","custoHora":12.5,"custoHoraExtra":15,"nif":"999"}'),
 (:'empresa','fotos','f1','ob1',('{"obraId":"ob1","anexo":{"id":"'||:'empresa'||'/a1.jpg","sb":1}}')::jsonb),
 (:'empresa','fotos','f2','ob2',('{"obraId":"ob2","anexo":{"id":"'||:'empresa'||'/a2.jpg","sb":1}}')::jsonb),
 (:'empresa','custos','c1','ob1',('{"obraId":"ob1","faturaAnexo":{"id":"'||:'empresa'||'/fat.pdf","sb":1}}')::jsonb),
 (:'empresa','config','empresa',null,'{"nome":"x"}');
insert into storage.objects(bucket_id,name,owner) values ('anexos',:'empresa'||'/a1.jpg','11111111-1111-1111-1111-111111111111'),('anexos',:'empresa'||'/a2.jpg','11111111-1111-1111-1111-111111111111'),('anexos',:'empresa'||'/fat.pdf','11111111-1111-1111-1111-111111111111');
-- encarregado entra, ainda sem obras
select pg_temp.como('44444444-4444-4444-4444-444444444444','enc@exemplo.pt');select public.aceitar_convites();
select 'ENC sem obras: registos (esperado empresa)' t,string_agg(id,',' order by id) from registos;
-- o Luís atribui a obra 1 ao encarregado
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
insert into obra_membros(empresa_id,obra_id,user_id,perfil) values (:'empresa','ob1','44444444-4444-4444-4444-444444444444','encarregado');
select pg_temp.como('44444444-4444-4444-4444-444444444444','enc@exemplo.pt');
select 'ENC com ob1: registos (esperado empresa,f1,ob1)' t,string_agg(id,',' order by id) from registos;
select 'ENC equipa sem custo (esperado sem custoHora)' t,dados from public.equipa_basica(:'empresa');
select 'ENC anexos (esperado só a1.jpg)' t,string_agg(split_part(name,'/',2),',' order by name) from storage.objects;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','presencas','p1','ob1','{}');
select 'ENC presença noutra obra (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','presencas','p2','ob2','{}');
select 'ENC carrega foto e vê-a' t;
insert into storage.objects(bucket_id,name,owner) values ('anexos',:'empresa'||'/nova.jpg','44444444-4444-4444-4444-444444444444');
select 'ENC vê a sua foto' t,count(*) from storage.objects where name like '%nova.jpg';
-- PM sem obras atribuídas vê tudo; com obra atribuída fica limitado
select pg_temp.como('22222222-2222-2222-2222-222222222222','pm@exemplo.pt');select public.aceitar_convites();
select 'PM sem obras: registos (esperado empresa,t1: nada das obras)' t,string_agg(id,',' order by id) from registos;
select 'PM sem obras: anexos (esperado 0)' t,count(*) from storage.objects;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
insert into obra_membros(empresa_id,obra_id,user_id,perfil) values (:'empresa','ob2','22222222-2222-2222-2222-222222222222','pm');
select pg_temp.como('22222222-2222-2222-2222-222222222222','pm@exemplo.pt');
select 'PM com ob2: registos (esperado empresa,f2,ob2,t1)' t,string_agg(id,',' order by id) from registos;
select 'PM com ob2: anexos (esperado a2.jpg)' t,string_agg(split_part(name,'/',2),',' order by name) from storage.objects;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'LUIS vê tudo: registos (esperado 8)' t,count(*) from registos;
select 'LUIS vê tudo: anexos (esperado 4)' t,count(*) from storage.objects;
