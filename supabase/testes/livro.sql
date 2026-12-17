\set ON_ERROR_STOP 0
\pset footer off
-- Livro de obra: perguntas, aprovações de materiais e convites ficam registados e não se alteram nem se apagam.
-- Os ERROR esperados estão marcados com "(deve falhar)": 6 no total.
create or replace function pg_temp.como(u text,e text) returns void language plpgsql as $$ begin
 perform set_config('request.jwt.claim.sub',u,false);perform set_config('request.jwt.claims',json_build_object('sub',u,'email',e)::text,false); end $$;
insert into auth.users values
 ('c1000000-0000-0000-0000-000000000001','arq@fora.pt'),('c1000000-0000-0000-0000-000000000002','dono@fora.pt'),
 ('c1000000-0000-0000-0000-000000000003','outro@fora.pt')
 on conflict do nothing;
set role authenticated;
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select public.criar_empresa('Construções A, Lda','Luís') as empresa \gset
reset role; select public.definir_plano(:'empresa','pro',null,null); set role authenticated;
insert into registos(empresa_id,colecao,id,obra_id,dados) values (:'empresa','obras','ob1','ob1','{"designacao":"Moradia","estado":"em-curso"}');
insert into projeto_membros(empresa_id,ref,email,nome,papel) values
 (:'empresa','ob1','arq@fora.pt','Ana Arquiteta','arquiteto'),(:'empresa','ob1','dono@fora.pt','Sr. Dono','cliente');
select 'convites enviados ficam no livro (2)' t,count(*) from livro_obra where tipo='convite_enviado';
select 'tenta escrever um convite à mão no livro (deve falhar)' t;
insert into livro_obra(empresa_id,obra_id,tipo,texto) values (:'empresa','ob1','convite_aceite','falso');

-- a arquiteta aceita; o construtor faz-lhe uma pergunta
select pg_temp.como('c1000000-0000-0000-0000-000000000001','arq@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true);
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
select 'convite aceite fica no livro (1)' t,count(*) from livro_obra where tipo='convite_aceite';
insert into livro_obra(empresa_id,obra_id,tipo,texto,para,quem,nome,criado_em)
 values (:'empresa','ob1','pergunta','A soleira fica à cota +0,15 ou +0,20?',array['c1000000-0000-0000-0000-000000000001']::uuid[],
         'c1000000-0000-0000-0000-000000000003','Nome falso','2020-01-01') returning id as pergunta \gset
select 'quem, nome e data vêm do servidor (Luís, hoje)' t,quem=auth.uid() as quem_certo,nome,criado_em::date=current_date as data_de_hoje from livro_obra where id=:pergunta;
select 'Luís tenta corrigir a pergunta (deve falhar)' t; update livro_obra set texto='outra' where id=:pergunta;
select 'Luís tenta apagar a pergunta (deve falhar)' t; delete from livro_obra where id=:pergunta;
reset role;
select 'nem o dono da base de dados a altera (deve falhar)' t; update livro_obra set texto='outra' where id=:pergunta;
set role authenticated;

-- a arquiteta vê a pergunta e responde; o dono de obra não a vê
select pg_temp.como('c1000000-0000-0000-0000-000000000001','arq@fora.pt');
select 'ARQ vê a pergunta que lhe fizeram (1)' t,count(*) from livro_obra where tipo='pergunta';
insert into livro_obra(empresa_id,obra_id,tipo,ref,texto,para) values (:'empresa','ob1','resposta',:'pergunta','+0,15',array['11111111-1111-1111-1111-111111111111']::uuid[]);
select 'ARQ tenta apagar a resposta (deve falhar)' t; delete from livro_obra where tipo='resposta';
select pg_temp.como('c1000000-0000-0000-0000-000000000002','dono@fora.pt'); select public.aceitar_convites() + public.responder_convite_projeto(null, true);
select 'DONO não vê a conversa dos outros (0)' t,count(*) from livro_obra where tipo in ('pergunta','resposta');
select 'DONO vê o seu convite (enviado e aceite: 2)' t,count(*) from livro_obra where tipo like 'convite%';

-- materiais: proposta do construtor, para quem aprova nesta obra (dono de obra)
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
insert into livro_obra(empresa_id,obra_id,tipo,ref,texto,para_papeis) values (:'empresa','ob1','material_proposta','ft-01','Torneira equivalente em vez de SA03',array['cliente']);
select pg_temp.como('c1000000-0000-0000-0000-000000000002','dono@fora.pt');
select 'DONO vê a proposta de material dirigida a ele (1)' t,count(*) from livro_obra where tipo='material_proposta';
insert into livro_obra(empresa_id,obra_id,tipo,ref,texto) values (:'empresa','ob1','material_aprovado','ft-01','Aprovado');
select 'a aprovação fica com o nome e o papel de quem aprovou' t,nome,papel from livro_obra where tipo='material_aprovado';

-- alguém de fora não lê nem escreve
select pg_temp.como('c1000000-0000-0000-0000-000000000003','outro@fora.pt');
select 'pessoa de fora não vê nada (0)' t,count(*) from livro_obra;
select 'pessoa de fora tenta escrever (deve falhar)' t;
insert into livro_obra(empresa_id,obra_id,tipo,texto) values (:'empresa','ob1','pergunta','olá');

-- retirar um convite também fica registado; o livro inteiro continua lá
select pg_temp.como('11111111-1111-1111-1111-111111111111','luis@exemplo.pt');
delete from projeto_membros where email='dono@fora.pt' or user_id='c1000000-0000-0000-0000-000000000002';
select 'convite retirado fica no livro (1)' t,count(*) from livro_obra where tipo='convite_retirado';
select 'registos no livro (esperado 9)' t,count(*) from livro_obra;

-- apagar a conta da arquiteta: os registos ficam, sem o nome dela
select pg_temp.como('c1000000-0000-0000-0000-000000000001','arq@fora.pt');
select public.apagar_minha_conta();
reset role;
select 'depois de apagar a conta: registos continuam (9) e a resposta fica "Utilizador apagado"' t,count(*),
 (select nome from livro_obra where tipo='resposta') from livro_obra;
