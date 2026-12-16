'use strict';
/* ---------- Beta: projetos, honorários, despesas, contas com o Estado e licenciamento ---------- */
const PROJ_ST={proposta:'Proposta',adjudicado:'Adjudicado','em-curso':'Em curso',concluido:'Concluído',cancelado:'Cancelado'};
const PCLS={adjudicado:'acc','em-curso':'ok',cancelado:'bad'};
const FASE_ST={prevista:['Por faturar',''],faturada:['Faturada','acc'],recebida:['Recebida','ok']};
const GRUPOS={lic:'Licenciamento',exe:'Projeto de execução',acomp:'Acompanhamento de obra',srv:'Outros serviços'};
const TIPOS_PROJ=['Licenciamento — obra nova','Licenciamento — ampliação ou alteração','Legalização de obras já executadas','Comunicação prévia — obras de edificação','Pedido de informação prévia','Utilização ou alteração de uso','Outro'];
const FASES_EXE=[['4. Aprovação do projeto – início do projeto de execução',30],['5. Execução e definição de pormenores e materiais',25],['6. Medições e processo de concurso',12],['7. Gestão e acompanhamento de obra',30],['8. Conclusão legal e pedido de licença de utilização',3]];
const CATS_D=['Comunicações','Software e equipamento','Material e impressão','Subcontratados','Seguros e quotas','Deslocações','Formação','Outras'];
const PARAMS=[['terreno','Área do terreno','m²'],['implantacao','Área de implantação','m²'],['abc','Área bruta de construção','m²'],['impermeab','Área de impermeabilização','m²'],['pisosAcima','Pisos acima do solo','n.º'],['pisosAbaixo','Pisos abaixo do solo','n.º'],['altura','Altura da fachada (cércea)','m'],['fogos','Fogos ou frações','n.º'],['estac','Lugares de estacionamento','n.º']];
const DOCS=[['memoria','Memória descritiva e justificativa','ia'],['acess','Memória de acessibilidade','ia'],['termo','Termo de responsabilidade do autor do projeto','ia'],['quadro','Quadro sinótico','auto'],['estimativa','Estimativa orçamental','auto'],['calend','Calendarização da obra','auto']];
const ativ=()=>(PERFIS[perfil]&&PERFIS[perfil].ativ)||cfg().atividade||'ambos';
const NAV_OBRA=['painel','mensagens','obras','aprovacoes','avisos','planeamento','presencas','faturacao','faturas','resultados','precos','fornecedores','subempreiteiros','trabalhadores','equipas'];
const NAV_PROJ=['projetos','licenciamento','colaboradores'];
function navOn(h){const a=ativ();if(a==='obra')return!NAV_PROJ.includes(h);if(a==='projeto')return!NAV_OBRA.includes(h);return true}
const yearOf=d=>String(d||'').slice(0,4);
const triOf=d=>{const m=num(String(d||'').slice(5,7));return m?Math.ceil(m/3):0};

/* cálculos dos honorários */
const projFases=p=>list('fases').filter(f=>f.projetoId===p.id).sort((a,b)=>(Object.keys(GRUPOS).indexOf(a.grupo)-Object.keys(GRUPOS).indexOf(b.grupo))||(num(a.ordem)-num(b.ordem))||String(a.nome).localeCompare(String(b.nome),'pt'));
const fasePartes=f=>list('partes').filter(x=>x.faseId===f.id);
function obraValor(ob){if(!ob)return 0;try{return obraCalc(ob).adjud}catch(e){return 0}}
const projIva=p=>blank(p&&p.iva)?num(cfg().iva):num(p.iva);
function faseValor(f,p){p=p||S.projetos[f.projetoId]||{};if(f.estado!=='prevista'&&!blank(f.valorFixado))return num(f.valorFixado);
  if(f.grupo==='acomp'){const ob=S.obras[p.obraId];return ob&&!blank(f.pct)?round2(obraValor(ob)*num(f.pct)/100):num(f.valor)}
  return blank(f.pct)?num(f.valor):round2(num(p.valor)*num(f.pct)/100)}
const faseIva=(f,p)=>f.ivaReg==='isento'||f.ivaReg==='fora'?0:projIva(p||S.projetos[f.projetoId]);
function parteValor(x){const f=S.fases[x.faseId];if(!f)return num(x.valor);return blank(x.pct)?num(x.valor):round2(faseValor(f)*num(x.pct)/100)}
const parteNome=x=>(S.colaboradores[x.colabId]||{}).nome||x.nome||'Colaborador';
const parteIva=x=>{const c=S.colaboradores[x.colabId];return c&&!blank(c.ivaPct)?num(c.ivaPct):0};
function projCalc(p){const fs=projFases(p),ps=list('partes').filter(x=>x.projetoId===p.id);
  const contratado=sum(fs,f=>faseValor(f,p)),recebido=sum(fs.filter(f=>f.estado==='recebida'),f=>faseValor(f,p)),faturado=sum(fs.filter(f=>f.estado==='faturada'),f=>faseValor(f,p));
  const partes=sum(ps,parteValor),pagas=sum(ps.filter(x=>x.pagoEm),parteValor);
  const acompSemObra=fs.some(f=>f.grupo==='acomp'&&!S.obras[p.obraId]&&blank(f.valor));
  return{fs,contratado,recebido,faturado,porReceber:contratado-recebido,partes,pagas,aPagar:partes-pagas,ganho:recebido-pagas,acompSemObra}}
const projDaObra=ob=>list('projetos').find(p=>p.obraId===ob.id);

/* lista de projetos */
function vProjetos(){if(!can('proj'))return noAccess();const flt=ui.projF||'ativos';
  const all=list('projetos').sort((a,b)=>String(b.criado||'').localeCompare(String(a.criado||''))||String(a.nome).localeCompare(String(b.nome),'pt'));
  const ps=all.filter(p=>flt==='todos'?true:flt==='ativos'?!['cancelado','concluido'].includes(p.estado):p.estado===flt),cs=ps.map(p=>[p,projCalc(p)]);
  const T=k=>sum(cs,x=>x[1][k]);
  const pess={};list('partes').forEach(x=>{const p=S.projetos[x.projetoId];if(!p)return;const k=x.colabId||('n:'+(x.nome||''));const o=pess[k]=pess[k]||{nome:parteNome(x),tot:0,pago:0};const v=parteValor(x);o.tot+=v;if(x.pagoEm)o.pago+=v});
  const prox=list('fases').filter(f=>f.estado!=='recebida'&&S.projetos[f.projetoId]&&!['cancelado'].includes(S.projetos[f.projetoId].estado)).sort((a,b)=>(a.estado==='faturada'?0:1)-(b.estado==='faturada'?0:1)||String(a.dataFatura||'').localeCompare(String(b.dataFatura||''))).slice(0,8);
  const acts=(all.length&&can('proj')?btn('Descarregar Excel','projXlsx'):'')+(sampleCap&&can('proj',2)?`<label class="btn" for="lp-prop">Ler proposta de honorários</label><input type="file" id="lp-prop" data-ch="lerProp" accept="application/pdf,image/*" style="position:absolute;opacity:0;width:1px;height:1px">`:'')+(can('proj',2)?btn('+ Projeto','newProj',{},'primary'):'');
  if(!all.length)return`<div class="wrap">${head('Projeto','Projetos e honorários',acts)}<div class="card">${empty('Ainda não há projetos','Registe cada projeto com as fases de honorários: licenciamento, execução, acompanhamento de obra e outros serviços. Depois marque o que foi faturado, recebido e pago a cada colaborador.',can('proj',2)?btn('+ Projeto','newProj',{},'primary'):'')}</div></div>`;
  return`<div class="wrap">${head(ps.length+' projeto(s)','Projetos e honorários',acts)}
  <div class="kpis">${kpi('Contratado',eur(T('contratado')),'honorários sem IVA','hl')}${kpi('Recebido',eur(T('recebido')),T('contratado')?nf(T('recebido')/T('contratado')*100,0)+' % do contratado':'—')}${kpi('Por receber',eur(T('porReceber')),eur(T('faturado'))+' já faturados')}${kpi('A pagar a colaboradores',eur(T('aPagar')),eur(T('pagas'))+' já pagos')}</div>
  <div class="card"><div class="ch"><h3>Projetos</h3><select id="projF" data-ch="projF" aria-label="Filtrar projetos" style="width:auto"><option value="ativos"${flt==='ativos'?' selected':''}>Em curso e propostas</option><option value="todos"${flt==='todos'?' selected':''}>Todos</option>${Object.entries(PROJ_ST).map(([k,l])=>`<option value="${k}"${flt===k?' selected':''}>${l}</option>`).join('')}</select></div>
  <div class="tw"><table><thead><tr><th>Projeto</th><th>Tipo</th><th>Estado</th><th class="r">Contratado</th><th class="r">Recebido</th><th class="r">Por receber</th><th>Obra</th></tr></thead><tbody>${cs.length?cs.map(([p,c])=>{const ob=S.obras[p.obraId];return`<tr class="click" data-act="go" data-h="projeto-${esc(p.id)}"><td><strong>${esc(p.nome)}</strong>${p.referencia?` <span class="mono muted">${esc(p.referencia)}</span>`:''}<div class="muted" style="font-size:11.5px">${esc((S.clientes[p.clienteId]||{}).nome||'Sem cliente associado')}</div></td><td>${esc(p.tipo||'—')}</td><td>${pill(PROJ_ST[p.estado]||p.estado,PCLS[p.estado]||'')}</td><td class="r">${eur(c.contratado)}</td><td class="r">${eur(c.recebido)}</td><td class="r">${eur(c.porReceber)}</td><td>${ob?`<span class="mono">${esc(ob.codigo)}</span>`:'—'}</td></tr>`}).join(''):`<tr><td colspan="7" class="muted">Nenhum projeto com este filtro.</td></tr>`}</tbody></table></div></div>
  <div class="grid2" style="align-items:start">
  <div class="card"><div class="ch"><h3>Próximas fases a faturar e receber</h3></div>${prox.length?`<div class="tw"><table><tbody>${prox.map(f=>{const p=S.projetos[f.projetoId];return`<tr class="click" data-act="go" data-h="projeto-${esc(p.id)}"><td>${esc(f.nome)}<div class="muted" style="font-size:11.5px">${esc(p.nome)}</div></td><td>${pill(FASE_ST[f.estado][0],FASE_ST[f.estado][1])}</td><td class="r">${eur(faseValor(f,p))}</td></tr>`}).join('')}</tbody></table></div>`:`<div class="cb muted">Não há fases por faturar ou por receber.</div>`}</div>
  <div class="card"><div class="ch"><h3>Pagamentos a colaboradores</h3></div>${Object.keys(pess).length?`<div class="tw"><table><thead><tr><th>Colaborador</th><th class="r">Total</th><th class="r">Pago</th><th class="r">Por pagar</th></tr></thead><tbody>${Object.values(pess).sort((a,b)=>a.nome.localeCompare(b.nome,'pt')).map(o=>`<tr><td>${esc(o.nome)}</td><td class="r">${eur(o.tot)}</td><td class="r">${eur(o.pago)}</td><td class="r">${eur(o.tot-o.pago)}</td></tr>`).join('')}</tbody></table></div>`:`<div class="cb muted">Ainda não há partes de honorários atribuídas a colaboradores.</div>`}</div></div></div>`}

/* ficha do projeto */
function vProjeto(id){const p=S.projetos[id];if(!can('proj'))return noAccess();
  if(!p)return`<div class="wrap">${empty('Projeto não encontrado','Este projeto já não existe ou o endereço está errado.','<a class="btn" href="#projetos">Ver projetos</a>')}</div>`;
  const c=projCalc(p),cli=S.clientes[p.clienteId],ed=can('proj',2),tabs=[['hon','Honorários'],['lic','Licenciamento'],['pessoas','Pessoas'],['dados','Dados']];
  let tab=(ui.ptab||{})[id]||'hon';if(!tabs.some(t=>t[0]===tab))tab='hon';
  const body={hon:tabHon,lic:tabLic,pessoas:p=>`<div id="rx-pessoas" data-ref="${esc(p.id)}"></div>`,dados:tabPDados}[tab](p,c);
  return`<div class="wrap"><div><a href="#projetos">← Projetos</a></div>
  <div class="phead"><div><div class="eyebrow">${p.referencia?esc(p.referencia)+' · ':''}${esc(cli?cli.nome:'Sem cliente associado')}</div><h1>${esc(p.nome)}</h1></div>
  <div class="actions">${ed?`<select id="proj-estado" data-ch="projEstado" data-id="${esc(id)}" aria-label="Estado do projeto" style="width:auto">${Object.entries(PROJ_ST).map(([k,l])=>`<option value="${k}"${p.estado===k?' selected':''}>${l}</option>`).join('')}</select>`+btn('Editar dados','editProj',{id}):pill(PROJ_ST[p.estado]||'',PCLS[p.estado]||'')}</div></div>
  <div class="kpis">${kpi('Contratado',eur(c.contratado),'honorários sem IVA','hl')}${kpi('Recebido',eur(c.recebido),c.contratado?nf(c.recebido/c.contratado*100,0)+' % do contratado':'—')}${kpi('Por receber',eur(c.porReceber),eur(c.faturado)+' já faturados')}${kpi('Colaboradores',eur(c.aPagar),'por pagar · '+eur(c.pagas)+' pagos')}${kpi('Ganho até agora',eur(c.ganho),'recebido menos o pago a colaboradores')}</div>
  <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" class="tab${k===tab?' on':''}" aria-selected="${k===tab}" data-act="pTabSel" data-id="${esc(id)}" data-t="${k}">${l}</button>`).join('')}</div>${body}</div>`}

function tabHon(p,c){const ed=can('proj',2),ob=S.obras[p.obraId],iv=projIva(p);
  const obCard=`<div class="card"><div class="cb toolbar" style="justify-content:space-between">${ob?`<span>Obra ligada: <a href="#obra-${esc(ob.id)}"><span class="mono">${esc(ob.codigo)}</span> ${esc(ob.designacao)}</a> · valor da obra ${eur(obraValor(ob))} sem IVA</span>`:`<span class="muted">Este projeto ainda não está ligado a uma obra. Quando a obra existir, o acompanhamento em % calcula-se a partir do valor dela.</span>`}<span>${ed?(ob?btn('Mudar obra','projObra',{id:p.id},'sm'):btn('Ligar a uma obra','projObra',{id:p.id},'sm')+btn('Criar obra a partir do projeto','projCriaObra',{id:p.id},'sm')):''}</span></div></div>`;
  const tools=ed?`<div class="toolbar" style="margin:0 0 10px">${btn('+ Fase','newFase',{p:p.id},'primary')}${btn('+ Fases de execução (modelo)','faseModelo',{p:p.id})}${btn('+ Acompanhamento de obra (% da obra)','faseAcomp',{p:p.id})}</div>`:'';
  if(!c.fs.length)return obCard+tools+`<div class="card">${empty('Sem fases de honorários','Acrescente as fases da proposta: cada uma com uma percentagem do valor total ou um valor fixo.')}</div>`;
  const rows=Object.keys(GRUPOS).map(g=>{const fs=c.fs.filter(f=>(f.grupo||'lic')===g);if(!fs.length)return'';
    return`<tr class="grp"><td colspan="7"><strong>${GRUPOS[g]}</strong> · ${eur(sum(fs,f=>faseValor(f,p)))}</td></tr>`+fs.map(f=>{const v=faseValor(f,p),ps=fasePartes(f),fi=faseIva(f,p);
      const pend=f.grupo==='acomp'&&!ob&&blank(f.valor);
      const st=f.estado==='recebida'?'Recebida em '+fdate(f.dataRecebido):f.estado==='faturada'?'Fatura '+(f.faturaNum||'')+(f.dataFatura?' de '+fdate(f.dataFatura):''):'';
      return`<tr><td>${esc(f.nome)}${f.nota?`<div class="muted" style="font-size:11.5px">${esc(f.nota)}</div>`:''}${ps.length?`<div style="margin-top:4px">${ps.map(x=>`<button type="button" class="chipb${x.pagoEm?' ok':''}" data-act="editParte" data-id="${esc(x.id)}" ${ed?'':'disabled'}>${esc(parteNome(x))} · ${eur(parteValor(x))} · ${x.pagoEm?'pago':'por pagar'}</button>`).join(' ')}</div>`:''}</td>
      <td class="r">${blank(f.pct)?'—':nf(f.pct,1)+' %'+(f.grupo==='acomp'?'<div class="muted" style="font-size:11px">da obra</div>':'')}</td><td class="r">${pend?'<span class="muted">à espera da obra</span>':eur(v)}</td><td class="r">${pend?'—':eur(v*(1+fi/100))}${f.ivaReg==='isento'?'<div class="muted" style="font-size:11px">isenta</div>':f.ivaReg==='fora'?'<div class="muted" style="font-size:11px">faturada por outra pessoa</div>':''}</td>
      <td>${pill(FASE_ST[f.estado||'prevista'][0],FASE_ST[f.estado||'prevista'][1])}${st?`<div class="muted" style="font-size:11.5px">${esc(st)}</div>`:''}</td>
      <td class="r" style="white-space:nowrap">${ed?(f.estado==='prevista'?btn('Faturar','faseFat',{id:f.id},'sm'):'')+(f.estado!=='recebida'?btn('Recebida','faseRec',{id:f.id},'sm'):'')+btn('+ Parte','newParte',{f:f.id},'sm')+btn('Editar','editFase',{id:f.id},'sm'):''}</td></tr>`}).join('')}).join('');
  return obCard+tools+`<div class="card"><div class="tw"><table><thead><tr><th>Fase</th><th class="r">%</th><th class="r">Sem IVA</th><th class="r">Com IVA (${nf(iv,0)} %)</th><th>Estado</th><th></th></tr></thead><tbody>${rows}
  <tr class="tot"><td>Total</td><td></td><td class="r">${eur(c.contratado)}</td><td class="r">${eur(sum(c.fs,f=>faseValor(f,p)*(1+faseIva(f,p)/100)))}</td><td colspan="2"></td></tr></tbody></table></div>
  ${c.acompSemObra?`<div class="cb note" style="margin:0">O acompanhamento de obra fica fora do total até o projeto estar ligado a uma obra com valor, ou até lhe dar um valor fixo.</div>`:''}</div>`}

function tabPDados(p){const cli=S.clientes[p.clienteId],ob=S.obras[p.obraId];
  const r=(l,v)=>`<div class="kvr"><span class="muted">${esc(l)}</span><span>${esc(v||'—')}</span></div>`;
  return`<div class="card"><div class="cb"><div class="grid2">${r('Nome',p.nome)}${r('Referência',p.referencia)}${r('Cliente',cli&&cli.nome)}${r('Tipo de projeto',p.tipo)}${r('Câmara Municipal',p.camara)}${r('Local da obra',[p.morada,p.localidade].filter(Boolean).join(', '))}${r('Valor total dos honorários (sem IVA)',blank(p.valor)?'':eur(p.valor))}${r('IVA',nf(projIva(p),0)+' %')}${r('Data da proposta',p.dataProposta?fdate(p.dataProposta):'')}${r('Obra ligada',ob?ob.codigo+' · '+ob.designacao:'')}</div>${p.notas?`<p style="white-space:pre-wrap">${esc(p.notas)}</p>`:''}</div></div>`}

function projForm(id,pre,info,fases){const C=cfg(),p=id?S.projetos[id]:Object.assign({id:uid(),estado:'proposta',iva:C.iva,criado:today()},pre||{});
  const cl=[['','— Sem cliente associado —']].concat(list('clientes').filter(c=>c.ativo!==false||c.id===p.clienteId).map(c=>[c.id,c.nome]));
  const obs=[['','— Sem obra —']].concat(list('obras').filter(o=>!o.arquivada||o.id===p.obraId).map(o=>[o.id,o.codigo+' · '+o.designacao]));
  openForm({title:id?'Editar projeto':'Novo projeto',wide:1,saveLabel:id?'Guardar':'Criar projeto',values:p,introHtml:info||'',fields:[
    {t:'head',l:'Projeto'},{k:'nome',l:'Nome do projeto',req:1},{k:'referencia',l:'Referência',ph:'ex.: P009'},{k:'clienteId',l:'Cliente',t:'select',o:cl,hint:p.clienteNome&&!p.clienteId?'Na proposta: '+p.clienteNome+'. Crie o cliente em Clientes se ainda não existir.':''},{k:'tipo',l:'Tipo de projeto',t:'select',o:[['','—']].concat(TIPOS_PROJ)},{k:'estado',l:'Estado',t:'select',o:Object.entries(PROJ_ST)},{k:'dataProposta',l:'Data da proposta',t:'date'},
    {t:'head',l:'Local e câmara'},{k:'camara',l:'Câmara Municipal'},{k:'morada',l:'Local da obra (morada)',full:1},{k:'localidade',l:'Localidade'},
    {t:'head',l:'Honorários'},{k:'valor',l:'Valor total dos honorários, sem IVA (€)',t:'number',hint:'As fases em percentagem calculam-se sobre este valor.'},{k:'iva',l:'IVA (%)',t:'number'},{k:'obraId',l:'Obra ligada',t:'select',o:obs,hint:'Serve para calcular o acompanhamento de obra em % do valor da obra.'},{k:'notas',l:'Notas',t:'textarea'}],
    onSave:v=>{const o=Object.assign({},p,v);delete o.clienteNome;put('projetos',o.id,o);
      (fases||[]).forEach((f,i)=>{const fid=uid();put('fases',fid,Object.assign({id:fid,projetoId:o.id,estado:'prevista',ordem:i+1},f))});
      if(!id)location.hash='#projeto-'+o.id}})}

function faseForm(pid,id,pre){const p=S.projetos[pid]||{},f=id?S.fases[id]:Object.assign({id:uid(),projetoId:pid,grupo:'lic',estado:'prevista',ordem:projFases(p).length+1},pre||{});
  openForm({title:id?'Fase de honorários':'Nova fase de honorários',wide:1,values:f,intro:'Use a percentagem para calcular a fase sobre o valor total dos honorários (ou, no acompanhamento de obra, sobre o valor da obra). Use o valor fixo quando a proposta indica um valor.',fields:[
    {k:'grupo',l:'Grupo',t:'select',o:Object.entries(GRUPOS)},{k:'nome',l:'Fase',req:1,full:1},{k:'pct',l:'Percentagem (%)',t:'number'},{k:'valor',l:'Ou valor fixo sem IVA (€)',t:'number'},
    {k:'ivaReg',l:'IVA desta fase',t:'select',o:[['','Com IVA'],['isento','Isenta de IVA'],['fora','Faturada por outra pessoa']],hint:'"Faturada por outra pessoa" fica fora das contas com o Estado.'},{k:'estado',l:'Estado',t:'select',o:Object.entries(FASE_ST).map(([k,v])=>[k,v[0]])},
    {k:'faturaNum',l:'N.º da fatura'},{k:'dataFatura',l:'Data da fatura',t:'date'},{k:'dataRecebido',l:'Recebida em',t:'date'},{k:'ordem',l:'Ordem',t:'number'},{k:'nota',l:'Nota',full:1}],
    validate:v=>blank(v.pct)&&blank(v.valor)&&v.grupo!=='acomp'?'Indique a percentagem ou o valor fixo.':v.estado==='recebida'&&!v.dataRecebido?'Indique a data em que recebeu.':'',
    onSave:v=>{const o=Object.assign({},f,v);if(o.estado!=='prevista'&&blank(o.valorFixado))o.valorFixado=faseValor(Object.assign({},o,{estado:'prevista'}),p);if(o.estado==='prevista')delete o.valorFixado;put('fases',o.id,o)},
    onDelete:id?()=>{fasePartes(f).forEach(x=>del('partes',x.id));del('fases',f.id)}:null})}

function parteForm(fid,id){const f=S.fases[fid]||S.fases[(S.partes[id]||{}).faseId],x=id?S.partes[id]:{id:uid(),faseId:f.id,projetoId:f.projetoId};
  const cs=[['','— Escolher —']].concat(list('colaboradores').filter(c=>c.ativo!==false||c.id===x.colabId).sort((a,b)=>a.nome.localeCompare(b.nome,'pt')).map(c=>[c.id,c.nome]));
  if(!id&&cs.length===2){x.colabId=cs[1][0]}const cc=S.colaboradores[x.colabId];if(!id&&cc&&!blank(cc.pctPadrao))x.pct=cc.pctPadrao;
  openForm({title:(id?'Parte de ':'Nova parte de ')+(f?f.nome:'honorários'),values:x,intro:'A parte de um colaborador nesta fase: em percentagem do valor da fase ou em valor fixo. Quando a pagar, indique a data.',fields:[
    {k:'colabId',l:'Colaborador',t:'select',o:cs,hint:cs.length<2?'Registe primeiro o colaborador em Registos › Colaboradores.':''},{k:'nome',l:'Ou nome (sem registo)'},{k:'pct',l:'Percentagem da fase (%)',t:'number'},{k:'valor',l:'Ou valor fixo (€)',t:'number'},{k:'pagoEm',l:'Pago em',t:'date'},{k:'nota',l:'Nota',full:1}],
    validate:v=>!v.colabId&&!v.nome?'Escolha o colaborador ou escreva o nome.':blank(v.pct)&&blank(v.valor)?'Indique a percentagem ou o valor.':'',
    onSave:v=>put('partes',x.id,Object.assign({},x,v)),onDelete:id?()=>del('partes',x.id):null})}

function obraDoProjeto(pid){const p=S.projetos[pid],C=cfg();
  openForm({title:'Criar obra a partir do projeto',values:{codigo:'',designacao:p.nome},intro:'A obra fica com o cliente e o local do projeto, no estado Proposta, e ligada a este projeto.',fields:[{k:'codigo',l:'Código da obra',req:1,hint:'Referência interna, ex.: OB-2027-001'},{k:'designacao',l:'Designação',req:1,full:1}],
    onSave:v=>{const id=uid();put('obras',id,{id,codigo:v.codigo,designacao:v.designacao,clienteId:p.clienteId||'',morada:p.morada||'',localidade:p.localidade||'',estado:'proposta',cor:corLivre('obras'),retencao:C.retencao,ivaAutos:C.iva,garantia:C.garantia});put('projetos',p.id,Object.assign({},p,{obraId:id}));toast('Obra criada e ligada ao projeto.')}})}

function projSheets(){const ps=list('projetos').sort((a,b)=>String(a.nome).localeCompare(String(b.nome),'pt')),cs=ps.map(p=>[p,projCalc(p)]);
  const fs=[];ps.forEach(p=>projFases(p).forEach(f=>fs.push([p,f])));const pt=list('partes').filter(x=>S.projetos[x.projetoId]);
  return[{name:'Projetos',title:'Honorários por projeto — '+fdate(today()),cols:[{h:'Projeto',w:30},{h:'Referência',w:12},{h:'Cliente',w:24},{h:'Estado',w:12},{h:'Contratado',w:14,t:'eur'},{h:'Recebido',w:14,t:'eur'},{h:'Por receber',w:14,t:'eur'},{h:'Colaboradores',w:14,t:'eur'},{h:'Pago a colaboradores',w:16,t:'eur'},{h:'Ganho até agora',w:15,t:'eur'}],
    rows:cs.map(([p,c])=>[p.nome,p.referencia||'',(S.clientes[p.clienteId]||{}).nome||'',PROJ_ST[p.estado]||'',c.contratado,c.recebido,c.porReceber,c.partes,c.pagas,c.ganho]),
    tot:['Total','','','',sum(cs,x=>x[1].contratado),sum(cs,x=>x[1].recebido),sum(cs,x=>x[1].porReceber),sum(cs,x=>x[1].partes),sum(cs,x=>x[1].pagas),sum(cs,x=>x[1].ganho)]},
   {name:'Fases',title:'Fases de honorários',cols:[{h:'Projeto',w:28},{h:'Grupo',w:20},{h:'Fase',w:46},{h:'%',w:8,t:'num'},{h:'Sem IVA',w:14,t:'eur'},{h:'IVA %',w:8,t:'num'},{h:'Com IVA',w:14,t:'eur'},{h:'Estado',w:12},{h:'Fatura',w:12},{h:'Recebida em',w:12}],
    rows:fs.map(([p,f])=>{const v=faseValor(f,p),i=faseIva(f,p);return[p.nome,GRUPOS[f.grupo]||'',f.nome,blank(f.pct)?'':num(f.pct),v,i,v*(1+i/100),FASE_ST[f.estado||'prevista'][0],f.faturaNum||'',f.dataRecebido?fdate(f.dataRecebido):'']})},
   {name:'Colaboradores',title:'Partes dos colaboradores',cols:[{h:'Colaborador',w:24},{h:'Projeto',w:28},{h:'Fase',w:40},{h:'Valor',w:14,t:'eur'},{h:'Pago em',w:12}],
    rows:pt.map(x=>[parteNome(x),(S.projetos[x.projetoId]||{}).nome||'',(S.fases[x.faseId]||{}).nome||'',parteValor(x),x.pagoEm?fdate(x.pagoEm):'por pagar'])}]}

function promptPropHon(inp){return`Lês uma proposta de honorários de um gabinete de arquitetura ou engenharia em Portugal. Extrai os dados para registar o projeto e as fases de honorários.

Texto extraído do ficheiro (pode estar vazio ou incompleto${inp.images.length?'; a imagem da primeira página segue em anexo':''}):
"""
${inp.text||'(sem texto)'}
"""

Responde só com um objeto JSON neste formato:
{"nome":"nome curto do projeto","cliente":"nome do cliente","referencia":"referência da proposta ou \\"\\"","data":"AAAA-MM-DD ou null","total_sem_iva":0,"tipo":"um destes ou null: ${TIPOS_PROJ.join(' | ')}","local":"morada ou local da obra, ou \\"\\"","camara":"câmara municipal, ou \\"\\"","fases":[{"grupo":"lic|exe|acomp|srv","nome":"nome da fase como está na proposta","pct":null,"valor":0}],"acompanhamento_pct_obra":null}
Grupos: lic = licenciamento e projeto de arquitetura até à aprovação; exe = projeto de execução; acomp = acompanhamento de obra cobrado em percentagem do valor da obra; srv = outros serviços. Em cada fase indica a percentagem do total (pct) se a proposta a der, e o valor sem IVA. Se o acompanhamento de obra for uma percentagem do valor da obra, põe essa percentagem em acompanhamento_pct_obra e não o incluas nas fases. Valores em euros como números, com ponto decimal. Não inventes fases que não estejam na proposta.`}
async function lerPropHon(file){if(!sampleCap||!file)return;const ctl=lerCtl=new AbortController();lerModal('Ler proposta de honorários');let r=null,err=null;
  try{const inp=await fileInputs(file);if(ctl.signal.aborted)return;const opts={signal:ctl.signal,modelTier:'default'};if(inp.images.length)opts.images=inp.images;r=await iaComo('proposta_honorarios').json(promptPropHon(inp),opts)}catch(e){err=e}
  if(ctl.signal.aborted||(err&&err.code==='cancelled'))return;lerCtl=null;closeModal();
  if(err||!r||typeof r!=='object'){projForm(null,{},'<div class="note" style="margin:0 0 10px">'+esc(lerErr(err))+' Preencha os dados à mão.</div>');return}
  const cli=list('clientes').find(c=>r.cliente&&String(c.nome).toLowerCase().trim()===String(r.cliente).toLowerCase().trim());
  const fases=(Array.isArray(r.fases)?r.fases:[]).filter(f=>f&&f.nome).map(f=>({grupo:GRUPOS[f.grupo]?f.grupo:'lic',nome:String(f.nome).slice(0,160),pct:blank(f.pct)||f.pct===null?'':num(f.pct),valor:blank(f.pct)||f.pct===null?round2(num(f.valor)):''}));
  if(!blank(r.acompanhamento_pct_obra)&&r.acompanhamento_pct_obra!==null)fases.push({grupo:'acomp',nome:'Acompanhamento de obra',pct:num(r.acompanhamento_pct_obra),valor:''});
  const pre={nome:String(r.nome||'').slice(0,120),referencia:String(r.referencia||'').slice(0,40),clienteId:cli?cli.id:'',clienteNome:cli?'':String(r.cliente||''),dataProposta:isoOk(r.data)||'',valor:round2(num(r.total_sem_iva))||'',tipo:TIPOS_PROJ.includes(r.tipo)?r.tipo:'',morada:String(r.local||''),camara:String(r.camara||'')};
  const info=`<div class="note" style="margin:0 0 10px">Li a proposta. Confirme os dados: ao criar o projeto ficam também registadas ${fases.length} fase(s):<br>${fases.map(f=>esc(f.nome)+' — '+(f.pct!==''?nf(f.pct,1)+' %':eur(f.valor))).join('<br>')}</div>`;
  projForm(null,pre,info,fases)}

/* despesas gerais */
const desp=()=>list('despesas');
function despDerivadas(){const out=[];list('partes').forEach(x=>{if(!x.pagoEm||!S.projetos[x.projetoId])return;const v=parteValor(x),f=S.fases[x.faseId]||{};out.push({id:'pt:'+x.id,der:1,data:x.pagoEm,fornecedor:parteNome(x),descricao:'Parte dos honorários · '+(f.nome||''),categoria:'Subcontratados',projetoId:x.projetoId,valor:v,ivaPct:parteIva(x)})});return out}
function vDesp(){if(!can('custos'))return noAccess();const ys=[...new Set(desp().map(d=>yearOf(d.data)).concat(despDerivadas().map(d=>yearOf(d.data))).filter(Boolean).concat([today().slice(0,4)]))].sort().reverse();
  const ano=ui.dAno||today().slice(0,4),tri=num(ui.dTri||0),cat=ui.dCat||'';
  const rows=desp().concat(despDerivadas()).filter(d=>yearOf(d.data)===ano&&(!tri||triOf(d.data)===tri)&&(!cat||d.categoria===cat)).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
  const tot=sum(rows,d=>num(d.valor)),ivaT=sum(rows,d=>num(d.valor)*num(d.ivaPct)/100),byCat={};rows.forEach(d=>{byCat[d.categoria||'Outras']=(byCat[d.categoria||'Outras']||0)+num(d.valor)});
  const anoTodo=desp().concat(despDerivadas()).filter(d=>yearOf(d.data)===ano),estr=sum(anoTodo.filter(d=>d.categoria!=='Subcontratados'),d=>num(d.valor)),rec=sum(receitasEstado(ano),x=>x.valor),pctE=rec?estr/rec*100:0;
  const ed=can('custos',2),acts=(rows.length?btn('Descarregar Excel','despXlsx'):'')+(sampleCap&&ed?`<label class="btn" for="ld-desp">Ler fatura (PDF ou foto)</label><input type="file" id="ld-desp" data-ch="lerDesp" accept="application/pdf,image/*" style="position:absolute;opacity:0;width:1px;height:1px">`:'')+(ed?btn('+ Despesa','newDesp',{},'primary'):'');
  return`<div class="wrap">${head('Gestão','Despesas gerais',acts)}
  <p class="muted" style="margin-top:-6px">Despesas da empresa que não pertencem a uma obra: comunicações, software, seguros, deslocações. As faturas de fornecedores de cada obra continuam na obra. As partes de honorários pagas a colaboradores entram aqui sozinhas.</p>
  <div class="toolbar"><select data-ch="dAno" aria-label="Ano" style="width:auto">${ys.map(y=>`<option${y===ano?' selected':''}>${y}</option>`).join('')}</select><select data-ch="dTri" aria-label="Trimestre" style="width:auto"><option value="0">Todos os trimestres</option>${[1,2,3,4].map(q=>`<option value="${q}"${tri===q?' selected':''}>${q}.º trimestre</option>`).join('')}</select><select data-ch="dCat" aria-label="Categoria" style="width:auto"><option value="">Todas as categorias</option>${CATS_D.map(c=>`<option${cat===c?' selected':''}>${c}</option>`).join('')}</select></div>
  <div class="kpis">${kpi('Despesas sem IVA',eur(tot),rows.length+' documento(s)','hl')}${kpi('IVA dedutível',eur(ivaT),'estimativa')}${kpi('Total com IVA',eur(tot+ivaT),'')}${kpi('Encargos de estrutura reais',rec?nf(pctE,1)+' %':'—',rec?'despesas de '+ano+' sem subcontratados ÷ receitas · nos orçamentos usa '+nf(cfg().encargos,1)+' %':'ainda sem receitas em '+ano,rec&&pctE>num(cfg().encargos)?'bad':'')}</div>
  <div class="card"><div class="tw"><table><thead><tr><th>Data</th><th>Fornecedor e descrição</th><th>N.º</th><th>Categoria</th><th class="r">Sem IVA</th><th class="r">IVA</th><th class="r">Total</th><th></th></tr></thead><tbody>${rows.length?rows.map(d=>{const iv=num(d.valor)*num(d.ivaPct)/100,pj=S.projetos[d.projetoId];return`<tr><td>${fdate(d.data)}</td><td>${esc(d.fornecedor||'')}${d.der?' '+pill('dos Honorários','acc'):''}<div class="muted" style="font-size:11.5px">${esc(d.descricao||'')}${pj?' · '+esc(pj.nome):''}</div></td><td class="mono">${esc(d.numDoc||'')}</td><td>${esc(d.categoria||'')}</td><td class="r">${eur(d.valor)}</td><td class="r">${eur(iv)}</td><td class="r">${eur(num(d.valor)+iv)}</td><td class="r" style="white-space:nowrap">${d.anexo&&d.anexo.id?anexoBtn('despesas',d.id,'anexo'):''}${!d.der&&ed?btn('Editar','editDesp',{id:d.id},'sm'):''}</td></tr>`}).join(''):`<tr><td colspan="8" class="muted">Sem despesas neste período.</td></tr>`}</tbody></table></div></div>
  ${Object.keys(byCat).length?`<div class="card"><div class="ch"><h3>Por categoria</h3></div><div class="tw"><table><tbody>${Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="r">${eur(v)}</td><td class="r muted">${tot?nf(v/tot*100,0)+' %':''}</td></tr>`).join('')}</tbody></table></div></div>`:''}</div>`}
function despForm(id,pre,info){const d=id?S.despesas[id]:Object.assign({id:uid(),data:today(),categoria:'Outras',ivaPct:num(cfg().iva)},pre||{});
  const pjs=[['','— Sem projeto —']].concat(list('projetos').map(p=>[p.id,p.nome]));
  openForm({title:id?'Despesa':'Nova despesa',wide:1,values:d,introHtml:info||'',fields:[{k:'data',l:'Data do documento',t:'date',req:1},{k:'fornecedor',l:'Fornecedor',req:1},{k:'nif',l:'NIF do fornecedor'},{k:'numDoc',l:'N.º da fatura'},{k:'descricao',l:'Descrição',full:1},{k:'categoria',l:'Categoria',t:'select',o:CATS_D},{k:'projetoId',l:'Projeto',t:'select',o:pjs},{k:'valor',l:'Valor sem IVA (€)',t:'number',req:1},{k:'ivaPct',l:'IVA',t:'select',o:[['23','23 %'],['13','13 %'],['6','6 %'],['0','Isento / 0 %']]},{k:'pagoEm',l:'Pago em',t:'date'},{k:'anexo',l:'Fatura (PDF ou fotografia)',t:'file'}],
    validate:v=>!v.data?'Indique a data.':blank(v.valor)?'Indique o valor sem IVA.':'',
    onSave:v=>{v.ivaPct=num(v.ivaPct);saveWithFiles('despesas',d.id,d,v)},onDelete:id?()=>del('despesas',d.id):null})}
function promptDesp(inp){return`Lês uma fatura de despesa de uma empresa portuguesa (${cfg().nome||''}). Extrai os dados.

Texto extraído do ficheiro (pode estar vazio ou incompleto${inp.images.length?'; a imagem da primeira página segue em anexo':''}):
"""
${inp.text||'(sem texto)'}
"""

Responde só com um objeto JSON neste formato:
{"numero":"","data":"AAAA-MM-DD","fornecedor":"nome do emitente","nif_fornecedor":"","descricao":"resumo curto, até 80 caracteres","valor_sem_iva":0,"iva_pct":23,"total":0,"categoria":"uma destas: ${CATS_D.join(' | ')}"}
Valores em euros como números, com ponto decimal. Se houver várias taxas de IVA, iva_pct é a taxa média ponderada.`}
async function lerDesp(file){if(!sampleCap||!file)return;const ctl=lerCtl=new AbortController();lerModal('Ler fatura');let r=null,err=null;
  try{const inp=await fileInputs(file);if(ctl.signal.aborted)return;const opts={signal:ctl.signal,modelTier:'default'};if(inp.images.length)opts.images=inp.images;r=await iaComo('ler_despesa').json(promptDesp(inp),opts)}catch(e){err=e}
  if(ctl.signal.aborted||(err&&err.code==='cancelled'))return;lerCtl=null;closeModal();
  if(err||!r||typeof r!=='object'){despForm(null,{anexo:file},'<div class="note" style="margin:0 0 10px">'+esc(lerErr(err))+' Preencha os dados à mão; o ficheiro fica anexado.</div>');return}
  const iv=blank(r.iva_pct)||r.iva_pct===null?num(cfg().iva):num(r.iva_pct);let vs=num(r.valor_sem_iva);const tot=num(r.total);if(!vs&&tot)vs=tot/(1+iv/100);
  const ivS=[23,13,6,0].reduce((a,b)=>Math.abs(b-iv)<Math.abs(a-iv)?b:a,23);
  despForm(null,{anexo:file,numDoc:String(r.numero||'').trim(),data:isoOk(r.data)||today(),fornecedor:String(r.fornecedor||'').trim(),nif:String(r.nif_fornecedor||'').replace(/[^0-9A-Za-z]/g,''),descricao:String(r.descricao||'').slice(0,120),valor:round2(vs),ivaPct:ivS,categoria:CATS_D.includes(r.categoria)?r.categoria:'Outras'},'<div class="note" style="margin:0 0 10px">Li a fatura. Confirme os valores antes de guardar.</div>')}
function despSheets(){const ano=ui.dAno||today().slice(0,4),rows=desp().concat(despDerivadas()).filter(d=>yearOf(d.data)===ano).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  return[{name:'Despesas '+ano,title:'Despesas gerais — '+ano,cols:[{h:'Data',w:12},{h:'Trimestre',w:10},{h:'Fornecedor',w:28},{h:'NIF',w:12},{h:'N.º',w:14},{h:'Descrição',w:36},{h:'Categoria',w:20},{h:'Projeto',w:24},{h:'Sem IVA',w:13,t:'eur'},{h:'IVA %',w:8,t:'num'},{h:'IVA',w:12,t:'eur'},{h:'Total',w:13,t:'eur'}],
    rows:rows.map(d=>{const iv=num(d.valor)*num(d.ivaPct)/100;return[fdate(d.data),triOf(d.data)+'.º',d.fornecedor||'',d.nif||'',d.numDoc||'',(d.descricao||'')+(d.der?' (dos Honorários)':''),d.categoria||'',(S.projetos[d.projetoId]||{}).nome||'',num(d.valor),num(d.ivaPct),iv,num(d.valor)+iv]}),
    tot:['Total','','','','','','','',sum(rows,d=>num(d.valor)),'',sum(rows,d=>num(d.valor)*num(d.ivaPct)/100),sum(rows,d=>num(d.valor)*(1+num(d.ivaPct)/100))]}]}

/* contas com o Estado */
function receitasEstado(ano){const out=[],inY=d=>yearOf(d)===ano;
  list('fases').forEach(f=>{const p=S.projetos[f.projetoId];if(!p||f.estado!=='recebida'||f.ivaReg==='fora'||!inY(f.dataRecebido))return;const v=faseValor(f,p);out.push({data:f.dataRecebido,valor:v,iva:v*faseIva(f,p)/100,orig:'Honorários'})});
  list('autos').forEach(a=>{if(!CERT.includes(a.estado)||!a.recebido||!inY(a.recebido))return;const ob=S.obras[a.obraId];if(!ob)return;const v=autoValor(a,obraOrc(ob))*(1-num(a.retencaoPct)/100);out.push({data:a.recebido,valor:v,iva:v*obraIva(ob)/100,orig:'Autos'})});
  list('parcelas').forEach(pa=>{if(pa.estado!=='paga'||!inY(pa.pagoEm))return;const ob=S.obras[pa.obraId];if(!ob)return;const v=parcValor(pa,ob);out.push({data:pa.pagoEm,valor:v,iva:v*obraIva(ob)/100,orig:'Parcelas'})});
  list('comissoes').forEach(c=>{if(c.estado!=='recebida'||!inY(c.recebidoEm))return;const v=comValor(c);out.push({data:c.recebidoEm,valor:v,iva:v*num(cfg().iva)/100,orig:'Comissões'})});
  return out}
function despesasEstado(ano){const inY=d=>yearOf(d)===ano;return desp().concat(despDerivadas()).filter(d=>inY(d.data)).map(d=>({data:d.data,valor:num(d.valor),iva:num(d.valor)*num(d.ivaPct)/100,orig:'Despesas gerais'}))
  .concat(list('custos').filter(c=>isDoc(c)&&inY(c.data)).map(c=>({data:c.data,valor:num(c.valor),iva:num(c.valor)*num(c.ivaPct)/100,orig:'Faturas das obras'})))}
function estadoCalc(ano){const C=cfg(),R=receitasEstado(ano),D=despesasEstado(ano),aj=num(C.ssAjuste||1)||1,taxa=num(C.irsTaxa)/100,jov=num(C.irsJovem)/100,lim=blank(C.irsJovemLim)?29000:num(C.irsJovemLim),irc=num(C.ircTaxa)/100,ind=(regimeEmp(C))==='independente';
  const Q=[1,2,3,4].map(q=>{const r=R.filter(x=>triOf(x.data)===q),d=D.filter(x=>triOf(x.data)===q);return{rec:sum(r,x=>x.valor),ivaC:sum(r,x=>x.iva),desp:sum(d,x=>x.valor),ivaD:sum(d,x=>x.iva)}});
  const yRec=sum(Q,x=>x.rec),yDesp=sum(Q,x=>x.desp),yb=Math.max(0,C.irsBase==='rec'?yRec:yRec-yDesp)*0.75,isento=jov*Math.min(yb,lim),irsF=taxa*(yb?1-isento/yb:1-jov);
  const calc=o=>{const ivaE=o.ivaC-o.ivaD,lucro=o.rec-o.desp,ss=ind?o.rec*0.7*0.214*aj:0,irs=ind?Math.max(0,C.irsBase==='rec'?o.rec:lucro)*0.75*irsF:0,ircV=ind?0:Math.max(0,lucro)*irc;return Object.assign({},o,{ivaE,lucro,ss,irs,irc:ircV,guardar:Math.max(0,ivaE)+ss+irs+ircV})};
  const q=Q.map(calc),y=calc({rec:yRec,ivaC:sum(Q,x=>x.ivaC),desp:yDesp,ivaD:sum(Q,x=>x.ivaD)});return{q,y,ind,R,D}}
function vEstado(){if(!can('custos'))return noAccess();const C=cfg(),yNow=today().slice(0,4),ano=ui.eAno||yNow,E=estadoCalc(ano);
  const ys=[...new Set(receitasEstado(ano).concat(despesasEstado(ano)).map(x=>yearOf(x.data)).concat([yNow,String(num(yNow)-1),ano]))].filter(Boolean).sort().reverse();
  const line=(l,k,cls='',hint='')=>`<tr class="${cls}"><td>${esc(l)}${hint?`<div class="muted" style="font-size:11px">${esc(hint)}</div>`:''}</td>${E.q.map(o=>`<td class="r">${eur(o[k])}</td>`).join('')}<td class="r"><strong>${eur(E.y[k])}</strong></td></tr>`;
  const semTaxa=E.ind?!num(C.irsTaxa):!num(C.ircTaxa);
  return`<div class="wrap">${head('Gestão','Contas com o Estado',btn('Descarregar Excel','estadoXlsx')+btn('Regime e taxas','irRegime'))}
  <div class="toolbar"><select data-ch="eAno" aria-label="Ano" style="width:auto">${ys.map(y=>`<option${y===ano?' selected':''}>${y}</option>`).join('')}</select><span class="muted">Regime: ${E.ind?'trabalhador independente (Segurança Social e IRS)':'sociedade (IRC)'} · pode mudar em Regime e taxas, no fim desta página</span></div>
  <div class="kpis">${kpi('Receitas '+ano,eur(E.y.rec),'sem IVA, pela data de recebimento','hl')}${kpi('IVA a entregar',eur(E.y.ivaE),'cobrado menos dedutível')}${kpi('Lucro estimado',eur(E.y.lucro),'receitas menos despesas')}${kpi('A guardar',eur(E.y.guardar),'IVA'+(E.ind?', Segurança Social e IRS':' e IRC'),'acc')}</div>
  ${semTaxa?`<div class="note">${E.ind?'Indique a taxa média de IRS':'Indique a taxa de IRC'} em Regime e taxas, no fim desta página, para ver a estimativa.</div>`:''}
  <div class="card"><div class="tw"><table><thead><tr><th>${ano}</th><th class="r">1.º trimestre</th><th class="r">2.º trimestre</th><th class="r">3.º trimestre</th><th class="r">4.º trimestre</th><th class="r">Ano</th></tr></thead><tbody>
  ${line('Receitas sem IVA','rec','','honorários, autos, parcelas e comissões recebidos')}${line('IVA cobrado','ivaC')}${line('Despesas sem IVA','desp','','despesas gerais e faturas das obras')}${line('IVA das despesas','ivaD')}${line('IVA a entregar','ivaE','tot')}${line('Lucro','lucro')}
  ${E.ind?line('Segurança Social (estimativa)','ss','','21,4 % sobre 70 % do recebido no trimestre'+(num(C.ssAjuste||1)!==1?' · base '+(num(C.ssAjuste)>1?'aumentada':'reduzida')+' 25 %':''))+line('IRS (estimativa)','irs','','75 % do '+(C.irsBase==='rec'?'recebido':'lucro')+' × taxa média de '+nf(num(C.irsTaxa),1)+' %'+(num(C.irsJovem)?' · IRS Jovem '+nf(num(C.irsJovem),0)+' %':'')):line('IRC (estimativa)','irc','','lucro × '+nf(num(C.ircTaxa),1)+' %')}
  ${line('A guardar de lado','guardar','tot')}</tbody></table></div>
  <div class="cb note" style="margin:0">Estimativas para saber quanto guardar: o valor certo é o que o contabilista calcula e declara. As receitas contam pela data em que recebeu; as fases faturadas por outra pessoa ficam de fora. ${E.ind?'A Segurança Social de um trimestre paga-se nos três meses do trimestre seguinte. No IRS Jovem, a isenção só se aplica até ao limite de rendimento indicado em Regime e taxas; acima dele paga IRS normal.':'Na sociedade há ainda pagamentos por conta, derrama e tributações autónomas, que não estão nesta estimativa.'}</div></div>${vImpostos()}</div>`}
function estadoSheets(){const ano=ui.eAno||today().slice(0,4),E=estadoCalc(ano),L=[['Receitas sem IVA','rec'],['IVA cobrado','ivaC'],['Despesas sem IVA','desp'],['IVA das despesas','ivaD'],['IVA a entregar','ivaE'],['Lucro','lucro']].concat(E.ind?[['Segurança Social (estimativa)','ss'],['IRS (estimativa)','irs']]:[['IRC (estimativa)','irc']]).concat([['A guardar de lado','guardar']]);
  return[{name:'Contas '+ano,title:'Contas com o Estado — '+ano+' (estimativas)',cols:[{h:'',w:30},{h:'1.º trimestre',w:15,t:'eur'},{h:'2.º trimestre',w:15,t:'eur'},{h:'3.º trimestre',w:15,t:'eur'},{h:'4.º trimestre',w:15,t:'eur'},{h:'Ano',w:15,t:'eur'}],rows:L.map(([l,k])=>[l].concat(E.q.map(o=>o[k])).concat([E.y[k]]))},
   {name:'Movimentos',title:'Receitas e despesas consideradas',cols:[{h:'Data',w:12},{h:'Tipo',w:12},{h:'Origem',w:20},{h:'Sem IVA',w:14,t:'eur'},{h:'IVA',w:12,t:'eur'}],rows:E.R.map(x=>[fdate(x.data),'Receita',x.orig,x.valor,x.iva]).concat(E.D.map(x=>[fdate(x.data),'Despesa',x.orig,x.valor,x.iva])).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))}]}

/* licenciamento */
const licOf=p=>p.lic||{};
const tecnicos=()=>list('colaboradores').filter(c=>c.ativo!==false&&c.assina===true);
function vLic(){if(!can('proj'))return noAccess();const ps=list('projetos').filter(p=>p.estado!=='cancelado').sort((a,b)=>String(a.nome).localeCompare(String(b.nome),'pt'));
  return`<div class="wrap">${head('Projeto','Licenciamento',can('proj',2)?btn('+ Projeto','newProj',{},'primary'):'')}
  <p class="muted" style="margin-top:-6px">Os documentos para a câmara de cada projeto: memória descritiva, memória de acessibilidade, termo de responsabilidade, quadro sinótico, estimativa orçamental e calendarização. Abra o projeto para os gerar.</p>
  <div class="card">${ps.length?`<div class="tw"><table><thead><tr><th>Projeto</th><th>Tipo</th><th>Câmara</th><th>Documentos</th><th>Última alteração</th></tr></thead><tbody>${ps.map(p=>{const ds=list('docs').filter(d=>d.projetoId===p.id),last=ds.map(d=>d.atualizado||'').sort().pop();return`<tr class="click" data-act="licOpen" data-id="${esc(p.id)}"><td><strong>${esc(p.nome)}</strong><div class="muted" style="font-size:11.5px">${esc((S.clientes[p.clienteId]||{}).nome||'')}</div></td><td>${esc(p.tipo||'—')}</td><td>${esc(p.camara||'—')}</td><td>${ds.length} de ${DOCS.length}</td><td>${last?fdate(last.slice(0,10)):'—'}</td></tr>`}).join('')}</tbody></table></div>`:empty('Ainda não há projetos','Crie um projeto para preparar os documentos de licenciamento.')}</div></div>`}
function tabLic(p){const L=licOf(p),ed=can('proj',2),tec=S.colaboradores[L.tecnicoId],cli=S.clientes[p.clienteId],ob=S.obras[p.obraId],par=L.par||{};
  const r=(l,v)=>`<div class="kvr"><span class="muted">${esc(l)}</span><span>${esc(v||'—')}</span></div>`;
  const dif=(a,b)=>blank(a)||blank(b)?'—':nf(num(a)-num(b),2);
  const docs=list('docs').filter(d=>d.projetoId===p.id);
  return`<div class="card"><div class="ch"><h3>Dados do pedido</h3>${ed?btn('Editar','licEdit',{id:p.id},'sm'):''}</div><div class="cb"><div class="grid2">${r('Tipo de projeto',p.tipo)}${r('Câmara Municipal',p.camara)}${r('Local da obra',[p.morada,p.localidade].filter(Boolean).join(', '))}${r('Requerente',L.requerente||(cli&&cli.nome))}${r('Representante',L.representante)}${r('Autor do projeto',tec?tec.nome+(tec.numMembro?' · '+(tec.ordem||'')+' n.º '+tec.numMembro:''):'')}${r('Processo na câmara',L.processo)}${r('Obra ligada',ob?ob.codigo:'')}</div>${!tecnicos().length?`<p class="note" style="margin-bottom:0">Para o termo de responsabilidade, registe o técnico autor em Registos › Colaboradores e marque "Assina termos de responsabilidade".</p>`:''}</div></div>
  <div class="card"><div class="ch"><h3>Quadro de parâmetros</h3><span>${sampleCap&&ed?`<label class="btn sm" for="ldw-${esc(p.id)}">Ler desenhos (PDF)</label><input type="file" id="ldw-${esc(p.id)}" data-ch="lerDes" data-id="${esc(p.id)}" accept="application/pdf,image/*" style="position:absolute;opacity:0;width:1px;height:1px">`:''}</span></div>
  <div class="tw"><table><thead><tr><th>Parâmetro</th><th>Un.</th><th class="r">Licenciado</th><th class="r">Proposto</th><th class="r">Diferença</th></tr></thead><tbody>${PARAMS.map(([k,l,u])=>{const v=par[k]||{};const inp=c=>ed?`<input type="number" step="any" class="r" style="width:110px" data-ch="licPar" data-id="${esc(p.id)}" data-k="${k}" data-c="${c}" value="${esc(blank(v[c])?'':v[c])}" aria-label="${esc(l)} ${c==='lic'?'licenciado':'proposto'}">`:esc(blank(v[c])?'—':nf(v[c],2));return`<tr><td>${esc(l)}</td><td>${u}</td><td class="r">${inp('lic')}</td><td class="r">${inp('prop')}</td><td class="r">${dif(v.prop,v.lic)}</td></tr>`}).join('')}</tbody></table></div>
  <div class="cb muted" style="font-size:12px">Licenciado: o que está aprovado na câmara (fica vazio numa obra nova). Proposto: o que o projeto prevê. A diferença calcula-se sozinha e entra no quadro sinótico.${L.desenhosLidos?' Desenhos lidos em '+fdate(L.desenhosLidos)+'.':''}</div></div>
  <div class="card"><div class="ch"><h3>Informação de base</h3></div><div class="cb"><p class="muted" style="margin-top:0">O Claude usa estes textos ao escrever a memória descritiva e a de acessibilidade: regulamentos da câmara, informação do processo, a memória já entregue ou notas suas.</p>
  ${ed?`<div class="fld full"><label for="lic-notas">O que pretende destes documentos</label><textarea id="lic-notas" rows="3" data-ch="licTxt" data-id="${esc(p.id)}" data-k="notas" placeholder="Ex.: moradia unifamiliar T3 com piscina; manter a fachada de pedra; acessibilidade só no piso térreo.">${esc(L.notas||'')}</textarea></div>`:''}
  <div class="toolbar" style="margin-top:8px">${sampleCap&&ed?`<label class="btn sm" for="lrg-${esc(p.id)}">Carregar regulamento ou informação da câmara</label><input type="file" id="lrg-${esc(p.id)}" data-ch="lerReg" data-id="${esc(p.id)}" accept="application/pdf" style="position:absolute;opacity:0;width:1px;height:1px">`:''}${(L.bases||[]).map((b,i)=>`<span class="chipb">${esc(b.nome)} · ${nf(String(b.texto||'').length/1000,0)} mil caracteres${ed?` <button type="button" class="x" data-act="licBaseDel" data-id="${esc(p.id)}" data-i="${i}" aria-label="Remover ${esc(b.nome)}">×</button>`:''}</span>`).join(' ')}</div>
  ${!sampleCap?'<p class="note" style="margin-bottom:0">A leitura de ficheiros e a escrita com o Claude só funcionam com a app aberta no Claude. Aqui pode gerar os documentos automáticos e escrever os outros à mão.</p>':''}</div></div>
  <div class="card"><div class="ch"><h3>Documentos</h3></div><div class="tw"><table><tbody>${DOCS.map(([k,l,t])=>{const d=docs.find(x=>x.tipo===k);return`<tr><td><strong>${esc(l)}</strong><div class="muted" style="font-size:11.5px">${t==='ia'?'Escrito pelo Claude a partir dos dados do projeto':'Montado a partir dos dados da app'}${d&&d.atualizado?' · atualizado em '+fdate(d.atualizado.slice(0,10)):''}</div></td><td>${d?pill('Pronto','ok'):pill('Por fazer','')}</td><td class="r" style="white-space:nowrap">${d?btn('Abrir','docOpen',{p:p.id,t:k},'sm'):''}${ed&&(t==='auto'||sampleCap)?btn(d?'Gerar de novo':'Gerar','docGen',{p:p.id,t:k},'sm'+(d?'':' primary')):''}${ed&&!d&&t==='ia'&&!sampleCap?btn('Escrever à mão','docOpen',{p:p.id,t:k},'sm'):''}</td></tr>`}).join('')}</tbody></table></div></div>`}
function licForm(pid){const p=S.projetos[pid],L=licOf(p);const ts=[['','— Escolher —']].concat(tecnicos().map(c=>[c.id,c.nome]));
  openForm({title:'Dados do pedido de licenciamento',wide:1,values:Object.assign({tipo:p.tipo,camara:p.camara,morada:p.morada,localidade:p.localidade},L),fields:[{k:'tipo',l:'Tipo de projeto',t:'select',o:[['','—']].concat(TIPOS_PROJ)},{k:'camara',l:'Câmara Municipal'},{k:'morada',l:'Local da obra (morada)',full:1},{k:'localidade',l:'Localidade'},{k:'processo',l:'N.º do processo na câmara'},{k:'requerente',l:'Requerente',hint:'Vazio: usa o nome do cliente.'},{k:'requerenteNif',l:'NIF do requerente'},{k:'representante',l:'Representante (se houver)'},{k:'tecnicoId',l:'Autor do projeto (quem assina)',t:'select',o:ts,hint:ts.length<2?'Registe o técnico em Registos › Colaboradores e marque "Assina termos de responsabilidade".':''},{k:'usoProposto',l:'Uso proposto',ph:'ex.: habitação unifamiliar'},{k:'custoM2',l:'Custo de construção por m² (€)',t:'number',hint:'Para a estimativa orçamental quando o projeto não tem obra com orçamento.'},{k:'prazoMeses',l:'Prazo de execução (meses)',t:'number',hint:'Para a calendarização quando a obra não tem datas.'}],
    onSave:v=>{const lic=Object.assign({},L);['processo','requerente','requerenteNif','representante','tecnicoId','usoProposto','custoM2','prazoMeses'].forEach(k=>lic[k]=v[k]);put('projetos',p.id,Object.assign({},p,{tipo:v.tipo,camara:v.camara,morada:v.morada,localidade:v.localidade,lic}))}})}
function setLic(p,patch){put('projetos',p.id,Object.assign({},p,{lic:Object.assign({},licOf(p),patch)}))}

/* documentos automáticos */
const mdT=(h,rows)=>'| '+h.join(' | ')+' |\n|'+h.map(()=>' --- ').join('|')+'|\n'+rows.map(r=>'| '+r.map(x=>String(x??'').replace(/\|/g,'/')).join(' | ')+' |').join('\n');
function docAuto(p,t){const L=licOf(p),par=L.par||{},ob=S.obras[p.obraId],cli=S.clientes[p.clienteId],tit=`${p.nome}${p.morada?' — '+p.morada:''}`;
  if(t==='quadro')return`# Quadro sinótico\n\n${tit}${p.camara?'\nCâmara Municipal: '+p.camara:''}\n\n`+mdT(['Parâmetro','Unidade','Licenciado','Proposto','Diferença'],PARAMS.map(([k,l,u])=>{const v=par[k]||{};return[l,u,blank(v.lic)?'—':nf(v.lic,2),blank(v.prop)?'—':nf(v.prop,2),blank(v.lic)||blank(v.prop)?'—':nf(num(v.prop)-num(v.lic),2)]}))+(L.usoProposto?`\n\nUso proposto: ${L.usoProposto}.`:'');
  if(t==='estimativa'){const orc=ob&&obraOrc(ob);
    if(orc&&orcArtigos(orc).length){const T=orcTotais(orc),rows=(orc.capitulos||[]).map(c=>[c.nome||'Capítulo',eur(sum(c.artigos||[],a=>num(a.qtd)*artPreco(a,orc)))]);
      return`# Estimativa orçamental\n\n${tit}\n\nValores do orçamento aprovado da obra ${ob.codigo}, sem IVA.\n\n`+mdT(['Capítulo','Valor sem IVA'],rows.concat([['**Total sem IVA**','**'+eur(T.venda)+'**'],['IVA ('+nf(orc.iva,0)+' %)',eur(T.iva)],['**Total com IVA**','**'+eur(T.venda+T.iva)+'**']]))}
    const abc=num((par.abc||{}).prop),cm=num(L.custoM2);
    if(abc&&cm)return`# Estimativa orçamental\n\n${tit}\n\nEstimativa por área: área bruta de construção proposta × custo de construção por m².\n\n`+mdT(['Descrição','Quantidade','Preço unitário','Total sem IVA'],[['Construção',nf(abc,2)+' m²',eur(cm)+'/m²',eur(abc*cm)]])+`\n\nTotal estimado: **${eur(abc*cm)}** sem IVA.`;
    return null}
  if(t==='calend'){let ini=ob&&ob.inicio,fim=ob&&ob.conclusao,meses=num(L.prazoMeses);
    if(ini&&fim)meses=Math.max(1,Math.round(diffDays(fim,ini)/30.4));
    if(!meses)return null;const orc=ob&&obraOrc(ob),caps=orc&&(orc.capitulos||[]).filter(c=>(c.artigos||[]).length);
    let rows=[];if(caps&&caps.length){const tot=sum(caps,c=>sum(c.artigos,a=>num(a.qtd)*artCusto(a)))||1;let acc=0;rows=caps.map(c=>{const w=sum(c.artigos,a=>num(a.qtd)*artCusto(a))/tot,m0=acc*meses;acc+=w;const m1=acc*meses;return[c.nome||'Capítulo','mês '+(Math.floor(m0)+1),'mês '+Math.max(Math.floor(m0)+1,Math.ceil(m1)),nf(w*100,0)+' %']})}
    return`# Calendarização da obra\n\n${tit}\n\nPrazo de execução previsto: **${meses} ${meses===1?'mês':'meses'}**${ini?`, de ${fdate(ini)} a ${fdate(fim)}`:''}.\n\n`+(rows.length?mdT(['Trabalhos','Início','Fim','Peso no custo'],rows)+'\n\nProposta automática: os capítulos sucedem-se pela ordem do orçamento, com duração proporcional ao custo. Ajuste à sequência real da obra.':'')}
  return null}

/* documentos escritos pelo Claude */
function docCtx(p){const L=licOf(p),C=cfg(),cli=S.clientes[p.clienteId],tec=S.colaboradores[L.tecnicoId],ob=S.obras[p.obraId],orc=ob&&obraOrc(ob),par=L.par||{};
  const parTxt=PARAMS.map(([k,l,u])=>{const v=par[k]||{};return blank(v.prop)&&blank(v.lic)?'':`- ${l}: proposto ${blank(v.prop)?'—':v.prop} ${u}; licenciado ${blank(v.lic)?'—':v.lic} ${u}`}).filter(Boolean).join('\n');
  return`DADOS DO PROJETO
- Projeto: ${p.nome}
- Tipo de pedido: ${p.tipo||'(não indicado)'}
- Câmara Municipal: ${p.camara||'(não indicada)'}
- Local da obra: ${[p.morada,p.localidade].filter(Boolean).join(', ')||'(não indicado)'}
- Processo na câmara: ${L.processo||'(não indicado)'}
- Requerente: ${L.requerente||(cli&&cli.nome)||'(não indicado)'}${L.requerenteNif?' (NIF '+L.requerenteNif+')':cli&&cli.nif?' (NIF '+cli.nif+')':''}
- Representante: ${L.representante||'(nenhum)'}
- Uso proposto: ${L.usoProposto||'(não indicado)'}
- Autor do projeto: ${tec?`${tec.nome}${tec.habilitacao?', '+tec.habilitacao:''}${tec.ordem?', '+tec.ordem:''}${tec.numMembro?' n.º '+tec.numMembro:''}${tec.nif?', NIF '+tec.nif:''}${tec.seguroApolice?', seguro de responsabilidade civil apólice n.º '+tec.seguroApolice:''}${tec.seguroValidade?' válido até '+fdate(tec.seguroValidade):''}`:'(não indicado)'}
- Gabinete: ${C.nome||''}${C.morada?', '+C.morada:''}${C.localidade?', '+C.localidade:''}

PARÂMETROS URBANÍSTICOS
${parTxt||'(sem parâmetros preenchidos)'}
${orc?`\nORÇAMENTO DA OBRA (sem IVA): ${eur(orcTotais(orc).venda)}; capítulos: ${(orc.capitulos||[]).map(c=>c.nome).filter(Boolean).join(', ')}`:''}
${L.resumoDesenhos?`\nRESUMO DOS DESENHOS\n${L.resumoDesenhos}`:''}
${L.notas?`\nINDICAÇÕES DO ARQUITETO\n${L.notas}`:''}
${(L.bases||[]).map(b=>`\nDOCUMENTO DE BASE: ${b.nome}\n"""\n${String(b.texto||'').slice(0,12000)}\n"""`).join('\n')}`}
const DOC_INSTR={
 memoria:'Escreve a memória descritiva e justificativa do projeto de arquitetura, para entregar na câmara municipal. Estrutura com títulos numerados: 1. Introdução e objeto do pedido; 2. Enquadramento e caracterização do local; 3. Descrição da proposta (programa, organização funcional, volumetria, implantação); 4. Enquadramento urbanístico e conformidade com os instrumentos de gestão territorial e regulamentos (usa os documentos de base quando existirem); 5. Quadro de parâmetros (tabela em markdown com licenciado, proposto e diferença); 6. Materiais e acabamentos; 7. Infraestruturas e especialidades; 8. Acessibilidades; 9. Conclusão.',
 acess:'Escreve a memória descritiva do projeto de acessibilidades, para entregar na câmara municipal. Estrutura com títulos numerados: 1. Introdução; 2. Enquadramento legal; 3. Percurso acessível desde a via pública; 4. Acessos e circulação interior; 5. Instalações sanitárias; 6. Outros espaços; 7. Exceções e justificações, se houver; 8. Conclusão.',
 termo:'Escreve o termo de responsabilidade do autor do projeto de arquitetura, para entregar na câmara municipal, com os dados do autor, do requerente, da obra e do pedido. O texto declara que o projeto observa as normas legais e regulamentares aplicáveis. No fim, local, data e espaço para a assinatura.'};
const DOC_RULES='\n\nRegras: português de Portugal, linguagem técnica sóbria. Usa só os factos dados acima; onde faltar informação escreve [a completar]. Não inventes números de artigos, diplomas, portarias ou regulamentos que não estejam nos documentos de base: quando tiveres de referir legislação geral, assinala [confirmar referência]. Formato: markdown simples (# para o título, ## para secções, tabelas markdown quando precisares). Escreve só o documento, sem comentários antes ou depois.';
let docCtl=null;
async function docGenIA(p,t){if(!sampleCap)return;const nm=DOCS.find(d=>d[0]===t)[1];docEditor(p,t,'',true);const ta=$('#doc-txt'),st=$('#doc-st');
  const ctl=docCtl=new AbortController();let out='';
  try{const r=await iaComo('memoria_descritiva')(DOC_INSTR[t]+'\n\n'+docCtx(p)+DOC_RULES,{signal:ctl.signal,modelTier:'complex',onText:({text})=>{out=text;if(ta)ta.value=text}});out=(r&&r.text)||out;
    if(ta)ta.value=out;if(st)st.textContent='Escrito pelo Claude. Reveja o texto, corrija o que for preciso e carregue em Guardar.';docSave(p.id,t,out,nm)}
  catch(e){if(st)st.textContent=e&&e.code==='cancelled'?'Interrompido. O texto até aqui não foi guardado.':'Não foi possível escrever o documento agora ('+((e&&e.code)||'erro')+'). Tente de novo daqui a pouco.'}
  docCtl=null;const b=$('#doc-gen-stop');if(b)b.remove()}
function docSave(pid,t,texto,nome){const d=list('docs').find(x=>x.projetoId===pid&&x.tipo===t),now=new Date().toISOString();
  if(d){if(d.texto===texto)return;const vs=[{data:d.atualizado,texto:d.texto}].concat(d.versoes||[]).slice(0,5);put('docs',d.id,Object.assign({},d,{texto,atualizado:now,versoes:vs}))}
  else{const id=uid();put('docs',id,{id,projetoId:pid,tipo:t,titulo:nome,texto,atualizado:now,versoes:[]})}}
function docEditor(p,t,texto,gerando){const nm=DOCS.find(d=>d[0]===t)[1],d=list('docs').find(x=>x.projetoId===p.id&&x.tipo===t),ed=can('proj',2);
  mctx={doc:{p:p.id,t}};showModal(`<div class="mh"><h2>${esc(nm)}</h2><button type="button" class="x" data-act="docClose" aria-label="Fechar">×</button></div>
  <div class="mb"><p class="muted" style="margin-top:0" id="doc-st">${gerando?'O Claude está a escrever… pode demorar um a dois minutos.':'Texto em markdown simples: # título, ## secção, tabelas com |. O Word sai já formatado.'}</p>
  <textarea id="doc-txt" rows="22" style="width:100%;font:13px/1.5 var(--mono,monospace)"${ed?'':' readonly'}>${esc(texto!=null&&texto!==''?texto:d?d.texto:'')}</textarea>
  ${d&&(d.versoes||[]).length?`<div class="toolbar" style="margin-top:8px"><span class="muted">Versões anteriores:</span>${d.versoes.map((v,i)=>btn(v.data?fdate(v.data.slice(0,10))+' '+v.data.slice(11,16):'versão '+(i+1),'docVer',{i},'sm')).join('')}</div>`:''}</div>
  <div class="mf">${gerando?btn('Parar','docStop',{},'danger'):''}${btn('Copiar texto','docCopy')}${btn('Descarregar Word','docWord')}<span class="sp"></span>${btn('Fechar','docClose')}${ed?btn('Guardar','docSaveBtn',{},'primary'):''}</div>`,1);
  const s=$('[data-act="docStop"]');if(s)s.id='doc-gen-stop'}
function docGen(pid,t){const p=S.projetos[pid],kind=DOCS.find(d=>d[0]===t)[2];
  if(kind==='auto'){const txt=docAuto(p,t);if(!txt){toast(t==='estimativa'?'Para a estimativa, ligue o projeto a uma obra com orçamento, ou indique a área bruta proposta e o custo por m² nos dados do pedido.':'Para a calendarização, indique as datas da obra ligada ou o prazo em meses nos dados do pedido.');return}
    docSave(pid,t,txt,DOCS.find(d=>d[0]===t)[1]);docEditor(p,t,txt);return}
  docGenIA(p,t)}

/* Word (.docx) a partir de markdown simples */
function docxBlob(md){const x=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const runs=t=>String(t).split(/(\*\*[^*]+\*\*)/).filter(s=>s!=='').map(s=>s.startsWith('**')&&s.endsWith('**')?`<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${x(s.slice(2,-2))}</w:t></w:r>`:`<w:r><w:t xml:space="preserve">${x(s)}</w:t></w:r>`).join('');
  const para=(t,st)=>`<w:p>${st?`<w:pPr><w:pStyle w:val="${st}"/></w:pPr>`:''}${runs(t)}</w:p>`;
  const lines=String(md||'').replace(/\r/g,'').split('\n'),body=[];let i=0;
  while(i<lines.length){const l=lines[i];
    if(/^\s*\|/.test(l)){const tb=[];while(i<lines.length&&/^\s*\|/.test(lines[i])){if(!/^\s*\|?\s*:?-{3,}/.test(lines[i]))tb.push(lines[i].trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim()));i++}
      const n=Math.max(...tb.map(r=>r.length));body.push(`<w:tbl><w:tblPr><w:tblStyle w:val="Tabela"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(b=>`<w:${b} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('')}</w:tblBorders></w:tblPr>`+tb.map((r,ri)=>`<w:tr>${Array.from({length:n},(_,ci)=>`<w:tc><w:tcPr>${ri===0?'<w:shd w:val="clear" w:color="auto" w:fill="F1E8DA"/>':''}</w:tcPr><w:p>${ri===0?`<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${x((r[ci]||'').replace(/\*\*/g,''))}</w:t></w:r>`:runs(r[ci]||'')}</w:p></w:tc>`).join('')}</w:tr>`).join('')+'</w:tbl>');body.push('<w:p/>');continue}
    if(/^###\s/.test(l))body.push(para(l.replace(/^###\s+/,''),'Heading3'));else if(/^##\s/.test(l))body.push(para(l.replace(/^##\s+/,''),'Heading2'));else if(/^#\s/.test(l))body.push(para(l.replace(/^#\s+/,''),'Heading1'));
    else if(/^\s*[-*]\s+/.test(l))body.push(para('• '+l.replace(/^\s*[-*]\s+/,''),'Lista'));else if(l.trim())body.push(para(l));i++}
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const hs=(id,nm,sz,lvl)=>`<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nm}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${lvl===0?240:200}" w:after="120"/><w:outlineLvl w:val="${lvl}"/></w:pPr><w:rPr><w:b/><w:color w:val="8A6532"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="22"/><w:lang w:val="pt-PT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${hs('Heading1','heading 1',32,0)}${hs('Heading2','heading 2',26,1)}${hs('Heading3','heading 3',23,2)}<w:style w:type="paragraph" w:styleId="Lista"><w:name w:val="Lista"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360"/><w:jc w:val="left"/></w:pPr></w:style><w:style w:type="table" w:styleId="Tabela"><w:name w:val="Tabela"/><w:tblPr><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
  const files=[{name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name:'word/_rels/document.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name:'word/document.xml',data:doc},{name:'word/styles.xml',data:styles}];
  return new Blob([zipBlob(files)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})}

/* leitura de desenhos e regulamentos */
async function lerDesenhos(pid,file){const p=S.projetos[pid];if(!sampleCap||!file||!p)return;const ctl=lerCtl=new AbortController();lerModal('Ler desenhos do projeto');let r=null,err=null;
  try{const inp=await fileInputs(file);if(ctl.signal.aborted)return;const opts={signal:ctl.signal,modelTier:'default'};if(inp.images.length)opts.images=inp.images;
    r=await iaComo('ler_desenhos').json(`Lês as peças desenhadas de um projeto de arquitetura em Portugal (PDF exportado do Archicad ou semelhante): carimbo, quadro sinótico, áreas e notas. Extrai os parâmetros urbanísticos.

Texto extraído do ficheiro (pode estar incompleto${inp.images.length?'; a imagem da primeira página segue em anexo':''}):
"""
${inp.text||'(sem texto)'}
"""

Responde só com um objeto JSON neste formato, com números (ponto decimal) ou null quando o valor não aparece:
{${PARAMS.map(([k,l])=>`"${k}_proposto":null,"${k}_licenciado":null`).join(',')},"uso":"uso proposto ou \\"\\"","resumo":"resumo do que os desenhos mostram (programa, pisos, materiais indicados), até 800 caracteres"}
Significado das chaves: ${PARAMS.map(([k,l,u])=>k+' = '+l+' ('+u+')').join('; ')}. "licenciado" é o valor aprovado anteriormente, se o desenho o mostrar. Não inventes valores.`,opts)}catch(e){err=e}
  if(ctl.signal.aborted||(err&&err.code==='cancelled'))return;lerCtl=null;closeModal();
  if(err||!r||typeof r!=='object'){toast(lerErr(err));return}
  const q=S.projetos[pid],L=licOf(q),par=Object.assign({},L.par||{});let n=0;
  PARAMS.forEach(([k])=>{const a=r[k+'_proposto'],b=r[k+'_licenciado'],v=Object.assign({},par[k]||{});if(a!=null&&a!==''&&isFinite(num(a))){v.prop=num(a);n++}if(b!=null&&b!==''&&isFinite(num(b))){v.lic=num(b);n++}par[k]=v});
  setLic(q,{par,resumoDesenhos:String(r.resumo||'').slice(0,1200),usoProposto:L.usoProposto||String(r.uso||''),desenhosLidos:today()});render();toast(n?'Desenhos lidos: '+n+' valor(es) preenchidos. Confirme o quadro.':'Não encontrei parâmetros nos desenhos. Preencha o quadro à mão.')}
async function lerRegulamento(pid,file){const p=S.projetos[pid];if(!file||!p)return;toast('A ler o documento…');
  try{const inp=await fileInputs(file);const t=String(inp.text||'').trim();if(!t){toast('Este PDF não tem texto que se possa ler (pode ser digitalizado).');return}
    const L=licOf(S.projetos[pid]);setLic(S.projetos[pid],{bases:(L.bases||[]).concat([{nome:file.name||'documento',texto:t.slice(0,15000)}]).slice(-4)});render();toast('Documento guardado como informação de base (primeiras 4 páginas).')}
  catch(e){toast(lerErr(e))}}

// Regime fiscal: o escolhido, ou pelo nome da empresa (Lda, S.A., Unipessoal → sociedade).
function regimeEmp(C){return C.regime||(/\b(lda|s\.?\s?a|unipessoal)\b\.?/i.test(String(C.denominacao||C.nome||''))?'sociedade':'independente')}
// Sair das Definições com alterações por guardar: pergunta antes.
function defsTravar(){if(!ui.defsSujo||location.hash==='#definicoes')return false;ui.defsDestino=location.hash;history.replaceState(null,'','#definicoes');
  showModal(`<div class="mh"><h2>Alterações por guardar</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div><div class="mb"><p style="margin:0">Alterou dados nas Definições e ainda não os guardou. O que quer fazer?</p></div><div class="mf">${btn('Continuar a editar','closeModal')}<span class="sp"></span>${btn('Descartar e sair','defsDescartar',{sair:1})}${btn('Guardar e sair','saveDefs',{sair:1},'primary')}</div>`);return true}
// Definições › Atividade: só o que muda o menu. O regime e as taxas (Segurança Social, IRS, IRC) estão em
// Gestão › Contas com o Estado, onde são usados (pedido do Luís, 15/12/2026).
function vAtiv(){const C=cfg();return`<div class="card"><div class="ch"><h3>Atividade</h3></div><div class="cb"><p class="muted" style="margin-top:0">Escolha o que aparece no menu. O regime e as taxas de impostos estão em Gestão › Contas com o Estado.</p><div class="grid3">
  <div class="fld"><label for="a-atividade">A empresa trabalha em</label><select id="a-atividade">${[['ambos','Projeto e obra'],['obra','Só obra (construção)'],['projeto','Só projeto (arquitetura e engenharia)']].map(([a,b])=>`<option value="${a}"${(C.atividade||'ambos')===a?' selected':''}>${b}</option>`).join('')}</select></div></div></div></div>`}
function vImpostos(){const C=cfg(),sel=(k,l,o,v,h='')=>`<div class="fld"><label for="a-${k}">${l}</label><select id="a-${k}">${o.map(([a,b])=>`<option value="${a}"${String(v)===String(a)?' selected':''}>${b}</option>`).join('')}</select>${h?`<small>${h}</small>`:''}</div>`,inp=(k,l,h='')=>`<div class="fld"><label for="a-${k}">${l}</label><input id="a-${k}" type="number" step="any" value="${esc(blank(C[k])?'':C[k])}">${h?`<small>${h}</small>`:''}</div>`;
  const rg=regimeEmp(C);return`<div class="card reg-${rg}" id="regime-taxas"><div class="ch"><h3>Regime e taxas</h3>${btn('Guardar','saveAtiv',{},'sm primary')}</div><div class="cb"><p class="muted" style="margin-top:0">Servem só para as estimativas desta página. Confirme-as com o seu contabilista.</p><div class="grid2">
  ${sel('regime','Regime',[['independente','Trabalhador independente (recibos verdes)'],['sociedade','Sociedade (IRC)']],rg).replace('<select ','<select data-ch="regimeVer" ')}
  ${sel('ssAjuste','Base da Segurança Social',[['0.75','Reduzida 25 %'],['1','Normal'],['1.25','Aumentada 25 %']],String(C.ssAjuste||1)).replace('class="fld"','class="fld rg-ind"')}${sel('irsBase','IRS calculado sobre',[['lucro','O lucro (recebido menos despesas)'],['rec','O recebido']],C.irsBase||'lucro').replace('class="fld"','class="fld rg-ind"')}
  ${[inp('irsTaxa','Taxa média de IRS (%)','Indicada pelo contabilista.'),inp('irsJovem','IRS Jovem: parte isenta (%)','0 se não se aplica.'),inp('irsJovemLim','IRS Jovem: limite anual (€)','Valor indicado pelo contabilista. Vazio: 29 000 €.')].map(x=>x.replace('class="fld"','class="fld rg-ind"')).join('')}${inp('ircTaxa','Taxa de IRC (%)','Indicada pelo contabilista.').replace('class="fld"','class="fld rg-soc"')}</div></div></div>`}

const VIEWS={equipamentos:()=>'',avisos:vAvisos,resultados:vRes,historico:vHist,painel:vPainel,obras:vObras,aprovacoes:vAprov,faturacao:vFat,precos:vPrecos,definicoes:vDefs,ajuda:vAjuda,planeamento:vPlan,presencas:vPres,faturas:vFatRec,clientes:()=>vCad('clientes'),fornecedores:()=>vCad('fornecedores'),subempreiteiros:()=>vCad('subempreiteiros'),trabalhadores:()=>vCad('trabalhadores'),equipas:()=>vCad('equipas'),colaboradores:()=>vCad('colaboradores'),projetos:vProjetos,licenciamento:vLic,mensagens:vMsgsAll,despesas:vDesp,estado:vEstado};
function render(){if(location.hash==='#tutorial'){try{history.replaceState(null,'',location.pathname+location.search+'#painel')}catch(e){location.hash='#painel'}tutAsked=true;setTimeout(()=>tutResume(),0)}
  route=(location.hash||'#painel').slice(1)||'painel';document.body.classList.toggle('dono',role==='dono');paintNav();paintSync();paintUndo();const v=$('#view'),a=document.activeElement,fid=a&&a.id&&a.closest('#view')?a.id:'';
  if(mode==='login'||mode==='semempresa'||mode==='cliente'){document.body.classList.add('entrar');v.innerHTML=mode==='login'?vLogin():mode==='semempresa'?vSemEmpresa():vCliBreve();const f=$('#lg-e')||$('#lg-p')||$('#lg-empId');if(f&&!f.value)try{f.focus()}catch(e){}return}
  if(!ready()){v.innerHTML=`<div class="empty"><h3>A carregar os dados…</h3>${slow?'<p>Os dados ainda não responderam. A página continua a tentar; não é preciso recarregar.</p>':''}</div>`;return}
  paintPerfil();if(!perfil){document.body.classList.add('entrar');v.innerHTML=vEntrar();return}document.body.classList.remove('entrar');
  if(!convRotaOk(route)){location.hash='#'+homeDe();return}
  const rx=window.LPJ_REACT?window.LPJ_REACT.screenFor(route,role):null;
  if(rx){if(!v.querySelector('#rx-view'))v.innerHTML='<div id="rx-view"></div>'+credit();window.LPJ_REACT.show(rx);paintRgpd()}
  else{if(window.LPJ_REACT)window.LPJ_REACT.show(null);
  v.innerHTML=(route.startsWith('obra-')?vObra(route.slice(5)):route.startsWith('projeto-')?vProjeto(route.slice(8)):(VIEWS[route]||(ativ()==='projeto'?vProjetos:vPainel))())+credit();paintRgpd();if(window.LPJ_REACT)window.LPJ_REACT.refresh()};
  if(!tutAsked&&role!=='dono'&&ativ()!=='projeto'){tutAsked=true;if(!tut&&!$('#modal-root').firstChild)tutWelcome()}tutTick();
  if(fid){const el=document.getElementById(fid);if(el){el.focus();try{const n=el.value.length;el.setSelectionRange(n,n)}catch(e){}}}}
function boot(){
  try{if(localStorage.getItem('lpjcdb-reset')!==RESET_V){[TUT_KEY,LKEY,'lpjcdb-data','lpjcdb-role','lpjcdb-rgpd'].forEach(k=>{const v=localStorage.getItem(k);if(v!=null&&k===LKEY)localStorage.setItem('lpjcdb-dados-copia-'+RESET_V,v);localStorage.removeItem(k)});localStorage.setItem('lpjcdb-reset',RESET_V)}}catch(e){}
  tutLoad();document.addEventListener('click',tutBlock,true);
  ['input','change'].forEach(ev=>document.addEventListener(ev,()=>{if(tutOn())tutFields()},true));
  ['pedCopy','pedPdf'].forEach(k=>{const f=ACT[k];if(f)ACT[k]=function(){if(tutOn()){tut.f.pedOut=1;tutSave()}const r=f.apply(this,arguments);setTimeout(tutTick,0);return r}});
  try{const t=localStorage.getItem('lpjcdb-theme');if(t)document.documentElement.dataset.theme=t;const r=localStorage.getItem('lpjcdb-role');if(r&&ROLES[r])role=r}catch(e){}
  if(window.LPJ_LOGO)$$('img.lpjlogo').forEach(i=>{i.style.display='';i.src=LOGO});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b){const f=ACT[b.dataset.act];if(f){e.preventDefault();const own=opStart('');try{f(b.dataset,b)}finally{if(own)opEnd()}}return}
    if(e.target.closest('#nav a'))document.body.classList.remove('nav-open')});
  document.addEventListener('change',e=>{const f=CH[e.target.dataset.ch];if(f){const own=opStart('');try{f(e.target)}finally{if(own)opEnd()}}});
  document.addEventListener('input',e=>{const t=e.target;if(t.dataset.in==='q'){ui.q[t.dataset.e]=t.value;render()}
    else if(artD&&t.closest('#artf')){readArt();$('#art-sum').innerHTML=artSum()}
    else if(autoD&&t.closest('#autof')){readAuto();$('#auto-sum').innerHTML=autoSum()}
    else if(cotD&&t.closest('#cotf'))readCot();
    else if(mctx&&t.id==='f-valor')updCompInfo()});
  document.addEventListener('submit',e=>{if(e.target.id!=='mform')return;e.preventDefault();const c=mctx,v=readForm(c.fields,e.target),miss=c.fields.find(f=>f.req&&blank(v[f.k]));
    if(miss){$('#merr').textContent='Preencha o campo "'+miss.l+'".';return}const ve=c.validate&&c.validate(v);if(ve){$('#merr').textContent=ve;return}const own=opStart('');try{c.onSave(v)}finally{if(own)opEnd()}closeModal();render()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#modal-root').firstChild)closeModal();
    else if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&String(e.key).toLowerCase()==='z'&&!$('#modal-root').firstChild&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'')){e.preventDefault();doUndo()}});
  window.addEventListener('hashchange',()=>{if(defsTravar())return;$('#view').scrollTop=0;render()});
  window.addEventListener('beforeunload',e=>{if(ui.defsSujo){e.preventDefault();e.returnValue=''}});
  document.addEventListener('input',e=>{const t=e.target;if(route==='definicoes'&&t&&t.id&&(/^d-/.test(t.id)||t.id==='a-atividade')&&t.type!=='file'){if(!ui.defsSujo){ui.defsSujo=true;const b=$('#defs-barra');if(b)b.hidden=false}}},true);
  paintNav();paintSync();initStore();
}

/* ---------- ponte para os ecrãs em React (src/react) ---------- */
// Os ecrãs React leem os dados e as funções da aplicação através de window.LPJ.
window.LPJ={
 get S(){return S},
 get ui(){return ui},
 get DEMO(){return DEMO},
 get avisosGrupos(){return avisosGrupos},
 get fatRow(){return fatRow},
 get autoBtns(){return autoBtns},
 get role(){return role},
 get perfil(){return perfil},
 get route(){return route},
 get mode(){return mode},
 get membro(){return membro},
 get eu(){return eu},
 get sampleCap(){return sampleCap},
 get P10(){return P10},
 get PERFIS(){return PERFIS},
 get NAV(){return NAV},
 get ICONS(){return ICONS},
 get PSEC(){return PSEC},
 get PASTAS(){return PASTAS},
 get PASTAS_EN(){return PASTAS_EN},
 get DES_FASES(){return DES_FASES},
 get ESTADOS(){return ESTADOS},
 get ESTADOS_EN(){return ESTADOS_EN},
 get ECLS(){return ECLS},
 get CERT(){return CERT},
 get PRES_ST(){return PRES_ST},
 get ACT(){return ACT},
 get LOGO(){return LOGO},
 get ROLES(){return ROLES},
 get list(){return list},
 get put(){return put},
 get del(){return del},
 get uid(){return uid},
 get num(){return num},
 get blank(){return blank},
 get round2(){return round2},
 get sum(){return sum},
 get eur(){return eur},
 get nf(){return nf},
 get fdate(){return fdate},
 get fdt(){return fdt},
 get today(){return today},
 get addDays(){return addDays},
 get diffDays(){return diffDays},
 get seg(){return seg},
 get cfg(){return cfg},
 get can(){return can},
 get navOn(){return navOn},
 get ativ(){return ativ},
 get tl(){return tl},
 get txL(){return txL},
 get obraCalc(){return obraCalc},
 get obraParc(){return obraParc},
 get parcValor(){return parcValor},
 get obraIva(){return obraIva},
 get obraAutos(){return obraAutos},
 get obraTma(){return obraTma},
 get autoValor(){return autoValor},
 get obraOrc(){return obraOrc},
 get byOb(){return byOb},
 get fotosOb(){return fotosOb},
 get msgsOb(){return msgsOb},
 get naoLidasCli(){return naoLidasCli},
 get naoLidasEq(){return naoLidasEq},
 get pendCli(){return pendCli},
 get propsPed(){return propsPed},
 get prpCli(){return prpCli},
 get prpIva(){return prpIva},
 get seenGet(){return seenGet},
 get axUrl(){return axUrl},
 get isImg(){return isImg},
 get openAnexo(){return openAnexo},
 get storeFile(){return storeFile},
 get anexoErr(){return anexoErr},
 get toast(){return toast},
 get render(){return render},
 get msgAdd(){return msgAdd},
 get cliNome(){return cliNome},
 get nowIso(){return nowIso},
 get pAprovar(){return pAprovar},
 get pRejeitar(){return pRejeitar},
 get pInfo(){return pInfo},
 get pEscolher(){return pEscolher},
 get pEscolhaView(){return pEscolhaView},
 get msgTraduzir(){return msgTraduzir},
 get avisosN(){return avisosN},
 get isDoc(){return isDoc},
 get cVenc(){return cVenc},
 get planosDia(){return planosDia},
 get presId(){return presId},
 get presCalc(){return presCalc},
 get hm(){return hm},
 get openForm(){return openForm},
 get askConfirm(){return askConfirm},
 get zipAx(){return zipAx},
 get ataPdf(){return ataPdf},
 get perfilAtual(){return perfilAtual},
 get isoOk(){return isoOk},
 get filaN(){return filaN},
 get filaEnviar(){return filaEnviar},
 get CORES(){return CORES},
 get ATIVAS(){return ATIVAS},
 get projDaObra(){return projDaObra},
 get tabOrc(){return tabOrc},
 get tabAutos(){return tabAutos},
 get tabPag(){return tabPag},
 get tabTma(){return tabTma},
 get tabCustos(){return tabCustos},
 get tabTes(){return tabTes},
 get tabCli(){return tabCli},
 get DIAS(){return DIAS},
 get wd(){return wd},
 get fdm(){return fdm},
 get conflitos(){return conflitos},
 get planDe(){return planDe},
 get planCusto(){return planCusto},
 get verCustoMO(){return verCustoMO},
 get axBlob(){return axBlob},
 get selOrc(){return selOrc},
 get orcTotais(){return orcTotais},
 get artPreco(){return artPreco},
 get artCusto(){return artCusto},
 get ORC_ST(){return ORC_ST},
 get MARCAS(){return MARCAS},
 get sb(){return sb},
 get empId(){return empId},
 get AUTO_ST(){return AUTO_ST},
 get ACLS(){return ACLS},
 get autoDecisoes(){return autoDecisoes},
 get autoTemAprovacao(){return autoTemAprovacao},
 get parcBase(){return parcBase},
 get parcAtraso(){return parcAtraso},
 get PARC_ST(){return PARC_ST},
 get projCalc(){return projCalc},
 get resCard(){return resCard},
 get moCard(){return moCard},
 get comCard(){return comCard},
 get tesouraria(){return tesouraria},
 get fmes(){return fmes},
 get iaLocal(){return iaLocal},
 get iaEstadoAtual(){return iaEstadoAtual},
 get iaMesAtual(){return iaMesAtual},
 get iaEnvolver(){return iaEnvolver},
 get iaRegistar(){return iaRegistar},
 get cFotos(){return cFotos},
 get cDes(){return cDes},
 get cDocs(){return cDocs},
 get cOrcs(){return cOrcs},
 get cEsc(){return cEsc},
 get equipaOb(){return equipaOb},
 get tocEstado(){return tocEstado},
 get tocCarregar(){return tocCarregar},
 get tocChamar(){return tocChamar},
 setUi(patch){Object.assign(ui,patch);render()}
};
if(typeof module!=='undefined'&&module.exports)module.exports={parcValor,parcBase,obraResultado,avisosGrupos,xlsxBytes,zipBlob,crc32,fromLeitura,matchForn,comValor,put,del,doUndo,opStart,opEnd,undoStack:()=>undoStack,obraSheets,resSheets,missEn,tl,pedItensFor:(ob,ate,lang)=>{pedD={ob,ate,off:new Set(),lang};const r=pedItens();pedD=null;return r},pedTextoFor:(ob,ate,lang)=>{pedD={ob,ate,off:new Set(),lang};const r=pedTexto();pedD=null;return r},propHtml,S,semExemplos,exemplos,obraCalc,orcTotais,tesouraria,alertas,autoValor,fatCsv,artCusto,artPreco,presCalc,planCusto,conflitos,cTotal,fatRecCsv,custoMO,hf,seg,ui,COLS,setNow:v=>{NOW=v}};
else boot();
