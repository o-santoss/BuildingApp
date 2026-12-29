const {chromium}=require('playwright');const fs=require('fs');const T='supabase/testes/';
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const ctx=await b.newContext({viewport:{width:1366,height:900}});const mock=fs.readFileSync(T+'mock-supabase.js','utf8');
 await ctx.route('**/supabase.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:mock}));
 await ctx.route('**/config.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:"window.LPJ_CLOUD={url:'https://x.supabase.co',anonKey:'anon'}"}));
 await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.jspdf={}'}));
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 const U='http://localhost:8768/index.html';
 const criar=async(em)=>{await p.goto(U+'?entrar');await W(900);await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e',em);await p.fill('#lg-p','segredo123');await p.click('#lgf button[type=submit]');await W(1000)};
 const sair=async()=>{await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mockdb'));d.session=null;localStorage.setItem('mockdb',JSON.stringify(d));localStorage.removeItem('lpjcd-empresa')});await p.goto(U+'?entrar');await W(300)};
 // 1. a construtora cria a empresa, a obra e convida
 await criar('rui@construtora.pt');await p.click('[data-act="ctSubs"]');await W();await p.fill('#lg-empId','Construtora Rui');await p.fill('#lg-nome','Rui');await p.click('#lgf button[type=submit]');await W(900);
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mockdb'));const e=d.empresas[0].id;const R=(c,o,ob)=>d.registos.push({empresa_id:e,colecao:c,id:o.id,obra_id:ob,dados:o});
   R('clientes',{id:'c1',nome:'Mary Smith',ativo:true},null);
   R('obras',{id:'ob1',codigo:'O-01',designacao:'Moradia em Loulé',estado:'em-curso',clienteId:'c1'},'ob1');
   R('orcamentos',{id:'or1',obraId:'ob1',nome:'Orçamento base',capitulos:[]},'ob1');
   R('autos',{id:'a1',obraId:'ob1',numero:1,estado:'enviado',data:'2026-12-01',qty:{}},'ob1');
   R('tarefas',{id:'t1',obraId:'ob1',titulo:'Rever caixilharia',estado:'por-fazer',estimativaH:8,gastasH:5,area:'arquiteto'},'ob1');
   R('custos',{id:'cu1',obraId:'ob1',descricao:'Cimento',valor:900},'ob1');
   localStorage.setItem('mockdb',JSON.stringify(d))});
 await p.reload();await W(1200);await p.goto(U+'#obra-ob1');await W(900);await p.click('#col2 [data-g="Cliente e equipa"]');await p.click('#col2 [data-t="pessoas"]');await W(700);
 const card=p.locator('.pessoas');
 const conv=async(em,pap,n)=>{await card.locator('input[type=email]').fill(em);if(n)await card.locator('input:not([type])').first().fill(n);await card.locator('select').last().selectOption(pap);await card.getByRole('button',{name:'Convidar'}).click();await W(600)};
 await conv('ana@atelie.pt','arquiteto','Ana Arquiteta');await conv('mary@mail.pt','cliente','Mary Smith');
 ok(await card.locator('tr[data-email]').count()===2,'a construtora convidou a arquiteta e a dona de obra');
 // 2. a arquiteta entra sem ter empresa
 await sair();await criar('ana@atelie.pt');
 // convites com aceitação (17/12/2026): antes de aceitar, só vê o convite; depois entra no projeto
 ok(await p.evaluate(()=>!LPJ.membro)&&/Moradia em Loulé/.test(await p.locator('#view').textContent()),'antes de aceitar só vê o convite, com o nome da obra');
 await p.click('[data-act="convResp"][data-v="1"]');await W(2000);
 ok(!/Ainda não foi convidado/.test(await p.locator('#view').textContent()),'a arquiteta convidada entra sem ter empresa');
 ok(await p.evaluate(()=>LPJ.mode==='cloud'&&LPJ.membro.convidado&&LPJ.perfil==='arquiteto'),'entra como convidada, com o ecrã de arquiteto');
 // conta grátis (17/12/2026): o convidado também tem «O meu perfil» e «Sair da conta»
 await p.click('.ti.ini');await W(300);ok(await p.locator('.conta-menu [data-act="sair"]').count()===1&&await p.locator('.conta-menu a[href="#perfil"]').count()===1,'o convidado tem o menu da conta, com o perfil e sair');
 await p.click('.conta-menu a[href="#perfil"]');await W(800);ok(/O meu perfil/.test(await p.locator('#view').textContent()),'o convidado abre «O meu perfil»');
 const nav=await p.locator('#nav').textContent();
 ok(!/Painel|Definições|Resultados|Faturas|Clientes|Presenças/.test(nav),'menu sem painel, contas, cadastro nem presenças ('+nav.replace(/\s+/g,' ').trim()+')');
 await p.goto(U+'#painel');await W(700);ok(!/#painel$/.test(p.url()),'o painel da empresa não abre (vai para '+p.url().split('#')[1]+')');
 await p.goto(U+'#definicoes');await W(700);ok(!/#definicoes$/.test(p.url()),'as definições da empresa não abrem');
 const dados=await p.evaluate(()=>({cl:Object.keys(LPJ.S.clientes).length,or:Object.keys(LPJ.S.orcamentos).length,cu:Object.keys(LPJ.S.custos).length,ob:Object.keys(LPJ.S.obras).length,t:Object.keys(LPJ.S.tarefas).length}));
 ok(dados.ob===1&&dados.t===1&&dados.cl===0&&dados.or===0&&dados.cu===0,'vê a obra e a tarefa; não recebe clientes, orçamento nem custos '+JSON.stringify(dados));
 await p.goto(U+'#obra-ob1');await W(800);
 const tabs=await p.locator('.tabs').textContent();ok(!/Orçamento|Custos|Tesouraria|Pessoas|Área do cliente/.test(tabs),'na obra só vê os separadores com os seus dados ('+tabs+')');
 await p.goto(U+'#tarefas');await W(800);
 // desde 24/12/2026 os convidados também registam o tempo das suas tarefas (a base de dados só aceita nas tarefas deles)
 ok(/Tempo gasto/.test(await p.locator('#view').textContent()),'nas tarefas aparece o tempo gasto');
 await p.getByRole('button',{name:'Nova tarefa'}).first().click();await W(500);
 ok(await p.locator('#t-gas').count()===1&&await p.locator('#tform').count()===1,'o formulário da tarefa tem o campo das horas gastas');
 // 3. a dona de obra entra e aprova o auto
 await sair();await criar('mary@mail.pt');
 await p.click('[data-act="convResp"][data-v="1"]');await W(2000);
 ok(await p.evaluate(()=>LPJ.role==='dono'&&LPJ.membro.convidado),'a dona de obra convidada entra na área do cliente');
 // a janela «A sua conta» saiu (17/12/2026): o botão do nome abre «O meu perfil», com os dados e sair
 await p.click('#perfbtn');await W(800);const pf=await p.locator('#view').textContent();
 ok(/O meu perfil/.test(pf)&&/Os seus dados/.test(pf)&&await p.locator('#view [data-act="sair"]').count()===1&&await p.locator('#modal-root .modal, #modal-root .mh').count()===0,'a dona de obra abre o perfil, com os seus dados e sair, sem janela');
 ok(await p.locator('[data-act="verComo"]').count()===0,'sem «Pré-visualizar como»');
 await p.click('#view a[href="#"]');await W(800);
 await p.click('.pside [data-s="aprov"]');await W(600);
 const ac=p.locator('.card[data-item="auto"]').first();ok(await ac.count()===1,'vê o auto à espera de aprovação');
 await ac.locator('[data-k="aprovar"]').click();await W(400);await p.click('#mform button[type=submit]');await W(900);
 const db=await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mockdb'));const u=d.users.find(x=>x.email==='mary@mail.pt').id;const au=d.registos.find(r=>r.colecao==='autos');const ap=d.registos.filter(r=>r.colecao==='aprovacoes');return{estado:au.dados.estado,por:au.atualizado_por===u,ap:ap.map(r=>r.dados)}});
 ok(db.ap.length===1&&db.ap[0].entidade==='dono'&&db.ap[0].meio==='portal'&&db.ap[0].decisao==='aprovado','a aprovação fica registada como dono de obra, no portal');
 ok(db.estado==='aprovado'&&!db.por,'o auto fica aprovado pela base de dados, sem a dona de obra gravar o auto');
 ok(await p.evaluate(()=>LPJ.S.autos.a1.estado)==='aprovado','o ecrã mostra o auto aprovado');
 // a dona de obra não consegue gravar o auto diretamente
 const r=await p.evaluate(async()=>{const x=await LPJ.sb.from('registos').upsert({empresa_id:LPJ.empId,colecao:'autos',id:'a1',obra_id:'ob1',dados:{id:'a1',obraId:'ob1',estado:'faturado'}});return x.error&&x.error.message});
 ok(!!r,'gravar o auto diretamente é recusado ('+r+')');
 await p.setViewportSize({width:390,height:844});await W(500);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento da página');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
