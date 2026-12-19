\set ON_ERROR_STOP 0
\pset footer off
-- Responsável sem custos e encarregado só com a conversa interna (18/12/2026). Erros esperados: 4 ("deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('f3000000-0000-0000-0000-000000000001','encfora@fora.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select public.criar_empresa('Construções R, Lda','Admin') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','resp@exemplo.pt','construtor'),(:'empresa','encemp@exemplo.pt','encarregado');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}'),
 (:'empresa','custos','c1','ob1','{"valor":100}'),(:'empresa','cotacoes','ct1','ob1','{"desc":"Tijolo"}'),
 (:'empresa','autos','a1','ob1','{"numero":1,"estado":"rascunho"}'),(:'empresa','orcamentos','o1','ob1','{"versao":1}'),
 (:'empresa','mensagens','m1','ob1','{"canal":"cliente","texto":"Preço combinado com o cliente"}'),
 (:'empresa','mensagens','m2','ob1','{"canal":"interno","texto":"Amanhã betonagem"}'),
 (:'empresa','planos','p1','ob1','{"data":"2026-12-19"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values (:'empresa','ob1','encfora@fora.pt','Encarregado de fora','encarregado');

-- responsável: vê a obra toda menos custos e cotações
select pg_temp.como('22222222-2222-2222-2222-222222222222','resp@exemplo.pt');
select public.aceitar_convites() as a;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'empresa','ob1','22222222-2222-2222-2222-222222222222','responsavel',true);
select pg_temp.como('22222222-2222-2222-2222-222222222222','resp@exemplo.pt');
select 'responsável vê obra, autos, orçamento e as duas conversas' t, count(*) as "esperado 5" from registos where colecao in ('obras','autos','orcamentos','mensagens');
select 'responsável não vê custos nem cotações' t, count(*) as "esperado 0" from registos where colecao in ('custos','cotacoes');
select 'responsável criar um custo (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','custos','c2','ob1','{"valor":5}');
select 'responsável dar-se os custos a si próprio (deve falhar)' t;
update projeto_membros set ver=array['custos'], escrever=array['custos'] where user_id=auth.uid() and ref='ob1';
select 'continua sem custos' t, count(*) as "esperado 0" from registos where colecao='custos';
-- o administrador liga os custos para ele
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update projeto_membros set ver=array['custos','cotacoes'], escrever=array['custos'] where user_id='22222222-2222-2222-2222-222222222222' and ref='ob1';
select pg_temp.como('22222222-2222-2222-2222-222222222222','resp@exemplo.pt');
select 'com os custos ligados pelo administrador, vê custos e cotações' t, count(*) as "esperado 2" from registos where colecao in ('custos','cotacoes');
select 'e continua a ver o resto da obra' t, count(*) as "esperado 5" from registos where colecao in ('obras','autos','orcamentos','mensagens');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','custos','c3','ob1','{"valor":7}');
select 'e escreve custos' t, count(*) as "esperado 2" from registos where colecao='custos';

-- encarregado da empresa: planeamento e só a conversa interna
select pg_temp.como('44444444-4444-4444-4444-444444444444','encemp@exemplo.pt');
select public.aceitar_convites() as a;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'empresa','ob1','44444444-4444-4444-4444-444444444444','encarregado',true);
select pg_temp.como('44444444-4444-4444-4444-444444444444','encemp@exemplo.pt');
select 'encarregado vê o planeamento' t, count(*) as "esperado 1" from registos where colecao='planos';
select 'encarregado vê só a conversa interna' t, count(*) as "esperado 1", max(dados->>'canal') as "esperado interno" from registos where colecao='mensagens';
select 'encarregado continua sem valores' t, count(*) as "esperado 0" from registos where colecao in ('custos','cotacoes','autos','orcamentos');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','mensagens','m3','ob1','{"canal":"interno","texto":"Falta areia"}');
select 'encarregado escreve na conversa interna' t, count(*) as "esperado 2" from registos where colecao='mensagens';
select 'encarregado escrever ao cliente (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','mensagens','m4','ob1','{"canal":"cliente","texto":"Olá"}');

-- encarregado convidado de fora: igual
select pg_temp.como('f3000000-0000-0000-0000-000000000001','encfora@fora.pt');
select public.responder_convite_projeto((select id from public.meus_convites_projeto() limit 1), true);
select 'encarregado convidado vê só a conversa interna' t, count(*) as "esperado 2", min(dados->>'canal') as "esperado interno" from registos where colecao='mensagens';
select 'encarregado convidado escrever ao cliente (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','mensagens','m5','ob1','{"canal":"cliente","texto":"Olá"}');
select 'encarregado convidado sem valores' t, count(*) as "esperado 0" from registos where colecao in ('custos','cotacoes','autos','orcamentos');
-- o administrador vê tudo
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select 'administrador vê as três mensagens' t, count(*) as "esperado 3" from registos where colecao='mensagens';
