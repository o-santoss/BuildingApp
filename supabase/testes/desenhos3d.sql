\set ON_ERROR_STOP 0
\pset footer off
-- Fichas técnicas, 3D e vídeos e mapas (15/12/2026).
-- As fichas não guardam preços; a aprovação só se faz com decidir_ficha, por quem aprova materiais na obra,
-- e fica no livro de obra; uma ficha decidida não se altera nem se apaga.
-- Os 3D e vídeos só os veem os perfis escolhidos em "quemVe" (mais o administrador, o arquiteto e quem carregou).
-- Os ERROR esperados estão marcados com "(deve falhar)": 11 no total.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values
 ('d1000000-0000-0000-0000-000000000001','arq@fora.pt'),('d1000000-0000-0000-0000-000000000002','dono@fora.pt'),
 ('d1000000-0000-0000-0000-000000000003','eng@fora.pt'),('44444444-4444-4444-4444-444444444444','enc@exemplo.pt')
 on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','enc@exemplo.pt','encarregado');
-- obra 1: aprova o arquiteto (por omissão); obra 2: dois níveis, arquiteto valida e dono de obra aprova
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Hotel"}'),
 (:'empresa','obras','ob2','ob2','{"designacao":"Moradia","aprovaMateriais":["arquiteto","cliente"]}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob2','arq@fora.pt','Ana Arquiteta','arquiteto'),(:'empresa','ob2','dono@fora.pt','Sr. Dono','cliente'),
 (:'empresa','ob2','eng@fora.pt','Eng. Vítor','engenheiro');
insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'empresa','ob1','44444444-4444-4444-4444-444444444444','encarregado',true);

-- o construtor propõe fichas
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','fichas','fi1','ob1','{"obraId":"ob1","nome":"Azulejo Revigrés 30x60","categoria":"revestimentos","estado":"proposta"}'),
 (:'empresa','fichas','fi2','ob2','{"obraId":"ob2","nome":"Sanita Roca Gap suspensa","categoria":"sanitarios","estado":"proposta"}');
select 'propostas ficam no livro de obra (2)' t,count(*) from livro_obra where tipo='material_proposta';
select 'LUIS tenta pôr preço numa ficha (deve falhar)' t;
update registos set dados=dados||'{"preco":12.5}' where id='fi1';
select 'LUIS tenta marcar a ficha como aprovada à mão (deve falhar)' t;
update registos set dados=dados||'{"estado":"aprovada"}' where id='fi1';
select 'LUIS tenta aprovar pela função, mas na ob1 aprova o arquiteto (deve falhar)' t;
select public.decidir_ficha(:'empresa','fi1','aprovar');
-- 3D: um render só para o dono de obra, outro só para o construtor
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','media3d','m1','ob2','{"obraId":"ob2","titulo":"Render sala","quemVe":["cliente"]}'),
 (:'empresa','media3d','m2','ob2','{"obraId":"ob2","titulo":"Vídeo estrutura","quemVe":["construtor"],"autorId":"falso"}');
select 'o autor é escrito pelo servidor (Luís)' t,dados->>'autorId'='11111111-1111-1111-1111-111111111111' as certo from registos where id='m2';

-- encarregado: lê as fichas e os mapas, não propõe
select pg_temp.como('44444444-4444-4444-4444-444444444444','enc@exemplo.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) is not null as aceites;
select 'ENC vê a ficha da sua obra (fi1)' t,string_agg(id,',') from registos where colecao='fichas';
select 'ENC tenta propor uma ficha (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','fichas','fi9','ob1','{"obraId":"ob1","nome":"x","estado":"proposta"}');

-- arquiteta convidada na ob2: valida (1.º nível); vê os dois 3D
select pg_temp.como('d1000000-0000-0000-0000-000000000001','arq@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true) is not null as aceites;
select 'ARQ vê os dois 3D (m1,m2)' t,string_agg(id,',' order by id) from registos where colecao='media3d';
select 'ARQ valida a sanita (validada)' t,public.decidir_ficha(:'empresa','fi2','aprovar')->>'estado' as estado;
select 'ARQ tenta aprovar também o 2.º nível (deve falhar)' t;
select public.decidir_ficha(:'empresa','fi2','aprovar');

-- dono de obra: vê só o 3D que lhe foi mostrado e aprova a ficha (2.º nível)
select pg_temp.como('d1000000-0000-0000-0000-000000000002','dono@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true) is not null as aceites;
select 'DONO vê só o render que lhe foi mostrado (m1)' t,string_agg(id,',') from registos where colecao='media3d';
select 'DONO aprova a sanita (aprovada)' t,public.decidir_ficha(:'empresa','fi2','aprovar','Ok, em branco mate')->>'estado' as estado;
select 'livro: proposta, validada e aprovada da sanita (3)' t,count(*) from livro_obra where ref='fi2';

-- engenheiro convidado: não está em quemVe de nenhum; carrega um vídeo e vê-o
select pg_temp.como('d1000000-0000-0000-0000-000000000003','eng@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true) is not null as aceites;
select 'ENG não vê os 3D dos outros (0)' t,count(*) from registos where colecao='media3d';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','media3d','m3','ob2','{"obraId":"ob2","titulo":"Armaduras","quemVe":["construtor"]}');
select 'ENG vê o vídeo que carregou (m3)' t,string_agg(id,',') from registos where colecao='media3d';

-- uma ficha decidida não se altera nem se apaga
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'LUIS tenta mudar a ficha aprovada (deve falhar)' t;
update registos set dados=dados||'{"nome":"Outra sanita"}' where id='fi2';
select 'LUIS tenta apagar a ficha aprovada (deve falhar)' t;
delete from registos where id='fi2';
select 'LUIS vê o vídeo do engenheiro (é administrador) (m1,m2,m3)' t,string_agg(id,',' order by id) from registos where colecao='media3d';

-- Correções depois da revisão (15/12/2026): mais 4 erros esperados (12 no total)
insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'empresa','ob2','44444444-4444-4444-4444-444444444444','encarregado',true);
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','fichas','fA','ob2','{"obraId":"ob2","nome":"Torneira","estado":"proposta"}');
select pg_temp.como('d1000000-0000-0000-0000-000000000001','arq@fora.pt');
select 'ARQ valida a torneira (validada)' t,public.decidir_ficha(:'empresa','fA','aprovar')->>'estado' as estado;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'LUIS tenta mudar a ficha já validada (deve falhar)' t;
update registos set dados=dados||'{"nome":"Outra torneira"}' where id='fA';
update registos set dados=dados||'{"aprovaMateriais":["arquiteto"]}' where colecao='obras' and id='ob2';
select pg_temp.como('44444444-4444-4444-4444-444444444444','enc@exemplo.pt');
select 'ENC tenta aprovar a ficha validada depois de a obra passar a 1 nível (deve falhar)' t;
select public.decidir_ficha(:'empresa','fA','aprovar');
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
update registos set dados=dados||'{"aprovaMateriais":["admin"]}' where colecao='obras' and id='ob1';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','fichas','fB','ob1','{"obraId":"ob1","nome":"Tinta","estado":"proposta"}');
select 'LUIS põe-se como quem aprova e tenta aprovar a sua ficha (deve falhar)' t;
select public.decidir_ficha(:'empresa','fB','aprovar');
select 'LUIS tenta pôr preço num mapa (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','mapas','mp1','ob1','{"obraId":"ob1","codigo":"V1","preco":250}');
