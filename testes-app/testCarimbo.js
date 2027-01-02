// Carimbo nos desenhos ao abrir e ao descarregar (02/01/2027): aprovado com a data, em estudo, substituído. O original não muda.
const {chromium}=require('playwright');const fs=require('fs');const {PDFDocument,StandardFonts,degrees,rgb}=require('pdf-lib');
const FOTO=process.env.FOTOS||'';
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});let fails=0;const errs=[];
 const ok=(c,m)=>{if(!c){fails++;console.log('FALHA:',m)}else console.log('ok -',m)};const W=t=>new Promise(r=>setTimeout(r,t||350));
 const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const ctx=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
 await ctx.addInitScript(()=>{try{localStorage.setItem('lpjcdb-tutorial',JSON.stringify({v:2,st:'feito',i:26,max:26,f:{},obra:'',m:3}))}catch(e){}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8769/index.html');await W(900);
 await p.evaluate(k=>{const x=document.createElement('button');x.dataset.act='entrar';x.dataset.k=k;document.body.appendChild(x);x.click();x.remove()},'arquiteto');await W(800);
 const folha=async(rot,l,a,corte)=>{const d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica),g=d.addPage([l,a]);g.drawText('DESENHO ORIGINAL',{x:l/2-60,y:a/2,size:12,font:f});g.drawRectangle({x:28,y:28,width:l-56,height:a-56,borderWidth:1,borderColor:rgb(0,0,0)});if(rot)g.setRotation(degrees(rot));if(corte)g.setCropBox(...corte);return[...await d.save()]};
 const por=(id,bytes,o,nome='f.pdf',tipo='application/pdf')=>p.evaluate(async([id,bytes,o,nome,tipo])=>{const anexo=await LPJ.storeFile(new File([new Uint8Array(bytes)],nome,{type:tipo}));LPJ.put('desenhos',id,{id,obraId:'ob1',numero:id,titulo:'Planta',fase:'exe',especialidade:'Arquitetura',revisao:'1',data:'2026-12-20',anexo,...o});LPJ.render()},[id,bytes,o,nome,tipo]);
 const ABRE=id=>p.evaluate(async id=>{const o=window.open,w={location:{href:''},document:{body:{}},close(){this.f=1}};window.open=()=>w;try{await window.LPJ_abrirDesenho(LPJ.S.desenhos[id])}finally{window.open=o}if(!w.location.href)return null;const r=await(await fetch(w.location.href)).blob();return{tipo:r.type,b:[...new Uint8Array(await r.arrayBuffer())]}},id);
 // textos da folha como se vê (já com a rotação): sítio do carimbo e se está direito
 const ler=async bytes=>{const d=await pdfjs.getDocument({data:new Uint8Array(bytes),verbosity:0}).promise,r=[];for(let i=1;i<=d.numPages;i++){const g=await d.getPage(i),v=g.getViewport({scale:1}),t=(await g.getTextContent()).items.filter(x=>x.str.trim()).map(x=>{const m=pdfjs.Util.transform(v.transform,x.transform);return{s:x.str,x:m[4]/v.width,y:m[5]/v.height,yp:m[5],dir:m[0]>0&&Math.abs(m[1])<.01,fim:(m[4]+x.width)/v.width}});r.push(t)}return r};
 const ap={estado:'aprovado',aprovadoEm:'2027-01-02T10:00:00.000Z',aprovadoPor:'Ana'};
 for(const [n,rot,l,a,corte] of [['A1 normal',0,2384,1684],['rodada 90',90,1684,2384],['rodada 180',180,2384,1684],['rodada 270',270,1684,2384],['A4 ao alto',0,595,842],['recortada',0,1400,1000,[100,80,1190,842]]]){
  const id='C'+rot+l;await por(id,await folha(rot,l,a,corte),ap);const r=await ABRE(id),[t]=await ler(r.b),c=t.find(x=>/APROVADO PARA OBRA · 02\/01\/2027 · Rev\. 1/.test(x.s)),nt=t.find(x=>/Confirme na app/.test(x.s));
  ok(c&&nt&&c.dir&&nt.dir&&c.y<.06&&c.x>.05&&nt.x>c.fim&&nt.fim<.97&&t.some(x=>x.s==='DESENHO ORIGINAL'),n+': carimbo direito, em cima, a caber na folha '+JSON.stringify(c&&nt?[c.x,c.y,nt.fim].map(x=>+x.toFixed(3)):t.map(x=>x.s)));
  if(FOTO)fs.writeFileSync(FOTO+'/carimbo-'+id+'.pdf',Buffer.from(r.b))}
 // em estudo e substituído
 await por('E1',await folha(0,2384,1684),{estado:'estudo'});const re=await ABRE('E1');if(FOTO)fs.writeFileSync(FOTO+'/carimbo-E1.pdf',Buffer.from(re.b));let t=(await ler(re.b))[0].map(x=>x.s).join('|');ok(/EM ESTUDO · NÃO CONSTRUIR · Rev\. 1/.test(t)&&!/APROVADO/.test(t),'em estudo: não construir');
 await por('S1',await folha(0,2384,1684),{numero:'S',revisao:'0',estado:'substituido',substituidoPor:'S2'});await por('S2',await folha(0,2384,1684),{numero:'S',...ap});
 const rs=await ABRE('S1');t=(await ler(rs.b))[0].map(x=>x.s).join('|');ok(/SUBSTITUÍDO · 02\/01\/2027 · Rev\. 0/.test(t)&&/pela rev\. 1/.test(t),'substituído: com a data e a revisão que o substituiu ('+t+')');if(FOTO)fs.writeFileSync(FOTO+'/carimbo-S1.pdf',Buffer.from(rs.b));
 // o ficheiro guardado continua igual
 ok(await p.evaluate(async()=>{const b=await(await LPJ.axBlob(LPJ.S.desenhos.E1.anexo)).text();return !/EM ESTUDO/.test(b)})&&!/ESTUDO/.test(JSON.stringify((await ler(await p.evaluate(async()=>[...new Uint8Array(await(await LPJ.axBlob(LPJ.S.desenhos.E1.anexo)).arrayBuffer())])))[0])),'o PDF original não muda');
 // símbolos estranhos no texto e imagens
 await por('X1',await folha(0,1190,842),{estado:'estudo',revisao:'Ω→1'});ok(/EM ESTUDO/.test(JSON.stringify(await ler((await ABRE('X1')).b))),'um símbolo estranho na revisão não impede o carimbo');
 const png=[...await p.screenshot()];await por('I1',png,ap,'f.png','image/png');const ri=await ABRE('I1');ok(ri&&ri.tipo==='image/png'&&ri.b.length!==png.length,'uma imagem também leva carimbo');if(FOTO)fs.writeFileSync(FOTO+'/carimbo-I1.png',Buffer.from(ri.b));
 // ficheiro que não se consegue marcar: aprovado abre na mesma, com aviso; substituído não abre
 await por('M1',[1,2,3],ap);ok((await ABRE('M1')).b.length===3&&/sem carimbo/i.test(await p.locator('#toast').textContent()),'se não der para carimbar, abre com aviso');
 await por('M2',[1,2,3],{numero:'M2',estado:'substituido'});ok(await ABRE('M2')===null,'um substituído nunca sai sem marca');
 // conjunto: cada folha com o seu carimbo
 const cj=pg=>({conjunto:{id:'cj1',versao:1,tipo:'planta',pagina:pg,mudou:false}});await por('K1',await folha(0,2384,1684),{...ap,...cj(1)});await por('K2',await folha(90,1684,2384),{estado:'estudo',...cj(2)});
 await p.evaluate(()=>{location.hash='#desenhos'});await W(600);await p.getByRole('button',{name:'Conjuntos por fase'}).click();await W();
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('[data-conjunto=cj1]').getByRole('button',{name:'Descarregar'}).click()]);const fs2=await ler(fs.readFileSync(await dl.path()));
 ok(fs2.length===2&&/APROVADO PARA OBRA/.test(JSON.stringify(fs2[0]))&&/EM ESTUDO/.test(JSON.stringify(fs2[1]))&&fs2[1].every(x=>x.s==='DESENHO ORIGINAL'||x.dir),'descarregar o conjunto: cada folha leva o seu');
 // os botões «Abrir» passam todos pelo carimbo
 await p.getByRole('button',{name:'Lista de desenhos'}).click();await W();
 const so=await p.evaluate(async()=>{const o=window.open,w={location:{href:''},document:{body:{}},close(){}};window.open=()=>w;[...document.querySelectorAll('tr.ds-linha')].find(x=>/E1/.test(x.textContent)).querySelectorAll('button').forEach(x=>{if(x.textContent==='Abrir')x.click()});await new Promise(r=>setTimeout(r,1500));window.open=o;return[...new Uint8Array(await(await fetch(w.location.href)).arrayBuffer())]});
 ok(/EM ESTUDO/.test(JSON.stringify(await ler(so))),'o botão «Abrir» da lista abre com carimbo');
 ok(!errs.length,'sem erros na página '+errs.join(' | '));
 console.log(fails?fails+' falha(s)':'TUDO OK');await b.close();process.exit(fails?1:0)})().catch(e=>{console.log('FALHA:',e.message);process.exit(1)});
