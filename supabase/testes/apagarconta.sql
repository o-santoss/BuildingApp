\set ON_ERROR_STOP 0
-- Apagar a conta quando se é a única pessoa da empresa (17/12/2026).
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','so@exemplo.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','so@exemplo.pt');
select public.criar_empresa('Sozinho, Lda','Só') as empresa \gset
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{}');
select public.apagar_minha_conta();
reset role;
select 'empresa apagada' t, count(*) as "esperado 0" from empresas;
select 'conta apagada' t, count(*) as "esperado 0" from auth.users where id='11111111-1111-1111-1111-111111111111';
select 'fica o registo de conta apagada' t, count(*) as "esperado 1" from acessos where evento='conta_apagada';
