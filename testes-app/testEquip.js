const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||400));
 const ctx=await b.newContext({viewport:{width:1366,height:900}});
 await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}));localStorage.setItem('lpjcdb-rgpd','1')}}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const U='http://localhost:8769/index.html?demo=1';
 await p.goto(U);await W(1200);await p.locator('[data-act="entrar"][data-k="construtor"]').first().click();await W(1000);
 if(await p.getByRole('button',{name:'Saltar por agora'}).count())await p.getByRole('button',{name:'Saltar por agora'}).click();
 await p.evaluate(()=>{location.hash='#planeamento'});await W(800);ok(await p.locator('#col2 a[href="#equipamentos"]').count()===1,'Equipas, no computador, tem "Equipamentos" na coluna ao lado');
 await p.goto(U+'#equipamentos');await W(800);
 ok(await p.locator('.eq-linha').count()===6,'lista com as 6 máquinas e ferramentas de exemplo');
 const ch=async id=>(await p.locator(`.eq-linha[data-eq="${id}"] .eq-ch`).textContent()).trim();
 ok(await ch('eq1')==='9,33 €/h','JCB próprio: (85 000 − 20 000) ÷ 10 + 3 500 + 1 200, a dividir por 1 200 h = 9,33 €/h');
 ok(await ch('eq2')==='22,50 €/h','Kubota alugada: 180 € por dia ÷ 8 h = 22,50 €/h');
 ok(await ch('eq3')==='9,63 €/h','grua: 9,63 €/h (nunca 0,0002)');
 await p.locator('.chip',{hasText:'Ferramentas'}).click();await W(300);ok(await p.locator('.eq-linha').count()===3,'filtro de ferramentas');
 await p.locator('.chip',{hasText:'Todos'}).click();
 // nova máquina própria
 await p.getByRole('button',{name:'Novo equipamento'}).first().click();await W(400);
 await p.fill('#eq-designacao','Dumper Thwaites 6 t');await p.fill('#eq-marca','Thwaites');await p.fill('#eq-matricula','DP-6T-001');
 await p.fill('#eqc-aquisicaoValor','50000');await p.fill('#eqc-valorResidual','5000');await p.fill('#eqc-vidaUtilAnos','8');await p.fill('#eqc-horasAno','1000');await p.fill('#eqc-manutencaoAno','2000');await p.fill('#eqc-seguroAno','800');
 await W(200);ok((await p.locator('[data-k="calc"]').textContent()).trim()==='8,43 €/h','calcula sozinho enquanto se escreve: 8,43 €/h');
 await p.selectOption('#eq-obraId','ob2');await p.fill('#eq-seguroAte','2026-12-15');
 await p.click('#eqform button[type=submit]');await W(600);
 const novo=await p.evaluate(()=>LPJ.list('equipamentos').find(e=>e.designacao==='Dumper Thwaites 6 t'));
 ok(!!novo&&novo.obraId==='ob2','nova máquina gravada, na obra escolhida');
 const vc=await p.evaluate(id=>LPJ.S.equipcustos[id],novo.id);ok(vc&&vc.aquisicaoValor===50000&&vc.horasAno===1000,'valores gravados à parte (o encarregado não os recebe)');
 ok(/Seguro/.test(await p.locator('.atencao-card').first().textContent()),'aviso de seguro a vencer');
 // ficha, editar à mão
 await p.goto(U+'#equip-'+novo.id);await W(800);
 ok((await p.locator('[data-k="custo-hora"]').textContent()).trim()==='8,43 €/h','ficha mostra o custo à hora');
 ok(await p.locator('.eq-qr-img svg').count()===1,'ficha tem o QR da máquina');
 await p.getByRole('button',{name:'Editar ficha'}).click();await W(300);await p.fill('#eqc-custoHora','12,5');await p.click('#eqform button[type=submit]');await W(600);
 ok((await p.locator('[data-k="custo-hora"]').textContent()).trim()==='12,50 €/h'&&/o cálculo dá 8,43/.test(await p.locator('#view').textContent()),'custo à hora editável à mão, com duas casas (12,50 €/h)');
 // alugada sem horas por dia
 await p.goto(U+'#equipamentos');await W(500);await p.getByRole('button',{name:'Novo equipamento'}).first().click();await W(300);
 await p.fill('#eq-designacao','Plataforma elevatória');await p.locator('.chip',{hasText:'Alugado'}).click();await p.fill('#eqc-aluguerDia','200');await W(200);
 ok((await p.locator('[data-k="calc"]').textContent()).trim()==='25,00 €/h','alugada: 200 € por dia ÷ 8 h = 25,00 €/h');
 await p.click('#eqform button[type=submit]');await W(400);
 // obra: máquinas e ferramentas por trabalhador
 const custo0=await p.evaluate(()=>LPJ.obraCalc(LPJ.S.obras.ob1).custoReal);
 await p.goto(U+'#obra-ob1');await W(800);await p.click('button.tab[data-t="equipamento"]');await W(500);
 const t=await p.locator('.eq-obra').textContent();
 ok(/Retroescavadora JCB 3CX/.test(t)&&/Mini-giratória Kubota/.test(t)&&/21,5 h registadas/.test(t)&&/305,95 €/.test(t),'obra mostra as máquinas, 21,5 h e 305,95 € em custos');
 ok(/Martelo demolidor/.test(t)&&/Rebarbadora/.test(t)&&/Nível laser/.test(t),'obra mostra as ferramentas de cada trabalhador');
 // encarregado regista horas no "Hoje"
 await p.evaluate(()=>{localStorage.setItem('lpjcdb-perfil','encarregado');localStorage.setItem('lpjcdb-role','enc')});
 await p.goto(U+'#hoje');await p.reload();await W(1200);
 await p.selectOption('select.hoje-obra','ob1');await W(400);
 const sec=p.locator('.eq-hoje');ok(await sec.count()===1&&/Retroescavadora/.test(await sec.textContent()),'o "Hoje" do encarregado mostra as máquinas em obra');
 await sec.locator('input[aria-label="Horas de Retroescavadora JCB 3CX"]').fill('5');await sec.locator('li[data-eq="eq1"] button').click();await W(500);
 const hj=await p.evaluate(()=>LPJ.today());
 const cu=await p.evaluate(h=>LPJ.S.custos['eqh-eq1_ob1_'+h],hj);
 ok(cu&&cu.valor===46.65&&cu.obraId==='ob1','5 h passam logo a custo da obra: 5 × 9,33 = 46,65 €');
 ok(!/€/.test(await p.locator('.eq-hoje').textContent()),'o encarregado não vê valores');
 ok(Math.abs(await p.evaluate(()=>LPJ.obraCalc(LPJ.S.obras.ob1).custoReal)-custo0-46.65)<0.001,'o custo real da obra sobe 46,65 €');
 // corrigir para 0 apaga
 await sec.locator('input[aria-label="Horas de Retroescavadora JCB 3CX"]').fill('0');await sec.locator('li[data-eq="eq1"] button').click();await W(400);
 ok(!(await p.evaluate(h=>LPJ.S.custos['eqh-eq1_ob1_'+h],hj)),'pôr 0 horas apaga o custo');
 // QR abre a ficha para registar horas
 await p.goto(U+'#equip-eq2');await W(700);
 ok(await p.getByRole('button',{name:'Registar horas'}).count()===1&&!/€\/h/.test(await p.locator('#view').textContent()),'o QR abre a ficha para o encarregado registar horas, sem valores');
 await p.locator('input[aria-label="Horas de hoje"]').fill('4');await p.getByRole('button',{name:'Registar horas'}).click();await W(400);
 ok((await p.evaluate(h=>LPJ.S.custos['eqh-eq2_ob1_'+h],hj)||{}).valor===90,'4 h da Kubota = 90,00 € na obra');
 await p.setViewportSize({width:390,height:844});await W(400);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telemóvel sem deslocamento para o lado');
 console.log(errs.length?errs.join('\n'):'sem erros de página');console.log(fails?fails+' FALHA(S)':'TUDO OK');await b.close()})();
