'use strict';
/* ---------- histórico e anular ---------- */
const COL_L={fichas:'Fichas técnicas',mapas:'Mapas',media3d:'3D e vídeos',modelos:'Modelos IFC',ocorrencias:'Ocorrências',materiais:'Materiais da obra',reunioes:'Reuniões',equipamentos:'Equipamentos',equipcustos:'Custos de equipamento',equiphoras:'Horas de máquina',clientes:'Clientes',fornecedores:'Fornecedores',subempreiteiros:'Subempreiteiros',trabalhadores:'Trabalhadores',equipas:'Equipas',recursos:'Recursos',artigostipo:'Artigos-tipo',obras:'Obras',orcamentos:'Orçamento',autos:'Autos',custos:'Custos e faturas',tma:'Trabalhos a mais',planos:'Planeamento',presencas:'Presenças',parcelas:'Pagamentos do cliente',comissoes:'Comissões',projetos:'Projetos',fases:'Fases de honorários',partes:'Partes de colaboradores',colaboradores:'Colaboradores',despesas:'Despesas gerais',docs:'Documentos de licenciamento',fotos:'Fotografias',desenhos:'Desenhos',atas:'Atas',etapas:'Calendário da obra',prazos:'Alterações de prazo',documentos:'Documentos da obra',pedidos:'Pedidos de orçamento',propostas:'Orçamentos de fornecedores',escolhas:'Escolhas de materiais',mensagens:'Mensagens',config:'Definições'};
const FIELD_L={estado:'estado',pago:'pagamento',recebido:'recebimento',prevReceb:'data prevista de recebimento',valor:'valor',pct:'percentagem',data:'data',pagPrev:'vencimento',faturaNum:'n.º da fatura',faturaData:'data da fatura',faturaAnexo:'PDF da fatura',anexo:'anexo',entrada:'entrada',saida:'saída',pausa:'pausa',nome:'nome',designacao:'designação',desc:'descrição',capitulos:'artigos',linhas:'quantidades',trabalhadores:'trabalhadores',pagoEm:'pagamento',recebidoEm:'recebimento',lancado:'lançamento nos custos',nota:'nota',conclusao:'conclusão',inicio:'início',custoHora:'custo-hora',ativo:'ativo',arquivada:'arquivo',valorAdjudicado:'valor adjudicado',assumido:'custo assumido',base:'base',numDoc:'n.º do documento',margem:'margem',encargos:'encargos',iva:'IVA'};
let curOp=null,undoStack=[],undoing=false,userCap=null,meId='';
function opStart(label){if(curOp)return false;curOp={label:label||'',ch:[]};return true}
function opEnd(){const op=curOp;curOp=null;if(!op||!op.ch.length)return;
  if(!undoing){undoStack.push(op);if(undoStack.length>30)undoStack.shift()}
  logHist(op);paintUndo()}
function track(c,id){if(c==='historico')return;if(!curOp){opStart('');setTimeout(opEnd,0)}
  if(!curOp.ch.some(x=>x.c===c&&x.id===id))curOp.ch.push({c,id,before:S[c][id]?clone(S[c][id]):null})}
function stLabel(c,s){const m={obras:ESTADOS,autos:AUTO_ST,orcamentos:ORC_ST,parcelas:{prevista:'Prevista',faturada:'Faturada',paga:'Paga'},comissoes:{prevista:'Prevista',faturada:'Faturada',recebida:'Recebida'},tma:{proposto:'Proposto',aprovado:'Aprovado',rejeitado:'Rejeitado',confirmar:'Por confirmar'},pedidos:{preparacao:'Em preparação',decidir:'Para decidir',aprovado:'Aprovado',rejeitado:'Rejeitado'},propostas:{preparacao:'Em preparação',decidir:'Para decidir',aprovado:'Aprovado','nao-escolhido':'Não escolhido',rejeitado:'Rejeitado'},escolhas:{preparacao:'Em preparação',decidir:'Para decidir',aprovado:'Escolhida',rejeitado:'Rejeitada'},prazos:{proposto:'Para aprovar',aprovado:'Aprovada',rejeitado:'Rejeitada',informado:'Comunicada'},projetos:{proposta:'Proposta',adjudicado:'Adjudicado','em-curso':'Em curso',concluido:'Concluído',cancelado:'Cancelado'},fases:{prevista:'Por faturar',faturada:'Faturada',recebida:'Recebida'}}[c];
  if(c==='presencas')return(PRES_ST[s]||[s])[0];return m&&m[s]||s}
function recLabel(c,r,id){if(!r)return id;const ob=S.obras[r.obraId],oc=ob?ob.codigo+' · ':'';
  switch(c){case'presencas':return oc+((S.trabalhadores[r.trabalhadorId]||{}).nome||'?')+', '+fdate(r.data);
    case'autos':return oc+'Auto n.º '+r.numero;case'orcamentos':return oc+'Versão '+r.versao;case'planos':return oc+fdate(r.data);case'config':return'Empresa';
    case'custos':return oc+(r.numDoc?(r.tipoDoc||'Documento')+' '+r.numDoc:(r.desc||''));
    case'obras':return(r.codigo||'')+' '+(r.designacao||'');
    default:return oc+(r.nome||r.designacao||r.desig||r.desc||id)}}
function chMsg(x){const a=S[x.c][x.id]||null,b=x.before,base=(COL_L[x.c]||x.c)+' · '+recLabel(x.c,a||b,x.id);
  if(!b&&!a)return'';if(!b)return base+': criado';if(!a)return base+': apagado';
  const ks=[...new Set(Object.keys(a).concat(Object.keys(b)))].filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));if(!ks.length)return'';
  if(ks.includes('estado')&&a.estado)return base+': passou a "'+stLabel(x.c,a.estado)+'"';
  const fl=[...new Set(ks.map(k=>FIELD_L[k]).filter(Boolean))];return base+': alterado'+(fl.length?' ('+fl.slice(0,4).join(', ')+')':'')}
function logHist(op){const ms=op.ch.map(chMsg).filter(Boolean);if(!ms.length)return;
  const r0=op.ch.map(x=>S[x.c][x.id]||x.before).find(r=>r&&(r.obraId||S.obras[r.id]));
  const id=uid(),e={id,at:new Date().toISOString(),who:meId||'',perfil:role,msg:(op.label?op.label+': ':'')+ms.slice(0,4).join('; ')+(ms.length>4?' e mais '+(ms.length-4)+' alterações':''),obraId:r0?(r0.obraId||r0.id):'',n:ms.length};
  S.historico[id]=e;queue('historico',id);
  const hs=list('historico');if(mode==='local'&&hs.length>400)hs.sort((x,y)=>String(x.at).localeCompare(String(y.at))).slice(0,hs.length-400).forEach(h=>{delete S.historico[h.id];queue('historico',h.id)})}
function paintUndo(){const b=$('#undo');if(!b)return;const op=undoStack[undoStack.length-1];b.disabled=!op;b.title=op?'Anular: '+(op.ch.map(chMsg).filter(Boolean)[0]||'última alteração'):'Não há nada para anular'}
function doUndo(){const op=undoStack.pop();if(!op){toast('Não há nada para anular.');return}
  if(!curOp)opStart('');curOp.label='Anulado';undoing=true;
  [...op.ch].reverse().forEach(x=>{if(x.before)put(x.c,x.id,clone(x.before));else if(S[x.c][x.id])del(x.c,x.id)});
  opEnd();undoing=false;paintUndo();render();toast('Alteração anulada.')}
function vHist(){if(!can('defs'))return noAccess();const fo=ui.histObra||'';
  const hs=list('historico').filter(h=>!fo||h.obraId===fo).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,300);
  const obs=list('obras').sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  const t=h=>{const d=new Date(h.at);return isNaN(d)?'—':fdate(h.at.slice(0,10))+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
  const html=`<div class="wrap">${head('Conta','Histórico de alterações',`<select id="hist-obra" data-ch="histObra" aria-label="Obra" style="width:auto"><option value="">Todas as obras</option>${obs.map(o=>`<option value="${esc(o.id)}"${fo===o.id?' selected':''}>${esc(o.codigo+' · '+o.designacao)}</option>`).join('')}</select>`)}
  <div class="note">${mode==='db'||mode==='cloud'?'Fica registado quem fez cada alteração e quando.':'Nesta versão não há contas: fica registado o perfil escolhido em "Ver como". O histórico fica guardado neste browser (as últimas 400 alterações).'} O botão Anular, no topo, desfaz as últimas alterações feitas nesta janela.</div>
  <div class="card">${hs.length?`<div class="tw"><table><thead><tr><th>Quando</th><th>Quem</th><th>Obra</th><th>Alteração</th></tr></thead><tbody>${hs.map(h=>`<tr><td class="nw">${t(h)}</td><td>${h.who?`<span data-who="${esc(h.who)}">…</span><div class="muted" style="font-size:11px">${esc(ROLES[h.perfil]||'')}</div>`:esc(ROLES[h.perfil]||'—')}</td><td class="mono nw">${esc((S.obras[h.obraId]||{}).codigo||'—')}</td><td>${esc(h.msg)}</td></tr>`).join('')}</tbody></table></div>`:empty('Sem alterações registadas','As alterações feitas a partir de agora ficam registadas aqui.')}</div></div>`;
  setTimeout(fillWho,0);return html}
async function fillWho(){const els=$$('[data-who]');if(!els.length)return;const ids=[...new Set(els.map(e=>e.dataset.who))];let ps={};
  try{if(userCap)ps=await userCap.profiles(ids)||{}}catch(e){}
  els.forEach(e=>{const p=ps[e.dataset.who];e.textContent=(p&&p.name)||(e.dataset.who===meId?'Eu':'Utilizador')})}

/* ---------- pagamentos do cliente por parcelas ---------- */
const PARC_ST={prevista:['Prevista',''],faturada:['Faturada','acc'],paga:['Paga','ok']};
const obraParc=ob=>list('parcelas').filter(p=>p.obraId===ob.id).sort((a,b)=>(num(a.ordem)-num(b.ordem))||String(a.data).localeCompare(String(b.data)));
const obraIva=ob=>blank(ob.ivaAutos)?num(cfg().iva):num(ob.ivaAutos);
function parcBase(ob){const orc=obraOrc(ob),T=orc?orcTotais(orc):null;return(T?T.venda:num(ob.valorAdjudicado))+sum(obraTma(ob).filter(t=>t.estado==='aprovado'),t=>num(t.valor))}
function parcValor(p,ob){ob=ob||S.obras[p.obraId]||{id:p.obraId};if(p.estado!=='prevista'&&!blank(p.valorFixado))return num(p.valorFixado);return blank(p.pct)?num(p.valor):round2(parcBase(ob)*num(p.pct)/100)}
const parcAtraso=p=>p.estado!=='paga'&&!!p.data&&p.data<today();
const parcPill=p=>parcAtraso(p)?pill(p.estado==='faturada'?'Faturada · em atraso':'Em atraso','bad'):pill(PARC_ST[p.estado][0],PARC_ST[p.estado][1]);
function tabPag(ob){const ps=obraParc(ob),ed=can('fat',2),iva=obraIva(ob),base=parcBase(ob),comPct=ps.filter(p=>!blank(p.pct)),pct=sum(comPct,p=>num(p.pct)),tot=sum(ps,p=>parcValor(p,ob));
  if(!ps.length)return`<div class="card">${empty('Sem plano de pagamentos','Para obras pagas por fases (por exemplo 30 % na adjudicação, 40 % a meio e 30 % no fim), crie aqui o plano: cada parcela tem data prevista, fatura e pagamento. Nas obras medidas por autos, este separador pode ficar vazio.',ed?btn('Criar plano por percentagens','parcPlano',{ob:ob.id},'primary')+' '+btn('+ Parcela','newParc',{ob:ob.id}):'')}</div>`;
  const pagas=sum(ps.filter(p=>p.estado==='paga'),p=>parcValor(p,ob)),atr=ps.filter(parcAtraso);
  return`<div class="kpis">${kpi('Plano',eur(tot*(1+iva/100)),'com IVA · '+eur(tot)+' sem IVA','hl')}${kpi('Pago',eur(pagas*(1+iva/100)),nf(tot?pagas/tot*100:0,0)+' % do plano','ok')}${kpi('Em falta',eur((tot-pagas)*(1+iva/100)),atr.length?atr.length+' parcela(s) em atraso':'nada em atraso',atr.length?'bad':'')}</div>
  <div class="card"><div class="ch"><h3>Plano de pagamentos do cliente</h3><div class="actions">${btn('Pedido de pagamento','pedido',{ob:ob.id})}${ed?btn('+ Parcela','newParc',{ob:ob.id},'primary'):''}</div></div>
  <div class="tw"><table><thead><tr><th>Parcela</th><th class="r">%</th><th class="r">Valor s/ IVA</th><th class="r">Total c/ IVA</th><th>Data prevista</th><th>Estado</th><th>Fatura</th><th></th></tr></thead><tbody>${ps.map((p,i)=>{const v=parcValor(p,ob);
    return`<tr><td><strong>${i+1}. ${esc(p.desc)}</strong>${p.nota?`<div class="muted" style="font-size:11.5px">${esc(p.nota)}</div>`:''}</td><td class="r">${blank(p.pct)?'—':nf(p.pct,1)+' %'}</td><td class="r">${eur(v)}</td><td class="r">${eur(v*(1+iva/100))}</td><td>${fdate(p.data)}</td><td>${parcPill(p)}${p.pagoEm?`<div class="muted" style="font-size:11px">${fdate(p.pagoEm)}</div>`:''}</td><td>${p.faturaNum?esc(p.faturaNum)+`<div class="muted" style="font-size:11px">${fdate(p.faturaData)}</div>`:'—'}${p.faturaAnexo?' '+anexoBtn('parcelas',p.id,'faturaAnexo'):''}</td>
    <td class="r nw">${ed?(p.estado==='prevista'?btn('Registar fatura','parcFat',{id:p.id},'sm')+' ':'')+(p.estado!=='paga'?btn('Registar pagamento','parcPagar',{id:p.id},'sm primary')+' ':'')+btn('Editar','editParc',{ob:ob.id,id:p.id},'sm'):''}</td></tr>`}).join('')}
  <tr class="tot"><td>Total</td><td class="r ${comPct.length&&Math.abs(pct-100)>0.01?'neg':''}">${comPct.length?nf(pct,1)+' %':'—'}</td><td class="r">${eur(tot)}</td><td class="r">${eur(tot*(1+iva/100))}</td><td colspan="4"></td></tr></tbody></table></div>
  <div class="cb muted" style="font-size:12px">As percentagens aplicam-se ao valor adjudicado, com os trabalhos a mais aprovados: ${eur(base)} sem IVA. IVA de ${nf(iva,0)} %. Ao registar a fatura, o valor da parcela fica fixo.${comPct.length&&Math.abs(pct-100)>0.01?' Atenção: as percentagens somam '+nf(pct,1)+' %, não 100 %.':''}</div></div>`}
function parcForm(obId,id){const ob=S.obras[obId],p=id?S.parcelas[id]:{id:uid(),obraId:obId,estado:'prevista',ordem:obraParc(ob).length+1,data:''};
  openForm({title:id?'Parcela':'Nova parcela',values:p,wide:1,fields:[{k:'desc',l:'Descrição',req:1,ph:'ex.: Adjudicação, Conclusão da estrutura…'},{k:'descEn',l:'Descrição em inglês',hint:'Usada quando o cliente recebe os documentos em inglês.'},
    {k:'pct',l:'Percentagem (%)',t:'number',hint:'Do valor adjudicado ('+eur(parcBase(ob))+' sem IVA). Deixe vazio para usar um valor fixo.'},{k:'valor',l:'Valor fixo sem IVA (€)',t:'number',hint:'Só se não usar percentagem.'},{k:'data',l:'Data prevista de pagamento',t:'date'},{k:'ordem',l:'Ordem',t:'number'},{k:'nota',l:'Nota',full:1,hint:'Aparece no plano, no portal e no pedido de pagamento.'}],
    validate:v=>blank(v.pct)&&blank(v.valor)?'Indique a percentagem ou o valor da parcela.':'',
    onSave:v=>put('parcelas',p.id,Object.assign({},p,v)),onDelete:id&&p.estado==='prevista'?()=>del('parcelas',p.id):null})}
function parcPlanoForm(obId){const ob=S.obras[obId],ini=ob.inicio||today(),fim=ob.conclusao&&ob.conclusao>ini?ob.conclusao:addDays(ini,90);
  openForm({title:'Criar plano de pagamentos',intro:'Escreva a divisão em percentagens, separadas por barras. As datas ficam distribuídas entre a primeira e a última; depois pode acertar cada parcela.',values:{divisao:'30 / 40 / 30',primeira:ini,ultima:fim},
    fields:[{k:'divisao',l:'Divisão (%)',req:1,full:1,ph:'30 / 40 / 30',hint:'Tem de somar 100. Valor adjudicado: '+eur(parcBase(ob))+' sem IVA.'},{k:'primeira',l:'Data da primeira parcela',t:'date',req:1},{k:'ultima',l:'Data da última parcela',t:'date',req:1}],
    validate:v=>{const ps=String(v.divisao).split(/[\/;+\s]+/).filter(Boolean).map(num);if(!ps.length||ps.some(x=>x<=0))return'Escreva as percentagens separadas por barras, por exemplo 30 / 40 / 30.';if(Math.abs(sum(ps,x=>x)-100)>0.01)return'As percentagens somam '+nf(sum(ps,x=>x),1)+' %. Têm de somar 100 %.';if(v.ultima<v.primeira)return'A última data tem de ser depois da primeira.';return''},
    onSave:v=>{const ps=String(v.divisao).split(/[\/;+\s]+/).filter(Boolean).map(num),n=ps.length,span=diffDays(v.primeira,v.ultima),o0=obraParc(ob).length;
      ps.forEach((x,i)=>{const id=uid(),last=i===n-1&&n>1,first=i===0;put('parcelas',id,{id,obraId:obId,ordem:o0+i+1,estado:'prevista',pct:x,desc:n===1?'Pagamento único':first?'Adjudicação':last?'Conclusão da obra':'Fase '+(i+1),descEn:n===1?'Single payment':first?'Contract award':last?'Completion':'Stage '+(i+1),data:n===1?v.primeira:addDays(v.primeira,Math.round(span*i/(n-1)))})});
      toast(n+' parcelas criadas.')}})}
function parcFatForm(id){const p=S.parcelas[id],ob=S.obras[p.obraId];
  openForm({title:'Fatura da parcela "'+p.desc+'"',intro:'Registe a fatura que emitiu no seu programa de faturação certificado. Valor da parcela: '+eur(parcValor(p,ob))+' sem IVA.',values:{faturaNum:p.faturaNum||'',faturaData:p.faturaData||today(),faturaAnexo:p.faturaAnexo||''},
    fields:[{k:'faturaNum',l:'N.º da fatura',req:1,ph:'ex.: FT 2026/120'},{k:'faturaData',l:'Data da fatura',t:'date',req:1},{k:'faturaAnexo',l:'PDF da fatura',t:'file'}],
    onSave:v=>{const cur=S.parcelas[id];return saveWithFiles('parcelas',id,Object.assign({},cur,{estado:cur.estado==='paga'?'paga':'faturada',valorFixado:blank(cur.valorFixado)?parcValor(cur,ob):cur.valorFixado}),v)}})}
function parcPagarForm(id){const p=S.parcelas[id],ob=S.obras[p.obraId];
  openForm({title:'Pagamento da parcela "'+p.desc+'"',intro:'Total com IVA: '+eur(parcValor(p,ob)*(1+obraIva(ob)/100))+'.',values:{pagoEm:today()},fields:[{k:'pagoEm',l:'Pago em',t:'date',req:1}],
    onSave:v=>{const cur=S.parcelas[id];put('parcelas',id,Object.assign({},cur,{estado:'paga',pagoEm:v.pagoEm,valorFixado:blank(cur.valorFixado)?parcValor(cur,ob):cur.valorFixado}))}})}

/* ---------- comissões e resultado da obra ---------- */
const COM_ST={prevista:['Prevista',''],faturada:['Faturada','acc'],recebida:['Recebida','ok']};
const obraCom=ob=>list('comissoes').filter(x=>x.obraId===ob.id).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
const comValor=x=>blank(x.valor)?round2(num(x.base)*num(x.pct)/100):num(x.valor);
function comForm(obId,id){const c=id?S.comissoes[id]:{id:uid(),obraId:obId,estado:'prevista',data:''};
  openForm({title:id?'Comissão':'Nova comissão',wide:1,values:c,intro:'Use quando o cliente paga diretamente a um fornecedor ou subempreiteiro e a empresa recebe uma comissão sobre esse valor.',
    fields:[{k:'fornRef',l:'Fornecedor ou subempreiteiro',t:'select',o:fornOpts(),ch:'custoForn'},{k:'entidade',l:'Entidade',hint:'Preenchida com o fornecedor escolhido. Noutros casos, escreva o nome.'},{k:'desc',l:'Descrição',req:1,full:1,ph:'ex.: Cozinhas pagas pelo cliente diretamente ao fornecedor'},
      {k:'base',l:'Valor que o cliente paga ao fornecedor, sem IVA (€)',t:'number'},{k:'pct',l:'Comissão (%)',t:'number'},{k:'valor',l:'Ou valor fixo da comissão (€)',t:'number',hint:'Se preencher, substitui o cálculo pela percentagem.'},
      {k:'estado',l:'Estado',t:'select',o:Object.entries(COM_ST).map(([k,v])=>[k,v[0]])},{k:'data',l:'Data prevista de recebimento',t:'date'},{k:'faturaNum',l:'N.º da fatura da comissão'},{k:'recebidoEm',l:'Recebida em',t:'date'},{k:'nota',l:'Nota',full:1},{t:'head',l:'Anexo'},{k:'anexo',l:'Fatura ou acordo (PDF ou fotografia)',t:'file'}],
    validate:v=>blank(v.valor)&&(blank(v.base)||blank(v.pct))?'Indique o valor-base e a percentagem, ou um valor fixo.':'',
    onSave:v=>{const f=fornDe(v.fornRef);if(f&&!v.entidade)v.entidade=f.nome;if(v.recebidoEm&&v.estado!=='recebida')v.estado='recebida';return saveWithFiles('comissoes',c.id,c,v)},onDelete:id?()=>del('comissoes',c.id):null})}
function obraResultado(ob,c){c=c||obraCalc(ob);const orc=obraOrc(ob);
  const recAutos=sum(obraAutos(ob).filter(a=>CERT.includes(a.estado)&&a.recebido),a=>autoValor(a,orc)*(1-num(a.retencaoPct)/100));
  const recParc=sum(obraParc(ob).filter(p=>p.estado==='paga'),p=>parcValor(p,ob));
  const cs=list('custos').filter(x=>x.obraId===ob.id),pago=sum(cs.filter(x=>x.pago),x=>num(x.valor)),assumidos=sum(cs.filter(x=>x.assumido),x=>num(x.valor));
  const coms=obraCom(ob),comPrev=sum(coms,comValor),comReceb=sum(coms.filter(x=>x.estado==='recebida'),comValor),recebido=recAutos+recParc;
  return{recebido,pago,assumidos,comPrev,comReceb,ganhoPrev:c.adjud+comPrev-c.custoFinal,ganhoReal:recebido-pago+comReceb}}
function resCard(ob,c){const r=obraResultado(ob,c);
  return`<div class="card"><div class="ch"><h3>Resultado da obra</h3><span class="muted">Valores sem IVA</span></div><div class="cb"><div class="dl">
  <div><span>Valor adjudicado</span>${eur(c.adjud)}</div><div><span>Comissões</span>${eur(r.comPrev)}${r.comPrev?`<small class="muted" style="display:block">(${eur(r.comReceb)} recebidas)</small>`:''}</div>
  <div><span>Custo final previsto</span>${eur(c.custoFinal)}</div><div><span>Custo real até hoje</span>${eur(c.custoReal)}${r.assumidos?`<small class="muted" style="display:block">(${eur(r.assumidos)} assumidos pela empresa)</small>`:''}</div>
  <div><span>Ganho previsto</span><strong class="${r.ganhoPrev<0?'neg':''}">${eur(r.ganhoPrev)}</strong><small class="muted" style="display:block">margem ${nf(c.margemProj,1)} %</small></div>
  <div><span>Recebido do cliente</span>${eur(r.recebido)}</div><div><span>Pago a fornecedores</span>${eur(r.pago)}</div>
  <div><span>Ganho já realizado</span><strong class="${r.ganhoReal<0?'neg':''}">${eur(r.ganhoReal)}</strong></div></div>
  <p class="muted" style="margin:10px 0 0;font-size:12px">Ganho já realizado = recebido do cliente − pago a fornecedores + comissões recebidas. Custos assumidos são custos que a empresa paga sem os cobrar ao cliente (por exemplo, um erro de quantidade).</p></div></div>`}
function comCard(ob){const cs=obraCom(ob),ed=can('custos',2);if(!cs.length&&!ed)return'';
  return`<div class="card"><div class="ch"><h3>Comissões</h3>${ed?btn('+ Comissão','newCom',{ob:ob.id}):''}</div>${cs.length?`<div class="tw"><table><thead><tr><th>Entidade</th><th>Descrição</th><th class="r">Base</th><th class="r">%</th><th class="r">Comissão</th><th>Estado</th><th>Data prevista</th><th></th></tr></thead><tbody>${cs.map(x=>`<tr${ed?` class="click" data-act="editCom" data-ob="${esc(ob.id)}" data-id="${esc(x.id)}"`:''}><td>${esc(x.entidade||'—')}</td><td>${esc(x.desc)}${x.nota?`<div class="muted" style="font-size:11.5px">${esc(x.nota)}</div>`:''}</td><td class="r">${blank(x.base)?'—':eur(x.base)}</td><td class="r">${blank(x.pct)?'—':nf(x.pct,1)+' %'}</td><td class="r">${eur(comValor(x))}</td><td>${pill(COM_ST[x.estado][0],COM_ST[x.estado][1])}</td><td>${fdate(x.recebidoEm||x.data)}</td><td class="r">${x.anexo?anexoBtn('comissoes',x.id,'anexo'):''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="cb muted">Sem comissões. Registe aqui o que a empresa ganha quando o cliente paga diretamente a um fornecedor.</div>'}</div>`}
function vRes(){if(!can('custos'))return noAccess();const obs=list('obras').filter(o=>!o.arquivada&&o.estado!=='cancelada'&&o.estado!=='proposta').sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  const rs=obs.map(o=>{const c=obraCalc(o);return[o,c,obraResultado(o,c)]}),T=k=>sum(rs,x=>x[2][k]);
  return`<div class="wrap">${head('Gestão','Resultados das obras',rs.length?btn('Exportar Excel','xlsRes'):'')}
  <div class="kpis">${kpi('Adjudicado',eur(sum(rs,x=>x[1].adjud)),rs.length+' obra(s)','hl')}${kpi('Ganho previsto',eur(T('ganhoPrev')),'com as comissões')}${kpi('Ganho já realizado',eur(T('ganhoReal')),'recebido − pago + comissões',T('ganhoReal')<0?'bad':'ok')}${kpi('Custos assumidos',eur(T('assumidos')),'não cobrados ao cliente',T('assumidos')?'warn':'')}</div>
  <div class="card">${rs.length?`<div class="tw"><table><thead><tr><th>Obra</th><th class="r">Adjudicado</th><th class="r">Custo real</th><th class="r">Assumidos</th><th class="r">Comissões</th><th class="r">Ganho previsto</th><th class="r">Margem</th><th class="r">Recebido</th><th class="r">Pago</th><th class="r">Ganho realizado</th></tr></thead><tbody>${rs.map(([o,c,r])=>`<tr class="click" data-act="go" data-h="obra-${esc(o.id)}"><td>${obLabel(o)}</td><td class="r">${eur(c.adjud)}</td><td class="r">${eur(c.custoReal)}</td><td class="r">${r.assumidos?eur(r.assumidos):'—'}</td><td class="r">${r.comPrev?eur(r.comPrev):'—'}</td><td class="r ${r.ganhoPrev<0?'neg':''}">${eur(r.ganhoPrev)}</td><td class="r">${nf(c.margemProj,1)} %</td><td class="r">${eur(r.recebido)}</td><td class="r">${eur(r.pago)}</td><td class="r ${r.ganhoReal<0?'neg':''}">${eur(r.ganhoReal)}</td></tr>`).join('')}
  <tr class="tot"><td>Total</td><td class="r">${eur(sum(rs,x=>x[1].adjud))}</td><td class="r">${eur(sum(rs,x=>x[1].custoReal))}</td><td class="r">${eur(T('assumidos'))}</td><td class="r">${eur(T('comPrev'))}</td><td class="r">${eur(T('ganhoPrev'))}</td><td></td><td class="r">${eur(T('recebido'))}</td><td class="r">${eur(T('pago'))}</td><td class="r">${eur(T('ganhoReal'))}</td></tr></tbody></table></div><div class="cb muted" style="font-size:12px">Valores sem IVA. Obras adjudicadas, em curso, suspensas e concluídas.</div>`:empty('Sem obras adjudicadas','Os resultados aparecem quando houver obras adjudicadas.')}</div></div>`}

/* ---------- avisos de pagamento ---------- */
function avisoDias(){let n=7;try{n=+localStorage.getItem('lpjcdb-avisodias')||7}catch(e){}return ui.avisoDias||n}
function avisosItens(){const hoje=today(),out=[];
  list('obras').filter(o=>!o.arquivada).forEach(ob=>{const cli=S.clientes[ob.clienteId]||{},prazo=blank(cli.prazoPag)?30:num(cli.prazoPag),iva=obraIva(ob),orc=obraOrc(ob);
    if(can('fat')){obraParc(ob).filter(p=>p.estado!=='paga').forEach(p=>out.push({k:'parc',id:p.id,tipo:'rec',ob,ent:cli.nome||'',txt:'Parcela: '+p.desc+(p.faturaNum?' · fatura '+p.faturaNum:''),due:p.data||'',v:parcValor(p,ob)*(1+iva/100)}));
      obraAutos(ob).filter(a=>CERT.includes(a.estado)&&!a.recebido).forEach(a=>out.push({k:'auto',id:a.id,tipo:'rec',ob,ent:cli.nome||'',txt:'Auto n.º '+a.numero+(a.faturaNum?' · fatura '+a.faturaNum:''),due:a.prevReceb||addDays(a.dataAprov||a.data||hoje,prazo),v:autoValor(a,orc)*(1-num(a.retencaoPct)/100)*(1+iva/100)}))}
    if(can('custos'))obraCom(ob).filter(x=>x.estado!=='recebida').forEach(x=>out.push({k:'com',id:x.id,tipo:'rec',ob,ent:x.entidade||'',txt:'Comissão: '+x.desc,due:x.data||'',v:comValor(x)*(1+iva/100)}))});
  if(can('custos'))list('custos').filter(c=>isDoc(c)&&!c.pago).forEach(c=>out.push({k:'custo',id:c.id,tipo:'pag',ob:S.obras[c.obraId]||null,ent:c.entidade||'',txt:(c.tipoDoc||'Documento')+' '+(c.numDoc||'')+(c.desc?' · '+c.desc:''),due:cVenc(c),v:cTotal(c)}));
  return out}
function avisosGrupos(){const hoje=today(),lim=addDays(hoje,avisoDias()),it=avisosItens().sort((a,b)=>String(a.due||'9').localeCompare(String(b.due||'9')));
  return{atraso:it.filter(x=>x.due&&x.due<hoje),prox:it.filter(x=>x.due&&x.due>=hoje&&x.due<=lim),depois:it.filter(x=>x.due&&x.due>lim),semData:it.filter(x=>!x.due)}}
const avisosN=()=>{if(!(can('fat')||can('custos')))return 0;const g=avisosGrupos();return g.atraso.length+g.prox.length};
function vAvisos(){if(!(can('fat')||can('custos')))return noAccess();const g=avisosGrupos(),N=avisoDias(),ed=can('fat',2)||can('custos',2),S2=(a,t)=>sum(a.filter(x=>x.tipo===t),x=>x.v);
  const row=x=>`<tr><td>${x.tipo==='rec'?pill('A receber','ok'):pill('A pagar','warn')}</td><td class="mono nw">${x.ob?`<a href="#obra-${esc(x.ob.id)}">${esc(x.ob.codigo)}</a>`:'—'}</td><td>${esc(x.txt)}</td><td>${esc(x.ent||'—')}</td><td class="r">${eur(x.v)}</td><td class="nw ${x.due&&x.due<today()?'neg':''}">${fdate(x.due)}</td><td class="r nw">${(x.tipo==='rec'?can(x.k==='com'?'custos':'fat',2):can('custos',2))?btn(x.due?'Reagendar':'Definir data','avReag',{k:x.k,id:x.id},'sm')+' '+btn(x.tipo==='rec'?'Marcar recebido':'Marcar pago','avPago',{k:x.k,id:x.id},'sm primary'):''}</td></tr>`;
  const sec=(t,h,a)=>a.length?`<div class="card"><div class="ch"><h3>${t}</h3><span class="muted">${h}</span></div><div class="tw"><table><thead><tr><th></th><th>Obra</th><th>Descrição</th><th>Cliente ou fornecedor</th><th class="r">Valor c/ IVA</th><th>Data</th><th></th></tr></thead><tbody>${a.map(row).join('')}</tbody></table></div></div>`:'';
  const all=g.atraso.length+g.prox.length+g.depois.length+g.semData.length;
  return`<div class="wrap">${head('Operação','Avisos de pagamento',`<label for="av-dias" class="muted">Avisar com</label><select id="av-dias" data-ch="avDias" style="width:auto">${[3,7,15,30].map(n=>`<option value="${n}"${N===n?' selected':''}>${n} dias</option>`).join('')}</select>`+(can('fat')?btn('Pedido de pagamento','pedido',{ob:''},'primary'):''))}
  <div class="kpis">${kpi('A receber em atraso',eur(S2(g.atraso,'rec')),g.atraso.filter(x=>x.tipo==='rec').length+' valor(es)',S2(g.atraso,'rec')?'bad':'ok')}${kpi('A receber nos próximos '+N+' dias',eur(S2(g.prox,'rec')),g.prox.filter(x=>x.tipo==='rec').length+' valor(es)','hl')}${kpi('A pagar em atraso',eur(S2(g.atraso,'pag')),g.atraso.filter(x=>x.tipo==='pag').length+' documento(s)',S2(g.atraso,'pag')?'bad':'ok')}${kpi('A pagar nos próximos '+N+' dias',eur(S2(g.prox,'pag')),g.prox.filter(x=>x.tipo==='pag').length+' documento(s)')}</div>
  ${all?sec('Em atraso','A data já passou: confirme se já foi pago ou escolha uma nova data.',g.atraso)+sec('Nos próximos '+N+' dias','',g.prox)+sec('Mais tarde','',g.depois)+sec('Sem data prevista','Defina uma data para passarem a aparecer nos avisos.',g.semData):`<div class="card">${empty('Nada por receber nem por pagar','Aqui aparecem as parcelas e os autos por receber do cliente, as comissões e as faturas de fornecedores por pagar, com a data em que vencem.')}</div>`}</div>`}
function avReagForm(k,id){const r=avRec(k,id);if(!r)return;const cur=k==='parc'?r.data:k==='custo'?cVenc(r):k==='com'?r.data:(r.prevReceb||'');
  openForm({title:'Nova data prevista',values:{d:cur||addDays(today(),7)},fields:[{k:'d',l:k==='custo'?'Vencimento':'Data prevista de recebimento',t:'date',req:1}],
    onSave:v=>{const n=Object.assign({},r);if(k==='parc'||k==='com')n.data=v.d;else if(k==='custo')n.pagPrev=v.d;else n.prevReceb=v.d;put(avCol(k),id,n)}})}
function avPagoForm(k,id){const r=avRec(k,id);if(!r)return;
  openForm({title:k==='custo'?'Marcar como pago':'Marcar como recebido',values:{d:today()},fields:[{k:'d',l:k==='custo'?'Pago em':'Recebido em',t:'date',req:1}],
    onSave:v=>{const n=Object.assign({},r);if(k==='parc'){n.estado='paga';n.pagoEm=v.d;if(blank(n.valorFixado))n.valorFixado=parcValor(r)}else if(k==='com'){n.estado='recebida';n.recebidoEm=v.d}else if(k==='custo')n.pago=v.d;else n.recebido=v.d;put(avCol(k),id,n)}})}
const avCol=k=>({parc:'parcelas',auto:'autos',com:'comissoes',custo:'custos'}[k]);
const avRec=(k,id)=>S[avCol(k)][id];

/* ---------- pedido de pagamento ---------- */
let pedD=null;
function fimMesSeg(){const d=new Date(today()+'T12:00:00');d.setMonth(d.getMonth()+2);d.setDate(0);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function pedObras(){return list('obras').filter(o=>!o.arquivada&&(obraParc(o).some(p=>p.estado!=='paga')||obraAutos(o).some(a=>CERT.includes(a.estado)&&!a.recebido))).sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)))}
function openPedido(obId){const obs=pedObras();if(!obs.length){toast('Não há valores por receber de clientes.');return}
  const ob=obs.find(o=>o.id===obId)||obs[0],cli=S.clientes[ob.clienteId]||{};pedD={ob:ob.id,ate:fimMesSeg(),off:new Set(),lang:cli.idioma==='en'?'en':'pt'};paintPedido()}
function pedItens(){const ob=S.obras[pedD.ob],lang=pedD.lang,cli=S.clientes[ob.clienteId]||{},prazo=blank(cli.prazoPag)?30:num(cli.prazoPag),iva=obraIva(ob),orc=obraOrc(ob),hoje=today(),out=[];
  obraParc(ob).filter(p=>p.estado!=='paga'&&p.data&&p.data<=pedD.ate).forEach(p=>{const v=parcValor(p,ob);out.push({key:'p'+p.id,txt:tl(lang,'parcela')+': '+txL(p,'desc',lang)+(p.faturaNum?' ('+tl(lang,'fatura')+' '+p.faturaNum+')':''),nota:txL(p,'nota',lang),due:p.data,vS:v,vI:v*iva/100,vT:v*(1+iva/100),late:p.data<hoje})});
  obraAutos(ob).filter(a=>CERT.includes(a.estado)&&!a.recebido).forEach(a=>{const due=a.prevReceb||addDays(a.dataAprov||a.data||hoje,prazo);if(due>pedD.ate)return;const v=autoValor(a,orc),r=v*num(a.retencaoPct)/100;
    out.push({key:'a'+a.id,txt:tl(lang,'auto')+' '+a.numero+(a.faturaNum?' ('+tl(lang,'fatura')+' '+a.faturaNum+')':''),nota:num(a.retencaoPct)?(lang==='en'?'Less '+nf(a.retencaoPct,1)+' % retention':'Deduzida a retenção de '+nf(a.retencaoPct,1)+' %'):'',due,vS:v-r,vI:(v-r)*iva/100,vT:(v-r)*(1+iva/100),late:due<hoje})});
  return out.sort((x,y)=>x.due.localeCompare(y.due))}
function paintPedido(){const obs=pedObras(),it=pedItens(),sel=it.filter(x=>!pedD.off.has(x.key)),tot=sum(sel,x=>x.vT);
  showModal(`<div class="mh"><h2>Pedido de pagamento</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div>
  <div class="mb"><p style="margin-top:0" class="muted">Inclui o que está em atraso e o que vence até à data escolhida. Desmarque o que não quer pedir.</p>
  <div class="grid2"><div class="fld"><label for="pd-ob">Obra</label><select id="pd-ob" data-ch="pedOb">${obs.map(o=>`<option value="${esc(o.id)}"${o.id===pedD.ob?' selected':''}>${esc(o.codigo+' · '+o.designacao)}</option>`).join('')}</select></div>
  <div class="fld"><label for="pd-ate">Valores a vencer até</label><input id="pd-ate" type="date" data-ch="pedAte" value="${esc(pedD.ate)}"></div>
  <div class="fld"><label for="pd-lang">Idioma do documento</label><select id="pd-lang" data-ch="pedLang"><option value="pt"${pedD.lang==='pt'?' selected':''}>Português</option><option value="en"${pedD.lang==='en'?' selected':''}>English</option></select></div></div>
  <div style="margin-top:12px">${it.length?it.map(x=>`<label class="chk" style="display:flex;text-transform:none;font:inherit;color:inherit;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-ch="pedChk" data-k="${esc(x.key)}"${pedD.off.has(x.key)?'':' checked'}><span style="flex:1">${esc(x.txt)}${x.late?' '+pill(tl(pedD.lang,'atrasada'),'bad'):''}<span class="muted" style="display:block;font-size:11.5px">${fdate(x.due)}${x.nota?' · '+esc(x.nota):''}</span></span><strong class="nw">${eur(x.vT)}</strong></label>`).join(''):'<p class="muted">Não há valores por receber até essa data.</p>'}</div>
  <p style="margin:12px 0 0;text-align:right">Total a pedir, com IVA: <strong>${eur(tot)}</strong></p>${cfg().iban?'':'<p class="muted" style="font-size:12px;margin:6px 0 0">Dica: preencha o IBAN em Definições para aparecer no pedido.</p>'}</div>
  <div class="mf"><span class="sp"></span>${btn('Fechar','closeModal')}${sel.length?btn('Copiar texto para email','pedCopy')+(window.jspdf?btn('Descarregar PDF','pedPdf',{},'primary'):''):''}</div>`,1)}
function pedTexto(){const ob=S.obras[pedD.ob],cli=S.clientes[ob.clienteId]||{},C=cfg(),L=k=>tl(pedD.lang,k),sel=pedItens().filter(x=>!pedD.off.has(x.key));
  return[(pedD.lang==='en'?'Dear ':'Caro(a) ')+(cli.contacto||cli.nome||'')+',','',L('intro')+' '+fdate(pedD.ate)+' — '+L('obra').toLowerCase()+' '+ob.codigo+' · '+txL(ob,'designacao',pedD.lang)+':','']
    .concat(sel.map(x=>'- '+x.txt+' — '+L('venc').toLowerCase()+' '+fdate(x.due)+(x.late?' ('+L('atraso')+')':'')+': '+eur(x.vT)),['',L('totalPagar')+': '+eur(sum(sel,x=>x.vT))+' ('+L('comIva').toLowerCase()+')'],C.iban?['',L('iban')+' '+C.iban+'. '+L('ref')+' '+ob.codigo+'.']:[],['',L('obrigado'),C.nome]).join('\n')}
