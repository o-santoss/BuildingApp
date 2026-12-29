// Menu da obra (18/12/2026): cada entrada dos 6 grupos abre sem sair da obra, no computador e no telemóvel.
const {chromium}=require('playwright');
const GR=['Projeto','Orçamento e contrato','Execução','Dinheiro','Cliente e equipa','Garantia'];
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 for(const [w,h,nome] of [[1366,900,'computador'],[390,844,'telemóvel']]){
  const ctx=await b.newContext({viewport:{width:w,height:h}});
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const U='http://localhost:8769/index.html';
  await p.goto(U);await W(1200);await p.locator('[data-act="entrar"][data-k="admin"]').first().click();await W(1000);
  if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();await W(300);
  const pc=w>820,cont=pc?'#col2':'.mv';
  const obra=async()=>{await p.evaluate(()=>{location.hash='#obra-ob1'});await W(600);if(!pc){const v=p.locator('.of-volta');if(await v.count()){await v.click();await W(300)}}};
  let total=0;
  for(const g of GR){
   await obra();await p.click(cont+' [data-g="'+g+'"]');await W(300);
   const ks=await p.locator(cont+' [data-t]').evaluateAll(els=>els.map(x=>x.getAttribute('data-t')).filter(k=>k!=='dados'));
   ok(ks.length>0,nome+': o grupo '+g+' tem entradas');
   for(const k of ks){total++;
    await obra();if(!(await p.locator(cont+' [data-t="'+k+'"]').count())){await p.click(cont+' [data-g="'+g+'"]');await W(300)}
    await p.click(cont+' [data-t="'+k+'"]');await W(800);
    const r=await p.evaluate(()=>({col2:!!document.querySelector('#col2 .col2-obra'),cab:(document.querySelector('#col2 .col2-cab strong, #col2 .col2-cab select option:checked')||{}).textContent||'',volta:[...document.querySelectorAll('.tc-volta,.of-volta')].map(x=>x.textContent).join(' '),menu:(document.querySelector('#barra-baixo .on, .rail-i.on')||{}).textContent||''}));
    const dentro=pc?(r.col2&&/Hotel/.test(r.cab)):/Hotel|Menu da obra/.test(r.volta);
    ok(dentro&&/Obras/.test(r.menu),nome+': '+g+' › '+k+' fica dentro da obra');
   }}
  ok(total>=20,nome+': o menu da obra tem as entradas todas ('+total+')');
  await ctx.close();}
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails||errs.length?(fails+errs.length)+' FALHA(S)':'TUDO OK');await b.close()})();
