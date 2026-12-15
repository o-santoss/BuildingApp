const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};
 const entrar=async k=>{await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click(`[data-act="entrar"][data-k="${k}"]`);await W(500)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>list('obras').find(o=>list('orcamentos').some(x=>x.obraId===o.id)).id);
 await go('obra-'+ob);await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="orcamento"]');await W();
 const leg=await p.evaluate(ob=>{const o=S.obras[ob],{sel}=selOrc(o),T=orcTotais(sel);return{v:eur(T.venda),c:eur(T.custo),i:eur(T.venda+T.iva),caps:(sel.capitulos||[]).length,arts:(sel.capitulos||[]).reduce((n,c)=>n+(c.artigos||[]).length,0)}},ob);
 const card=p.locator('#view .card.orc');ok(await card.count()===1,'separador do orçamento desenhado em React');
 const tx=await card.textContent();ok(tx.includes(leg.v)&&tx.includes(leg.c)&&tx.includes(leg.i),'totais iguais aos da versão antiga ('+leg.v+' / '+leg.i+')');
 ok(await card.locator('tr.cap').count()===leg.caps&&await card.locator('tr.click[data-act="editArt"]').count()===leg.arts,`capítulos e artigos certos (${leg.caps} / ${leg.arts})`);
 ok(await card.locator('th',{hasText:'Custo unit.'}).count()===1,'administrador vê o custo unitário');
 await p.screenshot({path:W0+'orc-desktop.png'});
 // fechar e abrir capítulo
 const c1=card.locator('.orc-cap-t').first();await c1.click();await W();
 ok(await card.locator('tr.click').count()<leg.arts&&await c1.getAttribute('aria-expanded')==='false','fechar um capítulo esconde os artigos');
 await c1.click();await W();ok(await card.locator('tr.click').count()===leg.arts,'abrir volta a mostrar');
 // procurar
 if(await card.locator('input[type=search]').count()){const nome=await p.evaluate(ob=>{const{sel}=selOrc(S.obras[ob]);return sel.capitulos.flatMap(c=>c.artigos||[])[0].desig},ob);
   await card.locator('input[type=search]').fill(String(nome).slice(0,8));await W();const n=await card.locator('tr.click').count();ok(n>=1&&n<leg.arts,'procurar filtra os artigos ('+n+')');
   await card.locator('input[type=search]').fill('zzzzqqq');await W();ok(/Nenhum artigo corresponde/.test(await card.textContent()),'procura sem resultados avisa');
   await card.locator('input[type=search]').fill('');await W();}
 // abrir artigo (rato e teclado)
 await card.locator('tr.click').first().click();await W();ok(await p.locator('#artf').count()===1,'clicar num artigo abre a ficha do artigo');
 await p.click('[data-act="closeModal"]');await W();
 await card.locator('tr.click').first().focus();await p.keyboard.press('Enter');await W();ok(await p.locator('#artf').count()===1,'Enter num artigo também abre (teclado)');
 await p.click('[data-act="closeModal"]');await W();
 // nova versão (rascunho) e editar
 const nv0=await card.locator('[data-act="selOrc"]').count();
 await card.locator('[data-act="dupOrc"]').click();await W();if(await p.locator('[data-act="confirmYes"]').count())await p.click('[data-act="confirmYes"]');await W(500);
 ok(await p.locator('#view .card.orc [data-act="selOrc"]').count()===nv0+1,'"Nova versão" cria uma versão ('+(nv0+1)+')');
 const rasc=await p.locator('#view .card.orc [data-act="addCap"]').count();ok(rasc===1&&await p.locator('#view .card.orc [data-act="addArt"]').count()>=1,'versão em rascunho permite editar capítulos e artigos');
 // marca no artigo aparece
 await p.evaluate(ob=>{const{sel}=selOrc(S.obras[ob]);const o=clone(sel);o.capitulos[0].artigos[0].marca='aprovar';put('orcamentos',o.id,o);render()},ob);await W();
 ok(await p.locator('#view .card.orc .pill',{hasText:'Valor por aprovar'}).count()===1,'artigo marcado mostra "Valor por aprovar"');
 const chip=p.locator('#view .card.orc .orc-filtro .chip',{hasText:'Por aprovar'});ok(await chip.count()===1,'filtro de artigos por aprovar e extras aparece');
 await chip.click();await W();ok(await p.locator('#view .card.orc tr.click').count()===1,'filtro mostra só o artigo marcado');
 // perfil sem custos
 let sem=null;for(const k of ['pm','engenheiro','arquiteto','construtor','encarregado']){await entrar(k);if(await p.evaluate(()=>can('orc')&&!can('custos')&&!can('orc',2))){sem=k;break}}
 if(sem){await go('obra-'+ob);await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="orcamento"]');await W();
   ok(await p.locator('#view .card.orc th',{hasText:'Custo unit.'}).count()===0&&!/Custo direto|Margem bruta/.test(await p.locator('#view .card.orc').textContent()),'perfil '+sem+' não vê custos no orçamento');
   ok(await p.locator('#view .card.orc [data-act="addCap"]').count()===0,'perfil '+sem+' não edita');}
 else console.log('(nenhum perfil só de leitura sem custos)');
 // telemóvel
 await entrar('admin');await p.setViewportSize({width:390,height:844});await go('obra-'+ob);await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="orcamento"]');await W();
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento da página (tabela desliza dentro do cartão)');
 await p.screenshot({path:W0+'orc-mobile.png'});await p.setViewportSize({width:1280,height:900});
 // obra sem orçamento
 const ob2=await p.evaluate(()=>{put('obras','obtst',{id:'obtst',codigo:'OB-TESTE',nome:'Obra de teste',estado:'proposta'});return 'obtst'});
 if(ob2){await go('obra-'+ob2);await (async()=>{const c=p.locator('.mv-completo');if(await c.count()){await c.first().click();await W(300)}})();await p.click('[data-act="tab"][data-t="orcamento"]');await W();const bt=p.locator('#view [data-act="newOrc"]');ok(await bt.count()===1,'obra sem orçamento mostra "Criar orçamento"');
   await bt.click();await W(500);if(await p.locator('[data-act="confirmYes"]').count())await p.click('[data-act="confirmYes"]');await W(500);
   ok(await p.locator('#view .card.orc [data-act="selOrc"]').count()===1,'"Criar orçamento" cria a versão 1');}
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
