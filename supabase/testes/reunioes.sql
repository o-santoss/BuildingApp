\set ON_ERROR_STOP 0
\pset footer off
-- Agenda de reuniões: quem está na obra vê; o dono de obra vê mas não marca. Erros esperados: 1.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values ('e1000000-0000-0000-0000-000000000001','dono@fora.pt'),('e1000000-0000-0000-0000-000000000002','arq@fora.pt'),('e1000000-0000-0000-0000-000000000003','estranho@fora.pt') on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into registos(empresa_id,colecao,id,obra_id,dados) values
 (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}'),(:'empresa','obras','ob2','ob2','{"designacao":"Armazém","estado":"em-curso"}'),
 (:'empresa','reunioes','r1','ob1','{"obraId":"ob1","titulo":"Reunião de obra","data":"2026-12-15","hora":"09:00"}'),
 (:'empresa','reunioes','r2','ob2','{"obraId":"ob2","titulo":"Outra obra","data":"2026-12-16","hora":"10:00"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values (:'empresa','ob1','dono@fora.pt','Sr. Dono','cliente'),(:'empresa','ob1','arq@fora.pt','Ana','arquiteto');
select pg_temp.como('e1000000-0000-0000-0000-000000000001','dono@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true);
select 'DONO vê a reunião da obra dele (r1)' t,string_agg(id,',') from registos where colecao='reunioes';
select 'DONO tenta marcar uma reunião (deve falhar)' t;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','reunioes','r3','ob1','{"obraId":"ob1","titulo":"x"}');
select pg_temp.como('e1000000-0000-0000-0000-000000000002','arq@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true);
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','reunioes','r4','ob1','{"obraId":"ob1","titulo":"Revisão da planta","data":"2026-12-17","hora":"15:00"}');
select 'ARQ marca reuniões e vê as da obra dela (r1,r4)' t,string_agg(id,',' order by id) from registos where colecao='reunioes';
select pg_temp.como('e1000000-0000-0000-0000-000000000003','estranho@fora.pt');
select 'pessoa de fora não vê nenhuma (0)' t,count(*) from registos where colecao='reunioes';
