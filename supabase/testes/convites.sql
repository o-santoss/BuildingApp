\set ON_ERROR_STOP 0
\pset footer off
-- Meio-termo dos convites (decisão de 14/12/2026): seguem logo; o que passa o limite de 3 convidados com edição
-- entra só a ler e fica à espera do administrador. Erros esperados: 2 (marcados "deve falhar").
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('d1000000-0000-0000-0000-000000000001','pm@empresa.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into convites(empresa_id,email,perfil) values (:'empresa','pm@empresa.pt','pm');
select pg_temp.como('d1000000-0000-0000-0000-000000000001','pm@empresa.pt'); select public.aceitar_convites();
-- o PM cria a obra (fica responsável) e convida 4 engenheiros com edição
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob1','e1@fora.pt','E1','engenheiro'),(:'empresa','ob1','e2@fora.pt','E2','engenheiro'),
 (:'empresa','ob1','e3@fora.pt','E3','engenheiro'),(:'empresa','ob1','e4@fora.pt','E4','engenheiro');
select 'os 4 convites seguem logo (4)' t,count(*) from projeto_membros where ref='ob1' and not interno;
select 'o 4.º entra a ler e fica pendente' t,email,aprovacao,escrever,escrever_pedido from projeto_membros where email='e4@fora.pt';
select 'o PM (responsável) tenta aprovar (deve falhar)' t;
select public.aprovar_convite((select id from projeto_membros where email='e4@fora.pt'),true);
select 'o PM tenta forçar a edição à mão: continua pendente' t;
update projeto_membros set escrever=array['desenhos'],aprovacao=null where email='e4@fora.pt';
select 'e4 depois do PM' t,aprovacao,escrever from projeto_membros where email='e4@fora.pt';
-- o administrador vê o pedido e aprova
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'o administrador vê os pendentes (1)' t,count(*) from projeto_membros where aprovacao='pendente';
select public.aprovar_convite((select id from projeto_membros where email='e4@fora.pt'),true);
select 'depois de aprovar, o 4.º edita' t,aprovacao,escrever,public.convidado_edita(papel,escrever) edita from projeto_membros where email='e4@fora.pt';
select 'aprovar outra vez (deve falhar)' t;
select public.aprovar_convite((select id from projeto_membros where email='e4@fora.pt'),true);
-- o administrador pode retirar o acesso a qualquer momento
delete from projeto_membros where email='e2@fora.pt';
select 'tudo fica no livro de obra (4 enviados, 1 alterado para pendente, 1 aprovado, 1 retirado)' t,
 string_agg(tipo||coalesce(':'||(dados->>'aprovacao'),''),', ' order by id) from livro_obra;
