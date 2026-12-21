const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const novo=async(w,h,perfil)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://localhost:8769/index.html');await W(1200);await p.locator('[data-act="entrar"][data-k="'+perfil+'"]').first().click();await W(1000);
  if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();await W(300);return p};
 // Teste de ponta a ponta (18/12/2026): escala. 50 obras e 200 trabalhadores, com filtros.
 const p=await novo(1366,900,'admin');
 await p.evaluate(()=>{const est=['em-curso','adjudicada','proposta','suspensa','concluida'];
   for(let i=0;i<50;i++){const id='esc'+i;LPJ.put('obras',id,{id,codigo:'ESC-'+String(i).padStart(3,'0'),designacao:'Obra de escala '+i,estado:est[i%5],inicio:'2026-01-10',conclusao:'2027-06-30',valorAdjudicado:10000+i});
     LPJ.put('tarefas','tesc'+i,{id:'tesc'+i,obraId:id,titulo:'Tarefa da obra '+i,estado:'por-fazer'})}
   for(let i=0;i<200;i++)LPJ.put('trabalhadores','wesc'+i,{id:'wesc'+i,nome:'Trabalhador '+i,categoria:'Servente',ativo:true});LPJ.render()});await W(800);
 const t0=Date.now();await p.goto('http://localhost:8769/index.html#obras');await W(1200);
 ok(await p.evaluate(()=>LPJ.list('obras').filter(o=>/^esc/.test(o.id)).length)===50,'as 50 obras ficaram gravadas');
 ok(/Obra de escala 49/.test(await p.locator('#main').textContent()),'a lista de obras mostra-as ('+(Date.now()-t0)+' ms)');
 const sel=p.locator('#main select').first();
 if(await sel.count()){const vs=await sel.locator('option').evaluateAll(os=>os.map(o=>o.value));const v=vs.find(x=>x==='suspensa');
   if(v){await sel.selectOption(v);await W(700);const t=await p.locator('#main').textContent();const n=(t.match(/Obra de escala \d+/g)||[]).length;
     ok(n===10,'o filtro por estado «Suspensa» mostra só as 10 obras suspensas ('+n+')')}}
 await p.goto('http://localhost:8769/index.html#obra-esc7');await W(900);
 await p.click('#col2 [data-g="Execução"]');await p.click('#col2 [data-t="tarefas"]');await W(900);
 {const q=p.getByRole('button',{name:'Quadro geral'});if(await q.count()){await q.first().click();await W(600)}}
 const tt=await p.evaluate(()=>{const c=document.querySelector('#main').cloneNode(true);c.querySelectorAll('select').forEach(x=>x.remove());return c.textContent});
 ok(/Tarefa da obra 7\b/.test(tt)&&!/Tarefa da obra 8\b/.test(tt),'dentro da obra 7, as tarefas mostram só as dessa obra');
 ok(await p.evaluate(()=>{const s=document.querySelector('select[aria-label="Filtrar por obra"]');return !!s&&/Obra de escala 7$/.test(s.options[s.selectedIndex].text)}),'o filtro mantém a obra certa');
 await p.goto('http://localhost:8769/index.html#trabalhadores');await W(1200);
 ok(/Trabalhador 199/.test(await p.locator('#main').textContent()),'os 200 trabalhadores aparecem na lista');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sem deslocamento para o lado');

 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails||errs.length?(fails+errs.length)+' FALHA(S)':'TUDO OK');await b.close()})();
