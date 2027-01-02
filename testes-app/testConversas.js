// Conversas com pessoas escolhidas (02/01/2027): ficam ligadas à obra, aparecem na lista de quem participa e no
// arquivo da obra, e nunca na conversa com o cliente nem na da equipa. E no telemóvel nada desliza para o lado.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const ctx=await b.newContext({viewport:{width:1440,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}))}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8769/index.html');await W(1000);
 const entrar=async k=>{await p.evaluate(k=>{const x=document.createElement('button');x.dataset.act='entrar';x.dataset.k=k;document.body.appendChild(x);x.click();x.remove()},k);await W(900);const s=p.getByRole('button',{name:'Saltar por agora'});if(await s.count())await s.click();const r=p.getByRole('button',{name:'Compreendi'});if(await r.count()&&await r.isVisible())await r.click()};
 const ir=async h=>{await p.evaluate(h=>{location.hash=h},h);await W(500)};
 await entrar('arquiteto');await ir('#mensagens');
 const antes=await p.evaluate(()=>LPJ.msgsOb(LPJ.S.obras.ob1,'interno').length);
 ok(await p.locator('.doca-pilula').count()===0,'na página das mensagens o botão do canto não tapa nada');
 await p.getByRole('button',{name:'+ Nova conversa'}).click();
 ok(await p.locator('.nc-p').count()===0,'primeiro escolhe-se a obra');
 await p.selectOption('.nova-conv select','ob1');await W();
 ok(await p.locator('.nc-p:has-text("Engenheiro")').count()===1&&await p.locator('.nc-p:has-text("Arquiteto")').count()===0,'mostra as pessoas da obra, sem a própria');
 await p.locator('.nc-p:has-text("Engenheiro") input').check();await p.getByRole('button',{name:/^Começar com/}).click();await W();
 await p.fill('.msgs-c #msg-txt','Podes ver o pilar P3?');await p.locator('.msgs-c [data-k=enviar]').click();await W(500);
 const m=await p.evaluate(()=>LPJ.list('mensagens').find(x=>x.conversa));
 ok(m&&m.obraId==='ob1'&&m.canal==='interno'&&m.conversa.com.length===2,'a mensagem fica na obra, com quem participa');
 ok(await p.evaluate(()=>LPJ.msgsOb(LPJ.S.obras.ob1,'interno').length)===antes&&!(await p.evaluate(()=>LPJ.msgsOb(LPJ.S.obras.ob1,'cliente').some(x=>x.conversa))),'não entra na conversa da equipa nem na do cliente');
 await p.evaluate(()=>{LPJ.ui.tab=LPJ.ui.tab||{};LPJ.ui.tab.ob1='mensagens'});await ir('#obra-ob1/mensagens');
 ok((await p.locator('.obra-ficha .of-sec').textContent())==='Arquivo de mensagens','na obra chama-se «Arquivo de mensagens»');
 await p.locator('.of-msgs .chip:has-text("Engenheiro")').click();await W();ok(/pilar P3/.test(await p.locator('.of-msgs').textContent()),'está no arquivo de conversas da obra');
 // quem participa vê-a por ler; quem não participa não a tem na lista
 await entrar('engenheiro');await ir('#mensagens');const l=p.locator('.msgs-l .mp-item:has-text("pilar P3")');
 ok(await l.count()===1&&await l.locator('.mp-ponto').count()===1,'o engenheiro vê-a na lista, por ler');
 await l.click();await W(500);ok(await p.locator('.msgs-l .mp-item:has-text("pilar P3") .mp-ponto').count()===0,'ao abrir deixa de estar por ler');
 await entrar('construtor');await ir('#mensagens');ok(await p.locator('.msgs-l .mp-item:has-text("pilar P3")').count()===0,'quem não participa não a tem na sua lista');
 // telemóvel
 await p.setViewportSize({width:390,height:844});
 for(const k of['arquiteto','construtor']){await entrar(k);const maus=[];
  for(const h of['#resumo','#obras','#tarefas','#desenhos','#mensagens','#aprovacoes','#agenda','#obra-ob1','#planeamento']){await ir(h);
   const q=p.locator('.tf-modo button:has-text("Cronograma")');if(h==='#tarefas'&&await q.count()){await q.click();await W(300)}
   const r=await p.evaluate(()=>[...document.querySelectorAll('#view,#view *')].filter(e=>{const s=getComputedStyle(e);return/(auto|scroll)/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+1&&e.clientWidth>0}).map(e=>e.className||e.id));if(r.length)maus.push(h+' '+r.join())}
  ok(!maus.length,k+': no telemóvel nada desliza para o lado '+maus.join(' | '))}
 // no telemóvel, pelo ícone do topo (02/01/2027: os campos ficavam escondidos pelo cabeçalho)
 await p.setViewportSize({width:390,height:664});await entrar('arquiteto');await ir('#resumo');
 await p.locator('#top button[aria-label^="Mensagens"]').click();await W();await p.locator('.msg-pop').getByRole('button',{name:'+ Nova conversa'}).click();
 await p.selectOption('.msg-pop .nova-conv select','ob1');await W();await p.locator('.msg-pop .nc-p:has-text("Construtor") input').check();
 await p.locator('.msg-pop').getByRole('button',{name:/^Começar com/}).click();await W();
 ok(await p.locator('.msg-pop #msg-txt').isVisible(),'no telemóvel escolhe-se a pessoa pelo ícone do topo');
 ok(!errs.length,'sem erros na página '+errs.join(' | '));
 await b.close();console.log(fails?fails+' FALHAS':'TUDO OK')})().catch(e=>{console.log('FALHA:',e.message);process.exit(1)});
