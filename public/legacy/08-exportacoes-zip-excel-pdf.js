'use strict';
/* ---------- ZIP e Excel (feitos aqui, sem bibliotecas) ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
const u8=s=>new TextEncoder().encode(s);
function zipBlob(files){const parts=[],cen=[],now=new Date(),dt=((now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1))&0xFFFF,dd=(((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate())&0xFFFF;let off=0;
  const le=(n,b)=>{const a=new Uint8Array(b);for(let i=0;i<b;i++)a[i]=(n>>>(8*i))&255;return a};
  const cat=a=>{let n=0;a.forEach(x=>n+=x.length);const o=new Uint8Array(n);let p=0;a.forEach(x=>{o.set(x,p);p+=x.length});return o};
  files.forEach(f=>{const name=u8(f.name),data=typeof f.data==='string'?u8(f.data):f.data,crc=crc32(data);
    const h=cat([le(0x04034b50,4),le(20,2),le(0x0800,2),le(0,2),le(dt,2),le(dd,2),le(crc,4),le(data.length,4),le(data.length,4),le(name.length,2),le(0,2),name]);
    parts.push(h,data);cen.push(cat([le(0x02014b50,4),le(20,2),le(20,2),le(0x0800,2),le(0,2),le(dt,2),le(dd,2),le(crc,4),le(data.length,4),le(data.length,4),le(name.length,2),le(0,2),le(0,2),le(0,2),le(0,2),le(0,4),le(off,4),name]));off+=h.length+data.length});
  const cd=cat(cen),end=cat([le(0x06054b50,4),le(0,2),le(0,2),le(files.length,2),le(files.length,2),le(cd.length,4),le(off,4),le(0,2)]);
  return cat(parts.concat([cd,end]))}
const xesc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
function colL(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
/* folha: {name, cols:[{h,w,t:'eur'|'pct'|'num'|'txt'}], rows:[[...]], tot:[...] (linha de totais, opcional)} */
function xlsxBytes(sheets){
  const st={txt:0,eur:2,pct:3,num:4},sheetXml=sh=>{const rr=[];let r=1;
    const cell=(v,c,s)=>{const ref=colL(c)+r;if(v==null||v==='')return'';if(typeof v==='number'&&isFinite(v))return`<c r="${ref}" s="${s}"><v>${round2(v)}</v></c>`;return`<c r="${ref}" t="inlineStr"${s===1||s===5?` s="${s}"`:''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`};
    if(sh.title){rr.push(`<row r="${r}">${cell(sh.title,0,1)}</row>`);r+=2}
    const hr=r;rr.push(`<row r="${r}">${sh.cols.map((c,i)=>cell(c.h,i,1)).join('')}</row>`);r++;
    sh.rows.forEach(row=>{rr.push(`<row r="${r}">${row.map((v,i)=>cell(v,i,typeof v==='number'?st[sh.cols[i].t||'num']||4:0)).join('')}</row>`);r++});
    if(sh.tot){rr.push(`<row r="${r}">${sh.tot.map((v,i)=>cell(v,i,typeof v==='number'?({eur:6,pct:7,num:8}[sh.cols[i].t||'num']||8):5)).join('')}</row>`);r++}
    return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${hr}" topLeftCell="A${hr+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sh.cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c.w||14}" customWidth="1"/>`).join('')}</cols><sheetData>${rr.join('')}</sheetData></worksheet>`};
  const names=sheets.map((s,i)=>(s.name||'Folha'+(i+1)).replace(/[\\\/\?\*\[\]:]/g,' ').slice(0,31));
  const files=[{name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n,i)=>`<sheet name="${xesc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00 &quot;€&quot;"/><numFmt numFmtId="165" formatCode="0.0&quot; %&quot;"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEEFF1"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${[[0,0,0],[0,1,2],[164,0,0],[165,0,0],[4,0,0],[0,1,0],[164,1,0],[165,1,0],[4,1,0]].map(([n,f,l])=>`<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="0" xfId="0"${n?' applyNumberFormat="1"':''}${f?' applyFont="1"':''}${l?' applyFill="1"':''}/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`}]
    .concat(sheets.map((s,i)=>({name:'xl/worksheets/sheet'+(i+1)+'.xml',data:sheetXml(s)})));
  return zipBlob(files)}
const XMIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const fnSafe=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036F]/g,'').replace(/[^\w.-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,80);

/* ---------- folhas da obra ---------- */
function obraSheets(ob){const c=obraCalc(ob),r=obraResultado(ob,c),orc=obraOrc(ob),cli=S.clientes[ob.clienteId]||{},iva=obraIva(ob),T=tesouraria(ob),am={};
  orcArtigos(orc).forEach(a=>am[a.id]=a);
  const sh=[{name:'Resumo',title:ob.codigo+' · '+ob.designacao+' — situação em '+fdate(today()),cols:[{h:'Indicador',w:38},{h:'Valor',w:18,t:'eur'}],rows:[
    ['Dono de obra',cli.nome||'—'],['Estado',ESTADOS[ob.estado]||ob.estado],['Início',fdate(ob.inicio)],['Conclusão prevista',fdate(ob.conclusao)],
    ['Valor adjudicado (sem IVA)',c.adjud],['Certificado / faturado (sem IVA)',c.certificado],['Por executar',c.porExecutar],['Avanço financeiro (%)',round2(c.avanco)],
    ['Custo previsto total',c.custoPrevTotal],['Custo real até hoje',c.custoReal],['Custos assumidos pela empresa',r.assumidos],['Custo final previsto',c.custoFinal],
    ['Margem orçamentada (%)',round2(c.margemOrc)],['Margem projetada (%)',round2(c.margemProj)],['Comissões previstas',r.comPrev],['Comissões recebidas',r.comReceb],
    ['Ganho previsto',r.ganhoPrev],['Recebido do cliente (sem IVA)',r.recebido],['Pago a fornecedores (sem IVA)',r.pago],['Ganho já realizado',r.ganhoReal],['Retenções em poder do cliente',c.retido]]}];
  if(orc)sh.push({name:'Orçamento',title:'Orçamento aprovado — versão '+orc.versao,cols:[{h:'Capítulo',w:24},{h:'Código',w:10},{h:'Designação',w:48},{h:'Un.',w:7},{h:'Quantidade',w:11},{h:'Custo unit.',w:12,t:'eur'},{h:'Preço unit.',w:12,t:'eur'},{h:'Total',w:14,t:'eur'},{h:'Marca',w:16},{h:'Nota',w:36},{h:'Fornecedor',w:22}],
    rows:(orc.capitulos||[]).flatMap(cp=>(cp.artigos||[]).map(a=>[cp.nome,a.codigo||'',a.desig,a.un||'',num(a.qtd),artCusto(a),artPreco(a,orc),num(a.qtd)*artPreco(a,orc),a.marca&&MARCAS[a.marca]?MARCAS[a.marca][0]:'',a.nota||'',a.fornecedor||''])),tot:['Total sem IVA','','','','','','',orcTotais(orc).venda]});
  const ps=obraParc(ob),as=obraAutos(ob);
  if(ps.length)sh.push({name:'Pagamentos do cliente',cols:[{h:'Parcela',w:30},{h:'%',w:8,t:'pct'},{h:'Valor sem IVA',w:14,t:'eur'},{h:'Total com IVA',w:14,t:'eur'},{h:'Data prevista',w:13},{h:'Estado',w:12},{h:'Fatura',w:16},{h:'Data da fatura',w:13},{h:'Pago em',w:12},{h:'Nota',w:30}],
    rows:ps.map(p=>{const v=parcValor(p,ob);return[p.desc,blank(p.pct)?'':num(p.pct),v,v*(1+iva/100),fdate(p.data),PARC_ST[p.estado][0],p.faturaNum||'',p.faturaData?fdate(p.faturaData):'',p.pagoEm?fdate(p.pagoEm):'',p.nota||'']}),tot:['Total','',sum(ps,p=>parcValor(p,ob)),sum(ps,p=>parcValor(p,ob))*(1+iva/100)]});
  if(as.length)sh.push({name:'Autos',cols:[{h:'N.º',w:6},{h:'De',w:12},{h:'Até',w:12},{h:'Valor sem IVA',w:14,t:'eur'},{h:'Retenção',w:12,t:'eur'},{h:'Estado',w:22},{h:'Fatura',w:16},{h:'Recebido em',w:13}],
    rows:as.map(a=>{const v=autoValor(a,orc);return[a.numero,fdate(a.de),fdate(a.ate),v,v*num(a.retencaoPct)/100,AUTO_ST[a.estado]||a.estado,a.faturaNum||'',a.recebido?fdate(a.recebido):'']}),tot:['Total','','',sum(as,a=>autoValor(a,orc)),sum(as,a=>autoValor(a,orc)*num(a.retencaoPct)/100)]});
  const cs=list('custos').filter(x=>x.obraId===ob.id).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  sh.push({name:'Custos e faturas',cols:[{h:'Data',w:11},{h:'Documento',w:14},{h:'N.º',w:16},{h:'Fornecedor',w:26},{h:'NIF',w:12},{h:'Artigo',w:10},{h:'Descrição',w:36},{h:'Sem IVA',w:13,t:'eur'},{h:'IVA %',w:7,t:'num'},{h:'Total',w:13,t:'eur'},{h:'Vencimento',w:12},{h:'Pago em',w:12},{h:'Assumido',w:10},{h:'Anexo',w:8}],
    rows:cs.map(x=>[fdate(x.data),x.tipoDoc||'',x.numDoc||'',x.entidade||'',x.nif||'',(am[x.artigoId]||{}).codigo||'',x.desc||'',num(x.valor),blank(x.ivaPct)?'':num(x.ivaPct),cTotal(x),fdate(cVenc(x)),x.pago?fdate(x.pago):'',x.assumido?'Sim':'',x.anexo?'Sim':'']),tot:['Total','','','','','','',sum(cs,x=>num(x.valor)),'',sum(cs,cTotal)]});
  const co=obraCom(ob);if(co.length)sh.push({name:'Comissões',cols:[{h:'Entidade',w:26},{h:'Descrição',w:36},{h:'Base',w:13,t:'eur'},{h:'%',w:7,t:'pct'},{h:'Comissão',w:13,t:'eur'},{h:'Estado',w:12},{h:'Data',w:12},{h:'Fatura',w:16}],
    rows:co.map(x=>[x.entidade||'',x.desc,blank(x.base)?'':num(x.base),blank(x.pct)?'':num(x.pct),comValor(x),COM_ST[x.estado][0],fdate(x.recebidoEm||x.data),x.faturaNum||'']),tot:['Total','','','',sum(co,comValor)]});
  if(verCustoMO()){const pr=list('presencas').filter(p=>p.obraId===ob.id).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
    if(pr.length)sh.push({name:'Presenças',cols:[{h:'Data',w:11},{h:'Trabalhador',w:28},{h:'Estado',w:14},{h:'Entrada',w:9},{h:'Saída',w:9},{h:'Horas',w:8,t:'num'},{h:'Horas extra',w:10,t:'num'},{h:'Custo',w:12,t:'eur'},{h:'Lançado nos custos',w:12}],
      rows:pr.map(p=>{const k=presCalc(p);return[fdate(p.data),(S.trabalhadores[p.trabalhadorId]||{}).nome||'?',(PRES_ST[p.estado]||[p.estado])[0],p.entrada||'',p.saida||'',k.horas,k.extra,k.custo,p.lancado?'Sim':'']}),tot:['Total','','','','',sum(pr,p=>presCalc(p).horas),sum(pr,p=>presCalc(p).extra),sum(pr,p=>presCalc(p).custo)]})}
  if(T.rows.length)sh.push({name:'Tesouraria',cols:[{h:'Mês',w:10},{h:'Recebimentos',w:14,t:'eur'},{h:'Pagamentos',w:14,t:'eur'},{h:'Saldo do mês',w:14,t:'eur'},{h:'Saldo acumulado',w:15,t:'eur'}],rows:T.rows.map(x=>[fmes(x.mes),x.ent,x.sai,x.saldo,x.acum])});
  return sh}
function resSheets(){const obs=list('obras').filter(o=>!o.arquivada&&o.estado!=='cancelada'&&o.estado!=='proposta').sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo))),rs=obs.map(o=>{const c=obraCalc(o);return[o,c,obraResultado(o,c)]});
  return[{name:'Resultados',title:'Resultados das obras — '+fdate(today()),cols:[{h:'Obra',w:14},{h:'Designação',w:34},{h:'Estado',w:12},{h:'Adjudicado',w:14,t:'eur'},{h:'Custo real',w:14,t:'eur'},{h:'Assumidos',w:12,t:'eur'},{h:'Comissões',w:12,t:'eur'},{h:'Ganho previsto',w:14,t:'eur'},{h:'Margem %',w:10,t:'pct'},{h:'Recebido',w:14,t:'eur'},{h:'Pago',w:14,t:'eur'},{h:'Ganho realizado',w:15,t:'eur'}],
    rows:rs.map(([o,c,r])=>[o.codigo,o.designacao,ESTADOS[o.estado]||o.estado,c.adjud,c.custoReal,r.assumidos,r.comPrev,r.ganhoPrev,round2(c.margemProj),r.recebido,r.pago,r.ganhoReal]),
    tot:['Total','','',sum(rs,x=>x[1].adjud),sum(rs,x=>x[1].custoReal),sum(rs,x=>x[2].assumidos),sum(rs,x=>x[2].comPrev),sum(rs,x=>x[2].ganhoPrev),'',sum(rs,x=>x[2].recebido),sum(rs,x=>x[2].pago),sum(rs,x=>x[2].ganhoReal)]}]}

/* ---------- anexos da obra para o ZIP ---------- */
async function anexoBytes(a){if(!a||!a.id)return null;
  if(a.local){const b=await idbGet(a.id);return b?new Uint8Array(await b.arrayBuffer()):null}
  const u=String(a.url||('/_blob/'+a.id));if(!/^(https:\/\/|\/_blob\/)/.test(u))return null;const r=await fetch(u);if(!r.ok)return null;return new Uint8Array(await r.arrayBuffer())}
const extDe=a=>{const m=String(a.nome||'').match(/\.([a-z0-9]{2,5})$/i);if(m)return m[1].toLowerCase();return/pdf/.test(a.tipo||'')?'pdf':/png/.test(a.tipo||'')?'png':'jpg'};
function obraAnexos(ob){const out=[],add=(pasta,base,a)=>{if(a&&a.id)out.push({pasta,base,a})};
  list('custos').filter(x=>x.obraId===ob.id).forEach(x=>add('Faturas de fornecedores',[x.data,x.tipoDoc,x.numDoc,x.entidade].filter(Boolean).join(' ')||x.desc,x.anexo));
  obraParc(ob).forEach(p=>add('Faturas ao cliente',[p.faturaData,p.faturaNum,p.desc].filter(Boolean).join(' '),p.faturaAnexo));
  obraAutos(ob).forEach(a=>add('Faturas ao cliente',[a.faturaData,a.faturaNum,'Auto '+a.numero].filter(Boolean).join(' '),a.faturaAnexo));
  obraCom(ob).forEach(x=>add('Comissões',[x.data,x.faturaNum,x.entidade].filter(Boolean).join(' '),x.anexo));
  orcArtigos(obraOrc(ob)).forEach(a=>{if(a.cotacao&&!out.some(o=>o.a.id===a.cotacao.id))add('Orçamentos de fornecedores',[a.fornecedor,a.cotacao.nome].filter(Boolean).join(' '),a.cotacao)});
  return out}
async function zipObra(ob){const ax=obraAnexos(ob),files=[{name:fnSafe('Obra-'+ob.codigo)+'.xlsx',data:xlsxBytes(obraSheets(ob))}],falta=[],usados=new Set();toast('A preparar o ficheiro ZIP…');
  for(const x of ax){let b=null;try{b=await anexoBytes(x.a)}catch(e){}
    if(!b){falta.push(x.pasta+' / '+x.base);continue}let n=x.pasta+'/'+fnSafe(x.base||'anexo')+'.'+extDe(x.a),i=2;while(usados.has(n))n=x.pasta+'/'+fnSafe(x.base||'anexo')+'-'+(i++)+'.'+extDe(x.a);usados.add(n);files.push({name:n,data:b})}
  if(falta.length)files.push({name:'Anexos em falta.txt',data:'Não foi possível incluir estes anexos (guardados noutro browser ou indisponíveis):\r\n'+falta.join('\r\n')});
  saveFile(fnSafe('Obra-'+ob.codigo+'-'+today())+'.zip',new Blob([zipBlob(files)],{type:'application/zip'}));
  return{n:files.length-1-(falta.length?1:0),falta:falta.length}}

/* ---------- PDF: peças comuns ---------- */
const ptx=s=>String(s??'').replace(/[\u00A0\u202F\u2009]/g,' ').replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"').replace(/\u2026/g,'...');
function pdfStart(title,sub,lang){const d=new window.jspdf.jsPDF({unit:'mm',format:'a4'}),C=cfg(),L=15,R=195;let y=18;
  if(C.logo){try{const p=d.getImageProperties(C.logo),h=16,w=Math.min(50,p.width*h/p.height);d.addImage(C.logo,p.fileType||'PNG',L,y-6,w,w*p.height/p.width)}catch(e){}}
  d.setFont('helvetica','bold');d.setFontSize(12);d.text(ptx(C.nome),R,y,{align:'right'});d.setFont('helvetica','normal');d.setFontSize(8.5);
  [[C.nif?(lang==='en'?'VAT no. ':'NIF ')+C.nif:'',C.alvara?(lang==='en'?'Licence ':'Alvará ')+C.alvara:''].filter(Boolean).join(' · '),[C.morada,C.cp,C.localidade].filter(Boolean).join(', '),[C.telefone,C.email].filter(Boolean).join(' · ')].filter(Boolean).forEach((t,i)=>d.text(ptx(t),R,y+5+i*4,{align:'right'}));
  y=44;d.setFont('helvetica','bold');d.setFontSize(15);d.text(ptx(title.toUpperCase()),L,y);y+=7;d.setFontSize(10);(Array.isArray(sub)?sub:[sub]).forEach((s,i)=>{if(i===1){d.setFont('helvetica','normal');d.setFontSize(9)}d.text(ptx(s),L,y);y+=5});
  return{d,L,R,y:y+3}}
/* cols: [{h,w,a:'r'}] somando 180 mm; rows: arrays de texto; opts.bold: índices de linhas a negrito */
function pdfTable(P,cols,rows,opts={}){const{d,L}=P,x=[];let acc=L;cols.forEach(c=>{x.push(acc);acc+=c.w});
  const hdr=()=>{d.setFont('helvetica','bold');d.setFontSize(7.5);cols.forEach((c,i)=>d.text(ptx(c.h.toUpperCase()),c.a==='r'?x[i]+c.w-1:x[i]+1,P.y,{align:c.a==='r'?'right':'left'}));P.y+=2;d.setDrawColor(150);d.line(L,P.y,L+180,P.y);P.y+=4.5};
  const brk=h=>{if(P.y+h>282){d.addPage();P.y=18;hdr()}};if(P.y>262){d.addPage();P.y=18}hdr();
  rows.forEach((r,ri)=>{const b=(opts.bold||[]).includes(ri)||r._b;d.setFont('helvetica',b?'bold':'normal');d.setFontSize(8.5);
    const ls=r.map((v,i)=>cols[i].a==='r'?[ptx(v)]:d.splitTextToSize(ptx(v),cols[i].w-2)),h=Math.max(...ls.map(l=>l.length))*3.9+1.6;brk(h);
    if(b){d.setFillColor(238,239,241);d.rect(L,P.y-3.6,180,h-0.4,'F')}
    ls.forEach((l,i)=>d.text(l,cols[i].a==='r'?x[i]+cols[i].w-1:x[i]+1,P.y,{align:cols[i].a==='r'?'right':'left'}));P.y+=h});P.y+=4}
function pdfH(P,t){if(P.y>262){P.d.addPage();P.y=18}P.d.setFont('helvetica','bold');P.d.setFontSize(10.5);P.d.text(ptx(t),P.L,P.y);P.y+=6}
function pdfKV(P,pairs){const{d,L}=P;d.setFontSize(9);pairs.forEach(([k,v],i)=>{const col=i%2,xx=L+col*92;if(col===0&&P.y>278){d.addPage();P.y=18}d.setFont('helvetica','normal');d.text(ptx(k),xx,P.y);d.setFont('helvetica','bold');d.text(ptx(v),xx+88,P.y,{align:'right'});if(col===1||i===pairs.length-1)P.y+=5.2});P.y+=3}
function pdfFoot(P){const n=P.d.getNumberOfPages();for(let i=1;i<=n;i++){P.d.setPage(i);P.d.setFont('helvetica','normal');P.d.setFontSize(7.5);P.d.setTextColor(120);P.d.text(ptx(cfg().nome+' · '+fdate(today())),P.L,290);P.d.text(i+' / '+n,P.R,290,{align:'right'});P.d.setTextColor(0)}}

/* ---------- PDF: proposta (português ou inglês) ---------- */
function buildPdf(o,ob,lang){lang=lang||'pt';const L=k=>tl(lang,k),cli=S.clientes[ob.clienteId]||{},T=orcTotais(o);
  const P=pdfStart(L('proposta'),[ob.codigo+' · '+txL(ob,'designacao',lang),L('cliente')+': '+(cli.nome||'—')+'   ·   '+L('versao')+' '+o.versao+'   ·   '+fdate(today())],lang);
  const rows=[];(o.capitulos||[]).forEach(cp=>{const r=['',txL(cp,'nome',lang),'','','',eur(sum(cp.artigos||[],a=>num(a.qtd)*artPreco(a,o)))];r._b=1;rows.push(r);
    (cp.artigos||[]).forEach(a=>{const extra=[a.marca&&MARCAS[a.marca]?(a.marca==='aprovar'?L('porAprovar'):L('extra')):'',txL(a,'nota',lang)].filter(Boolean).join(' — ');
      rows.push([a.codigo||'',txL(a,'desig',lang)+(extra?'\n('+extra+')':''),a.un||'',nf(a.qtd),eur(artPreco(a,o)),eur(num(a.qtd)*artPreco(a,o))])})});
  pdfTable(P,[{h:L('codigo'),w:18},{h:L('designacao'),w:84},{h:L('un'),w:12},{h:L('qtd'),w:18,a:'r'},{h:L('pu'),w:22,a:'r'},{h:L('total'),w:26,a:'r'}],rows);
  pdfKV(P,[[L('totSem'),eur(T.venda)],[L('iva')+' '+nf(o.iva,0)+' %',eur(T.iva)],[L('totCom'),eur(T.venda+T.iva)]]);
  pdfFoot(P);return P.d.output('blob')}

/* ---------- PDF: pedido de pagamento ---------- */
function pedPdfBlob(){const ob=S.obras[pedD.ob],lang=pedD.lang,L=k=>tl(lang,k),cli=S.clientes[ob.clienteId]||{},C=cfg(),sel=pedItens().filter(x=>!pedD.off.has(x.key));
  const P=pdfStart(L('pedido'),[ob.codigo+' · '+txL(ob,'designacao',lang),L('cliente')+': '+(cli.nome||'—')+(cli.nif?'  ·  NIF '+cli.nif:'')+'   ·   '+L('data')+': '+fdate(today())],lang);
  P.d.setFont('helvetica','normal');P.d.setFontSize(9.5);P.d.text(P.d.splitTextToSize(ptx(L('intro')+' '+fdate(pedD.ate)+'.'),180),P.L,P.y);P.y+=9;
  pdfTable(P,[{h:L('desc'),w:78},{h:L('venc'),w:22},{h:L('semIva'),w:27,a:'r'},{h:L('iva'),w:23,a:'r'},{h:L('comIva'),w:30,a:'r'}],sel.map(x=>[x.txt+(x.nota?'\n'+x.nota:'')+(x.late?' ('+L('atraso')+')':''),fdate(x.due),eur(x.vS),eur(x.vI),eur(x.vT)]).concat([Object.assign([L('totalPagar'),'',eur(sum(sel,x=>x.vS)),eur(sum(sel,x=>x.vI)),eur(sum(sel,x=>x.vT))],{_b:1})]));
  if(C.iban){P.d.setFont('helvetica','normal');P.d.setFontSize(9.5);P.d.text(ptx(L('iban')+':'),P.L,P.y);P.d.setFont('helvetica','bold');P.d.text(ptx(C.iban),P.L,P.y+5);P.d.setFont('helvetica','normal');P.d.text(ptx(L('ref')+': '+ob.codigo),P.L,P.y+10);P.y+=16}
  P.d.setFont('helvetica','normal');P.d.text(ptx(L('obrigado')),P.L,P.y);P.d.text(ptx(C.nome),P.L,P.y+5);pdfFoot(P);return P.d.output('blob')}

/* ---------- PDF: situação da obra ---------- */
function obraPdfBlob(ob){const c=obraCalc(ob),r=obraResultado(ob,c),cli=S.clientes[ob.clienteId]||{},orc=obraOrc(ob),iva=obraIva(ob);
  const P=pdfStart('Situação da obra',[ob.codigo+' · '+ob.designacao,'Dono de obra: '+(cli.nome||'—')+'   ·   '+(ESTADOS[ob.estado]||ob.estado)+'   ·   situação em '+fdate(today())]);
  pdfH(P,'Resumo (valores sem IVA)');
  pdfKV(P,[['Valor adjudicado',eur(c.adjud)],['Certificado / faturado',eur(c.certificado)],['Avanço financeiro',nf(c.avanco,0)+' %'],['Por executar',eur(c.porExecutar)],['Custo previsto total',eur(c.custoPrevTotal)],['Custo real até hoje',eur(c.custoReal)],['Custo final previsto',eur(c.custoFinal)],['Margem projetada',nf(c.margemProj,1)+' %'],['Comissões previstas',eur(r.comPrev)],['Ganho previsto',eur(r.ganhoPrev)],['Recebido do cliente',eur(r.recebido)],['Pago a fornecedores',eur(r.pago)],['Ganho já realizado',eur(r.ganhoReal)],['Custos assumidos',eur(r.assumidos)],['Início',fdate(ob.inicio)],['Conclusão prevista',fdate(ob.conclusao)+(c.atrasada?' (atrasada)':'')]]);
  const ps=obraParc(ob);if(ps.length){pdfH(P,'Plano de pagamentos do cliente');pdfTable(P,[{h:'Parcela',w:62},{h:'%',w:14,a:'r'},{h:'Total c/ IVA',w:28,a:'r'},{h:'Data prevista',w:24},{h:'Estado',w:22},{h:'Fatura',w:30}],ps.map(p=>[p.desc,blank(p.pct)?'—':nf(p.pct,1)+' %',eur(parcValor(p,ob)*(1+iva/100)),fdate(p.data),parcAtraso(p)?'Em atraso':PARC_ST[p.estado][0],p.faturaNum||'—']))}
  const as=obraAutos(ob);if(as.length){pdfH(P,'Autos de medição');pdfTable(P,[{h:'N.º',w:12},{h:'Período',w:46},{h:'Valor',w:28,a:'r'},{h:'Retenção',w:24,a:'r'},{h:'Estado',w:40},{h:'Recebido',w:30}],as.map(a=>{const v=autoValor(a,orc);return[String(a.numero),fdate(a.de)+' a '+fdate(a.ate),eur(v),eur(v*num(a.retencaoPct)/100),AUTO_ST[a.estado]||a.estado,a.recebido?fdate(a.recebido):'—']}))}
  if(orc&&can('custos')){const capOf={},cs=list('custos').filter(x=>x.obraId===ob.id);(orc.capitulos||[]).forEach(cp=>(cp.artigos||[]).forEach(a=>capOf[a.id]=cp.id));
    pdfH(P,'Custos por capítulo');pdfTable(P,[{h:'Capítulo',w:90},{h:'Previsto',w:30,a:'r'},{h:'Real',w:30,a:'r'},{h:'Diferença',w:30,a:'r'}],(orc.capitulos||[]).map(cp=>{const pv=sum(cp.artigos||[],a=>num(a.qtd)*artCusto(a)),rl=sum(cs.filter(x=>capOf[x.artigoId]===cp.id),x=>num(x.valor));return[cp.nome,eur(pv),eur(rl),eur(rl-pv)]}).concat(cs.some(x=>!capOf[x.artigoId])?[['Custos sem artigo associado','',eur(sum(cs.filter(x=>!capOf[x.artigoId]),x=>num(x.valor))),'']]:[]))}
  const co=obraCom(ob);if(co.length){pdfH(P,'Comissões');pdfTable(P,[{h:'Entidade',w:50},{h:'Descrição',w:70},{h:'Comissão',w:30,a:'r'},{h:'Estado',w:30}],co.map(x=>[x.entidade||'—',x.desc,eur(comValor(x)),COM_ST[x.estado][0]]))}
  pdfFoot(P);return P.d.output('blob')}

/* ---------- janela de exportação da obra ---------- */
function exportModal(id){const ob=S.obras[id],n=obraAnexos(ob).length;
  showModal(`<div class="mh"><h2>Exportar a obra ${esc(ob.codigo)}</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div>
  <div class="mb"><div class="exp">
  <div><strong>Excel da obra</strong><p class="muted">Resumo, orçamento, pagamentos do cliente, autos, custos e faturas, comissões, presenças e tesouraria, uma folha cada.</p>${btn('Descarregar Excel','xlsObra',{id},'primary')}</div>
  <div><strong>PDF da situação</strong><p class="muted">Uma página para enviar ao cliente, ao sócio ou ao contabilista: valores, pagamentos, autos e custos.</p>${window.jspdf?btn('Descarregar PDF','pdfObra',{id}):'<small class="muted">O gerador de PDF não carregou nesta vista.</small>'}</div>
  <div><strong>Pacote completo (ZIP)</strong><p class="muted">O Excel da obra e os ${n} anexo(s) — faturas de fornecedores, faturas ao cliente, comissões e orçamentos de fornecedores — em pastas.</p>${btn('Descarregar ZIP','zipObra',{id})}</div>
  </div></div><div class="mf"><span class="sp"></span>${btn('Fechar','closeModal')}</div>`,1)}

/* ---------- faturação: parcelas ---------- */
function parcFatCard(){const ed=can('fat',2),ps=list('parcelas').filter(p=>p.estado!=='paga'&&S.obras[p.obraId]&&!S.obras[p.obraId].arquivada).sort((a,b)=>String(a.data||'9').localeCompare(String(b.data||'9')));
  if(!ps.length&&!list('parcelas').length)return'';
  return`<div class="card"><div class="ch"><h3>Pagamentos por fases (parcelas)</h3><span class="muted">${ps.length} por receber</span></div>${ps.length?`<div class="tw"><table><thead><tr><th>Obra</th><th>Parcela</th><th>Cliente</th><th class="r">Total c/ IVA</th><th>Data prevista</th><th>Estado</th><th>Fatura</th><th></th></tr></thead><tbody>${ps.map(p=>{const ob=S.obras[p.obraId],cli=S.clientes[ob.clienteId]||{};return`<tr><td><a href="#obra-${esc(ob.id)}">${esc(ob.codigo)}</a></td><td>${esc(p.desc)}</td><td>${esc(cli.nome||'—')}</td><td class="r">${eur(parcValor(p,ob)*(1+obraIva(ob)/100))}</td><td>${fdate(p.data)}</td><td>${parcPill(p)}</td><td>${p.faturaNum?esc(p.faturaNum):'—'}${p.faturaAnexo?' '+anexoBtn('parcelas',p.id,'faturaAnexo'):''}</td><td class="r nw">${ed?(p.estado==='prevista'?btn('Registar fatura','parcFat',{id:p.id},'sm')+' ':'')+btn('Registar pagamento','parcPagar',{id:p.id},'sm primary'):''}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="cb muted">Todas as parcelas estão pagas.</div>'}</div>`}
