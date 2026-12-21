const {chromium}=require('playwright');const fs=require('fs');const T='supabase/testes/';
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const ctx=await b.newContext({viewport:{width:1366,height:860}});
 const mock=fs.readFileSync(T+'mock-supabase.js','utf8');
 await ctx.route('**/supabase.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:mock}));
 await ctx.route('**/config.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:"window.LPJ_CLOUD={url:'https://x.supabase.co',anonKey:'anon'}"}));
 await ctx.route('**/jspdf.umd.min.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.jspdf={}'}));
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-reset','2026-12-11-zero');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1');localStorage.setItem('lpjcdb-menu-aberto','1')}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errs.push('console: '+m.text())});
 const txt=async()=>await p.locator('#view').textContent();const sub=async()=>{await p.click('#mform button[type=submit]');await W(500)};
 await p.goto('http://localhost:8768/index.html?entrar');await W(800);
 ok(/Entre com a sua conta/.test(await txt()),'ecrã de login');ok(!(await p.locator('#side').isVisible()),'sem menu antes de entrar');
 await p.click('[data-act="loginTab"][data-t="entrar"]');await p.fill('#lg-e','luis@teste.pt');await p.fill('#lg-p','errada123');await p.click('#lgf button[type=submit]');await W();
 ok(/errados/.test(await txt()),'palavra-passe errada avisa');
 await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e','luis@teste.pt');await p.fill('#lg-p','segredo123');await p.click('#lgf button[type=submit]');await W(600);
 ok(/Ainda não foi convidado/.test(await txt()),'conta nova sem empresa');
 await p.click('[data-act="ctSubs"]');await W();await p.fill('#lg-empId','Construções Teste, Lda');await p.fill('#lg-nome','Luís');await p.click('#lgf button[type=submit]');await W(900);
 ok(await p.locator('#side').isVisible(),'entra na app depois de criar a empresa');ok(/Construções Teste/.test(await p.locator('#emp').textContent()),'nome da empresa no menu');ok(/Luís/.test(await p.locator('#perfbtn').textContent())&&/Administrador/.test(await p.locator('#perfbtn').textContent()),'botão da conta com nome e perfil');
 ok(/Guardado na cloud|Sincronizado/.test(await p.locator('#sync').textContent()),'indicador de cloud');
 await p.goto('http://localhost:8768/index.html#definicoes');await W(600);
 ok(/Utilizadores/.test(await txt()),'cartão Utilizadores');
 ok(await p.locator('[data-act="loadEx"]').count()===0&&await p.locator('#view a[href="?demo=1"]').count()===1,'contas reais: sem botão de exemplos, com ligação ao modo de demonstração');
 await p.evaluate(()=>ACT.loadEx());await W();ok(await p.locator('[data-act="confirmYes"]').count()===0,'carregar exemplos pelo código também é recusado');
 // dados de teste reais (sem a marca de exemplo)
 await p.evaluate(()=>{const E=exemplos();COLS.forEach(c=>{if(c!=='config')Object.values(E[c]||{}).forEach(r=>{const o=Object.assign({},r);delete o.exemplo;put(c,o.id,o)})})});await W(1500);
 ok(await p.evaluate(()=>!JSON.parse(localStorage.getItem('mockdb')).registos.some(r=>r.dados&&r.dados.exemplo)),'nenhum registo de exemplo foi para a cloud');
 let n=await p.evaluate(()=>JSON.parse(localStorage.getItem('mockdb')).registos.length);ok(n>30,'dados de teste gravados na cloud ('+n+' registos)');
 ok(await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mockdb'));return d.registos.filter(r=>r.colecao==='autos').every(r=>r.obra_id)}),'registos com obra_id');
 await p.goto('http://localhost:8768/index.html#definicoes');await W(500);await p.click('[data-act="convidar"]');await W();await p.fill('#f-email','PM@teste.pt');await p.fill('#f-nome','Rui PM');await p.selectOption('#f-perfil','pm');await sub();await W(400);
 ok(/Convite pendente/.test(await txt())&&/pm@teste.pt/.test(await txt()),'convite pendente listado');
 await p.click('[data-act="convidar"]');await W();await p.fill('#f-email','cli@teste.pt');await p.selectOption('#f-perfil','cliente');await sub();await W(400);
 // fotografia na cloud
 const ob=await p.evaluate(()=>list('obras').find(o=>o.estado==='em-curso').id);
 await p.goto('http://localhost:8768/index.html#obra-'+ob);await W(500);await p.click('[data-act="tab"][data-t="cliente"]');await W();await p.click('[data-act="cTab"][data-t="fotos"]');await W();
 await p.setInputFiles('#fu-'+ob,['testes-app/resultados/f1.png']);await W(1500);
 ok(await p.evaluate(()=>list('fotos').some(f=>f.anexo&&f.anexo.sb&&/\//.test(f.anexo.id))),'fotografia guardada no Storage');
 ok(await p.locator('.pfotos img').count()===1,'miniatura com endereço assinado');
 // pré-visualizar como construtor
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();ok(/Pré-visualizar como/.test(await p.locator('#modal-root').textContent()),'admin pode pré-visualizar perfis');
 await p.click('[data-act="verComo"][data-k="arquiteto"]');await W(500);ok(!/Presenças/.test(await p.locator('#nav').textContent()),'pré-visualização de arquiteto');
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="verComo"][data-k="admin"]');await W(400);
 // sair e entrar como PM convidado
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="sair"]');await W(1200);
 ok(/Entre com a sua conta/.test(await txt()),'saiu');
 await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e','pm@teste.pt');await p.fill('#lg-p','segredo456');await p.click('#lgf button[type=submit]');await W(1200);
 const nav=await p.locator('#nav').textContent();ok(/Project manager/.test(await p.locator('#perfbtn').textContent()),'PM entra com o perfil do convite');
 ok(/Obras/.test(nav)&&!/Definições/.test(nav),'menu do PM sem Definições');
 ok(await p.evaluate(()=>list('obras').length)===0,'PM sem obras atribuídas não vê nenhuma obra');
 // o administrador atribui uma obra ao PM (o ecrã de Definições é testado em testObras)
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mockdb'));const pm=d.users.find(u=>u.email==='pm@teste.pt');const m=d.membros.find(x=>x.user_id===pm.id);
   const ob=d.registos.find(r=>r.empresa_id===m.empresa_id&&r.colecao==='obras');d.obra_membros=d.obra_membros||[];d.obra_membros.push({empresa_id:m.empresa_id,obra_id:ob.id,user_id:pm.id,perfil:'pm'});localStorage.setItem('mockdb',JSON.stringify(d))});
 await p.reload();await W(1500);
 ok(await p.evaluate(()=>list('obras').length)===1,'PM vê só a obra atribuída (vinda da cloud)');
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();ok(!/Pré-visualizar/.test(await p.locator('#modal-root').textContent()),'PM não pode pré-visualizar outros perfis');await p.click('[data-act="closeModal"]');await W();
 const [dd]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="meusDados"]')})()]);ok(/os-meus-dados/.test(dd.suggestedFilename()),'PM descarrega os seus dados');await p.click('[data-act="closeModal"]');await W();
 await p.evaluate(()=>document.getElementById('perfbtn').click());await W();await p.click('[data-act="apagarConta"]');await W();ok(/dados vão ser perdidos/.test(await p.locator('#modal-root').textContent()),'aviso de que os dados se perdem ao apagar');await p.fill('#f-pass','errada000');await p.click('#mform button[type=submit]');await W();ok(/não está certa/.test(await p.locator('#merr').textContent()),'pede a palavra-passe certa ao apagar');
 await p.fill('#f-pass','segredo456');await p.click('#mform button[type=submit]');await W(1500);ok(/Entre com a sua conta/.test(await txt())&&await p.evaluate(()=>!JSON.parse(localStorage.getItem('mockdb')).users.some(u=>u.email==='pm@teste.pt')),'PM apaga a conta');
 // pessoa sem convite
 await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e','estranho@x.pt');await p.fill('#lg-p','segredo789');await p.click('#lgf button[type=submit]');await W(900);
 ok(/Ainda não foi convidado/.test(await txt()),'pessoa sem convite não vê nada');ok(await p.evaluate(()=>list('obras').length)===0,'sem dados carregados');
 await p.click('[data-act="sair"]');await W(1200);
 // cliente convidado
 await p.click('[data-act="loginTab"][data-t="criar"]');await W();await p.fill('#lg-e','cli@teste.pt');await p.fill('#lg-p','segredo000');await p.click('#lgf button[type=submit]');await W(900);
 ok(/Área do dono de obra/.test(await txt())&&await p.evaluate(()=>list('obras').length)===0,'cliente não carrega dados internos');
 await p.click('[data-act="sair"]');await W(1200);
 // Luís volta: sessão e dados
 await p.fill('#lg-e','luis@teste.pt');await p.fill('#lg-p','segredo123');await p.click('#lgf button[type=submit]');await W(900);
 await p.reload();await W(1200);ok(await p.locator('#side').isVisible()&&await p.evaluate(()=>list('obras').length)>=2,'ao recarregar continua com sessão e dados');
 await p.goto('http://localhost:8768/index.html#definicoes');await W(600);const t=await txt();ok(/Registo de acessos/.test(t)&&/Entrou/.test(t)&&/Saiu/.test(t),'registo de acessos com entradas e saídas');ok(!/Rui PM/.test(t)&&!/pm@teste.pt[^]*Convite pendente/.test(t.replace(/cli@teste.pt[^]*$/,'')),'PM apagado já não aparece');
 await p.screenshot({path:T+'cloud-defs.png',fullPage:false});
 // outra janela vê alterações (tempo real simulado na mesma página)
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
