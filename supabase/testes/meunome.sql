\set ON_ERROR_STOP 0
\pset footer off
-- O meu perfil: cada pessoa muda o seu nome (e só o seu). Erros esperados: 2 (marcados "deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('e1000000-0000-0000-0000-000000000001','enc@empresa.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
insert into convites(empresa_id,email,nome,perfil) values (:'empresa','enc@empresa.pt','Rui','encarregado');
select pg_temp.como('e1000000-0000-0000-0000-000000000001','enc@empresa.pt'); select public.aceitar_convites();
select public.mudar_meu_nome('  Rui Martins  ');
select 'o encarregado mudou o seu nome' t, nome = 'Rui Martins' as "esperado t" from membros where user_id='e1000000-0000-0000-0000-000000000001';
select 'o nome do administrador fica igual' t, nome = 'Luís' as "esperado t" from membros where user_id='11111111-1111-1111-1111-111111111111';
select 'o perfil não mudou' t, perfil as "esperado encarregado", papel as "esperado membro" from membros where user_id='e1000000-0000-0000-0000-000000000001';
select 'nome vazio (deve falhar)' t; select public.mudar_meu_nome('   ');
reset role; select pg_temp.como('',''); set role anon;
select 'sem sessão (deve falhar)' t; select public.mudar_meu_nome('X');
