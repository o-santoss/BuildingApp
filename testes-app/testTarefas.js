const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-menu-aberto','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};const txt=async()=>await p.locator('#view').textContent();
 const entrar=async k=>{await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click(`[data-act="entrar"][data-k="${k}"]`);await W(500)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>{const o=list('obras').find(o=>o.estado==='em-curso');return{id:o.id,cod:o.codigo,pj:(projDaObra(o)||{}).id||null}});
 // menu
 ok(/Tarefas/.test(await p.locator('#nav').textContent()),'Tarefas no menu do administrador');
 const nova=async(o)=>{await p.getByRole('button',{name:'+ Nova tarefa'}).click();await W();await p.fill('#t-titulo',o.t);
   if(o.r!=null)await p.fill('#t-resp',o.r);if(o.a)await p.selectOption('#t-area',o.a);if(o.ob)await p.selectOption('#t-obra',o.ob);if(o.f)await p.selectOption('#t-fase',o.f);
   if(o.e)await p.fill('#t-est',String(o.e));if(o.g)await p.fill('#t-gas',String(o.g));if(o.p)await p.fill('#t-prazo',o.p);await p.click('#tform button[type=submit]');await W(400)};
 // arquiteto cria as suas
 await entrar('arquiteto');ok(/Tarefas/.test(await p.locator('#nav').textContent()),'Tarefas no menu do arquiteto');
 await go('tarefas');ok(await p.locator('#rx-view .tarefas').count()===1,'ecrã de tarefas em React');
 await nova({t:'Desenhos de licenciamento',ob:ob.id,f:'licenciamento',e:20,g:12});
 await nova({t:'Rever caderno de encargos',ob:ob.id,f:'projeto',e:6,p:'2026-12-01'});
 await nova({t:'Ligar ao cliente',e:1});
 ok(await p.evaluate(()=>list('tarefas').length)===3,'três tarefas criadas');
 const t1=await p.evaluate(()=>list('tarefas').find(t=>/licenciamento/.test(t.titulo)));
 ok(t1.area==='arquiteto'&&t1.responsavel==='Arquiteto'&&t1.criadoPor&&t1.fase==='licenciamento'&&t1.estimativaH===20,'tarefa guarda perfil, responsável, fase e estimativa');
 ok(/Atrasada/.test(await txt()),'prazo passado aparece como atrasado');
 // mover entre colunas
 await p.locator('.tcard',{hasText:'Ligar ao cliente'}).getByRole('button',{name:/Passar a Em curso/}).click();await W();
 await p.locator('.tcard',{hasText:'Ligar ao cliente'}).getByRole('button',{name:/Passar a Feita/}).click();await W();
 ok(await p.evaluate(()=>list('tarefas').find(t=>t.titulo==='Ligar ao cliente').estado)==='feita','mover para Em curso e Feita');
 // construtor cria uma
 await entrar('construtor');await go('tarefas');
 await nova({t:'Encomendar caixilharia',ob:ob.id,f:'execucao',e:3});
 let n=await p.locator('.tcard').count();ok(n===1,'construtor vê só as suas ("Só as minhas")');
 await p.getByRole('button',{name:'Quadro geral'}).click();await W();n=await p.locator('.tcard').count();ok(n===4,'quadro geral mostra todas ('+n+')');
 await p.selectOption('[aria-label="Filtrar por perfil"]','arquiteto');await W();ok(await p.locator('.tcard').count()===3,'filtro por perfil');
 await p.selectOption('[aria-label="Filtrar por perfil"]','');await p.selectOption('[aria-label="Filtrar por obra"]','-');await W();ok(await p.locator('.tcard').count()===1,'filtro sem obra');
 await p.selectOption('[aria-label="Filtrar por obra"]',ob.id);await W();ok(await p.locator('.tcard').count()===3,'filtro por obra');
 // editar e apagar
 await p.locator('.tcard',{hasText:'Encomendar caixilharia'}).locator('.tc-main').click();await W();await p.fill('#t-gas','4');await p.click('#tform button[type=submit]');await W();
 ok(await p.evaluate(()=>list('tarefas').find(t=>t.titulo==='Encomendar caixilharia').gastasH)===4,'editar tarefa');
 // valor por hora em Definições (administrador)
 await entrar('admin');await go('definicoes');await W(300);
 ok(await p.locator('#valor-hora').count()===1,'valor por hora aparece em Definições');
 await p.fill('#tx-base','40');await p.locator('#tx-base').blur();await W();
 ok(await p.evaluate(()=>S.taxas.tarefas.valorBase===40&&S.taxas.tarefas.modo==='todos'),'valor único para todos');
 await p.getByRole('radio',{name:'Um valor por pessoa'}).click();await W();
 await p.fill('[aria-label="Valor por hora de Arquiteto"]','60');await p.locator('[aria-label="Valor por hora de Arquiteto"]').blur();await W();
 ok(await p.evaluate(()=>S.taxas.tarefas.modo==='pessoa'&&S.taxas.tarefas.porPessoa['Arquiteto']===60),'valor por pessoa');
 await p.screenshot({path:W0+'t-defs.png',fullPage:false});
 // comparação com honorários
 await go('tarefas');await p.getByRole('button',{name:'Quadro geral'}).click().catch(()=>{});await p.selectOption('[aria-label="Filtrar por obra"]','');await W();
 const t=await txt();ok(/Tempo face aos honorários/.test(t),'comparação com os honorários');
 // arquiteto: (20+6)h*60 = 1560 estimado; gasto 12*60=720 ; construtor 3h*40=120 est, 4*40=160 gasto
 ok(/1\s?680,00\s?€/.test(t),'valor estimado = horas × valor de cada pessoa (1680 €)');ok(/880,00\s?€/.test(t),'valor gasto (880 €)');
 await p.screenshot({path:W0+'t-quadro.png',fullPage:true});
 // encarregado não vê valores
 await entrar('encarregado');await go('tarefas');ok(!/honorários|€\/hora/.test(await txt()),'encarregado não vê valores nem honorários');
 await p.setViewportSize({width:390,height:844});await W();ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento horizontal');
 await p.screenshot({path:W0+'t-mobile.png'});
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
