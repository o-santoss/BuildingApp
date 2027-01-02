'use strict';
/* ---------- ações ---------- */
const withOrc=(id,fn)=>{const o=clone(S.orcamentos[id]);fn(o);put('orcamentos',o.id,o);render()};
const ACT={
 menu(){document.body.classList.toggle('nav-open')},
 theme(){const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;r.dataset.theme=dark?'light':'dark';try{localStorage.setItem('lpjcdb-theme',r.dataset.theme)}catch(e){}},
 go(d){location.hash='#'+d.h},closeModal,refresh(){render();toast('Painel atualizado.')},
 confirmYes(){const f=mctx&&mctx.confirm;closeModal();if(f){f();render()}},
 formDelete(){const f=mctx&&mctx.onDelete;if(f)askConfirm('Apagar este registo? Esta ação não pode ser desfeita.','Apagar',f)},
 copyTxt(){const t=mctx&&mctx.copy;if(t&&navigator.clipboard)navigator.clipboard.writeText(t).then(()=>toast('Copiado.')).catch(()=>toast('Não foi possível copiar. Selecione o texto e copie à mão.'))},
 newEnt(d){entForm(d.e)},editEnt(d){entForm(d.e,d.id)},
 fEstado(d){ui.estado=d.k;render()},newObra(){if(typeof ehParticipante==='function'&&ehParticipante()){toast('Só o administrador da empresa cria obras.');return}obraForm()},editObra(d){obraForm(d.id)},
 tab(d){ui.tab[d.id]=d.t;render()},pTab(d){ui.precosTab=d.t;render()},
 arquivar(d){const o=S.obras[d.id];put('obras',o.id,Object.assign({},o,{arquivada:!o.arquivada}));render()},
 newOrc(d){const C=cfg(),id=uid();put('orcamentos',id,{id,obraId:d.ob,versao:1,estado:'rascunho',encargos:C.encargos,margem:C.margem,iva:C.iva,capitulos:[],criado:today()});ui.orcSel[d.ob]=id;render()},
 selOrc(d){ui.orcSel[d.ob]=d.id;render()},
 dupOrc(d){const s=S.orcamentos[d.o],n=clone(s);n.id=uid();n.versao=Math.max(...list('orcamentos').filter(o=>o.obraId===s.obraId).map(o=>o.versao))+1;n.estado='rascunho';n.criado=today();delete n.aprovadoEm;delete n.exemplo;put('orcamentos',n.id,n);ui.orcSel[s.obraId]=n.id;render();toast('Versão '+n.versao+' criada como rascunho.')},
 aprovOrc(d){const s=S.orcamentos[d.o],T=orcTotais(s);const vz=orcVazios(s);
  askConfirm((vz?vz+' Quer mesmo avançar assim?\n\n':'')+'Aprovar a versão '+s.versao+' por '+eur(T.venda)+' sem IVA? O valor adjudicado da obra passa a ser este e a versão fica fechada.','Aprovar versão',()=>{const ob=S.obras[s.obraId],old=S.orcamentos[ob.orcAprovadoId];
   if(old&&old.id!==s.id)put('orcamentos',old.id,Object.assign({},old,{estado:'substituido'}));
   put('orcamentos',s.id,Object.assign({},s,{estado:'aprovado',aprovadoEm:today()}));
   put('obras',ob.id,Object.assign({},ob,{orcAprovadoId:s.id,valorAdjudicado:round2(T.venda),estado:['proposta','contacto'].includes(ob.estado)?'adjudicada':ob.estado}))})},
 orcParams(d){const s=S.orcamentos[d.o];openForm({title:'Parâmetros do orçamento',values:s,fields:[{k:'encargos',l:'Encargos de estrutura (%)',t:'number'},{k:'margem',l:'Acréscimo sobre o custo (%)',t:'number',hint:'Soma-se ao custo direto mais os encargos. Não é a margem sobre o preço de venda.'},{k:'iva',l:'IVA (%)',t:'number'}],onSave:v=>{put('orcamentos',s.id,Object.assign({},s,v));if(tutOn()){tut.f.par=1;tutSave()}}})},
 addCap(d){openForm({title:'Novo capítulo',fields:[{k:'nome',l:'Nome do capítulo',req:1,full:1}],onSave:v=>{const o=clone(S.orcamentos[d.o]);o.capitulos.push({id:uid(),nome:v.nome,artigos:[]});put('orcamentos',o.id,o)}})},
 renCap(d){const c=S.orcamentos[d.o].capitulos.find(x=>x.id===d.cap);openForm({title:'Renomear capítulo',values:c,fields:[{k:'nome',l:'Nome do capítulo',req:1,full:1}],onSave:v=>{const o=clone(S.orcamentos[d.o]);o.capitulos.find(x=>x.id===d.cap).nome=v.nome;put('orcamentos',o.id,o)}})},
 delCap(d){askConfirm('Apagar este capítulo e todos os seus artigos?','Apagar capítulo',()=>withOrc(d.o,o=>{o.capitulos=o.capitulos.filter(x=>x.id!==d.cap)}))},
 addArt(d){openArt(d.o,d.cap)},editArt(d){openArt(d.o,d.cap,d.art)},
 addTipo(d){const at=list('artigostipo');if(!at.length){toast('Ainda não há artigos-tipo. Crie um a partir de um artigo.');return}
  openForm({title:'Adicionar artigo-tipo',fields:[{k:'tipo',l:'Artigo-tipo',t:'select',o:at.map(a=>[a.id,a.desig]),full:1},{k:'qtd',l:'Quantidade',t:'number',req:1}],onSave:v=>{const t=S.artigostipo[v.tipo],o=clone(S.orcamentos[d.o]),cap=o.capitulos.find(x=>x.id===d.cap);cap.artigos.push({id:uid(),codigo:t.codigo||'',desig:t.desig,un:t.un||'',qtd:v.qtd,custo:t.custo||'',comp:clone(t.comp||[])});put('orcamentos',o.id,o)}})},
 compAdd(){readArt();const r=S.recursos[$('#a-rec').value];if(!r){toast('Escolha um recurso da lista.');return}artD.a.comp=artD.a.comp||[];artD.a.comp.push({recursoId:r.id,desig:r.designacao,nat:r.natureza||NATS[0],un:r.unidade||'',qtd:1,custo:num(r.custo),quebra:num(r.quebra)});paintArt()},
 compFree(){readArt();artD.a.comp=artD.a.comp||[];artD.a.comp.push({desig:'',nat:NATS[0],un:'',qtd:1,custo:0,quebra:0});paintArt()},
 compDel(d){readArt();artD.a.comp.splice(+d.i,1);paintArt()},
 artSave(){readArt();if(!artD.a.desig){$('#merr').textContent='Preencha a designação do artigo.';return}
  if(num(artD.a.qtd)<0&&!artD.negOk){$('#merr').innerHTML='A quantidade é negativa: este artigo vai <strong>descontar</strong> no total. Se for uma dedução, carregue outra vez em Guardar.';artD.negOk=1;return}
  artToOrc();closeModal();render()},
 artDel(){const d=artD;askConfirm('Apagar este artigo do orçamento?','Apagar artigo',()=>withOrc(d.orcId,o=>{const c=o.capitulos.find(x=>x.id===d.capId);c.artigos=c.artigos.filter(x=>x.id!==d.a.id)}))},
 artTipo(){readArt();const a=artD.a;if(!a.desig){$('#merr').textContent='Preencha a designação do artigo.';return}const id=uid();put('artigostipo',id,{id,codigo:a.codigo,desig:a.desig,un:a.un,custo:a.custo,comp:clone(a.comp||[])});toast('Guardado na base de preços como artigo-tipo.')},
 delTipo(d){askConfirm('Apagar este artigo-tipo? Os orçamentos que já o usaram não são alterados.','Apagar',()=>del('artigostipo',d.id))},
 proposta(d){const o=S.orcamentos[d.o],ob=S.obras[o.obraId],cli=S.clientes[ob.clienteId]||{};mctx={pdf:[o.id,ob.id],lang:cli.idioma==='en'?'en':'pt'};paintProp()},
 pdf(){const[oi,bi]=mctx.pdf,o=S.orcamentos[oi],ob=S.obras[bi],lang=mctx.lang;let b;try{b=buildPdf(o,ob,lang)}catch(e){toast('Não foi possível gerar o PDF.');return}saveFile(fnSafe((lang==='en'?'Quotation-':'Proposta-')+ob.codigo+'-v'+o.versao)+'.pdf',b)},
 newAuto(d){openAuto(d.ob)},editAuto(d){openAuto(d.ob,d.id)},
 autoSave(){readAuto();const au=autoD.au;if(!Object.keys(au.linhas).length&&!Object.keys(au.tma).length){$('#merr').textContent='Indique pelo menos uma quantidade medida neste auto.';return}if(au.estado==='devolvido')au.estado='rascunho';put('autos',au.id,au);closeModal();render()},
 autoSend(d){const a=S.autos[d.id];put('autos',a.id,Object.assign({},a,{estado:'enviado',dataEnvio:today(),motivo:''}));render();toast('Auto enviado. Fica à espera da aprovação do dono de obra.')},
 autoDel(d){askConfirm('Apagar este auto?','Apagar auto',()=>del('autos',d.id))},
 autoAprov(d){const a=S.autos[d.id];if(!a||a.estado!=='enviado'){toast('Só se aprova um auto que foi enviado ao dono de obra.');return}
  if(role!=='dono'&&window.LPJ_PODE_DECIDIR&&!window.LPJ_PODE_DECIDIR(window.LPJ,S.obras[a.obraId],'autos')){toast('Nesta obra, a validação dos autos foi entregue a outra pessoa.');return}
  const ob=S.obras[a.obraId]||{},cli=S.clientes[ob.clienteId]||{},portal=role==='dono';
  openForm({title:'Aprovar auto n.º '+a.numero,saveLabel:'Aprovar',intro:portal?'A aprovação fica registada com o seu nome, a data e a hora.':'Registe quem aprovou o auto. Fica guardado com o seu nome, a data e a hora, e não pode ser alterado nem apagado.',
    values:{ent:'dono',por:portal?cliNome(ob):(cli.contacto||cli.nome||''),dataAprov:today(),meio:'email'},
    fields:portal?[{k:'por',l:'O seu nome',req:1}]:[{k:'ent',l:'Quem aprova',t:'select',o:[['dono','Dono de obra'],['fisc','Fiscalização']]},{k:'por',l:'Nome de quem aprovou',req:1},{k:'dataAprov',l:'Data da aprovação',t:'date',req:1},{k:'meio',l:'Como aprovou',t:'select',o:[['email','Por email'],['papel','Documento assinado'],['reuniao','Em reunião de obra'],['outro','Outro']]},{k:'nota',l:'Nota (opcional)',full:1}],
    validate:v=>!portal&&v.dataAprov>today()?'A data da aprovação não pode ser no futuro.':'',
    onSave:v=>{const ent=portal?'dono':v.ent,dataAprov=portal?today():v.dataAprov,nome=String(v.por).trim();
      const rid=autoDecisao(a,{decisao:'aprovado',entidade:ent,nome,dataAprov,meio:portal?'portal':v.meio,nota:portal?'':String(v.nota||'').trim()});
      const o=Object.assign({},a,{estado:'aprovado',aprovadoPor:nome+(ent==='fisc'?' (fiscalização)':''),aprovadoEntidade:ent,dataAprov,aprovacaoId:rid});if(ehConvidado()){S.autos[a.id]=o;render()}else put('autos',a.id,o)}})},
 autoAnular(d){if(ehConvidado()){toast('Só a empresa pode anular uma aprovação.');return}const a=S.autos[d.id];if(!a||a.estado!=='aprovado'){toast('Só se anula a aprovação de um auto aprovado e ainda não faturado.');return}
  openForm({title:'Anular a aprovação do auto n.º '+a.numero,saveLabel:'Anular aprovação',intro:'O auto volta a ficar à espera de aprovação. A aprovação anterior e esta anulação ficam ambas registadas.',fields:[{k:'motivo',l:'Motivo',t:'textarea',req:1}],
    onSave:v=>{autoDecisao(a,{decisao:'anulado',motivo:String(v.motivo).trim()});const o=Object.assign({},a,{estado:'enviado'});delete o.aprovadoPor;delete o.aprovadoEntidade;delete o.dataAprov;delete o.aprovacaoId;put('autos',a.id,o)}})},
 autoDev(d){const a=S.autos[d.id];if(!a||a.estado!=='enviado'){toast('Só se devolve um auto que foi enviado ao dono de obra.');return}
  if(role!=='dono'&&window.LPJ_PODE_DECIDIR&&!window.LPJ_PODE_DECIDIR(window.LPJ,S.obras[a.obraId],'autos')){toast('Nesta obra, a validação dos autos foi entregue a outra pessoa.');return}
  const ob=S.obras[a.obraId]||{},cli=S.clientes[ob.clienteId]||{},portal=role==='dono';
  openForm({title:'Devolver auto n.º '+a.numero,saveLabel:'Devolver',values:{ent:'dono',por:portal?cliNome(ob):(cli.contacto||cli.nome||'')},
    fields:portal?[{k:'motivo',l:'Motivo da devolução',t:'textarea',req:1}]:[{k:'ent',l:'Quem devolve',t:'select',o:[['dono','Dono de obra'],['fisc','Fiscalização']]},{k:'por',l:'Nome de quem devolveu',req:1},{k:'motivo',l:'Motivo da devolução',t:'textarea',req:1},{k:'prazoCorr',l:'Corrigir até',t:'date',hint:'Prazo para a empresa corrigir e voltar a enviar.'}],
    onSave:v=>{autoDecisao(a,{decisao:'devolvido',entidade:portal?'dono':v.ent,nome:portal?cliNome(ob):String(v.por).trim(),motivo:String(v.motivo).trim(),prazoCorr:v.prazoCorr||''});const o=Object.assign({},a,{estado:'devolvido',motivo:v.motivo,prazoCorr:v.prazoCorr||''});if(ehConvidado()){S.autos[a.id]=o;render()}else put('autos',a.id,o)}})},
 autoReceb(d){const a=S.autos[d.id];openForm({title:'Recebimento do auto n.º '+a.numero,values:{recebido:today()},fields:[{k:'recebido',l:'Recebido em',t:'date',req:1}],onSave:v=>put('autos',a.id,Object.assign({},a,v))})},
 newTma(d){tmaForm(d.ob)},editTma(d){tmaForm(d.ob,d.id)},
 tmaSet(d){const t=S.tma[d.id];put('tma',t.id,Object.assign({},t,{estado:d.s,decididoEm:today()}));render()},
 newCusto(d){custoForm(d.ob)},editCusto(d){custoForm(d.ob,d.id)},newFatura(d){custoForm(d.ob||'',null,1)},
 fatF(d){ui.fatF=d.k;render()},fatPagar(d){const c=S.custos[d.id];openForm({title:'Pagamento de '+(c.tipoDoc||'documento')+' '+(c.numDoc||''),values:{pago:today()},fields:[{k:'pago',l:'Pago em',t:'date',req:1}],intro:'Total com IVA: '+eur(cTotal(c))+'.',onSave:v=>put('custos',c.id,Object.assign({},c,v))})},
 fatRecCsv(){const t=fatRecCsv();saveFile('faturas-recebidas-'+today()+'.csv','\uFEFF'+t,t)},fatEmit(d){fatEmitForm(d.id)},
 anexo(d){if(d.c==='desenhos'&&window.LPJ_abrirDesenho&&S.desenhos[d.id]){window.LPJ_abrirDesenho(S.desenhos[d.id]);return}openAnexo((S[d.c][d.id]||{})[d.k])},anexoForm(d){openAnexo((mctx&&mctx.values||{})[d.k])},
 semana(d){ui.semana=d.n==0?seg(today()):addDays(ui.semana||seg(today()),+d.n);render()},
 newPlano(d){planoForm(null,{data:d.d||today(),obraId:d.ob||''})},editPlano(d){planoForm(d.id)},
 copiarSemana(){const w=ui.semana||seg(today()),src=list('planos').filter(p=>p.data>=addDays(w,-7)&&p.data<w);if(!src.length){toast('A semana anterior não tem planeamento.');return}
  const ja=list('planos').filter(p=>p.data>=w&&p.data<=addDays(w,6)).length;
  askConfirm('Copiar os '+src.length+' planeamentos da semana de '+fdm(addDays(w,-7))+' para esta semana?'+(ja?' Esta semana já tem '+ja+'; os copiados são acrescentados.':''),'Copiar',()=>{src.forEach(p=>{const c=Object.assign({},p,{id:uid(),data:addDays(p.data,7)});delete c.exemplo;put('planos',c.id,c)});toast(src.length+' planeamentos copiados.')})},
 presTab(d){ui.presTab=d.t;render()},presDia(d){ui.presData=d.n==0?today():addDays(ui.presData||today(),+d.n);render()},
 presTodos(d){const hoje=today();let n=0;planosDia(d.d).filter(p=>p.obraId===d.ob).forEach(p=>(p.trabalhadores||[]).forEach(t=>{const id=presId(d.d,t);if(!S.trabalhadores[t]||S.presencas[id])return;put('presencas',id,{id,data:d.d,trabalhadorId:t,obraId:p.obraId,estado:'presente',entrada:p.entrada||'',saida:d.d<hoje?(p.saida||''):'',pausa:num(p.pausa)});n++}));render();toast(n?n+' presença(s) registada(s).':'Todos os planeados já têm registo.')},
 presAdd(d){presAddForm(d.d,d.ob)},
 mapaTipo(d){ui.mapa=Object.assign(ui.mapa||{ref:today()},{tipo:d.t});render()},
 mapaNav(d){const m=ui.mapa||(ui.mapa={tipo:'semana',ref:today()});if(d.n==0)m.ref=today();else if(m.tipo==='mes'){const x=new Date(m.ref.slice(0,8)+'15T12:00:00');x.setMonth(x.getMonth()+(+d.n));m.ref=x.getFullYear()+'-'+pad(x.getMonth()+1)+'-15'}else m.ref=addDays(seg(m.ref),7*(+d.n));render()},
 verMapaObra(d){ui.presTab='mapa';ui.presObra=d.ob;ui.mapa={tipo:'mes',ref:today()};location.hash='#presencas'},
 presCsv(){const{de,ate}=periodo(),t=presCsvTxt();saveFile('presencas-'+de+'-a-'+ate+'.csv','\uFEFF'+t,t)},
 presLancar(d){const it=custoMO(d.ob,d.de,d.ate),tot=round2(sum(it,x=>x[1].custo)),ob=S.obras[d.ob];if(!it.length){toast('Não há presenças por lançar nesta obra.');return}
  askConfirm('Lançar '+eur(tot)+' de mão de obra ('+it.length+' presenças de '+fdate(d.de)+' a '+fdate(d.ate)+') nos custos da obra '+ob.codigo+'? Esses registos ficam fechados.','Lançar nos custos',()=>{const id=uid(),fimMes=(()=>{const x=new Date(d.ate.slice(0,8)+'01T12:00:00');x.setMonth(x.getMonth()+1);x.setDate(0);return d.ate.slice(0,8)+pad(x.getDate())})();
   put('custos',id,{id,obraId:d.ob,data:d.ate>today()?today():d.ate,desc:'Mão de obra própria: presenças de '+fdm(d.de)+' a '+fdm(d.ate),entidade:'Pessoal próprio',artigoId:'',valor:tot,pagPrev:fimMes,origem:'presencas',de:d.de,ate:d.ate});
   it.forEach(([p])=>put('presencas',p.id,Object.assign({},p,{lancado:id})));toast('Custo lançado na obra '+ob.codigo+'.')})},
 fatExport(d){const cand=d.id==='*'?list('autos').filter(a=>a.estado==='aprovado'):[S.autos[d.id]].filter(a=>a&&a.estado==='aprovado'),as=cand.filter(autoTemAprovacao),fora=cand.length-as.length;
  if(!as.length){toast(fora?'Nenhum auto tem a aprovação do dono de obra ou da fiscalização registada.':'Não há autos aprovados por faturar.');return}
  const csv=fatCsv(as);as.forEach(a=>put('autos',a.id,Object.assign({},a,{estado:'faturado',exportadoEm:today()})));render();saveFile('faturacao-'+today()+'.csv','﻿'+csv,csv);
  if(fora)toast(fora+(fora===1?' auto ficou':' autos ficaram')+' de fora por não ter a aprovação registada.')},
 backup(){const t=JSON.stringify({app:'lpj-construction-desk',versao:1,data:today(),dados:Object.fromEntries(COLS.map(c=>[c,S[c]]))});saveFile('lpj-construction-desk-'+today()+'.json',t,t)},
 csvEnt(d){const E=ENT[d.e],adm=role==='prop'||role==='admin',cs=E.campos.filter(f=>f.t!=='head'&&(!f.sens||adm)),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',nm=id=>(S.trabalhadores[id]||{}).nome||'';
  const val=(f,r)=>{const v=r[f.k];return f.t==='check'?(v===false?'Não':'Sim'):f.t==='refs'?(v||[]).map(nm).join(', '):f.k==='chefe'?nm(v):f.t==='number'&&!blank(v)?String(v).replace('.',','):v};
  const csv=[cs.map(f=>q(f.l)).join(';')].concat(list(d.e).sort((a,b)=>String(a[E.nk]||'').localeCompare(String(b[E.nk]||''),'pt')).map(r=>cs.map(f=>q(val(f,r))).join(';'))).join('\r\n');saveFile(d.e+'-'+today()+'.csv','\uFEFF'+csv,csv)},
 pdExport(d){const r=S[d.e][d.id],t=JSON.stringify(d.e==='trabalhadores'?{ficha:r,presencas:list('presencas').filter(p=>p.trabalhadorId===d.id),planeamento:list('planos').filter(p=>(p.trabalhadores||[]).includes(d.id)).map(p=>({data:p.data,obra:(S.obras[p.obraId]||{}).codigo,entrada:p.entrada,saida:p.saida}))}:r,null,2);saveFile('dados-'+d.e+'-'+d.id+'.json',t,t)},
 pdErase(d){askConfirm('Apagar os dados pessoais deste registo? O nome e os contactos são removidos e o registo fica inativo. Os custos e os autos já lançados mantêm-se.','Apagar dados pessoais',()=>{const r=Object.assign({},S[d.e][d.id]);['numero','telefone','nif','niss','docId','email','contacto','morada','cp','denominacao','notas'].forEach(k=>{if(k in r)r[k]=''});r.nome=(d.e==='clientes'?'Cliente':'Trabalhador')+' removido';r.ativo=false;r.anonimizado=today();delete r.exemplo;put(d.e,r.id,r)})},
 rgpdOk(){rgpdSeen=true;try{localStorage.setItem('lpjcdb-rgpd','1')}catch(e){}$('#rgpd').hidden=true},
 fatAgain(d){const csv=fatCsv([S.autos[d.id]]);saveFile('faturacao-auto-'+S.autos[d.id].numero+'.csv','﻿'+csv,csv)},
 saveDefs(d){const C=Object.assign({},S.config.empresa||{}),v=k=>{const e=$('#d-'+k);return e?e.value:undefined};
  ['nome','denominacao','nif','cae','alvara','email','telefone','morada','cp','localidade','iban'].forEach(k=>{if(v(k)!==undefined)C[k]=v(k).trim()});
  // Limites: percentagens entre 0 e 100; meses e dias inteiros.
  const LIM={iva:[0,100,'O IVA'],encargos:[0,100,'Os encargos de estrutura'],margem:[0,100,'A margem alvo'],retencao:[0,100,'A retenção'],garantia:[0,600,'A garantia',1],alertaDesvio:[0,100,'O alerta de custo'],alertaMargem:[0,100,'A margem mínima'],alertaAuto:[1,365,'O alerta do auto',1]};
  for(const[k,[mn,mx,nm,int]]of Object.entries(LIM)){const t=v(k);if(t===undefined)continue;const n=num(t);
    if(String(t).trim()===''||n<mn||n>mx||(int&&!Number.isInteger(n))){const e=$('#d-'+k);if(d&&d.sair)closeModal();const sx=e&&e.closest('.adm-sec[hidden]');if(sx)ACT.defsSep({k:sx.dataset.sep});if(e){e.focus();e.setAttribute('aria-invalid','true')}toast(nm+(int?' tem de ser um número inteiro entre ':' tem de estar entre ')+mn+' e '+mx+'.');return}C[k]=n}
  const at=$('#a-atividade');if(at)C.atividade=at.value;
  put('config','empresa',C);ui.defsSujo=false;toast('Alterações guardadas.');if(d&&d.sair&&ui.defsDestino){closeModal();location.hash=ui.defsDestino}else render()},
 defsDescartar(d){ui.defsSujo=false;if(d&&d.sair&&ui.defsDestino){closeModal();location.hash=ui.defsDestino}else{render();toast('Alterações descartadas.')}},
 resCol(d){ui.resOff=ui.resOff||{};ui.resOff[d.g]=!ui.resOff[d.g];render()},
 logoDel(){const C=Object.assign({},S.config.empresa||{});delete C.logo;put('config','empresa',C);render()},
 loadEx(){if(mode==='cloud'){toast('As contas reais não aceitam dados de exemplo.');return}askConfirm('Carregar os dados de exemplo? São acrescentados aos seus registos, marcados com "(exemplo)", e pode apagá-los depois em Definições.','Carregar exemplos',()=>{const E=exemplos();COLS.forEach(c=>{if(c!=='config')Object.values(E[c]||{}).forEach(r=>put(c,r.id,r))});if(!(S.config.empresa||{}).nome)put('config','empresa',Object.assign({},S.config.empresa||{},{nome:E.config.empresa.nome,denominacao:E.config.empresa.denominacao,localidade:E.config.empresa.localidade}));location.hash='#painel';toast('Dados de exemplo carregados.')})},
 clearEx(){if(mode==='cloud')return;askConfirm('Apagar todos os registos de exemplo? Os seus próprios registos mantêm-se.','Apagar exemplos',()=>{COLS.forEach(c=>{if(c!=='config')list(c).filter(r=>r.exemplo).forEach(r=>del(c,r.id))});const e=S.config.empresa;if(e&&e.nome==='Construções Exemplo, Lda'){const n=Object.assign({},e);['nome','denominacao','localidade'].forEach(k=>delete n[k]);put('config','empresa',n)}location.hash='#painel';toast('Dados de exemplo apagados.')})},
 tutStart(){tutStart()},tutResume(){tutResume()},tutGo(d){location.hash='#'+d.h},
 tutSkip(){askConfirm('Saltar o tutorial? Pode retomá-lo quando quiser em Conta › Ajuda.','Saltar tutorial',()=>{tut.st='saltado';tutSave();tutPaint();toast('Tutorial saltado. Pode retomá-lo em Conta › Ajuda.')})},
 tutSkipNow(){tut={v:2,st:'saltado',i:0,max:0,f:{},obra:'',m:-1};tutSave();closeModal();toast('Pode começar o tutorial quando quiser, em Conta › Ajuda.')},
 tutMin(){tut.min=!tut.min;tutSave();tutPaint()},
 tutPrev(){if(tut.i>0){tut.i--;tutSave();tutView()}},tutNext(){if(tut.i<tut.max){tut.i++;tutSave();tutView()}},tutCur(){tut.i=tut.max;tutSave();tutPaint(true)},
 tutAck(){const st=tutStep();if(st&&st.k){tut.f[st.k]=1;tutSave();tutTick()}},
 undo(){doUndo()},
 parcPlano(d){parcPlanoForm(d.ob)},newParc(d){parcForm(d.ob)},editParc(d){parcForm(d.ob,d.id)},parcFat(d){parcFatForm(d.id)},parcPagar(d){parcPagarForm(d.id)},
 newCom(d){comForm(d.ob)},editCom(d){comForm(d.ob,d.id)},
 avReag(d){avReagForm(d.k,d.id)},avPago(d){avPagoForm(d.k,d.id)},
 pedido(d){openPedido(d.ob)},
 pedCopy(){const t=pedTexto(),fb=()=>{mctx={copy:t};showModal(`<div class="mh"><h2>Texto do pedido</h2><button type="button" class="x" data-act="closeModal" aria-label="Fechar">×</button></div><div class="mb"><p style="margin-top:0">Selecione o texto e copie-o para o email.</p><textarea rows="12" readonly>${esc(t)}</textarea></div><div class="mf"><span class="sp"></span>${btn('Fechar','closeModal')}</div>`,1)};
  if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>toast('Texto copiado. Cole-o no email para o cliente.')).catch(fb);else fb()},
 pedPdf(){let b;try{b=pedPdfBlob()}catch(e){toast('Não foi possível gerar o PDF.');return}const ob=S.obras[pedD.ob];saveFile(fnSafe((pedD.lang==='en'?'Payment-request-':'Pedido-de-pagamento-')+ob.codigo+'-'+today())+'.pdf',b)},
 artCot(){if(artD)openAnexo(artD.a.cotacao)},
 exportObra(d){exportModal(d.id)},
 xlsObra(d){const ob=S.obras[d.id];let b;try{b=xlsxBytes(obraSheets(ob))}catch(e){toast('Não foi possível gerar o Excel.');return}saveFile(fnSafe('Obra-'+ob.codigo+'-'+today())+'.xlsx',new Blob([b],{type:XMIME}))},
 pdfObra(d){const ob=S.obras[d.id];let b;try{b=obraPdfBlob(ob)}catch(e){toast('Não foi possível gerar o PDF.');return}saveFile(fnSafe('Situacao-'+ob.codigo+'-'+today())+'.pdf',b)},
 zipObra(d){zipObra(S.obras[d.id]).catch(()=>toast('Não foi possível preparar o ZIP.'))},
 newProj(){projForm(null)},newProjObra(d){const o=S.obras[d.ob]||{};projForm(null,{obraId:d.ob,nome:o.designacao||'',clienteId:o.clienteId||''})},editProj(d){projForm(d.id)},pTabSel(d){ui.ptab=ui.ptab||{};ui.ptab[d.id]=d.t;render()},
 projObra(d){const p=S.projetos[d.id],obs=[['','— Sem obra —']].concat(list('obras').filter(o=>!o.arquivada||o.id===p.obraId).map(o=>[o.id,o.codigo+' · '+o.designacao]));openForm({title:'Obra ligada ao projeto',values:{obraId:p.obraId||''},fields:[{k:'obraId',l:'Obra',t:'select',o:obs}],onSave:v=>put('projetos',p.id,Object.assign({},p,{obraId:v.obraId}))})},
 projCriaObra(d){obraDoProjeto(d.id)},
 newFase(d){faseForm(d.p)},editFase(d){const f=S.fases[d.id];faseForm(f.projetoId,f.id)},
 faseModelo(d){const p=S.projetos[d.p];openForm({title:'Fases de execução (modelo)',values:{base:p.valor||''},intro:'Acrescenta as fases 4 a 8 do projeto de execução, em percentagem do valor que indicar. As percentagens e o valor podem ser mudados depois em cada fase.',fields:[{k:'base',l:'Valor do projeto de execução, sem IVA (€)',t:'number',req:1,hint:FASES_EXE.map(f=>f[0]+' — '+f[1]+' %').join(' · ')}],validate:v=>num(v.base)>0?'':'Indique o valor.',onSave:v=>{const n0=projFases(p).length;FASES_EXE.forEach(([nome,pc],i)=>{const id=uid();put('fases',id,{id,projetoId:p.id,grupo:'exe',nome,valor:round2(num(v.base)*pc/100),nota:pc+' % de '+eur(num(v.base)),estado:'prevista',ordem:n0+i+1})});toast('Fases de execução acrescentadas.')}})},
 faseAcomp(d){const p=S.projetos[d.p];faseForm(p.id,null,{grupo:'acomp',nome:'Acompanhamento de obra',pct:7,nota:'Percentagem do valor da obra, sem IVA'})},
 faseFat(d){const f=S.fases[d.id];openForm({title:'Faturar: '+f.nome,values:{faturaNum:'',dataFatura:today()},fields:[{k:'faturaNum',l:'N.º da fatura'},{k:'dataFatura',l:'Data da fatura',t:'date',req:1}],onSave:v=>put('fases',f.id,Object.assign({},f,v,{estado:'faturada',valorFixado:faseValor(f)}))})},
 faseRec(d){const f=S.fases[d.id];openForm({title:'Recebida: '+f.nome,values:{dataRecebido:today(),faturaNum:f.faturaNum||''},fields:[{k:'dataRecebido',l:'Recebida em',t:'date',req:1},{k:'faturaNum',l:'N.º da fatura ou recibo'}],onSave:v=>put('fases',f.id,Object.assign({},f,v,{estado:'recebida',valorFixado:blank(f.valorFixado)?faseValor(f):f.valorFixado,dataFatura:f.dataFatura||v.dataRecebido}))})},
 newParte(d){parteForm(d.f)},editParte(d){parteForm(null,d.id)},
 projXlsx(){let b;try{b=xlsxBytes(projSheets())}catch(e){toast('Não foi possível gerar o Excel.');return}saveFile('Honorarios-'+today()+'.xlsx',new Blob([b],{type:XMIME}))},
 newDesp(){despForm(null)},editDesp(d){despForm(d.id)},
 despXlsx(){let b;try{b=xlsxBytes(despSheets())}catch(e){toast('Não foi possível gerar o Excel.');return}saveFile('Despesas-'+(ui.dAno||today().slice(0,4))+'.xlsx',new Blob([b],{type:XMIME}))},
 estadoXlsx(){let b;try{b=xlsxBytes(estadoSheets())}catch(e){toast('Não foi possível gerar o Excel.');return}saveFile('Contas-com-o-Estado-'+(ui.eAno||today().slice(0,4))+'.xlsx',new Blob([b],{type:XMIME}))},
 licOpen(d){ui.ptab=ui.ptab||{};ui.ptab[d.id]='lic';location.hash='#projeto-'+d.id},licEdit(d){licForm(d.id)},
 docOpen(d){docEditor(S.projetos[d.p],d.t)},docGen(d){docGen(d.p,d.t)},
 docClose(){closeModal();render()},
 docSaveBtn(){const c=mctx&&mctx.doc;if(!c)return;const p=S.projetos[c.p];docSave(c.p,c.t,$('#doc-txt').value,DOCS.find(x=>x[0]===c.t)[1]);toast('Documento guardado.');closeModal();render()},
 docCopy(){const t=$('#doc-txt').value;try{navigator.clipboard.writeText(t).then(()=>toast('Texto copiado.'),()=>{$('#doc-txt').select();toast('Selecionei o texto: copie com Ctrl+C.')})}catch(e){$('#doc-txt').select();toast('Selecionei o texto: copie com Ctrl+C.')}},
 docWord(){const c=mctx&&mctx.doc;if(!c)return;const p=S.projetos[c.p],nm=DOCS.find(x=>x[0]===c.t)[1];let b;try{b=docxBlob($('#doc-txt').value)}catch(e){toast('Não foi possível gerar o Word.');return}saveFile(fnSafe(nm+' - '+p.nome)+'.docx',b)},
 docVer(d){const c=mctx&&mctx.doc;if(!c)return;const doc=list('docs').find(x=>x.projetoId===c.p&&x.tipo===c.t),v=doc&&(doc.versoes||[])[num(d.i)];if(v){$('#doc-txt').value=v.texto||'';toast('Versão anterior carregada no editor. Carregue em Guardar para a repor.')}},
 // separadores da Administração: só mostra e esconde (sem render), para não perder o que ainda não foi guardado
 defsSep(d){ui.defsSep=d.k;{const dc=document.getElementById('defs-dica');if(dc)dc.hidden=d.k!=='empresa'}document.querySelectorAll('.adm-sec').forEach(x=>{x.hidden=x.dataset.sep!==d.k});document.querySelectorAll('.adm-sep').forEach(x=>{const on=x.dataset.k===d.k;x.classList.toggle('on',on);x.setAttribute('aria-selected',String(on))});const v=$('#view');if(v)v.scrollTop=0},
 saveAtiv(){const C=Object.assign({},S.config.empresa||{}),el=k=>$('#a-'+k);['atividade','regime','irsBase'].forEach(k=>{if(el(k))C[k]=el(k).value});if(el('ssAjuste'))C.ssAjuste=num(el('ssAjuste').value)||1;['irsTaxa','irsJovem','irsJovemLim','ircTaxa'].forEach(k=>{if(el(k))C[k]=el(k).value===''?'':num(el(k).value)});put('config','empresa',C);render();toast(el('regime')?'Regime e taxas guardados.':'Atividade guardada.')},irRegime(){const c=$('#regime-taxas');if(c){c.scrollIntoView({behavior:'smooth',block:'start'});const s=$('#a-regime');if(s)s.focus({preventScroll:true})}},
 obMsgs(d){ui.tab[d.id]=(window.LPJ_MENU_OBRA?'mensagens':'cliente');ui.ctab=ui.ctab||{};ui.ctab[d.id]='msgs';ui.mCanal='cliente';location.hash='#obra-'+d.id},
 entrar(d){setPerfil(d.k)},
 loginTab(d){ui.loginTab=d.t;cloudMsg='';render()},
 async contaRegistadaOk(){contaRegistadaFim();const s=await sb.auth.getSession();if(s.data.session)await cloudEntrar(s.data.session.user);else render()},
 convResp:async d=>{const r=await sb.rpc('responder_convite_projeto',{p_id:d.id,p_aceitar:!!d.v});if(r.error){toast(r.error.message);return}const c=convProj.find(x=>x.id===d.id);if(d.v&&c&&c.empresa_id){try{localStorage.setItem('lpjcd-empresa',c.empresa_id)}catch(e){}location.hash='#obra-'+c.ref}
   toast(d.v?'Convite aceite. A abrir o projeto…':'Convite recusado.');setTimeout(()=>location.reload(),d.v?700:400)},
 ctTipo(d){ui.ctTipo=d.v;render();setTimeout(()=>{const i=$('#lg-empId')||$('#lg-nome');if(i)i.focus()},0)},
 ctSubs(d){ui.ctSubs=!!d.v;cloudMsg='';render();if(d.v)setTimeout(()=>{const i=$('#lg-empId');if(i)i.focus()},0)},
 ctCopiar(){const e=eu&&eu.email;if(e&&navigator.clipboard)navigator.clipboard.writeText(e).then(()=>toast('Email copiado.')).catch(()=>toast('Não foi possível copiar. Selecione o email e copie à mão.'))},
 ctRever(){location.reload()},
 verPass(d,el){const i=$('#lg-p'),b=el||document.querySelector('.ac-olho');if(!i)return;const v=i.type==='password';i.type=v?'text':'password';if(b){b.textContent=v?'Esconder':'Mostrar';b.setAttribute('aria-pressed',String(v));b.setAttribute('aria-label',v?'Esconder a palavra-passe':'Mostrar a palavra-passe')}},
 async reenviarConf(){const e=ui.reenviar;if(!e||!sb)return;const r=await sb.auth.resend({type:'signup',email:e,options:{emailRedirectTo:VOLTA_REGISTO()}});cloudMsg=r.error?(/rate|seconds|too many/i.test(r.error.message)?'Já pedimos um email há pouco. Espere um minuto e tente de novo.':r.error.message):'Enviámos de novo o email de confirmação para '+e+'. Veja também no spam.';render()},
 async loginReset(){const e=($('#lg-e')||{}).value;if(!e){cloudMsg='Escreva primeiro o seu email.';render();return}ui.loginEmail=e;const r=await sb.auth.resetPasswordForEmail(e.trim(),{redirectTo:location.origin+location.pathname});cloudMsg=r.error?r.error.message:'Enviámos um email para criar uma nova palavra-passe.';render()},
 async sair(x){if(filaN&&!(x&&x.forca)){await filaEnviar();if(filaN){askConfirm('Há '+filaN+' registo(s) deste aparelho ainda por enviar (sem rede). Se sair agora, perdem-se. Sair mesmo assim?','Sair e perder',()=>ACT.sair({forca:1}));return}}await filaLimpar();closeModal();try{await sb.rpc('registar_acesso',{p_empresa:empId,p_evento:'saida'})}catch(e){}try{localStorage.removeItem('lpjcd-ver')}catch(e){}await sb.auth.signOut();location.hash='';location.reload()},
 async meusDados(){const r=await sb.rpc('os_meus_dados');if(r.error){toast(r.error.message);return}saveFile('os-meus-dados-'+today()+'.json',new Blob([JSON.stringify(r.data,null,2)],{type:'application/json'}));toast('Ficheiro com os seus dados descarregado.')},
 // Apagar a conta (18/12/2026): pede a palavra-passe e avisa que os dados se perdem. Se a palavra-passe estiver errada, a janela volta a abrir com o erro.
 apagarConta(){let pw='';openForm({title:'Apagar a minha conta',saveLabel:'Apagar a conta para sempre',introHtml:'<div class="ac-msg" role="alert" style="margin:0 0 12px"><strong>Atenção: os seus dados vão ser perdidos.</strong> A sua conta, o acesso às empresas e os seus dados pessoais são apagados e o seu nome sai do histórico. Não é possível desfazer nem recuperar.</div><p style="margin-top:0">Os registos das obras ficam na empresa. Os vistos que deu em desenhos e as aprovações de autos que registou ficam guardados com o seu nome, a data e a hora, como prova de obra.</p>',fields:[{k:'pass',l:'Escreva a sua palavra-passe para confirmar',t:'password',req:1,full:1,hint:'Não sabe a palavra-passe? Saia da conta e use «Esqueci-me da palavra-passe».'}],validate:()=>{pw=$('#f-pass').value;return''},onSave:async()=>{const c=await sb.auth.signInWithPassword({email:eu.email,password:pw});if(c.error){ACT.apagarConta();const m=$('#merr');if(m)m.textContent=/invalid|credentials/i.test(c.error.message)?'A palavra-passe não está certa.':/rate|too many/i.test(c.error.message)?'Muitas tentativas seguidas. Espere um pouco e tente de novo.':'Não foi possível confirmar a palavra-passe ('+c.error.message+').';return}const r=await sb.rpc('apagar_minha_conta');if(r.error){toast(r.error.message);return}try{localStorage.removeItem('lpjcd-ver');localStorage.removeItem('lpjcd-empresa')}catch(e){}await sb.auth.signOut();location.hash='';location.reload()}})},
 acessosUpd(){acessosD=null;render()},
 // Admin › Pessoas › Criar conta (17/12/2026), como no Office 365: o administrador cria a conta do colega e o colega
 // recebe um email para escolher a palavra-passe (função criar-conta no Supabase). Os convites para um projeto fazem-se dentro do projeto.
 convidar(){openForm({title:'Criar a conta de um colega',saveLabel:'Criar conta',values:{adm:false},intro:'O colega recebe um email para escolher a palavra-passe. Quando entrar, fica nesta empresa e vê os projetos onde o puser. O papel (arquiteto, encarregado…) escolhe-se em cada projeto, em «Pessoas e convites».',fields:[{k:'nome',l:'Nome',req:1},{k:'email',l:'Email',t:'email',req:1},{k:'adm',l:'Também administrador (gere a empresa, cria projetos e contas)',t:'check'}],onSave:async v=>{const email=v.email.trim().toLowerCase();
   let r=null;try{r=await sb.functions.invoke('criar-conta',{body:{empresa_id:empId,email,nome:v.nome||null,perfil:'construtor',admin:!!v.adm,voltar:VOLTA_REGISTO()}})}catch(e){r={error:e}}
   const st=r&&r.error&&r.error.context&&r.error.context.status;
   if(r&&!r.error&&r.data&&r.data.ok)toast(r.data.jaTinhaConta?email+' já tinha conta: ao entrar, fica nesta empresa.':'Conta criada. Enviámos um email a '+email+' para escolher a palavra-passe.');
   else if(r&&r.error&&(!st||st===404)){const c=await sb.from('convites').insert({empresa_id:empId,email,nome:v.nome||null,perfil:'construtor',papel:v.adm?'admin':'membro'});if(c.error)toast(/duplicate|unique/.test(c.error.message)?'Já existe um acesso pendente para este email.':c.error.message);else toast('Acesso registado para '+email+'. O envio automático do email ainda não está ligado: envie-lhe o endereço da aplicação.')}
   else{let m='';try{m=(await r.error.context.json()).erro}catch(e){}toast(m||'Não foi possível criar a conta.')}
   usersLoad()}})},
 async userAdmin(d){const r=await sb.from('membros').update({papel:d.a}).match({empresa_id:empId,user_id:d.u});if(r.error)toast(r.error.message);usersLoad()},
 userDel(d){askConfirm('Remover esta pessoa da empresa? Deixa de ter acesso aos dados.','Remover',async()=>{const r=await sb.from('membros').delete().match({empresa_id:empId,user_id:d.u});if(r.error)toast(r.error.message);usersLoad()})},
 async convDel(d){const r=await sb.from('convites').delete().eq('id',d.id);if(r.error)toast(r.error.message);usersLoad()},entrarCli(){const c=$('#e-cli');setPerfil('cliente',c&&c.value)},
 trocarPerfil(){if(mode==='cloud'){location.hash='#perfil';return}perfil=null;try{localStorage.removeItem('lpjcdb-perfil')}catch(e){}closeModal();render()},
 pSec(d){ui.pSec=d.s;ui.pMais=false;ui.pPed='';ui.pArq=false;render();try{window.scrollTo(0,0)}catch(e){}},pMais(){ui.pMais=!ui.pMais;render()},
 pFoto(d){openAnexo((S.fotos[d.id]||{}).anexo)},
 pOpen(d){if(d.t==='pedido'){ui.pSec='orcs';ui.pPed=d.id;ui.pArq=false;render()}else pEscolhaView(d.id)},
 pPedBack(){ui.pPed='';ui.pArq=false;render()},pArq(){ui.pArq=!ui.pArq;render()},
 pAprovar(d){pAprovar(d.t,d.id)},pRejeitar(d){pRejeitar(d.t,d.id)},pInfo(d){pInfo(d.t,d.id)},pEscolher(d){pEscolher(d.id)},
 escOp(d){const e=S.escolhas[d.id],ob=S.obras[e.obraId],i=num(d.i),o=e.opcoes[i];askConfirm('Escolher "'+o.nome+'"?'+(num(o.dif)?' Diferença de preço: '+eur(num(o.dif)*(1+obraIva(ob)/100))+' com IVA.':''),'Escolher',()=>{let tmaId='';if(num(o.dif)>0){tmaId=uid();put('tma',tmaId,{id:tmaId,obraId:ob.id,data:today(),desig:e.titulo+' — '+o.nome,descricao:'Diferença de preço da opção escolhida pelo dono de obra.',valor:round2(num(o.dif)),estado:'confirmar',escolhaId:e.id})}put('escolhas',e.id,regDec(e,ob,{estado:'aprovado',escolha:i,tmaId}));toast(P10.pt.escolhaFeita)})},
 fotoZip(d){const ob=S.obras[d.ob],fs=fotosOb(ob,role==='dono').filter(f=>seg(f.data||today())===d.w&&(!d.z||f.zona===d.z));zipAx(fs.map((f,i)=>({a:f.anexo,n:(f.data||'')+'-'+(i+1)+(f.zona?'-'+f.zona:'')})),fnSafe('Fotos-'+ob.codigo+'-'+d.w)+'.zip')},
 docsZip(d){const ob=S.obras[d.ob],ds=byOb('documentos',ob).filter(x=>x.visivel!==false&&['Garantias','Manual da casa','Outros'].includes(x.pasta));zipAx(ds.map(x=>({a:x.anexo,n:x.pasta+'-'+x.titulo})),fnSafe('Pacote-final-'+ob.codigo)+'.zip')},
 ataPdf(d){ataPdf(d.id,d.lang)},
 async msgSend(d){const ob=S.obras[d.ob],t=($('#msg-txt').value||'').trim(),f=ui.msgFile;if(!t&&!f){toast('Escreva a mensagem.');return}
  const autor=d.lado==='cliente'?cliNome(ob):(($('#msg-autor')||{}).value||cfg().nome||'Equipa');ui.msgAutor=autor;const lig=ui.msgLig&&ui.msgLig.ob===ob.id?{c:ui.msgLig.c,id:ui.msgLig.id,label:ui.msgLig.label}:null;
  const id=msgAdd(ob,{canal:d.canal,lado:d.lado,autor,texto:t,lig});ui.msgFile=null;ui.msgLig=null;render();
  if(f){try{toast('A carregar o anexo…');const a=await storeFile(f);put('mensagens',id,Object.assign({},S.mensagens[id],{anexo:a}));render()}catch(e){toast(anexoErr(e))}}},
 msgLigX(){ui.msgLig=null;render()},
 msgResp(d){const m=S.mensagens[d.id];ui.msgLig=Object.assign({ob:m.obraId},m.lig);render();const t=$('#msg-txt');if(t)t.focus()},
 msgGo(d){const m=S.mensagens[d.id];if(!m||!m.lig)return;const c=m.lig.c,id=m.lig.id;
  if(c==='desenhos'&&role!=='dono'&&window.LPJ_ABRIR_FOLHA&&window.LPJ_ABRIR_FOLHA(id))return;
  if(role==='dono'){if(c==='pedidos'){ui.pSec='orcs';ui.pPed=id}else if(c==='escolhas'){pEscolhaView(id);return}else ui.pSec={desenhos:'des',fotos:'fotos',autos:'contas',atas:'atas',tma:'aprov',prazos:'atas'}[c]||'inicio';render();return}
  ui.tab[m.obraId]={autos:'autos',tma:'tma'}[c]||'cliente';ui.ctab=ui.ctab||{};ui.ctab[m.obraId]={pedidos:'orcs',desenhos:'des',fotos:'fotos',atas:'atas',prazos:'atas',escolhas:'esc'}[c]||'msgs';location.hash='#obra-'+m.obraId;render()},
 mCanal(d){ui.mCanal=d.c;render()},cTab(d){ui.ctab=ui.ctab||{};ui.ctab[d.id]=d.t;render()},
 verCli(d){const ob=S.obras[d.id];ui.vistaCli={perfil,role,obra:ob.id,tab:ui.tab[ob.id]||'cliente',ctab:(ui.ctab||{})[ob.id]||''};perfil='cliente';try{localStorage.setItem('lpjcdb-perfil','cliente')}catch(e){}role='dono';ui.portalCliente=ob.clienteId;ui.portalLang='';ui.pObra=ob.id;ui.pSec='inicio';ui.pPed='';const r=$('#role');if(r)r.value='dono';location.hash='#painel';render();toast('Está a ver a obra como o cliente a vê. Para voltar, carregue em «Sair da pré-visualização», no topo.')},
 sairVistaCli(){const v=ui.vistaCli;if(!v)return;ui.vistaCli=null;perfil=v.perfil;role=v.role;try{localStorage.setItem('lpjcdb-perfil',perfil);localStorage.setItem('lpjcdb-role',role)}catch(e){}const r=$('#role');if(r)r.value=role;ui.pObra='';ui.tab[v.obra]=v.tab;if(v.ctab){ui.ctab=ui.ctab||{};ui.ctab[v.obra]=v.ctab}const h='#obra-'+v.obra;if(location.hash===h)render();else location.hash=h},
 cliCfg(d){const ob=S.obras[d.id];openForm({title:'Área do cliente: equipa e avanço',values:{portalEquipa:ob.portalEquipa||'',avancoFisico:blank(ob.avancoFisico)?'':ob.avancoFisico},fields:[{k:'portalEquipa',l:'Quem fala com o cliente (separado por vírgulas)',full:1,ph:'ex.: Arq.ª Tânia, Eng. Rui, Pedro (encarregado)'},{k:'avancoFisico',l:'Avanço da obra que o cliente vê (%)',t:'number',hint:'Vazio: usa o avanço financeiro (certificado).'}],onSave:v=>put('obras',ob.id,Object.assign({},S.obras[ob.id],{portalEquipa:v.portalEquipa,avancoFisico:v.avancoFisico===''?'':num(v.avancoFisico)}))})},
 editFoto(d){fotoForm(d.id)},
 newDes(d){desForm(d.ob)},editDes(d){desForm(null,d.id)},newAta(d){ataForm(d.ob)},editAta(d){ataForm(null,d.id)},newEtp(d){etpForm(d.ob)},editEtp(d){etpForm(null,d.id)},newPrazo(d){prazoForm(d.ob)},
 newDoc(d){docCForm(d.ob)},editDocC(d){docCForm(null,d.id)},newPed(d){pedForm(d.ob)},editPed(d){pedForm(null,d.id)},newPrp(d){prpForm(d.p)},editPrp(d){prpForm(null,d.id)},
 pedEnviar(d){const p=S.pedidos[d.id],ob=S.obras[p.obraId],ps=propsPed(p);askConfirm('Enviar "'+p.nome+'" ao cliente, com '+ps.length+' orçamento(s)? A comparação fica guardada tal como ele a vai ver.','Enviar',()=>{ps.forEach(x=>put('propostas',x.id,Object.assign({},x,{estado:'decidir'})));put('pedidos',p.id,Object.assign({},p,{estado:'decidir',enviadoEm:nowIso(),enviadoPor:cfg().nome||'Equipa',snap:{em:nowIso(),resumo:p.comparacao||'',recom:p.recomendacao||'',props:ps.map(x=>Object.assign(propSnap(x,ob),{estado:'decidir'}))}}))})},
 pedVolta(d){const p=S.pedidos[d.id];propsPed(p).forEach(x=>{if(x.estado==='decidir')put('propostas',x.id,Object.assign({},x,{estado:'preparacao'}))});put('pedidos',p.id,Object.assign({},p,{estado:'preparacao',snap:null}));render()},
 pedTxt(d){const p=S.pedidos[d.id];openForm({title:'Resumo da comparação',wide:1,values:{t:p[d.k]||''},fields:[{k:'t',l:'Texto que o cliente vai ler',t:'textarea'}],onSave:v=>put('pedidos',p.id,Object.assign({},p,{[d.k]:v.t}))})},
 newEsc(d){escForm(d.ob)},editEsc(d){escForm(null,d.id)},escVer(d){pEscolhaView(d.id)},
 escEnviar(d){const e=S.escolhas[d.id];put('escolhas',e.id,Object.assign({},e,{estado:'decidir',enviadoEm:nowIso(),enviadoPor:cfg().nome||'Equipa'}));render()},
 xlsRes(){let b;try{b=xlsxBytes(resSheets())}catch(e){toast('Não foi possível gerar o Excel.');return}saveFile('Resultados-das-obras-'+today()+'.xlsx',new Blob([b],{type:XMIME}))},
};
const CH={
 regimeVer(el){const c=$('#regime-taxas');if(c){c.classList.remove('reg-independente','reg-sociedade');c.classList.add('reg-'+el.value)}},
 role(el){role=el.value;try{localStorage.setItem('lpjcdb-role',role)}catch(e){}render()},
 inat(el){ui.inativos[el.dataset.e]=el.checked;render()},nat(el){ui.nat=el.value;render()},
 obEstado(el){const o=S.obras[el.dataset.id];put('obras',o.id,Object.assign({},o,{estado:el.value}));render()},
 portalCli(el){ui.portalCliente=el.value;ui.portalLang='';ui.pObra='';ui.pPed='';ui.pSec='inicio';render()},
 presData(el){if(el.value){ui.presData=el.value;render()}},presObra(el){ui.presObra=el.value;render()},mapaObra(el){ui.mapaObra=el.value;render()},mapaEq(el){ui.mapaEq=el.value;render()},fatObra(el){ui.fatObra=el.value;render()},
 planEq(el){const e=S.equipas[el.value];if(e)$$('[data-ref="trabalhadores"]').forEach(c=>{c.checked=(e.membros||[]).includes(c.value)})},
 custoObra(el){const a=$('#f-artigoId');if(a)a.innerHTML=artOpts(el.value).map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');updCompInfo()},
 custoForn(el){const f=fornDe(el.value);if(f){const e=$('#f-entidade'),n=$('#f-nif');if(e)e.value=f.nome;if(n&&f.nif)n.value=f.nif}},
 pres(el){const{t,d,ob,k}=el.dataset,id=presId(d,t),old=S.presencas[id];if(old&&old.lancado){toast('Este registo já foi lançado nos custos da obra.');render();return}
  const pl=planDe(d,t).find(x=>x.obraId===ob),pr=Object.assign({id,data:d,trabalhadorId:t,obraId:ob,estado:'presente',entrada:'',saida:'',pausa:''},old||{});pr.obraId=ob;
  if(k==='estado'){if(!el.value){if(old)del('presencas',id);render();return}pr.estado=el.value;
   if(el.value==='presente'){if(!pr.entrada)pr.entrada=pl?pl.entrada:'08:00';if(!pr.saida&&d<today())pr.saida=pl?pl.saida:'17:00';if(blank(pr.pausa))pr.pausa=pl?num(pl.pausa):60}else{pr.entrada='';pr.saida='';pr.pausa=''}}
  else{pr.estado='presente';pr[k]=k==='pausa'?(el.value===''?'':num(el.value)):el.value;if(blank(pr.pausa))pr.pausa=pl?num(pl.pausa):60}
  if(pr.estado==='presente'&&hm(pr.saida)!=null&&hm(pr.entrada)!=null&&hm(pr.saida)<=hm(pr.entrada))toast('A hora de saída é anterior à entrada. Verifique.');
  put('presencas',id,pr);render()},
 restore(el){const f=el.files&&el.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{let d=null;try{d=JSON.parse(rd.result)}catch(e){}
   if(!d||d.app!=='lpj-construction-desk'||!d.dados){toast('Este ficheiro não é uma cópia de segurança desta aplicação.');return}
   const n=sum(COLS,c=>Object.keys(d.dados[c]||{}).length);askConfirm('Repor '+n+' registos da cópia de '+fdate(d.data)+'? Os registos com o mesmo identificador são substituídos e os restantes mantêm-se.','Repor cópia',()=>{COLS.forEach(c=>Object.entries(d.dados[c]||{}).forEach(([id,o])=>{if(c==='vistos'&&S.vistos[id])return;put(c,id,o)}));toast('Cópia reposta.')})};rd.readAsText(f)},
 logo(el){const f=el.files&&el.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{const s=Math.min(1,360/im.width,160/im.height),cv=document.createElement('canvas');cv.width=Math.round(im.width*s);cv.height=Math.round(im.height*s);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
   put('config','empresa',Object.assign({},S.config.empresa||{},{logo:cv.toDataURL('image/png')}));render();toast('Logótipo carregado.')};im.onerror=()=>toast('Não foi possível ler a imagem. Use um ficheiro PNG ou JPG.');im.src=rd.result};rd.readAsDataURL(f)},
 histObra(el){ui.histObra=el.value;render()},
 avDias(el){ui.avisoDias=+el.value;try{localStorage.setItem('lpjcdb-avisodias',el.value)}catch(e){}render()},
 pedOb(el){const ob=S.obras[el.value],cli=ob&&S.clientes[ob.clienteId]||{};pedD.ob=el.value;pedD.off=new Set();pedD.lang=cli.idioma==='en'?'en':'pt';paintPedido()},
 pedAte(el){if(el.value){pedD.ate=el.value;paintPedido()}},pedLang(el){pedD.lang=el.value;paintPedido()},
 pedChk(el){if(el.checked)pedD.off.delete(el.dataset.k);else pedD.off.add(el.dataset.k);paintPedido()},
 propLang(el){if(mctx){mctx.lang=el.value;paintProp()}},portalLang(el){ui.portalLang=el.value;render()},
 custoArt(){updCompInfo()},
 trocaEmp(el){try{localStorage.setItem('lpjcd-empresa',el.value)}catch(e){}location.reload()},
 async userPerfil(el){const r=await sb.from('membros').update({perfil:el.value}).match({empresa_id:empId,user_id:el.dataset.u});if(r.error)toast(r.error.message);else toast('Perfil alterado. A pessoa vê a mudança quando voltar a entrar.');usersLoad()},
 pObra(el){ui.pObra=el.value;ui.pPed='';render()},pZona(el){ui.pZona=el.value;render()},
 msgFile(el){ui.msgFile=el.files&&el.files[0]||null;const n=$('#msg-fname');if(n)n.textContent=ui.msgFile?ui.msgFile.name:''},
 async fotosUp(el){const fs=[...(el.files||[])],ob=el.dataset.ob;el.value='';for(const f of fs){try{toast('A carregar '+f.name+'…');const a=await storeFile(f),id=uid();put('fotos',id,{id,obraId:ob,data:today(),zona:'',legenda:'',visivel:false,anexo:a})}catch(e){toast(anexoErr(e))}}render();if(fs.length)toast(fs.length+' fotografia(s) carregadas. Marque as que o cliente pode ver.')},
 fotoVis(el){const f=S.fotos[el.dataset.id];put('fotos',f.id,Object.assign({},f,{visivel:el.checked}));render()},
 obOrcOrig(el){const o=S.obras[el.dataset.id];put('obras',o.id,Object.assign({},o,{portalOrcOriginal:el.checked}));render()},
 projF(el){ui.projF=el.value;render()},
 projEstado(el){const p=S.projetos[el.dataset.id];put('projetos',p.id,Object.assign({},p,{estado:el.value}));render()},
 dAno(el){ui.dAno=el.value;render()},dTri(el){ui.dTri=el.value;render()},dCat(el){ui.dCat=el.value;render()},eAno(el){ui.eAno=el.value;render()},
 licPar(el){const p=S.projetos[el.dataset.id],L=licOf(p),par=Object.assign({},L.par||{}),v=Object.assign({},par[el.dataset.k]||{});v[el.dataset.c]=el.value===''?'':num(el.value);par[el.dataset.k]=v;setLic(p,{par});render()},
};

/* decisões sobre autos (prova): cada uma fica num registo que não se altera; na versão online,
   a base de dados escreve quem registou e a hora do servidor */
function quemRegista(){if(mode==='cloud'&&eu)return (membro&&membro.nome)||eu.email||'';return (PERFIS[perfil]||{}).nome||perfil||''}
function autoDecisao(a,o){const id=uid(),ob=S.obras[a.obraId]||{},orc=obraOrc(ob);
  put('aprovacoes',id,Object.assign({id,autoId:a.id,obraId:a.obraId,numero:a.numero,valor:orc?round2(autoValor(a,orc)):0,registadoPor:role==='dono'?cliNome(ob):quemRegista(),em:new Date().toISOString()},o));return id}
function autoDecisoes(a){return list('aprovacoes').filter(x=>x.autoId===a.id).sort((x,y)=>String(x.em).localeCompare(String(y.em)))}
function autoTemAprovacao(a){if(a.exemplo)return true;const d=autoDecisoes(a);return !!d.length&&d[d.length-1].decisao==='aprovado'}

/* modo local dos testes: carrega os exemplos sozinho na primeira visita */
function demoCarregar(){const E=exemplos();COLS.forEach(c=>{if(c!=='config')Object.values(E[c]||{}).forEach(r=>{S[c][r.id]=r})});S.config.empresa=Object.assign({},S.config.empresa||{},{nome:E.config.empresa.nome,denominacao:E.config.empresa.denominacao,localidade:E.config.empresa.localidade});saveLocal()}
