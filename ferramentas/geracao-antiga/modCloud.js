/* ---------- contas reais e dados na cloud (Supabase) ---------- */
let sb=null,eu=null,membro=null,membros=[],empId=null,cloudMsg='',cloudRec=false,usersD=null;
const CLOUD=()=>window.LPJ_CLOUD&&window.LPJ_CLOUD.url&&window.LPJ_CLOUD.anonKey&&window.supabase?window.LPJ_CLOUD:null;
const obraDe=(c,o)=>c==='obras'?o.id:(o.obraId||(c==='propostas'&&S.pedidos[o.pedidoId]?S.pedidos[o.pedidoId].obraId:null)||null);
const PERF_SB={admin:'admin',construtor:'construtor',pm:'pm',arquiteto:'arquiteto',engenheiro:'engenheiro',cliente:'cliente'};
async function cloudInit(){const C=CLOUD();mode='login';
  sb=window.supabase.createClient(C.url,C.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  sb.auth.onAuthStateChange((ev,ses)=>{if(ev==='PASSWORD_RECOVERY'){cloudRec=true;mode='login';render()}else if(ev==='SIGNED_OUT'){location.hash='';location.reload()}else if(ev==='SIGNED_IN'&&ses&&!eu&&!cloudRec)cloudEntrar(ses.user)});
  let ses=null;try{const r=await sb.auth.getSession();ses=r.data&&r.data.session}catch(e){}
  if(!ses){render();return}await cloudEntrar(ses.user)}
async function cloudEntrar(user){if(eu&&eu.id===user.id&&mode!=='login')return;eu=user;meId=user.email||user.id;mode='loading';render();
  try{await sb.rpc('aceitar_convites')}catch(e){}
  const r=await sb.from('membros').select('empresa_id,perfil,papel,nome,email,empresas(nome)').eq('user_id',user.id).eq('ativo',true);
  if(r.error){cloudMsg='Não foi possível ler a sua conta ('+(r.error.message||'erro')+').';mode='semempresa';render();return}
  membros=r.data||[];if(!membros.length){mode='semempresa';render();return}
  let pick=null;try{pick=localStorage.getItem('lpjcd-empresa')}catch(e){}
  membro=membros.find(m=>m.empresa_id===pick)||membros[0];empId=membro.empresa_id;
  if(membro.perfil==='cliente'){mode='cliente';render();return}
  let k=membro.perfil;if(membro.papel==='admin'){let v=null;try{v=localStorage.getItem('lpjcd-ver')}catch(e){}k=PERFIS[v]?v:(PERFIS[membro.perfil]?membro.perfil:'admin')}
  perfil=k;role=PERFIS[k].role;const rs=$('#role');if(rs)rs.value=role;
  try{await cloudCarregar()}catch(e){cloudMsg='Não foi possível carregar os dados ('+((e&&e.message)||'erro')+'). Verifique a ligação e recarregue a página.';mode='semempresa';render();return}
  sb.channel('reg-'+empId).on('postgres_changes',{event:'*',schema:'public',table:'registos',filter:'empresa_id=eq.'+empId},p=>{
    const r=(p.new&&p.new.colecao)?p.new:p.old;if(!r||!S[r.colecao])return;const k2=r.colecao+'/'+r.id;if(dirty.has(k2))return;
    if(p.eventType==='DELETE')delete S[r.colecao][r.id];else S[r.colecao][r.id]=p.new.dados;schedRender()}).subscribe();
  sb.rpc('registar_acesso',{p_empresa:empId,p_evento:'entrada',p_detalhe:String(navigator.userAgent||'').slice(0,150)}).then(()=>{},()=>{});
  mode='cloud';syncErr='';if(membro.papel==='admin'&&!(S.config.empresa||{}).nome&&membro.empresas&&membro.empresas.nome)put('config','empresa',Object.assign({},S.config.empresa||{},{nome:membro.empresas.nome}));if(!location.hash||location.hash==='#')location.hash='#'+PERFIS[perfil].home;render()}
async function cloudCarregar(){const N={};COLS.forEach(c=>N[c]={});let from=0;
  for(;;){const r=await sb.from('registos').select('colecao,id,dados').eq('empresa_id',empId).order('colecao').order('id').range(from,from+999);if(r.error)throw r.error;
    r.data.forEach(x=>{if(N[x.colecao])N[x.colecao][x.id]=x.dados});if(r.data.length<1000)break;from+=1000}
  COLS.forEach(c=>S[c]=N[c])}
async function cloudWrite(c,id,o){if(o){const r=await sb.from('registos').upsert({empresa_id:empId,colecao:c,id,obra_id:obraDe(c,o),dados:clone(o)});if(r.error)throw r.error}
  else{const r=await sb.from('registos').delete().match({empresa_id:empId,colecao:c,id});if(r.error)throw r.error}}
async function cloudUpload(f,nome){const ext=(String(nome).match(/\.[a-z0-9]{1,6}$/i)||[''])[0].toLowerCase(),path=empId+'/'+uid()+ext;
  const r=await sb.storage.from('anexos').upload(path,f,{contentType:f.type||undefined,upsert:false});if(r.error)throw{code:'upload',message:r.error.message};return{id:path,sb:1,nome,tipo:f.type,tam:f.size}}
async function cloudSigned(path,s){const r=await sb.storage.from('anexos').createSignedUrl(path,s||3600);return r.data&&r.data.signedUrl||''}

/* ecrãs de entrada */
function vLogin(){const t=ui.loginTab||'entrar';
  if(cloudRec)return`<div class="entrar elogin"><img class="elogo lpjlogo" src="logo-lpj-sports.jpg" alt="LPJ Sports.pt"><h1>Nova palavra-passe</h1><div class="card"><div class="cb"><form id="lgf" data-f="nova"><div class="fld"><label for="lg-p">Nova palavra-passe</label><input id="lg-p" type="password" autocomplete="new-password" minlength="8" required></div><div class="merr" id="lg-err">${esc(cloudMsg)}</div><button class="btn primary big" type="submit">Guardar e entrar</button></form></div></div></div>`;
  const tabs=[['entrar','Entrar'],['criar','Criar conta'],['link','Link por email']];
  return`<div class="entrar elogin"><img class="elogo lpjlogo" src="logo-lpj-sports.jpg" alt="LPJ Sports.pt"><h1>Construction Desk</h1><p class="muted" style="margin:0 0 16px">Entre com a sua conta. Cada pessoa vê só os dados da sua empresa e o que o seu perfil precisa.</p>
  <div class="card"><div class="chips" style="padding:12px 16px 0">${tabs.map(([k,l])=>`<button type="button" class="chip${k===t?' on':''}" data-act="loginTab" data-t="${k}">${l}</button>`).join('')}</div><div class="cb"><form id="lgf" data-f="${t}">
  <div class="fld"><label for="lg-e">Email</label><input id="lg-e" type="email" autocomplete="email" required value="${esc(ui.loginEmail||'')}"></div>
  ${t!=='link'?`<div class="fld" style="margin-top:10px"><label for="lg-p">Palavra-passe</label><input id="lg-p" type="password" autocomplete="${t==='criar'?'new-password':'current-password'}" ${t==='criar'?'minlength="8"':''} required></div>`:''}
  <div class="merr" id="lg-err" style="margin-top:8px">${esc(cloudMsg)}</div>
  <div class="toolbar" style="margin-top:12px;justify-content:space-between"><button class="btn primary big" type="submit">${t==='entrar'?'Entrar':t==='criar'?'Criar conta':'Enviar link'}</button>${t==='entrar'?btn('Esqueci-me da palavra-passe','loginReset',{},'link'):''}</div></form></div></div>
  ${t==='criar'?'<p class="muted" style="font-size:12.5px">Se foi convidado, use o email do convite: entra logo na empresa que o convidou.</p>':''}</div>`}
function vSemEmpresa(){if(!eu)return`<div class="entrar elogin"><img class="elogo lpjlogo" src="logo-lpj-sports.jpg" alt="LPJ Sports.pt"><h1>Construction Desk</h1><div class="note">${esc(cloudMsg)}</div></div>`;return`<div class="entrar elogin"><img class="elogo lpjlogo" src="logo-lpj-sports.jpg" alt="LPJ Sports.pt"><h1>Bem-vindo</h1>
  ${cloudMsg?`<div class="note">${esc(cloudMsg)}</div>`:''}<p>A conta <strong>${esc(eu?eu.email:'')}</strong> ainda não tem acesso a nenhuma empresa.</p>
  <p class="muted">Se foi convidado, confirme que entrou com o mesmo email do convite, ou peça ao administrador da sua empresa que o convide.</p>
  <div class="card"><div class="ch"><h3>Criar a minha empresa</h3></div><div class="cb"><form id="lgf" data-f="empresa"><div class="grid2"><div class="fld"><label for="lg-empId">Nome da empresa</label><input id="lg-empId" required></div><div class="fld"><label for="lg-nome">O seu nome</label><input id="lg-nome"></div></div><div class="merr" id="lg-err"></div><button class="btn primary big" type="submit" style="margin-top:10px">Criar empresa</button></form></div></div>
  <p>${btn('Sair','sair',{},'')}</p></div>`}
function vCliBreve(){return`<div class="entrar elogin"><img class="elogo lpjlogo" src="logo-lpj-sports.jpg" alt="LPJ Sports.pt"><h1>Área do dono de obra</h1><p>Olá${membro&&membro.nome?' '+esc(membro.nome):''}. A sua área de cliente, com o avanço da obra, fotografias, aprovações e mensagens, abre nesta morada numa das próximas fases. Avisamos por email.</p><p>${btn('Sair','sair',{},'')}</p></div>`}
async function loginSubmit(f){const t=f.dataset.f,e=($('#lg-e')||{}).value,p=($('#lg-p')||{}).value,err=m=>{cloudMsg=m;const x=$('#lg-err');if(x)x.textContent=m};err('');
  const b=f.querySelector('button[type=submit]');if(b)b.disabled=true;
  try{if(e)ui.loginEmail=e.trim();
    if(t==='entrar'){const r=await sb.auth.signInWithPassword({email:e.trim(),password:p});if(r.error)return err(r.error.message==='Invalid login credentials'?'Email ou palavra-passe errados.':r.error.message);await cloudEntrar(r.data.user)}
    else if(t==='criar'){const r=await sb.auth.signUp({email:e.trim(),password:p,options:{emailRedirectTo:location.origin+location.pathname}});if(r.error)return err(r.error.message);
      if(r.data.session)await cloudEntrar(r.data.user);else err('Conta criada. Abra o email que lhe enviámos para confirmar e depois entre.')}
    else if(t==='link'){const r=await sb.auth.signInWithOtp({email:e.trim(),options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}});if(r.error)return err(r.error.message);err('Enviámos um link de entrada para '+e.trim()+'. Abra-o neste dispositivo.')}
    else if(t==='nova'){const r=await sb.auth.updateUser({password:p});if(r.error)return err(r.error.message);cloudRec=false;cloudMsg='';const s=await sb.auth.getSession();if(s.data.session)await cloudEntrar(s.data.session.user)}
    else if(t==='empresa'){const r=await sb.rpc('criar_empresa',{p_nome:$('#lg-empId').value,p_nome_pessoa:$('#lg-nome').value||null});if(r.error)return err(r.error.message);cloudMsg='';eu=null;const s=await sb.auth.getSession();await cloudEntrar(s.data.session.user)}}
  catch(x){err('Sem ligação. Tente outra vez.')}finally{if(b)b.disabled=false}}

/* conta: menu do utilizador */
function contaMenu(){const P=perfilAtual(),adm=membro&&membro.papel==='admin';
  showModal(`<div class="mh"><h2>A sua conta</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div><div class="mb">
  <p style="margin-top:0"><strong>${esc(membro&&membro.nome||eu.email)}</strong><br><span class="muted">${esc(eu.email)} · ${esc(membro.empresas?membro.empresas.nome:'')} · ${esc(PERFIS[membro.perfil]?PERFIS[membro.perfil].nome:membro.perfil)}</span></p>
  ${membros.length>1?`<div class="fld"><label for="cm-empId">Empresa</label><select id="cm-empId" data-ch="trocaEmp">${membros.map(m=>`<option value="${esc(m.empresa_id)}"${m.empresa_id===empId?' selected':''}>${esc(m.empresas?m.empresas.nome:m.empresa_id)}</option>`).join('')}</select></div>`:''}
  ${adm?`<h4 class="fh" style="margin-top:14px">Pré-visualizar como</h4><p class="muted" style="margin:0 0 8px;font-size:12.5px">Como administrador, pode ver a aplicação com o ecrã de cada perfil. Os dados são os mesmos.</p><div class="chips">${Object.entries(PERFIS).filter(([k])=>k!=='cliente').map(([k,X])=>`<button type="button" class="chip${k===perfil?' on':''}" data-act="verComo" data-k="${k}">${X.nome}</button>`).join('')}</div>`:''}
  <h4 class="fh" style="margin-top:14px">Os seus dados</h4><p class="muted" style="margin:0 0 8px;font-size:12.5px">Pode descarregar o que a aplicação guarda sobre si ou apagar a sua conta. Os registos das obras pertencem à empresa e ficam nela.</p><div class="toolbar">${btn('Descarregar os meus dados','meusDados',{},'sm')}${btn('Apagar a minha conta','apagarConta',{},'sm danger')}</div>
  </div><div class="mf">${btn('Sair','sair',{},'')}<span class="sp"></span>${btn('Fechar','closeModal')}</div>`)}

/* utilizadores e convites (Definições) */
async function usersLoad(){if(!sb||!empId)return;const [m,c]=await Promise.all([sb.from('membros').select('user_id,email,nome,perfil,papel,ativo').eq('empresa_id',empId).order('email'),sb.from('convites').select('id,email,nome,perfil,papel,criado_em').eq('empresa_id',empId).is('aceite_em',null).order('criado_em')]);
  usersD={m:m.data||[],c:c.data||[],err:(m.error||c.error)?((m.error||c.error).message):''};render()}
function vUtilizadores(){if(mode!=='cloud'||!membro||membro.papel!=='admin')return'';if(!usersD){usersLoad();return`<div class="card"><div class="ch"><h3>Utilizadores</h3></div><div class="cb muted">A carregar…</div></div>`}
  const po=v=>Object.entries(PERFIS).map(([k,X])=>`<option value="${k}"${k===v?' selected':''}>${X.nome}</option>`).join('');
  return`<div class="card"><div class="ch"><h3>Utilizadores</h3>${btn('+ Convidar','convidar',{},'primary sm')}</div><div class="cb muted" style="font-size:12.5px">Convide cada pessoa pelo email e escolha o perfil. Quando ela criar conta (ou entrar) com esse email, fica com acesso a esta empresa. O perfil Dono de obra ainda não vê dados: a área do cliente chega numa próxima fase.</div>${usersD.err?`<div class="cb neg">${esc(usersD.err)}</div>`:''}
  <div class="tw"><table><thead><tr><th>Pessoa</th><th>Perfil</th><th>Administrador</th><th></th></tr></thead><tbody>${usersD.m.map(u=>`<tr><td>${esc(u.nome||'')}<div class="muted" style="font-size:12px">${esc(u.email||'')}</div></td><td><select data-ch="userPerfil" data-u="${esc(u.user_id)}" aria-label="Perfil de ${esc(u.email||'')}" style="width:auto"${u.user_id===eu.id?' disabled':''}>${po(u.perfil)}</select></td><td>${u.papel==='admin'?pill('Sim','ok'):'—'}</td><td class="r">${u.user_id!==eu.id?btn(u.papel==='admin'?'Tirar administrador':'Tornar administrador','userAdmin',{u:u.user_id,a:u.papel==='admin'?'membro':'admin'},'sm')+btn('Remover','userDel',{u:u.user_id},'sm danger'):'<span class="muted">é você</span>'}</td></tr>`).join('')}
  ${usersD.c.map(c=>`<tr><td>${esc(c.nome||'')}<div class="muted" style="font-size:12px">${esc(c.email)}</div></td><td>${esc(PERFIS[c.perfil]?PERFIS[c.perfil].nome:c.perfil)}</td><td>${pill('Convite pendente','warn')}</td><td class="r">${btn('Cancelar convite','convDel',{id:c.id},'sm')}</td></tr>`).join('')}</tbody></table></div></div>`}

/* RGPD */
let acessosD=null;
async function acessosLoad(){const r=await sb.from('acessos').select('evento,email,detalhe,criado_em').eq('empresa_id',empId).order('criado_em',{ascending:false}).range(0,199);acessosD={rows:r.data||[],err:r.error?r.error.message:''};render()}
const EVT={entrada:'Entrou',saida:'Saiu',convite:'Convidou',perfil_alterado:'Mudou o perfil',removido:'Removeu da empresa',exportou_dados:'Descarregou os seus dados',conta_apagada:'Conta apagada'};
function vAcessos(){if(mode!=='cloud'||!membro||membro.papel!=='admin')return'';if(!acessosD){acessosLoad();return''}
  return`<div class="card"><div class="ch"><h3>Registo de acessos</h3>${btn('Atualizar','acessosUpd',{},'sm')}</div><div class="cb muted" style="font-size:12.5px">Entradas, saídas, convites e mudanças de acesso nesta empresa, dos últimos 12 meses. Ninguém os pode alterar pela aplicação.</div>${acessosD.err?`<div class="cb neg">${esc(acessosD.err)}</div>`:''}
  <div class="tw" style="max-height:340px;overflow-y:auto"><table><tbody>${acessosD.rows.length?acessosD.rows.map(a=>`<tr><td style="white-space:nowrap">${fdt(a.criado_em)}</td><td>${esc(a.email||'—')}</td><td>${esc(EVT[a.evento]||a.evento)}</td><td class="muted" style="font-size:12px">${esc(a.evento==='entrada'?'':a.detalhe||'')}</td></tr>`).join(''):'<tr><td class="muted">Sem registos.</td></tr>'}</tbody></table></div></div>`}
