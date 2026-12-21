\set ON_ERROR_STOP 0
\pset footer off
-- Cotações (têm preços) e resposta do dono de obra à proposta (18/12/2026). Erros esperados: 4 (marcados "deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('f2000000-0000-0000-0000-000000000001','dono@fora.pt'),('f2000000-0000-0000-0000-000000000002','enc@fora.pt'),('f2000000-0000-0000-0000-000000000003','arq@fora.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
select public.criar_empresa('Construções C, Lda','Admin') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','conta@exemplo.pt','construtor'),(:'empresa','encemp@exemplo.pt','encarregado');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"proposta"}'),
 (:'empresa','obras','ob2','ob2','{"designacao":"Loja","estado":"proposta","propostaEnviada":"2026-12-18","propostaValor":1000}'),
 (:'empresa','cotacoes','ct1','ob2','{"id":"ct1","obraId":"ob2","desc":"Caixilharia","respostas":[{"fornId":"f1","preco":900}]}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob1','dono@fora.pt','Dono','cliente'),(:'empresa','ob2','dono@fora.pt','Dono','cliente'),
 (:'empresa','ob2','enc@fora.pt','Encarregado','encarregado'),(:'empresa','ob2','arq@fora.pt','Arquiteta','arquiteto');
select 'cotacoes é uma coleção com valores' t, 'cotacoes' = any(public.colecoes_valores()) as "esperado t";

-- o encarregado da empresa nunca vê as cotações
select pg_temp.como('44444444-4444-4444-4444-444444444444','encemp@exemplo.pt');
select public.aceitar_convites() as a;
select 'encarregado da empresa não vê cotações' t, count(*) as "esperado 0" from registos where colecao='cotacoes';

-- funcionário sem áreas não vê; com a área «custos» vê; só com edição cria
select pg_temp.como('22222222-2222-2222-2222-222222222222','conta@exemplo.pt');
select public.aceitar_convites() as a;
select 'sem a área custos não vê cotações' t, count(*) as "esperado 0" from registos where colecao='cotacoes';
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update membros set areas='{"custos":1}' where email='conta@exemplo.pt';
select pg_temp.como('22222222-2222-2222-2222-222222222222','conta@exemplo.pt');
select 'com a área custos vê as cotações' t, count(*) as "esperado 1" from registos where colecao='cotacoes';
select 'só a ver, criar cotação (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','cotacoes','ct2','ob2','{}');
select pg_temp.como('11111111-1111-1111-1111-111111111111','admin@exemplo.pt');
update membros set areas='{"custos":2}' where email='conta@exemplo.pt';
select pg_temp.como('22222222-2222-2222-2222-222222222222','conta@exemplo.pt');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','cotacoes','ct3','ob2','{}');
select 'com edição cria' t, count(*) as "esperado 2" from registos where colecao='cotacoes';

-- convidados: o encarregado do projeto e a arquiteta não veem cotações; o dono de obra também não
select pg_temp.como('f2000000-0000-0000-0000-000000000002','enc@fora.pt');
select public.responder_convite_projeto((select id from public.meus_convites_projeto() limit 1), true);
select 'encarregado convidado vê a obra' t, count(*) as "esperado 1" from registos where colecao='obras';
select 'mas não as cotações' t, count(*) as "esperado 0" from registos where colecao='cotacoes';
select pg_temp.como('f2000000-0000-0000-0000-000000000003','arq@fora.pt');
select public.responder_convite_projeto((select id from public.meus_convites_projeto() limit 1), true);
select 'arquiteta convidada não vê cotações' t, count(*) as "esperado 0" from registos where colecao='cotacoes';
select 'arquiteta responder à proposta (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','pr0','ob2','{"tipo":"proposta","decisao":"aprovado"}');

-- o dono de obra responde à proposta enviada; não a uma obra sem proposta enviada
select pg_temp.como('f2000000-0000-0000-0000-000000000001','dono@fora.pt');
select public.responder_convite_projeto(id, true) from public.meus_convites_projeto();
select 'dono de obra não vê cotações' t, count(*) as "esperado 0" from registos where colecao='cotacoes';
select 'sem proposta enviada (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','pr1','ob1','{"tipo":"proposta","decisao":"aprovado"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','pr2','ob2','{"tipo":"proposta","decisao":"aprovado"}');
select 'aceitou a proposta enviada' t, count(*) as "esperado 1", max(dados->>'entidade') as "esperado dono", max(dados->>'nome') as "esperado Dono" from registos where colecao='aprovacoes' and obra_id='ob2';
select 'a regra dos autos continua: aprovar um auto que não existe (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','aprovacoes','pr3','ob2','{"autoId":"nao-existe","decisao":"aprovado"}');
