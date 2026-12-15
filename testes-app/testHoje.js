const {chromium}=require('playwright');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||300));
 const ctx=await b.newContext({viewport:{width:1280,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');
   localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-menu-aberto','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};
 const navTxt=async()=>(await p.locator('#nav').textContent())||'';
 const entrar=async k=>{await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click(`[data-act="entrar"][data-k="${k}"]`);await W(500)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 // plano de hoje: dois trabalhadores numa obra em curso
 const info=await p.evaluate(()=>{const ob=list('obras').find(o=>o.estado==='em-curso');const ts=list('trabalhadores').slice(0,4).map(t=>t.id);
   const id=uid();put('planos',id,{id,data:today(),obraId:ob.id,trabalhadores:ts.slice(0,3),entrada:'08:00',saida:'17:00'});render();return{ob:ob.id,ts}});
 ok(info.ts.length>=4,'exemplo tem trabalhadores');
 // menu do administrador continua completo
 let n=await navTxt();ok(/Definições/.test(n)&&/Equipas/.test(n)&&!/Obra do dia/.test(n),'administrador vê o menu acordado (sem a Obra do dia, que é do encarregado)');
 // menu por perfil
 await entrar('arquiteto');n=await navTxt();ok(!/Obra do dia/.test(n)&&!/Presenças/.test(n),'arquiteto não vê o estaleiro');
 await entrar('encarregado');await W(400);
 ok(/#resumo$/.test(p.url()),'encarregado entra no Hoje novo (PDF de 15/12)');await p.evaluate(()=>{location.hash='#hoje'});await W(800);n=await navTxt();
 ok(/Obra do dia/.test(n)&&!/Faturas|Definições|Resultados/.test(n),'encarregado só vê o estaleiro');
 await p.setViewportSize({width:390,height:844});await W(300);
 const t0=await p.locator('#view').textContent();ok(/Equipa em obra · 0 de 3/.test(t0),'equipa planeada aparece (0 de 3)');
 await p.getByRole('button',{name:'Todos presentes…'}).click();await W();
 ok(await p.locator('.hoje-todos').isVisible(),'abre a lista de exceções');
 await p.locator('.hoje-excecoes button').nth(1).click();await W();
 ok(/1 falta/.test(await p.locator('[data-k="confirmar-todos"]').textContent()),'botão resume 2 presentes e 1 falta');
 await p.screenshot({path:W0+'h-excecoes.png'});
 await p.click('[data-k="confirmar-todos"]');await W();
 let pr=await p.evaluate(()=>list('presencas').filter(x=>x.data===today()).map(x=>x.trabalhadorId+':'+x.estado));
 ok(pr.length===3&&pr.filter(x=>/presente/.test(x)).length===2&&pr.includes(info.ts[1]+':falta'),'todos presentes com a exceção registada como falta');
 ok(/2 de 3/.test(await p.locator('#view').textContent()),'contador atualiza');
 await p.locator('.hoje-pessoa').nth(1).getByRole('button',{name:'Presente'}).click();await W();
 ok(/3 de 3/.test(await p.locator('#view').textContent()),'exceção pode ser corrigida depois');
 await p.selectOption('.hp-juntar select',info.ts[3]);await W();
 ok(await p.locator('.hoje-pessoa').count()===4,'juntar alguém que não estava planeado');
 await p.locator('.hoje-foto input[type=text]').fill('Cozinha');
 await p.setInputFiles('.hoje input[type=file]',[W0+'f1.png']);await W(1500);
 const fo=await p.evaluate(ob=>list('fotos').filter(f=>f.obraId===ob&&f.data===today()).map(f=>f.zona+':'+f.visivel),info.ob);
 ok(fo.includes('Cozinha:false'),'fotografia guardada na obra, interna por omissão');
 await p.locator('.hoje-meteo button').first().click();
 await p.locator('textarea[aria-label="O que se fez hoje"]').fill('Betonagem da laje do piso 1.');
 await p.getByRole('button',{name:'Guardar diário'}).click();await W();
 const di=await p.evaluate(ob=>S.diario&&S.diario[ob+'_'+today()],info.ob);
 ok(di&&/Betonagem/.test(di.texto)&&di.meteo,'diário do dia guardado com o tempo');
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);ok(ov,'sem deslocamento horizontal no telemóvel');
 await p.screenshot({path:W0+'h-mobile.png',fullPage:true});
 // dia anterior fica só para leitura? (deve continuar a abrir)
 await p.getByRole('button',{name:'Dia anterior'}).click();await W();ok(/Equipa em obra/.test(await p.locator('#view').textContent()),'muda de dia');
 // dono de obra: sem menu da equipa, portal em React
 await p.setViewportSize({width:1280,height:900});
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="entrarCli"]');await W(600);ok((await navTxt()).trim()==='','dono de obra não vê o menu da equipa');
 ok(await p.locator('#rx-view .pwrap').count()===1,'portal do dono de obra em React');
 await entrar('admin');ok(await p.locator('#rx-view').count()===0,'volta ao ecrã antigo sem restos');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
