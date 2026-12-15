const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};const sub=async()=>{await p.click('#mform button[type=submit]');await W(500)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>{const o=list('obras').find(o=>obraParc(o).length);return o&&o.id});
 const tab=async id=>{await go('obra-'+id);await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="pagamentos"]');await W()};
 if(ob){await tab(ob);
  const card=p.locator('#view .card.pag');ok(await card.count()===1,'separador dos pagamentos desenhado em React');
  const leg=await p.evaluate(id=>{const o=S.obras[id],iva=obraIva(o);return obraParc(o).map(x=>({v:eur(parcValor(x,o)),c:eur(parcValor(x,o)*(1+iva/100))}))},ob);
  const rows=card.locator('tbody tr:not(.tot)');ok(await rows.count()===leg.length,'uma linha por parcela ('+leg.length+')');
  let igual=true;for(let i=0;i<leg.length;i++){const t=await rows.nth(i).textContent();if(!t.includes(leg[i].v)||!t.includes(leg[i].c))igual=false}ok(igual,'valores sem e com IVA iguais aos da versão antiga');
  await p.screenshot({path:W0+'pag-desktop.png'});}
 else console.log('(exemplos sem plano de pagamentos)');
 // obra sem plano: criar plano por percentagens
 const ob2=await p.evaluate(()=>{const o=list('obras').find(o=>!obraParc(o).length&&obraOrc(o));return o&&o.id});
 await tab(ob2);ok(/Sem plano de pagamentos/.test(await p.locator('#view').textContent()),'obra sem plano explica o que fazer');
 await p.click('#view [data-act="newParc"]');await W();await p.fill('#f-desc','Adjudicação');await p.fill('#f-pct','30');await p.fill('#f-data','2026-12-01');await sub();
 await p.click('#view [data-act="newParc"]');await W();await p.fill('#f-desc','Conclusão');await p.fill('#f-pct','60');await p.fill('#f-data','2027-03-01');await sub();
 let t=await p.locator('#view .card.pag').textContent();
 ok(/Atenção: as percentagens somam 90,0 %, não 100 %/.test(t),'avisa quando as percentagens não somam 100 %');
 ok(await p.locator('#view tr.pag-atraso').count()===1,'parcela com data passada aparece em atraso');
 ok(/Próxima parcela/.test(await p.locator('#view .kpis').last().textContent())&&/Conclusão/.test(await p.locator('#view .kpis').last().textContent()),'indicador mostra a próxima parcela');
 const leg=await p.evaluate(id=>{const o=S.obras[id],iva=obraIva(o);return obraParc(o).map(x=>({v:eur(parcValor(x,o)),c:eur(parcValor(x,o)*(1+iva/100))}))},ob2);
 let ig=true;for(let i=0;i<leg.length;i++){const tx=await p.locator('#view .card.pag tbody tr').nth(i).textContent();if(!tx.includes(leg[i].v)||!tx.includes(leg[i].c))ig=false}ok(ig,'valores sem e com IVA iguais ao cálculo da versão antiga');
 // fatura e pagamento
 const r1=p.locator('#view .card.pag tbody tr').first();await r1.locator('[data-act="parcFat"]').click();await W();
 const fn=p.locator('#f-faturaNum, #f-num, #mform input[type=text]').first();await fn.fill('FT 2026/200');await sub();
 ok(/Faturada/.test(await p.locator('#view .card.pag tbody tr').first().textContent()),'"Registar fatura" passa a faturada');
 await p.locator('#view .card.pag tbody tr').first().locator('[data-act="parcPagar"]').click();await W();await sub();if(await p.locator('[data-act="confirmYes"]').count())await p.click('[data-act="confirmYes"]');await W();
 t=await p.locator('#view .card.pag tbody tr').first().textContent();ok(/Paga/.test(t),'"Registar pagamento" passa a paga');
 ok(/33 % do plano|33 %/.test(await p.locator('#view .kpis').last().textContent()),'pago em percentagem do plano (30 de 90 = 33 %)');
 await p.setViewportSize({width:390,height:844});await tab(ob2);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento da página');
 await p.screenshot({path:W0+'pag-mobile.png'});
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
