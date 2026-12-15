\set ON_ERROR_STOP 0
\pset footer off
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('a2000000-0000-0000-0000-000000000001','a@x.pt'),('a2000000-0000-0000-0000-000000000002','b@y.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('a2000000-0000-0000-0000-000000000001','a@x.pt');
select public.criar_empresa('Empresa A','Ana') as e \gset
select (public.ia_uso_mes(:'e'))->>'quota' as "esperado vazio (cota por definir)", (public.ia_uso_mes(:'e'))->>'usados' as "esperado 0";
select (public.ia_registar_pedido(:'e','ler_fatura'))->>'usados' as "esperado 1 (sem cota conta mas não limita)";
-- o administrador da app define 5 pedidos por mês no período experimental
reset role; update planos set ia_pedidos_mes = 5 where id = 'experimental'; set role authenticated;
select (public.ia_registar_pedido(:'e','ler_fatura'))->>'aviso' as "esperado vazio (2 de 5)";
select (public.ia_registar_pedido(:'e','traduzir'))->>'aviso' as "esperado vazio (3 de 5)";
select (public.ia_registar_pedido(:'e','traduzir'))->>'aviso' as "esperado 80 (4 de 5)";
select (public.ia_registar_pedido(:'e','resumo'))->>'aviso' as "esperado 100 (5 de 5)";
select public.ia_registar_pedido(:'e','resumo');
\echo esperado acima: erro (cota acabou e a empresa está em "parar")
select count(*) as "esperado 5 (o pedido recusado não conta)" from ia_uso where empresa_id = :'e';
-- a empresa não muda a própria cota nem o "parar"
update empresas set ia_quota_mensal = 999 where id = :'e';
\echo esperado acima: erro (só a LPJ Sports muda a cota)
-- acordo da empresa: "continuar" deixa passar
reset role; update empresas set ia_ao_esgotar = 'continuar' where id = :'e'; set role authenticated;
select (public.ia_registar_pedido(:'e','resumo'))->>'usados' as "esperado 6 (continua, uso extra)";
-- mês passado não conta neste mês
reset role; update ia_uso set criado_em = public.ia_inicio_mes() - interval '2 days' where tipo = 'ler_fatura'; set role authenticated;
select (public.ia_uso_mes(:'e'))->>'usados' as "esperado 4 (só os deste mês)";
select string_agg(mes||' '||tipo||'='||pedidos, ', ' order by mes desc, tipo) as historico from public.ia_uso_meses(:'e');
-- outra pessoa sem ser da empresa
select pg_temp.como('a2000000-0000-0000-0000-000000000002','b@y.pt');
select public.ia_uso_mes(:'e') as "esperado vazio (não é da empresa)";
select public.ia_registar_pedido(:'e','x');
\echo esperado acima: erro (só pessoas da empresa)
select count(*) as "esperado 0 (não vê o uso de outras empresas)" from ia_uso;
select pg_temp.como('a2000000-0000-0000-0000-000000000001','a@x.pt');
update empresas set ia_ao_esgotar = 'parar' where id = :'e';
\echo esperado acima: erro (o "parar ou continuar" também só muda pela LPJ Sports)
