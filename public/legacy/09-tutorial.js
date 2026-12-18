'use strict';
/* ---------- tutorial de boas-vindas: missões, como nos jogos ---------- */
const TUT_KEY='lpjcdb-tutorial';
const RESET_V='2026-12-11-zero';
let tut=null,tutAsked=false,tutPainting=false;
function tutLoad(){try{tut=JSON.parse(localStorage.getItem(TUT_KEY)||'null')}catch(e){tut=null}
  if(tut&&tut.v!==2){const M=[0,1,2,4,5,6,7,8,9,9,13,14,15,16,18,19,20,21,23,24,25];const k=Math.min(tut.i||0,20);tut.v=2;tut.f=tut.f||{};tut.i=tut.max=tut.st==='feito'?0:(M[k]||0);if(tut.st==='ativo')tut.upd=1}
  if(tut&&tut.max==null)tut.max=tut.i||0}
function tutSave(){try{localStorage.setItem(TUT_KEY,JSON.stringify(tut))}catch(e){}}
const tutOn=()=>!!(tut&&tut.st==='ativo');
const real=c=>list(c).filter(r=>!r.exemplo);
function tutOb(){const o=tut&&tut.obra&&S.obras[tut.obra];if(o)return o;const os=real('obras');return os.length?os[os.length-1]:null}
const tutObId=()=>{const o=tutOb();return o?o.id:''};
const tutOrcs=()=>list('orcamentos').filter(o=>o.obraId===tutObId());
const tabSel=t=>`[data-act="tab"][data-t="${t}"]`;
const TUT_M=['Empresa, cliente e obra','Orçamento e proposta','Autos, pagamentos e avisos','Faturas e equipas'];
const emp=()=>S.config.empresa||{};
function tutBest(arr,fs){let b=null,bs=-1;arr.forEach(x=>{let s=0;fs.forEach(f=>{try{if(f(x))s++}catch(e){}});if(s>=bs){bs=s;b=x}});return b}
const cliFs=[c=>c.tipo,c=>c.email,c=>c.localidade];
const tutCli=()=>tutBest(real('clientes'),cliFs);
const artFs=[a=>String(a.desig||'').trim(),a=>String(a.un||'').trim(),a=>num(a.qtd)>0,a=>artCusto(a)>0];
const artFull=a=>artFs.every(f=>f(a));
function tutArtsAll(){const r=[];tutOrcs().forEach(o=>(o.capitulos||[]).forEach(cp=>(cp.artigos||[]).forEach(a=>r.push({o,cp,a}))));return r}
const tutArt=()=>tutBest(tutArtsAll(),artFs.map(f=>x=>f(x.a)));
const fatFs=[c=>c.numDoc,c=>c.fornRef||c.entidade,c=>num(c.valor)>0,c=>c.artigoId];
const tutFat=()=>tutBest(list('custos').filter(c=>c.obraId===tutObId()&&isDoc(c)),fatFs);
const trabFs=[t=>t.categoria,t=>num(t.custoHora)>0];
const tutTrab=()=>tutBest(real('trabalhadores'),trabFs);
const obCod=()=>((tutOb()||{}).codigo||'');
const obGo=()=>'obra-'+tutObId();
const rowSel=(sel)=>sel+' td:nth-child(2)';
const TUT=[
 {m:0,t:'Abra as Definições',txt:'No menu à esquerda, grupo Conta, carregue em Definições.',why:'É aqui que ficam os dados da empresa que saem em todos os documentos.',go:'definicoes',
  req:[{l:'Abrir Definições',v:1,ok:()=>route==='definicoes'}]},
 {m:0,t:'Identifique a empresa',txt:'Preencha os campos da lista (estão assinalados a tracejado) e carregue em Guardar definições, no topo da página.',why:'Estes dados saem na proposta, nos autos e nos pedidos de pagamento. Só contam depois de guardar.',go:'definicoes',sel:['[data-act="saveDefs"]'],
  req:[{l:'Nome comercial',f:'#d-nome',ok:()=>{const n=String(emp().nome||'').trim();return!!n&&n!=='A minha empresa'&&n!=='Construções Exemplo, Lda'}},{l:'NIF',f:'#d-nif',ok:()=>!!String(emp().nif||'').trim()},{l:'Localidade',f:'#d-localidade',ok:()=>!!String(emp().localidade||'').trim()}]},
 {m:0,k:'ackPreco',t:'Como se forma o preço',txt:()=>{const C=cfg();return`Na mesma página, em Valores por omissão, está: IVA ${C.iva} %, encargos de estrutura ${C.encargos} % e margem alvo ${C.margem} %. Altere-os se precisar (e guarde) e carregue em Percebi.`},why:'Em cada artigo, o preço de venda é o custo mais os encargos e a margem. Todos os orçamentos novos partem destes valores; cada orçamento pode ter os seus, em Parâmetros.',go:'definicoes',sel:['#d-encargos'],
  req:[{l:'Li como se forma o preço de venda',a:1,ok:()=>!!tut.f.ackPreco}]},
 {m:0,t:'Abra os Clientes',txt:'No menu, grupo Registos, carregue em Clientes.',why:'Os clientes são os donos de obra. Cada obra fica ligada a um cliente.',go:'clientes',
  req:[{l:'Abrir Clientes',v:1,ok:()=>route==='clientes'}]},
 {m:0,t:'Crie o cliente',txt:()=>{const c=tutCli();return c?`Clique na linha de «${c.nome}» para completar o que falta e carregue em Guardar.`:'Carregue em + Novo cliente, preencha o nome e os campos da lista e carregue em Guardar.'},why:'O email é para onde segue a ligação do portal, onde o cliente aprova autos e trabalhos a mais.',go:'clientes',
  sel:()=>{const c=tutCli();return c?[rowSel('[data-act="editEnt"][data-id="'+c.id+'"]')]:['[data-act="newEnt"][data-e="clientes"]']},
  req:[{l:'Cliente criado',ok:()=>!!tutCli()},{l:'Tipo (empresa ou particular)',f:'#f-tipo',ok:()=>!!(tutCli()||{}).tipo},{l:'Email',f:'#f-email',ok:()=>!!(tutCli()||{}).email},{l:'Localidade',f:'#f-localidade',ok:()=>!!(tutCli()||{}).localidade}]},
 {m:0,t:'Abra as Obras',txt:'No menu, grupo Operação, carregue em Obras.',why:'Aqui vê todas as obras e o estado de cada uma.',go:'obras',
  req:[{l:'Abrir Obras',v:1,ok:()=>route==='obras'||(!!tutOb()&&route===obGo())}]},
 {m:0,t:'Crie a obra',txt:()=>tutOb()?'Na ficha da obra, carregue em Editar dados para completar o que falta e guarde.':'Carregue em + Nova obra. Preencha o código (por exemplo OB-2027-001), a designação e os campos da lista. Carregue em Criar obra.',why:'O dono de obra liga a obra ao portal do cliente. As datas definem o prazo, os avisos e o plano de pagamentos.',
  go:()=>tutOb()?['obras',obGo()]:'obras',sel:()=>tutOb()?['[data-act="editObra"]','[data-h="'+obGo()+'"]']:['[data-act="newObra"]'],
  req:[{l:'Obra criada',ok:()=>!!tutOb()},{l:'Dono de obra: o cliente que criou',f:'#f-clienteId',ok:()=>{const o=tutOb(),c=o&&S.clientes[o.clienteId];return!!(c&&!c.exemplo)}},{l:'Data de início',f:'#f-inicio',ok:()=>!!(tutOb()||{}).inicio},{l:'Conclusão prevista',f:'#f-conclusao',ok:()=>!!(tutOb()||{}).conclusao}]},
 {m:1,t:'Abra a obra',txt:()=>'Em Obras, clique na linha da obra '+obCod()+'.',why:'Tudo o que diz respeito à obra está na ficha, organizado em separadores.',go:()=>['obras',obGo()],sel:()=>['[data-h="'+obGo()+'"]'],
  req:[{l:'Abrir a ficha da obra',v:1,ok:()=>route===obGo()}]},
 {m:1,t:'Crie o orçamento',txt:'No menu da obra, abra Orçamento e contrato › Orçamento e carregue em Criar orçamento.',why:'O orçamento é a base de tudo: proposta, autos, custos previstos e resultado da obra.',go:obGo,sel:['[data-act="newOrc"]',tabSel('orcamento')],
  req:[{l:'Orçamento criado',ok:()=>tutOrcs().length>0}]},
 {m:1,t:'Reveja os parâmetros',txt:'Carregue em Parâmetros, confirme os encargos, a margem e o IVA deste orçamento e carregue em Guardar.',why:'Pode usar uma margem diferente numa obra concreta, sem mudar as Definições da empresa.',go:obGo,sel:['[data-act="orcParams"]',tabSel('orcamento')],
  req:[{l:'Parâmetros revistos e guardados',ok:()=>!!tut.f.par}]},
 {m:1,t:'Crie o primeiro capítulo',txt:'Carregue em + Capítulo e dê-lhe um nome, por exemplo Demolições.',why:'Os capítulos agrupam os artigos e dão os subtotais da proposta e do controlo de custos.',go:obGo,sel:['[data-act="addCap"]',tabSel('orcamento')],
  req:[{l:'Capítulo com nome',ok:()=>tutOrcs().some(o=>(o.capitulos||[]).some(c=>String(c.nome||'').trim()))}]},
 {m:1,t:'O primeiro artigo',txt:()=>{const b=tutArt();return b?`Clique na linha do artigo «${b.a.desig||'sem nome'}» e complete o que falta na lista. Depois carregue em Guardar.`:'No capítulo, carregue em + Artigo, preencha os campos da lista e carregue em Guardar.'},why:'O preço unitário é calculado: custo unitário mais encargos e margem. Quantidade × preço dá o total do artigo.',go:obGo,
  sel:()=>{const b=tutArt();return b?[rowSel('[data-act="editArt"][data-art="'+b.a.id+'"]'),tabSel('orcamento')]:['[data-act="addArt"]',tabSel('orcamento')]},
  req:[{l:'Artigo criado',ok:()=>!!tutArt()},{l:'Designação',f:'#a-desig',ok:()=>!!String(tutArt().a.desig||'').trim()},{l:'Unidade (m2, m3, un…)',f:'#a-un',ok:()=>!!String(tutArt().a.un||'').trim()},{l:'Quantidade maior que 0',f:'#a-qtd',n:1,ok:()=>num(tutArt().a.qtd)>0},{l:'Custo unitário maior que 0',f:'#a-custo',n:1,ok:()=>artCusto(tutArt().a)>0}]},
 {m:1,t:'Um segundo artigo',txt:'Acrescente outro artigo, no mesmo capítulo ou num novo, com designação, unidade, quantidade e custo unitário.',why:'Um orçamento tem muitos artigos: veja como o total do capítulo e o total da obra se atualizam.',go:obGo,sel:()=>{const b=tutArtsAll().filter(x=>!artFull(x.a)).pop();return b?[rowSel('[data-act="editArt"][data-art="'+b.a.id+'"]')]:['[data-act="addArt"]',tabSel('orcamento')]},
  req:[{l:()=>'Dois artigos completos ('+Math.min(2,tutArtsAll().filter(x=>artFull(x.a)).length)+' de 2)',f:'#a-qtd',n:1,ok:()=>tutArtsAll().filter(x=>artFull(x.a)).length>=2}]},
 {m:1,t:'Veja a proposta',txt:'Carregue em Ver proposta. Experimente mudar o idioma para English. Pode descarregar o PDF.',why:'É o documento que o cliente recebe, com os dados e o logótipo da empresa.',go:obGo,sel:['[data-act="proposta"]',tabSel('orcamento')],
  req:[{l:'Abrir a proposta',ok:()=>!!tut.f.prop}]},
 {m:1,t:'Aprove a versão',txt:'Feche a proposta e carregue em Aprovar versão, como se o cliente tivesse aceitado. Confirme.',why:'Ao aprovar, o valor adjudicado fica fixo e a obra passa a Adjudicada. Para mudar depois, cria-se uma nova versão.',go:obGo,sel:['[data-act="aprovOrc"]','[data-act="confirmYes"]',tabSel('orcamento')],
  req:[{l:'Versão aprovada',ok:()=>tutOrcs().some(o=>o.estado==='aprovado')}]},
 {m:2,t:'O primeiro auto',txt:'No menu da obra, abra Dinheiro › Autos e carregue em + Novo auto, escreva a quantidade feita em pelo menos um artigo e carregue em Guardar.',why:'O auto de medição regista o que foi feito num período. É a base do que se cobra ao cliente.',go:obGo,sel:['[data-act="newAuto"]',tabSel('autos')],
  req:[{l:'Auto guardado com quantidades medidas',ok:()=>obraAutos(tutOb()).length>0}]},
 {m:2,t:'Envie o auto',txt:'Na linha do auto, carregue em Enviar ao dono de obra.',why:'O dono de obra recebe-o no portal para aprovar ou devolver.',go:obGo,sel:['[data-act="autoSend"]','[data-act="editAuto"]',tabSel('autos')],
  req:[{l:'Auto enviado ao dono de obra',ok:()=>obraAutos(tutOb()).some(a=>a.estado!=='rascunho')}]},
 {m:2,t:'Registe a aprovação',txt:'Normalmente o cliente aprova no portal. Aqui, carregue em Registar aprovação, escreva quem aprovou e carregue em Aprovar.',why:'Só os autos aprovados contam para o avanço financeiro e podem ser faturados.',go:obGo,sel:['[data-act="autoAprov"]',tabSel('autos')],
  req:[{l:'Auto aprovado',f:'#f-por',ok:()=>obraAutos(tutOb()).some(a=>CERT.includes(a.estado))}]},
 {m:2,t:'O plano de pagamentos',txt:'No menu da obra, abra Dinheiro › Pagamentos e carregue em Criar plano por percentagens (por exemplo 30 / 40 / 30) e guarde.',why:'O plano diz quanto o cliente paga e quando. As datas alimentam os avisos e a tesouraria.',go:obGo,sel:['[data-act="parcPlano"]','[data-act="newParc"]',tabSel('pagamentos')],
  req:[{l:()=>'Pelo menos 2 parcelas ('+obraParc(tutOb()).length+' criadas)',ok:()=>obraParc(tutOb()).length>=2}]},
 {m:2,t:'Abra os Avisos',txt:'No menu, grupo Operação, carregue em Avisos.',why:'Mostra, num só ecrã, o que tem a receber e a pagar e o que está em atraso.',go:'avisos',
  req:[{l:'Abrir Avisos',v:1,ok:()=>route==='avisos'}]},
 {m:2,t:'O pedido de pagamento',txt:'Carregue em Pedido de pagamento, escolha a obra e depois Copiar texto para email ou Descarregar PDF.',why:'É a forma rápida de pedir ao cliente o que está a vencer, já com o IBAN da empresa.',go:'avisos',sel:['[data-act="pedido"]'],
  req:[{l:'Abrir o pedido de pagamento',ok:()=>!!tut.f.ped},{l:'Copiar o texto ou descarregar o PDF',ok:()=>!!tut.f.pedOut}]},
 {m:3,t:'Uma fatura de fornecedor',txt:()=>(tutFat()?'Na obra '+obCod()+', em Dinheiro › Custos, clique na fatura para completar o que falta e guarde.':'Volte à obra '+obCod()+', em Dinheiro › Custos, carregue em + Fatura, preencha os campos da lista e guarde.'),why:'A fatura ligada a um artigo entra no custo real desse capítulo: é assim que se vê o desvio face ao orçamento.',
  go:()=>['obras',obGo(),'faturas'],sel:()=>['[data-act="newFatura"]',tabSel('custos'),'[data-h="'+obGo()+'"]'],
  req:[{l:'Fatura registada nesta obra',ok:()=>!!tutFat()},{l:'N.º do documento',f:'#f-numDoc',ok:()=>!!tutFat().numDoc},{l:'Fornecedor',ok:()=>!!(tutFat().fornRef||tutFat().entidade)},{l:'Valor sem IVA maior que 0',f:'#f-valor',n:1,ok:()=>num(tutFat().valor)>0},{l:'Artigo do orçamento',f:'#f-artigoId',ok:()=>!!tutFat().artigoId}]},
 {m:3,k:'ackCustos',t:'Leia os custos da obra',txt:'Ainda em Custos, veja o Resultado da obra e o quadro Previsto e real por capítulo. Depois carregue em Percebi.',why:'Compara o custo previsto no orçamento com o custo real das faturas e das presenças. Um desvio grande aparece também no Painel.',go:obGo,sel:[tabSel('custos')],
  req:[{l:'Abrir Dinheiro › Custos',v:1,ok:()=>route===obGo()&&ui.tab[tutObId()]==='custos'},{l:'Li o resultado e o previsto e real',a:1,ok:()=>!!tut.f.ackCustos}]},
 {m:3,t:'Um trabalhador',txt:()=>tutTrab()?`Em Trabalhadores, clique na linha de «${tutTrab().nome}» para completar o que falta e guarde.`:'No menu, grupo Cadastro, abra Trabalhadores e carregue em + Novo trabalhador. Preencha o nome e os campos da lista e guarde.',why:'O custo-hora (o custo para a empresa, com encargos) transforma as horas das presenças em custo da obra.',go:'trabalhadores',
  sel:()=>{const t=tutTrab();return t?[rowSel('[data-act="editEnt"][data-id="'+t.id+'"]')]:['[data-act="newEnt"][data-e="trabalhadores"]']},
  req:[{l:'Trabalhador criado',ok:()=>!!tutTrab()},{l:'Categoria profissional',f:'#f-categoria',ok:()=>!!tutTrab().categoria},{l:'Custo-hora maior que 0',f:'#f-custoHora',n:1,ok:()=>num(tutTrab().custoHora)>0}]},
 {m:3,t:'Planeie o dia de hoje',txt:'No menu, grupo Equipas, abra Planeamento e carregue em + Planear: hoje, a sua obra e o trabalhador que criou.',why:'O planeamento diz quem vai para que obra. É dele que sai a lista de presenças do dia.',go:'planeamento',sel:['[data-act="newPlano"]'],
  req:[{l:()=>'Planeamento na obra '+obCod(),f:'#f-obraId',ok:()=>real('planos').some(p=>p.obraId===tutObId())},{l:'Com o trabalhador que criou',ok:()=>real('planos').some(p=>p.obraId===tutObId()&&(p.trabalhadores||[]).length)}]},
 {m:3,t:'Registe a presença',txt:'Abra Presenças: o trabalhador planeado aparece no dia de hoje. Escolha Presente e acerte a entrada e a saída.',why:'As horas registadas viram custo da obra, ao custo-hora do trabalhador.',go:'presencas',sel:['[data-ch="pres"]','[data-act="presAdd"]'],
  req:[{l:'Presença registada',ok:()=>real('presencas').length>0}]},
 {m:3,t:'O resultado das obras',txt:'No menu, grupo Gestão, abra Resultados das obras.',why:'Junta todas as obras: adjudicado, custo real e margem. É o ecrã da gerência.',go:'resultados',
  req:[{l:'Abrir Resultados das obras',v:1,ok:()=>route==='resultados'}]}
];
const tutStep=()=>TUT[tut.i];
const tv=(x)=>typeof x==='function'?x():x;
const tutRq=r=>{try{return!!r.ok()}catch(e){return false}};
const tutOkAt=i=>TUT[i].req.every(tutRq);
function tutGoes(s){const g=tv(s.go);return g==null?null:[].concat(g)}
function tutAllowed(r){if(!tutOn())return true;const g=[].concat(tutGoes(TUT[tut.i])||[],tutGoes(TUT[Math.min(tut.max,TUT.length-1)])||[]);if(!g.length)return true;return r==='ajuda'||g.includes(r)||g.some(x=>x.startsWith('obra-')&&r==='obras')}
function tutStart(){tut={v:2,st:'ativo',i:0,max:0,f:{},obra:'',m:-1};role='prop';try{localStorage.setItem('lpjcdb-role','prop')}catch(e){}tutSave();closeModal();render();tutTick()}
function tutResume(){if(!tut||tut.st==='feito'){tutStart();return}tut.st='ativo';tut.f=tut.f||{};role='prop';tutSave();closeModal();render();tutTick()}
function tutWelcome(){showModal(`<div class="tut-w"><div class="tut-badge">4 missões</div><h2>Bem-vindo à Locqui</h2>
  <p>Antes de começar, faça um percurso guiado: em quatro missões aprende a criar a obra, orçamentar, medir, cobrar e registar custos e presenças. Demora cerca de 20 minutos.</p>
  <ol class="tut-ml">${TUT_M.map((m,i)=>`<li><b>${i+1}</b>${esc(m)}<span>${TUT.filter(s=>s.m===i).length} passos</span></li>`).join('')}</ol>
  <p class="muted" style="font-size:12.5px">Em cada passo vê a lista do que tem de fazer e porquê. A aplicação só avança quando a lista estiver completa, e pode voltar ao passo anterior para rever. Pode saltar o tutorial e retomá-lo quando quiser, em Conta › Ajuda.</p></div>
  <div class="mf">${btn('Saltar por agora','tutSkipNow')}<span class="sp"></span>${btn('Começar tutorial','tutStart',{},'primary')}</div>`)}
function tutDone(){tut.st='feito';tut.fim=new Date().toISOString();tutSave();tutPaint();
  showModal(`<div class="tut-w tut-end"><div class="tut-badge">Tutorial concluído</div><h2>Parabéns, já sabe o essencial</h2>
  <div class="tut-medals">${TUT_M.map((m,i)=>`<div class="tut-medal"><i>${i+1}</i><span>${esc(m)}</span></div>`).join('')}</div>
  <p>Daqui para a frente, o Painel e os Avisos dizem-lhe o que precisa de atenção. Para explorar uma obra completa, carregue os dados de exemplo em Definições.</p></div>
  <div class="mf"><span class="sp"></span>${btn('Explorar a aplicação','closeModal',{},'primary')}</div>`)}
function tutTick(){if(!tutOn()||tutPainting)return;if(!ready||!ready())return;tut.f=tut.f||{};if(tut.max==null)tut.max=tut.i||0;
  if(mctx&&mctx.pdf)tut.f.prop=1;if(typeof pedD!=='undefined'&&pedD)tut.f.ped=1;
  if(!tut.obra&&tutOb())tut.obra=tutOb().id;
  if(tut.max>6&&!tutOb()){tut.max=6;tut.i=Math.min(tut.i,6)}
  if(tut.i>tut.max)tut.i=tut.max;
  const front=tut.i>=tut.max;let moved=false,guard=0;
  while(tut.max<TUT.length&&guard++<TUT.length&&tutOkAt(tut.max)){tut.max++;moved=true}
  if(tut.max>=TUT.length){tutDone();return}
  if(front)tut.i=tut.max;
  if(tut.upd){for(let j=0;j<tut.max;j++){if(!TUT[j].req.every(r=>r.v||r.a||tutRq(r))){tut.max=tut.i=j;break}}tut.m=TUT[tut.max].m;delete tut.upd;tutSave();toast('O tutorial foi atualizado: em cada passo tem a lista do que falta e pode voltar atrás.')}
  const m=TUT[tut.max].m;if(moved&&front){if(m!==tut.m&&tut.m>=0)toast('Missão '+(tut.m+1)+' concluída: '+TUT_M[tut.m]+'. A seguir: '+TUT_M[m]+'.');else toast('Passo concluído. Próximo: '+TUT[tut.max].t+'.')}
  tut.m=m;if(moved)tutSave();tutPaint(moved&&front)}
function tutMissing(s){return s.req.filter(r=>r.f&&!tutRq(r))}
function tutFieldBad(el,r){const v=String(el.value||'').trim();return!v||(r.n&&!(num(v)>0))}
function tutFields(){$$('.tut-need').forEach(x=>x.classList.remove('tut-need'));const old=$('#tutmt');
  if(!tutOn()||tut.i<tut.max){if(old)old.remove();return}
  const s=tutStep(),modal=$('#modal-root .modal'),need=[];
  tutMissing(s).forEach(r=>{const el=$(r.f);if(el&&tutFieldBad(el,r)){el.classList.add('tut-need');need.push(r)}});
  if(!modal){if(old)old.remove();return}
  const inModal=s.req.some(r=>r.f&&modal.querySelector(r.f));
  if(!inModal){if(old)old.remove();return}
  let tip=old;if(!tip){tip=document.createElement('div');tip.id='tutmt';tip.className='tut-mt';const mh=$('.mh',modal);if(mh)mh.insertAdjacentElement('afterend',tip);else modal.prepend(tip)}
  tip.innerHTML=`<b>Tutorial · passo ${tut.i+1} de ${TUT.length}: ${esc(s.t)}</b><br>`+(need.length?'Falta preencher: '+need.map(r=>esc(tv(r.l))).join(', ')+'. Os campos estão assinalados a tracejado.':'Está tudo preenchido. Carregue em Guardar.')}
function tutPaint(scroll){let el=$('#tut');$$('.tut-hl').forEach(x=>x.classList.remove('tut-hl'));const rs=$('#role');
  if(!tutOn()){if(el)el.remove();if(rs)rs.disabled=false;document.body.classList.remove('tut-on');$$('#nav a.tut-lock').forEach(a=>a.classList.remove('tut-lock'));tutFields();return}
  document.body.classList.add('tut-on');if(rs)rs.disabled=true;$$('#nav a').forEach(a=>a.classList.toggle('tut-lock',!tutAllowed((a.getAttribute('href')||'').slice(1))));
  const s=tutStep(),n=tut.i+1,rev=tut.i<tut.max,pct=Math.round(tut.max/TUT.length*100),gs=tutGoes(s)||[],here=!gs.length||gs.includes(route),
    goLbl={definicoes:'Definições',clientes:'Clientes',obras:'Obras',avisos:'Avisos',trabalhadores:'Trabalhadores',planeamento:'Planeamento',presencas:'Presenças',faturas:'Faturas recebidas',resultados:'Resultados'},
    target=gs.find(g=>g.startsWith('obra-'))||gs[0],tl=target&&(target.startsWith('obra-')?'a obra '+obCod():goLbl[target]||target);
  if(!el){el=document.createElement('div');el.id='tut';el.className='tut';el.setAttribute('role','region');el.setAttribute('aria-label','Tutorial');document.body.appendChild(el)}
  el.classList.toggle('min',!!tut.min);el.classList.toggle('back',!!$('#modal-root .modal'));
  const ck=s.req.map(r=>{const ok=(rev&&r.v)||tutRq(r);return`<li class="${ok?'ok':''}"><i aria-hidden="true">${ok?'✓':''}</i><span>${esc(tv(r.l))}</span><em class="sr">${ok?' (feito)':' (por fazer)'}</em></li>`}).join('');
  const ackRdy=!rev&&s.k&&s.req.filter(r=>!r.a).every(tutRq);
  el.innerHTML=`<div class="tut-h"><span>Missão ${s.m+1} de ${TUT_M.length} · ${esc(TUT_M[s.m])}</span><span class="tut-hb"><button type="button" class="tut-sk" data-act="tutSkip">Saltar</button><button type="button" class="tut-x" data-act="tutMin" aria-label="${tut.min?'Mostrar':'Minimizar'} o tutorial">${tut.min?'+':'–'}</button></span></div>
  <div class="tut-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
  <div class="tut-b"><div class="tut-n">Passo ${n} de ${TUT.length}${rev?' · <span class="tut-rev">já concluído</span>':''}</div><strong>${esc(s.t)}</strong><p>${esc(tv(s.txt))}</p>
  <ul class="tut-ck" aria-label="O que tem de fazer">${ck}</ul>
  <p class="tut-why"><b>Porquê?</b> ${esc(s.why||'')}</p>
  ${rev?`<p class="tut-revp">Está a rever um passo anterior. O passo atual é o ${tut.max+1}: ${esc(TUT[tut.max].t)}.</p>`:''}
  <div class="tut-a">${tut.i>0?btn('‹ Anterior','tutPrev',{},'sm'):''}${!here&&target?btn('Ir para '+tl,'tutGo',{h:target},'sm'+(rev?'':' primary')):''}<span class="sp"></span>${rev?(tut.max-tut.i>1?btn('Passo atual','tutCur',{},'sm'):'')+btn('Seguinte ›','tutNext',{},'sm primary'):ackRdy?btn('Percebi, continuar ›','tutAck',{},'sm primary'):''}</div>
  <div class="tut-ms">${TUT_M.map((m,i)=>{const cm=TUT[tut.max].m;return`<span class="${i<cm?'ok':i===cm?'cur':''}" title="${esc(m)}">${i<cm?'✓':i+1}</span>`}).join('')}</div></div>`;
  let sels=rev?[]:[].concat(tv(s.sel)||[]);const modal=$('#modal-root .modal');
  let hit=null;if(modal){if(!rev&&!tutMissing(s).some(r=>modal.querySelector(r.f)&&tutFieldBad(modal.querySelector(r.f),r)))hit=$('.mf .primary',modal)||$('#mform [type=submit]')}else{
    for(const q of sels){const x=$(q);if(x){hit=x;break}}
    if(!hit&&!here&&target){hit=target.startsWith('obra-')?($('[data-h="'+target+'"]')||$('#nav a[href="#obras"]')):$('#nav a[href="#'+target+'"]')}}
  el.classList.remove('alt');if(hit){hit.classList.add('tut-hl');if(scroll&&!modal)try{hit.scrollIntoView({block:'center'})}catch(e){}
    if(!modal){const r=hit.getBoundingClientRect(),c=el.getBoundingClientRect();if(!(r.right<c.left-8||r.left>c.right+8||r.bottom<c.top-8||r.top>c.bottom+8))el.classList.add('alt')}}
  tutFields()}
function tutBlock(e){if(!tutOn())return;const a=e.target.closest('#nav a');if(!a)return;const r=(a.getAttribute('href')||'').slice(1);
  if(!tutAllowed(r)){e.preventDefault();e.stopPropagation();toast('Primeiro termine este passo: '+TUT[tut.max].t+'. Para sair do tutorial, carregue em Saltar.')}}
function tutView(){const g=tutGoes(tutStep())||[];if(tut.i<tut.max&&g.length&&!g.includes(route)){location.hash='#'+(g.find(x=>x.startsWith('obra-'))||g[0]);return}tutPaint(true)}
function tutCard(){const st=!tut?'Ainda não começou.':tut.st==='feito'?'Concluído'+(tut.fim?' em '+fdate(tut.fim.slice(0,10)):'')+'.':tut.st==='ativo'?'Em curso: passo '+((tut.max||0)+1)+' de '+TUT.length+'.':'Saltado no passo '+((tut.max||tut.i||0)+1)+' de '+TUT.length+'.';
  return`<div class="card"><div class="ch"><h3>Tutorial de boas-vindas</h3><span class="muted">${st}</span></div><div class="cb"><p style="margin-top:0">Quatro missões guiadas, ${TUT.length} passos: ${TUT_M.map(esc).join(' · ')}.</p><div class="actions">${tut&&tut.st==='saltado'?btn('Retomar tutorial','tutResume',{},'primary'):''}${!tut?btn('Começar tutorial','tutStart',{},'primary'):btn(tut.st==='saltado'?'Recomeçar do início':'Recomeçar tutorial','tutStart')}</div></div></div>`}
