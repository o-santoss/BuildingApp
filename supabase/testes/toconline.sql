\set ON_ERROR_STOP 0
\pset footer off
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('c3000000-0000-0000-0000-000000000001','admin@x.pt'),('c3000000-0000-0000-0000-000000000002','enc@x.pt') on conflict do nothing;
set role authenticated; select pg_temp.como('c3000000-0000-0000-0000-000000000001','admin@x.pt');
select public.criar_empresa('Construções X','Xavier') as e \gset
reset role;
insert into membros(empresa_id,user_id,email,nome,perfil,papel) values (:'e','c3000000-0000-0000-0000-000000000002','enc@x.pt','Zé','encarregado','membro');
insert into toconline_ligacoes(empresa_id,client_id,client_secret,oauth_url,api_url,refresh_token,refresh_ate,ligado_em) values (:'e','cid','SEGREDO','https://o','https://a','rt',now()+interval '8 hours',now());
insert into toconline_envios(empresa_id,colecao,registo_id,estado,numero) values (:'e','autos','a1','ok','FT 2026/1');
set role authenticated; select pg_temp.como('c3000000-0000-0000-0000-000000000001','admin@x.pt');
select count(*) from toconline_ligacoes;
\echo esperado acima: erro (a app nunca lê as credenciais)
select public.toconline_estado(:'e') ->> 'ligado' as "esperado true", public.toconline_estado(:'e') ->> 'pode_emitir' as "esperado true", position('SEGREDO' in public.toconline_estado(:'e')::text) as "esperado 0 (o segredo não sai)";
select numero as "esperado FT 2026/1" from toconline_envios;
insert into toconline_envios(empresa_id,colecao,registo_id,estado) values (:'e','autos','a2','ok');
\echo esperado acima: erro (só o servidor regista faturas)
reset role;
insert into toconline_envios(empresa_id,colecao,registo_id,estado) values (:'e','autos','a1','em_curso');
\echo esperado acima: erro (o mesmo auto não pode ser faturado duas vezes)
set role authenticated; select pg_temp.como('c3000000-0000-0000-0000-000000000002','enc@x.pt');
select public.toconline_estado(:'e') as "esperado vazio (encarregado)";
select count(*) as "esperado 0 (encarregado não vê faturas)" from toconline_envios;
