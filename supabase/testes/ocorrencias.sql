\set ON_ERROR_STOP 0
\pset footer off
-- Ocorrências e materiais: o encarregado regista e atualiza; os materiais nunca guardam valores;
-- o dono de obra não vê nenhum dos dois. Erros esperados: 3.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('e1000000-0000-0000-0000-000000000001','dono@fora.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções Teste, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','enc@exemplo.pt','encarregado');
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Hotel"}'),
 (:'empresa','ocorrencias','oc1','ob1','{"obraId":"ob1","titulo":"Infiltração na cobertura","estado":"aberta"}'),
 (:'empresa','materiais','ma1','ob1','{"obraId":"ob1","nome":"Azulejo 30x60","qtd":40,"un":"m2","estado":"encomendado"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values (:'empresa','ob1','dono@fora.pt','Sr. Dono','cliente');
select 'LUIS tenta pôr preço num material (deve falhar)' t;
update registos set dados=dados||'{"preco":12.5}' where id='ma1';
insert into obra_membros(empresa_id,obra_id,user_id,perfil) values (:'empresa','ob1','44444444-4444-4444-4444-444444444444','encarregado');
select pg_temp.como('44444444-4444-4444-4444-444444444444','enc@exemplo.pt');
select public.aceitar_convites() is not null as aceites;
select 'ENC vê a ocorrência e o material (ma1,oc1)' t,string_agg(id,',' order by id) from registos where colecao in ('ocorrencias','materiais');
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','ocorrencias','oc2','ob1','{"obraId":"ob1","titulo":"Fissura no quarto 204","estado":"aberta","foto":true}');
update registos set dados=dados||'{"estado":"resolvida"}' where id='oc1';
update registos set dados=dados||'{"estado":"entregue","entregue":"2026-12-15"}' where id='ma1';
select 'ENC abriu oc2, resolveu oc1 e marcou a entrega (3)' t,count(*) from registos where (id='oc2') or (id='oc1' and dados->>'estado'='resolvida') or (id='ma1' and dados->>'estado'='entregue');
select 'ENC tenta pôr um valor num material (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','materiais','ma2','ob1','{"obraId":"ob1","nome":"Cimento","total":300}');
select pg_temp.como('e1000000-0000-0000-0000-000000000001','dono@fora.pt'); select public.aceitar_convites() is not null as aceites;
select 'DONO não vê ocorrências nem materiais (0)' t,count(*) from registos where colecao in ('ocorrencias','materiais');
select 'DONO tenta criar uma ocorrência (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','ocorrencias','oc9','ob1','{"obraId":"ob1","titulo":"x"}');
