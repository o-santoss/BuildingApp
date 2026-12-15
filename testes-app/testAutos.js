const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};const sim=async()=>{await W(250);if(await p.locator('[data-act="confirmYes"]').count())await p.click('[data-act="confirmYes"]');await W(400)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>list('obras').find(o=>obraAutos(o).length).id);
 const tab=async()=>{await go('obra-'+ob);await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="autos"]');await W()};await tab();
 const card=p.locator('#view .card.autos');ok(await card.count()===1,'separador dos autos desenhado em React');
 const leg=await p.evaluate(ob=>{const o=S.obras[ob],orc=obraOrc(o);return obraAutos(o).map(a=>({n:String(a.numero),v:eur(autoValor(a,orc)),r:eur(autoValor(a,orc)*num(a.retencaoPct)/100),e:AUTO_ST[a.estado]}))},ob);
 const rows=card.locator('tbody tr');ok(await rows.count()===leg.length,'um auto por linha ('+leg.length+')');
 let igual=true;for(let i=0;i<leg.length;i++){const t=await rows.nth(i).textContent();if(!(t.includes(leg[i].v)&&t.includes(leg[i].r)&&t.includes(leg[i].e)))igual=false}
 ok(igual,'valores, retenções e estados iguais aos da versão antiga');
 const med=await p.evaluate(ob=>{const o=S.obras[ob],orc=obraOrc(o);return eur(sum(obraAutos(o).filter(a=>CERT.includes(a.estado)),a=>autoValor(a,orc)))},ob);
 ok((await card.locator('.kpi').first().textContent()).includes(med),'indicador "Medido e aprovado" certo ('+med+')');
 await p.screenshot({path:W0+'autos-desktop.png'});
 // novo auto
 const n0=leg.length;await card.locator('[data-act="newAuto"]').click();await W();ok(await p.locator('#autof').count()===1,'"+ Novo auto" abre o auto');
 await p.fill('#u-de','2026-12-01');await p.fill('#u-ate','2026-12-12');const inp=p.locator('#autof input[data-l]').first();await inp.fill('1');
 await p.click('[data-act="autoSave"]');await sim();
 ok(await p.locator('#view .card.autos tbody tr').count()===n0+1,'auto novo aparece na lista');
 const novo=p.locator('#view .card.autos tbody tr').last();ok(/Rascunho/.test(await novo.textContent()),'auto novo fica em rascunho');
 // enviar
 await novo.locator('[data-act="autoSend"]').click();await sim();
 const nv=p.locator('#view .card.autos tbody tr').last();ok(/Enviado ao dono de obra/.test(await nv.textContent()),'"Enviar ao dono de obra" muda o estado');
 // aprovar com registo (fiscalização)
 let ultimo=p.locator('#view .card.autos tbody tr').last();await ultimo.locator('[data-act="autoAprov"]').click();await W();
 await p.selectOption('#f-ent','fisc');await p.fill('#f-por','Eng.ª Ana Fiscal');await p.fill('#f-dataAprov','2099-01-01');await p.click('#mform button[type=submit]');await W();
 ok(/não pode ser no futuro/.test(await p.locator('#merr').textContent()),'data de aprovação no futuro é recusada');
 await p.fill('#f-dataAprov','2026-12-12');await p.selectOption('#f-meio','papel');await p.click('#mform button[type=submit]');await sim();
 const reg=await p.evaluate(()=>Object.values(S.aprovacoes));
 ok(reg.length===1&&reg[0].decisao==='aprovado'&&reg[0].entidade==='fisc'&&reg[0].nome==='Eng.ª Ana Fiscal'&&reg[0].dataAprov==='2026-12-12'&&reg[0].registadoPor==='Administrador'&&/T\d\d:\d\d/.test(reg[0].em),'aprovação registada com quem aprovou, fiscalização, data, quem registou e hora');
 ultimo=p.locator('#view .card.autos tbody tr').last();let tx=await ultimo.textContent();
 ok(/Aprovado por Eng.ª Ana Fiscal \(fiscalização\) a 12\/12\/2026, em documento assinado/.test(tx)&&/Registado por Administrador a \d\d\/\d\d\/\d{4} às \d\d:\d\d/.test(tx),'lista mostra quem aprovou e quem registou, com data e hora');
 await ultimo.screenshot({path:W0+'autos-aprovacao.png'});
 // anular
 await ultimo.locator('[data-act="autoAnular"]').click();await W();await p.fill('#f-motivo','Valor medido em duplicado.');await p.click('#mform button[type=submit]');await sim();
 ultimo=p.locator('#view .card.autos tbody tr').last();tx=await ultimo.textContent();
 ok(/Enviado ao dono de obra/.test(tx)&&await p.evaluate(()=>Object.keys(S.aprovacoes).length)===2,'anular volta a "enviado" e guarda as duas decisões');
 await ultimo.locator('summary').click();await W();ok(/Aprovação anulada: Valor medido em duplicado/.test(await ultimo.textContent()),'histórico mostra a anulação');
 // faturação recusa sem registo
 const r=await p.evaluate(()=>{const a=list('autos').filter(x=>!x.exemplo).pop();put('autos',a.id,Object.assign({},a,{estado:'aprovado'}));const antes=S.autos[a.id].estado;ACT.fatExport({id:'*'});return{antes,depois:S.autos[a.id].estado,tem:autoTemAprovacao(S.autos[a.id])}});
 ok(r.antes==='aprovado'&&r.depois==='aprovado'&&!r.tem,'faturação deixa de fora um auto sem aprovação registada');
 await p.evaluate(()=>{const a=list('autos').filter(x=>!x.exemplo).pop();put('autos',a.id,Object.assign({},a,{estado:'enviado'}))});await tab();
 // devolver
 if(await nv.locator('[data-act="autoDev"]').count()){await nv.locator('[data-act="autoDev"]').click();await W();
   await p.fill('#f-por','Sr. Dono');await p.fill('#f-motivo','Falta medir a parede norte.');
   const sv=p.locator('.modal [data-act="formSave"], .modal button[type=submit]').first();if(await sv.count())await sv.click();await sim();
   const t=await p.locator('#view .card.autos tbody tr').last().textContent();ok(/Devolvido/.test(t),'"Devolver" muda o estado para devolvido'+(/parede norte/.test(t)?' e mostra o motivo':''));}
 // filtros
 const fc=p.locator('#view .card.autos .orc-filtro .chip');if(await fc.count()){await fc.filter({hasText:'Por enviar'}).click();await W();
   const t=(await p.locator('#view .card.autos tbody .pill').allTextContents()).join('|');ok(t&&!/^Aprovado$|Enviado para fatura/im.test(t.replace(/\|/g,'\n')),'filtro "Por enviar" esconde os aprovados');
   await fc.filter({hasText:'Todos'}).click();await W();}
 // telemóvel
 await p.setViewportSize({width:390,height:844});await tab();ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento da página');
 await p.screenshot({path:W0+'autos-mobile.png'});await p.setViewportSize({width:1280,height:900});
 // obra sem orçamento aprovado
 await p.evaluate(()=>put('obras','obx',{id:'obx',codigo:'OB-X',nome:'Sem orçamento',estado:'proposta'}));await go('obra-obx');await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="autos"]');await W();
 ok(/Ainda sem orçamento aprovado/.test(await p.locator('#view').textContent()),'obra sem orçamento aprovado explica o que falta');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
