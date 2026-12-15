\set ON_ERROR_STOP 0
\pset footer off
-- Desenhos: só a versão em vigor para quem não é projetista; as revisões aprovadas ou substituídas nunca se apagam nem se reescrevem.
-- Os ERROR esperados estão marcados com "(deve falhar)": 6 no total.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values
 ('b1000000-0000-0000-0000-000000000001','arq@fora.pt'),('b1000000-0000-0000-0000-000000000002','dono@fora.pt'),
 ('b1000000-0000-0000-0000-000000000003','construtor@empresa.pt'),('b1000000-0000-0000-0000-000000000004','eng@empresa.pt')
 on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','construtor@empresa.pt','construtor'),(:'empresa','eng@empresa.pt','engenheiro');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}'),
 (:'empresa','desenhos','r0','ob1',jsonb_build_object('numero','A-1','revisao','0','estado','aprovado','anexo',jsonb_build_object('path',:'empresa'||'/ob1/A-1_rev0.pdf')));
-- a revisão 1 é aprovada: a 0 passa a substituída (a única alteração permitida)
update registos set dados = dados || '{"estado":"substituido","substituidoPor":"r1"}' where colecao='desenhos' and id='r0';
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','desenhos','r1','ob1',jsonb_build_object('numero','A-1','revisao','1','estado','aprovado','anexo',jsonb_build_object('path',:'empresa'||'/ob1/A-1_rev1.pdf'))),
 (:'empresa','desenhos','r2','ob1','{"numero":"A-1","revisao":"2","estado":"estudo"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob1','arq@fora.pt','Ana Arquiteta','arquiteto'),(:'empresa','ob1','dono@fora.pt','Sr. Dono','cliente');
reset role;
insert into storage.objects(bucket_id,name,owner) values
 ('anexos',:'empresa'||'/ob1/A-1_rev0.pdf','11111111-1111-1111-1111-111111111111'),
 ('anexos',:'empresa'||'/ob1/A-1_rev1.pdf','11111111-1111-1111-1111-111111111111');
set role authenticated;

select 'ADMIN vê as três revisões (r0,r1,r2)' t,string_agg(id,',' order by id) from registos where colecao='desenhos';

-- ===== dono de obra (convidado, não é projetista)
select pg_temp.como('b1000000-0000-0000-0000-000000000002','dono@fora.pt'); select public.aceitar_convites();
select 'DONO vê só a revisão em vigor (r1)' t,string_agg(id,',' order by id) from registos where colecao='desenhos';
select 'DONO pede a revisão antiga pelo id (0 linhas)' t,count(*) from registos where colecao='desenhos' and id='r0';
select 'DONO pede o histórico do desenho A-1 (só 1)' t,count(*) from registos where colecao='desenhos' and dados->>'numero'='A-1';
select 'DONO não vê a revisão em estudo (0)' t,count(*) from registos where id='r2';
select 'DONO abre o ficheiro da revisão em vigor (1)' t,count(*) from storage.objects where name like '%A-1_rev1.pdf';
select 'DONO não abre o ficheiro da revisão antiga (0)' t,count(*) from storage.objects where name like '%A-1_rev0.pdf';
select 'DONO tenta mudar a revisão antiga para aprovada (0 linhas mudadas)' t; update registos set dados = dados || '{"estado":"aprovado"}' where id='r0';

-- ===== arquiteta convidada (projetista)
select pg_temp.como('b1000000-0000-0000-0000-000000000001','arq@fora.pt'); select public.aceitar_convites();
select 'ARQ vê as três revisões (r0,r1,r2)' t,string_agg(id,',' order by id) from registos where colecao='desenhos';
select 'ARQ abre o ficheiro da revisão antiga (1)' t,count(*) from storage.objects where name like '%A-1_rev0.pdf';

-- ===== construtor da empresa (não é projetista)
select pg_temp.como('b1000000-0000-0000-0000-000000000003','construtor@empresa.pt'); select public.aceitar_convites();
reset role; insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'empresa','ob1','b1000000-0000-0000-0000-000000000003','construtor',true); set role authenticated;
select 'CONSTRUTOR vê só a revisão em vigor (r1)' t,string_agg(id,',' order by id) from registos where colecao='desenhos';

-- ===== engenheiro da empresa (projetista)
select pg_temp.como('b1000000-0000-0000-0000-000000000004','eng@empresa.pt'); select public.aceitar_convites();
reset role; insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'empresa','ob1','b1000000-0000-0000-0000-000000000004','engenheiro',true); set role authenticated;
select 'ENG (da empresa) vê as três revisões (r0,r1,r2)' t,string_agg(id,',' order by id) from registos where colecao='desenhos';

-- ===== as revisões nunca se apagam nem se reescrevem (nem pelo administrador)
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'ADMIN apaga a revisão substituída (deve falhar)' t; delete from registos where id='r0';
select 'ADMIN apaga a revisão em vigor (deve falhar)' t; delete from registos where id='r1';
select 'ADMIN muda o número da revisão em vigor (deve falhar)' t; update registos set dados = dados || '{"revisao":"1b"}' where id='r1';
select 'ADMIN troca o ficheiro da revisão substituída (deve falhar)' t; update registos set dados = dados || '{"anexo":{"path":"outro.pdf"}}' where id='r0';
select 'ADMIN volta a pôr a substituída em vigor (deve falhar)' t; update registos set dados = dados || '{"estado":"aprovado"}' where id='r0';
select 'ADMIN muda a revisão substituída de obra (deve falhar)' t; update registos set obra_id='ob2' where id='r0';
select 'a revisão em estudo ainda se pode corrigir (1)' t; update registos set dados = dados || '{"titulo":"Planta piso 0"}' where id='r2';
select 'aprovar a r2 e substituir a r1 é permitido' t;
update registos set dados = dados || '{"estado":"substituido","substituidoPor":"r2"}' where id='r1';
update registos set dados = dados || '{"estado":"aprovado"}' where id='r2';
select 'as três revisões continuam guardadas (3)' t,count(*) from registos where colecao='desenhos';
select pg_temp.como('b1000000-0000-0000-0000-000000000002','dono@fora.pt');
select 'DONO passa a ver só a nova revisão em vigor (r2)' t,string_agg(id,',' order by id) from registos where colecao='desenhos';
