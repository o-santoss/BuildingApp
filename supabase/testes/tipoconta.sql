\set ON_ERROR_STOP 0
\pset footer off
-- Subscrever como empresa ou em nome próprio. Erros esperados: 2 (marcados "deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
select 'a forma antiga (2 argumentos) cria uma empresa' t, tipo as "esperado empresa", nome as "esperado Construções A, Lda" from empresas where id = :'empresa';
select pg_temp.como('22222222-2222-2222-2222-222222222222','ana@exemplo.pt');
select public.criar_empresa(null,'Ana Lopes','individual','123456789') as ind \gset
select 'em nome próprio: o nome é o da pessoa' t, tipo as "esperado individual", nome as "esperado Ana Lopes", nif as "esperado 123456789" from empresas where id = :'ind';
select 'quem subscreve fica administrador' t, perfil as "esperado admin", papel as "esperado admin" from membros where empresa_id = :'ind';
select 'tipo desconhecido (deve falhar)' t; select public.criar_empresa('X','Y','outro');
select 'em nome próprio sem nome (deve falhar)' t; select public.criar_empresa('','','individual');
