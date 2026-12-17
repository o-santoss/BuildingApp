\set ON_ERROR_STOP 0
\pset footer off
-- Convites para projetos: só dão acesso depois de a pessoa aceitar. Erros esperados: 2 (marcados "deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('f1000000-0000-0000-0000-000000000001','bea@fora.pt'),('f1000000-0000-0000-0000-000000000002','rui@fora.pt'),('f1000000-0000-0000-0000-000000000003','outra@fora.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"designacao":"Moradia do Lago","estado":"em-curso"}');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','fotos','f1','ob1','{"id":"f1","obraId":"ob1"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values (:'empresa','ob1','bea@fora.pt','Beatriz','arquiteto'),(:'empresa','ob1','rui@fora.pt','Rui','engenheiro');
-- a Beatriz entra: o convite não entra sozinho
select pg_temp.como('f1000000-0000-0000-0000-000000000001','bea@fora.pt');
select public.aceitar_convites();
select 'antes de aceitar não vê a obra' t, count(*) as "esperado 0" from registos where obra_id='ob1';
select 'vê o convite à espera' t, projeto as "esperado Moradia do Lago", papel as "esperado arquiteto", empresa as "esperado Construções A, Lda", convidado_por as "esperado Luís" from public.meus_convites_projeto();
select public.responder_convite_projeto((select id from public.meus_convites_projeto() limit 1), true);
select 'depois de aceitar vê a obra' t, count(*) > 0 as "esperado t" from registos where obra_id='ob1' and colecao='obras';
select 'já não há convites à espera' t, count(*) as "esperado 0" from public.meus_convites_projeto();
-- outra pessoa não aceita o convite do Rui
select pg_temp.como('f1000000-0000-0000-0000-000000000003','outra@fora.pt');
select 'não vê convites de outros' t, count(*) as "esperado 0" from public.meus_convites_projeto();
reset role; select id as conv_rui from projeto_membros where email='rui@fora.pt' \gset
set role authenticated; select pg_temp.como('f1000000-0000-0000-0000-000000000003','outra@fora.pt');
select 'aceitar o convite de outro (deve falhar)' t; select public.responder_convite_projeto(:'conv_rui', true);
-- o Rui recusa: o convite desaparece e continua sem acesso
select pg_temp.como('f1000000-0000-0000-0000-000000000002','rui@fora.pt');
select public.responder_convite_projeto(:'conv_rui', false);
select 'recusou: não vê a obra' t, count(*) as "esperado 0" from registos where obra_id='ob1';
reset role; select 'o convite recusado foi apagado' t, count(*) as "esperado 0" from projeto_membros where email='rui@fora.pt';
set role authenticated; select pg_temp.como('f1000000-0000-0000-0000-000000000002','rui@fora.pt');
select 'responder outra vez (deve falhar)' t; select public.responder_convite_projeto(:'conv_rui', true);
