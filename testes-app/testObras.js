const {chromium}=require('playwright');const W0='testes-app/resultados/';
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const sep=async k=>{const b=p.locator(`[data-act="defsSep"][data-k="${k}"]`);if(await b.count())await b.click();await W(200)};const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errs.push('console: '+m.text())});
 const txt=async()=>await p.locator('#view').textContent();const U='http://localhost:8768/index.html';
 const entrar=async(e,pw,criar)=>{await p.goto(U+'?entrar');await W(800);if(criar)await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e',e);await p.fill('#lg-p',pw);await p.click('#lgf button[type=submit]');await W(1200)};
 const sair=async()=>{await p.evaluate(()=>ACT.sair({forca:1}));await W(1200)};
 await entrar('luis@teste.pt','segredo123',1);
 await p.click('[data-act="ctSubs"]');await W();await p.fill('#lg-empId','Construções Teste, Lda');await p.fill('#lg-nome','Luís');await p.click('#lgf button[type=submit]');await W(900);
 await p.goto(U+'#definicoes');await W(600);await p.evaluate(()=>{const E=exemplos();COLS.forEach(c=>{if(c!=='config')Object.values(E[c]||{}).forEach(r=>{const o=Object.assign({},r);delete o.exemplo;put(c,o.id,o)})})});await W(1500);
 // duas obras, cada uma com uma fotografia carregada, e uma fatura com anexo
 const info=await p.evaluate(async()=>{const obs=list('obras').filter(o=>!o.arquivada&&o.estado!=='cancelada');const o1=obs[0].id,o2=obs[1].id;
   const mk=async n=>{const c=document.createElement('canvas');c.width=c.height=8;const bl=await new Promise(r=>c.toBlob(r,'image/png'));return storeFile(new File([bl],n,{type:'image/png'}))};
   const a1=await mk('a1.png'),a2=await mk('a2.png'),a3=await mk('fatura.png');
   put('fotos','fx1',{id:'fx1',obraId:o1,data:today(),anexo:a1,visivel:false});put('fotos','fx2',{id:'fx2',obraId:o2,data:today(),anexo:a2,visivel:false});
   const cu=list('custos')[0];put('custos',cu.id,Object.assign({},cu,{obraId:o1,faturaAnexo:a3}));
   const t=list('trabalhadores')[0];put('trabalhadores',t.id,Object.assign({},t,{custoHora:14}));
   return{o1,o2,a1:a1.id,a2:a2.id,a3:a3.id}});await W(1200);
 await p.goto(U+'#definicoes');await W(800);await sep('pessoas');await p.click('[data-act="convidar"]');await W();await p.fill('#f-email','enc@teste.pt');await p.fill('#f-nome','Zé Encarregado');await p.click('#mform button[type=submit]');await W(800);
 ok(/Convite pendente/.test(await txt()),'convite ao encarregado');
 await sair();
 // encarregado entra ainda sem obras
 await entrar('enc@teste.pt','segredo456',1);await W(800);
 ok(/#resumo/.test(p.url()),'encarregado entra no Hoje novo');await p.evaluate(()=>{location.hash='#hoje'});await p.waitForTimeout(800);
 ok(await p.evaluate(()=>list('obras').length)===0,'sem obras atribuídas não vê nenhuma obra');
 const tr=await p.evaluate(()=>list('trabalhadores'));ok(tr.length>0&&tr.every(t=>t.custoHora===undefined&&t.custoHoraExtra===undefined&&t.nif===undefined&&t.nome),'vê os nomes da equipa sem custo por hora ('+tr.length+')');
 await sair();
 // o administrador atribui a obra 1
 await entrar('luis@teste.pt','segredo123');await p.goto(U+'#definicoes');await W(1000);await sep('pessoas');
 const t=await txt();ok(/Nenhuma/.test(t),'Definições mostram encarregado sem obras');
 await p.locator('tr',{hasText:'enc@teste.pt'}).locator('[data-act="userObras"]').click();await W();
 await p.check(`#modal-root input[value="${info.o1}"]`);await p.selectOption('#uob-papel','encarregado');await p.click('[data-act="userObrasGuardar"]');await W(1000);
 ok(/1 obra/.test(await p.locator('tr',{hasText:'Zé Encarregado'}).textContent()),'obra atribuída ao encarregado');
 await p.screenshot({path:W0+'o-definicoes.png',fullPage:true});
 // permissões por papel (17/12/2026): o administrador muda o padrão de cada papel para a empresa
 await sep('permissoes');await W(600);const pc=p.locator('.perm-papeis');
 ok(await pc.count()===1,'Admin › Permissões mostra as permissões por papel');
 await pc.getByRole('button',{name:'Encarregado'}).click();await W(300);
 ok(await pc.locator('tr[data-area="custos"] input').first().isDisabled(),'encarregado: os custos não se podem marcar');
 await pc.getByRole('button',{name:'Arquiteto'}).click();await W(300);
 const vo=pc.locator('tr[data-area="orcamentos"] input').first();ok(!(await vo.isChecked()),'arquiteto: por omissão não vê o orçamento');
 await vo.check();await pc.getByRole('button',{name:'Guardar arquiteto'}).click();await W(700);
 const pp=await p.evaluate(()=>(JSON.parse(localStorage.getItem('mockdb')).papeis_permissoes||[]).find(x=>x.papel==='arquiteto'));
 ok(pp&&pp.ver.includes('orcamentos')&&!pp.ver.includes('custos'),'fica guardado para os arquitetos da empresa');
 ok(await pc.locator('tr[data-area="orcamentos"] input').first().isChecked()&&/Mudado pelo administrador/.test(await pc.textContent()),'mostra que foi mudado');await pc.screenshot({path:W0+'permissoes.png'});
 await sair();
 // encarregado: só a obra 1, só os anexos dela
 await entrar('enc@teste.pt','segredo456');await W(800);
 const v=await p.evaluate(async i=>({obras:list('obras').map(o=>o.id),fotos:list('fotos').map(f=>f.id),custos:list('custos').length,
   u1:!!(await cloudSigned(i.a1)),u2:!!(await cloudSigned(i.a2)),u3:!!(await cloudSigned(i.a3))}),info);
 ok(v.obras.length===1&&v.obras[0]===info.o1,'só vê a obra atribuída');
 // dois menus (17/12/2026): quem não é administrador só tem os seus projetos, sem as áreas da empresa
 ok(await p.evaluate(()=>LPJ.participante&&LPJ.perfil==='encarregado'),'o colega entra com o papel que tem na obra (encarregado)');
 for(const r of ['clientes','faturacao','tesouraria','definicoes']){await p.goto(U+'#'+r);await W(500);ok(!p.url().endsWith('#'+r),'sem administração, '+r+' não abre')}
 ok(await p.evaluate(()=>list('clientes').length)===0,'não recebe os clientes da empresa');
 ok(v.fotos.includes('fx1')&&!v.fotos.includes('fx2'),'só vê as fotografias dessa obra');ok(v.custos===0,'não vê custos');
 ok(v.u1&&!v.u2&&!v.u3,'anexos: abre o da sua obra, não o da outra obra nem a fatura');
 ok(await p.evaluate(()=>list('trabalhadores').every(t=>t.custoHora===undefined)),'continua sem custo por hora');
 await p.setViewportSize({width:390,height:844});await p.goto(U+'#hoje');await W(800);
 ok(/Obra do dia/.test(await txt())&&!/Não há obras/.test(await txt()),'Obra do dia abre na obra atribuída');
 await p.locator('textarea[aria-label="O que se fez hoje"]').fill('Diário do encarregado.');await p.getByRole('button',{name:'Guardar diário'}).click();await W(1200);
 const d=await p.evaluate(()=>JSON.parse(localStorage.getItem('mockdb')));ok(d.registos.some(r=>r.colecao==='diario'&&r.obra_id===info.o1&&/encarregado/.test(r.dados.texto)),'grava o diário da sua obra');
 ok((await p.evaluate(()=>LPJ.filaN))===0,'nada ficou na fila (gravações aceites)');
 // áreas da empresa (17/12/2026): o administrador dá os registos (clientes) a este funcionário
 await p.setViewportSize({width:1366,height:900});await sair();
 await entrar('luis@teste.pt','segredo123');await p.goto(U+'#definicoes');await W(1000);await sep('pessoas');
 await p.locator('tr',{hasText:'enc@teste.pt'}).locator('[data-act="userAreas"]').click();await W();
 await p.selectOption('#ua-cad','1');await p.click('[data-act="userAreasGuardar"]');await W(1000);
 ok(/Clientes, fornecedores e subempreiteiros/.test(await p.locator('tr',{hasText:'Zé Encarregado'}).textContent()),'a tabela mostra a área dada');
 await sair();await entrar('enc@teste.pt','segredo456');await W(800);
 ok(await p.evaluate(()=>list('clientes').length)>0,'com a área dada, já recebe os clientes');
 await p.goto(U+'#clientes');await W(700);ok(p.url().endsWith('#clientes'),'e abre a página de clientes');
 await p.goto(U+'#faturacao');await W(600);ok(!p.url().endsWith('#faturacao'),'a faturação continua fechada (não foi dada)');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
