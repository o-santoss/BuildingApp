import os,re,sys,json
P='/home/claude/lpj-cd-lovable'
LEG=P+'/public/legacy/'
def rd(f): return open(LEG+f,encoding='utf-8').read()
def wr(f,s): open(LEG+f,'w',encoding='utf-8').write(s)
def rep(f,old,new,cnt=1):
    s=rd(f);n=s.count(old)
    if n!=cnt: sys.exit(f'{f}: count {n} for {old[:80]}')
    wr(f,s.replace(old,new))

# 1. coleção do diário de obra
rep('01-base.js',"'mensagens','historico'];","'mensagens','diario','historico'];")
# 2. menu: desenhado pelo React quando existe
rep('01-base.js',"  $('#nav').innerHTML=role==='dono'?","  if(window.LPJ_REACT){window.LPJ_REACT.refresh();const rs0=$('#role');if(rs0&&!rs0.options.length){rs0.innerHTML=Object.entries(ROLES).map(([k,l])=>`<option value=\"${k}\">${l}</option>`).join('');rs0.value=role}return}\n  $('#nav').innerHTML=role==='dono'?")
# 3. perfil encarregado
f11='11-arranque-perfis-contas.js'
rep(f11," cliente:{nome:'Dono de obra'"," encarregado:{nome:'Encarregado',desc:'No estaleiro, no telemóvel: quem está em obra, fotografias e o diário do dia.',role:'enc',ativ:'obra',home:'hoje',ic:'<path d=\"M4 15a8 8 0 0116 0z\"/><path d=\"M2 15h20M12 7V4\"/>'},\n cliente:{nome:'Dono de obra'")
# 4. render: ecrãs em React
f13='13-projetos-licenciamento-e-arranque.js'
rep(f13,"  v.innerHTML=(role==='dono'?vPortal():route.startsWith('obra-')?vObra(route.slice(5)):route.startsWith('projeto-')?vProjeto(route.slice(8)):(VIEWS[route]||(ativ()==='projeto'?vProjetos:vPainel))()",
 "  const rx=window.LPJ_REACT?window.LPJ_REACT.screenFor(route,role):null;\n  if(rx){if(!v.querySelector('#rx-view'))v.innerHTML='<div id=\"rx-view\"></div>'+credit();window.LPJ_REACT.show(rx);paintRgpd()}\n  else{if(window.LPJ_REACT)window.LPJ_REACT.show(null);\n  v.innerHTML=(route.startsWith('obra-')?vObra(route.slice(5)):route.startsWith('projeto-')?vProjeto(route.slice(8)):(VIEWS[route]||(ativ()==='projeto'?vProjetos:vPainel))()")
s=rd(f13)
i=s.find("window.LPJ_REACT.show(null);\n  v.innerHTML=(")
j=s.find("+credit();paintRgpd();",i)
assert j>0
s=s[:j]+"+credit();paintRgpd()}"+s[j+len("+credit();paintRgpd()"):]
wr(f13,s)

# 5. retirar a vista antiga do cliente (agora em React)
f12='12-area-do-cliente.js'
s=rd(f12)
a=s.find("function vPortal(){");b=s.find("function seenGet(id)")
assert 0<a<b
s=s[:a]+s[b:]
a=s.find("let seenT=null;function seenLater(");b=s.find("function msgItem(")
c=s.find("/* ---------- decisões do cliente ---------- */")
# guardar msgItem e compose (usados pela equipa); apagar pCard, pInicio, pAprov e as secções antigas
seg1=s[a:b]  # seenLater + pCard + pInicio + pAprov
mid=s[b:c]
keep=[]
for fn in ['function msgItem(','function compose(','const equipaOb=']:
    k=mid.find(fn); assert k>=0,fn
    e=mid.find('\nfunction ',k+5); e2=mid.find('\nconst ',k+5)
    ends=[x for x in [e,e2] if x>0]; e=min(ends) if ends else len(mid)
    keep.append(mid[k:e].strip('\n'))
k=mid.find('const propSnap=');e=mid.find('\n',k);keep.append(mid[k:e])
s=s[:a]+'\n'.join(keep)+'\n\n'+s[c:]
wr(f12,s)
for gone in ['function pInicio(','function pAprov(','function pMsgs(','function pFotos(','function pOrcs(','function pPedido(','function pContas(','function pDes(','function pAtas(','function pDocs(','function vPortal(']:
    assert gone not in rd(f12), gone

# 6. ponte para o React: nomes que os ecrãs React leem
names=['S','ui','DEMO','avisosGrupos','fatRow','autoBtns','role','perfil','route','mode','membro','eu','sampleCap','P10','PERFIS','NAV','ICONS','PSEC','PASTAS','PASTAS_EN','DES_FASES','ESTADOS','ESTADOS_EN','ECLS','CERT','PRES_ST','ACT','LOGO','ROLES',
 'list','put','del','uid','num','blank','round2','sum','eur','nf','fdate','fdt','today','addDays','diffDays','seg','cfg','can','navOn','ativ','tl','txL',
 'obraCalc','obraParc','parcValor','obraIva','obraAutos','obraTma','autoValor','obraOrc','byOb','fotosOb','msgsOb','naoLidasCli','naoLidasEq','pendCli','propsPed','prpCli','prpIva','seenGet',
 'axUrl','isImg','openAnexo','storeFile','anexoErr','toast','render','msgAdd','cliNome','nowIso','pAprovar','pRejeitar','pInfo','pEscolher','pEscolhaView','msgTraduzir',
 'avisosN','isDoc','cVenc','planosDia','presId','presCalc','hm','openForm','askConfirm','zipAx','ataPdf','perfilAtual','isoOk','filaN','filaEnviar','mode','CORES','ATIVAS','projDaObra','tabOrc','tabAutos','tabPag','tabTma','tabCustos','tabTes','tabCli','DIAS','wd','fdm','conflitos','planDe','planCusto','verCustoMO','cfg','diffDays','blank','ROLES','role','del','uid','askConfirm','PERFIS','axBlob','selOrc','orcTotais','artPreco','artCusto','ORC_ST','MARCAS','sb','empId','AUTO_ST','ACLS','autoDecisoes','autoTemAprovacao','parcBase','parcAtraso','PARC_ST','projCalc','resCard','moCard','comCard','isDoc','cVenc','tesouraria','fmes','iaLocal','iaEstadoAtual','iaMesAtual','iaEnvolver','iaRegistar','cFotos','cDes','cDocs','cOrcs','cEsc','pendCli','equipaOb','tocEstado','tocCarregar','tocChamar']
names=list(dict.fromkeys(names))
body=',\n '.join(f'get {n}(){{return {n}}}' for n in names)
bridge=f"""
/* ---------- ponte para os ecrãs em React (src/react) ---------- */
// Os ecrãs React leem os dados e as funções da aplicação através de window.LPJ.
window.LPJ={{
 {body},
 setUi(patch){{Object.assign(ui,patch);render()}}
}};
"""
s=rd(f13)
k=s.rfind("if(typeof module!=='undefined'")
assert k>0
s=s[:k]+bridge+s[k:]
wr(f13,s)

# 7. base de dados: o perfil encarregado já está em supabase/schema.sql

# 8. rede fraca no estaleiro: fila de envio guardada no telemóvel (só com contas reais)
f01='01-base.js'
rep(f01,"    else if(mode==='cloud')await cloudWrite(c,id,o);","    else if(mode==='cloud')await cloudGuardar(c,id,o);")
rep(f01,"  else if(syncErr){c='err';t='Sem ligação aos dados'}","  else if(syncErr){c='err';t='Sem ligação aos dados'}\n  else if(typeof filaN!=='undefined'&&filaN){c='busy';t=filaN+' por enviar (sem rede)'}")
rep(f11,"if(dirty.has(k2))return;","if(dirty.has(k2)||FILA_K.has(k2))return;")
rep(f11,"  COLS.forEach(c=>S[c]=N[c])}","  COLS.forEach(c=>S[c]=N[c]);await filaAplicar()}")
f04='04-aprovacoes-faturacao-planeamento.js'
rep(f04,"  if(mode==='cloud')return await cloudUpload(f,nome);","  if(mode==='cloud')return await cloudUploadOuFila(f,nome);")
f10='10-acoes.js'
rep(f10," async sair(){closeModal();"," async sair(x){if(filaN&&!(x&&x.forca)){await filaEnviar();if(filaN){askConfirm('Há '+filaN+' registo(s) deste aparelho ainda por enviar (sem rede). Se sair agora, perdem-se. Sair mesmo assim?','Sair e perder',()=>ACT.sair({forca:1}));return}}await filaLimpar();closeModal();")
FILA_JS=r"""
/* ---------- rede fraca: fila de envio guardada neste aparelho (só com contas reais) ----------
   Se a gravação falha por falta de rede, o registo fica numa fila (IndexedDB) e é enviado sozinho
   quando a rede volta. Erros de permissão não entram na fila. A fila é por pessoa e por empresa,
   e é apagada ao sair. */
const FILA_DB='lpjcdb-fila',FILA_K=new Set();let filaN=0,filaA=false;
function filaPref(){return String(eu&&eu.id||'x')+'|'+String(empId||'x')+'|'}
function filaIdb(){return new Promise((res,rej)=>{const r=indexedDB.open(FILA_DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('reg');r.result.createObjectStore('ax')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function filaReq(st,rw,fn){const d=await filaIdb();return new Promise((res,rej)=>{const t=d.transaction(st,rw?'readwrite':'readonly');const q=fn(t.objectStore(st));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})}
async function filaLer(st){const pr=filaPref();const ks=await filaReq(st,0,o=>o.getAllKeys())||[],vs=await filaReq(st,0,o=>o.getAll())||[];return ks.map((k,i)=>[k,vs[i]]).filter(([k])=>String(k).startsWith(pr))}
async function filaConta(){try{FILA_K.clear();const r=await filaLer('reg'),a=await filaLer('ax');r.forEach(([,v])=>FILA_K.add(v.c+'/'+v.id));filaN=r.length+a.length}catch(e){}paintSync();if(window.LPJ_REACT)window.LPJ_REACT.refresh()}
const redeFalhou=e=>!navigator.onLine||!!e&&(e.code==='timeout'||e.status===0||/fetch|network|load failed|timeout|offline/i.test(String(e.message||e)));
const comTempo=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout',message:'timeout'}),ms))]);
async function cloudGuardar(c,id,o){const k=c+'/'+id;
  try{await comTempo(cloudWrite(c,id,o),20000);if(FILA_K.has(k)){await filaReq('reg',1,s=>s.delete(filaPref()+k));await filaConta()}}
  catch(e){if(!redeFalhou(e))throw e;await filaReq('reg',1,s=>s.put({c,id,o:o?clone(o):null},filaPref()+k));const n0=filaN;await filaConta();if(!n0)toast('Sem rede: fica guardado neste aparelho e é enviado quando a rede voltar.')}}
async function cloudUploadOuFila(f,nome){
  try{return await comTempo(cloudUpload(f,nome),60000)}
  catch(e){if(!redeFalhou(e))throw e;const id='fx'+uid();await idbPut(id,f);await filaReq('ax',1,s=>s.put({id,nome,tipo:f.type},filaPref()+id));await filaConta();
    return{id,local:1,fila:1,nome,tipo:f.type,tam:f.size}}}
async function filaAplicar(){try{for(const[,v]of await filaLer('reg')){if(!S[v.c])continue;if(v.o)S[v.c][v.id]=v.o;else delete S[v.c][v.id]}}catch(e){}await filaConta();setTimeout(filaEnviar,1500)}
function trocaAx(x,de,para){if(Array.isArray(x))return x.map(y=>trocaAx(y,de,para));if(x&&typeof x==='object'){if(x.id===de&&x.fila)return Object.assign({},para);const o={};for(const k in x)o[k]=trocaAx(x[k],de,para);return o}return x}
async function filaEnviar(){if(filaA||mode!=='cloud'||!navigator.onLine)return;filaA=true;let erro=0;
  try{
    for(const[k,v]of await filaLer('ax')){const b=await idbGet(v.id).catch(()=>null);
      if(b){const a=await comTempo(cloudUpload(b,v.nome),60000);const t=JSON.stringify(v.id);
        COLS.forEach(c=>Object.keys(S[c]||{}).forEach(rid=>{const r=S[c][rid];if(r&&JSON.stringify(r).includes(t))put(c,rid,trocaAx(r,v.id,a))}))}
      await filaReq('ax',1,s=>s.delete(k))}
    for(const[k,v]of await filaLer('reg')){const kk=v.c+'/'+v.id;if(dirty.has(kk))continue;
      try{await comTempo(cloudWrite(v.c,v.id,S[v.c]?S[v.c][v.id]:v.o),20000)}catch(e){if(redeFalhou(e))throw e;erro++}
      await filaReq('reg',1,s=>s.delete(k))}
  }catch(e){}finally{filaA=false;await filaConta();if(erro)toast(erro+' registo(s) da fila foram recusados (sem permissão).');if(!filaN)schedRender()}}
async function filaLimpar(){try{for(const st of['reg','ax'])for(const[k,v]of await filaLer(st)){if(st==='ax')await idbDel(v.id).catch(()=>{});await filaReq(st,1,s=>s.delete(k))}}catch(e){}filaN=0;FILA_K.clear()}
async function idbDel(id){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('f','readwrite');t.objectStore('f').delete(id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
if(typeof window!=='undefined'){window.addEventListener('online',()=>filaEnviar());setInterval(()=>{if(filaN)filaEnviar()},30000)}
"""
s11=rd(f11);wr(f11,s11.rstrip()+'\n'+FILA_JS)

# 9. obras de cada pessoa e equipa sem custo por hora para o encarregado
rep(f11,"  COLS.forEach(c=>S[c]=N[c]);await filaAplicar()}","  COLS.forEach(c=>S[c]=N[c]);\n  if(membro&&membro.perfil==='encarregado'&&membro.papel!=='admin'){const q=await sb.rpc('equipa_basica',{p_empresa:empId});if(!q.error&&q.data)q.data.forEach(x=>{S.trabalhadores[x.id]=x.dados})}\n  await filaAplicar()}")
rep(f11,"sb.from('convites').select('id,email,nome,perfil,papel,criado_em').eq('empresa_id',empId).is('aceite_em',null).order('criado_em')]);\n  usersD={m:m.data||[],c:c.data||[],err:(m.error||c.error)?((m.error||c.error).message):''};render()}",
 "sb.from('convites').select('id,email,nome,perfil,papel,criado_em').eq('empresa_id',empId).is('aceite_em',null).order('criado_em')]);\n  const om=await sb.from('obra_membros').select('obra_id,user_id').eq('empresa_id',empId);\n  usersD={m:m.data||[],c:c.data||[],om:om.data||[],err:(m.error||c.error)?((m.error||c.error).message):''};render()}")
rep(f11,"<th>Pessoa</th><th>Perfil</th><th>Administrador</th><th></th>","<th>Pessoa</th><th>Perfil</th><th>Obras</th><th>Administrador</th><th></th>")
rep(f11,"style=\"width:auto\"${u.user_id===eu.id?' disabled':''}>${po(u.perfil)}</select></td><td>${u.papel==='admin'?pill('Sim','ok'):'—'}</td>",
 "style=\"width:auto\"${u.user_id===eu.id?' disabled':''}>${po(u.perfil)}</select></td><td>${obrasDe(u)}</td><td>${u.papel==='admin'?pill('Sim','ok'):'—'}</td>")
rep(f11,"pill('Convite pendente','warn')}</td><td class=\"r\">","pill('Convite pendente','warn')}</td><td></td><td class=\"r\">")
rep(f11,"O perfil Dono de obra ainda não vê dados: a área do cliente chega numa próxima fase.</div>","O perfil Dono de obra ainda não vê dados: a área do cliente chega numa próxima fase. Em <strong>Obras</strong> escolhe as obras de cada pessoa: cada pessoa só vê os registos e anexos das suas obras, e sem obras atribuídas não vê nenhuma. Só o administrador vê todas.</div>")
OBRAS_JS=r"""
/* obras de cada pessoa (Definições > Utilizadores) */
function obrasDe(u){if(u.papel==='admin')return'<span class="muted">Todas</span>';const n=(usersD.om||[]).filter(o=>o.user_id===u.user_id).length;
  const t=n?n+(n>1?' obras':' obra'):'Nenhuma';
  return`${!n?pill(t,'warn'):esc(t)} ${btn('Escolher','userObras',{u:u.user_id},'sm')}`}
ACT.userObras=d=>{const u=(usersD.m||[]).find(x=>x.user_id===d.u);if(!u)return;const tem=new Set((usersD.om||[]).filter(o=>o.user_id===u.user_id).map(o=>o.obra_id));
  const obs=list('obras').filter(o=>!o.arquivada&&o.estado!=='cancelada').sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  showModal(`<div class="mh"><h2>Obras de ${esc(u.nome||u.email||'')}</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div>
  <div class="mb"><p class="muted" style="margin:0 0 10px;font-size:12.5px">Esta pessoa só vê as obras marcadas. Sem nenhuma, não vê nenhuma obra. Só o administrador vê todas. A equipa salarial (custo por hora) nunca aparece ao encarregado.</p>
  ${obs.length?obs.map(o=>`<label class="chk" style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" name="uob" value="${esc(o.id)}"${tem.has(o.id)?' checked':''}> <span class="mono">${esc(o.codigo)}</span> ${esc(o.designacao||'')}</label>`).join(''):'<p class="muted">Ainda não há obras.</p>'}</div>
  <div class="mf"><span class="sp"></span>${btn('Cancelar','closeModal')}${btn('Guardar','userObrasGuardar',{u:u.user_id},'primary')}</div>`)};
ACT.userObrasGuardar=async d=>{const u=(usersD.m||[]).find(x=>x.user_id===d.u);if(!u)return;const sel=[...document.querySelectorAll('#modal-root input[name=uob]:checked')].map(i=>i.value);
  const pf=['construtor','pm','arquiteto','engenheiro','encarregado','cliente'].includes(u.perfil)?u.perfil:'construtor';
  const r1=await sb.from('obra_membros').delete().match({empresa_id:empId,user_id:u.user_id});if(r1.error){toast(r1.error.message);return}
  if(sel.length){const r2=await sb.from('obra_membros').insert(sel.map(o=>({empresa_id:empId,obra_id:o,user_id:u.user_id,perfil:pf})));if(r2.error){toast(r2.error.message);return}}
  closeModal();toast(sel.length?'Obras guardadas.':'Sem obras marcadas.');usersLoad()};
"""
s11=rd(f11);wr(f11,s11.rstrip()+'\n'+OBRAS_JS)

# 10. tarefas: coleções novas, lugar do valor por hora em Definições e redesenho do React depois dos ecrãs antigos
rep(f01,"'mensagens','diario','historico'];","'mensagens','diario','tarefas','taxas','vistos','historico'];")
rep('05-faturas-definicoes-ajuda.js',"${vUtilizadores()}${vAcessos()}","<div id=\"rx-tema\"></div>${mode==='cloud'?'<div id=\"rx-planos\"></div>':''}${vUtilizadores()}${(can('custos')||can('proj'))?'<div id=\"rx-taxas\"></div>':''}${vAcessos()}")
rep(f13,"+credit();paintRgpd()};","+credit();paintRgpd();if(window.LPJ_REACT)window.LPJ_REACT.refresh()};")

# 11. desenhos substituídos: na área do cliente da equipa, o ficheiro antigo abre-se só em Desenhos (com a marca)
rep(f12,"${d.anexo&&d.anexo.id?anexoBtn('desenhos',d.id,'anexo'):''}","${d.anexo&&d.anexo.id?(d.estado==='substituido'?'<a class=\"btn sm\" href=\"#desenhos\">Ver em Desenhos</a>':anexoBtn('desenhos',d.id,'anexo')):''}")

# 12. vistos dos desenhos são prova: a reposição de cópias não os toca (a base de dados recusa alterá-los)
rep(f10,"COLS.forEach(c=>Object.entries(d.dados[c]||{}).forEach(([id,o])=>put(c,id,o)))","COLS.forEach(c=>Object.entries(d.dados[c]||{}).forEach(([id,o])=>{if(c==='vistos'&&S.vistos[id])return;put(c,id,o)}))")

f05='05-faturas-definicoes-ajuda.js'
# 13. política de privacidade (rascunho): ligações na entrada, no aviso de dados e na conta; aviso sobre os vistos ao apagar a conta
rep(f11,"Cada pessoa vê só os dados da sua empresa e o que o seu perfil precisa.</p>","Cada pessoa vê só os dados da sua empresa e o que o seu perfil precisa. <a href=\"privacidade.html\" target=\"_blank\" rel=\"noopener\">Política de privacidade</a></p>")
rep(f11,"${btn('Apagar a minha conta','apagarConta',{},'sm danger')}","${btn('Apagar a minha conta','apagarConta',{},'sm danger')}<a class=\"btn sm\" href=\"privacidade.html\" target=\"_blank\" rel=\"noopener\">Política de privacidade</a>")
rep(f05,"Registe dados pessoais de trabalhadores e clientes só quando forem necessários para a obra.</span>","Registe dados pessoais de trabalhadores e clientes só quando forem necessários para a obra. <a href=\"privacidade.html\" target=\"_blank\" rel=\"noopener\">Política de privacidade</a></span>")
rep(f10,"A sua conta e o acesso às empresas são apagados e o seu nome sai do histórico. Os registos das obras ficam na empresa. Não é possível desfazer.","A sua conta e o acesso às empresas são apagados e o seu nome sai do histórico. Os registos das obras ficam na empresa. Os vistos que deu em desenhos e as aprovações de autos que registou ficam guardados com o seu nome, a data e a hora, como prova de obra. Não é possível desfazer.")

# 14. aprovação dos autos como prova: quem aprovou (dono de obra ou fiscalização), quando, como e quem registou;
#     cada decisão fica num registo que não se altera; a faturação só aceita autos com a aprovação registada
def repline(f,prefix,new):
    s=rd(f);ls=s.split('\n');ix=[i for i,l in enumerate(ls) if l.startswith(prefix)]
    if len(ix)!=1: sys.exit(f'{f}: {len(ix)} linhas com {prefix}')
    ls[ix[0]]=new;wr(f,'\n'.join(ls))
rep(f01,"'vistos','historico'];","'vistos','aprovacoes','historico'];")
repline(f10," autoAprov(d){",r""" autoAprov(d){const a=S.autos[d.id];if(!a||a.estado!=='enviado'){toast('Só se aprova um auto que foi enviado ao dono de obra.');return}
  const ob=S.obras[a.obraId]||{},cli=S.clientes[ob.clienteId]||{},portal=role==='dono';
  openForm({title:'Aprovar auto n.º '+a.numero,saveLabel:'Aprovar',intro:portal?'A aprovação fica registada com o seu nome, a data e a hora.':'Registe quem aprovou o auto. Fica guardado com o seu nome, a data e a hora, e não pode ser alterado nem apagado.',
    values:{ent:'dono',por:portal?cliNome(ob):(cli.contacto||cli.nome||''),dataAprov:today(),meio:'email'},
    fields:portal?[{k:'por',l:'O seu nome',req:1}]:[{k:'ent',l:'Quem aprova',t:'select',o:[['dono','Dono de obra'],['fisc','Fiscalização']]},{k:'por',l:'Nome de quem aprovou',req:1},{k:'dataAprov',l:'Data da aprovação',t:'date',req:1},{k:'meio',l:'Como aprovou',t:'select',o:[['email','Por email'],['papel','Documento assinado'],['reuniao','Em reunião de obra'],['outro','Outro']]},{k:'nota',l:'Nota (opcional)',full:1}],
    validate:v=>!portal&&v.dataAprov>today()?'A data da aprovação não pode ser no futuro.':'',
    onSave:v=>{const ent=portal?'dono':v.ent,dataAprov=portal?today():v.dataAprov,nome=String(v.por).trim();
      const rid=autoDecisao(a,{decisao:'aprovado',entidade:ent,nome,dataAprov,meio:portal?'portal':v.meio,nota:portal?'':String(v.nota||'').trim()});
      put('autos',a.id,Object.assign({},a,{estado:'aprovado',aprovadoPor:nome+(ent==='fisc'?' (fiscalização)':''),aprovadoEntidade:ent,dataAprov,aprovacaoId:rid}))}})},
 autoAnular(d){const a=S.autos[d.id];if(!a||a.estado!=='aprovado'){toast('Só se anula a aprovação de um auto aprovado e ainda não faturado.');return}
  openForm({title:'Anular a aprovação do auto n.º '+a.numero,saveLabel:'Anular aprovação',intro:'O auto volta a ficar à espera de aprovação. A aprovação anterior e esta anulação ficam ambas registadas.',fields:[{k:'motivo',l:'Motivo',t:'textarea',req:1}],
    onSave:v=>{autoDecisao(a,{decisao:'anulado',motivo:String(v.motivo).trim()});const o=Object.assign({},a,{estado:'enviado'});delete o.aprovadoPor;delete o.aprovadoEntidade;delete o.dataAprov;delete o.aprovacaoId;put('autos',a.id,o)}})},""")
repline(f10," autoDev(d){",r""" autoDev(d){const a=S.autos[d.id];if(!a||a.estado!=='enviado'){toast('Só se devolve um auto que foi enviado ao dono de obra.');return}
  const ob=S.obras[a.obraId]||{},cli=S.clientes[ob.clienteId]||{},portal=role==='dono';
  openForm({title:'Devolver auto n.º '+a.numero,saveLabel:'Devolver',values:{ent:'dono',por:portal?cliNome(ob):(cli.contacto||cli.nome||'')},
    fields:portal?[{k:'motivo',l:'Motivo da devolução',t:'textarea',req:1}]:[{k:'ent',l:'Quem devolve',t:'select',o:[['dono','Dono de obra'],['fisc','Fiscalização']]},{k:'por',l:'Nome de quem devolveu',req:1},{k:'motivo',l:'Motivo da devolução',t:'textarea',req:1}],
    onSave:v=>{autoDecisao(a,{decisao:'devolvido',entidade:portal?'dono':v.ent,nome:portal?cliNome(ob):String(v.por).trim(),motivo:String(v.motivo).trim()});put('autos',a.id,Object.assign({},a,{estado:'devolvido',motivo:v.motivo}))}})},""")
repline(f10," fatExport(d){",r""" fatExport(d){const cand=d.id==='*'?list('autos').filter(a=>a.estado==='aprovado'):[S.autos[d.id]].filter(a=>a&&a.estado==='aprovado'),as=cand.filter(autoTemAprovacao),fora=cand.length-as.length;
  if(!as.length){toast(fora?'Nenhum auto tem a aprovação do dono de obra ou da fiscalização registada.':'Não há autos aprovados por faturar.');return}
  const csv=fatCsv(as);as.forEach(a=>put('autos',a.id,Object.assign({},a,{estado:'faturado',exportadoEm:today()})));render();saveFile('faturacao-'+today()+'.csv','﻿'+csv,csv);
  if(fora)toast(fora+(fora===1?' auto ficou':' autos ficaram')+' de fora por não ter a aprovação registada.')},""")
rep(f04,"const pr=list('autos').filter(a=>a.estado==='aprovado')","const pr=list('autos').filter(a=>a.estado==='aprovado'&&autoTemAprovacao(a))")
wr(f10,rd(f10)+r"""
/* decisões sobre autos (prova): cada uma fica num registo que não se altera; na versão online,
   a base de dados escreve quem registou e a hora do servidor */
function quemRegista(){if(mode==='cloud'&&eu)return (membro&&membro.nome)||eu.email||'';return (PERFIS[perfil]||{}).nome||perfil||''}
function autoDecisao(a,o){const id=uid(),ob=S.obras[a.obraId]||{},orc=obraOrc(ob);
  put('aprovacoes',id,Object.assign({id,autoId:a.id,obraId:a.obraId,numero:a.numero,valor:orc?round2(autoValor(a,orc)):0,registadoPor:role==='dono'?cliNome(ob):quemRegista(),em:new Date().toISOString()},o));return id}
function autoDecisoes(a){return list('aprovacoes').filter(x=>x.autoId===a.id).sort((x,y)=>String(x.em).localeCompare(String(y.em)))}
function autoTemAprovacao(a){if(a.exemplo)return true;const d=autoDecisoes(a);return !!d.length&&d[d.length-1].decisao==='aprovado'}
""")

# 15. modo de demonstração separado: ?demo na morada. Guarda só neste browser (chave própria), nunca liga à base de dados.
#     Os dados de exemplo só existem aí; nas contas reais não se carregam (e a base de dados recusa-os).
rep(f01,"const LKEY='lpjcdb-dados';","const DEMO=(()=>{try{return new URLSearchParams(location.search).has('demo')}catch(e){return false}})();\nconst LKEY=DEMO?'lpjcdb-demo-dados':'lpjcdb-dados';")
rep(f01,"  if(CLOUD()){cloudInit();return}","  if(DEMO){mode='local';loadLocal();if(!list('obras').length&&!list('projetos').length)demoCarregar();render();return}\n  if(CLOUD()){cloudInit();return}")
rep(f10," loadEx(){askConfirm("," loadEx(){if(mode==='cloud'){toast('Os dados de exemplo só existem no modo de demonstração.');return}askConfirm(")
rep(f10," clearEx(){askConfirm("," clearEx(){if(mode==='cloud')return;askConfirm(")
wr(f10,rd(f10)+r"""
/* modo de demonstração: carrega os exemplos sozinho na primeira visita */
function demoCarregar(){const E=exemplos();COLS.forEach(c=>{if(c!=='config')Object.values(E[c]||{}).forEach(r=>{S[c][r.id]=r})});S.config.empresa=Object.assign({},S.config.empresa||{},{nome:E.config.empresa.nome,denominacao:E.config.empresa.denominacao,localidade:E.config.empresa.localidade});saveLocal()}
""")
rep(f05,"""  <div class="card"><div class="ch"><h3>Dados de exemplo</h3></div><div class="cb">${COLS""","""  ${mode==='cloud'?`<div class="card"><div class="ch"><h3>Dados de exemplo</h3></div><div class="cb"><p style="margin:0">As contas reais não aceitam dados de exemplo. Para experimentar a aplicação com obras de exemplo, abra o <a href="?demo=1" target="_blank" rel="noopener">modo de demonstração</a>: fica guardado só neste browser e não toca nos dados da empresa.</p></div></div>`:''}${mode==='cloud'?'':`<div class="card"><div class="ch"><h3>Dados de exemplo</h3></div><div class="cb">${COLS""")
rep(f05,"""${btn('Carregar dados de exemplo','loadEx')}`}</div></div></div>`}""","""${btn('Carregar dados de exemplo','loadEx')}`}</div></div>`}</div>`}""")
rep(f11,"""Cada pessoa vê só os dados da sua empresa e o que o seu perfil precisa. <a href=\"privacidade.html\"""","""Cada pessoa vê só os dados da sua empresa e o que o seu perfil precisa. <a href=\"?demo=1\">Ver a demonstração</a> · <a href=\"privacidade.html\"""")

# 16. criar o cliente sem sair do formulário: em qualquer formulário com "Cliente" (projeto, obra…),
#     a lista tem "+ Criar cliente novo…", que mostra nome, NIF, email e telefone e cria o cliente ao guardar
f02='02-formularios-cadastros.js'
wr(f02,rd(f02)+r"""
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
""")

# 17. pessoas do projeto de arquitetura: separador "Pessoas" (React, em src/react/Pessoas.tsx)
rep(f13,"tabs=[['hon','Honorários'],['lic','Licenciamento'],['dados','Dados']];","tabs=[['hon','Honorários'],['lic','Licenciamento'],['pessoas','Pessoas'],['dados','Dados']];")
rep(f13,"const body={hon:tabHon,lic:tabLic,dados:tabPDados}[tab](p,c);","const body={hon:tabHon,lic:tabLic,pessoas:p=>`<div id=\"rx-pessoas\" data-ref=\"${esc(p.id)}\"></div>`,dados:tabPDados}[tab](p,c);")

# 18. convidados de um projeto: entram sem ser da empresa
#     - quem só tem convites para projetos (projeto_membros) entra como convidado dessa empresa
#     - o perfil do ecrã vem do papel no projeto; o dono de obra vai para a área do cliente
#     - não vê o painel, as contas nem o cadastro da empresa; os dados vêm filtrados pela base de dados
f11='11-arranque-perfis-contas.js'
rep(f11,"  membros=r.data||[];if(!membros.length){mode='semempresa';render();return}",
"""  membros=r.data||[];
  try{const pm=await sb.from('projeto_membros').select('empresa_id,ref,papel,nome,interno').eq('user_id',user.id);
    const conv=(pm.data||[]).filter(x=>!x.interno&&!membros.some(m=>m.empresa_id===x.empresa_id));
    if(conv.length){const em=await sb.from('empresas').select('id,nome');const nomeE=e=>((em.data||[]).find(x=>x.id===e)||{}).nome||'';
      [...new Set(conv.map(x=>x.empresa_id))].forEach(e=>{const ps=conv.filter(x=>x.empresa_id===e);membros.push({empresa_id:e,perfil:perfilConvidado(ps),papel:'convidado',convidado:true,nome:(ps.find(x=>x.nome)||{}).nome||'',email:user.email,empresas:{nome:nomeE(e)},projetos:ps})})}}catch(e){}
  if(!membros.length){mode='semempresa';render();return}""")
rep(f11,"  if(membro.perfil==='cliente'){mode='cliente';render();return}","  if(membro.perfil==='cliente'&&!membro.convidado){mode='cliente';render();return}")
rep(f11,"if(!location.hash||location.hash==='#')location.hash='#'+PERFIS[perfil].home;render()}","if(!location.hash||location.hash==='#')location.hash='#'+homeDe();render()}")
rep(f11,"  if(membro&&membro.perfil==='encarregado'&&membro.papel!=='admin'){","  if(membro&&membro.convidado)convidadoPreparar();\n  if(membro&&membro.perfil==='encarregado'&&membro.papel!=='admin'&&!membro.convidado){")
rep(f11,"  sb.rpc('registar_acesso',{p_empresa:empId,","  if(!membro.convidado)sb.rpc('registar_acesso',{p_empresa:empId,")
wr(f11,rd(f11)+r"""
/* convidados de um projeto */
const PAPEL_PERFIL={responsavel:'pm',pm:'pm',construtor:'pm',arquiteto:'arquiteto',engenheiro:'engenheiro',fiscalizacao:'engenheiro',outro:'engenheiro',encarregado:'encarregado',cliente:'cliente'};
function perfilConvidado(ps){const t=ps.map(x=>PAPEL_PERFIL[x.papel]||'engenheiro');return['pm','arquiteto','engenheiro','encarregado','cliente'].find(k=>t.includes(k))||'engenheiro'}
const ehConvidado=()=>!!(membro&&membro.convidado);
function homeDe(){if(!ehConvidado())return PERFIS[perfil].home;return perfil==='encarregado'?'hoje':perfil==='arquiteto'?'projetos':perfil==='cliente'?'painel':'obras'}
const CONV_ROTAS=['obras','projetos','licenciamento','tarefas','desenhos','aprovacoes','mensagens','ajuda','hoje'];
const convRotaOk=r=>!ehConvidado()||role==='dono'||r.startsWith('obra-')||r.startsWith('projeto-')||CONV_ROTAS.includes(r)&&(r!=='hoje'||perfil==='encarregado');
// O dono de obra convidado não lê os clientes da empresa: a área do cliente usa um cliente só deste aparelho, com o seu nome (nunca é gravado).
function convidadoPreparar(){if(perfil!=='cliente')return;let first='';
  list('obras').forEach(o=>{const k=o.clienteId||('cv-'+o.id);if(!o.clienteId)o.clienteId=k;if(!S.clientes[k])S.clientes[k]={id:k,nome:membro.nome||eu.email,idioma:'pt',ativo:true};if(!first)first=k});
  ui.portalCliente=first}
""")
rep(f13,"  const rx=window.LPJ_REACT?window.LPJ_REACT.screenFor(route,role):null;","  if(!convRotaOk(route)){location.hash='#'+homeDe();return}\n  const rx=window.LPJ_REACT?window.LPJ_REACT.screenFor(route,role):null;")
# aprovações feitas por convidados: só se grava a decisão; é a base de dados que muda o auto (aprovacao_aplicar)
f10='10-acoes.js'
rep(f10,"      put('autos',a.id,Object.assign({},a,{estado:'aprovado',aprovadoPor:nome+(ent==='fisc'?' (fiscalização)':''),aprovadoEntidade:ent,dataAprov,aprovacaoId:rid}))}})},",
"      const o=Object.assign({},a,{estado:'aprovado',aprovadoPor:nome+(ent==='fisc'?' (fiscalização)':''),aprovadoEntidade:ent,dataAprov,aprovacaoId:rid});if(ehConvidado()){S.autos[a.id]=o;render()}else put('autos',a.id,o)}})},")
rep(f10," autoAnular(d){const a=S.autos[d.id];"," autoAnular(d){if(ehConvidado()){toast('Só a empresa pode anular uma aprovação.');return}const a=S.autos[d.id];")
rep(f10,"put('autos',a.id,Object.assign({},a,{estado:'devolvido',motivo:v.motivo}))}})},",
"const o=Object.assign({},a,{estado:'devolvido',motivo:v.motivo});if(ehConvidado()){S.autos[a.id]=o;render()}else put('autos',a.id,o)}})},")

# 19. registos dos projetos de arquitetura ligados ao projeto (projetos, fases, partes, documentos…):
#     é este "obra_id" que a base de dados usa para saber quem do projeto os pode ver
rep(f11,"const obraDe=(c,o)=>c==='obras'?o.id:(o.obraId||(c==='propostas'&&S.pedidos[o.pedidoId]?S.pedidos[o.pedidoId].obraId:null)||null);",
"const obraDe=(c,o)=>c==='obras'||c==='projetos'?o.id:(o.obraId||o.projetoId||(c==='propostas'&&S.pedidos[o.pedidoId]?S.pedidos[o.pedidoId].obraId:null)||null);")

# 20. paleta e navegação aprovadas: "Hoje" (resumo) é a entrada de quem gere; Fotos e Diário do encarregado;
#     modo noturno em Definições (React, src/react/Tema.tsx)
rep(f11,"role:'prop',ativ:'obra',home:'painel',","role:'prop',ativ:'obra',home:'resumo',")
rep(f11,"role:'dir',ativ:'ambos',home:'painel',","role:'dir',ativ:'ambos',home:'resumo',")
rep(f11,"role:'prop',ativ:'projeto',home:'projetos',","role:'prop',ativ:'projeto',home:'resumo',")
rep(f11,"role:'med',ativ:'ambos',home:'obras',","role:'med',ativ:'ambos',home:'resumo',")
rep(f11,"const CONV_ROTAS=['obras',","const CONV_ROTAS=['resumo','fotos','diario','obras',")
rep(f11,"CONV_ROTAS.includes(r)&&(r!=='hoje'||perfil==='encarregado');","CONV_ROTAS.includes(r)&&(!['hoje','fotos','diario'].includes(r)||perfil==='encarregado');")
rep(f11,"return perfil==='encarregado'?'hoje':perfil==='arquiteto'?'projetos':perfil==='cliente'?'painel':'obras'}","return perfil==='encarregado'?'hoje':perfil==='cliente'?'painel':'resumo'}")

# 21. equipamentos (cliente Edgar): fichas das máquinas e ferramentas, custo à hora e horas de máquina por obra
#     ficha sem valores em "equipamentos"; valores em "equipcustos"; horas em "equiphoras" (passam a custo da obra)
f01='01-base.js'
s01=rd(f01);k=s01.index("const COLS=['config',");k2=s01.index("]",k)
wr(f01,s01[:k2]+",'equipamentos','equipcustos','equiphoras'"+s01[k2:])
f06='06-historico-pagamentos-avisos.js'
rep(f06,"const COL_L={clientes:'Clientes',","const COL_L={equipamentos:'Equipamentos',equipcustos:'Custos de equipamento',equiphoras:'Horas de máquina',clientes:'Clientes',")
f05='05-faturas-definicoes-ajuda.js'
rep(f05,"  return E}","""  // equipamentos de exemplo: duas máquinas próprias, uma alugada e três ferramentas, com horas já registadas
  p('equipamentos',{id:'eq1',tipo:'maquina',regime:'proprio',designacao:'Retroescavadora JCB 3CX',codigo:'EQ-01',marca:'JCB',modelo:'3CX',matricula:'12-AB-34',aquisicaoData:'2022-03-15',obraId:'ob1',trabalhadorId:'t3',seguradora:'Fidelidade · apólice 55 0123',seguroAte:'2026-12-28',inspecaoAte:'2027-05-10',manutProxHoras:4500,horimetro:4320,horimetroData:'2026-12-01',ativo:true});
  p('equipcustos',{id:'eq1',aquisicaoValor:85000,valorResidual:20000,vidaUtilAnos:10,horasAno:1200,manutencaoAno:3500,seguroAno:1200});
  p('equipamentos',{id:'eq2',tipo:'maquina',regime:'alugado',designacao:'Mini-giratória Kubota KX057',codigo:'EQ-02',marca:'Kubota',modelo:'KX057-5',matricula:'KX057-55871',fornecedor:'Alugueres da Madeira, Lda (exemplo)',obraId:'ob1',seguroAte:'2027-06-30',ativo:true});
  p('equipcustos',{id:'eq2',aluguerDia:180,horasDia:8});
  p('equipamentos',{id:'eq3',tipo:'maquina',regime:'proprio',designacao:'Grua torre Liebherr 71 K',codigo:'EQ-03',marca:'Liebherr',modelo:'71 K',matricula:'LH71-2019-044',aquisicaoData:'2019-06-01',obraId:'ob2',seguroAte:'2027-03-31',inspecaoAte:'2026-12-20',manutProxData:'2027-02-15',ativo:true});
  p('equipcustos',{id:'eq3',aquisicaoValor:140000,valorResidual:35000,vidaUtilAnos:15,horasAno:1600,manutencaoAno:6000,seguroAno:2400});
  p('equipamentos',{id:'eq4',tipo:'ferramenta',regime:'proprio',designacao:'Martelo demolidor Hilti TE 1000',codigo:'FE-01',marca:'Hilti',modelo:'TE 1000-AVR',obraId:'ob1',trabalhadorId:'t1',ativo:true});
  p('equipamentos',{id:'eq5',tipo:'ferramenta',regime:'proprio',designacao:'Rebarbadora Bosch GWS 22-230',codigo:'FE-02',marca:'Bosch',obraId:'ob1',trabalhadorId:'t2',ativo:true});
  p('equipamentos',{id:'eq6',tipo:'ferramenta',regime:'proprio',designacao:'Nível laser rotativo Leica Rugby',codigo:'FE-03',marca:'Leica',obraId:'ob1',trabalhadorId:'t2',ativo:true});
  [['eq1','2026-12-09',6,9.33],['eq1','2026-12-10',7.5,9.33],['eq2','2026-12-10',8,22.5]].forEach(([e,d,h,ch])=>{const id=e+'_ob1_'+d,nm=E.equipamentos[e].designacao;
    p('equiphoras',{id,equipamentoId:e,obraId:'ob1',data:d,horas:h,registadoPor:'Encarregado'});
    p('custos',{id:'eqh-'+id,obraId:'ob1',data:d,desc:'Equipamento: '+nm+' · '+String(h).replace('.',',')+' h × '+ch.toFixed(2).replace('.',',')+' €/h',entidade:e==='eq2'?'Equipamento alugado':'Equipamento próprio',artigoId:'',valor:Math.round(h*ch*100)/100,origem:'equipamento',equipamentoId:e,horasId:id,horas:h,custoHora:ch})});
  return E}""")
rep(f13,"const VIEWS={avisos:vAvisos,","const VIEWS={equipamentos:()=>'',avisos:vAvisos,")

# 22. uso da IA por empresa e por mês: cada pedido conta antes de ser feito; avisos aos 80 % e aos 100 % da cota
f01='01-base.js'
rep(f01,"sampleCap=x;try{const l=await x.limits()","sampleCap=iaEnvolver(x);try{const l=await x.limits()")
wr(f01,rd(f01)+r"""
/* ---------- uso da IA: conta cada pedido na empresa, no mês ----------
   Com contas reais, a base de dados conta e recusa quando a cota acabou (ia_registar_pedido).
   Na versão local ou de demonstração, conta neste browser. */
let iaTipoProx='',iaEstadoAtual=null;
function iaComo(tipo){iaTipoProx=tipo;return sampleCap}
const iaMesAtual=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
function iaLocal(){try{const o=JSON.parse(localStorage.getItem('lpjcdb-ia')||'{}');return o.mes===iaMesAtual()?o:{mes:iaMesAtual(),usados:0,tipos:{}}}catch(e){return{mes:iaMesAtual(),usados:0,tipos:{}}}}
async function iaRegistar(){const tipo=iaTipoProx||'pedido';iaTipoProx='';
  if(mode==='cloud'&&sb&&empId){const r=await sb.rpc('ia_registar_pedido',{p_empresa:empId,p_tipo:tipo});if(r.error){toast(r.error.message);throw new Error(r.error.message)}iaEstadoAtual=r.data}
  else{const o=iaLocal();o.usados++;o.tipos[tipo]=(o.tipos[tipo]||0)+1;try{localStorage.setItem('lpjcdb-ia',JSON.stringify(o))}catch(e){}iaEstadoAtual={mes:o.mes,usados:o.usados,quota:null,pct:null,aviso:null,tipos:o.tipos}}
  iaAvisar(iaEstadoAtual);if(window.LPJ_REACT)window.LPJ_REACT.refresh()}
function iaAvisar(st){if(!st||!st.aviso)return;const k='lpjcdb-ia-aviso-'+(empId||'local')+'-'+st.mes+'-'+st.aviso;try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1')}catch(e){}
  setTimeout(()=>toast(st.aviso==='100'?`A empresa chegou aos ${st.quota} pedidos de IA incluídos este mês.`+(st.ao_esgotar==='continuar'?' Os próximos contam como uso extra.':' A IA fica parada até ao início do próximo mês.'):`A empresa já usou ${st.usados} dos ${st.quota} pedidos de IA deste mês (80 %).`),1500)}
function iaEnvolver(x){const f=async(...a)=>{await iaRegistar();return x(...a)};Object.keys(x).forEach(k=>{if(typeof x[k]==='function')f[k]=x[k].bind(x)});
  f.json=async(...a)=>{await iaRegistar();return x.json(...a)};if(x.limits)f.limits=(...a)=>x.limits(...a);return f}
""")
for a,t in [("sampleCap.json(promptFatura(","ler_fatura"),("sampleCap.json(promptOrcForn(","orcamento_fornecedor"),("sampleCap.json('Traduz para inglês britânico","traduzir"),
            ("sampleCap.json(promptPropHon(","proposta_honorarios"),("sampleCap.json(promptDesp(","ler_despesa"),("sampleCap(DOC_INSTR[t]","memoria_descritiva"),
            ("sampleCap.json(`Lês as peças desenhadas","ler_desenhos"),("sampleCap.json(promptPrp(","proposta_cliente"),("sampleCap(`Compara estes orçamentos","comparar_orcamentos"),
            ("sampleCap(`Escreve uma legenda curta","legenda_foto"),("sampleCap(`Traduz esta mensagem","traduzir"),("sampleCap(`Resume esta conversa","resumir_conversa")]:
    for f in ['07-textos-orcamento-custos-leitura.js','12-area-do-cliente.js','13-projetos-licenciamento-e-arranque.js']:
        x=rd(f)
        if a in x:
            assert x.count(a)==1,(a,f)
            b=a.replace("sampleCap","iaComo('"+t+"')",1)
            wr(f,x.replace(a,b));break
    else: raise SystemExit('nao encontrei '+a)
rep('05-faturas-definicoes-ajuda.js',"<div id=\"rx-tema\"></div>","<div id=\"rx-tema\"></div><div id=\"rx-ia\"></div>")

# 23. TOConline: emitir a fatura certificada de um auto aprovado (função do servidor supabase/functions/toconline)
f04='04-aprovacoes-faturacao-planeamento.js'
wr(f04,rd(f04)+r"""
/* ---------- TOConline ---------- */
let tocEstado=null;
function tocCarregar(){if(!sb||!empId)return;sb.rpc('toconline_estado',{p_empresa:empId}).then(r=>{if(!r.error){tocEstado=r.data;render()}})}
const tocPode=()=>!!sb&&tocEstado&&tocEstado.ligado&&tocEstado.pode_emitir;
async function tocChamar(caminho,corpo){const s=await sb.auth.getSession();const t=s.data&&s.data.session&&s.data.session.access_token;
  const r=await fetch(LPJ_CLOUD.url.replace(/\/$/,'')+'/functions/v1/toconline'+caminho,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t,apikey:LPJ_CLOUD.anonKey},body:JSON.stringify(Object.assign({empresa:empId},corpo||{}))});
  const j=await r.json().catch(()=>({erro:'Resposta inválida do servidor ('+r.status+').'}));if(!r.ok||j.erro)throw new Error(j.erro||('Erro '+r.status));return j}
function tocFatura(a){const f=fatRow(a);return{numeroAuto:a.numero,obraCodigo:f.ob.codigo||'',obraDesignacao:f.ob.designacao||'',clienteNome:f.cli.nome||'',clienteNif:f.cli.nif||'',clienteEmail:f.cli.email||'',valor:Math.round(f.v*100)/100,ivaPct:f.iva,retencaoGarantiaPct:num(a.retencaoPct)}}
""")
rep(f04,"ed?btn('Exportar','fatExport',{id:a.id},'sm primary'):''","ed?(tocPode()?btn('Emitir no TOConline','tocEmitir',{id:a.id},'sm primary')+' '+btn('CSV','fatExport',{id:a.id},'sm'):btn('Exportar','fatExport',{id:a.id},'sm primary')):''")
rep(f04,"<div class=\"note\">Esta aplicação não emite faturas.","${tocPode()?'<div class=\"note\"><strong>Ligada ao TOConline.</strong> \"Emitir no TOConline\" cria a fatura certificada no seu TOConline e traz de volta o número e o PDF. Uma fatura emitida não se apaga: corrige-se com nota de crédito no TOConline.</div>':''}<div class=\"note\"${tocPode()?' hidden':''}>Esta aplicação não emite faturas.")
f10='10-acoes.js'
rep(f10,"fatEmit(d){fatEmitForm(d.id)},","""fatEmit(d){fatEmitForm(d.id)},
  tocEmitir(d){const a=S.autos[d.id];if(!a)return;const f=tocFatura(a),fr=fatRow(a);
    askConfirm(`Emitir no TOConline a fatura do auto n.º ${a.numero} da obra ${f.obraCodigo}, a ${f.clienteNome||'?'} (NIF ${f.clienteNif||'em falta'}): ${eur(fr.v)} + IVA ${fr.iva} % = ${eur(fr.total)}? Depois de emitida, a fatura não se apaga; corrige-se com nota de crédito.`,'Emitir fatura',async()=>{
      toast('A emitir a fatura no TOConline…');
      try{const r=await tocChamar('/emitir',{auto_id:a.id,fatura:f});toast(r.aviso||('Fatura '+r.numero+' emitida no TOConline.'));await cloudRecarregarAutos(a.id)}catch(e){toast(e.message)}})},""")
f11='11-arranque-perfis-contas.js'
wr(f11,rd(f11)+r"""
// depois de faturar no servidor: ler o auto atualizado (n.º e PDF da fatura)
async function cloudRecarregarAutos(id){if(mode!=='cloud')return;const r=await sb.from('registos').select('dados').eq('empresa_id',empId).eq('colecao','autos').eq('id',id);const x=(r.data||[])[0];if(x&&x.dados){S.autos[id]=x.dados;render()}}
""")
rep(f11,"  if(membro&&membro.convidado)convidadoPreparar();","  if(membro&&membro.convidado)convidadoPreparar();\n  if(membro&&!membro.convidado)tocCarregar();")
rep('05-faturas-definicoes-ajuda.js',"<div id=\"rx-ia\"></div>","<div id=\"rx-ia\"></div>${mode==='cloud'?'<div id=\"rx-toc\"></div>':''}")
print('ok')

# 24. Menu acordado do construtor: na demonstração, uma pessoa planeada em duas obras à mesma hora (para se ver o aviso laranja)
rep('05-faturas-definicoes-ajuda.js',"tarefa:'Revestimentos e pinturas'},hr))});","tarefa:'Revestimentos e pinturas'},hr))});\n  {const am=addDays(today(),1);p('planos',Object.assign({id:'pc0-'+am,data:am,obraId:'ob1',equipaId:'e1',trabalhadores:E1.slice(),tarefa:'Alvenarias e rebocos'},hr));p('planos',{id:'pc1-'+am,data:am,obraId:'ob2',trabalhadores:['t3'],entrada:'14:00',saida:'18:00',pausa:0,tarefa:'Apoio à betonagem'})}")
print('ok 24')

# 25. Demonstração: algumas mensagens (equipa e cliente), para o balão das mensagens ter conteúdo
rep('05-faturas-definicoes-ajuda.js',"p('planos',{id:'pc1-'+am,","if(DEMO){const hj=today(),on=addDays(hj,-1);[['mx1','ob1','interno','equipa','Rui (encarregado)','Chegou o azulejo, mas falta uma palete. Ligo ao fornecedor?',hj+'T08:05:00'],['mx2','ob1','interno','equipa','Construtor','Sim, liga. Eu confirmo a encomenda.',hj+'T08:12:00'],['mx3','ob2','cliente','cliente','Dono de obra','Recebi a nova revisão da planta. Podemos falar amanhã?',hj+'T07:40:00'],['mx4','ob3','interno','equipa','Ana (project manager)','Orçamento de serralharia enviado ao cliente.',on+'T17:20:00']].forEach(m=>p('mensagens',{id:m[0],obraId:m[1],canal:m[2],lado:m[3],autor:m[4],texto:m[5],em:m[6]}));\n  [['tx1','Encomendar azulejo piso 2','ob1','Luís',hj,''],['tx2','Confirmar betonagem','ob2','Rui',hj,'16:00'],['tx3','Ligar ao fornecedor de caixilharia','ob2','Luís','',''],['tx4','Vistoria da cobertura','ob2','Rui',addDays(hj,1),''],['tx5','Pedir orçamento de serralharia','ob1','Ana',addDays(hj,2),'']].forEach(t=>p('tarefas',{id:t[0],titulo:t[1],obraId:t[2],responsavel:t[3],prazo:t[4],hora:t[5],estado:'por-fazer',area:'construtor',criado:hj+'T08:00:00'}));\n  p('planos',Object.assign({id:'ph0-'+hj,data:hj,obraId:'ob1',equipaId:'e2',trabalhadores:E2.slice(),tarefa:'Revestimentos e pinturas'},hr));p('planos',{id:'ph1-'+hj,data:hj,obraId:'ob2',trabalhadores:['t2','t9'],entrada:'08:00',saida:'17:00',pausa:60,tarefa:'Cofragem'})}\n  p('planos',{id:'pc1-'+am,")
print('ok 25')

# 26. Agenda de reuniões entre todos (pedido do Luís, 14/12/2026): coleção "reunioes", por obra
s01=rd(f01);k=s01.index("const COLS=['config',");k2=s01.index("]",k)
wr(f01,s01[:k2]+",'reunioes'"+s01[k2:])
rep(f06,"const COL_L={equipamentos:","const COL_L={reunioes:'Reuniões',equipamentos:")
rep(f05,"if(DEMO){const hj=today(),on=addDays(hj,-1);","if(DEMO){const hj=today(),on=addDays(hj,-1);[['rx1','ob1','Reunião de obra semanal',addDays(hj,1),'09:00',60,'No estaleiro','',[['cli:c1','Dono de obra'],['eq:Rui','Rui (encarregado)'],['x:Ana','Ana (project manager)']],'Ponto da situação, azulejo do piso 2, prazos.'],['rx2','ob2','Revisão da planta com a arquiteta',addDays(hj,2),'15:00',45,'','https://meet.google.com/exemplo',[['x:Arq','Arquiteta'],['cli:c2','Dono de obra']],'Rever a revisão B da planta do piso 0.']].forEach(r=>p('reunioes',{id:r[0],obraId:r[1],titulo:r[2],data:r[3],hora:r[4],duracao:r[5],local:r[6],link:r[7],participantes:r[8].map(x=>({k:x[0],nome:x[1]})),notas:r[9],estado:'marcada'}));")
print('ok 26')

# 27. Encarregado (PDF de 15/12/2026): ocorrências e materiais da obra (sem valores) e o Hoje novo como página inicial
s01=rd(f01);k=s01.index("const COLS=['config',");k2=s01.index("]",k)
wr(f01,s01[:k2]+",'ocorrencias','materiais'"+s01[k2:])
rep(f06,"const COL_L={reunioes:'Reuniões',","const COL_L={ocorrencias:'Ocorrências',materiais:'Materiais da obra',reunioes:'Reuniões',")
rep('11-arranque-perfis-contas.js',"role:'enc',ativ:'obra',home:'hoje',","role:'enc',ativ:'obra',home:'resumo',")
rep(f05,"if(DEMO){const hj=today(),on=addDays(hj,-1);","if(DEMO){const hj=today(),on=addDays(hj,-1);[['oc1','ob1','Fissura na parede do piso 1','junto à escada','Fissura em diagonal, cerca de 40 cm.',hj,hj+'T09:40','aberta',false],['oc2','ob1','Infiltração na cobertura','','Mancha no teto do quarto 305 depois da chuva.',addDays(hj,-3),addDays(hj,-3)+'T11:15','aberta',true],['oc3','ob1','Falta 1 palete de azulejo','','Fornecedor contactado.',addDays(hj,-2),addDays(hj,-2)+'T08:30','resolvida',true]].forEach(o=>p('ocorrencias',{id:o[0],obraId:o[1],titulo:o[2],zona:o[3],desc:o[4],data:o[5],em:o[6],estado:o[7],avisados:o[8],autor:'Rui Martins'}));\n  [['ma1','ob1','Azulejo 30x60 (piso 2)',120,'m²','Cerâmica do Funchal (exemplo)',hj,'10:00','caminho'],['ma2','ob1','Cimento cola',40,'sacos','Materiais do Atlântico (exemplo)',addDays(hj,1),'','encomendado'],['ma3','ob1','Rodapé de madeira',85,'m','',addDays(hj,4),'','pedido'],['ma4','ob1','Tijolo 30x20x11',600,'un','Materiais do Atlântico (exemplo)',addDays(hj,-5),'','entregue']].forEach(m=>p('materiais',Object.assign({id:m[0],obraId:m[1],nome:m[2],qtd:m[3],un:m[4],fornecedor:m[5],previsto:m[6],hora:m[7],estado:m[8],pedidoPor:'Rui Martins'},m[8]==='entregue'?{entregue:m[6],recebidoPor:'Rui Martins'}:{})));\n  [['tx6','Fotos do piso 2 para o cliente','ob1','Rui',hj,'','Construtor']].forEach(t=>p('tarefas',{id:t[0],titulo:t[1],obraId:t[2],responsavel:t[3],prazo:t[4],hora:t[5],estado:'por-fazer',area:'encarregado',pedidoPor:t[6],criado:hj+'T08:00:00'}));")
print('ok 27')
