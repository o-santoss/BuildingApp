\set ON_ERROR_STOP 0
\pset footer off
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('e1000000-0000-0000-0000-000000000001','edgar@obra.pt'),('e1000000-0000-0000-0000-000000000002','enc@obra.pt'),('e1000000-0000-0000-0000-000000000003','arq@fora.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('e1000000-0000-0000-0000-000000000001','edgar@obra.pt');
select public.criar_empresa('Construções Edgar','Edgar') as e \gset
reset role; select public.definir_plano(:'e','pro',null,null);
insert into membros(empresa_id,user_id,email,nome,perfil,papel) values (:'e','e1000000-0000-0000-0000-000000000002','enc@obra.pt','Zé','encarregado','membro');
set role authenticated;
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'e','obras','ob1','ob1','{"id":"ob1","codigo":"O-1","estado":"em-curso"}'),
 (:'e','equipamentos','eq1','ob1','{"id":"eq1","designacao":"JCB 3CX","regime":"proprio","obraId":"ob1"}'),
 (:'e','equipcustos','eq1',null,'{"id":"eq1","aquisicaoValor":85000,"valorResidual":20000,"vidaUtilAnos":10,"horasAno":1200,"manutencaoAno":3500,"seguroAno":1200}'),
 (:'e','equipamentos','eq2','ob1','{"id":"eq2","designacao":"Kubota","regime":"alugado","obraId":"ob1"}'),
 (:'e','equipcustos','eq2',null,'{"id":"eq2","aluguerDia":"180","horasDia":""}');
reset role; insert into projeto_membros(empresa_id,ref,user_id,papel,interno) values (:'e','ob1','e1000000-0000-0000-0000-000000000002','encarregado',true),(:'e','ob1','e1000000-0000-0000-0000-000000000003','arquiteto',false); set role authenticated;
select public.equip_custo_hora('{"regime":"proprio"}','{"aquisicaoValor":85000,"valorResidual":20000,"vidaUtilAnos":10,"horasAno":1200,"manutencaoAno":3500,"seguroAno":1200}') as "esperado 9.33",
       public.equip_custo_hora('{"regime":"alugado"}','{"aluguerDia":180}') as "esperado 22.50",
       public.equip_custo_hora('{"regime":"proprio"}','{"aquisicaoValor":85000,"custoHora":"12,5"}') as "esperado 12.50 (à mão)",
       public.equip_custo_hora('{"regime":"proprio"}','{"aquisicaoValor":85000}') as "esperado vazio (falta vida e horas)";
-- o encarregado regista horas
select pg_temp.como('e1000000-0000-0000-0000-000000000002','enc@obra.pt');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'e','equiphoras','eq1_ob1_2026-12-13','ob1','{"id":"eq1_ob1_2026-12-13","equipamentoId":"eq1","obraId":"ob1","data":"2026-12-13","horas":6}'),
 (:'e','equiphoras','eq2_ob1_2026-12-13','ob1','{"id":"eq2_ob1_2026-12-13","equipamentoId":"eq2","obraId":"ob1","data":"2026-12-13","horas":8}');
select count(*) as "esperado 2 (encarregado vê as fichas)" from registos where colecao='equipamentos';
select count(*) as "esperado 0 (encarregado não vê valores)" from registos where colecao in ('equipcustos','custos');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'e','equipcustos','eqx',null,'{"id":"eqx"}');
\echo esperado acima: erro (encarregado não grava valores)
select pg_temp.como('e1000000-0000-0000-0000-000000000001','edgar@obra.pt');
select id, dados->>'valor' as valor, dados->>'custoHora' as ch, obra_id from registos where colecao='custos' order by id;
\echo esperado: eq1 55.98 (6 h x 9,33) e eq2 180.00 (8 h x 22,50), ambos na ob1
-- o administrador muda o custo à hora; corrigir as horas mantém o custo com que foram registadas
update registos set dados = dados || '{"custoHora":20}' where colecao='equipcustos' and id='eq1';
select pg_temp.como('e1000000-0000-0000-0000-000000000002','enc@obra.pt');
update registos set dados = dados || '{"horas":7}' where colecao='equiphoras' and id='eq1_ob1_2026-12-13';
select pg_temp.como('e1000000-0000-0000-0000-000000000001','edgar@obra.pt');
select dados->>'valor' as "esperado 65.31 (7 h x 9,33)", dados->>'desc' as descricao from registos where colecao='custos' and id='eqh-eq1_ob1_2026-12-13';
-- apagar as horas apaga o custo
select pg_temp.como('e1000000-0000-0000-0000-000000000002','enc@obra.pt');
delete from registos where colecao='equiphoras' and id='eq2_ob1_2026-12-13';
select pg_temp.como('e1000000-0000-0000-0000-000000000001','edgar@obra.pt');
select count(*) as "esperado 1 (custo da eq2 apagado)" from registos where colecao='custos';
-- convidado arquiteto da obra não vê equipamento
select pg_temp.como('e1000000-0000-0000-0000-000000000003','arq@fora.pt');
select count(*) as "esperado 0 (convidado não vê equipamento)" from registos where colecao in ('equipamentos','equipcustos','equiphoras');
