const {chromium}=require('playwright');const fs=require('fs');const T='supabase/testes/';
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const ctx=await b.newContext({viewport:{width:1366,height:900}});const mock=fs.readFileSync(T+'mock-supabase.js','utf8');
 await ctx.route('**/supabase.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:mock}));
 await ctx.route('**/config.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:"window.LPJ_CLOUD={url:'https://x.supabase.co',anonKey:'anon'}"}));
 await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.jspdf={}'}));
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8768/index.html?entrar');await W(800);
 await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e','rui@construtora.pt');await p.fill('#lg-p','segredo123');await p.click('#lgf button[type=submit]');await W(600);
 await p.click('[data-act="ctSubs"]');await W();await p.fill('#lg-empId','Construtora Rui');await p.fill('#lg-nome','Rui');await p.click('#lgf button[type=submit]');await W(900);
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mockdb'));const e=d.empresas[0].id;
   d.registos.push({empresa_id:e,colecao:'obras',id:'ob1',obra_id:'ob1',dados:{id:'ob1',codigo:'O-01',designacao:'Moradia em Loulé',estado:'em-curso'}});
   d.registos.push({empresa_id:e,colecao:'projetos',id:'pj1',obra_id:'pj1',dados:{id:'pj1',codigo:'P-01',designacao:'Casa na Serra',estado:'em-curso',honorarios:[]}});
   localStorage.setItem('mockdb',JSON.stringify(d))});
 await p.reload();await W(1200);await p.goto('http://localhost:8768/index.html#obra-ob1');await W(900);
 await p.click('#col2 [data-g="Cliente e equipa"]');await p.click('#col2 [data-t="pessoas"]');await W(700);
 const card=p.locator('.pessoas');ok(await card.count()===1,'a ficha da obra tem o separador Pessoas');
 const conv=async(em,pap)=>{await card.locator('input[type=email]').fill(em);await card.locator('select').last().selectOption(pap);await card.getByRole('button',{name:'Convidar'}).click();await W(600)};
 for(const [em,pap] of [['ana@atelie.pt','arquiteto'],['eng@calc.pt','engenheiro'],['fisc@fis.pt','fiscalizacao']])await conv(em,pap);
 // «Convidados com edição: 3» ou «0 ativos · 3 por aceitar»: conta o total
 const comEdicao=t=>{const m=/Convidados com edição: (\d+)(?: ativos?)?(?: · (\d+) por aceitar)?/.exec(t);return m?(+m[1])+(+m[2]||0):-1};
 ok(comEdicao(await card.textContent())===3,'três convidados com edição');
 await conv('dono@mail.pt','cliente');
 ok(comEdicao(await card.textContent())===3,'o dono de obra não conta como convidado com edição');
 await conv('quarto@x.pt','construtor');
 ok(!/só com leitura/.test(await p.locator('#toast').textContent()),'sem limite: o quarto convidado não é avisado de que entra só com leitura');
 const linha=e=>card.locator(`tr[data-email="${e}"]`);
 ok(/Edita/.test(await linha('quarto@x.pt').textContent())&&comEdicao(await card.textContent())===4,'sem limite: o quarto convidado também edita');
 ok(/Aprova e comenta/.test(await linha('dono@mail.pt').textContent()),'o dono de obra aprova e comenta');
 // tirar a edição ao engenheiro
 await linha('eng@calc.pt').getByRole('button',{name:'O que vê'}).click();await W(400);
 for(const cb of await p.locator('.pp-modal input[aria-label^="Escreve"]').all())if(await cb.isChecked())await cb.uncheck();
 await p.locator('.pp-modal button:has-text("Guardar")').click();await W(600);
 ok(/Só lê/.test(await linha('eng@calc.pt').textContent())&&comEdicao(await card.textContent())===3,'tirar a edição ao engenheiro');
 // dar outra vez a edição: vários convidados com as mesmas permissões
 await linha('eng@calc.pt').getByRole('button',{name:'O que vê'}).click();await W(400);
 ok(await p.locator('.pp-modal .pp-cheio').count()===0,'não há aviso de limite');
 await p.locator('.pp-modal input[aria-label="Escreve Tarefas"]').check();await p.locator('.pp-modal button:has-text("Guardar")').click();await W(600);
 ok(/Edita/.test(await linha('eng@calc.pt').textContent()),'o engenheiro volta a editar, com o quarto também a editar');
 await linha('quarto@x.pt').getByRole('button',{name:'O que vê'}).click();await W(400);
 await p.locator('.pp-modal input[aria-label="Escreve Tarefas"]').check();await p.locator('.pp-modal button:has-text("Guardar")').click();await W(600);
 ok(/Edita/.test(await linha('quarto@x.pt').textContent()),'o quarto convidado continua a editar');
 const db=await p.evaluate(()=>JSON.parse(localStorage.getItem('mockdb')).projeto_membros.find(m=>m.email==='quarto@x.pt'));
 ok(db.escrever.includes('tarefas')&&db.ver.includes('tarefas'),'permissões gravadas na base de dados');
 // encarregado convidado: valores bloqueados
 await conv('enc@obra.pt','encarregado');
 await linha('enc@obra.pt').getByRole('button',{name:'O que vê'}).click();await W(400);
 ok(await p.locator('.pp-modal input[aria-label="Vê Orçamento"]').isDisabled(),'o encarregado não pode ver valores');
 await p.locator('.pp-modal button:has-text("Cancelar")').click();await W(300);
 // responsável de fora
 await conv('fora@x.pt','responsavel');
 ok(/tem de ser uma pessoa da empresa/.test(await card.textContent()),'responsável de fora da empresa recusado');
 // retirar
 await linha('fisc@fis.pt').getByRole('button',{name:'Retirar'}).click();await W(700);
 ok(await linha('fisc@fis.pt').count()===0,'retirar uma pessoa do projeto');
 await card.screenshot({path:'testes-app/resultados/pessoas-obra.png'});
 // projeto de arquitetura
 await p.goto('http://localhost:8768/index.html#projeto-pj1');await W(900);
 const tb=p.locator('[data-t="pessoas"]');ok(await tb.count()>=1,'o projeto de arquitetura tem o separador Pessoas');
 await tb.first().click();await W(900);
 ok(await p.locator('.pessoas').count()===1&&/Ainda ninguém/.test(await p.locator('.pessoas').textContent()),'pessoas do projeto de arquitetura (separadas da obra)');
 await p.setViewportSize({width:390,height:844});await W(500);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento da página');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
