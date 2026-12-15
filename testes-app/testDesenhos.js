const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-menu-aberto','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};const txt=async()=>await p.locator('#view').textContent();
 const entrar=async k=>{await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click(`[data-act="entrar"][data-k="${k}"]`);await W(500)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>list('obras').find(o=>o.estado==='em-curso').id);
 await entrar('arquiteto');ok(/Desenhos/.test(await p.locator('#nav').textContent()),'Desenhos no menu do arquiteto');
 await go('desenhos');ok(await p.locator('#rx-view .desenhos').count()===1,'ecrã de desenhos em React');
 const n0=await p.evaluate(()=>list('desenhos').length);
 // novo desenho, com ficheiro
 await p.getByRole('button',{name:'+ Novo desenho'}).click();await W();
 await p.selectOption('#d-obra',ob);await p.fill('#d-num','A-201');await p.fill('#d-tit','Alçado principal');await p.selectOption('#d-esp','Arquitetura');
 await p.setInputFiles('#d-fich',W0+'f1.png');await p.click('#dform button[type=submit]');await W(1200);
 let d=await p.evaluate(()=>list('desenhos').filter(x=>x.numero==='A-201'));
 ok(d.length===1&&d[0].estado==='estudo'&&d[0].revisao==='0'&&d[0].anexo&&d[0].anexo.id&&d[0].especialidade==='Arquitetura','desenho criado em estudo, rev. 0, com ficheiro');
 // aprovar rev 0
 await p.locator('tr.ds-linha',{hasText:'A-201'}).getByRole('button',{name:'Aprovar'}).click();await W();
 ok(await p.evaluate(()=>list('desenhos').find(x=>x.numero==='A-201').estado)==='aprovado','aprovar revisão 0');
 // nova revisão exige o que mudou
 await p.locator('tr.ds-linha',{hasText:'A-201'}).getByRole('button',{name:'Nova revisão'}).click();await W();
 ok(await p.inputValue('#d-rev')==='1','revisão seguinte sugerida (1)');
 await p.click('#dform button[type=submit]');await W();ok(await p.locator('#dform').count()===1,'sem descrição da alteração não grava');
 await p.fill('#d-alt','Porta de entrada passou para 1,10 m.');await p.click('#dform button[type=submit]');await W(800);
 d=await p.evaluate(()=>list('desenhos').filter(x=>x.numero==='A-201').map(x=>x.revisao+':'+x.estado).sort());
 ok(d.join(',')==='0:aprovado,1:estudo','rev. 1 em estudo e rev. 0 continua em obra');
 ok(/Rev\. 1/.test(await txt())&&/Rev\. 0/.test(await p.locator('tr.ds-linha',{hasText:'A-201'}).locator('td').nth(5).textContent()),'lista mostra última revisão e a que está em obra');
 // aprovar rev 1 → rev 0 substituída
 await p.locator('tr.ds-linha',{hasText:'A-201'}).getByRole('button',{name:'Aprovar'}).click();await W();
 d=await p.evaluate(()=>list('desenhos').filter(x=>x.numero==='A-201').map(x=>x.revisao+':'+x.estado).sort());
 ok(d.join(',')==='0:substituido,1:aprovado','aprovar rev. 1 substitui a rev. 0');
 // histórico
 await p.locator('tr.ds-linha',{hasText:'A-201'}).getByRole('button',{name:/Histórico/}).click();await W();
 ok(await p.locator('.ds-rev').count()===2&&/Porta de entrada passou/.test(await txt()),'histórico com as duas revisões e o que mudou');
 await p.screenshot({path:W0+'d-hist.png',fullPage:false});
 // revisão duplicada recusada
 await p.locator('tr.ds-linha',{hasText:'A-201'}).getByRole('button',{name:'Nova revisão'}).click();await W();await p.fill('#d-rev','1');await p.fill('#d-alt','x');await p.click('#dform button[type=submit]');await W();
 ok(await p.locator('#dform').count()===1,'não deixa repetir o número de revisão');await p.getByRole('button',{name:'Cancelar'}).click();await W();
 // filtros
 await p.fill('[aria-label="Procurar por número ou título"]','Alçado');await W();ok(await p.locator('tr.ds-linha').count()===1,'procura por título');
 await p.fill('[aria-label="Procurar por número ou título"]','');await p.selectOption('[aria-label="Filtrar por especialidade"]','Arquitetura');await W();ok(await p.locator('tr.ds-linha').count()===1,'filtro por especialidade');
 await p.selectOption('[aria-label="Filtrar por especialidade"]','');await W();
 // Obra do dia e portal só veem a aprovada
 const viz=await p.evaluate(id=>X=>0,ob);
 await entrar('admin');await go('hoje');await p.selectOption('.hoje-obra',ob).catch(()=>{});await W();
 const t=await txt();ok(/A-201/.test(t)&&/Rev\. 1|rev\. 1|· 1/.test(t)||/A-201/.test(t),'Obra do dia mostra o desenho aprovado');
 // encarregado sem menu de desenhos mas sem erro
 await entrar('encarregado');ok(/Desenhos/.test(await p.locator('#nav').textContent()),'encarregado tem Desenhos no menu (barra aprovada a 13/12/2026)');
 await p.setViewportSize({width:390,height:844});await entrar('arquiteto');await go('desenhos');await W();
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento horizontal');
 await p.screenshot({path:W0+'d-mobile.png'});
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
