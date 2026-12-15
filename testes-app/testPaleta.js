const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const abrir=async(k,vw,vh)=>{const ctx=await b.newContext({viewport:{width:vw,height:vh}});
   await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
   const p=await ctx.newPage();p.on('pageerror',e=>errs.push(k+': '+e.message));
   await p.goto('http://localhost:8769/index.html?demo=1');await W(1200);
   if(k==='cliente')await p.locator('.ecard button, .ecard [data-act="entrar"]').last().click();else await p.locator(`[data-act="entrar"][data-k="${k}"]`).first().click();await W(1000);
   if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();
   const rg=p.locator('#rgpd [data-act="rgpdOk"]');if(await rg.count()&&await rg.isVisible())await rg.click({force:true});await W(300);return {ctx,p}};
 const cor=(p,v)=>p.evaluate(v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim(),v);
 // --- paleta e modo noturno (computador)
 let {ctx,p}=await abrir('construtor',1366,860);
 ok(await cor(p,'--fundo')==='#D8D3C8'&&await cor(p,'--petroleo')==='#0B3A47'&&await cor(p,'--laranja')==='#A8472D','de dia: fundo bege-quente, petróleo e laranja');
 ok(/#resumo$/.test(p.url())&&/^(Bom dia|Boa tarde|Boa noite)/.test(await p.locator('#view h1').first().textContent()),'o construtor entra no "Hoje" (resumo), com a saudação dos esboços');
 ok(await p.locator('.atencao-card').count()>=1&&await p.locator('.atencao-card').first().evaluate(e=>getComputedStyle(e).backgroundColor)==='rgb(168, 71, 45)','o cartão que pede ação tem fundo laranja');
 ok(await p.locator('.atencao-card .btn').first().evaluate(e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgb(255, 255, 255)'}),'botão branco no cartão laranja');
 ok(await p.locator('h1').first().evaluate(e=>getComputedStyle(e).color)==='rgba(154, 52, 18, 0.84)','título do ecrã em laranja');
 await p.evaluate(()=>{const v=document.querySelector('#view .wrap');v.insertAdjacentHTML('beforeend','<span class="pill warn" id="tp-p">x</span><div class="bar" id="tp-b"><i style="width:50%"></i></div>')});
 ok(await p.locator('#tp-p').evaluate(e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgb(168, 71, 45)'&&s.color==='rgb(255, 255, 255)'}),'aviso de custo: etiqueta laranja com texto branco');
 ok(await p.locator('#tp-b>i').evaluate(e=>getComputedStyle(e).backgroundColor)==='rgb(11, 58, 71)','barras de percentagem em petróleo');
 ok(await p.evaluate(()=>getComputedStyle(document.body).fontFamily.includes('Inter')),'letra Inter');
 const rail=(await p.locator('#nav .rail-i .rail-n').allTextContents()).join(',');ok(rail==='Hoje,Agenda,Operações,Equipas,Gestão,Mais','menu recolhido aos ícones, com o nome por baixo: '+rail);
 ok(await p.locator('#nav .rail-ob').count()>=2,'as obras por baixo do menu');
 await p.locator('#nav .rail-alt').click();await W(300);
 const grupos=await p.locator('#nav .ngb').count();ok(grupos>=4&&grupos<=5,'o botão de cima abre o menu completo, com '+grupos+' secções');
 const g=p.locator('#nav .ngb').filter({hasText:'Gestão'});await g.click();await W(200);
 ok(await g.getAttribute('aria-expanded')==='false'&&!(await p.locator('#nav a[href="#faturacao"]').isVisible()),'as secções recolhem-se');
 await g.click();await W(200);
 await p.locator('#nav .rail-alt').click();await W(300);ok(await p.locator('#nav .rail-i').count()>=5,'e volta a recolher-se');
 ok(await p.evaluate(()=>getComputedStyle(document.querySelector('#view')).scrollbarWidth)==='none','sem barra de deslocar visível');
 ok(await p.locator('#top [data-act="theme"]').count()===0,'o botão "Tema" saiu da barra de cima');
 await p.goto('http://localhost:8769/index.html?demo=1#definicoes');await W(800);
 const sw=p.locator('.tema-card [role="switch"]');ok(await sw.count()===1,'Definições têm o modo noturno');
 await sw.click();await W(300);
 ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark'&&await cor(p,'--fundo')==='#161A1B'&&await cor(p,'--petroleo')==='#E9A07E'&&await cor(p,'--progresso')==='#1F5664','à noite: carvão, ligações em laranja claro, barras em petróleo');
 await p.reload();await W(1200);ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark','o modo noturno fica guardado');
 await p.locator('.tema-card [role="switch"]').click();await W(300);ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='light','e desliga-se outra vez');
 await ctx.close();
 // --- barra de baixo no telemóvel, por perfil
 const ESP={encarregado:'Hoje,Operações,Equipa,Desenhos,Mais',construtor:'Hoje,Operações,Equipas,Gestão,Mais',pm:'Hoje,Obras,Tarefas,Aprovações,Mais',arquiteto:'Hoje,Projetos,Desenhos,Tarefas,Mais',engenheiro:'Hoje,Projetos,Desenhos,Tarefas,Mais',cliente:'A minha obra,Fotos,Aprovações,Mensagens,Mais'};
 for(const k of Object.keys(ESP)){({ctx,p}=await abrir(k,390,844));
   const sel=k==='cliente'?'.pwrap .pbar .pnav':'#barra-baixo .pbar .pnav';
   const t=(await p.locator(sel).allTextContents()).map(x=>x.replace(/\d+$/,'').trim()).join(',');
   ok(t===ESP[k],k+': barra de baixo "'+t+'"');
   if(k!=='cliente'){ok(!(await p.locator('#side').isVisible())&&!(await p.locator('#menu').isVisible()),k+': sem barra lateral no telemóvel');
     const alt=await p.locator('#barra-baixo .pnav').evaluateAll(es=>Math.min(...es.map(e=>e.getBoundingClientRect().height)));ok(alt>=44,k+': botões da barra com '+Math.round(alt)+' px');
     await p.locator('#barra-baixo .pnav',{hasText:'Mais'}).click();await W(300);
     const m=await p.locator(['construtor','encarregado'].includes(k)?'#barra-baixo .mais-coluna':'#barra-baixo .pmais').textContent();
     if(k==='construtor'){ok(/Cadastro/.test(m)&&/Conta/.test(m),'construtor: "Mais" é uma coluna com Cadastro e Conta');
       ok(await p.locator('.topo-ic button[aria-label*="modo noturno"]').count()===1,'construtor: a lua do modo noturno está no canto superior')}
     else if(k==='encarregado'){ok(/Contactos/.test(m)&&/Conta/.test(m),'encarregado: "Mais" é uma coluna com Contactos e Conta');
       ok(await p.locator('.topo-ic button[aria-label*="modo noturno"]').count()===1,'encarregado: a lua do modo noturno está no canto superior')}
     else{ok(/Modo noturno/.test(m)&&/A sua conta/.test(m),k+': "Mais" tem o modo noturno e a conta')}
   }else{await p.locator('.pwrap .pbar .pnav',{hasText:'Mais'}).click();await W(300);ok(/Modo noturno/.test(await p.locator('.pmais').textContent()),'dono de obra: "Mais" tem o modo noturno')}
   if(k==='encarregado'){await p.locator('#barra-baixo .pnav',{hasText:'Mais'}).click();await W(200);await p.goto('http://localhost:8769/index.html?demo=1#fotos');await W(700);
     const v=await p.locator('#view').textContent();ok(/Fotografias de/.test(v)&&!/Diário de/.test(v)&&!/Equipa em obra/.test(v),'encarregado: "Fotos" mostra só as fotografias');
     await p.goto('http://localhost:8769/index.html?demo=1#diario');await W(700);const v2=await p.locator('#view').textContent();ok(/Diário de/.test(v2)&&!/Fotografias de/.test(v2),'encarregado: "Diário" mostra só o diário');
     const btn=await p.locator('#view .btn').evaluateAll(es=>Math.min(...es.filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().height)));ok(btn>=44,'botões com pelo menos 44 px ('+Math.round(btn)+')')}
   ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),k+': sem deslocamento para o lado');
   await ctx.close()}
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
