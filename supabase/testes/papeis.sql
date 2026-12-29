\set ON_ERROR_STOP 0
\pset footer off
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values
 ('a1000000-0000-0000-0000-000000000001','arq@fora.pt'),('a1000000-0000-0000-0000-000000000002','eng@fora.pt'),
 ('a1000000-0000-0000-0000-000000000003','fiscal@fora.pt'),('a1000000-0000-0000-0000-000000000004','dono@fora.pt'),
 ('a1000000-0000-0000-0000-000000000005','encfora@fora.pt'),('a1000000-0000-0000-0000-000000000006','pm@empresa.pt')
 on conflict do nothing;
set role authenticated;
-- ===== Empresa A (Luís), plano sem limites
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís Jasmins') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}'),
 (:'empresa','obras','ob2','ob2','{"designacao":"Armazém","estado":"em-curso"}'),
 (:'empresa','orcamentos','o1','ob1','{"total":1000}'),
 (:'empresa','custos','c1','ob1','{"valor":50}'),
 (:'empresa','desenhos','d1','ob1','{"numero":"A-1"}'),
 (:'empresa','desenhos','d2','ob2','{"numero":"B-1"}'),
 (:'empresa','autos','au1','ob1','{"numero":1,"estado":"enviado"}'),
 (:'empresa','autos','au2','ob1','{"numero":2,"estado":"enviado"}'),
 (:'empresa','trabalhadores','t1',null,'{"nome":"António","custoHora":12}'),
 (:'empresa','clientes','cl1',null,'{"nome":"Sr. Dono"}');
select 'Luís ficou responsável das duas obras (2)' t,count(*) from projeto_membros where user_id=auth.uid() and papel='responsavel';
select 'autor dos registos é o Luís' t,string_agg(distinct autor_nome,',') from registos where empresa_id=:'empresa';
-- convites para a ob1
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob1','ARQ@fora.pt','Ana Arquiteta','arquiteto'),
 (:'empresa','ob1','fiscal@fora.pt','Eng. Fiscal','fiscalizacao'),
 (:'empresa','ob1','dono@fora.pt','Sr. Dono','cliente'),
 (:'empresa','ob1','encfora@fora.pt','Rui Enc','encarregado');
select 'convites pendentes (4)' t,count(*) from projeto_membros where user_id is null;
select 'tenta pôr um convidado como responsável (deve falhar)' t;
insert into projeto_membros(empresa_id,ref,email,papel,interno) values (:'empresa','ob1','eng@fora.pt','responsavel',true);
select 'pessoas da ob1 (5: Luís + 4 convites)' t,count(*) from projeto_membros where ref='ob1';
-- ===== arquiteta convidada (sem empresa)
select pg_temp.como('a1000000-0000-0000-0000-000000000001','arq@fora.pt');
select 'arq antes de aceitar vê (0)' t,count(*) from registos;
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_arq;
select 'ARQ vê (esperado d1,ob1: sem orçamento, custos, autos, ob2, trabalhadores, clientes)' t,string_agg(id,',' order by id) from registos;
select 'ARQ vê o nome da empresa (1)' t,count(*) from empresas;
select 'ARQ vê as pessoas da ob1 (5)' t,count(*) from projeto_membros;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','desenhos','d-arq','ob1','{"numero":"A-2"}');
select 'ARQ escreveu o seu desenho, autor Ana Arquiteta' t,autor_nome,criado_por is not null from registos where id='d-arq';
update registos set dados='{"numero":"A-2 rev1"}', autor_nome='Outra', criado_por=null where id='d-arq';
select 'ARQ alterou o seu; autor não muda (Ana Arquiteta)' t,dados->>'numero',autor_nome,criado_por is not null from registos where id='d-arq';
select 'ARQ tenta alterar e apagar o desenho do Luís, criar obra e custo, e ver a ob2 (devem falhar ou dar 0)' t;
update registos set dados='{}' where id='d1';
delete from registos where id='d1';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob9','ob9','{"estado":"proposta"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','custos','c9','ob1','{"valor":1}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','desenhos','d9','ob2','{}');
select 'ARQ tenta mudar as próprias permissões (deve dar 0 linhas)' t;
update projeto_membros set ver=array['orcamentos','custos'] where user_id=auth.uid();
select 'ARQ tenta aprovar um auto (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','apx','ob1','{"autoId":"au1","decisao":"aprovado"}');
-- ===== responsável muda o que a arquiteta vê nesta obra
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'desenho do Luís intacto (A-1)' t,dados->>'numero' from registos where id='d1';
update projeto_membros set ver = padrao_ver('arquiteto') || array['orcamentos'] where ref='ob1' and lower(email)='arq@fora.pt';
select pg_temp.como('a1000000-0000-0000-0000-000000000001','arq@fora.pt');
select 'ARQ agora vê o orçamento (o1) mas não os custos' t,string_agg(id,',' order by id) from registos where colecao in ('orcamentos','custos');
-- ===== encarregado convidado: mesmo com permissão dada, nunca vê valores
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
update projeto_membros set ver = array['obras','orcamentos','custos','autos','desenhos'] where ref='ob1' and lower(email)='encfora@fora.pt';
select pg_temp.como('a1000000-0000-0000-0000-000000000005','encfora@fora.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_enc;
select 'ENC convidado vê (esperado d-arq,d1,ob1: sem orçamento, custos nem autos)' t,string_agg(id,',' order by id) from registos;
-- ===== fiscalização aprova; dono de obra devolve
select pg_temp.como('a1000000-0000-0000-0000-000000000003','fiscal@fora.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_fiscal;
select 'FISCAL vê os autos (au1,au2)' t,string_agg(id,',' order by id) from registos where colecao='autos';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','ap1','ob1','{"autoId":"au1","decisao":"aprovado","entidade":"dono","nome":"Outro Nome","dataAprov":"2020-01-01"}');
select 'aprovação da fiscalização: entidade e nome do servidor (fisc, Eng. Fiscal, portal)' t,dados->>'entidade',dados->>'nome',dados->>'meio',dados->>'registadoPor' from registos where id='ap1';
select 'auto 1 ficou aprovado pela base de dados' t,dados->>'estado',dados->>'aprovadoPor' from registos where id='au1';
select 'FISCAL tenta mexer no auto e anular (devem falhar)' t;
update registos set dados=dados||'{"estado":"faturado"}' where id='au1';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','ap2','ob1','{"autoId":"au1","decisao":"anulado"}');
select 'auto 1 continua aprovado (o fiscal não o mudou)' t,dados->>'estado' from registos where id='au1';
select pg_temp.como('a1000000-0000-0000-0000-000000000004','dono@fora.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_dono;
select 'DONO vê (esperado ap1,au1,au2,ob1: sem desenhos por defeito? não — vê desenhos)' t,string_agg(id,',' order by id) from registos;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','ap3','ob1','{"autoId":"au2","decisao":"devolvido","motivo":"Falta medir a parede"}');
select 'auto 2 devolvido pelo dono de obra' t,dados->>'estado',dados->>'motivo' from registos where id='au2';
select 'DONO tenta ver trabalhadores e clientes (0)' t,count(*) from registos where colecao in ('trabalhadores','clientes');
-- ===== a arquiteta sai: o que escreveu fica com o nome dela
select pg_temp.como('a1000000-0000-0000-0000-000000000001','arq@fora.pt');
delete from projeto_membros where user_id=auth.uid();
select 'ARQ depois de sair vê (0)' t,count(*) from registos;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'ob1 continua em curso' t,dados->>'estado' from registos where id='ob1';
select 'desenho da arquiteta fica, autor Ana Arquiteta' t,dados->>'numero',autor_nome from registos where id='d-arq';
-- ===== pessoa da empresa que não é responsável não gere a ob1; é responsável da obra que cria
insert into convites(empresa_id,email,nome,perfil) values (:'empresa','pm@empresa.pt','Paula PM','pm');
select pg_temp.como('a1000000-0000-0000-0000-000000000006','pm@empresa.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_pm;
select 'PM sem obras vê (0 das obras)' t,count(*) from registos where obra_id is not null;
select 'PM tenta convidar para a ob1 (deve falhar)' t;
insert into projeto_membros(empresa_id,ref,email,papel) values (:'empresa','ob1','eng@fora.pt','engenheiro');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob3','ob3','{"estado":"proposta"}');
select 'PM criou a ob3 e vê-a' t,count(*) from registos where id='ob3';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob4','ob4','{"estado":"proposta"}') on conflict (empresa_id,colecao,id) do update set dados=excluded.dados;
select 'PM criou a ob4 como a app grava (upsert)' t,count(*) from registos where id='ob4';
select 'PM tenta gravar por cima da ob1 para ficar responsável (deve falhar ou não mudar nada)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"estado":"cancelada"}') on conflict (empresa_id,colecao,id) do update set dados=excluded.dados;
select 'PM não ficou na ob1 (0)' t,count(*) from projeto_membros where ref='ob1' and user_id=auth.uid();
select 'PM tenta criar uma obra com a referência da ob1 (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','obX','ob1','{}');
insert into projeto_membros(empresa_id,ref,email,papel) values (:'empresa','ob3','eng@fora.pt','engenheiro');
select 'PM é responsável da ob3 e convidou o engenheiro' t,string_agg(papel||coalesce(':'||email,''),',' order by papel) from projeto_membros where ref='ob3';
-- ===== plano: a arquiteta cria a sua empresa (período experimental automático)
reset role; insert into auth.users values ('a1000000-0000-0000-0000-000000000009','lpj@lpjsports.pt') on conflict do nothing; set role authenticated;
select pg_temp.como('a1000000-0000-0000-0000-000000000001','arq@fora.pt');
select public.criar_empresa('Ateliê Ana','Ana Arquiteta') as emp2 \gset
select 'empresa nova: experimental de 30 dias, 5 projetos e 3 internos' t,u->>'plano',(u->>'experimental_ate')::timestamptz::date - current_date dias,u->>'limite_projetos',u->>'limite_internos' from (select public.uso_do_plano(:'emp2') u) x;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'emp2','projetos','p1','p1','{"estado":"adjudicado"}');
select 'no experimental cria projetos (1)' t,count(*) from registos where empresa_id=:'emp2';
select 'tenta dar a si própria um plano ou mais dias (devem falhar)' t;
update empresas set plano='pro' where id=:'emp2';
update empresas set experimental_ate=now()+interval '1 year' where id=:'emp2';
select 'tenta mudar o preço do catálogo (0 linhas)' t;
update planos set preco_mensal=1 where id='base';
select 'tenta usar a função do administrador da app (deve falhar)' t;
select public.admin_definir_plano(:'emp2','pro');
-- o experimental acaba
reset role; update empresas set experimental_ate=now()-interval '1 day' where id=:'emp2'; set role authenticated;
select 'experimental acabado: criar projeto (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'emp2','projetos','p2','p2','{"estado":"proposta"}');
update registos set dados='{"estado":"em-curso"}' where id='p1' and empresa_id=:'emp2';
select 'o projeto que já tinha continua disponível e editável' t,dados->>'estado' from registos where id='p1' and empresa_id=:'emp2';
-- administrador da app (LPJ Sports)
reset role; insert into admins_app values ('a1000000-0000-0000-0000-000000000009'); set role authenticated;
select pg_temp.como('a1000000-0000-0000-0000-000000000009','lpj@lpjsports.pt');
update planos set preco_mensal=160, limite_projetos=6 where id='base';
select 'admin da app editou o catálogo (Base 160 €, 6 projetos)' t,preco_mensal,limite_projetos from planos where id='base';
select public.admin_definir_plano(:'emp2','base');
select 'admin da app vê as empresas e o uso' t,count(*) from public.admin_empresas();
select pg_temp.como('a1000000-0000-0000-0000-000000000001','arq@fora.pt');
select 'Ateliê agora no Base: limites do catálogo (6 e 3)' t,u->>'plano',u->>'limite_projetos',u->>'limite_internos',u->>'bloqueado' from (select public.uso_do_plano(:'emp2') u) x;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'emp2','projetos','p2','p2','{"estado":"proposta"}');
select 'com plano volta a criar (2)' t,count(*) from registos where empresa_id=:'emp2';
-- limites
reset role; select public.definir_plano(:'emp2','base',1,1); set role authenticated;
select 'segundo projeto ativo (deve falhar: limite 1)' t;
update registos set dados='{"estado":"adjudicado"}' where empresa_id=:'emp2' and id='p2';
update registos set dados='{"estado":"concluido"}' where empresa_id=:'emp2' and id='p1';
update registos set dados='{"estado":"adjudicado"}' where empresa_id=:'emp2' and id='p2';
select 'depois de concluir o primeiro, o segundo pode ficar ativo' t,string_agg(id||':'||(dados->>'estado'),',' order by id) from registos where empresa_id=:'emp2';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'emp2','obras','o5','o5','{"estado":"suspensa"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'emp2','obras','o6','o6','{"estado":"em-curso","arquivada":true}');
select 'obra suspensa conta (deve ter falhado), arquivada não conta (o6 criada)' t,string_agg(id,',' order by id) from registos where empresa_id=:'emp2' and colecao='obras';
select 'convidar uma pessoa interna (deve falhar: limite 1)' t;
insert into convites(empresa_id,email,perfil) values (:'emp2','colega@fora.pt','arquiteto');
insert into projeto_membros(empresa_id,ref,email,papel) values (:'emp2','p1','eng@fora.pt','engenheiro');
select 'convidado de projeto entra de graça (1)' t,count(*) from projeto_membros where empresa_id=:'emp2' and papel='engenheiro';
-- ===== sem limite de convidados com edição (18/12/2026); convidados registam horas só nas suas tarefas (24/12/2026)
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
insert into projeto_membros(empresa_id,ref,email,papel) values
 (:'empresa','ob2','e1@fora.pt','engenheiro'),(:'empresa','ob2','e2@fora.pt','arquiteto'),(:'empresa','ob2','e3@fora.pt','fiscalizacao'),
 (:'empresa','ob2','e4@fora.pt','engenheiro'),(:'empresa','ob2','c1@fora.pt','cliente');
select 'ob2: os 4 editam (sem limite)' t,string_agg(email||':'||case when public.convidado_edita(papel,escrever) then 'edita' else 'lê' end,',' order by email) from projeto_membros where ref='ob2' and not interno;
select 'mudar a edição do 4.º: fica logo, sem pendente' t;
update projeto_membros set escrever=array['desenhos'] where ref='ob2' and email='e4@fora.pt';
select 'e4 sem pendente' t,aprovacao,escrever,escrever_pedido from projeto_membros where ref='ob2' and email='e4@fora.pt';
update projeto_membros set escrever='{}' where ref='ob2' and email='e1@fora.pt';
update projeto_membros set escrever=null where ref='ob2' and email='e4@fora.pt';
select 'depois de tirar a edição ao 1.º, os outros continuam a editar' t,string_agg(email||':'||case when public.convidado_edita(papel,escrever) then 'edita' else 'lê' end,',' order by email) from projeto_membros where ref='ob2' and not interno and papel<>'cliente';
reset role; insert into auth.users values ('a1000000-0000-0000-0000-000000000011','e1@fora.pt') on conflict do nothing; set role authenticated;
select pg_temp.como('a1000000-0000-0000-0000-000000000011','e1@fora.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_e1;
select 'convidado só de leitura vê o desenho da ob2 (d2)' t,string_agg(id,',') from registos where colecao='desenhos';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','vistos','v-e1','ob2','{"desenhoId":"d2"}');
select 'mesmo só a ler, dá o visto (1)' t,count(*) from registos where id='v-e1';
select 'só leitura tenta escrever um desenho (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','desenhos','d-e1','ob2','{}');
select pg_temp.como('a1000000-0000-0000-0000-000000000005','encfora@fora.pt');
select 'encarregado convidado tenta registar presença (deve falhar) e horas numa tarefa nova sua (agora pode); a t-y não é lida por este convidado, por isso não muda' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','presencas','pr-x','ob1','{"estado":"presente"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t-x','ob1','{"titulo":"Betonar","gastasH":4}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t-y','ob1','{"titulo":"Cofrar","estimativaH":6}');
update registos set dados=dados||'{"gastasH":2}' where id='t-y';
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'tarefas do convidado com as suas horas' t,string_agg(id||', '||coalesce(dados->>'gastasH','—'),';' order by id) as "esperado t-x, 4;t-y, —" from registos where colecao='tarefas' and id in ('t-x','t-y');
-- ===== convidados registam horas e mexem nas tarefas em que são responsáveis (24/12/2026)
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t-arq','ob2','{"titulo":"Rever planta","responsavel":"e2@fora.pt"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t-out','ob2','{"titulo":"Encomendar betão","responsavel":"Luís"}');
reset role; insert into auth.users values ('a1000000-0000-0000-0000-000000000012','e2@fora.pt') on conflict do nothing; set role authenticated;
select pg_temp.como('a1000000-0000-0000-0000-000000000012','e2@fora.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites_e2;
update registos set dados=dados||'{"gastasH":1.5,"prioridade":"alta"}' where id='t-arq';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t-e2','ob2','{"titulo":"Pormenores","gastasH":2}');
update registos set dados=dados||'{"gastasH":3}' where id='t-out';
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'arquiteto convidado: horas e prioridade na sua tarefa, horas na que criou, nada na dos outros' t,string_agg(id||':'||coalesce(dados->>'gastasH','—')||':'||coalesce(dados->>'prioridade','—'),';' order by id) as "esperado t-arq:1.5:alta;t-e2:2:—;t-out:—:—" from registos where id in ('t-arq','t-e2','t-out');
-- várias pessoas numa tarefa: o convidado está na lista «responsaveis» (24/12/2026)
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t-var','ob2','{"titulo":"Mapa de vãos","responsavel":"Luís","responsaveis":["Luís","e2@fora.pt"]}');
select pg_temp.como('a1000000-0000-0000-0000-000000000012','e2@fora.pt');
update registos set dados=dados||'{"gastasH":0.5}' where id='t-var';
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'convidado numa lista de responsáveis regista horas' t,dados->>'gastasH' as "esperado 0.5" from registos where id='t-var';
