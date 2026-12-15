import sys,re
src='/home/claude/lpj-cd-beta/index.html'
dst='/home/claude/lpj-cd-cloud/app/index.html'
s=open(src,encoding='utf-8').read()
mod=open('/home/claude/lpj-cd-cloud/build/modCloud.js',encoding='utf-8').read()
def rep(old,new,cnt=1):
    global s
    n=s.count(old)
    if n!=cnt: sys.exit(f'count {n} for: {old[:90]}')
    s=s.replace(old,new)

rep('<title>LPJ Construction Desk · Beta</title>','<title>LPJ Construction Desk</title>')
rep('<div class="prod">Construction Desk <span class="beta">Beta</span></div>','<div class="prod">Construction Desk</div>')
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>',
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>\n<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>\n<script src="config.js"></script>')
rep('.elogo{','.elogin{max-width:460px}.elogin .fld input{width:100%}\n.entrar .elogo{',0) if False else None
CSS=".elogin{max-width:480px!important}.elogin .fld input{width:100%;font-size:15px;padding:9px 10px}\n"
rep(".btn:disabled{opacity:.45;cursor:default}",CSS+".btn:disabled{opacity:.45;cursor:default}")

# armazenamento
rep("    if(mode==='db'){const ref=db.collection(c).doc(id);if(o)await ref.set(clone(o));else await ref.delete()}\n    else saveLocal();",
    "    if(mode==='db'){const ref=db.collection(c).doc(id);if(o)await ref.set(clone(o));else await ref.delete()}\n    else if(mode==='cloud')await cloudWrite(c,id,o);\n    else saveLocal();")
rep("const ready=()=>mode==='local'||(mode==='db'&&COLS.every(c=>loaded[c]));","const ready=()=>mode==='local'||mode==='cloud'||(mode==='db'&&COLS.every(c=>loaded[c]));")
rep("async function initStore(){\n","async function initStore(){\n  if(CLOUD()){cloudInit();return}\n  if(window.LPJ_CLOUD){mode='semempresa';cloudMsg='A ligação à base de dados ainda não está configurada. Os dados não ficam guardados neste browser: volte daqui a pouco.';render();return}\n")
rep("  else if(mode==='local')t='Guardado só neste browser';","  else if(mode==='local')t='Guardado só neste browser';\n  else if(mode==='cloud')t='Guardado na cloud';")
rep("const canAttach=()=>mode==='db'?!!assetsCap:(typeof indexedDB!=='undefined');","const canAttach=()=>mode==='cloud'?true:mode==='db'?!!assetsCap:(typeof indexedDB!=='undefined');")
rep("async function storeFile(file){const f=await shrink(file),nome=file.name||'anexo';\n","async function storeFile(file){const f=await shrink(file),nome=file.name||'anexo';\n  if(mode==='cloud')return await cloudUpload(f,nome);\n")
rep("function openAnexo(a){if(!a||!a.id){toast('Sem anexo.');return}","function openAnexo(a){if(!a||!a.id){toast('Sem anexo.');return}\n  if(a.sb){const w=window.open('about:blank','_blank');cloudSigned(a.id,600).then(u=>{if(u&&w)w.location.href=u;else{if(w)w.close();toast('Não foi possível abrir o anexo.')}}).catch(()=>{if(w)w.close();toast('Não foi possível abrir o anexo.')});return}")
rep("function axUrl(a){if(!a||!a.id)return'';if(!a.local){","function axUrl(a){if(!a||!a.id)return'';if(a.sb){if(AXU[a.id])return AXU[a.id]==='x'?'':AXU[a.id];AXU[a.id]='x';cloudSigned(a.id,3600).then(u=>{if(u){AXU[a.id]=u;clearTimeout(axTimer);axTimer=setTimeout(()=>{if(!$('#modal-root').firstChild)render()},80)}}).catch(()=>{});return''}if(!a.local){")
rep("async function axBlob(a){if(!a||!a.id)return null;","async function axBlob(a){if(!a||!a.id)return null;if(a.sb){const r=await sb.storage.from('anexos').download(a.id);return r.data||null}")

# textos sobre onde ficam os dados
rep("mode==='db'?'Os dados que introduzir ficam guardados nesta aplicação e são vistos por quem tiver acesso a ela.'","mode==='cloud'?'Os dados que introduzir ficam guardados na cloud da aplicação e são vistos pelas pessoas da sua empresa com acesso.':mode==='db'?'Os dados que introduzir ficam guardados nesta aplicação e são vistos por quem tiver acesso a ela.'")
rep("['Onde ficam guardados os dados?',mode==='db'?","['Onde ficam guardados os dados?',mode==='cloud'?'Na base de dados da aplicação (Supabase'+(CLOUD()&&CLOUD().regiao?', '+CLOUD().regiao:'')+'), separados por empresa. Só as pessoas convidadas para a sua empresa os veem. Cada pessoa pode descarregar ou apagar os seus dados no botão da conta.':mode==='db'?")
rep("['Onde ficam os anexos?',mode==='db'?","['Onde ficam os anexos?',mode==='cloud'?'Na cloud da aplicação, na pasta da sua empresa.':mode==='db'?")
rep("<div class=\"note\">${mode==='db'?'Fica registado quem fez cada alteração e quando.'","<div class=\"note\">${mode==='db'||mode==='cloud'?'Fica registado quem fez cada alteração e quando.'")

# render: ecrãs de conta
rep("  if(!ready()){v.innerHTML=","  if(mode==='login'||mode==='semempresa'||mode==='cliente'){document.body.classList.add('entrar');v.innerHTML=mode==='login'?vLogin():mode==='semempresa'?vSemEmpresa():vCliBreve();const f=$('#lg-e')||$('#lg-p')||$('#lg-empId');if(f&&!f.value)try{f.focus()}catch(e){}return}\n  if(!ready()){v.innerHTML=")

# perfil: na cloud vem da conta
rep(" trocarPerfil(){perfil=null;"," trocarPerfil(){if(mode==='cloud'){contaMenu();return}perfil=null;")
rep("function paintPerfil(){const b=$('#perfbtn'),P=perfilAtual();if(!b)return;","function paintPerfil(){const b=$('#perfbtn'),P=perfilAtual();if(!b)return;if(mode==='cloud'&&eu){b.innerHTML=`${esc(membro&&membro.nome||eu.email)} <small>· ${esc(P?P.nome:'')}</small>`;b.title='A sua conta';return}")

# ações
rep(" entrar(d){setPerfil(d.k)},"," entrar(d){setPerfil(d.k)},\n loginTab(d){ui.loginTab=d.t;cloudMsg='';render()},\n async loginReset(){const e=($('#lg-e')||{}).value;if(!e){cloudMsg='Escreva primeiro o seu email.';render();return}ui.loginEmail=e;const r=await sb.auth.resetPasswordForEmail(e.trim(),{redirectTo:location.origin+location.pathname});cloudMsg=r.error?r.error.message:'Enviámos um email para criar uma nova palavra-passe.';render()},\n async sair(){closeModal();try{await sb.rpc('registar_acesso',{p_empresa:empId,p_evento:'saida'})}catch(e){}try{localStorage.removeItem('lpjcd-ver')}catch(e){}await sb.auth.signOut();location.hash='';location.reload()},\n async meusDados(){const r=await sb.rpc('os_meus_dados');if(r.error){toast(r.error.message);return}saveFile('os-meus-dados-'+today()+'.json',new Blob([JSON.stringify(r.data,null,2)],{type:'application/json'}));toast('Ficheiro com os seus dados descarregado.')},\n apagarConta(){openForm({title:'Apagar a minha conta',saveLabel:'Apagar a conta',intro:'A sua conta e o acesso às empresas são apagados e o seu nome sai do histórico. Os registos das obras ficam na empresa. Não é possível desfazer.',fields:[{k:'email',l:'Escreva o seu email para confirmar',t:'email',req:1}],validate:v=>String(v.email).trim().toLowerCase()===String(eu.email).toLowerCase()?'':'O email não corresponde ao da sua conta.',onSave:async()=>{const r=await sb.rpc('apagar_minha_conta');if(r.error){toast(r.error.message);return}try{localStorage.removeItem('lpjcd-ver');localStorage.removeItem('lpjcd-empresa')}catch(e){}await sb.auth.signOut();location.hash='';location.reload()}})},\n acessosUpd(){acessosD=null;render()},\n verComo(d){try{localStorage.setItem('lpjcd-ver',d.k)}catch(e){}closeModal();setPerfil(d.k)},\n convidar(){openForm({title:'Convidar uma pessoa',saveLabel:'Convidar',values:{perfil:'construtor',adm:false},intro:'A pessoa cria conta (ou entra) com este email e fica logo com acesso. Envie-lhe o endereço da aplicação.',fields:[{k:'email',l:'Email',t:'email',req:1},{k:'nome',l:'Nome'},{k:'perfil',l:'Perfil',t:'select',o:Object.entries(PERFIS).map(([k,X])=>[k,X.nome])},{k:'adm',l:'Administrador (convida pessoas e muda perfis)',t:'check'}],onSave:async v=>{const r=await sb.from('convites').insert({empresa_id:empId,email:v.email.trim().toLowerCase(),nome:v.nome||null,perfil:v.perfil,papel:v.adm?'admin':'membro'});if(r.error)toast(/duplicate|unique/.test(r.error.message)?'Já há um convite pendente para este email.':r.error.message);else toast('Convite registado para '+v.email+'.');usersLoad()}})},\n async userAdmin(d){const r=await sb.from('membros').update({papel:d.a}).match({empresa_id:empId,user_id:d.u});if(r.error)toast(r.error.message);usersLoad()},\n userDel(d){askConfirm('Remover esta pessoa da empresa? Deixa de ter acesso aos dados.','Remover',async()=>{const r=await sb.from('membros').delete().match({empresa_id:empId,user_id:d.u});if(r.error)toast(r.error.message);usersLoad()})},\n async convDel(d){const r=await sb.from('convites').delete().eq('id',d.id);if(r.error)toast(r.error.message);usersLoad()},")
rep(" pObra(el){"," trocaEmp(el){try{localStorage.setItem('lpjcd-empresa',el.value)}catch(e){}location.reload()},\n async userPerfil(el){const r=await sb.from('membros').update({perfil:el.value}).match({empresa_id:empId,user_id:el.dataset.u});if(r.error)toast(r.error.message);else toast('Perfil alterado. A pessoa vê a mudança quando voltar a entrar.');usersLoad()},\n pObra(el){")

# Definições: utilizadores
rep("${vAtiv()}<div class=\"card\"><div class=\"ch\"><h3>Valores por omissão</h3></div>","${vUtilizadores()}${vAcessos()}${vAtiv()}<div class=\"card\"><div class=\"ch\"><h3>Valores por omissão</h3></div>")

# submissão dos formulários de entrada
mod+="\ndocument.addEventListener('submit',e=>{if(e.target&&e.target.id==='lgf'){e.preventDefault();loginSubmit(e.target)}});\n"
rep("/* ---------- utilizadores de teste (perfis) ---------- */","/* ---------- perfis ---------- */")
i=s.find("function vEntrar(){");assert i>0
s=s[:i]+mod+"\n"+s[i:]
open(dst,'w',encoding='utf-8').write(s)
print('ok',len(s))
