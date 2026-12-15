\set ON_ERROR_STOP 0
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','teste',null,null); set role authenticated;
select public.registar_acesso(:'empresa','entrada','Chrome');
insert into convites(empresa_id,email,perfil) values (:'empresa','pm@exemplo.pt','pm');
insert into registos(empresa_id,colecao,id,dados) values (:'empresa','obras','ob1','{"codigo":"OB-1"}');
select pg_temp.como('22222222-2222-2222-2222-222222222222','pm@exemplo.pt');
select public.aceitar_convites();
select public.registar_acesso(:'empresa','entrada',null);
insert into registos(empresa_id,colecao,id,dados) values (:'empresa','historico','h1','{"who":"pm@exemplo.pt","msg":"x"}'),(:'empresa','tma','t1','{}');
select 'pm tenta inserir acesso falso (deve falhar)' t; insert into acessos(evento) values ('entrada');
select 'pm tenta evento inventado (deve falhar)' t; select public.registar_acesso(:'empresa','apagou_tudo',null);
select 'pm vê só os seus acessos' t,count(*) from acessos;
select 'export do pm' t, jsonb_pretty(public.os_meus_dados()) is not null, (public.os_meus_dados()->'empresas'->0->>'perfil');
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
update membros set perfil='engenheiro' where user_id='22222222-2222-2222-2222-222222222222';
select 'luis apaga a conta (deve falhar: único admin com outras pessoas)' t; select public.apagar_minha_conta();
select 'admin vê o registo' t,evento,detalhe from acessos order by id;
select pg_temp.como('22222222-2222-2222-2222-222222222222','pm@exemplo.pt');
select public.apagar_minha_conta();
reset role;
select 'pm apagado de auth.users (0)' t,count(*) from auth.users where id='22222222-2222-2222-2222-222222222222';
select 'histórico anonimizado' t,dados->>'who' from registos where id='h1';
select 'autoria limpa' t,count(*) from registos where atualizado_por='22222222-2222-2222-2222-222222222222';
select 'acessos sem email do pm (0)' t,count(*) from acessos where email='pm@exemplo.pt';
select 'membros restantes' t,email from membros;
