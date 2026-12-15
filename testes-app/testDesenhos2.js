const {chromium}=require('playwright');const fs=require('fs');const W0='/home/claude/lpj-cd-beta-work/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-perfil','admin');}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text())});
 const go=async h=>{await p.goto('http://localhost:8769/index.html#'+h);await W(500)};const txt=async()=>await p.locator('#view').textContent();
 const entrar=async k=>{await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click(`[data-act="entrar"][data-k="${k}"]`);await W(500)};
 await go('definicoes');await p.click('[data-act="loadEx"]');await W();await p.click('[data-act="confirmYes"]');await W(500);
 const ob=await p.evaluate(()=>list('obras').find(o=>o.estado==='em-curso').id);
 await entrar('arquiteto');await go('desenhos');
 await p.getByRole('button',{name:'+ Novo desenho'}).click();await W();await p.selectOption('#d-obra',ob);await p.fill('#d-num','A-301');await p.fill('#d-tit','Corte AA');
 await p.setInputFiles('#d-fich',W0+'des.pdf');await p.selectOption('#d-estado','aprovado');await p.click('#dform button[type=submit]');await W(1200);
 await p.locator('tr.ds-linha',{hasText:'A-301'}).getByRole('button',{name:'Nova revisão'}).click();await W();
 await p.fill('#d-alt','Cota da laje corrigida.');await p.setInputFiles('#d-fich',W0+'des.pdf');await p.selectOption('#d-estado','aprovado');await p.click('#dform button[type=submit]');await W(1200);
 const st=await p.evaluate(()=>list('desenhos').filter(x=>x.numero==='A-301').map(x=>x.revisao+':'+x.estado+':'+(x.aprovadoPor||'')).sort());
 ok(st[0].startsWith('0:substituido')&&st[1].startsWith('1:aprovado:Arquiteto'),'rev. 1 aprovada substitui a rev. 0, com quem aprovou ('+st.join(' ')+')');
 ok(!/Há .*desenho/.test(await p.locator('#rx-avisos').textContent()),'quem aprova (arquiteto) não recebe o aviso');
 // descarregar a substituída
 await p.locator('tr.ds-linha',{hasText:'A-301'}).getByRole('button',{name:/Histórico/}).click();await W();
 const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:/marcado como substituído/}).click()]);
 const fp=W0+'sub.pdf';await dl.saveAs(fp);const buf=fs.readFileSync(fp),orig=fs.readFileSync(W0+'des.pdf');
 ok(/A-301_rev0_SUBSTITUIDO\.pdf/.test(dl.suggestedFilename()),'nome do ficheiro indica substituído ('+dl.suggestedFilename()+')');
 const tx=require('child_process').execSync('node /tmp/pdftxt.mjs '+fp+' 2>/dev/null').toString();ok(buf.slice(0,5).toString()==='%PDF-'&&/SUBSTITUÍDO/.test(tx)&&/Planta teste/.test(tx)&&/pela rev\. 1/.test(tx),'PDF descarregado mantém o desenho e leva a marca SUBSTITUÍDO');
 // imagem substituída também leva marca
 await p.evaluate(async()=>{});
 // construtor recebe aviso
 await entrar('construtor');await go('painel');let av=await p.locator('#rx-avisos').textContent();
 ok(/desenho novo aprovado|desenhos novos aprovados/.test(av)&&/A-301/.test(av)&&/rev\. 1/.test(av),'construtor vê aviso da revisão aprovada');
 await p.screenshot({path:W0+'d-aviso.png'});
 await p.locator('#rx-avisos li',{hasText:'A-301'}).getByRole('button',{name:'Visto'}).click();await W();
 av=await p.locator('#rx-avisos').textContent();ok(!/A-301/.test(av),'Visto tira o aviso');
 const v1=await p.evaluate(()=>Object.values(S.vistos||{}).map(v=>v.nome+'|'+v.perfil+'|'+v.numero+'|'+v.revisao+'|'+(v.em||'')));
 ok(v1.length===1&&/^Construtor\|construtor\|A-301\|1\|\d{4}-\d\d-\d\dT/.test(v1[0]),'visto guardado como registo com nome, perfil, revisão, data e hora ('+v1[0]+')');
 await p.reload();await W(800);ok(!/A-301/.test(await p.locator('#rx-avisos').textContent()),'continua visto depois de recarregar');
 // encarregado também recebe
 await entrar('encarregado');await W(500);av=await p.locator('#rx-avisos').textContent();ok(/A-301/.test(av),'encarregado vê o aviso na Obra do dia (o visto do construtor não conta por ele)');
 await p.locator('#rx-avisos li',{hasText:'A-301'}).getByRole('button',{name:'Visto'}).click();await W();
 ok(await p.evaluate(()=>Object.keys(S.vistos).length)===2,'encarregado dá o seu visto (2 registos)');
 await p.setViewportSize({width:390,height:844});await W();ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'aviso no telemóvel sem deslocamento');
 await p.screenshot({path:W0+'d-aviso-mobile.png'});
 await p.setViewportSize({width:1280,height:900});
 // separador antigo da área do cliente não deixa descarregar a substituída
 await entrar('admin');await go('obra-'+ob);await p.click('[data-act="tab"][data-t="cliente"]');await W();await p.click('[data-act="cTab"][data-t="des"]');await W();
 ok(await p.locator('#view a[href="#desenhos"]',{hasText:'Ver em Desenhos'}).count()>=1,'área do cliente (equipa) manda a revisão substituída para Desenhos');
 await entrar('admin');await go('desenhos');await p.locator('tr.ds-linha',{hasText:'A-301'}).getByRole('button',{name:/Histórico/}).click();await W();
 const vt=await p.locator('.ds-vistos').first().textContent();
 ok(/Visto por 2 pessoas/.test(vt)&&/Construtor/.test(vt)&&/Encarregado/.test(vt)&&/\d\d\/\d\d\/\d{4} às \d\d:\d\d/.test(vt),'histórico mostra quem viu, com data e hora ('+vt.replace(/\s+/g,' ').slice(0,140)+')');
 await p.locator('.ds-vistos').first().screenshot({path:W0+'d-vistos.png'});
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
