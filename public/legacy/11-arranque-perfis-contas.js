'use strict';
/* ---------- arranque ---------- */

/* ---------- perfis ---------- */
const PERFIS={
 construtor:{nome:'Construtor',desc:'Empresa de construção. Obras, orçamentos, autos, equipas, presenças, faturação e resultados.',role:'prop',ativ:'obra',home:'resumo',ic:'<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/>'},
 arquiteto:{nome:'Arquiteto',desc:'Gabinete de projeto. Projetos e honorários, licenciamento, colaboradores, despesas e contas com o Estado.',role:'prop',ativ:'projeto',home:'resumo',ic:'<path d="M3 21l6-18 3 9 3-6 6 15z"/>'},
 pm:{nome:'Gestor de projeto',desc:'Coordena obra e projeto: prazos, atas, aprovações, mensagens com o cliente e equipas.',role:'dir',ativ:'ambos',home:'resumo',ic:'<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4M7 17h7"/>'},
 engenheiro:{nome:'Engenheiro',desc:'Projetos de especialidades e acompanhamento técnico: medições, autos e base de preços.',role:'med',ativ:'ambos',home:'resumo',ic:'<path d="M14 7l3-3 3 3-3 3M4 20l9-9M7 4l13 13-3 3L4 7z"/>'},
 encarregado:{nome:'Encarregado',desc:'No estaleiro, no telemóvel: quem está em obra, fotografias e o diário do dia.',role:'enc',ativ:'obra',home:'resumo',ic:'<path d="M4 15a8 8 0 0116 0z"/><path d="M2 15h20M12 7V4"/>'},
 cliente:{nome:'Dono de obra',desc:'O cliente: vê a sua obra, aprova, escolhe orçamentos e fala com a equipa.',role:'dono',home:'painel',ic:'<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>'},
 admin:{nome:'Administrador',desc:'Vê tudo o que a empresa usa, para configurar a aplicação.',role:'prop',home:'resumo',ic:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'}};
let perfil=null;try{const p=localStorage.getItem('lpjcdb-perfil');if(PERFIS[p])perfil=p}catch(e){}
const perfilAtual=()=>PERFIS[perfil]||null;
function setPerfil(k,cid){const P=PERFIS[k];perfil=k;role=P.role;try{localStorage.setItem('lpjcdb-perfil',k);localStorage.setItem('lpjcdb-role',role)}catch(e){}
  const r=$('#role');if(r)r.value=role;if(k==='cliente'){ui.portalCliente=cid||ui.portalCliente;ui.portalLang='';ui.pObra='';ui.pSec='inicio';ui.pPed=''}
  document.body.classList.remove('entrar');if(location.hash==='#'+P.home)render();else location.hash='#'+P.home}
/* ---------- contas reais e dados na cloud (Supabase) ---------- */
let sb=null,eu=null,membro=null,membros=[],empId=null,cloudMsg='',cloudRec=false,usersD=null;
// Projetos de que esta pessoa é responsável (quem os criou), como "empresa/ref". Ver can() em 01-base.js.
let meusProjetos=new Set();
// Convites para projetos à espera de resposta (17/12/2026): só dão acesso depois de a pessoa aceitar.
let convProj=[];
const PAPEL_NOME={responsavel:'responsável',cliente:'dono de obra',arquiteto:'arquiteto',engenheiro:'engenheiro',construtor:'construtor',fiscalizacao:'fiscalização',pm:'gestor de projeto',encarregado:'encarregado',outro:'convidado'};
async function convProjLer(){try{const q=await sb.rpc('meus_convites_projeto');convProj=(q&&!q.error&&q.data)||[]}catch(e){convProj=[]}return convProj}
const convProjHtml=()=>convProj.map(c=>`<div class="conv-proj"><div><strong>${esc(c.projeto||'Obra')}</strong><span class="muted">${esc(c.empresa||'')}${c.convidado_por?' · convite de '+esc(c.convidado_por):''} · como ${esc(PAPEL_NOME[c.papel]||c.papel)}</span></div><div class="conv-proj-bt">${btn('Recusar','convResp',{id:c.id,v:''})}${btn('Aceitar','convResp',{id:c.id,v:'1'},'primary')}</div></div>`).join('');
// Papel desta pessoa em cada projeto, como "empresa/ref" → papel (17/12/2026): os papéis só existem dentro dos projetos.
let meusPapeis=new Map();
function projetoAbertoId(){const r=route||'';return r.startsWith('obra-')?r.slice(5):r.startsWith('projeto-')?r.slice(8):(window.LPJ_PROJETO_ABERTO?window.LPJ_PROJETO_ABERTO(r):'')}
function donoDoProjetoAberto(){if(!empId||!meusProjetos.size)return false;const id=projetoAbertoId();return!!id&&meusProjetos.has(empId+'/'+id)}
// Papel no projeto aberto (só conta para quem não é administrador da empresa).
function membroNoProjetoAberto(){if(!empId||!ehParticipante())return null;const id=projetoAbertoId();return(id&&meusPapeis.get(empId+'/'+id))||null}
function papelNoProjetoAberto(){const m=membroNoProjetoAberto();return m?m.papel:''}
// Permissões de cada papel nesta empresa, mudadas pelo administrador (Admin › Permissões)
let permEmp={};
function papeisLer(rows){meusProjetos=new Set(rows.filter(x=>x.papel==='responsavel'&&x.interno).map(x=>x.empresa_id+'/'+x.ref));meusPapeis=new Map(rows.map(x=>[x.empresa_id+'/'+x.ref,x]))}
async function meusProjetosLer(){if(!sb||!eu)return;try{const r=await sb.from('projeto_membros').select('empresa_id,ref,papel,interno,ver,escrever').eq('user_id',eu.id);
  if(!r.error)papeisLer(r.data||[])}catch(e){}}
const CLOUD=()=>window.LPJ_CLOUD&&window.LPJ_CLOUD.url&&window.LPJ_CLOUD.anonKey&&window.supabase?window.LPJ_CLOUD:null;
const obraDe=(c,o)=>c==='obras'||c==='projetos'?o.id:(o.obraId||o.projetoId||(c==='propostas'&&S.pedidos[o.pedidoId]?S.pedidos[o.pedidoId].obraId:null)||null);
const PERF_SB={admin:'admin',construtor:'construtor',pm:'pm',arquiteto:'arquiteto',engenheiro:'engenheiro',cliente:'cliente'};
// Página «Conta registada com sucesso» (17/12/2026): os links dos emails de registo e de convite voltam a
// <endereço da app>/?conta-registada; a pessoa vê esta página antes de entrar.
const VOLTA_REGISTO=()=>location.origin+location.pathname+'?conta-registada';
let contaRegistada=/[?&]conta-registada\b/.test(location.search);
function contaRegistadaFim(){if(!contaRegistada)return;contaRegistada=false;try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}}
async function cloudInit(){const C=CLOUD();mode='login';
  // Conta criada pelo administrador (17/12/2026): o link do email traz type=invite; antes de entrar, a pessoa escolhe a palavra-passe.
  if(/type=invite/.test(location.hash)){cloudRec=true;cloudMsg='Bem-vindo! Escolha a sua palavra-passe para entrar.'}
  sb=window.supabase.createClient(C.url,C.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  sb.auth.onAuthStateChange((ev,ses)=>{if(ev==='PASSWORD_RECOVERY'){cloudRec=true;mode='login';render()}else if(ev==='SIGNED_OUT'){location.hash='';location.reload()}else if(ev==='SIGNED_IN'&&ses&&!eu&&!cloudRec&&!contaRegistada)cloudEntrar(ses.user)});
  let ses=null;try{const r=await sb.auth.getSession();ses=r.data&&r.data.session}catch(e){}
  if(!ses){contaRegistadaFim();render();return}if(cloudRec||contaRegistada){render();return}await cloudEntrar(ses.user)}
async function cloudEntrar(user){if(eu&&eu.id===user.id&&mode!=='login')return;eu=user;meId=user.email||user.id;mode='loading';render();
  try{await sb.rpc('aceitar_convites')}catch(e){}
  await convProjLer();
  const r=await sb.from('membros').select('*,empresas(nome)').eq('user_id',user.id).eq('ativo',true);
  if(r.error){cloudMsg='Não foi possível ler a sua conta ('+(r.error.message||'erro')+').';mode='semempresa';render();return}
  membros=r.data||[];
  // nome escolhido pela própria pessoa em «O meu perfil» (fica na conta)
  const nomeMeu=user.user_metadata&&user.user_metadata.nome;if(nomeMeu)membros.forEach(m=>{m.nome=nomeMeu});
  try{const pm=await sb.from('projeto_membros').select('empresa_id,ref,papel,nome,interno,ver,escrever').eq('user_id',user.id);
    papeisLer(pm.data||[]);
    const conv=(pm.data||[]).filter(x=>!x.interno&&!membros.some(m=>m.empresa_id===x.empresa_id));
    if(conv.length){const em=await sb.from('empresas').select('id,nome');const nomeE=e=>((em.data||[]).find(x=>x.id===e)||{}).nome||'';
      [...new Set(conv.map(x=>x.empresa_id))].forEach(e=>{const ps=conv.filter(x=>x.empresa_id===e);membros.push({empresa_id:e,perfil:perfilConvidado(ps),papel:'convidado',convidado:true,nome:(ps.find(x=>x.nome)||{}).nome||'',email:user.email,empresas:{nome:nomeE(e)},projetos:ps})})}}catch(e){}
  if(!membros.length){mode='semempresa';render();return}
  let pick=null;try{pick=localStorage.getItem('lpjcd-empresa')}catch(e){}
  membro=membros.find(m=>m.empresa_id===pick)||membros[0];empId=membro.empresa_id;
  if(membro.perfil==='cliente'&&!membro.convidado){mode='cliente';render();return}
  // Dois menus (17/12/2026): o administrador (conta subscrita) gere a empresa; os outros só veem os seus projetos.
  // Os papéis (arquiteto, gestor de projeto, engenheiro, encarregado) só existem dentro de cada projeto.
  let k='admin';try{localStorage.removeItem('lpjcd-ver')}catch(e){}
  if(membro.papel!=='admin'){const ps=[...meusPapeis].filter(([x])=>x.startsWith(membro.empresa_id+'/')).map(([,p])=>({papel:p.papel}));k=membro.convidado?membro.perfil:(ps.length?perfilConvidado(ps):(PERFIS[membro.perfil]&&membro.perfil!=='construtor'&&membro.perfil!=='arquiteto'?membro.perfil:'engenheiro'))}
  permEmp={};if(membro.papel!=='admin'&&!membro.convidado)try{const q=await sb.from('papeis_permissoes').select('papel,ver,escrever').eq('empresa_id',empId);((q&&q.data)||[]).forEach(x=>{permEmp[x.papel]=x})}catch(e){}
  perfil=k;role=PERFIS[k].role;const rs=$('#role');if(rs)rs.value=role;
  try{await cloudCarregar()}catch(e){cloudMsg='Não foi possível carregar os dados ('+((e&&e.message)||'erro')+'). Verifique a ligação e recarregue a página.';mode='semempresa';render();return}
  sb.channel('reg-'+empId).on('postgres_changes',{event:'*',schema:'public',table:'registos',filter:'empresa_id=eq.'+empId},p=>{
    const r=(p.new&&p.new.colecao)?p.new:p.old;if(!r||!S[r.colecao])return;const k2=r.colecao+'/'+r.id;if(dirty.has(k2)||FILA_K.has(k2))return;
    if(p.eventType==='DELETE')delete S[r.colecao][r.id];else S[r.colecao][r.id]=p.new.dados;schedRender()}).subscribe();
  if(!membro.convidado)sb.rpc('registar_acesso',{p_empresa:empId,p_evento:'entrada',p_detalhe:String(navigator.userAgent||'').slice(0,150)}).then(()=>{},()=>{});
  mode='cloud';syncErr='';if(membro.papel==='admin'&&!(S.config.empresa||{}).nome&&membro.empresas&&membro.empresas.nome)put('config','empresa',Object.assign({},S.config.empresa||{},{nome:membro.empresas.nome}));if(!location.hash||location.hash==='#')location.hash='#'+homeDe();render()}
async function cloudCarregar(){const N={};COLS.forEach(c=>N[c]={});let from=0;
  for(;;){const r=await sb.from('registos').select('colecao,id,dados').eq('empresa_id',empId).order('colecao').order('id').range(from,from+999);if(r.error)throw r.error;
    r.data.forEach(x=>{if(N[x.colecao])N[x.colecao][x.id]=x.dados});if(r.data.length<1000)break;from+=1000}
  COLS.forEach(c=>S[c]=N[c]);
  if(membro&&membro.convidado)convidadoPreparar();
  // quem não é administrador não lê os trabalhadores (salários): recebe só o nome e a categoria
  if(membro&&membro.papel!=='admin'&&!membro.convidado){const q=await sb.rpc('equipa_basica',{p_empresa:empId});if(!q.error&&q.data)q.data.forEach(x=>{S.trabalhadores[x.id]=x.dados})}
  await filaAplicar()}
async function cloudWrite(c,id,o){if(o){const r=await sb.from('registos').upsert({empresa_id:empId,colecao:c,id,obra_id:obraDe(c,o),dados:clone(o)});if(r.error)throw r.error;if((c==='obras'||c==='projetos')&&!meusProjetos.has(empId+'/'+id))meusProjetosLer().then(()=>render())}
  else{const r=await sb.from('registos').delete().match({empresa_id:empId,colecao:c,id});if(r.error)throw r.error}}
async function cloudUpload(f,nome){const ext=(String(nome).match(/\.[a-z0-9]{1,6}$/i)||[''])[0].toLowerCase(),path=empId+'/'+uid()+ext;
  const r=await sb.storage.from('anexos').upload(path,f,{contentType:f.type||undefined,upsert:false});if(r.error)throw{code:'upload',message:r.error.message};return{id:path,sb:1,nome,tipo:f.type,tam:f.size}}
async function cloudSigned(path,s){const r=await sb.storage.from('anexos').createSignedUrl(path,s||3600);return r.data&&r.data.signedUrl||''}

/* ecrãs de entrada */
const AC_VISTO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';
const acMsgCls=m=>'ac-msg'+(/^(Conta criada|Enviámos)/.test(m||'')?' ok':'');
// Moldura dos ecrãs de entrada: painel da marca à esquerda, formulário à direita.
function acesso(lado,corpo){const L={
  entrar:['Bem-vindo de volta.','Continue onde ficou: obras, autos, custos e desenhos à sua espera.',['Cada pessoa vê só o que precisa','O encarregado nunca vê valores','Dados guardados na União Europeia']],
  criar:['A sua conta grátis em menos de um minuto.','Uma conta pessoal, com o seu email, que é sua para sempre.',['Entre nos projetos para onde for convidado','Todos os convites num só sítio','Subscreva quando quiser gerir as suas obras e desbloqueie tudo']],
  geral:['Controle cada obra, do orçamento ao último auto.','Obras, autos de medição, custos e desenhos num só sítio.',['Cada pessoa vê só o que precisa','O encarregado nunca vê valores','Dados guardados na União Europeia']]}[lado]||[];
  return`<div class="acesso"><aside class="ac-marca"><a class="ac-logo" href="./" aria-label="Página inicial"><img src="logo.png" alt=""><span>Locqui</span></a>
  <div class="ac-marca-txt"><h2>${L[0]}</h2><p>${L[1]}</p><ul>${L[2].map(t=>`<li>${AC_VISTO}${t}</li>`).join('')}</ul></div>
  <p class="ac-marca-pe"><a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></p></aside>
  <main class="ac-form"><a class="ac-voltar" href="./">← Página inicial</a><div class="ac-caixa">${corpo}</div></main></div>`}
function vLogin(){
  if(contaRegistada&&!cloudRec)return acesso('geral',`<div class="ac-ok" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3.2L17 9"/></svg></div><h1>Conta registada com sucesso</h1><p class="ac-sub">O seu email ficou confirmado e a conta já está pronta a usar.</p><button type="button" class="btn primary big ac-largo" data-act="contaRegistadaOk">Entrar na Locqui</button>`);const t=ui.loginTab||(/[?&]registar\b/.test(location.search)?'criar':'entrar');
  const olho=`<button type="button" class="ac-olho" data-act="verPass" aria-label="Mostrar a palavra-passe" aria-pressed="false">Mostrar</button>`;
  if(cloudRec)return acesso('geral',`<h1>Nova palavra-passe</h1><p class="ac-sub">Escolha uma palavra-passe nova, com pelo menos 8 caracteres.</p><form id="lgf" data-f="nova"><div class="fld"><label for="lg-p">Nova palavra-passe</label><div class="ac-pass"><input id="lg-p" type="password" autocomplete="new-password" minlength="8" required>${olho}</div></div><div class="${acMsgCls(cloudMsg)}" id="lg-err" role="alert">${esc(cloudMsg)}</div><button class="btn primary big ac-largo" type="submit">Guardar e entrar</button></form>`);
  const email=`<div class="fld"><label for="lg-e">Email</label><input id="lg-e" type="email" autocomplete="email" placeholder="nome@empresa.pt" required value="${esc(ui.loginEmail||'')}"></div>`;
  const msg=`<div class="${acMsgCls(cloudMsg)}" id="lg-err" role="alert">${esc(cloudMsg)}</div>`;
  // depois de criar a conta (ou ao entrar sem ter confirmado): pedir outro email de confirmação
  const reenv=ui.reenviar&&(ui.loginEmail||'').trim()===ui.reenviar?`<p class="ac-troca" style="margin:0 0 12px"><button type="button" class="ac-ligacao" data-act="reenviarConf">Reenviar o email de confirmação</button></p>`:'';
  if(t==='link')return acesso('entrar',`<h1>Entrar com um link</h1><p class="ac-sub">Enviamos um link de entrada para o seu email. Abra-o neste dispositivo e entra sem palavra-passe.</p>
  <form id="lgf" data-f="link">${email}${msg}<button class="btn primary big ac-largo" type="submit">Enviar link</button></form>
  <p class="ac-troca"><button type="button" class="ac-ligacao" data-act="loginTab" data-t="entrar">Voltar a entrar com palavra-passe</button></p>`);
  if(t==='criar')return acesso('criar',`<h1>Criar conta grátis</h1><p class="ac-sub">Só precisa de um email e de uma palavra-passe.</p>
  <form id="lgf" data-f="criar">${email}
  <div class="fld"><label for="lg-p">Palavra-passe</label><div class="ac-pass"><input id="lg-p" type="password" autocomplete="new-password" minlength="8" required aria-describedby="lg-p-ajuda">${olho}</div><small id="lg-p-ajuda">Pelo menos 8 caracteres.</small></div>
  ${msg}${reenv}<button class="btn primary big ac-largo" type="submit">Criar conta grátis</button>
  <p class="ac-nota">Foi convidado para uma obra? Use o email do convite: entra logo na obra. Ao criar conta, confirma que leu a <a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a>.</p></form>
  <p class="ac-troca">Já tem conta? <button type="button" class="ac-ligacao" data-act="loginTab" data-t="entrar">Entrar</button></p>`);
  return acesso('entrar',`<h1>Entrar</h1><p class="ac-sub">Entre com o email e a palavra-passe da sua conta.</p>
  <form id="lgf" data-f="entrar">${email}
  <div class="fld"><div class="ac-rotulo"><label for="lg-p">Palavra-passe</label><button type="button" class="ac-ligacao" data-act="loginReset">Esqueci-me</button></div><div class="ac-pass"><input id="lg-p" type="password" autocomplete="current-password" required>${olho}</div></div>
  ${msg}${reenv}<button class="btn primary big ac-largo" type="submit">Entrar</button></form>
  <div class="ac-ou"><span>ou</span></div><button type="button" class="btn big ac-largo" data-act="loginTab" data-t="link">Receber um link de entrada por email</button>
  <p class="ac-troca">Ainda não tem conta? <button type="button" class="ac-ligacao" data-act="loginTab" data-t="criar">Criar conta grátis</button></p>`)}
// Página da conta grátis: quem tem conta mas ainda não está em nenhuma empresa nem projeto, e não subscreveu.
const CT_IC={pasta:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',visto:'<path d="M20 6L9 17l-5-5"/>',estrela:'<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',conta:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'};
const ctIc=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${CT_IC[k]}</svg>`;
function vSemEmpresa(){if(!eu)return acesso('geral',`<h1>Locqui</h1><div class="note">${esc(cloudMsg)}</div>`);
  const em=esc(eu.email||''),nome=(eu.user_metadata&&eu.user_metadata.nome)||'';
  // Subscrever (17/12/2026): uma empresa, ou em nome próprio (independente ou funcionário).
  const ind=ui.ctTipo==='individual',tipoBt=(k,l)=>`<button type="button" class="btn${(ui.ctTipo||'empresa')===k?' primary':''}" data-act="ctTipo" data-v="${k}" aria-pressed="${(ui.ctTipo||'empresa')===k}">${l}</button>`;
  const subs=ui.ctSubs?`<form id="lgf" data-f="empresa" class="ct-form"><div class="fld"><span class="lbl" id="lg-tipo-l">Vai trabalhar como</span><div class="ct-tipo" role="group" aria-labelledby="lg-tipo-l">${tipoBt('empresa','Empresa')}${tipoBt('individual','Em nome próprio')}</div></div>${ind?'':`<div class="fld"><label for="lg-empId">Nome da empresa</label><input id="lg-empId" autocomplete="organization" placeholder="Ex.: Construções Silva, Lda" required></div>`}<div class="fld"><label for="lg-nome">O seu nome</label><input id="lg-nome" autocomplete="name" value="${esc(nome)}"${ind?' required':''}></div><div class="fld"><label for="lg-nif">NIF (opcional)</label><input id="lg-nif" inputmode="numeric" autocomplete="off"></div><div class="ac-msg" id="lg-err" role="alert"></div><div class="ct-form-acoes"><button class="btn primary big" type="submit">${ind?'Criar a minha conta profissional':'Criar a minha empresa'}</button><button type="button" class="ac-ligacao" data-act="ctSubs" data-v="">Cancelar</button></div><p class="ac-nota">${ind?'Para independentes e funcionários. ':''}Fica administrador: cria as contas da equipa, os projetos e decide o que cada pessoa vê.</p></form>`
    :`<button type="button" class="btn primary big ct-cta" data-act="ctSubs" data-v="1">Subscrever a Locqui</button>`;
  return`<div class="conta"><header class="ct-topo"><a class="ct-marca" href="./" aria-label="Página inicial"><img src="logo.png" alt=""><span>Locqui</span></a><span class="ct-sp"></span><span class="ct-plano">Conta grátis</span><span class="ct-email">${em}</span><button type="button" class="btn" data-act="sair">Sair</button></header>
  <main class="ct-corpo">
  ${cloudMsg?`<div class="note">${esc(cloudMsg)}</div>`:''}
  <section class="ct-ola"><h1>Olá${nome?', '+esc(nome):''}!</h1><p>A sua conta já está criada. Com a conta grátis, vê aqui as obras para onde for convidado.</p></section>
  <div class="ct-grelha">
   <section class="ct-cartao ct-projetos" aria-labelledby="ct-h-proj"><div class="ct-cab"><h2 id="ct-h-proj">As minhas obras</h2><span class="ct-conta">0</span></div>
    ${convProj.length?`<p class="ct-conv-txt">${convProj.length===1?'Tem um convite à espera':'Tem '+convProj.length+' convites à espera'}. Só entra na obra depois de aceitar.</p>${convProjHtml()}`:''}
    <div class="ct-vazio"${convProj.length?' hidden':''}>${ctIc('pasta')}<h3>Ainda não foi convidado para nenhuma obra</h3><p>Quando um construtor, um gabinete ou um dono de obra o convidar, a obra aparece aqui sozinha.</p></div>
    <ol class="ct-passos"><li><b>1</b><span>Dê o seu email a quem gere a obra: <strong>${em}</strong></span></li><li><b>2</b><span>Essa pessoa convida-o na Locqui.</span></li><li><b>3</b><span>Volte a esta página: a obra já cá está.</span></li></ol>
    <div class="ct-acoes"><button type="button" class="btn" data-act="ctCopiar">Copiar o meu email</button><button type="button" class="btn" data-act="ctRever">Ver se já há convites</button></div>
    <p class="ac-nota">Recebeu um convite e não aparece? Confirme que entrou com o mesmo email para onde o convite foi enviado.</p>
   </section>
   <aside class="ct-cartao ct-subs" aria-labelledby="ct-h-subs"><span class="ct-selo">${ctIc('estrela')}Para empresas</span><h2 id="ct-h-subs">Gere as suas próprias obras</h2><p>Subscreva e desbloqueie tudo como administrador da sua empresa.</p>
    <ul>${['Crie obras, orçamentos e autos de medição','Acompanhe custos e margem de cada obra','Desenhos com revisões e vistos','Convide a equipa e decida o que cada um vê'].map(t=>`<li>${ctIc('visto')}${t}</li>`).join('')}</ul>${subs}</aside>
  </div>
  <section class="ct-cartao ct-minha" aria-labelledby="ct-h-conta"><div class="ct-cab"><h2 id="ct-h-conta">${ctIc('conta')}A sua conta</h2></div><p class="ct-linha"><span>Email</span><strong>${em}</strong></p><p class="ct-linha"><span>Plano</span><strong>Conta grátis · acesso aos projetos para onde é convidado</strong></p>
   <div class="ct-acoes">${btn('Descarregar os meus dados','meusDados',{},'sm')}<a class="btn sm" href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a>${btn('Apagar a minha conta','apagarConta',{},'sm danger')}</div></section>
  </main></div>`}
function vCliBreve(){return acesso('geral',`<h1>Área do dono de obra</h1><p class="ac-sub">Olá${membro&&membro.nome?' '+esc(membro.nome):''}. A sua área de cliente, com o avanço da obra, fotografias, aprovações e mensagens, abre nesta morada numa das próximas fases. Avisamos por email.</p><button type="button" class="btn big ac-largo" data-act="sair">Sair</button>`)}
async function loginSubmit(f){const t=f.dataset.f,e=($('#lg-e')||{}).value,p=($('#lg-p')||{}).value,err=m=>{cloudMsg=m;const x=$('#lg-err');if(x){x.textContent=m;x.className=acMsgCls(m)}};err('');
  const b=f.querySelector('button[type=submit]');if(b)b.disabled=true;
  try{if(e)ui.loginEmail=e.trim();
    if(t==='entrar'){const r=await sb.auth.signInWithPassword({email:e.trim(),password:p});if(r.error){if(/not confirmed/i.test(r.error.message)){ui.reenviar=e.trim();cloudMsg='Ainda não confirmou este email. Abra o email de confirmação que lhe enviámos (veja também no spam) ou peça outro.';render();return}return err(r.error.message==='Invalid login credentials'?'Email ou palavra-passe errados.':r.error.message)}await cloudEntrar(r.data.user)}
    else if(t==='criar'){const r=await sb.auth.signUp({email:e.trim(),password:p,options:{emailRedirectTo:VOLTA_REGISTO()}});if(r.error)return err(r.error.message);
      if(r.data.session)await cloudEntrar(r.data.user);
      // o Supabase não diz que o email já existe: devolve uma conta sem identidades e não envia email
      else if(r.data.user&&Array.isArray(r.data.user.identities)&&!r.data.user.identities.length)err('Já existe uma conta com este email. Entre, ou use «Esqueci-me» para criar uma palavra-passe nova.');
      else{ui.reenviar=e.trim();cloudMsg='Conta criada. Enviámos um email de confirmação para '+e.trim()+'. Abra-o e depois entre. Não chegou? Confirme se o email está bem escrito e veja no spam.';render()}}
    else if(t==='link'){const r=await sb.auth.signInWithOtp({email:e.trim(),options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}});if(r.error)return err(r.error.message);err('Enviámos um link de entrada para '+e.trim()+'. Abra-o neste dispositivo.')}
    else if(t==='nova'){const r=await sb.auth.updateUser({password:p});if(r.error)return err(r.error.message);cloudRec=false;cloudMsg='';if(contaRegistada){render();return}const s=await sb.auth.getSession();if(s.data.session)await cloudEntrar(s.data.session.user)}
    else if(t==='empresa'){const ind=ui.ctTipo==='individual',r=await sb.rpc('criar_empresa',{p_nome:ind?$('#lg-nome').value:$('#lg-empId').value,p_nome_pessoa:$('#lg-nome').value||null,p_tipo:ind?'individual':'empresa',p_nif:($('#lg-nif')&&$('#lg-nif').value)||null});if(r.error)return err(r.error.message);cloudMsg='';eu=null;const s=await sb.auth.getSession();await cloudEntrar(s.data.session.user)}}
  catch(x){err('Sem ligação. Tente outra vez.')}finally{if(b)b.disabled=false}}

/* utilizadores e convites (Definições) */
async function usersLoad(){if(!sb||!empId)return;const [m,c]=await Promise.all([sb.from('membros').select('*').eq('empresa_id',empId).order('email'),sb.from('convites').select('id,email,nome,perfil,papel,criado_em').eq('empresa_id',empId).is('aceite_em',null).order('criado_em')]);
  const om=await sb.from('obra_membros').select('obra_id,user_id,perfil').eq('empresa_id',empId);
  usersD={m:m.data||[],c:c.data||[],om:om.data||[],err:(m.error||c.error)?((m.error||c.error).message):''};render()}
function vUtilizadores(){if(mode!=='cloud'||!membro||membro.papel!=='admin')return'';if(!usersD){usersLoad();return`<div class="card"><div class="ch"><h3>Utilizadores</h3></div><div class="cb muted">A carregar…</div></div>`}
  const po=v=>Object.entries(PERFIS).map(([k,X])=>`<option value="${k}"${k===v?' selected':''}>${X.nome}</option>`).join('');
  return`<div class="card"><div class="ch"><h3>Utilizadores</h3>${btn('+ Criar conta','convidar',{},'primary sm')}</div><div class="cb muted" style="font-size:12.5px">Crie a conta de cada colega com o nome e o email. O colega recebe um email para escolher a palavra-passe. Só os administradores gerem a empresa e criam projetos; os outros veem apenas os projetos onde estão, com o papel que lhes der em cada projeto («Pessoas e convites», dentro do projeto). Para chamar alguém de fora só para um projeto, use também «Pessoas e convites».</div>${usersD.err?`<div class="cb neg">${esc(usersD.err)}</div>`:''}
  <div class="tw"><table><thead><tr><th>Pessoa</th><th>Obras</th><th>Áreas da empresa</th><th>Administrador</th><th></th></tr></thead><tbody>${usersD.m.map(u=>`<tr><td>${esc(u.nome||'')}<div class="muted" style="font-size:12px">${esc(u.email||'')}</div></td><td>${obrasDe(u)}</td><td>${u.papel==='admin'?'<span class="muted">Todas</span>':areasTxt(u)+' '+btn('Escolher','userAreas',{u:u.user_id},'sm')}</td><td>${u.papel==='admin'?pill('Sim','ok'):'—'}</td><td class="r">${u.user_id!==eu.id?btn(u.papel==='admin'?'Tirar administrador':'Tornar administrador','userAdmin',{u:u.user_id,a:u.papel==='admin'?'membro':'admin'},'sm')+btn('Remover','userDel',{u:u.user_id},'sm danger'):'<span class="muted">é você</span>'}</td></tr>`).join('')}
  ${usersD.c.map(c=>`<tr><td>${esc(c.nome||'')}<div class="muted" style="font-size:12px">${esc(c.email)}</div></td><td>${pill('Convite pendente','warn')}</td><td></td><td class="r">${btn('Cancelar convite','convDel',{id:c.id},'sm')}</td></tr>`).join('')}</tbody></table></div></div>`}

/* RGPD */
let acessosD=null;
async function acessosLoad(){const r=await sb.from('acessos').select('evento,email,detalhe,criado_em').eq('empresa_id',empId).order('criado_em',{ascending:false}).range(0,199);acessosD={rows:r.data||[],err:r.error?r.error.message:''};render()}
const EVT={entrada:'Entrou',saida:'Saiu',convite:'Convidou',perfil_alterado:'Mudou o perfil',removido:'Removeu da empresa',exportou_dados:'Descarregou os seus dados',conta_apagada:'Conta apagada'};
function vAcessos(){if(mode!=='cloud'||!membro||membro.papel!=='admin')return'';if(!acessosD){acessosLoad();return''}
  return`<div class="card"><div class="ch"><h3>Registo de acessos</h3>${btn('Atualizar','acessosUpd',{},'sm')}</div><div class="cb muted" style="font-size:12.5px">Entradas, saídas, convites e mudanças de acesso nesta empresa, dos últimos 12 meses. Ninguém os pode alterar pela aplicação.</div>${acessosD.err?`<div class="cb neg">${esc(acessosD.err)}</div>`:''}
  <div class="tw" style="max-height:340px;overflow-y:auto"><table><tbody>${acessosD.rows.length?acessosD.rows.map(a=>`<tr><td style="white-space:nowrap">${fdt(a.criado_em)}</td><td>${esc(a.email||'—')}</td><td>${esc(EVT[a.evento]||a.evento)}</td><td class="muted" style="font-size:12px">${esc(a.evento==='entrada'?'':a.detalhe||'')}</td></tr>`).join(''):'<tr><td class="muted">Sem registos.</td></tr>'}</tbody></table></div></div>`}

document.addEventListener('submit',e=>{if(e.target&&e.target.id==='lgf'){e.preventDefault();loginSubmit(e.target)}});

function vEntrar(){const cls=list('clientes').filter(c=>c.ativo!==false).sort((a,b)=>a.nome.localeCompare(b.nome,'pt'));
  return`<div class="entrar"><img class="elogo lpjlogo" src="logo.png" alt="Locqui"><h1>Locqui <span class="pill acc" style="vertical-align:6px">Beta</span></h1><p class="muted" style="font-size:15px;margin:0">Escolha com que utilizador quer entrar. Cada um vê só o que lhe diz respeito. Pode trocar a qualquer momento no botão do utilizador, em cima à direita.</p>
  <div class="ecards">${Object.entries(PERFIS).map(([k,P])=>k==='cliente'?`<div class="ecard" style="cursor:default"><svg viewBox="0 0 24 24" aria-hidden="true">${P.ic}</svg><strong>${P.nome}</strong><span>${P.desc}</span>${cls.length?`<label class="muted" for="e-cli" style="font-size:12px">Qual cliente</label><select id="e-cli">${cls.map(c=>`<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select>${btn('Entrar como cliente','entrarCli',{},'primary big')}`:`<span class="note" style="margin:0">Ainda não há clientes registados.</span>`}</div>`:`<button type="button" class="ecard" data-act="entrar" data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${P.ic}</svg><strong>${P.nome}</strong><span>${P.desc}</span></button>`).join('')}</div>
  ${!list('obras').length&&!list('projetos').length?`<div class="card" style="margin-top:22px"><div class="cb toolbar" style="justify-content:space-between"><span>Para testar, pode carregar dados de exemplo (obras, clientes, autos). Ficam marcados como exemplo e apagam-se em Definições.</span>${btn('Carregar dados de exemplo','loadEx',{},'')}</div></div>`:''}</div>`}
function paintPerfil(){const b=$('#perfbtn'),P=perfilAtual();if(!b)return;if(mode==='cloud'&&eu){const en=perfil==='cliente'&&ui.portalLang==='en';b.innerHTML=`${esc(membro&&membro.nome||eu.email)} <small>· ${esc(en?'Owner':P?P.nome:'')}</small>`;b.title=en?'Your account':'A sua conta';return}let n=P?P.nome:'Escolher utilizador';if(perfil==='cliente'){const c=S.clientes[ui.portalCliente];if(c)n+=': '+c.nome}b.innerHTML=`${esc(n)} <small>· trocar</small>`}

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
  try{return await comTempo(cloudUpload(f,nome),60000+f.size/100/* ficheiros grandes (DWG, PLN): mais tempo, a contar com 100 KB por segundo */)}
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

/* obras de cada pessoa (Definições > Utilizadores) */
function obrasDe(u){if(u.papel==='admin')return'<span class="muted">Todas</span>';const n=(usersD.om||[]).filter(o=>o.user_id===u.user_id).length;
  const t=n?n+(n>1?' obras':' obra'):'Nenhuma';
  return`${!n?pill(t,'warn'):esc(t)} ${btn('Escolher','userObras',{u:u.user_id},'sm')}`}
const AREAS_EMP_NOMES=[['fat','Faturação a clientes (todas as obras)'],['custos','Custos e faturas recebidas (todas as obras)'],['cad','Clientes, fornecedores e subempreiteiros'],['pess','Trabalhadores e equipas (com salários)'],['precos','Base de preços']];
function areasTxt(u){const a=u.areas||{},l=AREAS_EMP_NOMES.filter(([k])=>+a[k]>0);return l.length?esc(l.map(([k,n])=>n.split(' (')[0]+(+a[k]>1?' (edita)':'')).join(', ')):'<span class="muted">Nenhuma</span>'}
ACT.userAreas=d=>{const u=(usersD.m||[]).find(x=>x.user_id===d.u);if(!u)return;const a=u.areas||{};
  showModal(`<div class="mh"><h2>Áreas da empresa de ${esc(u.nome||u.email||'')}</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div>
  <div class="mb"><p class="muted" style="margin:0 0 10px;font-size:12.5px">Por omissão, quem não é administrador só vê os projetos onde está. Aqui pode dar-lhe áreas da empresa, por exemplo a faturação à contabilidade. Não gere pessoas, permissões nem o plano: isso é só do administrador.</p>
  ${AREAS_EMP_NOMES.map(([k,n])=>`<div class="fld"><label for="ua-${k}">${n}</label><select id="ua-${k}" data-area="${k}">${[['0','Não vê'],['1','Vê'],['2','Vê e edita']].map(([v,l])=>`<option value="${v}"${String(+a[k]||0)===v?' selected':''}>${l}</option>`).join('')}</select></div>`).join('')}</div>
  <div class="mf"><span class="sp"></span>${btn('Cancelar','closeModal')}${btn('Guardar','userAreasGuardar',{u:u.user_id},'primary')}</div>`)};
ACT.userAreasGuardar=async d=>{const areas={};document.querySelectorAll('#modal-root select[data-area]').forEach(s=>{const v=+s.value;if(v>0)areas[s.dataset.area]=v});
  const r=await sb.from('membros').update({areas}).match({empresa_id:empId,user_id:d.u});if(r.error){toast(/areas/.test(r.error.message)?'Falta correr a migração das áreas da empresa no Supabase.':r.error.message);return}
  closeModal();toast('Áreas da empresa guardadas.');usersLoad()};
ACT.userObras=d=>{const u=(usersD.m||[]).find(x=>x.user_id===d.u);if(!u)return;const tem=new Set((usersD.om||[]).filter(o=>o.user_id===u.user_id).map(o=>o.obra_id));
  const obs=list('obras').filter(o=>!o.arquivada&&o.estado!=='cancelada').sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo)));
  showModal(`<div class="mh"><h2>Obras de ${esc(u.nome||u.email||'')}</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div>
  <div class="mb"><p class="muted" style="margin:0 0 10px;font-size:12.5px">Esta pessoa só vê as obras marcadas. Sem nenhuma, não vê nenhuma obra. Só o administrador vê todas. A equipa salarial (custo por hora) nunca aparece a quem não é administrador.</p>
  <div class="fld"><label for="uob-papel">Papel nestas obras</label><select id="uob-papel">${[['pm','Gestor de projeto'],['arquiteto','Arquiteto'],['engenheiro','Engenheiro'],['encarregado','Encarregado'],['construtor','Construtor']].map(([k,l])=>`<option value="${k}"${(usersD.om||[]).some(o=>o.user_id===u.user_id&&o.perfil===k)||(!(usersD.om||[]).some(o=>o.user_id===u.user_id)&&u.perfil===k)?' selected':''}>${l}</option>`).join('')}</select><small>Muda-se em cada obra, em «Pessoas e convites».</small></div>
  ${obs.length?obs.map(o=>`<label class="chk" style="display:flex;gap:8px;align-items:center;padding:6px 0"><input type="checkbox" name="uob" value="${esc(o.id)}"${tem.has(o.id)?' checked':''}> <span class="mono">${esc(o.codigo)}</span> ${esc(o.designacao||'')}</label>`).join(''):'<p class="muted">Ainda não há obras.</p>'}</div>
  <div class="mf"><span class="sp"></span>${btn('Cancelar','closeModal')}${btn('Guardar','userObrasGuardar',{u:u.user_id},'primary')}</div>`)};
ACT.userObrasGuardar=async d=>{const u=(usersD.m||[]).find(x=>x.user_id===d.u);if(!u)return;const sel=[...document.querySelectorAll('#modal-root input[name=uob]:checked')].map(i=>i.value);
  const pe=($('#uob-papel')||{}).value,pf=['construtor','pm','arquiteto','engenheiro','encarregado'].includes(pe)?pe:'construtor';
  const r1=await sb.from('obra_membros').delete().match({empresa_id:empId,user_id:u.user_id});if(r1.error){toast(r1.error.message);return}
  if(sel.length){const r2=await sb.from('obra_membros').insert(sel.map(o=>({empresa_id:empId,obra_id:o,user_id:u.user_id,perfil:pf})));if(r2.error){toast(r2.error.message);return}}
  closeModal();toast(sel.length?'Obras guardadas.':'Sem obras marcadas.');usersLoad()};

/* convidados de um projeto */
const PAPEL_PERFIL={responsavel:'pm',pm:'pm',construtor:'pm',arquiteto:'arquiteto',engenheiro:'engenheiro',fiscalizacao:'engenheiro',outro:'engenheiro',encarregado:'encarregado',cliente:'cliente'};
function perfilConvidado(ps){const t=ps.map(x=>PAPEL_PERFIL[x.papel]||'engenheiro');return['pm','arquiteto','engenheiro','encarregado','cliente'].find(k=>t.includes(k))||'engenheiro'}
const ehConvidado=()=>!!(membro&&membro.convidado);
// Conta sem administração (17/12/2026): convidados e colegas que não são administradores. Só veem os seus projetos.
// No modo local dos testes, o construtor e o administrador fazem de administrador.
const ehParticipante=()=>role!=='dono'&&(mode==='cloud'?!!membro&&membro.papel!=='admin':!['admin','construtor'].includes(perfil));
function homeDe(){if(!ehParticipante())return PERFIS[perfil].home;return perfil==='cliente'?'painel':'resumo'}
// O que abre quem só vê os seus projetos: os projetos, o que está dentro deles, a agenda, as mensagens e a conta.
const CONV_ROTAS=['perfil','resumo','obras','projetos','licenciamento','aprovacoes','mensagens','ajuda','agenda','contactos','notificacoes','avisos','tarefas','presencas','fotos','diario','ocorrencias','materiais','desenhos','fichas','perguntas','documentos','hoje','planeamento','maquinas'];
// páginas da empresa que o administrador deu a esta pessoa (Admin › Utilizadores › Áreas da empresa)
const rotaPorArea=r=>NAV.some(([,it])=>it.some(i=>i[0]===r&&i[2].split('|').some(a=>(areaEmp(a)||0)>=1)))||(r==='tesouraria'&&(areaEmp('custos')||0)>=1);
const convRotaOk=r=>!ehParticipante()||rotaPorArea(r)||r.startsWith('obra-')||r.startsWith('projeto-')||((r.startsWith('equip-')||r==='equipamentos')&&!ehConvidado())||CONV_ROTAS.includes(r);
// O dono de obra convidado não lê os clientes da empresa: a área do cliente usa um cliente só deste aparelho, com o seu nome (nunca é gravado).
function convidadoPreparar(){if(perfil!=='cliente')return;let first='';
  list('obras').forEach(o=>{const k=o.clienteId||('cv-'+o.id);if(!o.clienteId)o.clienteId=k;if(!S.clientes[k])S.clientes[k]={id:k,nome:membro.nome||eu.email,idioma:'pt',ativo:true};if(!first)first=k});
  ui.portalCliente=first}

// depois de faturar no servidor: ler o auto atualizado (n.º e PDF da fatura)
async function cloudRecarregarAutos(id){if(mode!=='cloud')return;const r=await sb.from('registos').select('dados').eq('empresa_id',empId).eq('colecao','autos').eq('id',id);const x=(r.data||[])[0];if(x&&x.dados){S.autos[id]=x.dados;render()}}
