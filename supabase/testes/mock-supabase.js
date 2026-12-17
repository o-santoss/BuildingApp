// Supabase simulado para testes (guarda tudo em localStorage 'mockdb').
(function(){
const L=()=>{try{return JSON.parse(localStorage.getItem('mockdb')||'null')||{users:[],empresas:[],membros:[],convites:[],registos:[],acessos:[],files:{},session:null}}catch(e){return{users:[],empresas:[],membros:[],convites:[],registos:[],acessos:[],files:{},session:null}}};
const W=d=>localStorage.setItem('mockdb',JSON.stringify(d));
const id=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
window.__mockLog=[];const listeners=[];let chans=[];
function cur(){const d=L();return d.session?d.users.find(u=>u.id===d.session):null}
function eh_membro(d,e){const u=cur();return u&&d.membros.some(m=>m.empresa_id===e&&m.user_id===u.id&&m.ativo&&m.perfil!=='cliente')}
function eh_admin(d,e){const u=cur();return u&&d.membros.some(m=>m.empresa_id===e&&m.user_id===u.id&&m.papel==='admin')}
const LER_ENC=['config','obras','planos','presencas','equipas','fotos','diario','desenhos','tarefas','equipamentos','equiphoras'],ESC_ENC=['presencas','fotos','diario','tarefas','historico','equiphoras'];
function meu(d,e){const u=cur();return u&&d.membros.find(m=>m.empresa_id===e&&m.user_id===u.id&&m.ativo)}
function enc(d,e){const m=meu(d,e);return m&&m.perfil==='encarregado'&&m.papel!=='admin'}
function restrito(d,e){const m=meu(d,e);return !!m&&m.papel!=='admin'}
function naObra(d,e,ob){const u=cur();return ob==null||!restrito(d,e)||(d.obra_membros||[]).some(o=>o.empresa_id===e&&o.obra_id===ob&&o.user_id===u.id)}
// só o administrador lê e escreve os dados internos da empresa (migração 20261217190000)
function intOk(d,r,esc){return eh_admin(d,r.empresa_id)||!INTERNAS.includes(r.colecao)||(esc?['historico','equiphoras']:['config','equipas','equipamentos','equiphoras']).includes(r.colecao)}
// encarregado neste projeto (papel no projeto): nunca valores (encarregado_no_projeto)
function encNoProj(d,r){const u=cur();return r.obra_id!=null&&VALORES.includes(r.colecao)&&(d.obra_membros||[]).some(o=>o.empresa_id===r.empresa_id&&o.obra_id===r.obra_id&&o.user_id===u.id&&o.perfil==='encarregado')}
// áreas da empresa dadas pelo administrador (migração 20261217220000)
function colArea(a,esc){return({fat:['autos','aprovacoes','parcelas','tma'].concat(esc?[]:['obras','projetos','clientes']),custos:['custos','despesas','taxas','comissoes','fases','partes'].concat(esc?[]:['obras','projetos','fornecedores','subempreiteiros']),cad:['clientes','fornecedores','subempreiteiros'],pess:['trabalhadores','equipas','recursos','colaboradores'],precos:['artigostipo']})[a]||[]}
function porArea(d,r,esc){const m=meu(d,r.empresa_id);const a=(m&&m.perfil!=='cliente'&&m.areas)||{};return Object.keys(a).some(k=>+a[k]>=(esc?2:1)&&colArea(k,esc).includes(r.colecao))}
function podeLer(d,r){return convPode(d,r,false)||eh_membro(d,r.empresa_id)&&(!enc(d,r.empresa_id)||LER_ENC.includes(r.colecao))&&!encNoProj(d,r)&&(intOk(d,r,false)&&naObra(d,r.empresa_id,r.obra_id)||porArea(d,r,false))}
function podeEsc(d,r){return convPode(d,r,true)||eh_membro(d,r.empresa_id)&&(!enc(d,r.empresa_id)||ESC_ENC.includes(r.colecao))&&!encNoProj(d,r)&&(intOk(d,r,true)&&naObra(d,r.empresa_id,r.obra_id)||porArea(d,r,true))}
function verAnexo(d,path){const e=path.split('/')[0];if(!eh_membro(d,e))return false;if(eh_admin(d,e)||(d.donos||{})[path]===cur().id)return true;return d.registos.some(r=>r.empresa_id===e&&podeLer(d,r)&&JSON.stringify(r.dados).includes('"'+path+'"'))}

const PE={cliente:['aprovacoes','mensagens','escolhas'],fiscalizacao:['desenhos','vistos','tarefas','diario','fotos','atas','documentos','docs','mensagens','aprovacoes'],encarregado:['fotos','diario','tarefas','vistos'],_:['desenhos','vistos','tarefas','diario','fotos','atas','documentos','docs','mensagens']};
const edita=m=>!m.interno&&m.papel!=='cliente'&&(m.escrever||PE[m.papel]||PE._).filter(c=>c!=='vistos').length>0;
function gerePM(d,e,ref){const u=cur();return eh_admin(d,e)||(d.projeto_membros||[]).some(m=>m.empresa_id===e&&m.ref===ref&&m.user_id===u.id&&m.papel==='responsavel'&&m.interno)}
function runPM(q,d,u){const T=d.projeto_membros||(d.projeto_membros=[]);const RLS={data:null,error:{message:'new row violates row-level security policy'}};
 const vis=r=>eh_membro(d,r.empresa_id)||r.user_id===u.id;const sel=T.filter(vis).filter(r=>q.f.every(f=>f(r)));
 const valida=(n,ins)=>{if(n.papel==='responsavel'&&(!n.user_id||!d.membros.some(m=>m.empresa_id===n.empresa_id&&m.user_id===n.user_id&&m.perfil!=='cliente')))return'O responsável do projeto tem de ser uma pessoa da empresa.';
   if(edita(n)&&T.filter(x=>x.empresa_id===n.empresa_id&&x.ref===n.ref&&x.id!==n.id&&edita(x)).length>=3){if(ins){n.escrever=[];return''}return'Este projeto já tem 3 convidados com edição. Os restantes convidados só leem; tire a edição a outro convidado primeiro.'}return''};
 if(q.op==='select')return{data:JSON.parse(JSON.stringify(sel)),error:null};
 if(q.op==='insert'){const rows=Array.isArray(q.row)?q.row:[q.row];for(const r0 of rows){const n=Object.assign({id:id(),user_id:null,interno:false,ver:null,escrever:null,criado_em:new Date().toISOString(),aceite_em:null},r0);if(!gerePM(d,n.empresa_id,n.ref))return RLS;
   if(T.some(x=>x.empresa_id===n.empresa_id&&x.ref===n.ref&&(n.user_id?x.user_id===n.user_id:(!x.user_id&&(x.email||'').toLowerCase()===(n.email||'').toLowerCase()))))return{data:null,error:{message:'duplicate key value violates unique constraint'}};
   const e=valida(n,true);if(e)return{data:null,error:{message:e}};T.push(n)}W(d);return{data:null,error:null}}
 if(q.op==='update'){for(const r of sel){if(!gerePM(d,r.empresa_id,r.ref))continue;const n=Object.assign({},r,q.patch);const e=valida(n,false);if(e)return{data:null,error:{message:e}};Object.assign(r,q.patch)}W(d);return{data:null,error:null}}
 if(q.op==='delete'){const del=sel.filter(r=>gerePM(d,r.empresa_id,r.ref)||r.user_id===u.id);d.projeto_membros=T.filter(r=>!del.includes(r));W(d);return{data:null,error:null}}}

const PV={cliente:['obras','projetos','autos','aprovacoes','parcelas','fotos','desenhos','documentos','docs','atas','etapas','mensagens','propostas','pedidos','escolhas'],fiscalizacao:['obras','projetos','desenhos','vistos','tarefas','diario','fotos','atas','etapas','prazos','documentos','docs','mensagens','planos','autos','aprovacoes'],encarregado:['obras','planos','presencas','fotos','diario','desenhos','tarefas','vistos'],_:['obras','projetos','desenhos','vistos','tarefas','diario','fotos','atas','etapas','prazos','documentos','docs','mensagens','planos']};
const INTERNAS=['config','clientes','fornecedores','subempreiteiros','trabalhadores','equipas','recursos','artigostipo','colaboradores','despesas','taxas','historico','equipamentos','equipcustos','equiphoras'],VALORES=['orcamentos','autos','custos','tma','parcelas','comissoes','propostas','pedidos','fases','partes','aprovacoes'];
function convPode(d,r,esc){const u=cur();if(!u||eh_membro(d,r.empresa_id)||INTERNAS.includes(r.colecao)||r.obra_id==null)return false;
 const m=(d.projeto_membros||[]).find(x=>x.empresa_id===r.empresa_id&&x.ref===r.obra_id&&x.user_id===u.id&&!x.interno);if(!m)return false;
 if(r.colecao==='presencas'&&esc)return false;if(m.papel==='encarregado'&&VALORES.includes(r.colecao))return false;
 const ver=m.ver||PV[m.papel]||PV._;if(!esc)return ver.includes(r.colecao);
 if(r.colecao==='vistos'&&ver.includes('desenhos'))return true;if(r.colecao==='aprovacoes'&&!['cliente','fiscalizacao'].includes(m.papel))return false;
 return (m.escrever||PE[m.papel]||PE._).includes(r.colecao)}

// como o trigger equip_horas_custo: horas de máquina -> custo da obra
const eqNum=v=>{if(v==null||v==='')return null;const x=Number(String(v).replace(',','.'));return isFinite(x)?x:null};
function eqCH(eq,c){c=c||{};const m=eqNum(c.custoHora);if(m!=null)return Math.round(m*100)/100;if((eq||{}).regime==='alugado'){const d=eqNum(c.aluguerDia);return d==null?null:Math.round(d/(eqNum(c.horasDia)||8)*100)/100}
 const aq=eqNum(c.aquisicaoValor),vida=eqNum(c.vidaUtilAnos),ha=eqNum(c.horasAno);if(aq==null||!(vida>0)||!(ha>0))return null;return Math.round(((aq-(eqNum(c.valorResidual)||0))/vida+(eqNum(c.manutencaoAno)||0)+(eqNum(c.seguroAno)||0))/ha*100)/100}
function eqHorasCusto(d,row,del){const T=d.registos,cid='eqh-'+row.id,i=T.findIndex(r=>r.empresa_id===row.empresa_id&&r.colecao==='custos'&&r.id===cid);const h=del?0:(eqNum(row.dados.horas)||0);
 if(h<=0){if(i>=0)T.splice(i,1);return}
 const g=c=>(T.find(r=>r.empresa_id===row.empresa_id&&r.colecao===c&&r.id===row.dados.equipamentoId)||{}).dados;const eq=g('equipamentos')||{};
 const ch=i>=0&&T[i].dados.custoHora!=null?T[i].dados.custoHora:(eqCH(eq,g('equipcustos'))||0);
 const o={empresa_id:row.empresa_id,colecao:'custos',id:cid,obra_id:row.dados.obraId,dados:{id:cid,obraId:row.dados.obraId,data:row.dados.data,desc:'Equipamento: '+(eq.designacao||'')+' · '+h+' h × '+ch+' €/h',entidade:eq.regime==='alugado'?'Equipamento alugado':'Equipamento próprio',artigoId:'',valor:Math.round(h*ch*100)/100,origem:'equipamento',equipamentoId:row.dados.equipamentoId,horasId:row.id,horas:h,custoHora:ch}};
 if(i>=0)T[i]=o;else T.push(o)}
class Q{constructor(t){this.t=t;this.f=[];this.op='select';this.rng=null}
 select(){return this} eq(k,v){this.f.push(r=>r[k]===v);return this} is(k,v){this.f.push(r=>(r[k]??null)===v);return this} order(){return this}
 range(a,b){this.rng=[a,b];return this} match(o){Object.entries(o).forEach(([k,v])=>this.f.push(r=>r[k]===v));return this}
 insert(row){this.op='insert';this.row=row;return this} upsert(row){this.op='upsert';this.row=row;return this}
 update(p){this.op='update';this.patch=p;return this} delete(){this.op='delete';return this}
 then(res,rej){try{res(this.run())}catch(e){rej(e)}}
 run(){const d=L(),u=cur();if(!d[this.t])d[this.t]=[];const T=d[this.t];window.__mockLog.push(this.t+':'+this.op);
  if(!u)return{data:null,error:{message:'sem sessão'}};
  if(this.t==='projeto_membros')return runPM(this,d,u);
  if(window.__semRede&&this.op!=='select')return{data:null,error:{message:'TypeError: Failed to fetch'}};
  const vis=r=>this.t==='acessos'?(eh_admin(d,r.empresa_id)||r.user_id===u.id):this.t==='registos'?podeLer(d,r):this.t==='obra_membros'?(eh_membro(d,r.empresa_id)||r.user_id===u.id):this.t==='membros'?(r.user_id===u.id||eh_membro(d,r.empresa_id)):this.t==='convites'?eh_admin(d,r.empresa_id):true;
  if(this.op==='select'){let rows=T.filter(vis).filter(r=>this.f.every(f=>f(r)));if(this.t==='membros')rows=rows.map(r=>Object.assign({},r,{empresas:{nome:(d.empresas.find(e=>e.id===r.empresa_id)||{}).nome}}));if(this.rng)rows=rows.slice(this.rng[0],this.rng[1]+1);return{data:JSON.parse(JSON.stringify(rows)),error:null}}
  if(this.op==='insert'||this.op==='upsert'){const row=Array.isArray(this.row)?this.row[0]:Object.assign({},this.row);
   if(this.t==='registos'){if(!podeEsc(d,row))return{data:null,error:{message:'new row violates row-level security policy'}};
     if(row.colecao==='autos'&&!eh_membro(d,row.empresa_id))return{data:null,error:{message:'new row violates row-level security policy'}};
     if(row.colecao==='aprovacoes'&&!eh_membro(d,row.empresa_id)){const m=d.projeto_membros.find(x=>x.empresa_id===row.empresa_id&&x.ref===row.obra_id&&x.user_id===u.id);const au=T.find(x=>x.empresa_id===row.empresa_id&&x.colecao==='autos'&&x.id===row.dados.autoId);
       if(!au||au.dados.estado!=='enviado'||!['aprovado','devolvido'].includes(row.dados.decisao))return{data:null,error:{message:'Só se aprova ou devolve um auto enviado.'}};
       Object.assign(row.dados,{entidade:m.papel==='cliente'?'dono':'fisc',nome:m.nome||u.email,meio:'portal',dataAprov:new Date().toISOString().slice(0,10)});
       au.dados=Object.assign({},au.dados,row.dados.decisao==='aprovado'?{estado:'aprovado',aprovadoPor:row.dados.nome,aprovadoEntidade:row.dados.entidade,dataAprov:row.dados.dataAprov,aprovacaoId:row.id}:{estado:'devolvido',motivo:row.dados.motivo||''})}const i=T.findIndex(r=>r.empresa_id===row.empresa_id&&r.colecao===row.colecao&&r.id===row.id);row.atualizado_por=u.id;if(i>=0)T[i]=row;else T.push(row);if(row.colecao==='equiphoras')eqHorasCusto(d,row,false);W(d);
     chans.forEach(c=>c.emit({eventType:i>=0?'UPDATE':'INSERT',new:row,old:{}}));return{data:null,error:null}}
   if(this.t==='convites'){if(!eh_admin(d,row.empresa_id))return{data:null,error:{message:'new row violates row-level security policy'}};if(T.some(c=>c.empresa_id===row.empresa_id&&c.email.toLowerCase()===row.email.toLowerCase()&&!c.aceite_em))return{data:null,error:{message:'duplicate key value violates unique constraint'}};row.id=id();T.push(row);W(d);return{data:null,error:null}}
   if(this.t==='obra_membros'){const rows=Array.isArray(this.row)?this.row:[this.row];if(!rows.every(r=>eh_admin(d,r.empresa_id)))return{data:null,error:{message:'new row violates row-level security policy'}};rows.forEach(r=>{T.push(Object.assign({},r));d.projeto_membros=d.projeto_membros||[];if(!d.projeto_membros.some(x=>x.empresa_id===r.empresa_id&&x.ref===r.obra_id&&x.user_id===r.user_id))d.projeto_membros.push({id:id(),empresa_id:r.empresa_id,ref:r.obra_id,user_id:r.user_id,papel:['cliente','arquiteto','engenheiro','construtor','pm','encarregado'].includes(r.perfil)?r.perfil:'outro',interno:true,aceite_em:new Date().toISOString(),criado_em:new Date().toISOString()})});W(d);return{data:null,error:null}}
   if(this.t==='papeis_permissoes'){if(!eh_admin(d,row.empresa_id))return{data:null,error:{message:'new row violates row-level security policy'}};const i=T.findIndex(r=>r.empresa_id===row.empresa_id&&r.papel===row.papel);if(i>=0)T[i]=row;else T.push(row);W(d);return{data:null,error:null}}
   return{data:null,error:{message:'sem permissão'}}}
  if(this.t==='planos'){if(!d.planos)d.planos=[];if(this.op==='select')return{data:d.planos.filter(r=>this.f.every(f=>f(r))),error:null};if(this.op==='update'){if(!(d.admins_app||[]).includes(u.id))return{data:null,error:null};d.planos.filter(r=>this.f.every(f=>f(r))).forEach(r=>Object.assign(r,this.patch));W(d);return{data:null,error:null}}}
  if(this.op==='update'){T.filter(vis).filter(r=>this.f.every(f=>f(r))).forEach(r=>{if(this.t==='membros'&&!eh_admin(d,r.empresa_id))return;Object.assign(r,this.patch)});W(d);return{data:null,error:null}}
  if(this.op==='delete'){const del=T.filter(vis).filter(r=>this.t!=='papeis_permissoes'||eh_admin(d,r.empresa_id)).filter(r=>this.t!=='obra_membros'||eh_admin(d,r.empresa_id)).filter(r=>this.t!=='registos'||podeEsc(d,r)).filter(r=>this.f.every(f=>f(r)));d[this.t]=T.filter(r=>!del.includes(r));if(this.t==='obra_membros')d.projeto_membros=(d.projeto_membros||[]).filter(x=>!(x.interno&&x.papel!=='responsavel'&&del.some(o=>o.empresa_id===x.empresa_id&&o.obra_id===x.ref&&o.user_id===x.user_id)));if(this.t==='registos')del.filter(r=>r.colecao==='equiphoras').forEach(r=>eqHorasCusto(d,r,true));W(d);del.forEach(r=>chans.forEach(c=>c.emit({eventType:'DELETE',new:{},old:r})));return{data:null,error:null}}}}
const client={
 auth:{async getSession(){const u=cur();return{data:{session:u?{user:u}:null}}},
  onAuthStateChange(fn){listeners.push(fn);return{data:{subscription:{unsubscribe(){}}}}},
  async signInWithPassword({email,password}){const d=L(),u=d.users.find(x=>x.email===email.toLowerCase()&&x.password===password);if(!u)return{data:{},error:{message:'Invalid login credentials'}};d.session=u.id;W(d);return{data:{user:u,session:{user:u}},error:null}},
  async signUp({email,password}){const d=L();if(d.users.some(x=>x.email===email.toLowerCase()))return{data:{},error:{message:'User already registered'}};const u={id:id(),email:email.toLowerCase(),password};d.users.push(u);d.session=u.id;W(d);return{data:{user:u,session:{user:u}},error:null}},
  async signOut(){const d=L();d.session=null;W(d);listeners.forEach(f=>f('SIGNED_OUT',null));return{error:null}},
  async resetPasswordForEmail(){return{error:null}},async signInWithOtp(){return{error:null}},async updateUser(){return{error:null}}},
 from(t){return new Q(t)},
 async rpc(fn,args){const d=L(),u=cur();window.__mockLog.push('rpc:'+fn);if(!u)return{data:null,error:{message:'sem sessão'}};
  if(fn==='meus_convites_projeto'){const em=(u.email||'').toLowerCase();return{data:(d.projeto_membros||[]).filter(m=>!m.user_id&&(m.email||'').toLowerCase()===em).map(m=>{const e=d.empresas.find(x=>x.id===m.empresa_id)||{};const r=d.registos.find(x=>x.empresa_id===m.empresa_id&&(x.colecao==='obras'||x.colecao==='projetos')&&x.id===m.ref);return{id:m.id,empresa_id:m.empresa_id,empresa:e.nome,ref:m.ref,projeto:r?(r.dados.designacao||r.dados.nome||r.dados.codigo):'Projeto',papel:m.papel,convidado_por:null}}),error:null}}
  if(fn==='responder_convite_projeto'){const em=(u.email||'').toLowerCase();const ps=(d.projeto_membros||[]).filter(m=>!m.user_id&&(m.email||'').toLowerCase()===em&&(!args.p_id||m.id===args.p_id));if(args.p_id&&!ps.length)return{data:null,error:{message:'Este convite já não existe.'}};ps.forEach(m=>{if(args.p_aceitar===false||(d.projeto_membros||[]).some(x=>x.empresa_id===m.empresa_id&&x.ref===m.ref&&x.user_id===u.id))d.projeto_membros=d.projeto_membros.filter(x=>x!==m);else{m.user_id=u.id;m.aceite_em=new Date().toISOString()}});W(d);return{data:ps.length,error:null}}
  if(fn==='aceitar_convites'){let n=0;d.convites.filter(c=>c.email.toLowerCase()===u.email&&!c.aceite_em).forEach(c=>{const m=d.membros.find(x=>x.empresa_id===c.empresa_id&&x.user_id===u.id);if(m){m.perfil=c.perfil;m.papel=c.papel||'membro';m.ativo=true}else d.membros.push({empresa_id:c.empresa_id,user_id:u.id,email:u.email,nome:c.nome,perfil:c.perfil,papel:c.papel||'membro',ativo:true});c.aceite_em=new Date().toISOString();n++});W(d);return{data:n,error:null}}
  if(fn==='registar_acesso'){d.acessos=d.acessos||[];d.acessos.push({empresa_id:args.p_empresa,user_id:u.id,email:u.email,evento:args.p_evento,detalhe:args.p_detalhe||null,criado_em:new Date().toISOString()});W(d);return{data:null,error:null}}
  if(fn==='os_meus_dados'){return{data:{conta:{id:u.id,email:u.email},empresas:d.membros.filter(m=>m.user_id===u.id)},error:null}}
  if(fn==='apagar_minha_conta'){const sole=d.membros.filter(m=>m.user_id===u.id&&m.papel==='admin').some(m=>!d.membros.some(x=>x.empresa_id===m.empresa_id&&x.papel==='admin'&&x.user_id!==u.id)&&d.membros.some(x=>x.empresa_id===m.empresa_id&&x.user_id!==u.id));if(sole)return{data:null,error:{message:'É o único administrador de uma empresa com outras pessoas.'}};d.membros=d.membros.filter(m=>m.user_id!==u.id);d.users=d.users.filter(x=>x.id!==u.id);W(d);return{data:null,error:null}}
  if(fn==='equipa_basica'){if(!eh_membro(d,args.p_empresa))return{data:[],error:null};return{data:d.registos.filter(r=>r.empresa_id===args.p_empresa&&r.colecao==='trabalhadores').map(r=>({id:r.id,dados:JSON.parse(JSON.stringify({id:r.id,nome:r.dados.nome,categoria:r.dados.categoria,ativo:r.dados.ativo}))})),error:null}}
  if(fn==='criar_empresa'){const e={id:id(),nome:args.p_nome||args.p_nome_pessoa,tipo:args.p_tipo||'empresa',nif:args.p_nif||null};d.empresas.push(e);d.membros.push({empresa_id:e.id,user_id:u.id,email:u.email,nome:args.p_nome_pessoa,perfil:'admin',papel:'admin',ativo:true});W(d);return{data:e.id,error:null}}
  const PL=d.planos||(d.planos=[{id:'experimental',nome:'Período experimental',preco_mensal:0,limite_projetos:5,limite_internos:3,dias:30,ordem:1},{id:'base',nome:'Base',preco_mensal:150,limite_projetos:5,limite_internos:3,dias:null,ordem:2},{id:'pro',nome:'Pro',preco_mensal:250,limite_projetos:15,limite_internos:10,dias:null,ordem:3}]);
  const adminApp=()=>(d.admins_app||[]).includes(u.id);
  const efetivo=e=>{const em=d.empresas.find(x=>x.id===e)||{};const pl=em.plano||'experimental',p=PL.find(x=>x.id===pl)||{};const ate=pl==='experimental'?(em.experimental_ate||new Date(+new Date(em.criado_em||Date.now())+864e5*(p.dias||30)).toISOString()):null;
    return{plano:pl,nome:p.nome||pl,preco_mensal:p.preco_mensal??null,limite_projetos:em.limite_projetos??p.limite_projetos??null,limite_internos:em.limite_internos??p.limite_internos??null,experimental_ate:ate,bloqueado:pl==='sem_plano'||(pl==='experimental'&&new Date(ate)<new Date())}};
  const ativos=e=>d.registos.filter(r=>r.empresa_id===e&&((r.colecao==='obras'&&['adjudicada','em-curso','suspensa'].includes(r.dados.estado))||(r.colecao==='projetos'&&['adjudicado','em-curso'].includes(r.dados.estado)))&&!r.dados.arquivada).length;
  const internos=e=>d.membros.filter(m=>m.empresa_id===e&&m.ativo!==false&&m.perfil!=='cliente').length;
  const iaMes=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  const iaEst=e=>{const em=d.empresas.find(x=>x.id===e)||{},p=PL.find(x=>x.id===(em.plano||'experimental'))||{};const q=(em.ia_quota_mensal>0?em.ia_quota_mensal:null)??p.ia_pedidos_mes??null;
    const n=(d.ia_uso||[]).filter(u=>u.empresa_id===e&&u.mes===iaMes()).length;return{mes:iaMes(),usados:n,quota:q,pct:q?Math.round(n*1000/q)/10:null,aviso:!q?null:n>=q?'100':n*100>=q*80?'80':null,ao_esgotar:em.ia_ao_esgotar||'parar',teto_eur:0}};
  if(fn==='ia_uso_mes'){if(!eh_membro(d,args.p_empresa))return{data:null,error:null};return{data:iaEst(args.p_empresa),error:null}}
  if(fn==='ia_uso_meses'){if(!eh_membro(d,args.p_empresa))return{data:[],error:null};const m={};(d.ia_uso||[]).filter(u=>u.empresa_id===args.p_empresa).forEach(u=>{const k=u.mes+'|'+u.tipo;m[k]=(m[k]||0)+1});return{data:Object.entries(m).map(([k,n])=>({mes:k.split('|')[0],tipo:k.split('|')[1],pedidos:n})),error:null}}
  if(fn==='ia_registar_pedido'){if(!eh_membro(d,args.p_empresa))return{data:null,error:{message:'A IA da aplicação está disponível para as pessoas da empresa.'}};const st=iaEst(args.p_empresa);
    if(st.aviso==='100'&&st.ao_esgotar==='parar')return{data:null,error:{message:'A empresa já usou os '+st.quota+' pedidos de IA incluídos este mês. A IA volta no início do próximo mês, ou o administrador pode pedir mais à LPJ Sports.'}};
    (d.ia_uso=d.ia_uso||[]).push({empresa_id:args.p_empresa,user_id:u.id,tipo:args.p_tipo||'pedido',mes:iaMes()});W(d);return{data:iaEst(args.p_empresa),error:null}}
  if(fn==='admin_ia_mes'){if(!adminApp())return{data:[],error:null};return{data:d.empresas.map(e=>({empresa_id:e.id,nome:e.nome,estado:iaEst(e.id)})),error:null}}
  if(fn==='toconline_estado'){if(!eh_membro(d,args.p_empresa))return{data:null,error:null};let x={};try{x=JSON.parse(localStorage.getItem('tocEst')||'{}')}catch(e){}return{data:Object.assign({configurado:false,ligado:false,pode_emitir:eh_admin(d,args.p_empresa)},x),error:null}}
  if(fn==='eh_admin_app'){W(d);return{data:adminApp(),error:null}}
  if(fn==='uso_do_plano'){if(!eh_membro(d,args.p_empresa))return{data:null,error:null};W(d);return{data:Object.assign(efetivo(args.p_empresa),{projetos_ativos:ativos(args.p_empresa),internos:internos(args.p_empresa)}),error:null}}
  if(fn==='admin_empresas'){if(!adminApp())return{data:[],error:null};return{data:d.empresas.map(e=>{const f=efetivo(e.id);return{id:e.id,nome:e.nome,plano:f.plano,experimental_ate:f.experimental_ate,limite_projetos:f.limite_projetos,limite_internos:f.limite_internos,projetos_ativos:ativos(e.id),internos:internos(e.id)}}),error:null}}
  if(fn==='admin_definir_plano'){if(!adminApp())return{data:null,error:{message:'Só os administradores da app mudam planos.'}};const em=d.empresas.find(x=>x.id===args.p_empresa);em.plano=args.p_plano;em.limite_projetos=args.p_projetos??null;em.limite_internos=args.p_internos??null;W(d);return{data:null,error:null}}
  return{data:null,error:{message:'rpc desconhecida'}}},
 storage:{from(){return{async upload(path,f){if(window.__semRede)return{data:null,error:{message:'Failed to fetch'}};const d=L(),u=cur();const e=path.split('/')[0];if(!eh_membro(d,e))return{error:{message:'rls'}};const b=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});d.files[path]=b;d.donos=d.donos||{};d.donos[path]=u.id;W(d);window.__mockLog.push('upload:'+path);return{data:{path},error:null}},
   async createSignedUrl(path){const d=L();const b=d.files[path];if(!b||!verAnexo(d,path))return{data:null,error:{message:'not found'}};const bl=await (await fetch(b)).blob();return{data:{signedUrl:URL.createObjectURL(bl)},error:null}},
   async download(path){const d=L();const b=d.files[path];if(!b||!verAnexo(d,path))return{data:null,error:{message:'nf'}};return{data:await (await fetch(b)).blob(),error:null}}}}},
 channel(){const c={h:null,on(ev,opt,fn){this.h={opt,fn};return this},subscribe(){chans.push(this);return this},emit(p){if(this.h){const r=p.new&&p.new.colecao?p.new:p.old;if(this.h.opt.filter==='empresa_id=eq.'+r.empresa_id)this.h.fn(p)}}};return c}};
window.supabase={createClient(){return client}};
})();
