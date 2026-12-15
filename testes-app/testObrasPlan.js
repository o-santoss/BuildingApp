const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};const txt=async()=>await p.locator('#view').textContent();
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 // lista de obras
 await go('obras');ok(await p.locator('#rx-view .chips').count()===1,'lista de obras em React');
 const n0=await p.locator('#rx-view tbody tr.click').count();ok(n0>=2,'lista mostra as obras ('+n0+')');
 await p.locator('#rx-view .chip',{hasText:'Em curso'}).click();await W();
 const n1=await p.locator('#rx-view tbody tr.click').count();const ec=await p.evaluate(()=>list('obras').filter(o=>!o.arquivada&&o.estado==='em-curso').length);
 ok(n1===ec,'filtro por estado ('+n1+')');
 await p.locator('#rx-view .chip',{hasText:'Todas'}).click();await W();
 // nova obra pelo formulário da app
 await p.click('[data-act="newObra"]');await W();ok(await p.locator('#mform').count()===1,'Nova obra abre o formulário');await p.click('[data-act="closeModal"]');await W();
 // abrir ficha
 await p.locator('#rx-view tbody tr.click').first().click();await W(500);
 ok(/#obra-/.test(p.url())&&await p.locator('#rx-view .tabs').count()===1,'ficha da obra em React');
 ok(/Adjudicado/.test(await txt())&&/Prazo/.test(await txt()),'indicadores da obra');
 const ob=p.url().split('#obra-')[1];
 // estado
 await p.selectOption('#ob-estado','suspensa');await W();ok(await p.evaluate(id=>S.obras[id].estado,ob)==='suspensa','mudar estado grava');
 await p.selectOption('#ob-estado','em-curso');await W();
 // separadores
 await p.click('[data-act="tab"][data-t="dados"]');await W();ok(/Conclusão prevista/.test(await txt())&&/Encarregado/.test(await txt()),'separador Dados em React');
 await p.click('#rx-view [data-act="arquivar"]');await W();ok(await p.evaluate(id=>S.obras[id].arquivada,ob)===true,'arquivar');
 await p.click('#rx-view [data-act="arquivar"]');await W();ok(await p.evaluate(id=>!S.obras[id].arquivada,ob),'retirar do arquivo');
 for(const t of ['orcamento','autos','pagamentos','tma','custos','tesouraria','cliente']){await p.click(`[data-act="tab"][data-t="${t}"]`);await W(250);}
 ok(errs.length===0,'todos os separadores abrem sem erros');
 await p.click('[data-act="tab"][data-t="cliente"]');await W();
 // escrever num campo do separador antigo mantém o foco
 const has=await p.locator('#msg-txt').count();
 if(has){await p.click('#msg-txt');await p.keyboard.type('Olá cliente');await p.evaluate(()=>render());await W();
   ok(await p.evaluate(()=>document.activeElement&&document.activeElement.id)==='msg-txt','foco mantém-se num campo do separador antigo');}
 await p.click('[data-act="tab"][data-t="orcamento"]');await W();
 ok(/Orçamento|orçamento/.test(await txt()),'separador Orçamento (ainda o antigo) dentro da ficha React');
 await p.screenshot({path:W0+'r-ficha.png',fullPage:false});
 // planeamento
 await go('planeamento');ok(await p.locator('#rx-view table.plg').count()===2,'planeamento em React');
 const sem0=await p.locator('#rx-view .kpi').first().textContent();
 await p.click('#rx-view [data-act="semana"][data-n="7"]');await W();const sem1=await p.locator('#rx-view .kpi').first().textContent();
 ok(sem0!==sem1,'semana seguinte');await p.click('#rx-view [data-act="semana"][data-n="0"]');await W();
 const np=await p.evaluate(()=>list('planos').length);
 await p.locator('#rx-view .pla').first().click();await W();ok(await p.locator('#mform').count()===1,'Planear abre o formulário');
 // escolhe uma equipa ou trabalhador e guarda
 await p.locator('#mform [data-ref="trabalhadores"]').first().check();
 await p.click('#mform button[type=submit]');await W(500);
 const np2=await p.evaluate(()=>list('planos').length);if(np2<=np)console.log('form:',(await p.locator('#modal-root').textContent()).slice(0,300));ok(np2>np,'planeamento criado aparece');
 ok(await p.locator('#rx-view .plc').count()>0,'blocos de planeamento');
 await p.locator('#rx-view .plc').first().click();await W();ok(await p.locator('#mform').count()===1,'clicar num bloco abre para alterar');await p.click('[data-act="closeModal"]');await W();
 await p.screenshot({path:W0+'r-plan.png',fullPage:false});
 // perfil sem acesso a custos não vê custo previsto
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="entrar"][data-k="encarregado"]');await W(500);await go('planeamento');
 ok(!/Custo previsto/.test(await txt()),'encarregado não vê o custo previsto');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
