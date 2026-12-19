'use strict';
/* ---------- utilitários ---------- */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:0};
const round2=n=>Math.round((n+Number.EPSILON)*100)/100;
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const nf=(n,d=2)=>new Intl.NumberFormat('pt-PT',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'}).format(n||0);
const eur=n=>nf(n)+' €';
const pad=n=>String(n).padStart(2,'0');
let NOW=null;
const today=()=>{if(NOW)return NOW;const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const addDays=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const diffDays=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const fdate=s=>s?String(s).split('-').reverse().join('/'):'—';
const fmes=k=>k.slice(5)+'/'+k.slice(0,4);
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-3);
const clone=o=>JSON.parse(JSON.stringify(o));
const blank=v=>v===''||v==null;

/* ---------- dados ---------- */
const COLS=['config','clientes','fornecedores','subempreiteiros','trabalhadores','equipas','recursos','artigostipo','obras','orcamentos','autos','custos','tma','planos','presencas','parcelas','comissoes','projetos','fases','partes','colaboradores','despesas','docs','fotos','desenhos','atas','etapas','prazos','documentos','pedidos','propostas','escolhas','mensagens','diario','tarefas','taxas','vistos','aprovacoes','historico','equipamentos','equipcustos','equiphoras','reunioes','ocorrencias','materiais','fichas','cotacoes'];
const S={};COLS.forEach(c=>S[c]={});
const ui={q:{},inativos:{},tab:{},estado:'todas',precosTab:'recursos',orcSel:{},portalCliente:'',nat:'',presTab:'dia',presData:'',presObra:'',semana:'',mapa:null,mapaObra:'',mapaEq:'',fatF:'abertas',fatObra:'',histObra:'',portalLang:'',avisoDias:0};
let db=null,dl=null,assetsCap=null,mode='loading',syncErr='',slow=false,role='prop',route='painel',rt=null,chain=Promise.resolve();
const dirty=new Set(),timers={},pend={},loaded={};
const list=c=>Object.values(S[c]);
function put(c,id,o){track(c,id);S[c][id]=o;queue(c,id)}
function del(c,id){track(c,id);delete S[c][id];queue(c,id)}
function queue(c,id){const k=c+'/'+id;dirty.add(k);clearTimeout(timers[k]);timers[k]=setTimeout(()=>{timers[k]=0;pend[k]=(pend[k]||0)+1;chain=chain.then(()=>write(c,id))},300);paintSync()}
async function write(c,id){const k=c+'/'+id;
  try{const o=S[c][id];
    if(mode==='db'){const ref=db.collection(c).doc(id);if(o)await ref.set(clone(o));else await ref.delete()}
    else if(mode==='cloud')await cloudGuardar(c,id,o);
    else saveLocal();
    syncErr=''}
  catch(e){syncErr=(e&&e.code)||'erro';toast(e&&e.code==='invalid_argument'?'Não tem permissão para alterar estes dados.':'Não foi possível guardar. Verifique a ligação e tente outra vez.')}
  pend[k]--;if(!pend[k]&&!timers[k])dirty.delete(k);paintSync()}
/* modo local (sem base de dados, com dados de exemplo): só existe no build dos testes (testes-app/correr.mjs) */
const LOCAL=!!window.LPJ_LOCAL;
const LKEY='lpjcdb-dados';
function saveLocal(){try{localStorage.setItem(LKEY,JSON.stringify(S))}catch(e){}}
function semExemplos(d){const o={};COLS.forEach(c=>{o[c]={};Object.entries(d[c]||{}).forEach(([id,r])=>{if(!r||!r.exemplo)o[c][id]=r})});
  const e=o.config.empresa;if(e&&e.nome==='Construções Exemplo, Lda'){['nome','denominacao','localidade'].forEach(k=>delete e[k])}return o}
function loadLocal(){let d=null;try{d=JSON.parse(localStorage.getItem(LKEY)||'null')}catch(e){}
  if(!d){let v=null;try{v=JSON.parse(localStorage.getItem('lpjcdb-data')||'null')}catch(e){}if(v){d=semExemplos(v);try{localStorage.setItem(LKEY,JSON.stringify(d));localStorage.removeItem('lpjcdb-data')}catch(e){}}}
  if(d)COLS.forEach(c=>{if(d[c])S[c]=d[c]})}
const ready=()=>mode==='local'||mode==='cloud'||(mode==='db'&&COLS.every(c=>loaded[c]));
async function initStore(){
  if(LOCAL){mode='local';loadLocal();if(!list('obras').length&&!list('projetos').length)demoCarregar();render();return}
  if(CLOUD()){cloudInit();return}
  if(window.LPJ_CLOUD){mode='semempresa';cloudMsg='A ligação à base de dados ainda não está configurada. Os dados não ficam guardados neste browser: volte daqui a pouco.';render();return}
  if(!(window.claude&&window.claude.use)){mode='local';loadLocal();render();return}
  window.claude.use('downloads').then(x=>{dl=x}).catch(()=>{});window.claude.use('assets').then(x=>{assetsCap=x}).catch(()=>{});
  window.claude.use('user').then(async x=>{if(!x)return;userCap=x;try{const i=await x.id();meId=typeof i==='string'?i:((i&&i.id)||'')}catch(e){}}).catch(()=>{});
  const t=setTimeout(()=>{slow=true;render()},10000);
  let cap=null;try{cap=await window.claude.use('db')}catch(e){}
  if(!cap){clearTimeout(t);slow=false;mode='local';loadLocal();render();return}
  db=cap;mode='db';
  COLS.forEach(c=>{db.collection(c).onSnapshot(snap=>{
    const m={};snap.docs.forEach(d=>{const v=d.data();if(v)m[d.id]=clone(v)});
    dirty.forEach(k=>{const i=k.indexOf('/');if(k.slice(0,i)!==c)return;const id=k.slice(i+1);if(S[c][id])m[id]=S[c][id];else delete m[id]});
    S[c]=m;loaded[c]=1;
    if(!snap.metadata||!snap.metadata.fromCache){clearTimeout(t);slow=false}
    schedRender()},e=>{clearTimeout(t);syncErr=(e&&e.code)||'erro';loaded[c]=1;schedRender()})});
}
function schedRender(){clearTimeout(rt);rt=setTimeout(()=>{const a=document.activeElement;
  if(a&&a.closest&&a.closest('#view')&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&a.dataset.in!=='q'){rt=setTimeout(schedRender,1500);return}render()},60)}

/* ---------- configuração e perfis ---------- */
const DEF={nome:'A minha empresa',iva:23,encargos:12,margem:8,retencao:5,garantia:60,alertaDesvio:10,alertaMargem:8,alertaAuto:7};
const cfg=()=>Object.assign({},DEF,S.config.empresa||{});
const ROLES={prop:'Proprietário da conta',admin:'Administrador',dir:'Diretor de obra',enc:'Encarregado',med:'Medidor',dono:'Dono de obra (portal)'};
const AREAS={cad:'Clientes, fornecedores, subempreiteiros',pess:'Trabalhadores e equipas',plan:'Planeamento de equipas',pres:'Presenças (registo diário e mapa)',precos:'Base de preços',obras:'Obras',orc:'Orçamento',autos:'Autos de medição',custos:'Custos, margens e tesouraria',fat:'Faturação',proj:'Projetos, honorários e licenciamento',defs:'Definições'};
const full={cad:2,pess:2,plan:2,pres:2,precos:2,obras:2,orc:3,autos:3,custos:2,fat:2,proj:2,defs:2};
const PERM={prop:full,admin:full,dir:{cad:1,pess:1,plan:2,pres:2,precos:2,obras:2,orc:2,autos:3,custos:1,fat:1,proj:2,defs:0},enc:{cad:0,pess:1,plan:1,pres:2,precos:0,obras:1,orc:0,autos:0,custos:0,fat:0,proj:0,defs:0},med:{cad:0,pess:0,plan:0,pres:0,precos:1,obras:1,orc:1,autos:2,custos:0,fat:0,proj:1,defs:0},dono:{}};
// Áreas da empresa (17/12/2026): quem não é administrador só as tem se o administrador lhas der (membros.areas: 1 vê, 2 edita).
const AREAS_EMPRESA=['fat','custos','cad','pess','precos'];
const areaEmp=a=>typeof ehParticipante==='function'&&ehParticipante()&&AREAS_EMPRESA.includes(a)?((typeof membro!=='undefined'&&membro&&membro.areas&&+membro.areas[a])||0):null;
const canBase=(a,l=1)=>{const n=areaEmp(a);return n!==null?n>=Math.min(l,2):((PERM[role]||{})[a]||0)>=l};
// Dono do projeto (17/12/2026): quem criou o projeto (o responsável) tem, dentro dele, todas as funcionalidades de um projeto,
// seja qual for o seu perfil. O encarregado continua sem valores (preços, custos, faturação), como a base de dados garante.
const AREAS_PROJETO=['obras','orc','autos','custos','fat','pres','proj'],AREAS_VALORES=['orc','autos','custos','fat'];
// Papéis por projeto (17/12/2026): quem não é administrador vê, dentro de cada projeto, o que o seu papel nesse projeto deixa.
const PAPEL_ROLE={pm:'dir',construtor:'dir',arquiteto:'med',engenheiro:'med',fiscalizacao:'med',outro:'med',encarregado:'enc',cliente:'dono'};
// As áreas com valores seguem as permissões do papel (padrão, da empresa ou desta pessoa neste projeto); as outras, o papel.
const AREA_COL={orc:'orcamentos',autos:'autos',custos:'custos',fat:'parcelas'};
// Nível (0 não vê, 1 vê, 2+ edita) que um papel de projeto dá numa área. «null» = sem regra própria.
const nivelPapel=(m,a)=>{const p=m&&m.papel;if(!p)return null;
  if(p==='responsavel'){if(a!=='custos')return null;const ls=x=>Array.isArray(x)&&x.includes('custos');return ls(m.escrever)?(full[a]||2):ls(m.ver)?1:0}
  const c=AREA_COL[a],lista=window.LPJ_PERMISSOES;
  if(c&&lista){const pe=typeof permEmp!=='undefined'?permEmp:{},v=lista(m,pe,false),e=lista(m,pe,true);return e.includes(c)?(full[a]||2):v.includes(c)?1:0}
  return(PERM[PAPEL_ROLE[p]]||{})[a]||0};
const canPapel=(a,l)=>{const m=typeof membroNoProjetoAberto==='function'?membroNoProjetoAberto():null;
  if(m){const n=nivelPapel(m,a);return n===null?null:n>=l}
  // convidado de fora, fora de uma obra (auditoria de 19/12/2026): vale o máximo dos seus papéis nas obras, nunca o perfil «cheio»
  if(typeof membro!=='undefined'&&membro&&membro.convidado&&typeof meusPapeis!=='undefined'&&empId){let mx=0,algum=false;
    meusPapeis.forEach((r,k)=>{if(String(k).indexOf(empId+'/')!==0)return;const n=nivelPapel(r,a);if(n!==null){algum=true;if(n>mx)mx=n}});
    if(algum)return mx>=l}
  return null};
// Esta pessoa vê (ou edita) esta coleção na obra aberta? «null» quando não é um participante com papel nessa obra.
function podeCol(c,esc){const m=typeof membroNoProjetoAberto==='function'?membroNoProjetoAberto():null;
  // convidado fora de uma obra (revisão de 19/12/2026): vale se algum dos seus papéis nas obras o deixar
  if(!m&&window.LPJ_PERMISSOES&&typeof membro!=='undefined'&&membro&&membro.convidado&&typeof meusPapeis!=='undefined'&&empId){let algum=false,ok=false;
    meusPapeis.forEach((r,k)=>{if(String(k).indexOf(empId+'/')!==0)return;algum=true;if(r.papel==='responsavel'||window.LPJ_PERMISSOES(r,typeof permEmp!=='undefined'?permEmp:{},!!esc).includes(c))ok=true});
    if(algum)return ok}
  if(!m||!window.LPJ_PERMISSOES)return null;
  if(m.papel==='responsavel')return true;return window.LPJ_PERMISSOES(m,typeof permEmp!=='undefined'?permEmp:{},!!esc).includes(c)}
const can=(a,l=1)=>{const n=areaEmp(a);if(n&&n>=Math.min(l,2))return true;const cp=canPapel(a,l);return cp!==null?cp:canBase(a,l)||(AREAS_PROJETO.includes(a)&&!(perfil==='encarregado'&&AREAS_VALORES.includes(a))&&(full[a]||0)>=l&&typeof donoDoProjetoAberto==='function'&&donoDoProjetoAberto())};
const ESTADOS={contacto:'Contacto',proposta:'Proposta',adjudicada:'Adjudicada','em-curso':'Em curso',suspensa:'Suspensa',concluida:'Concluída',garantia:'Em garantia',encerrada:'Encerrada',cancelada:'Cancelada'};
const ECLS={'em-curso':'ok',adjudicada:'acc',suspensa:'warn',cancelada:'bad'};
const ATIVAS=['adjudicada','em-curso','suspensa'];
const AUTO_ST={rascunho:'Rascunho',enviado:'Enviado ao dono de obra',aprovado:'Aprovado',devolvido:'Devolvido',faturado:'Enviado para faturação'};
const ACLS={enviado:'warn',aprovado:'ok',devolvido:'bad',faturado:'acc'};
const CERT=['aprovado','faturado'];
const ORC_ST={rascunho:'Rascunho',aprovado:'Aprovada',substituido:'Substituída'};
const NATS=['Material','Mão de obra','Equipamento','Subempreitada','Outros'];
// «1 obra», «3 obras»: nunca «obra(s)».
const plural=(n,um,varios)=>n+' '+(Math.abs(n)===1?um:varios);
const CORES=['#B08A55','#2563EB','#16A34A','#EA580C','#7C3AED','#DC2626','#0891B2','#6B7280','#1E3A8A','#0D9488','#4D7C0F','#A16207','#9A3412','#7F1D1D','#DB2777','#1F2937'];
// Cores já usadas pelas obras em curso (ou propostas) ou pelas equipas ativas; uma obra nova recebe ao acaso uma cor livre.
function coresUsadas(col){return Object.values(S[col]||{}).filter(r=>r&&!r.arquivada&&r.ativo!==false&&(col!=='obras'||r.estado==='proposta'||ATIVAS.includes(r.estado))).map(r=>r.cor).filter(Boolean)}
function corLivre(col){const u=coresUsadas(col),l=CORES.filter(c=>!u.includes(c)),p=l.length?l:CORES;return p[Math.floor(Math.random()*p.length)]}

/* ---------- cálculos ---------- */
function artCusto(a){if(a.comp&&a.comp.length)return sum(a.comp,c=>num(c.qtd)*num(c.custo)*(1+num(c.quebra)/100));return num(a.custo)}
const orcFator=o=>(1+num(o.encargos)/100)*(1+num(o.margem)/100);
const artPreco=(a,o)=>round2(artCusto(a)*orcFator(o));
const orcArtigos=o=>(o&&o.capitulos||[]).flatMap(c=>c.artigos||[]);
function orcTotais(o){const as=orcArtigos(o),custo=sum(as,a=>num(a.qtd)*artCusto(a)),venda=sum(as,a=>num(a.qtd)*artPreco(a,o));
  return{custo,venda,margem:venda?(venda-custo)/venda*100:0,iva:venda*num(o.iva)/100}}
const obraOrc=ob=>S.orcamentos[ob.orcAprovadoId]||null;
const obraTma=ob=>list('tma').filter(t=>t.obraId===ob.id);
const obraAutos=ob=>list('autos').filter(a=>a.obraId===ob.id).sort((a,b)=>(a.numero||0)-(b.numero||0));
function autoValor(au,orc){let v=0;const m={};orcArtigos(orc).forEach(a=>m[a.id]=a);
  for(const id in (au.linhas||{}))if(m[id])v+=num(au.linhas[id])*artPreco(m[id],orc);
  for(const id in (au.tma||{}))v+=num(au.tma[id]);return v}
function autoCustoPrev(au,orc){let v=0;const m={};orcArtigos(orc).forEach(a=>m[a.id]=a);
  for(const id in (au.linhas||{}))if(m[id])v+=num(au.linhas[id])*artCusto(m[id]);
  for(const id in (au.tma||{})){const t=S.tma[id];if(t&&num(t.valor))v+=num(au.tma[id])/num(t.valor)*num(t.custoPrev)}return v}
function obraCalc(ob){const orc=obraOrc(ob),T=orc?orcTotais(orc):null,tmaA=obraTma(ob).filter(t=>t.estado==='aprovado');
  const adjud=(T?T.venda:num(ob.valorAdjudicado))+sum(tmaA,t=>num(t.valor));
  const cert=obraAutos(ob).filter(a=>CERT.includes(a.estado));
  const certificado=sum(cert,a=>autoValor(a,orc))+sum(obraParc(ob).filter(p=>p.estado!=='prevista'),p=>parcValor(p,ob)),custoPrevExec=sum(cert,a=>autoCustoPrev(a,orc));
  const custoPrevTotal=(T?T.custo:0)+sum(tmaA,t=>num(t.custoPrev));
  const custoReal=sum(list('custos').filter(c=>c.obraId===ob.id),c=>num(c.valor));
  const desvio=custoReal-custoPrevExec,desvioPct=custoPrevExec>0?desvio/custoPrevExec*100:0;
  const custoFinal=custoPrevExec>0?custoReal+Math.max(custoPrevTotal-custoPrevExec,0)*(1+desvioPct/100):Math.max(custoPrevTotal,custoReal);
  const hoje=today(),atrasada=!!ob.conclusao&&hoje>ob.conclusao&&ATIVAS.includes(ob.estado);
  return{adjud,certificado,porExecutar:adjud-certificado,avanco:adjud?certificado/adjud*100:0,custoPrevExec,custoPrevTotal,custoReal,desvio,desvioPct,custoFinal,
    margemOrc:adjud?(adjud-custoPrevTotal)/adjud*100:0,margemProj:adjud?(adjud-custoFinal)/adjud*100:0,
    retido:sum(cert,a=>autoValor(a,orc)*num(a.retencaoPct)/100),atrasada,diasAtraso:atrasada?diffDays(ob.conclusao,hoje):0,
    diasRestantes:ob.conclusao?diffDays(hoje,ob.conclusao):null}}
function tesouraria(ob){const orc=obraOrc(ob),cli=S.clientes[ob.clienteId]||{},prazo=blank(cli.prazoPag)?30:num(cli.prazoPag),iva=blank(ob.ivaAutos)?num(cfg().iva):num(ob.ivaAutos),mov=[];
  obraAutos(ob).filter(a=>CERT.includes(a.estado)).forEach(a=>{const v=autoValor(a,orc);
    mov.push({data:a.recebido||a.prevReceb||addDays(a.dataAprov||a.data||today(),prazo),valor:v*(1-num(a.retencaoPct)/100)*(1+iva/100),real:!!a.recebido,txt:'Auto n.º '+a.numero})});
  obraParc(ob).forEach(p=>{const v=parcValor(p,ob);mov.push({data:p.pagoEm||p.data||today(),valor:v*(1+iva/100),real:p.estado==='paga',txt:'Parcela: '+p.desc})});
  obraCom(ob).forEach(x=>mov.push({data:x.recebidoEm||x.data||today(),valor:comValor(x)*(1+iva/100),real:x.estado==='recebida',txt:'Comissão: '+x.desc}));
  list('custos').filter(c=>c.obraId===ob.id).forEach(c=>mov.push({data:c.pago||c.pagPrev||c.data||today(),valor:-cTotal(c),real:!!c.pago,txt:c.desc}));
  const m={};mov.forEach(x=>{const k=x.data.slice(0,7);m[k]=m[k]||{mes:k,ent:0,sai:0,prev:false};if(x.valor>=0)m[k].ent+=x.valor;else m[k].sai-=x.valor;if(!x.real)m[k].prev=true});
  const rows=Object.values(m).sort((a,b)=>a.mes.localeCompare(b.mes));let ac=0;rows.forEach(r=>{r.saldo=r.ent-r.sai;ac+=r.saldo;r.acum=ac});
  return{rows,mov,iva,prazo}}
function alertas(){const C=cfg(),out=[],hoje=today();
  list('obras').filter(o=>!o.arquivada&&ATIVAS.includes(o.estado)).forEach(o=>{const c=obraCalc(o);
    if(c.atrasada)out.push({ob:o,cls:'bad',txt:'Prazo ultrapassado há '+c.diasAtraso+' dias'});
    if(c.custoPrevExec>0&&c.desvioPct>num(C.alertaDesvio))out.push({ob:o,cls:'bad',txt:'Custo '+nf(c.desvioPct,1)+' % acima do orçamentado'});
    if(c.custoReal>0&&c.adjud>0&&c.margemProj<num(C.alertaMargem))out.push({ob:o,cls:'warn',txt:'Margem projetada de '+nf(c.margemProj,1)+' %'});
    obraAutos(o).filter(a=>a.estado==='enviado'&&a.dataEnvio&&diffDays(a.dataEnvio,hoje)>num(C.alertaAuto)).forEach(a=>out.push({ob:o,cls:'warn',txt:'Auto n.º '+a.numero+' por aprovar há '+diffDays(a.dataEnvio,hoje)+' dias'}));
    obraParc(o).filter(parcAtraso).forEach(p=>out.push({ob:o,cls:'bad',txt:'Parcela "'+p.desc+'" por receber desde '+fdate(p.data)}));
    const neg=tesouraria(o).rows.find(r=>r.mes>=hoje.slice(0,7)&&r.acum<0);
    if(neg)out.push({ob:o,cls:'warn',txt:'Saldo de tesouraria negativo previsto em '+fmes(neg.mes)})});
  return out}

/* ---------- peças de interface ---------- */
const pill=(t,cls='')=>`<span class="pill ${cls}">${esc(t)}</span>`;
const btn=(label,act,data={},cls='')=>`<button type="button" class="btn ${cls}" data-act="${act}" ${Object.entries(data).map(([k,v])=>`data-${k}="${esc(v)}"`).join(' ')}>${esc(label)}</button>`;
const head=(eyebrow,title,actions='')=>`<div class="phead"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1></div><div class="actions">${actions}</div></div>`;
const empty=(t,p,a='')=>`<div class="empty"><h3>${esc(t)}</h3><p>${esc(p)}</p>${a}</div>`;
const kpi=(l,v,s,cls='')=>`<div class="kpi ${cls}"><div class="kl">${esc(l)}</div><div class="kv">${esc(v)}</div><div class="ks">${esc(s)}</div></div>`;
const noAccess=()=>`<div class="wrap">${empty('Sem acesso',typeof mode!=='undefined'&&mode==='cloud'?'A sua conta não tem acesso a esta área. Se precisar, peça ao administrador ou ao responsável da obra.':'O perfil '+ROLES[role]+' não tem acesso a esta área. Mude de perfil em "Trocar de perfil", no topo.',typeof mode!=='undefined'&&mode==='cloud'?'<a class="btn" href="#resumo">Voltar ao início</a>':'')}</div>`;
const obLabel=o=>`<span class="dot" style="background:${esc(o.cor||CORES[0])}"></span><span class="mono">${esc(o.codigo)}</span> ${esc(o.designacao)}`;
let tt=null;function toast(m){const t=$('#toast');if(!t)return;t.textContent=m;t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',3800)}
function paintSync(){const s=$('#sync');if(!s)return;let c='',t='Sincronizado';
  if(mode==='loading'){c='busy';t=slow?'Os dados ainda não responderam':'A ligar aos dados…'}
  else if(syncErr){c='err';t='Sem ligação aos dados'}
  else if(typeof filaN!=='undefined'&&filaN){c='busy';t=filaN+' por enviar (sem rede)'}
  else if(dirty.size){c='busy';t='A guardar…'}
  else if(mode==='local')t='Guardado só neste browser';
  else if(mode==='cloud')t='Guardado na cloud';
  s.className=c;s.lastElementChild.textContent=t}
const NAV=[['Operação',[['painel','Painel','obras'],['obras','Obras','obras'],['aprovacoes','Aprovações','autos'],['mensagens','Mensagens','obras'],['avisos','Avisos','fat|custos']]],['Projeto',[['projetos','Projetos e honorários','proj'],['licenciamento','Licenciamento','proj']]],['Equipas',[['planeamento','Planeamento','plan'],['presencas','Presenças','pres']]],['Gestão',[['faturacao','Faturação a clientes','fat'],['faturas','Faturas recebidas','custos'],['resultados','Resultados das obras','custos'],['despesas','Despesas gerais','custos'],['estado','Contas com o Estado','custos'],['precos','Base de preços','precos']]],
  ['Cadastro',[['clientes','Clientes','cad'],['fornecedores','Fornecedores','cad'],['subempreiteiros','Subempreiteiros','cad'],['trabalhadores','Trabalhadores','pess'],['equipas','Equipas','pess'],['colaboradores','Colaboradores','proj']]],['Conta',[['definicoes','Definições','defs'],['historico','Histórico','defs'],['ajuda','Ajuda','obras']]]];
const ICONS={mensagens:'<path d="M4 5h16v11H8l-4 4z"/>',projetos:'<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 20v-5h4v5"/>',licenciamento:'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',despesas:'<rect x="3" y="6" width="18" height="13" rx="1"/><path d="M3 10h18M7 15h4"/>',estado:'<path d="M3 21h18M5 21V10M10 21V10M14 21V10M19 21V10M2 10l10-6 10 6z"/>',colaboradores:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 6 2 6 5.5"/>',avisos:'<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',resultados:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',historico:'<path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5M12 8v4l3 2"/>',planeamento:'<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4M7 17h7"/>',presencas:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',faturas:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',painel:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',obras:'<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>',aprovacoes:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',faturacao:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h6M9 16h6"/>',precos:'<rect x="3" y="7" width="18" height="13"/><path d="M9 7V4h6v3M3 12h18"/>',clientes:'<rect x="5" y="3" width="14" height="18"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',fornecedores:'<path d="M3 4h3l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',subempreiteiros:'<path d="M4 16a8 8 0 0116 0z"/><path d="M2 16h20M12 8V5"/>',trabalhadores:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',equipas:'<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0114 0"/><path d="M16 5a3.5 3.5 0 010 6M18 14a7 7 0 014 7"/>',definicoes:'<path d="M4 6h10M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',ajuda:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 115 0c0 1.5-2.5 2-2.5 4M12 17h0"/>'};
function paintNav(){$('#emp').textContent=cfg().nome||'';
  const pendN=list('autos').filter(a=>a.estado==='enviado').length+list('tma').filter(t=>t.estado==='proposto').length,hj=today(),bd={mensagens:list('obras').reduce((n,o)=>n+naoLidasEq(o),0),aprovacoes:pendN,faturas:list('custos').filter(c=>isDoc(c)&&!c.pago&&cVenc(c)<hj).length,avisos:avisosN()};
  const cur=route.startsWith('obra-')?'obras':route.startsWith('projeto-')?'projetos':route;
  if(window.LPJ_REACT){window.LPJ_REACT.refresh();const rs0=$('#role');if(rs0&&!rs0.options.length){rs0.innerHTML=Object.entries(ROLES).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');rs0.value=role}return}
  $('#nav').innerHTML=role==='dono'?'<div class="ng">Portal</div><a class="on" href="#painel">As minhas obras</a>':
    NAV.map(([g,it])=>{const v=it.filter(i=>navOn(i[0])&&i[2].split('|').some(a=>can(a)));return v.length?`<div class="ng">${g}</div>`+v.map(([h,l])=>`<a href="#${h}" class="${cur===h?'on':''}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[h]||''}</svg><span>${l}</span>${bd[h]?`<span class="badge">${bd[h]}</span>`:''}</a>`).join(''):''}).join('');
  const rs=$('#role');if(!rs.options.length)rs.innerHTML=Object.entries(ROLES).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');rs.value=role}

