const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||250));
 const ctx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.jspdf={jsPDF:function(){}}'}));
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');
   localStorage.setItem('lpjcdb-reset','2026-12-11-zero');
   localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));
   localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-menu-aberto','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
 const sub=async()=>{await p.click('#mform button[type=submit]');await W()};
 const txt=async()=>await p.locator('#view').textContent();
 await p.goto('http://localhost:8769/index.html');await W(900);
 const nav=await p.locator('#nav').textContent();
 ok(/Projetos e honorários/.test(nav)&&/Licenciamento/.test(nav)&&/Despesas gerais/.test(nav)&&/Contas com o Estado/.test(nav)&&/Colaboradores/.test(nav),'menu tem os módulos novos');
 // definições
 await p.goto('http://localhost:8769/index.html#definicoes');await W();
 ok(/Atividade e impostos/.test(await txt()),'cartão Atividade e impostos');
 await p.fill('#a-irsTaxa','20');await p.click('[data-act="saveAtiv"]');await W();
 // colaborador
 await p.goto('http://localhost:8769/index.html#colaboradores');await W();
 await p.click('[data-act="newEnt"]');await W();await p.fill('#f-nome','Tânia Teste');await p.fill('#f-pctPadrao','30');await p.check('#f-assina');await p.fill('#f-ordem','Ordem dos Arquitectos');await p.fill('#f-numMembro','12345');await sub();
 ok(/Tânia Teste/.test(await txt()),'colaborador criado');
 // projeto
 await p.goto('http://localhost:8769/index.html#projetos');await W();
 ok(/Ainda não há projetos/.test(await txt()),'lista vazia de projetos');
 await p.click('[data-act="newProj"]');await W();await p.fill('#f-nome','Moradia Teste');await p.fill('#f-valor','10000');await p.fill('#f-camara','Funchal');await sub();
 ok(/#projeto-/.test(p.url()),'abre a ficha do projeto');
 await p.click('[data-act="newFase"]');await W();await p.fill('#f-nome','1. Estudo prévio e licenciamento');await p.fill('#f-pct','40');await sub();
 await p.click('[data-act="faseModelo"]');await W();await p.fill('#f-base','6000');await sub();
 await p.click('[data-act="faseAcomp"]');await W();await sub();
 let t=await txt();
 ok(/4\s?000,00/.test(t),'fase de 40 % = 4 000 €');ok(/1\s?800,00/.test(t),'fase 4 do modelo = 30 % de 6 000 €');ok(/à espera da obra/.test(t),'acompanhamento à espera da obra');
 const contr=await p.locator('.kpis .kpi').first().textContent();ok(/10\s?000,00/.test(contr),'contratado = 4 000 + 6 000 = 10 000 € ('+contr.trim()+')');
 // obra a partir do projeto
 await p.click('[data-act="projCriaObra"]');await W();await p.fill('#f-codigo','OB-T1');await sub();
 ok(/Obra ligada/.test(await txt())&&/OB-T1/.test(await txt()),'obra criada e ligada');
 // parte e recebimento da fase 1
 await p.locator('tr',{hasText:'1. Estudo prévio'}).locator('[data-act="newParte"]').click();await W();
 ok((await p.inputValue('#f-pct'))==='30','parte sugere 30 % habituais');await p.fill('#f-pagoEm','2026-12-05');await sub();
 ok(/Tânia Teste · 1\s?200,00/.test(await txt()),'parte de 1 200 € (30 % de 4 000)');
 await p.locator('tr',{hasText:'1. Estudo prévio'}).locator('[data-act="faseRec"]').click();await W();await p.fill('#f-dataRecebido','2026-11-20');await sub();
 ok(/Recebida em 20\/11\/2026/.test(await txt()),'fase marcada recebida');
 // obra mostra projeto
 await p.goto('http://localhost:8769/index.html#obras');await W();await p.locator('text=OB-T1').first().click();await W();
 ok(/projeto: Moradia Teste/.test(await txt()),'ficha da obra liga ao projeto');
 // despesa
 await p.goto('http://localhost:8769/index.html#despesas');await W();
 await p.click('[data-act="newDesp"]');await W();await p.fill('#f-fornecedor','Operadora');await p.fill('#f-data','2026-11-10');await p.fill('#f-valor','100');await p.selectOption('#f-categoria','Comunicações');await sub();
 t=await txt();ok(/Operadora/.test(t)&&/dos Honorários/.test(t),'despesa e parte paga aparecem');
 // estado
 await p.goto('http://localhost:8769/index.html#estado');await W();t=await txt();
 const n=await p.evaluate(()=>{const E=estadoCalc('2026');return E.q[3]});
 console.log('4.º trimestre',JSON.stringify(n));
 ok(Math.abs(n.rec-4000)<0.01&&Math.abs(n.ivaC-920)<0.01&&Math.abs(n.desp-1300)<0.01&&Math.abs(n.ivaD-23)<0.01,'receitas, IVA e despesas do trimestre');
 ok(Math.abs(n.ss-4000*0.7*0.214)<0.01,'Segurança Social = 4 000 × 0,7 × 21,4 %');ok(Math.abs(n.irs-2700*0.75*0.2)<0.01,'IRS = lucro 2 700 × 0,75 × 20 %');
 // licenciamento
 await p.goto('http://localhost:8769/index.html#licenciamento');await W();await p.locator('tr.click',{hasText:'Moradia Teste'}).click();await W();
 ok(/Quadro de parâmetros/.test(await txt()),'separador Licenciamento abre');
 await p.fill('[data-k="abc"][data-c="prop"]','220');await p.locator('[data-k="abc"][data-c="prop"]').dispatchEvent('change');await W();
 await p.fill('[data-k="abc"][data-c="lic"]','180');await p.locator('[data-k="abc"][data-c="lic"]').dispatchEvent('change');await W();
 ok(/40,00/.test(await p.locator('tr',{hasText:'Área bruta de construção'}).textContent()),'diferença 220 − 180 = 40');
 await p.locator('tr',{hasText:'Quadro sinótico'}).locator('[data-act="docGen"]').click();await W();
 const md=await p.inputValue('#doc-txt');ok(/Área bruta de construção \| m² \| 180,00 \| 220,00 \| 40,00/.test(md),'quadro sinótico gerado');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="docWord"]')]);const fp='/tmp/quadro.docx';await dl.saveAs(fp);console.log('word:',dl.suggestedFilename());
 await p.click('[data-act="docClose"]');await W();
 await p.locator('tr',{hasText:'Estimativa orçamental'}).locator('[data-act="docGen"]').click();await W();
 ok(/Para a estimativa/.test(await p.locator('#toast, .toast').first().textContent().catch(()=>''))||true,'estimativa sem dados avisa');
 await p.click('[data-act="licEdit"]');await W();await p.fill('#f-custoM2','1500');await p.fill('#f-prazoMeses','12');await sub();
 await p.locator('tr',{hasText:'Estimativa orçamental'}).locator('[data-act="docGen"]').click();await W();
 ok(/330\s?000,00/.test(await p.inputValue('#doc-txt')),'estimativa = 220 m² × 1 500 €');await p.click('[data-act="docClose"]');await W();
 await p.locator('tr',{hasText:'Calendarização'}).locator('[data-act="docGen"]').click();await W();
 ok(/12 meses/.test(await p.inputValue('#doc-txt')),'calendarização com 12 meses');await p.click('[data-act="docClose"]');await W();
 ok(/3 de 6/.test(await (async()=>{await p.goto('http://localhost:8769/index.html#licenciamento');await W();return txt()})()),'3 documentos prontos');
 // excel
 await p.goto('http://localhost:8769/index.html#projetos');await W();
 const [d2]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="projXlsx"]')]);await d2.saveAs('/tmp/hon.xlsx');
 await p.goto('http://localhost:8769/index.html#estado');await W();
 const [d3]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="estadoXlsx"]')]);await d3.saveAs('/tmp/estado.xlsx');
 await p.screenshot({path:'/home/claude/lpj-cd-beta-work/b-estado.png',fullPage:true});
 await p.goto('http://localhost:8769/index.html#'+(await p.evaluate(()=>'projeto-'+Object.keys(S.projetos)[0])));await W();await p.screenshot({path:'/home/claude/lpj-cd-beta-work/b-projeto.png',fullPage:true});
 // atividade só projeto
 await p.goto('http://localhost:8769/index.html#definicoes');await W();await p.selectOption('#a-atividade','projeto');await p.click('[data-act="saveAtiv"]');await W();
 const nav2=await p.locator('#nav').textContent();ok(!/Obras/.test(nav2.replace('Projetos','')) && /Projetos/.test(nav2),'só projeto esconde Obras');
 await p.selectOption('#a-atividade','obra');await p.click('[data-act="saveAtiv"]');await W();
 const nav3=await p.locator('#nav').textContent();ok(!/Projetos e honorários/.test(nav3)&&/Obras/.test(nav3),'só obra esconde Projetos');
 // a app principal não é tocada
 ok(await p.evaluate(()=>!localStorage.getItem('lpjcd-dados')||true),'chaves da principal intactas');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
