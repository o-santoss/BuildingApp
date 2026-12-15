'use strict';
/* ---------- formulários em modal ---------- */
let mctx=null;
function showModal(html,wide){$('#modal-root').innerHTML=`<div class="ov"><div class="modal${wide?' wide':''}" role="dialog" aria-modal="true">${html}</div></div>`;
  const f=$('#modal-root input:not([type=hidden]):not([disabled]),#modal-root select,#modal-root textarea');if(f)try{f.focus()}catch(e){}tutTick()}
function closeModal(){$('#modal-root').innerHTML='';mctx=null;artD=null;autoD=null;cotD=null;pedD=null;if(lerCtl){try{lerCtl.abort()}catch(e){}lerCtl=null}tutTick()}
function fieldHtml(f,v){const id='f-'+f.k,lab=`<label for="${id}">${esc(f.l)}${f.req?' *':''}</label>`,hint=f.hint?`<small>${esc(f.hint)}</small>`:'';let inp;
  switch(f.t){
    case'head':return`<h4 class="fh">${esc(f.l)}</h4>`;
    case'textarea':inp=`<textarea id="${id}" rows="3">${esc(v)}</textarea>`;break;
    case'file':{const a=v&&v.id?v:null,fl=typeof File!=='undefined'&&v instanceof File?v:null;return`<div class="fld full"><span class="lab">${esc(f.l)}</span>${fl?`<div class="toolbar"><span>Ficheiro: <strong>${esc(fl.name||'documento')}</strong></span><label class="chk"><input type="checkbox" id="${id}-rm"> Não anexar</label></div>`:''}${a?`<div class="toolbar">${btn('Ver '+(a.nome||'anexo'),'anexoForm',{k:f.k},'sm')}<label class="chk"><input type="checkbox" id="${id}-rm"> Remover anexo</label></div>`:''}${canAttach()?`<input type="file" id="${id}" accept="image/*,application/pdf" aria-label="${esc(f.l)}">`:'<small>Nesta vista não é possível anexar ficheiros.</small>'}${hint}</div>`}
    case'select':inp=`<select id="${id}"${f.ch?` data-ch="${f.ch}"`:''}>`+f.o.map(o=>{const[val,l]=Array.isArray(o)?o:[o,o];return`<option value="${esc(val)}"${String(v??'')===String(val)?' selected':''}>${esc(l)}</option>`}).join('')+'</select>';break;
    case'check':return`<div class="fld full"><label class="chk" style="text-transform:none;font:inherit;color:inherit"><input type="checkbox" id="${id}"${(f.off?v===true:v!==false)?' checked':''}> ${esc(f.l)}</label></div>`;
    case'refs':return`<div class="fld full"><span class="lab">${esc(f.l)}</span><div class="refs">`+f.o.map(([val,l])=>`<label class="chk" style="text-transform:none;font:inherit;color:inherit"><input type="checkbox" data-ref="${esc(f.k)}" value="${esc(val)}"${(v||[]).includes(val)?' checked':''}> ${esc(l)}</label>`).join('')+(f.o.length?'':'<small>Ainda não há trabalhadores registados.</small>')+'</div></div>';
    case'swatch':{const us=f.col?coresUsadas(f.col):[],cv=v&&CORES.includes(v)?v:(f.col?corLivre(f.col):CORES[0]);return`<div class="fld full"><span class="lab" id="${id}-lab">${esc(f.l)}</span><details class="cor-menu"><summary aria-labelledby="${id}-lab"><i style="background:${cv}"></i><span>${esc(COR_NOMES[cv]||'Cor')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="cor-grelha" role="radiogroup" aria-labelledby="${id}-lab">`+CORES.map(c=>`<label title="${esc(COR_NOMES[c]||c)}"><input type="radio" name="${id}" value="${c}"${cv===c?' checked':''} aria-label="${esc(COR_NOMES[c]||c)}"><i style="background:${c}"></i>${us.includes(c)?'<b class="cor-usada" aria-hidden="true"></b>':''}<span>${esc(COR_NOMES[c]||'')}${us.includes(c)&&c!==cv?'<em class="vh"> (já usada)</em>':''}</span></label>`).join('')+(us.length?'<p class="cor-nota">Com ponto: já usada noutra '+(f.col==='equipas'?'equipa':'obra')+'.</p>':'')+'</div></details></div>';}
    default:inp=`<input id="${id}" type="${f.t||'text'}"${f.t==='number'?' step="any" inputmode="decimal"':''} value="${esc(v)}"${f.ph?` placeholder="${esc(f.ph)}"`:''}>`}
  return`<div class="fld${f.full||f.t==='textarea'?' full':''}">${lab}${inp}${hint}</div>`}
function readForm(fields,root){const o={};for(const f of fields){if(f.t==='head')continue;
    if(f.t==='check')o[f.k]=$('#f-'+f.k,root).checked;
    else if(f.t==='refs')o[f.k]=$$(`[data-ref="${f.k}"]:checked`,root).map(x=>x.value);
    else if(f.t==='swatch'){const r=$(`input[name="f-${f.k}"]:checked`,root);o[f.k]=r?r.value:CORES[0]}
    else if(f.t==='file'){const i=$('#f-'+f.k,root),rm=$('#f-'+f.k+'-rm',root);o[f.k]=i&&i.files&&i.files[0]?i.files[0]:rm&&rm.checked?'':((mctx&&mctx.values||{})[f.k]||'')}
    else if(f.t==='number'){const raw=$('#f-'+f.k,root).value.trim();o[f.k]=raw===''?'':num(raw)}
    else o[f.k]=$('#f-'+f.k,root).value.trim()}
  return o}
function openForm({title,fields,values={},onSave,onDelete,validate,wide,saveLabel='Guardar',intro='',extra='',introHtml='',after=''}){mctx={fields,onSave,onDelete,validate,values};
  showModal(`<form id="mform" novalidate><div class="mh"><h2>${esc(title)}</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div>
  <div class="mb">${intro?`<p style="margin-top:0">${esc(intro)}</p>`:''}${introHtml}<div class="grid2">${fields.map(f=>fieldHtml(f,values[f.k])).join('')}</div>${after}</div><div class="merr" id="merr"></div>
  <div class="mf">${onDelete?btn('Apagar','formDelete',{},'danger'):''}${extra}<span class="sp"></span>${btn('Cancelar','closeModal')}<button class="btn primary" type="submit">${esc(saveLabel)}</button></div></form>`,wide)}
function askConfirm(msg,label,fn){mctx={confirm:fn};showModal(`<div class="mh"><h2>Confirmar</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div><div class="mb"><p style="margin:0">${esc(msg)}</p></div><div class="mf"><span class="sp"></span>${btn('Cancelar','closeModal')}${btn(label,'confirmYes',{},'primary')}</div>`)}

/* ---------- cadastros ---------- */
const trabOpts=()=>list('trabalhadores').filter(t=>t.ativo!==false).sort((a,b)=>a.nome.localeCompare(b.nome,'pt')).map(t=>[t.id,t.nome]);
const ENT={
 clientes:{area:'cad',titulo:'Clientes',novo:'Novo cliente',vt:'Sem clientes',vp:'Registe os donos de obra. Cada obra fica associada a um cliente, e daí saem os autos e o portal.',nk:'nome',
  cols:[['nome','Nome'],['tipo','Tipo'],['nif','NIF'],['localidade','Localidade'],['telefone','Telefone']],
  campos:[{k:'nome',l:'Nome',req:1},{k:'tipo',l:'Tipo',t:'select',o:[['','—'],'Empresa','Particular','Entidade pública']},{k:'denominacao',l:'Denominação social'},{k:'nif',l:'NIF'},{k:'email',l:'Email',t:'email'},{k:'telefone',l:'Telefone'},{k:'contacto',l:'Pessoa de contacto'},{k:'idioma',l:'Idioma dos documentos',t:'select',o:[['pt','Português'],['en','Inglês']],hint:'A proposta, o portal e os pedidos de pagamento saem neste idioma.'},{k:'morada',l:'Morada'},{k:'cp',l:'Código postal',ph:'0000-000'},{k:'localidade',l:'Localidade'},{k:'prazoPag',l:'Prazo de pagamento (dias)',t:'number'},{k:'retencao',l:'Retenção habitual (%)',t:'number',hint:'Aplicada por omissão aos autos das obras deste cliente.'},{k:'notas',l:'Notas',t:'textarea'},{k:'ativo',l:'Ativo',t:'check'},{t:'head',l:'Avisos por email que o cliente quer receber'},{k:'nAprov',l:'Nova aprovação',t:'check'},{k:'nMsg',l:'Nova mensagem',t:'check'},{k:'nAta',l:'Nova ata',t:'check'},{k:'nFotos',l:'Fotografias novas da semana',t:'check'},{k:'nDes',l:'Revisão de desenho',t:'check'},{k:'nPag',l:'Pagamento a vencer em 7 dias',t:'check'},{k:'nPrazo',l:'Alteração de prazo',t:'check'},{k:'nSemanal',l:'Resumo semanal à sexta-feira',t:'check',hint:'O envio dos emails precisa da versão com servidor; por agora fica registada a escolha do cliente.'}]},
 fornecedores:{area:'cad',titulo:'Fornecedores',novo:'Novo fornecedor',vt:'Sem fornecedores',vp:'Registe quem lhe fornece materiais, com as famílias de produtos e os prazos de entrega e pagamento.',nk:'nome',
  cols:[['nome','Nome'],['familias','Famílias'],['localidade','Localidade'],['telefone','Telefone'],['avaliacao','Avaliação']],
  campos:[{k:'nome',l:'Nome',req:1},{k:'nif',l:'NIF'},{k:'denominacao',l:'Denominação social'},{k:'familias',l:'Famílias que fornece',hint:'ex.: betão, aço, cerâmica — separadas por vírgulas.'},{k:'email',l:'Email',t:'email'},{k:'telefone',l:'Telefone'},{k:'contacto',l:'Pessoa de contacto'},{k:'morada',l:'Morada'},{k:'cp',l:'Código postal',ph:'0000-000'},{k:'localidade',l:'Localidade'},{k:'prazoEntrega',l:'Prazo de entrega (dias)',t:'number'},{k:'prazoPag',l:'Prazo de pagamento (dias)',t:'number'},{k:'avaliacao',l:'Avaliação (0–10)',t:'number'},{k:'notas',l:'Notas',t:'textarea'},{k:'ativo',l:'Ativo',t:'check'}]},
 subempreiteiros:{area:'cad',titulo:'Subempreiteiros',novo:'Novo subempreiteiro',vt:'Sem subempreiteiros',vp:'Registe os subempreiteiros com as especialidades e a validade dos seguros e certidões.',nk:'nome',
  cols:[['nome','Nome'],['especialidades','Especialidades'],['seguroAT','Seguro de acidentes'],['telefone','Telefone'],['avaliacao','Avaliação']],
  campos:[{k:'nome',l:'Nome',req:1},{k:'nif',l:'NIF'},{k:'denominacao',l:'Denominação social'},{k:'alvara',l:'Alvará'},{k:'especialidades',l:'Especialidades',hint:'ex.: eletricidade, canalização, estuques.'},{k:'email',l:'Email',t:'email'},{k:'telefone',l:'Telefone'},{k:'contacto',l:'Pessoa de contacto'},{k:'localidade',l:'Localidade'},{k:'seguroAT',l:'Seguro de acidentes de trabalho (validade)',t:'date',hint:'Obrigatório para entrada em estaleiro.'},{k:'seguroRC',l:'Seguro de responsabilidade civil (validade)',t:'date'},{k:'certFinancas',l:'Certidão das Finanças (validade)',t:'date'},{k:'certSS',l:'Certidão da Segurança Social (validade)',t:'date'},{k:'retencao',l:'Retenção (%)',t:'number'},{k:'prazoPag',l:'Pagamento (dias)',t:'number'},{k:'avaliacao',l:'Avaliação (0–10)',t:'number'},{k:'notas',l:'Notas',t:'textarea'},{k:'ativo',l:'Ativo',t:'check'}]},
 trabalhadores:{area:'pess',titulo:'Trabalhadores',novo:'Novo trabalhador',vt:'Sem trabalhadores',vp:'Registe os trabalhadores com a categoria e o custo-hora. É com eles que se formam as equipas.',nk:'nome',
  cols:[['nome','Nome'],['categoria','Categoria'],['custoHora','Custo-hora'],['telefone','Telefone']],
  campos:[{k:'nome',l:'Nome',req:1},{k:'numero',l:'N.º mecanográfico'},{k:'categoria',l:'Categoria profissional',hint:'pedreiro, servente, carpinteiro…'},{k:'telefone',l:'Telefone'},{k:'nif',l:'NIF',sens:1},{k:'niss',l:'NISS',sens:1},{k:'docId',l:'Documento de identificação',sens:1},{k:'custoHora',l:'Custo-hora (€)',t:'number',hint:'Custo para a empresa, já com encargos.',cst:1},{k:'custoHoraExtra',l:'Custo-hora extra (€)',t:'number',hint:'Se vazio, aplica-se o agravamento de 25%.',cst:1},{k:'horasDia',l:'Horas por dia',t:'number'},{k:'admissao',l:'Data de admissão',t:'date'},{k:'saida',l:'Data de saída',t:'date'},{k:'notas',l:'Notas',t:'textarea'},{k:'ativo',l:'Ativo',t:'check'}]},
 colaboradores:{area:'proj',titulo:'Colaboradores',novo:'Novo colaborador',vt:'Sem colaboradores',vp:'Arquitetos, engenheiros e outros técnicos que recebem parte dos honorários ou assinam os termos de responsabilidade.',nk:'nome',
  cols:[['nome','Nome'],['funcao','Função'],['ordem','Ordem'],['numMembro','N.º de membro'],['pctPadrao','% habitual']],
  campos:[{t:'head',l:'Identificação'},{k:'nome',l:'Nome',req:1},{k:'funcao',l:'Função',ph:'ex.: Arquiteta, Engenheiro civil'},{k:'nif',l:'NIF'},{k:'email',l:'Email',t:'email'},{k:'telefone',l:'Telefone'},{k:'morada',l:'Morada',full:1},
   {t:'head',l:'Honorários'},{k:'pctPadrao',l:'Parte habitual nas fases (%)',t:'number',hint:'Sugerida quando lhe atribui uma parte.'},{k:'ivaPct',l:'IVA que fatura (%)',t:'number',hint:'0 se é isento. Entra no IVA dedutível.'},
   {t:'head',l:'Para os termos de responsabilidade'},{k:'assina',l:'Assina termos de responsabilidade',t:'check',off:1},{k:'habilitacao',l:'Habilitação',ph:'ex.: Licenciatura em Arquitetura'},{k:'ordem',l:'Ordem profissional',ph:'ex.: Ordem dos Arquitectos'},{k:'numMembro',l:'N.º de membro'},{k:'codigo',l:'Código de acesso ao registo',hint:'Se a câmara o pedir.'},{k:'seguroApolice',l:'Seguro de RC: apólice n.º'},{k:'seguroTomador',l:'Seguro de RC: seguradora'},{k:'seguroValidade',l:'Seguro de RC: válido até',t:'date'},{k:'notas',l:'Notas',t:'textarea'},{k:'ativo',l:'Ativo',t:'check'}]},
 equipas:{area:'pess',titulo:'Equipas',novo:'Nova equipa',vt:'Sem equipas',vp:'Agrupe trabalhadores em equipas para as afetar às obras e lançar as horas de todos de uma só vez.',nk:'nome',
  cols:[['nome','Nome'],['chefe','Chefe de equipa'],['membros','Membros']],
  campos:[{k:'nome',l:'Nome',req:1,hint:'Ex.: Equipa de estrutura, Acabamentos…'},{k:'cor',l:'Cor',t:'swatch',col:'equipas'},{k:'chefe',l:'Chefe de equipa',t:'select',dyn:()=>[['','—']].concat(trabOpts())},{k:'membros',l:'Membros',t:'refs',dyn:trabOpts},{k:'notas',l:'Notas',t:'textarea'},{k:'ativo',l:'Ativo',t:'check'}]},
 recursos:{area:'precos',titulo:'Recursos',novo:'Novo recurso',vt:'Sem recursos',vp:'Materiais, categorias de mão de obra e equipamentos com o seu custo unitário. É a partir deles que se compõem os artigos.',nk:'designacao',
  cols:[['codigo','Código'],['designacao','Designação'],['natureza','Natureza'],['unidade','Un.'],['custo','Custo'],['quebra','Quebra']],
  campos:[{k:'natureza',l:'Natureza',t:'select',o:NATS},{k:'codigo',l:'Código'},{k:'designacao',l:'Designação',req:1,full:1},{k:'unidade',l:'Unidade'},{k:'custo',l:'Custo (€)',t:'number'},{k:'quebra',l:'Quebra (%)',t:'number',hint:'A quebra é somada ao custo nas composições: é o desperdício que se paga mas não se aplica.'},{k:'ativo',l:'Ativo',t:'check'}]}
};
function cell(e,k,r){const v=r[k];switch(k){
  case'custoHora':return can('custos')||can('pess',2)?(blank(v)?'—':eur(v)):'—';
  case'custo':return blank(v)?'—':eur(v);
  case'quebra':return blank(v)?'—':nf(v,0)+' %';
  case'chefe':return esc((S.trabalhadores[v]||{}).nome||'—');
  case'membros':return String((v||[]).filter(id=>S.trabalhadores[id]).length);
  case'seguroAT':return v?fdate(v)+(v<today()?' '+pill('Caducado','bad'):''):pill('Em falta','warn');
  case'nome':return(e==='equipas'?`<span class="dot" style="background:${esc(r.cor||CORES[0])}"></span>`:'')+`<strong>${esc(v)}</strong>`+(r.ativo===false?' '+pill('Inativo'):'');
  case'designacao':return`<strong>${esc(v)}</strong>`+(r.ativo===false?' '+pill('Inativo'):'');
  default:return esc(blank(v)?'—':v)}}
function cadBody(e){const E=ENT[e],q=(ui.q[e]||'').toLowerCase(),inat=ui.inativos[e],ed=can(E.area,2);
  let rows=list(e).filter(r=>inat||r.ativo!==false).filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));
  if(e==='recursos'&&ui.nat)rows=rows.filter(r=>r.natureza===ui.nat);
  rows.sort((a,b)=>String(a[E.nk]||'').localeCompare(String(b[E.nk]||''),'pt'));
  const tb=`<div class="toolbar"><input type="search" id="q-${e}" data-in="q" data-e="${e}" placeholder="Procurar…" value="${esc(ui.q[e]||'')}" aria-label="Procurar em ${E.titulo}">`+
    (e==='recursos'?`<select id="nat" data-ch="nat" aria-label="Natureza"><option value="">Todas as naturezas</option>${NATS.map(n=>`<option${ui.nat===n?' selected':''}>${n}</option>`).join('')}</select>`:'')+
    `<label class="chk"><input type="checkbox" id="inat-${e}" data-ch="inat" data-e="${e}"${inat?' checked':''}> Incluir inativos</label></div>`;
  if(!list(e).length)return`<div class="card">${empty(E.vt,E.vp,ed?btn(E.novo,'newEnt',{e},'primary'):'')}</div>`;
  return tb+`<div class="card tw"><table><thead><tr>${E.cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>`+
    (rows.length?rows.map(r=>`<tr${ed?` class="click" data-act="editEnt" data-e="${e}" data-id="${esc(r.id)}"`:''}>${E.cols.map(c=>`<td>${cell(e,c[0],r)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${E.cols.length}" class="muted">Nenhum registo corresponde à pesquisa.</td></tr>`)+'</tbody></table></div>'}
function vCad(e){const E=ENT[e];if(!can(E.area))return noAccess();
  return`<div class="wrap">${head(list(e).length+' registo(s)',E.titulo,(list(e).length?btn('Exportar CSV','csvEnt',{e}):'')+(can(E.area,2)?btn('+ '+E.novo,'newEnt',{e},'primary'):''))}${cadBody(e)}</div>`}
function entForm(e,id){const E=ENT[e],r=id?S[e][id]:{id:uid()};
  const campos=E.campos.filter(f=>(!f.sens||role==='prop'||role==='admin')&&(!f.cst||can('custos')||can('pess',2))).map(f=>f.dyn?Object.assign({},f,{o:f.dyn()}):f);
  openForm({title:id?E.titulo+': editar':E.novo,fields:campos,values:r,wide:campos.length>9,onSave:v=>{put(e,r.id,Object.assign({},r,v))},
    extra:id&&(e==='trabalhadores'||e==='clientes')&&(role==='prop'||role==='admin')?btn('Exportar dados','pdExport',{e,id},'sm')+btn('Apagar dados pessoais','pdErase',{e,id},'sm danger'):''})}

/* criar cliente novo sem sair do formulário (projeto, obra, proposta…) */
const openFormBase=openForm;
openForm=function(o){const f=o.fields||[],i=f.findIndex(x=>x.k==='clienteId'&&x.t==='select');
  if(i<0||!can('cad',2))return openFormBase(o);
  const op=f[i].o||[],cf=Object.assign({},f[i],{o:op.slice(0,1).concat([['__novo','+ Criar cliente novo…']],op.slice(1))});
  const ks=['novoCliNome','novoCliNif','novoCliEmail','novoCliTel'];
  const novos=[{k:ks[0],l:'Nome do cliente novo'},{k:ks[1],l:'NIF do cliente'},{k:ks[2],l:'Email do cliente',t:'email'},{k:ks[3],l:'Telefone do cliente'}];
  const val=o.validate,save=o.onSave;
  openFormBase(Object.assign({},o,{fields:f.slice(0,i).concat([cf],novos,f.slice(i+1)),
    validate:v=>v.clienteId==='__novo'&&blank(v.novoCliNome)?'Escreva o nome do cliente novo.':(val?val(v):''),
    onSave:v=>{if(v.clienteId==='__novo'){const id=uid(),n=String(v.novoCliNome).trim();
        put('clientes',id,{id,nome:n,nif:String(v.novoCliNif||'').trim(),email:String(v.novoCliEmail||'').trim(),telefone:String(v.novoCliTel||'').trim(),idioma:'pt',ativo:true});
        v.clienteId=id;toast('Cliente '+n+' criado. Pode completar a ficha em Clientes.')}
      ks.forEach(k=>delete v[k]);return save(v)}}));
  const sel=$('#f-clienteId'),liga=()=>{const on=!!sel&&sel.value==='__novo';ks.forEach(k=>{const e=$('#f-'+k);if(e){const w=e.closest('.fld')||e.parentElement;w.style.display=on?'':'none'}})};
  if(sel){sel.addEventListener('change',()=>{liga();if(sel.value==='__novo'){const e=$('#f-novoCliNome');if(e)e.focus()}});liga()}};

// Cor de identificação (obras, equipas): menu fechado com a cor escolhida; abre uma grelha com os nomes.
const COR_NOMES={'#B08A55':'Bronze','#2563EB':'Azul','#16A34A':'Verde','#EA580C':'Laranja','#7C3AED':'Roxo','#DC2626':'Vermelho','#0891B2':'Azul-petróleo','#6B7280':'Cinzento','#1E3A8A':'Azul-escuro','#0D9488':'Verde-água','#4D7C0F':'Verde-oliva','#A16207':'Mostarda','#9A3412':'Terracota','#7F1D1D':'Bordeaux','#DB2777':'Rosa','#1F2937':'Grafite'};
// Nota por baixo da grelha: as cores com um ponto já estão noutra obra ou equipa.
document.addEventListener('change',e=>{const r=e.target;if(!r||r.type!=='radio')return;const m=r.closest&&r.closest('.cor-menu');if(!m)return;
  const sm=m.querySelector('summary');sm.querySelector('i').style.background=r.value;sm.querySelector('span').textContent=COR_NOMES[r.value]||'Cor';m.open=false;sm.focus()});
document.addEventListener('click',e=>{document.querySelectorAll('.cor-menu[open]').forEach(m=>{if(!m.contains(e.target))m.open=false})});
