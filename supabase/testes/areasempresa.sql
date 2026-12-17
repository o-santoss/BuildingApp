\set ON_ERROR_STOP 0
-- Dois menus (17/12/2026): só o administrador lê e escreve os dados internos da empresa.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Admin') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','colega@exemplo.pt','construtor');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"codigo":"OB-1"}'),(:'empresa','tarefas','t1','ob1','{}'),
 (:'empresa','clientes','c1',null,'{"nome":"Cliente"}'),(:'empresa','trabalhadores','w1',null,'{"nome":"Rui","custoHora":12}'),
 (:'empresa','config','empresa',null,'{"nome":"X"}'),(:'empresa','equipas','e1',null,'{}');
insert into projeto_membros(empresa_id,ref,email,papel,interno) values (:'empresa','ob1','colega@exemplo.pt','arquiteto',true);
select 'admin lê clientes' t, count(*) as "esperado 1" from registos where colecao='clientes';
-- o colega (não administrador) entra
select pg_temp.como('22222222-2222-2222-2222-222222222222','colega@exemplo.pt');
select public.aceitar_convites() + public.responder_convite_projeto(null, true) as aceites;
select 'colega vê a obra e a tarefa' t, count(*) as "esperado 2" from registos where colecao in ('obras','tarefas');
select 'colega não lê clientes' t, count(*) as "esperado 0" from registos where colecao='clientes';
select 'colega não lê trabalhadores (salários)' t, count(*) as "esperado 0" from registos where colecao='trabalhadores';
select 'colega lê definições e equipas' t, count(*) as "esperado 2" from registos where colecao in ('config','equipas');
select 'colega vê o nome dos trabalhadores, sem custo' t, count(*) as "esperado 1", bool_and(dados ? 'custoHora') as "esperado f" from public.equipa_basica(:'empresa');
-- não escreve dados da empresa (falham)
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','clientes','c2',null,'{}');
update registos set dados='{"nome":"Y"}' where colecao='config';
select 'config não mudou' t, count(*) as "esperado 1" from registos where colecao='config' and dados->>'nome'='X';
-- mas trabalha no projeto e regista histórico
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','tarefas','t2','ob1','{}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','historico','h1',null,'{}');
select 'colega criou a tarefa' t, count(*) as "esperado 2" from registos where colecao='tarefas';
