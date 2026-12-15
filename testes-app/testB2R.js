const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||250));
 const ctx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.jspdf={jsPDF:function(){const d={setFont(){},setFontSize(){},text(){},addPage(){},splitTextToSize:(t)=>[t],getNumberOfPages:()=>1,setPage(){},setTextColor(){},setDrawColor(){},line(){},getImageProperties(){return{width:1,height:1}},addImage(){},output:()=>new Blob(["%PDF"],{type:"application/pdf"})};return d}}'}));
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');
   localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
 const sub=async()=>{await p.click('#mform button[type=submit]');await W(400)};const txt=async()=>await p.locator('#view').textContent();
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(400)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>list('obras').find(o=>o.estado==='em-curso'&&o.clienteId).id);
 await go('obra-'+ob);await p.click('[data-act="tab"][data-t="cliente"]');await W();
 ok(/Área do cliente|Ver como o cliente/.test(await txt()),'separador Área do cliente');
 // mensagem da equipa
 await p.fill('#msg-txt','Bom dia, começámos a betonagem.');await p.click('.conversa [data-k="enviar"]');await W();
 ok(/começámos a betonagem/.test(await txt()),'mensagem da equipa enviada');
 // fotos
 await p.click('[data-act="cTab"][data-t="fotos"]');await W();
 await p.setInputFiles('#fu-'+ob,[W0+'f1.png',W0+'f2.png']);await W(1500);
 let n=await p.locator('[data-ch="fotoVis"]').count();ok(n===2,'2 fotografias carregadas ('+n+')');
 await p.locator('[data-ch="fotoVis"]').first().check();await W();
 await p.locator('[data-act="editFoto"]').first().click();await W();await p.fill('#f-zona','Cozinha');await p.fill('#f-legenda','Betonagem da laje');await sub();
 await p.locator('[data-act="editFoto"]').nth(1).click();await W();await p.fill('#f-zona','Cozinha');await p.fill('#f-data','2026-11-02');await p.check('#f-visivel');await sub();
 ok(await p.locator('.pfotos img').count()>=1,'miniaturas visíveis');
 // desenho
 await p.click('[data-act="cTab"][data-t="des"]');await W();
 await p.click('[data-act="newDes"]');await W();await p.fill('#f-numero','A-101');await p.fill('#f-titulo','Planta piso 0');await sub();
 await p.click('[data-act="newDes"]');await W();await p.fill('#f-numero','A-101');await p.fill('#f-titulo','Planta piso 0');await p.fill('#f-revisao','1');await sub();
 ok(/Substituído/.test(await txt()),'revisão anterior passa a substituída');
 // atas, etapas, prazo
 await p.click('[data-act="cTab"][data-t="atas"]');await W();
 await p.click('[data-act="newAta"]');await W();await p.fill('#f-titulo','Reunião n.º 1');await p.fill('#f-decisoes','Manter janelas em alumínio.');await sub();
 await p.click('[data-act="newEtp"]');await W();await p.fill('#f-nome','Estrutura');await p.fill('#f-inicio','2026-12-01');await p.fill('#f-fim','2027-01-15');await p.selectOption('#f-estado','em-curso');await sub();
 await p.click('[data-act="newEtp"]');await W();await p.fill('#f-nome','Alvenarias');await p.fill('#f-inicio','2027-01-16');await p.fill('#f-fim','2027-02-28');await sub();
 const concl0=await p.evaluate(id=>S.obras[id].conclusao,ob);
 await p.click('[data-act="newPrazo"]');await W();await p.fill('#f-novaData','2027-09-30');await p.fill('#f-motivo','Atraso na entrega da caixilharia.');await p.check('#f-pedir');await sub();
 ok(/Para aprovar/.test(await txt()),'alteração de prazo à espera do cliente');
 // documento
 await p.click('[data-act="cTab"][data-t="docs"]');await W();
 await p.click('[data-act="newDoc"]');await W();await p.selectOption('#f-pasta','Garantias');await p.fill('#f-titulo','Garantia da caldeira');await p.setInputFiles('#f-anexo',W0+'f1.png');await sub();await W(800);
 // pedido de orçamento
 await p.click('[data-act="cTab"][data-t="orcs"]');await W();
 await p.click('[data-act="newPed"]');await W();await p.fill('#f-nome','Pavimento da sala');await p.fill('#f-zona','Sala');await p.check('#f-extra');await p.fill('#f-recomendacao','Recomendamos o B pelo prazo.');await sub();
 const pid=await p.evaluate(()=>Object.keys(S.pedidos)[0]);
 await p.click(`[data-act="newPrp"][data-p="${pid}"]`);await W();await p.fill('#f-fornecedor','Pavimentos A');await p.fill('#f-valor','4000');await p.fill('#f-precoCliente','4400');await sub();
 await p.click(`[data-act="newPrp"][data-p="${pid}"]`);await W();await p.fill('#f-fornecedor','Pavimentos B');await p.fill('#f-valor','4500');await p.fill('#f-prazoEntrega','2 semanas');await sub();
 await p.click(`[data-act="pedEnviar"][data-id="${pid}"]`);await W();await p.click('[data-act="confirmYes"]');await W();
 ok(/Para decidir/.test(await txt()),'pedido enviado ao cliente');
 // escolha
 await p.click('[data-act="cTab"][data-t="esc"]');await W();
 await p.click('[data-act="newEsc"]');await W();await p.fill('#f-titulo','Mosaico da casa de banho');await p.fill('#f-o0n','Branco mate');await p.fill('#f-o0d','0');await p.fill('#f-o1n','Pedra natural');await p.fill('#f-o1d','800');await p.setInputFiles('#f-o1f',W0+'f2.png');await sub();await W(800);
 await p.locator('[data-act="escEnviar"]').click();await W();
 // ver como o cliente
 await p.click('[data-act="cTab"][data-t="msgs"]');await W();await p.click('[data-act="verCli"]');await W(500);
 let t=await txt();
 ok(/Precisa da sua decisão/.test(t),'início mostra Precisa da sua decisão');
 const nd=await p.evaluate(id=>pendCli(S.obras[id]).map(x=>x.t),ob);console.log('pendentes:',nd.join(','));
 ok(nd.includes('pedido')&&nd.includes('escolha')&&nd.includes('prazo'),'aprovações incluem orçamento, escolha e prazo');
 ok(/Estrutura/.test(t),'próxima etapa');ok(/Betonagem/.test(t)||await p.locator('.pfotos img').count()>0,'fotografias recentes');
 ok(!/Custo previsto|Margem|custo real/i.test(t),'não mostra custos internos');
 await p.screenshot({path:W0+'c-inicio.png',fullPage:true});
 // aprovações
 await p.click('.pside [data-s="aprov"]');await W();await p.screenshot({path:W0+'c-aprov.png',fullPage:true});
 await p.locator('.card[data-item="prazo"] [data-k="aprovar"]').click();await W();await p.click('[data-act="confirmYes"]');await W();
 ok((await p.evaluate(id=>S.obras[id].conclusao,ob))==='2027-09-30','prazo aprovado muda a data de conclusão');
 // orçamento
 await p.locator('[data-item="pedido"] [data-k="ver"]').first().click();await W();
 t=await txt();ok(/5\s?412,00/.test(t)&&/5\s?535,00/.test(t),'comparação com preços ao cliente com IVA');ok(!/4\s?000,00/.test(t),'não mostra o custo do fornecedor');ok(/Recomendamos o B/.test(t),'recomendação da equipa');
 await p.screenshot({path:W0+'c-orc.png',fullPage:true});
 await p.locator('.pprop',{hasText:'Pavimentos B'}).locator('[data-k="escolher"]').click();await W();await p.fill('#f-comentario','Prefiro o prazo mais curto.');await sub();
 const st=await p.evaluate(()=>list('propostas').map(x=>x.fornecedor+':'+x.estado).sort().join(' '));console.log(st);
 ok(/Pavimentos A:nao-escolhido/.test(st)&&/Pavimentos B:aprovado/.test(st),'escolhido aprovado, outro arquivado');
 ok(await p.evaluate(()=>list('tma').some(x=>x.estado==='confirmar'&&x.valor===4500)),'trabalho a mais criado para a equipa confirmar');
 await p.click('[data-k="arquivo"]');await W();ok(/Não escolhido/.test(await txt()),'arquivo do pedido');
 // escolha de material
 await p.click('.pside [data-s="aprov"]');await W();await p.click('[data-item="escolha"] [data-k="ver"]');await W();
 await p.locator('[data-act="escOp"][data-i="1"]').click();await W();await p.click('[data-act="confirmYes"]');await W();
 ok(await p.evaluate(()=>list('escolhas')[0].estado==='aprovado'&&list('escolhas')[0].escolha===1),'opção escolhida');
 // mensagens do cliente
 await p.click('.pside [data-s="msgs"]');await W();await p.fill('#msg-txt','Obrigado, posso visitar sábado?');await p.click('[data-k="enviar"]');await W();
 ok(await p.evaluate(id=>naoLidasCli(S.obras[id])===0,ob),'mensagem da equipa marcada como lida');
 // contas, desenhos, atas, documentos
 for(const s of ['contas','des','atas','docs','fotos']){await p.click(`.pside [data-s="${s}"]`);await W();}
 await p.click('.pside [data-s="des"]');await W();t=await txt();ok(/A-101/.test(t)&&/Rev\. 1/.test(t)&&!/Rev\. 0/.test(t),'só a revisão aprovada');
 await p.click('.pside [data-s="atas"]');await W();t=await txt();ok(/Reunião n\.º 1/.test(t)&&/Atraso na entrega/.test(t),'ata e histórico de prazo');
 const [dz]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('.pside [data-s="docs"]');await W();await p.click('[data-k="pacote"]')})()]);console.log('pacote:',dz.suggestedFilename());
 await p.click('.pside [data-s="fotos"]');await W();await p.selectOption('.pmain .toolbar select','Cozinha');await W();ok(/Antes e depois/.test(await txt()),'antes e depois por zona');
 // inglês
 await p.selectOption('.ptop select[aria-label="Idioma"]','en');await W();await p.click('.pside [data-s="inicio"]');await W();ok(/Next stage/.test(await txt()),'área em inglês');
 // telemóvel
 await p.setViewportSize({width:390,height:844});await W(300);await p.screenshot({path:W0+'c-mobile.png'});
 ok(await p.locator('.pbar').isVisible(),'barra fixa em baixo no telemóvel');await p.click('.pbar [data-s="mais"]');await W();ok(await p.locator('.pmais').isVisible(),'menu Mais');
 await p.screenshot({path:W0+'c-mobile-mais.png'});
 await p.setViewportSize({width:1280,height:900});
 // de volta à equipa
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="entrar"][data-k="admin"]');await W(400);await go('mensagens');t=await txt();ok(/posso visitar sábado/.test(t)&&/por ler/.test(t),'equipa vê mensagem por ler');
 await p.locator('tr.click').first().click();await W(400);ok(/posso visitar sábado/.test(await txt()),'abre a conversa da obra');
 await go('obra-'+ob);await p.click('[data-act="tab"][data-t="tma"]');await W();ok(/Por confirmar/.test(await txt()),'TMA por confirmar na obra');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
