\set ON_ERROR_STOP 0
-- Permissões por papel (17/12/2026): padrão de cada papel, mudado pelo administrador para a empresa ou por pessoa.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Admin') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','arq@exemplo.pt','construtor'),(:'empresa','enc@exemplo.pt','construtor'),(:'empresa','pm@exemplo.pt','construtor');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{}'),(:'empresa','tarefas','t1','ob1','{}'),(:'empresa','orcamentos','o1','ob1','{}'),(:'empresa','custos','c1','ob1','{"valor":5}');
insert into projeto_membros(empresa_id,ref,email,papel,interno) values
 (:'empresa','ob1','arq@exemplo.pt','arquiteto',true),(:'empresa','ob1','enc@exemplo.pt','encarregado',true),(:'empresa','ob1','pm@exemplo.pt','pm',true);
select pg_temp.como('22222222-2222-2222-2222-222222222222','arq@exemplo.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as a;
select pg_temp.como('33333333-3333-3333-3333-333333333333','enc@exemplo.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as a;
select pg_temp.como('44444444-4444-4444-4444-444444444444','pm@exemplo.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as a;
-- padrão: o gestor de projeto vê tudo do projeto; o arquiteto não vê o orçamento
select 'pm vê orçamento e custos' t, count(*) as "esperado 2" from registos where colecao in ('orcamentos','custos');
select pg_temp.como('22222222-2222-2222-2222-222222222222','arq@exemplo.pt');
select 'arquiteto vê a tarefa' t, count(*) as "esperado 1" from registos where colecao='tarefas';
select 'arquiteto não vê o orçamento (padrão)' t, count(*) as "esperado 0" from registos where colecao='orcamentos';
-- o arquiteto não muda as permissões (falha)
insert into papeis_permissoes(empresa_id,papel,ver,escrever) values (:'empresa','arquiteto','{orcamentos}','{}');
-- o administrador dá o orçamento aos arquitetos da empresa, e os custos aos encarregados
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
insert into papeis_permissoes(empresa_id,papel,ver,escrever) values
 (:'empresa','arquiteto',array['tarefas','orcamentos'],array['tarefas']),
 (:'empresa','encarregado',array['tarefas','custos'],array['tarefas','custos']);
select pg_temp.como('22222222-2222-2222-2222-222222222222','arq@exemplo.pt');
select 'arquiteto já vê o orçamento' t, count(*) as "esperado 1" from registos where colecao='orcamentos';
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','orcamentos','o2','ob1','{}');
select 'arquiteto não cria orçamentos (só vê)' t, count(*) as "esperado 1" from registos where colecao='orcamentos';
-- o encarregado nunca vê valores, mesmo que se marque
select pg_temp.como('33333333-3333-3333-3333-333333333333','enc@exemplo.pt');
select 'encarregado continua sem custos' t, count(*) as "esperado 0" from registos where colecao='custos';
select 'encarregado vê a tarefa' t, count(*) as "esperado 1" from registos where colecao='tarefas';
-- por pessoa, neste projeto: o administrador tira as tarefas a este arquiteto
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update projeto_membros set ver=array['orcamentos'], escrever=array[]::text[] where email='arq@exemplo.pt';
select pg_temp.como('22222222-2222-2222-2222-222222222222','arq@exemplo.pt');
select 'arquiteto sem tarefas neste projeto' t, count(*) as "esperado 0" from registos where colecao='tarefas';
select 'continua a ver o orçamento' t, count(*) as "esperado 1" from registos where colecao='orcamentos';
