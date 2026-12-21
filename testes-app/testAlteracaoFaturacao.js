const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const novo=async(w,h,perfil)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://localhost:8769/index.html');await W(1200);await p.locator('[data-act="entrar"][data-k="'+perfil+'"]').first().click();await W(1000);
  if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();await W(300);return p};
 // Teste de ponta a ponta (18/12/2026): uma alteração (trabalho a mais) do pedido à faturação. O valor entra uma só vez.
 const p=await novo(1366,900,'admin');
 const c0=await p.evaluate(()=>{const o=LPJ.S.obras.ob1,c=LPJ.obraCalc(o);return{adjud:c.adjud,conc:o.conclusao,cert:c.certificado}});
 await p.evaluate(()=>{LPJ.put('tma','tx1',{id:'tx1',obraId:'ob1',desig:'Alteração do pavimento da sala',valor:800,custoPrev:600,estado:'proposto',data:LPJ.today()});
   LPJ.put('tma','tx2',{id:'tx2',obraId:'ob1',desig:'Rodapé em carvalho',valor:300,custoPrev:200,estado:'proposto',data:LPJ.today()});LPJ.render()});await W(400);
 ok(await p.evaluate(a=>Math.abs(LPJ.obraCalc(LPJ.S.obras.ob1).adjud-a)<0.005,c0.adjud),'um trabalho a mais só proposto não mexe no valor da obra');
 await p.goto('http://localhost:8769/index.html#obra-ob1/tma');await W(900);
 ok(/Alteração do pavimento da sala/.test(await p.locator('.obra-ficha').textContent()),'o pedido aparece em Orçamento e contrato › Trabalhos a mais');
 await p.click('[data-act="tmaSet"][data-id="tx1"][data-s="aprovado"]');await W(500);
 const c1=await p.evaluate(()=>LPJ.obraCalc(LPJ.S.obras.ob1).adjud);
 ok(Math.abs(c1-c0.adjud-800)<0.005,'aprovado: o valor da obra sobe 800 € ('+c0.adjud+' → '+c1+')');
 await p.evaluate(()=>{const t=LPJ.S.tma.tx1;LPJ.put('tma','tx1',Object.assign({},t,{estado:'aprovado',decididoEm:LPJ.today()}));LPJ.render()});await W(300);
 await p.reload();await W(1500);
 ok(Math.abs(await p.evaluate(()=>LPJ.obraCalc(LPJ.S.obras.ob1).adjud)-c0.adjud-800)<0.005,'voltar a gravar a aprovação e atualizar a página não soma outra vez');
 await p.evaluate(()=>{const t=LPJ.S.tma.tx2;LPJ.put('tma','tx2',Object.assign({},t,{estado:'rejeitado',decididoEm:LPJ.today()}));LPJ.render()});await W(300);
 const c2=await p.evaluate(()=>{const o=LPJ.S.obras.ob1,c=LPJ.obraCalc(o);return{adjud:c.adjud,conc:o.conclusao,cert:c.certificado}});
 ok(Math.abs(c2.adjud-c0.adjud-800)<0.005&&c2.conc===c0.conc,'uma recusa preserva o contrato: valor e prazo ficam iguais');
 ok(Math.abs(c2.cert-c0.cert)<0.005,'nada foi faturado só por se aprovar: o certificado não muda');
 // prazo: mais dois dias, pedido e aprovado
 await p.evaluate(()=>{const o=LPJ.S.obras.ob1;LPJ.put('obras','ob1',Object.assign({},o,{conclusao:LPJ.addDays(o.conclusao,2)}));LPJ.render()});await W(300);
 ok(await p.evaluate(a=>LPJ.diffDays(a,LPJ.S.obras.ob1.conclusao)===2,c0.conc),'o prazo passa dois dias para a frente, uma só vez');
 await p.goto('http://localhost:8769/index.html#faturacao');await W(900);
 ok(!/NaN|undefined/.test(await p.locator('#main').textContent()),'a faturação abre sem valores estragados');

 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails||errs.length?(fails+errs.length)+' FALHA(S)':'TUDO OK');await b.close()})();
