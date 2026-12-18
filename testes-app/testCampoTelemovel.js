const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const novo=async(w,h,perfil)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://localhost:8769/index.html');await W(1200);await p.locator('[data-act="entrar"][data-k="'+perfil+'"]').first().click();await W(1000);
  if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();await W(300);return p};
 // Teste de ponta a ponta (18/12/2026): trabalho de campo no telemóvel, como encarregado.
 const p=await novo(390,844,'encarregado');
 const n0=await p.evaluate(()=>LPJ.list('ocorrencias').length);
 await p.goto('http://localhost:8769/index.html#ocorrencias');await W(900);
 await p.getByRole('button',{name:'+ Nova ocorrência'}).click();await W(400);
 await p.locator('.est input[type="text"]').first().fill('Fuga de água na cave');
 const reg=p.getByRole('button',{name:'Registar'});await reg.click();await reg.click({timeout:800}).catch(()=>{});await W(900);
 const n1=await p.evaluate(()=>LPJ.list('ocorrencias').filter(o=>/Fuga de água na cave/.test(JSON.stringify(o))).length);
 ok(n1===1,'a ocorrência fica registada uma só vez, mesmo carregando duas vezes ('+n1+')');
 ok(await p.evaluate(a=>LPJ.list('ocorrencias').length===a+1,n0),'não se perdeu nem se duplicou nenhum registo');
 await p.reload();await W(1500);
 ok(/Fuga de água na cave/.test(await p.locator('#main').textContent()),'depois de atualizar a página, a ocorrência continua lá');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento para o lado');
 // o encarregado nunca recebe informação financeira, em nenhum dos seus ecrãs
 const semValores=await p.evaluate(()=>!LPJ.can('custos')&&!LPJ.can('orc')&&!LPJ.can('fat')&&!LPJ.can('autos'));
 ok(semValores,'o encarregado não tem acesso a custos, orçamento, faturação nem autos');
 for(const r of ['resumo','ocorrencias','materiais','presencas','diario','fotos','tarefas','contactos','desenhos','planeamento']){
  await p.goto('http://localhost:8769/index.html#'+r);await W(700);
  const t=await p.evaluate(()=>{const c=document.querySelector('#main').cloneNode(true);c.querySelectorAll('select,script,style').forEach(x=>x.remove());return c.textContent});
  ok(!/€|Adjudicado|Margem|Custo real/.test(t),'encarregado em «'+r+'»: sem euros nem margens');}

 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails||errs.length?(fails+errs.length)+' FALHA(S)':'TUDO OK');await b.close()})();
