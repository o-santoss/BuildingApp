'use strict';
/* ---------- aprovações, faturação, base de preços ---------- */
function vAprov(){if(!can('autos'))return noAccess();
  const au=list('autos').filter(a=>a.estado==='enviado'),tm=list('tma').filter(t=>t.estado==='proposto');
  return`<div class="wrap">${head(au.length+tm.length?(au.length+tm.length)+' pendente(s)':'Nada pendente','Aprovações')}
  <div class="card"><div class="ch"><h3>Autos à espera do dono de obra</h3></div>${au.length?`<div class="tw"><table><thead><tr><th>Obra</th><th>Auto</th><th>Enviado</th><th class="r">Valor</th><th></th></tr></thead><tbody>${au.map(a=>{const ob=S.obras[a.obraId]||{};return`<tr><td><a href="#obra-${esc(ob.id)}">${esc(ob.codigo)}</a> ${esc(ob.designacao)}</td><td class="mono">n.º ${a.numero}</td><td>${fdate(a.dataEnvio)}</td><td class="r">${eur(autoValor(a,obraOrc(ob)))}</td><td class="r">${autoBtns(a)}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="cb muted">Nenhum auto à espera de aprovação.</div>'}</div>
  <div class="card"><div class="ch"><h3>Trabalhos a mais propostos</h3></div>${tm.length?`<div class="tw"><table><thead><tr><th>Obra</th><th>Designação</th><th class="r">Valor</th><th></th></tr></thead><tbody>${tm.map(t=>{const ob=S.obras[t.obraId]||{};return`<tr><td><a href="#obra-${esc(ob.id)}">${esc(ob.codigo)}</a> ${esc(ob.designacao)}</td><td>${esc(t.desig)}</td><td class="r">${eur(t.valor)}</td><td class="r">${can('autos',3)?btn('Aprovar','tmaSet',{id:t.id,s:'aprovado'},'sm primary')+' '+btn('Rejeitar','tmaSet',{id:t.id,s:'rejeitado'},'sm'):''}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="cb muted">Nenhum trabalho a mais por decidir.</div>'}</div></div>`}
function fatRow(a){const ob=S.obras[a.obraId]||{},cli=S.clientes[ob.clienteId]||{},v=autoValor(a,obraOrc(ob)),iva=blank(ob.ivaAutos)?num(cfg().iva):num(ob.ivaAutos),ret=v*num(a.retencaoPct)/100;
  return{ob,cli,v,iva,ivaV:v*iva/100,ret,total:v*(1+iva/100),receber:(v-ret)*(1+iva/100)}}
function vFat(){if(!can('fat'))return noAccess();
  const pr=list('autos').filter(a=>a.estado==='aprovado'&&autoTemAprovacao(a)),hi=list('autos').filter(a=>a.estado==='faturado').sort((a,b)=>String(b.exportadoEm).localeCompare(String(a.exportadoEm))),ed=can('fat',2);
  const row=(a,h)=>{const f=fatRow(a),fc=a.faturaNum?`<strong>${esc(a.faturaNum)}</strong><div class="muted" style="font-size:11px">${fdate(a.faturaData)}</div>${a.faturaAnexo?anexoBtn('autos',a.id,'faturaAnexo'):''}${ed?' '+btn('Alterar','fatEmit',{id:a.id},'sm'):''}`:(ed?btn('Registar fatura','fatEmit',{id:a.id},'sm'):'—');return`<tr><td><a href="#obra-${esc(f.ob.id)}">${esc(f.ob.codigo)}</a> · auto n.º ${a.numero}</td><td>${esc(f.cli.nome||'—')}</td><td class="r">${eur(f.v)}</td><td class="r">${eur(f.ivaV)}</td><td class="r">${eur(f.total)}</td><td class="r">${eur(f.ret)}</td><td>${h?fdate(a.exportadoEm):fdate(a.dataAprov)}</td>${h?`<td>${fc}</td>`:''}<td class="r">${h?(ed?btn('CSV','fatAgain',{id:a.id},'sm')+' ':'')+(a.recebido?pill('Recebido '+fdate(a.recebido),'ok'):(ed?btn('Registar recebimento','autoReceb',{id:a.id},'sm'):'')):(ed?(tocPode()?btn('Emitir no TOConline','tocEmitir',{id:a.id},'sm primary')+' '+btn('CSV','fatExport',{id:a.id},'sm'):btn('Exportar','fatExport',{id:a.id},'sm primary')):'')}</td></tr>`};
  const th=(l,h)=>`<thead><tr><th>Auto</th><th>Cliente</th><th class="r">Valor</th><th class="r">IVA</th><th class="r">Total da fatura</th><th class="r">Retenção</th><th>${l}</th>${h?'<th>Fatura emitida</th>':''}<th></th></tr></thead>`;
  return`<div class="wrap">${head(eur(sum(pr,a=>fatRow(a).v))+' pronto a faturar','Faturação',ed&&pr.length>1?btn('Exportar todos','fatExport',{id:'*'},'primary'):'')}
  ${tocPode()?'<div class="note"><strong>Ligada ao TOConline.</strong> "Emitir no TOConline" cria a fatura certificada no seu TOConline e traz de volta o número e o PDF. Uma fatura emitida não se apaga: corrige-se com nota de crédito no TOConline.</div>':''}<div class="note"${tocPode()?' hidden':''}>Esta aplicação não emite faturas. Prepara os dados do auto aprovado num ficheiro CSV, para os introduzir no seu software de faturação certificado, que emite o documento. Depois, registe aqui o n.º da fatura emitida e anexe o PDF.</div>
  <div class="card"><div class="ch"><h3>Autos aprovados por faturar</h3></div>${pr.length?`<div class="tw"><table>${th('Aprovado em')}<tbody>${pr.map(a=>row(a)).join('')}</tbody></table></div>`:empty('Nada por faturar','Todos os autos aprovados já foram enviados para faturação.')}</div>
  <div class="card"><div class="ch"><h3>Envios para faturação</h3></div>${hi.length?`<div class="tw"><table>${th('Exportado em',1)}<tbody>${hi.map(a=>row(a,1)).join('')}</tbody></table></div>`:'<div class="cb muted">Ainda não foram preparados envios.</div>'}</div>${parcFatCard()}</div>`}
function fatCsv(autos){const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"',n=v=>round2(v).toFixed(2).replace('.',',');
  return['obra_codigo;obra;cliente;nif;auto_numero;periodo_de;periodo_ate;data_aprovacao;valor_sem_iva;iva_pct;iva;total_fatura;retencao;a_receber'].concat(autos.map(a=>{const f=fatRow(a);return[q(f.ob.codigo),q(f.ob.designacao),q(f.cli.nome),q(f.cli.nif),a.numero,a.de||'',a.ate||'',a.dataAprov||'',n(f.v),n(f.iva),n(f.ivaV),n(f.total),n(f.ret),n(f.receber)].join(';')})).join('\r\n')}
function vPrecos(){if(!can('precos'))return noAccess();const t=ui.precosTab,ed=can('precos',2),at=list('artigostipo').sort((a,b)=>String(a.desig).localeCompare(String(b.desig),'pt'));
  return`<div class="wrap">${head('Gestão','Base de preços',t==='recursos'&&ed?btn('+ Novo recurso','newEnt',{e:'recursos'},'primary'):'')}
  <div class="tabs"><button type="button" class="tab${t==='recursos'?' on':''}" data-act="pTab" data-t="recursos">Recursos (${list('recursos').length})</button><button type="button" class="tab${t==='tipo'?' on':''}" data-act="pTab" data-t="tipo">Artigos-tipo (${at.length})</button></div>
  ${t==='recursos'?cadBody('recursos'):(at.length?`<div class="card tw"><table><thead><tr><th>Código</th><th>Designação</th><th>Un.</th><th class="r">Custo unitário</th><th class="r">Recursos</th><th></th></tr></thead><tbody>${at.map(a=>`<tr><td class="mono">${esc(a.codigo)}</td><td><strong>${esc(a.desig)}</strong></td><td>${esc(a.un)}</td><td class="r">${eur(artCusto(a))}</td><td class="r">${(a.comp||[]).length}</td><td class="r">${ed?btn('Apagar','delTipo',{id:a.id},'sm danger'):''}</td></tr>`).join('')}</tbody></table></div>`:`<div class="card">${empty('Sem artigos-tipo','Os artigos-tipo são unidades de orçamentação reutilizáveis, com composição própria. Pode criá-los a partir de qualquer artigo de um orçamento.')}</div>`)}</div>`}

/* ---------- anexos ---------- */
const canAttach=()=>mode==='cloud'?true:mode==='db'?!!assetsCap:(typeof indexedDB!=='undefined');
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('lpjcdb-anexos',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function idbPut(id,blob){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(blob,id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
async function idbGet(id){const d=await idb();return new Promise((res,rej)=>{const q=d.transaction('f').objectStore('f').get(id);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
function shrink(file){return new Promise(res=>{if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size<400e3){res(file);return}
  const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const s=Math.min(1,1800/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.round(im.width*s);cv.height=Math.round(im.height*s);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);
    cv.toBlob(b=>res(b&&b.size<file.size?b:file),'image/jpeg',.82)};im.onerror=()=>{URL.revokeObjectURL(u);res(file)};im.src=u})}
async function storeFile(file){const f=await shrink(file),nome=file.name||'anexo';
  if(mode==='cloud')return await cloudUploadOuFila(f,nome);
  if(mode==='db'){if(!assetsCap)throw{code:'noassets'};const r=await assetsCap.upload(f);return{id:r.id,url:r.url,nome,tipo:r.contentType||f.type,tam:r.sizeBytes||f.size}}
  if(f.size>15e6)throw{code:'toobig'};const id='ax'+uid();await idbPut(id,f);return{id,local:1,nome,tipo:f.type,tam:f.size}}
const anexoErr=e=>e&&e.code==='toobig'?'O ficheiro tem mais de 15 MB.':e&&e.code==='unsupported_type'?(e.message||'Este tipo de ficheiro não é aceite.'):e&&e.code==='noassets'?'Não tem permissão para anexar ficheiros nesta aplicação.':'Não foi possível guardar o anexo.';
function openUrl(u){const l=document.createElement('a');l.href=u;l.target='_blank';l.rel='noopener';document.body.appendChild(l);l.click();l.remove()}
async function openAnexo(a){if(!a||!a.id){toast('Sem anexo.');return}
  if(a.sb){const w=window.open('about:blank','_blank');cloudSigned(a.id,600).then(u=>{if(u&&w)w.location.href=u;else{if(w)w.close();toast('Não foi possível abrir o anexo.')}}).catch(()=>{if(w)w.close();toast('Não foi possível abrir o anexo.')});return}
  if(a.local){let b=null;try{b=await idbGet(a.id)}catch(e){}if(!b){toast('Este anexo foi guardado noutro browser e não está disponível aqui.');return}const u=URL.createObjectURL(b);openUrl(u);setTimeout(()=>URL.revokeObjectURL(u),120000);return}
  const u=String(a.url||('/_blob/'+a.id));if(/^(https:\/\/|\/_blob\/)/.test(u))openUrl(u)}
async function saveWithFiles(c,id,base,v){const isF=x=>typeof File!=='undefined'&&x instanceof File,files=Object.entries(v).filter(([,x])=>isF(x));files.forEach(([k])=>{v[k]=isF(base[k])?'':(base[k]||'')});
  const o=Object.assign({},base,v);put(c,id,o);
  for(const[k,f]of files){try{toast('A carregar o anexo…');const a=await storeFile(f);put(c,id,Object.assign({},S[c][id]||o,{[k]:a}));toast('Anexo guardado.');render()}catch(e){toast(anexoErr(e))}}}
const anexoBtn=(c,id,k)=>btn('Anexo','anexo',{c,id,k},'sm');

/* ---------- planeamento de equipas e presenças ---------- */
const PRES_ST={presente:['Presente','ok','P'],falta:['Faltou','bad','F'],justificada:['Falta justificada','warn','FJ'],ferias:['Férias','','Fé'],baixa:['Baixa','','B']};
const DIAS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const hm=s=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(s||''));return m?(+m[1])*60+(+m[2]):null};
const wd=iso=>new Date(iso+'T12:00:00').getDay();
const seg=iso=>addDays(iso,-((wd(iso)+6)%7));
const fdm=iso=>iso.slice(8,10)+'/'+iso.slice(5,7);
const hf=h=>{const m=Math.round((h||0)*60);return Math.floor(m/60)+'h'+(m%60?pad(m%60):'')};
const verCustoMO=()=>can('custos')||can('pess',2);
const planosDia=d=>list('planos').filter(p=>p.data===d);
const planDe=(d,t)=>planosDia(d).filter(p=>(p.trabalhadores||[]).includes(t));
const presId=(d,t)=>d+'_'+t;
const planHoras=p=>{const e=hm(p.entrada),s=hm(p.saida);return e==null||s==null?0:Math.max(0,(s-e-num(p.pausa))/60)};
function trabCusto(t){const ch=num(t&&t.custoHora);return{ch,che:t&&!blank(t.custoHoraExtra)?num(t.custoHoraExtra):ch*1.25,hd:num(t&&t.horasDia)||8}}
function custoHoras(t,h){const k=trabCusto(t),n=Math.min(h,k.hd),x=Math.max(0,h-k.hd);return{normais:n,extra:x,custo:round2(n*k.ch+x*k.che)}}
const planCusto=p=>sum((p.trabalhadores||[]).filter(id=>S.trabalhadores[id]),id=>custoHoras(S.trabalhadores[id],planHoras(p)).custo);
function presCalc(p){const r={horas:0,normais:0,extra:0,custo:0,aberta:false,atraso:0};if(!p||p.estado!=='presente')return r;
  const e=hm(p.entrada),s=hm(p.saida),pls=planDe(p.data,p.trabalhadorId),pl=pls.find(x=>x.obraId===p.obraId)||pls[0];
  if(pl&&e!=null&&hm(pl.entrada)!=null&&e-hm(pl.entrada)>5)r.atraso=e-hm(pl.entrada);
  if(e==null||s==null){r.aberta=e!=null;return r}
  r.horas=Math.max(0,(s-e-num(p.pausa))/60);Object.assign(r,custoHoras(S.trabalhadores[p.trabalhadorId],r.horas));return r}
function conflitos(de,ate){const m={},out=[];list('planos').filter(p=>p.data>=de&&p.data<=ate).forEach(p=>(p.trabalhadores||[]).forEach(t=>{const k=presId(p.data,t);(m[k]=m[k]||[]).push(p)}));
  Object.entries(m).forEach(([k,ps])=>{const ob=new Set(ps.map(p=>p.obraId));if(ob.size>1)out.push({d:k.slice(0,10),t:k.slice(11),ps})});return out}

function vPlan(){if(!can('plan'))return noAccess();
  const w=ui.semana||seg(today()),fim=addDays(w,6),hoje=today(),ed=can('plan',2),vc=verCustoMO();
  const pls=list('planos').filter(p=>p.data>=w&&p.data<=fim),dias=[0,1,2,3,4,5].map(i=>addDays(w,i));if(pls.some(p=>p.data===fim))dias.push(fim);
  const ids=new Set(list('obras').filter(o=>!o.arquivada&&ATIVAS.includes(o.estado)).map(o=>o.id));pls.forEach(p=>ids.add(p.obraId));
  const obs=[...ids].map(id=>S.obras[id]).filter(Boolean).sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  const cf=conflitos(w,fim),cfk=new Set(cf.map(c=>presId(c.d,c.t)));
  const th=dias.map(d=>`<th class="${d===hoje?'hoje':''}">${DIAS[wd(d)]} ${fdm(d)}</th>`).join('');
  const blk=p=>{const eq=S.equipas[p.equipaId],n=(p.trabalhadores||[]).filter(id=>S.trabalhadores[id]).length,warn=(p.trabalhadores||[]).some(t=>cfk.has(presId(p.data,t)));
    const cfP=warn?cf.filter(c=>c.d===p.data&&(p.trabalhadores||[]).includes(c.t)).map(c=>(S.trabalhadores[c.t]||{}).nome+' também em '+c.ps.filter(x=>x.id!==p.id).map(x=>(S.obras[x.obraId]||{}).codigo||'?').join(', ')):[];
    const inner=`${warn?`<span class="plc-cf" role="img" aria-label="Conflito: ${esc(cfP.join('; '))}" title="${esc(cfP.join('\n'))}">!</span>`:''}<strong>${esc(eq?eq.nome:(n===1?(S.trabalhadores[p.trabalhadores[0]]||{}).nome||'1 pessoa':'Sem equipa'))}</strong><span class="plc-h"><span class="nw">${esc(p.entrada||'')}–${esc(p.saida||'')}</span> · ${n} ${n===1?'pessoa':'pessoas'}</span>${p.tarefa?`<span class="muted plc-t">${esc(p.tarefa)}</span>`:''}`;
    return ed?`<button type="button" class="plc" data-act="editPlano" data-id="${esc(p.id)}" style="border-left-color:${esc(eq&&eq.cor||'#6B7280')}">${inner}</button>`:`<div class="plc" style="border-left-color:${esc(eq&&eq.cor||'#6B7280')}">${inner}</div>`};
  const rowsOb=obs.map(o=>{const op=pls.filter(p=>p.obraId===o.id);
    return`<tr><td class="pn">${obLabel(o)}</td>${dias.map(d=>`<td class="${d===hoje?'hoje':''}">${op.filter(p=>p.data===d).map(blk).join('')}${ed?`<button type="button" class="pla" data-act="newPlano" data-d="${d}" data-ob="${esc(o.id)}" aria-label="Planear ${esc(o.codigo)} em ${fdm(d)}">+</button>`:''}</td>`).join('')}${vc?`<td class="r">${eur(sum(op,planCusto))}</td>`:''}</tr>`}).join('');
  const ts=list('trabalhadores').filter(t=>t.ativo!==false).sort((a,b)=>a.nome.localeCompare(b.nome,'pt'));
  const rowsT=ts.map(t=>{let n=0;const cells=dias.map(d=>{const ps=planDe(d,t.id),pr=S.presencas[presId(d,t.id)];if(ps.length)n++;
      const aus=pr&&pr.estado!=='presente'?pill(PRES_ST[pr.estado][0],PRES_ST[pr.estado][1]):'';
      return`<td class="${d===hoje?'hoje':''}">${ps.length?ps.map(p=>`<span class="mono">${esc((S.obras[p.obraId]||{}).codigo||'?')}</span>`).join('<br>'):'<span class="muted">—</span>'}${ps.length>1?' '+pill('2 obras','bad'):''}${aus?'<br>'+aus:''}</td>`}).join('');
    return`<tr><td class="pn"><strong>${esc(t.nome)}</strong><div class="muted" style="font-size:11px">${esc(t.categoria||'')}</div></td>${cells}<td class="r">${n}</td></tr>`}).join('');
  const pd=sum(pls,p=>(p.trabalhadores||[]).length);
  return`<div class="wrap">${head('Pessoas e equipas','Planeamento semanal',btn('‹ Anterior','semana',{n:-7})+btn('Esta semana','semana',{n:0})+btn('Seguinte ›','semana',{n:7})+(ed?btn('Copiar semana anterior','copiarSemana')+btn('+ Planear','newPlano',{d:dias.includes(hoje)?hoje:w,ob:''},'primary'):''))}
  <div class="kpis">${kpi('Semana',fdm(w)+' a '+fdate(fim),plural(pls.length,'planeamento','planeamentos'),'hl')}${kpi('Pessoas-dia planeadas',String(pd),plural(obs.length,'obra','obras'))}${vc?kpi('Custo previsto',eur(sum(pls,planCusto)),'mão de obra planeada'):''}${kpi('Conflitos',String(cf.length),cf.length?'pessoas em duas obras no mesmo dia':'sem sobreposições',cf.length?'bad':'ok')}</div>
  ${cf.length?`<div class="note">${cf.map(c=>`<strong>${esc((S.trabalhadores[c.t]||{}).nome||'?')}</strong> está planeado em ${c.ps.map(p=>esc((S.obras[p.obraId]||{}).codigo||'?')).join(' e ')} no dia ${DIAS[wd(c.d)].toLowerCase()} ${fdm(c.d)}`).join('. ')}.</div>`:''}
  <div class="card"><div class="ch"><h3>Equipas por obra</h3><span class="muted">Clique num bloco para alterar.</span></div>${obs.length?`<div class="tw"><table class="plg"><thead><tr><th>Obra</th>${th}${vc?'<th class="r">Custo previsto</th>':''}</tr></thead><tbody>${rowsOb}</tbody></table></div>`:empty('Sem obras ativas','O planeamento faz-se para obras adjudicadas ou em curso.')}</div>
  <div class="card"><div class="ch"><h3>Onde está cada trabalhador</h3></div>${ts.length?`<div class="tw"><table class="plg"><thead><tr><th>Trabalhador</th>${th}<th class="r">Dias</th></tr></thead><tbody>${rowsT}</tbody></table></div>`:empty('Sem trabalhadores','Registe os trabalhadores e as equipas para os poder planear.','<a class="btn" href="#trabalhadores">Trabalhadores</a>')}</div></div>`}
// Pessoas do planeamento v que já estão noutra obra à mesma hora (nesse dia ou nos dias repetidos).
function sobrePlano(v,id){const r=[],dias=[v.data];if(v.ate){let d=addDays(v.data,1);while(d<=v.ate&&dias.length<120){if(wd(d)>0&&wd(d)<6)dias.push(d);d=addDays(d,1)}}
  const a1=hm(v.entrada)??0,a2=hm(v.saida)??1440;
  dias.forEach(d=>list('planos').filter(p=>p.data===d&&p.id!==id&&p.obraId&&p.obraId!==v.obraId).forEach(p=>{const b1=hm(p.entrada)??0,b2=hm(p.saida)??1440;if(a1>=b2||b1>=a2)return;
    (v.trabalhadores||[]).filter(t=>(p.trabalhadores||[]).includes(t)).forEach(t=>r.push({t,d,p}))}));return r}
function planoForm(id,preset){const p=id?S.planos[id]:Object.assign({id:uid(),data:today(),obraId:'',equipaId:'',entrada:'08:00',saida:'17:00',pausa:60,trabalhadores:[]},preset||{});
  if(!id&&p.equipaId&&S.equipas[p.equipaId])p.trabalhadores=(S.equipas[p.equipaId].membros||[]).slice();
  const obs=[['','— Escolher —']].concat(list('obras').filter(o=>!o.arquivada&&!['cancelada','encerrada'].includes(o.estado)||o.id===p.obraId).sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo))).map(o=>[o.id,o.codigo+' · '+o.designacao]));
  const eqs=[['','— Sem equipa —']].concat(list('equipas').filter(e=>e.ativo!==false||e.id===p.equipaId).map(e=>[e.id,e.nome]));
  const fields=[{k:'data',l:'Dia',t:'date',req:1},{k:'obraId',l:'Obra',t:'select',o:obs,req:1},{k:'equipaId',l:'Equipa',t:'select',o:eqs,ch:'planEq'},{k:'tarefa',l:'Trabalho a fazer',ph:'ex.: rebocos do 2.º piso'},
    {k:'trabalhadores',l:'Trabalhadores',t:'refs',o:trabOpts()},{k:'entrada',l:'Entrada',t:'time'},{k:'saida',l:'Saída',t:'time'},{k:'pausa',l:'Pausa (minutos)',t:'number'}];
  if(!id)fields.push({k:'ate',l:'Repetir nos dias úteis até',t:'date',hint:'Opcional. Cria o mesmo planeamento de segunda a sexta até esta data.'});
  fields.push({k:'sobrepor',l:'Confirmo que estas pessoas ficam planeadas em duas obras à mesma hora',t:'check',hint:'Só é preciso quando a app avisa de uma sobreposição.'});
  const soJa=id?sobrePlano(p,p.id):[];
  openForm({title:id?'Planeamento':'Planear equipa',values:Object.assign({},p,{sobrepor:!!p.sobreposicao}),fields,wide:1,intro:'Ao escolher a equipa, os seus membros ficam marcados. Pode acrescentar ou tirar pessoas.',introHtml:soJa.length?`<div class="note bad" role="alert"><strong>Conflito de horário.</strong> ${soJa.map(c=>esc((S.trabalhadores[c.t]||{}).nome||'?')+' também está em '+esc((S.obras[c.p.obraId]||{}).codigo||'outra obra')+' das '+esc(c.p.entrada||'?')+' às '+esc(c.p.saida||'?')).join('; ')}.${p.sobreposicao?' Confirmado por '+esc(p.sobreposicao.por||'—')+' em '+fdate(p.sobreposicao.em)+'.':''}</div>`:'',
    validate:v=>{const so=sobrePlano(v,id?p.id:null);if(so.length&&!v.sobrepor)return'Sobreposição de horários: '+so.slice(0,4).map(c=>(S.trabalhadores[c.t]||{}).nome+' já está em '+((S.obras[c.p.obraId]||{}).codigo||'outra obra')+' no dia '+fdm(c.d)+' das '+(c.p.entrada||'?')+' às '+(c.p.saida||'?')).join('; ')+(so.length>4?' (e mais '+(so.length-4)+')':'')+'. Corrija o horário ou marque a confirmação no fim do formulário.';return !v.obraId?'Escolha a obra.':!v.trabalhadores.length?'Marque pelo menos um trabalhador.':hm(v.saida)!=null&&hm(v.entrada)!=null&&hm(v.saida)<=hm(v.entrada)?'A hora de saída tem de ser depois da entrada.':v.ate&&v.ate<v.data?'A data de repetição tem de ser depois do dia.':''},
    onSave:v=>{const ate=v.ate,conf=v.sobrepor&&sobrePlano(v,id?p.id:null).length;delete v.ate;delete v.sobrepor;const b=Object.assign({},p,v);if(conf)b.sobreposicao={por:quemRegista(),em:today()};else delete b.sobreposicao;put('planos',b.id,b);let n=1;
      if(ate){let d=addDays(b.data,1);while(d<=ate&&n<120){if(wd(d)>0&&wd(d)<6){const c=Object.assign({},b,{id:uid(),data:d});delete c.exemplo;put('planos',c.id,c);n++}d=addDays(d,1)}}
      if(n>1)toast(n+' dias planeados.')},
    onDelete:id?()=>del('planos',p.id):null})}

function vPres(){if(!can('pres'))return noAccess();const t=ui.presTab==='mapa'?'mapa':'dia';
  return`<div class="wrap">${head('Pessoas e equipas','Presenças',t==='mapa'?btn('Exportar entradas e saídas (CSV)','presCsv'):'')}
  <div class="tabs" role="tablist"><button type="button" class="tab${t==='dia'?' on':''}" data-act="presTab" data-t="dia">Registo do dia</button><button type="button" class="tab${t==='mapa'?' on':''}" data-act="presTab" data-t="mapa">Mapa de presenças</button></div>
  ${t==='dia'?presDia():presMapa()}</div>`}
function presDia(){const d=ui.presData||today(),hoje=today(),ed=can('pres',2),vc=verCustoMO(),fo=ui.presObra||'';
  const pls=planosDia(d),prs=list('presencas').filter(p=>p.data===d),G={};
  const add=(ob,t,pl)=>{const g=G[ob]=G[ob]||{};g[t]=g[t]||{t,pl:null};if(pl&&!g[t].pl)g[t].pl=pl};
  pls.forEach(p=>(p.trabalhadores||[]).forEach(t=>{if(S.trabalhadores[t])add(p.obraId,t,p)}));
  prs.forEach(p=>add(p.obraId||'',p.trabalhadorId,null));
  // Os indicadores contam só a obra escolhida no filtro (todas, se nenhuma).
  const plsF=fo?pls.filter(p=>p.obraId===fo):pls,prsF=fo?prs.filter(p=>(p.obraId||'')===fo):prs;
  const planned=new Set();let afet=0;plsF.forEach(p=>(p.trabalhadores||[]).forEach(t=>{if(S.trabalhadores[t]){planned.add(t);afet++}}));
  const pres=prsF.filter(p=>p.estado==='presente'),cs=prsF.map(presCalc);
  // Conflitos do dia: a mesma pessoa planeada em duas obras com horas sobrepostas.
  const cfDia={};pls.forEach((a,i)=>pls.slice(i+1).forEach(b=>{if(!a.obraId||!b.obraId||a.obraId===b.obraId)return;const a1=hm(a.entrada)??0,a2=hm(a.saida)??1440,b1=hm(b.entrada)??0,b2=hm(b.saida)??1440;if(a1>=b2||b1>=a2)return;
    (a.trabalhadores||[]).filter(t=>(b.trabalhadores||[]).includes(t)).forEach(t=>{(cfDia[t]=cfDia[t]||[]).push(a,b)})}));
  const porReg=[...planned].filter(t=>!S.presencas[presId(d,t)]).length;
  const row=(ob,{t,pl})=>{const w=S.trabalhadores[t]||{nome:'(trabalhador removido)'},pr=S.presencas[presId(d,t)],outra=pr&&(pr.obraId||'')!==ob,c=outra?presCalc(null):presCalc(pr),lock=!ed||outra||!!(pr&&pr.lancado);
    const st=pr&&!outra?pr.estado:'',dk=`data-t="${esc(t)}" data-d="${d}" data-ob="${esc(ob)}"`,pid=`p-${esc(ob||'x')}-${esc(t)}`;
    const inp=(k,type,cls)=>`<input class="${cls}" id="${pid}-${k}" type="${type}"${type==='number'?' step="1" min="0"':''} data-ch="pres" data-k="${k}" ${dk} value="${esc(pr&&!outra?(pr[k]??''):'')}"${lock||(st&&st!=='presente')?' disabled':''} aria-label="${k==='entrada'?'Entrada':k==='saida'?'Saída':'Pausa em minutos'} de ${esc(w.nome)}">`;
    let cfHtml='';const fl=[];if(cfDia[t]){const out=cfDia[t].filter(x=>x.obraId!==ob);if(out.length)cfHtml=`<div class="pres-cf" role="note"><span class="plc-cf" aria-hidden="true">!</span>Conflito: também em ${out.map(x=>esc((S.obras[x.obraId]||{}).codigo||'?')+' das '+esc(x.entrada||'?')+' às '+esc(x.saida||'?')).join(', ')}</div>`}if(!pl)fl.push(pill('Não planeado'));if(outra)fl.push(pill('Registado em '+((S.obras[pr.obraId]||{}).codigo||'outra obra'),'warn'));
    if(c.atraso)fl.push(pill('Atraso '+c.atraso+' min','warn'));if(c.aberta)fl.push(pill('Em obra','acc'));if(pr&&pr.lancado)fl.push(pill('Lançado nos custos'));if(!pr&&d<=hoje)fl.push(pill('Por registar','warn'));
    return`<tr${cfHtml?' class="tem-cf"':''}><td class="pres-nome"><strong>${esc(w.nome)}</strong><div class="muted" style="font-size:11px">${esc(w.categoria||'')}</div>${cfHtml}</td><td class="mono nw">${pl?esc((pl.entrada||'')+'–'+(pl.saida||'')):'—'}</td>
    <td><select id="${pid}-estado" data-ch="pres" data-k="estado" ${dk}${lock?' disabled':''} aria-label="Estado de ${esc(w.nome)}"><option value="">Por registar</option>${Object.entries(PRES_ST).map(([k,v])=>`<option value="${k}"${st===k?' selected':''}>${v[0]}</option>`).join('')}</select></td>
    <td>${inp('entrada','time','tm')}</td><td>${inp('saida','time','tm')}</td><td>${inp('pausa','number','n')}</td>
    <td class="r">${c.horas?hf(c.horas):'—'}${c.extra?`<div class="muted" style="font-size:11px">${hf(c.extra)} extra</div>`:''}</td>${vc?`<td class="r">${c.custo?eur(c.custo):'—'}</td>`:''}<td>${fl.join(' ')}</td></tr>`};
  let obs=Object.keys(G).sort((a,b)=>String((S.obras[a]||{}).codigo||'zz').localeCompare(String((S.obras[b]||{}).codigo||'zz')));if(fo)obs=obs.filter(o=>o===fo);
  const cards=obs.map(ob=>{const o=S.obras[ob],rs=Object.values(G[ob]).sort((a,b)=>String((S.trabalhadores[a.t]||{}).nome).localeCompare(String((S.trabalhadores[b.t]||{}).nome),'pt'));
    return`<div class="card"><div class="ch"><h3>${o?obLabel(o):'Sem obra atribuída'}</h3><div class="actions">${ed?btn('Marcar todos presentes','presTodos',{d,ob},'sm')+btn('+ Trabalhador','presAdd',{d,ob},'sm'):''}</div></div>
    <div class="tw"><table class="pt"><thead><tr><th>Trabalhador</th><th>Planeado</th><th>Estado</th><th>Entrada</th><th>Saída</th><th>Pausa (min)</th><th class="r">Horas</th>${vc?'<th class="r">Custo</th>':''}<th></th></tr></thead><tbody>${rs.map(r=>row(ob,r)).join('')}</tbody></table></div></div>`}).join('');
  const obOpts=list('obras').filter(o=>!o.arquivada).sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  return`<div class="toolbar">${btn('‹ Dia anterior','presDia',{n:-1},'sm')}<input type="date" id="pres-data" data-ch="presData" value="${d}" style="width:auto" aria-label="Dia"><strong>${DIAS[wd(d)]}${d===hoje?' · hoje':''}</strong>${btn('Dia seguinte ›','presDia',{n:1},'sm')}${d!==hoje?btn('Hoje','presDia',{n:0},'sm'):'<span class="btn sm reserva" aria-hidden="true">Hoje</span>'}
    <select id="pres-obra" data-ch="presObra" aria-label="Obra"><option value="">Todas as obras</option>${obOpts.map(o=>`<option value="${esc(o.id)}"${fo===o.id?' selected':''}>${esc(o.codigo+' · '+o.designacao)}</option>`).join('')}</select>${ed?btn('+ Trabalhador','presAdd',{d,ob:fo},'sm'):''}</div>
  <div class="kpis">${kpi('Trabalhadores planeados',String(planned.size),plural(afet,'afetação a obras','afetações a obras')+(afet>planned.size?' (há quem esteja em mais de uma obra)':''))}${kpi('Presentes',String(pres.length),cs.filter(c=>c.aberta).length+' ainda em obra','ok')}${kpi('Faltas',String(prsF.filter(p=>p.estado==='falta'||p.estado==='justificada').length),prsF.filter(p=>p.estado==='ferias'||p.estado==='baixa').length+' de férias ou de baixa',prsF.some(p=>p.estado==='falta')?'bad':'')}${kpi('Por registar',String(porReg),'planeados sem registo',porReg&&d<=hoje?'warn':'')}${kpi('Horas',hf(sum(cs,c=>c.horas)),hf(sum(cs,c=>c.extra))+' extra')}${vc?kpi('Custo do dia',eur(sum(cs,c=>c.custo)),'pelas horas registadas','hl'):''}</div>
  ${cards||`<div class="card">${empty('Sem planeamento para este dia','Planeie as equipas em Planeamento, ou acrescente aqui um trabalhador que esteve em obra.',(ed?btn('+ Trabalhador','presAdd',{d,ob:fo},'primary')+' ':'')+(can('plan')?'<a class="btn" href="#planeamento">Abrir planeamento</a>':''))}</div>`}
  <p class="muted" style="margin:0;font-size:12px">As horas contam da entrada à saída, menos a pausa. As que passam das horas por dia do trabalhador contam como extra${vc?', ao custo-hora extra da ficha (ou com agravamento de 25 % se estiver vazio)':''}. Um registo lançado nos custos da obra fica fechado.</p>`}
function periodo(){const m=ui.mapa||(ui.mapa={tipo:'semana',ref:today()});
  if(m.tipo==='mes'){const de=m.ref.slice(0,8)+'01',d=new Date(de+'T12:00:00');d.setMonth(d.getMonth()+1);d.setDate(0);return{de,ate:de.slice(0,8)+pad(d.getDate()),label:MESES[+de.slice(5,7)-1]+' de '+de.slice(0,4)}}
  const de=seg(m.ref),ate=addDays(de,6);return{de,ate,label:'Semana de '+fdm(de)+' a '+fdate(ate)}}
function mapaDados(){const{de,ate}=periodo(),fo=ui.presObra||'',eq=S.equipas[ui.mapaEq||''];
  return list('presencas').filter(p=>p.data>=de&&p.data<=ate&&(!fo||p.obraId===fo)&&(!eq||(eq.membros||[]).includes(p.trabalhadorId))).sort((a,b)=>a.data.localeCompare(b.data)||String((S.trabalhadores[a.trabalhadorId]||{}).nome).localeCompare(String((S.trabalhadores[b.trabalhadorId]||{}).nome),'pt'))}
function presMapa(){const{de,ate,label}=periodo(),m=ui.mapa,vc=verCustoMO(),fo=ui.presObra||'',eq=S.equipas[ui.mapaEq||''],hoje=today();
  const dias=[];for(let d=de;d<=ate;d=addDays(d,1))dias.push(d);
  const prs=mapaDados(),pls=list('planos').filter(p=>p.data>=de&&p.data<=ate&&(!fo||p.obraId===fo));
  const pm={},plm={},tset=new Set();prs.forEach(p=>{pm[presId(p.data,p.trabalhadorId)]=p;tset.add(p.trabalhadorId)});pls.forEach(p=>(p.trabalhadores||[]).forEach(t=>{plm[presId(p.data,t)]=p;tset.add(t)}));
  let ts=[...tset].map(id=>S.trabalhadores[id]).filter(Boolean);if(eq)ts=ts.filter(t=>(eq.membros||[]).includes(t.id));ts.sort((a,b)=>a.nome.localeCompare(b.nome,'pt'));
  const tot={dias:0,faltas:0,horas:0,extra:0,custo:0};
  const rows=ts.map(t=>{const r={dias:0,faltas:0,horas:0,extra:0,custo:0};
    const cells=dias.map(d=>{const p=pm[presId(d,t.id)],pl=plm[presId(d,t.id)],we=wd(d)===0||wd(d)===6;let x='',cls='',tip='';
      if(p){const c=presCalc(p),o=S.obras[p.obraId];tip=(o?o.codigo+' · ':'')+PRES_ST[p.estado][0]+(p.entrada?' · '+p.entrada+'–'+(p.saida||'…'):'')+(c.atraso?' · atraso de '+c.atraso+' min':'')+(p.notas?' · '+p.notas:'');
        if(p.estado==='presente'){r.dias++;r.horas+=c.horas;r.extra+=c.extra;r.custo+=c.custo;x=c.aberta?'…':hf(c.horas).replace(/h$/,'');cls=c.extra?'m-x':c.atraso?'m-a':'m-p'}
        else{x=PRES_ST[p.estado][2];cls=p.estado==='falta'?'m-f':p.estado==='justificada'?'m-j':'m-o';if(p.estado==='falta'||p.estado==='justificada')r.faltas++}}
      else if(pl&&d<hoje){x='?';cls='m-q';tip='Planeado em '+((S.obras[pl.obraId]||{}).codigo||'')+', sem registo'}
      else if(pl){x='·';cls='m-o';tip='Planeado em '+((S.obras[pl.obraId]||{}).codigo||'')}
      return`<td class="mc ${cls}${we?' we':''}${d===hoje?' hoje':''}"${tip?` title="${esc(tip)}"`:''}>${x}</td>`}).join('');
    Object.keys(tot).forEach(k=>tot[k]+=r[k]);
    return`<tr><td class="mn"><strong>${esc(t.nome)}</strong><div class="muted" style="font-size:11px">${esc(t.categoria||'')}</div></td><td class="r mt">${r.dias}</td><td class="r mt ${r.faltas?'neg':''}">${r.faltas}</td><td class="r mt">${hf(r.horas)}</td><td class="r mt">${r.extra?hf(r.extra):'—'}</td>${vc?`<td class="r mt">${eur(r.custo)}</td>`:''}${cells}</tr>`}).join('');
  const O={};list('presencas').filter(p=>p.data>=de&&p.data<=ate&&p.estado==='presente'&&(!fo||p.obraId===fo)).forEach(p=>{const c=presCalc(p),o=O[p.obraId||'']=O[p.obraId||'']||{pd:0,h:0,x:0,c:0,l:0,n:0};o.pd++;o.h+=c.horas;o.x+=c.extra;o.c+=c.custo;if(p.lancado)o.l+=c.custo;else if(c.custo>0)o.n++});
  const lanc=can('custos',2);
  const obRows=Object.entries(O).map(([id,o])=>{const ob=S.obras[id],por=o.c-o.l;return`<tr><td>${ob?obLabel(ob):'Sem obra'}</td><td class="r">${o.pd}</td><td class="r">${hf(o.h)}</td><td class="r">${o.x?hf(o.x):'—'}</td><td class="r">${eur(o.c)}</td><td class="r">${eur(o.l)}</td><td class="r ${por>0.004?'':'muted'}">${eur(por)}</td><td class="r">${lanc&&ob&&por>0.004?btn('Lançar nos custos','presLancar',{ob:id,de,ate},'sm primary'):''}</td></tr>`}).join('');
  const det=prs.map(p=>{const c=presCalc(p),w=S.trabalhadores[p.trabalhadorId]||{},o=S.obras[p.obraId];return`<tr><td>${DIAS[wd(p.data)]} ${fdate(p.data)}</td><td>${esc(w.nome||'?')}</td><td class="mono">${esc(o?o.codigo:'—')}</td><td>${pill(PRES_ST[p.estado][0],PRES_ST[p.estado][1])}${c.atraso?' '+pill('Atraso '+c.atraso+' min','warn'):''}</td><td class="mono">${esc(p.entrada||'—')}</td><td class="mono">${esc(p.saida||(c.aberta?'em obra':'—'))}</td><td class="r">${p.estado==='presente'?esc(String(num(p.pausa)))+' min':'—'}</td><td class="r">${c.horas?hf(c.horas):'—'}</td><td class="r">${c.extra?hf(c.extra):'—'}</td>${vc?`<td class="r">${c.custo?eur(c.custo):'—'}</td>`:''}<td>${esc(p.notas||'')}</td></tr>`}).join('');
  const obOpts=list('obras').filter(o=>!o.arquivada).sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  return`<div class="toolbar"><div class="chips"><button type="button" class="chip${m.tipo==='semana'?' on':''}" data-act="mapaTipo" data-t="semana">Semana</button><button type="button" class="chip${m.tipo==='mes'?' on':''}" data-act="mapaTipo" data-t="mes">Mês</button></div>
    ${btn('‹ Anterior','mapaNav',{n:-1},'sm')}<strong>${esc(label)}</strong>${btn('Seguinte ›','mapaNav',{n:1},'sm')}${btn('Atual','mapaNav',{n:0},'sm')}
    <select id="mapa-obra" data-ch="presObra" aria-label="Obra (o mesmo filtro do Registo do dia)" title="O filtro de obra é o mesmo no Registo do dia e no Mapa"><option value="">Todas as obras</option>${obOpts.map(o=>`<option value="${esc(o.id)}"${fo===o.id?' selected':''}>${esc(o.codigo+' · '+o.designacao)}</option>`).join('')}</select>
    <select id="mapa-eq" data-ch="mapaEq" aria-label="Equipa"><option value="">Todas as equipas</option>${list('equipas').map(e=>`<option value="${esc(e.id)}"${ui.mapaEq===e.id?' selected':''}>${esc(e.nome)}</option>`).join('')}</select></div>
  <div class="kpis">${kpi('Pessoas-dia',String(tot.dias),plural(ts.length,'trabalhador','trabalhadores'))}${kpi('Faltas',String(tot.faltas),'faltas e faltas justificadas',tot.faltas?'bad':'')}${kpi('Horas',hf(tot.horas),hf(tot.extra)+' extra')}${vc?kpi('Custo da mão de obra',eur(tot.custo),'pelas horas registadas','hl'):''}</div>
  <div class="card"><div class="ch"><h3>Mapa de presenças</h3><div class="legend"><span><b class="m-p">8</b> horas</span><span><b class="m-x">9h30</b> com extra</span><span><b class="m-a">8</b> com atraso</span><span><b>…</b> em obra</span><span><b class="m-f">F</b> faltou</span><span><b class="m-j">FJ</b> justificada</span><span><b class="m-o">Fé</b> férias</span><span><b class="m-o">B</b> baixa</span><span><b class="m-q">?</b> sem registo</span><span><b class="m-o">·</b> planeado</span></div></div>
  ${ts.length?`${dias.length>7?'<p class="muted dica-scroll">Os totais estão ao lado do nome. Deslize a tabela para o lado para ver todos os dias.</p>':''}<div class="tw tw-scroll"><table class="mapa"><thead><tr><th class="mn">Trabalhador</th><th class="r mt">Dias</th><th class="r mt">Faltas</th><th class="r mt">Horas</th><th class="r mt">Extra</th>${vc?'<th class="r mt">Custo</th>':''}${dias.map(d=>`<th class="mc${wd(d)===0||wd(d)===6?' we':''}${d===hoje?' hoje':''}">${DIAS[wd(d)].slice(0,1)}<br>${d.slice(8)}</th>`).join('')}</tr></thead><tbody>${rows}
    <tr class="tot"><td class="mn">Total</td><td class="r mt">${tot.dias}</td><td class="r mt">${tot.faltas}</td><td class="r mt">${hf(tot.horas)}</td><td class="r mt">${tot.extra?hf(tot.extra):'—'}</td>${vc?`<td class="r mt">${eur(tot.custo)}</td>`:''}${dias.map(()=>'<td></td>').join('')}</tr></tbody></table></div>`:empty('Sem presenças neste período','Registe as presenças no separador Registo do dia.')}</div>
  ${vc&&obRows?`<div class="card"><div class="ch"><h3>Custo da mão de obra por obra</h3><span class="muted">Todas as equipas</span></div><div class="tw"><table><thead><tr><th>Obra</th><th class="r">Pessoas-dia</th><th class="r">Horas</th><th class="r">Extra</th><th class="r">Custo</th><th class="r">Já lançado</th><th class="r">Por lançar</th><th></th></tr></thead><tbody>${obRows}</tbody></table></div><div class="cb muted" style="font-size:12px">"Lançar nos custos" cria um custo na obra com o valor das presenças ainda não lançadas, e esses registos ficam fechados.</div></div>`:''}
  ${det?`<div class="card"><details class="cb"><summary>Entradas e saídas, registo a registo (${prs.length})</summary><div class="tw"><table><thead><tr><th>Dia</th><th>Trabalhador</th><th>Obra</th><th>Estado</th><th>Entrada</th><th>Saída</th><th class="r">Pausa</th><th class="r">Horas</th><th class="r">Extra</th>${vc?'<th class="r">Custo</th>':''}<th>Notas</th></tr></thead><tbody>${det}</tbody></table></div></details></div>`:''}`}
function presCsvTxt(){const vc=verCustoMO(),q=s=>'"'+String(s??'').replace(/"/g,'""')+'"',n=v=>round2(v).toFixed(2).replace('.',',');
  return[['data','dia','trabalhador','categoria','obra','estado','entrada','saida','pausa_min','horas','horas_extra','atraso_min'].concat(vc?['custo']:[],['notas']).join(';')].concat(mapaDados().map(p=>{const c=presCalc(p),w=S.trabalhadores[p.trabalhadorId]||{},o=S.obras[p.obraId]||{};
    return[p.data,DIAS[wd(p.data)],q(w.nome),q(w.categoria),q(o.codigo),q(PRES_ST[p.estado][0]),p.entrada||'',p.saida||'',p.estado==='presente'?num(p.pausa):'',n(c.horas),n(c.extra),c.atraso||''].concat(vc?[n(c.custo)]:[],[q(p.notas)]).join(';')})).join('\r\n')}
function presAddForm(d,ob){const ja=new Set(list('presencas').filter(p=>p.data===d).map(p=>p.trabalhadorId)),ts=trabOpts().filter(([id])=>!ja.has(id));
  if(!ts.length){toast('Todos os trabalhadores já têm registo neste dia.');return}
  const obs=[['','— Sem obra —']].concat(list('obras').filter(o=>!o.arquivada).map(o=>[o.id,o.codigo+' · '+o.designacao]));
  openForm({title:'Registar trabalhador em '+fdate(d),values:{trabalhadorId:ts[0][0],obraId:ob||'',estado:'presente',entrada:'08:00',saida:d<today()?'17:00':'',pausa:60},
    fields:[{k:'trabalhadorId',l:'Trabalhador',t:'select',o:ts,req:1},{k:'obraId',l:'Obra',t:'select',o:obs},{k:'estado',l:'Estado',t:'select',o:Object.entries(PRES_ST).map(([k,v])=>[k,v[0]])},{k:'entrada',l:'Entrada',t:'time'},{k:'saida',l:'Saída',t:'time'},{k:'pausa',l:'Pausa (minutos)',t:'number'},{k:'notas',l:'Notas',full:1}],
    validate:v=>v.estado==='presente'&&hm(v.saida)!=null&&hm(v.entrada)!=null&&hm(v.saida)<=hm(v.entrada)?'A hora de saída tem de ser depois da entrada.':'',
    onSave:v=>{const id=presId(d,v.trabalhadorId),o=Object.assign({id,data:d},v);if(o.estado!=='presente'){o.entrada='';o.saida=''}put('presencas',id,o)}})}
function custoMO(ob,de,ate){return list('presencas').filter(p=>p.obraId===ob&&p.data>=de&&p.data<=ate&&p.estado==='presente'&&!p.lancado).map(p=>[p,presCalc(p)]).filter(([,c])=>c.custo>0)}

/* ---------- TOConline ---------- */
let tocEstado=null;
function tocCarregar(){if(!sb||!empId)return;sb.rpc('toconline_estado',{p_empresa:empId}).then(r=>{if(!r.error){tocEstado=r.data;render()}})}
const tocPode=()=>!!sb&&tocEstado&&tocEstado.ligado&&tocEstado.pode_emitir;
async function tocChamar(caminho,corpo){const s=await sb.auth.getSession();const t=s.data&&s.data.session&&s.data.session.access_token;
  const r=await fetch(LPJ_CLOUD.url.replace(/\/$/,'')+'/functions/v1/toconline'+caminho,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t,apikey:LPJ_CLOUD.anonKey},body:JSON.stringify(Object.assign({empresa:empId},corpo||{}))});
  const j=await r.json().catch(()=>({erro:'Resposta inválida do servidor ('+r.status+').'}));if(!r.ok||j.erro)throw new Error(j.erro||('Erro '+r.status));return j}
function tocFatura(a){const f=fatRow(a);return{numeroAuto:a.numero,obraCodigo:f.ob.codigo||'',obraDesignacao:f.ob.designacao||'',clienteNome:f.cli.nome||'',clienteNif:f.cli.nif||'',clienteEmail:f.cli.email||'',valor:Math.round(f.v*100)/100,ivaPct:f.iva,retencaoGarantiaPct:num(a.retencaoPct)}}
