// Conjuntos de desenhos (01/01/2027): um PDF com várias folhas separa-se, guarda-se por fase e versão,
// só as folhas que mudaram ficam assinaladas, e as notas seguem para a conversa interna.
const {chromium}=require('playwright');const {PDFDocument,StandardFonts,rgb}=require('pdf-lib');
const FOTO=process.env.FOTOS; // pasta para guardar imagens, se for preciso ver os ecrãs
async function pdf(v){const d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica),W=1190,H=842;
 const folhas=[['','Projeto de arquitetura'],['A-101','Planta do piso 0'],['A-102','Planta do piso 1'],['A-201','Alçado norte'],['A-301','Corte AA']];
 folhas.forEach(([n,t],i)=>{const p=d.addPage([W,H]),l=(a,b,c,e)=>p.drawLine({start:{x:a,y:b},end:{x:c,y:e},thickness:3});
  p.drawRectangle({x:20,y:20,width:W-40,height:H-40,borderWidth:1,borderColor:rgb(0,0,0)});
  if(!n){p.drawText(t,{x:300,y:450,size:40,font:f});return}
  p.drawRectangle({x:120,y:260,width:700,height:420,borderWidth:5,borderColor:rgb(0,0,0)});l(420,260,420,500);l(120,500,820,500);l(600+i*20,500,600+i*20,680);
  if(v===2&&n==='A-101')l(200,300,380,460); // a única folha que muda a sério
  p.drawText('P003-ARQ',{x:900,y:170,size:9,font:f});p.drawText('ESCALA 1:100',{x:900,y:120,size:9,font:f});p.drawText(t,{x:900,y:90,size:14,font:f});p.drawText(n,{x:1060,y:50,size:22,font:f});
  p.drawText(v===2?'30/12/2026 VERSAO 2':'01/12/2026 VERSAO 1',{x:900,y:50,size:10,font:f})});
 return{name:'P003_PIP_V'+v+'.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())}}
// Legenda como a da Beatriz: nomes dos campos em pequeno, com o valor por baixo; o nome do ficheiro diz outra coisa.
async function legenda(ficheiro,num,tit){const d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica),W=1190,H=841,p=d.addPage([W,H]);
 const t=(s,x,y,h)=>p.drawText(s,{x:x*W,y:H-y*H,size:h*H,font:f});
 [['Projeto',.753,.573],['Localização',.753,.612],['Fase',.753,.711],['Título Desenho',.753,.745],['Drawing Name',.958,.745],['Código',.753,.778],['Code',.976,.779],['Escala',.903,.813],['Desenho Nº',.903,.846],['Drawing number',.957,.846],['Equipa Técnica',.753,.847]].forEach(([s,x,y])=>t(s,x,y,.0071));
 t('CASA PEQ. LOULÉ',.753,.589,.0095);t('PROJETO DE EXECUÇÃO',.753,.727,.0095);t(tit,.753,.759,.0095);t('P003 PEX',.753,.795,.0095);t('1:100',.903,.828,.0107);t(num,.903,.885,.0333);t('PLANTA',.25,.9,.012);t('E-03',.3,.2,.01);
 return{name:ficheiro+'.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())}}
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const ctx=await b.newContext({viewport:{width:1440,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const foto=n=>FOTO?p.screenshot({path:FOTO+'/'+n+'.png'}):0;
 await p.goto('http://localhost:8769/index.html');await W(1000);
 await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='entrar';x.dataset.k='arquiteto';document.body.appendChild(x);x.click()});await W(900);
 if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();
 const rg=p.getByRole('button',{name:'Compreendi'});if(await rg.isVisible())await rg.click();
 await p.evaluate(()=>{location.hash='#desenhos'});await W(600);
 const carregar=async v=>{await p.locator('label.btn:has-text("Carregar desenhos") input').setInputFiles(await pdf(v));await p.waitForFunction(()=>document.querySelectorAll('.cj-f').length===5&&/legenda/.test(document.querySelector('.cj-dica').textContent),null,{timeout:30000})};
 const guardar=async()=>{await p.locator('.cj button[type=submit]').click();await p.waitForSelector('.cj-aberto',{timeout:30000});await p.waitForSelector('.cj-papel',{timeout:15000});await W(700)};
 await carregar(1);
 const ler=()=>p.locator('.cj-f').evaluateAll(l=>l.map(x=>[x.querySelector('input[type=checkbox]').checked,x.querySelector('.cj-nt input').value,x.querySelector('select').value,x.querySelector(':scope > input').value].join('|')));
 const l=await ler();
 ok(l[0].startsWith('false||capa'),'a capa vem desmarcada ('+l[0]+')');
 ok(l[1]==='true|A-101|planta|Planta do piso 0'&&l[3]==='true|A-201|alcado|Alçado norte'&&l[4]==='true|A-301|corte|Corte AA','lê número, tipo e nome da legenda, sem confundir com o código do projeto');
 await p.selectOption('#cj-obra','ob1');await p.selectOption('#cj-fase','pip');await foto('1-carregar');
 const antes=await p.evaluate(()=>LPJ.list('desenhos').length);await guardar();
 ok(await p.evaluate(()=>LPJ.list('desenhos').length)===antes+4,'guarda quatro folhas, uma por desenho');
 ok(await p.evaluate(()=>LPJ.list('desenhos').filter(d=>d.conjunto).every(d=>d.estado==='estudo')),'entram em estudo: ninguém fora da equipa as vê');
 await p.getByRole('button',{name:'← Conjuntos'}).click();await W();
 await carregar(2);await p.selectOption('#cj-obra','ob1');await p.selectOption('#cj-fase','pip');
 ok(await p.inputValue('#cj-ver')==='2','sugere a versão 2');ok(await p.locator('.cj-nova').count()===4,'avisa que são novas revisões');
 await p.locator('.cj button[type=submit]').click();await W();ok(await p.locator('.cj-aberto').count()===0,'não guarda sem dizer o que mudou');
 await p.fill('#cj-mudou','Parede nova na sala');await foto('2-carregar-v2');await guardar();
 const mud=await p.evaluate(()=>LPJ.list('desenhos').filter(d=>d.conjunto&&d.conjunto.versao===2&&d.conjunto.mudou).map(d=>d.numero).join());
 ok(mud==='A-101','só a folha que mudou fica assinalada, a data na legenda não conta ('+mud+')');
 // notas
 await p.locator('.cj-fl:has-text("A-101")').click();await W(600);await p.waitForSelector('.cj-papel');
 const em=async(x,y)=>{const c=await p.locator('.cj-papel').boundingBox();return[c.x+c.width*x,c.y+c.height*y]};
 await p.getByRole('button',{name:'Nota',exact:true}).click();await p.mouse.click(...await em(.3,.4));await p.fill('#cj-nota','Rever a bancada');await p.getByRole('button',{name:'Criar tarefa'}).click();await W();
 await p.getByRole('button',{name:'Nuvem'}).click();await p.mouse.move(...await em(.45,.3));await p.mouse.down();await p.mouse.move(...await em(.6,.5),{steps:4});await p.mouse.up();await p.fill('#cj-nota','Confirmar medida');await p.getByRole('button',{name:'Guardar nota'}).click();await W();
 await p.getByRole('button',{name:'Medir'}).click();ok(await p.inputValue('.cj-escala input')==='100','lê a escala da legenda');
 await p.mouse.move(...await em(120/1190,.5));await p.mouse.down();await p.mouse.move(...await em(820/1190,.5),{steps:4});await p.mouse.up();await W(200);
 const m=parseFloat((await p.locator('.cj-med').textContent()).replace(',','.'));ok(Math.abs(m-24.69)<.15,'700 pontos a 1:100 medem 24,69 m (deu '+m+')');await foto('3-aberto');
 ok(await p.evaluate(()=>LPJ.list('tarefas').some(t=>t.titulo==='Rever a bancada'&&t.obraId==='ob1'&&/A-101/.test(t.descricao))),'a nota criou uma tarefa na obra');
 await p.reload();await W(1500);ok(await p.getByRole('button',{name:'Enviar notas (2)'}).count()===1,'as notas por enviar não se perdem ao recarregar a página');
 await p.getByRole('button',{name:/^Enviar notas/}).click();await W(500);
 const msg=await p.evaluate(()=>LPJ.msgsOb(LPJ.S.obras.ob1,'interno').find(x=>x.notas));
 ok(msg&&msg.notas.length===2&&/A-101: Rever a bancada/.test(msg.texto),'as notas seguem para a conversa interna');
 ok(!(await p.evaluate(()=>LPJ.msgsOb(LPJ.S.obras.ob1,'cliente').some(x=>x.notas))),'e não para a conversa com o cliente');
 await p.waitForSelector('.cj-papel');ok(await p.locator('.cj-papel .cj-pino.env').count()===2,'depois de enviadas continuam marcadas na folha');
 await p.getByRole('button',{name:'Comparar com V1'}).click();await p.waitForSelector('.cj-marcas.dif rect',{state:'attached',timeout:15000});await W(500);ok(await p.locator('.cj-par .cj-papel').count()===2,'compara com a versão anterior, lado a lado');await foto('4-comparar');
 // nova revisão à mão não entra no conjunto antigo
 await p.getByRole('button',{name:'← Conjuntos'}).click();await W(500);await foto('5-conjuntos');ok(await p.locator('.cj-c').count()===2&&/Versão 2/.test(await p.locator('.cj-c').first().textContent()),'os conjuntos ficam por versão, o mais recente em cima');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('.cj-c').first().getByRole('button',{name:'Descarregar'}).click()]);
 ok((await PDFDocument.load(require('fs').readFileSync(await dl.path()))).getPageCount()===4,'descarrega o conjunto num só PDF');
 if(FOTO){await p.evaluate(()=>document.documentElement.dataset.theme='dark');await W(300);await foto('6-noite');await p.locator('.cj-c').first().getByRole('button',{name:'Abrir'}).click();await W(1200);await foto('7-noite-aberto');await p.evaluate(()=>document.documentElement.dataset.theme='light')}
 await p.setViewportSize({width:390,height:844});await W(900);if(!await p.locator('.cj-aberto').count()){await p.locator('.cj-c').first().getByRole('button',{name:'Abrir'}).click();await W(1200)}
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no telemóvel não há deslize para o lado');await foto('8-telemovel');if(FOTO){await p.locator('.cj-centro').scrollIntoViewIfNeeded();await p.evaluate(()=>document.querySelector('.cj-centro').scrollIntoView());await W(300);await foto('9-telemovel');await p.evaluate(()=>document.querySelector('.cj-notas').scrollIntoView());await W(300);await foto('10-telemovel');await p.getByRole('button',{name:'← Conjuntos'}).click();await W(600);await foto('11-telemovel')}
 // a legenda manda, não o nome do ficheiro; e cada um só vê as suas especialidades
 await p.setViewportSize({width:1440,height:900});await W(500);const volta=p.getByRole('button',{name:'← Conjuntos'});if(await volta.count())await volta.click();await W();
 await p.evaluate(()=>{location.hash='#resumo'});await W(600);
 ok(await p.locator('[aria-label="Notas nos desenhos para rever"]').count()===0&&await p.locator('[aria-label="Desenhos para aprovar"]').count()===0,'quem carregou e enviou não tem nada para rever nem aprovar no Hoje');
 ok(/por si, hoje/.test(await p.locator('[aria-label="Desenhos carregados"]').textContent()),'mas vê que os desenhos foram carregados');await foto('30-hoje-autor');await p.evaluate(()=>{location.hash='#desenhos'});await W(600);
 const entraEng=async()=>{await p.evaluate(()=>{const x=document.createElement('button');x.dataset.act='entrar';x.dataset.k='engenheiro';document.body.appendChild(x);x.click();x.remove()});await W(900);if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();await p.evaluate(()=>{location.hash='#desenhos'});await W(600)};
 await foto('19');const tres=[await legenda('E-01 PLANTA PISO 1','9.1','PLANTAS - PISO 1 E COBERTURA'),await legenda('E-02 PLANTA PISO 0','9.2','PLANTAS - PISO -1 E PISO 0'),await legenda('E-03 CORTE AA','9.3','CORTES AA E BB')];
 const sobe=async()=>{await p.locator('label.btn:has-text("Carregar desenhos") input').setInputFiles(tres);await p.waitForFunction(()=>document.querySelectorAll('.cj-f').length===3&&/legenda/.test(document.querySelector('.cj-dica').textContent),null,{timeout:30000})};
 await sobe();const lg=await ler();
 ok(lg[0]==='true|9.1|planta|PLANTAS - PISO 1 E COBERTURA'&&lg[1].startsWith('true|9.2|planta|PLANTAS - PISO -1')&&lg[2]==='true|9.3|corte|CORTES AA E BB','lê «Desenho Nº» e «Título Desenho» da legenda ('+lg.join(' / ')+')');
 await p.selectOption('#cj-obra','ob1');ok(await p.locator('#cj-esp').count()===0,'o arquiteto não escolhe a especialidade');await p.getByRole('button',{name:'Cancelar'}).click();await W();
 await entraEng();await p.evaluate(()=>{empId='e1';meusPapeis.set('e1/ob1',{papel:'engenheiro'});LPJ.render();location.hash='#resumo'});await W(700);
 {const c=p.locator('[aria-label="Notas nos desenhos para rever"]');ok(await c.count()===1&&/2 notas de/.test(await c.textContent())&&/Rever a bancada/.test(await c.textContent()),'quem recebe as notas vê-as no Hoje para rever');ok(await p.locator('[aria-label="Desenhos para aprovar"]').count()===1,'e os desenhos de outros para aprovar');await foto('31-hoje-recebe');
 await c.getByRole('button',{name:'Já revi'}).click();await W();ok(await c.count()===0,'«Já revi» tira o cartão')}
 ok(await p.evaluate(()=>LPJ.list('vistos').some(v=>/^notas-/.test(v.desenhoId))),'e fica registado quem reviu');
 await p.evaluate(()=>{location.hash='#desenhos'});await W(600);
 ok(await p.locator('#col2 [aria-label="As minhas especialidades"] .col2-s').count()===10,'o engenheiro tem todas as suas especialidades no menu');
 await p.locator('#col2 .col2-s:has-text("AVAC")').click();await W();ok(await p.locator('#view label.btn:has-text("Carregar AVAC")').count()===1,'e em cada uma vazia o botão para a carregar');await foto('40-avac');
 await sobe();await p.selectOption('#cj-obra','ob1');ok(await p.inputValue('#cj-esp')==='AVAC','ao carregar já vem a especialidade escolhida');await p.selectOption('#cj-esp','');
 ok(await p.locator('#col2 .col2-s:has-text("Licenciamento")').count()===1&&await p.locator('#col2 .col2-s:has-text("Arquitetura")').count()===1,'o engenheiro também tem as fases do projeto no menu');
 const op=await p.locator('#cj-esp option').allTextContents();ok(op.includes('Estruturas')&&op.includes('Acústica')&&!op.includes('Arquitetura'),'o engenheiro escolhe entre as suas especialidades');
 await p.locator('.cj button[type=submit]').click();await W();ok(await p.locator('.cj-aberto').count()===0,'e não guarda sem a escolher');
 await p.selectOption('#cj-esp','Estruturas');await p.locator('.cj button[type=submit]').click();await p.waitForSelector('.cj-aberto',{timeout:30000});
 ok(await p.evaluate(()=>LPJ.list('desenhos').filter(d=>/^9\./.test(d.numero)).every(d=>d.especialidade==='Estruturas')),'fica com a especialidade certa');
 await p.waitForSelector('.cj-papel');await W(700);{const a=await p.locator('.cj-papel').boundingBox(),x=a.x+a.width*.3,y=a.y+a.height*.3;await p.mouse.move(x,y);for(let i=0;i<4;i++){await p.mouse.wheel(0,-150);await W(60)}await W(300);const d=await p.locator('.cj-papel').boundingBox();
 ok(d.width>a.width*2&&Math.abs(d.x+d.width*.3-x)<3&&Math.abs(d.y+d.height*.3-y)<3,'a roda do rato aproxima no sítio onde está o rato');for(let i=0;i<8;i++)await p.mouse.wheel(0,150);await W(400);ok(Math.abs((await p.locator('.cj-papel').boundingBox()).width-a.width)<2,'e afasta até se ver a folha toda')}
 if(FOTO){await p.waitForSelector('.cj-papel');await W(600);await foto('20-maior');await p.getByRole('button',{name:'Ecrã inteiro'}).click();await W(700);await foto('21-inteiro');await p.keyboard.press('Escape');await W(300)}
 await p.getByRole('button',{name:'← Conjuntos'}).click();await W();await foto('22-eng');
 ok(await p.locator('#col2 .col2-s.tem').allTextContents().then(l=>l.some(x=>/Execução/.test(x))&&!l.some(x=>/Licenciamento/.test(x))),'a fase com desenhos fica escura e as vazias apagadas');
 const nA=await p.locator('.cj-c').count();await p.locator('.cj-c').first().getByRole('button',{name:'Apagar'}).click();await W(300);await p.getByRole('button',{name:'Apagar',exact:true}).last().click();await W(500);
 ok(!(await p.evaluate(()=>LPJ.list('desenhos').some(d=>/^9\./.test(d.numero)))),'um conjunto em estudo pode apagar-se');
 ok(!errs.length,'sem erros na página '+errs.join(' | '));
 await b.close();console.log(fails?fails+' FALHAS':'TUDO OK')})().catch(e=>{console.log('FALHA:',e.message);process.exit(1)});
