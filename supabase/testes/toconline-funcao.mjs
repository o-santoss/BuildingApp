// Testa a função do servidor do TOConline sem rede: Supabase e TOConline falsos.
import { createRequire } from 'module';const require=createRequire('/opt/npm-tools/');const esbuild=require('esbuild');
let f=0;const ok=(c,t)=>{if(!c){f++;console.log('FALHA:',t)}else console.log('ok -',t)};
// ---- Supabase falso ----
const DB={toconline_ligacoes:[],registos:[],toconline_envios:[]},FILES={};let seq=1;
class Q{constructor(t){this.t=t;this.fs=[];this.op='select'}select(){if(this.op==='insert')this.ret=true;return this}eq(k,v){this.fs.push(r=>r[k]===v);return this}
 insert(o){this.op='insert';this.row=o;return this}update(o){this.op='update';this.row=o;return this}upsert(o){this.op='upsert';this.row=o;return this}
 maybeSingle(){this.one=true;return this}single(){this.one=true;return this}
 then(res,rej){return Promise.resolve(this.run()).then(res,rej)}
 run(){const T=DB[this.t],m=T.filter(r=>this.fs.every(g=>g(r)));
  if(this.op==='select')return{data:this.one?(m[0]||null):m,error:null};
  if(this.op==='insert'){const r={id:seq++,...this.row};if(this.t==='toconline_envios'&&T.some(x=>x.empresa_id===r.empresa_id&&x.colecao===r.colecao&&x.registo_id===r.registo_id&&['em_curso','ok'].includes(x.estado)))return{data:null,error:{message:'duplicate key'}};T.push(r);return{data:this.one?r:[r],error:null}}
  if(this.op==='update'){m.forEach(r=>Object.assign(r,this.row));return{data:null,error:null}}
  if(this.op==='upsert'){const i=T.findIndex(x=>x.empresa_id===this.row.empresa_id);if(i>=0)Object.assign(T[i],this.row);else T.push({...this.row});return{data:null,error:null}}}}
let ADMIN=true;
const fakeSb={createClient:()=>({from:t=>new Q(t),rpc:async()=>({data:ADMIN}),auth:{getUser:async()=>({data:{user:{id:'u1'}}})},storage:{from:()=>({upload:async(p,b)=>{FILES[p]=b.length;return{error:null}}})}})};
// ---- TOConline falso ----
const TOC={customers:[{id:'4',attributes:{tax_registration_number:'999999990'}}],docs:[],falhaDoc:false,tokens:0,refresh:0};
globalThis.fetch=async(url,opt={})=>{const u=new URL(url);const R=(o,s=200)=>new Response(typeof o==='string'?o:JSON.stringify(o),{status:s});
 if(u.host==='oauth.toc'){const b=new URLSearchParams(opt.body);if(b.get('grant_type')==='authorization_code'){TOC.tokens++;return R({access_token:'AT1',refresh_token:'RT1',expires_in:14400,token_type:'Bearer'})}
   if(b.get('grant_type')==='refresh_token'){TOC.refresh++;return R({access_token:'AT2',refresh_token:'RT2',expires_in:14400})}}
 if(u.host==='api.toc'){if(opt.headers.Authorization!=='Bearer AT1'&&opt.headers.Authorization!=='Bearer AT2')return R({errors:[{detail:'token'}]},401);
   if(u.pathname==='/customers'&&(opt.method||'GET')==='GET')return R({data:TOC.customers});
   if(u.pathname==='/customers'){const b=JSON.parse(opt.body);const c={id:String(100+TOC.customers.length),attributes:b.data.attributes};TOC.customers.push(c);return R({data:c},201)}
   if(u.pathname==='/api/v1/commercial_sales_documents'){if(TOC.falhaDoc)return R({errors:[{detail:'Série inexistente'}]},422);const b=JSON.parse(opt.body);const d={id:String(500+TOC.docs.length),attributes:{document_no:'FT 2026/'+(TOC.docs.length+1),gross_total:b.lines[0].unit_price*(1+b.lines[0].tax_percentage/100)}};TOC.docs.push({d,b});return R({data:d},201)}
   if(u.pathname.startsWith('/url_for_print/'))return R({data:{attributes:{scheme:'https',host:'files.toc',path:'/f.pdf'}}})}
 if(u.host==='files.toc')return new Response(new Uint8Array([37,80,68,70]));
 return R('?',404)};
// ---- Deno falso ----
let handler;globalThis.Deno={env:{get:k=>({SUPABASE_URL:'https://sb.co',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'svc',TOC_STATE_SECRET:'segredo-de-teste',APP_URL:'https://app.x/'})[k]},serve:h=>{handler=h}};
await esbuild.build({entryPoints:['/home/claude/lpj-cd-cloud/supabase/functions/toconline/index.ts'],bundle:true,format:'esm',outfile:'/tmp/toctest/fn.mjs',logLevel:'warning',
 plugins:[{name:'sb',setup(b){b.onResolve({filter:/^https:\/\/esm\.sh\/@supabase/},()=>({path:'sb',namespace:'sb'}));b.onLoad({filter:/.*/,namespace:'sb'},()=>({contents:'export const createClient=globalThis.__sb.createClient',loader:'js'}))}}]});
globalThis.__sb=fakeSb;await import('/tmp/toctest/fn.mjs');
const E='emp-1';const call=async(p,b,m='POST')=>{const r=await handler(new Request('https://sb.co/functions/v1/toconline'+p,{method:m,headers:{Authorization:'Bearer jwt','Content-Type':'application/json'},body:m==='POST'?JSON.stringify(b):undefined}));return{s:r.status,j:r.headers.get('content-type')?.includes('json')?await r.json():null,loc:r.headers.get('location')}};
// configurar e autorizar
let r=await call('/configurar',{empresa:E,client_id:'cid',client_secret:'SEC',oauth_url:'https://oauth.toc',api_url:'https://api.toc',regiao_iva:'PT-MA',serie:'FT2026'});
ok(r.s===200&&r.j.callback==='https://sb.co/functions/v1/toconline/callback','guardar os dados da API (o segredo fica no servidor)');
ok(JSON.stringify(r.j).indexOf('SEC')<0,'o client secret não volta para a app');
r=await call('/autorizar',{empresa:E});const au=new URL(r.j.url);
ok(au.host==='oauth.toc'&&au.pathname==='/auth'&&au.searchParams.get('scope')==='commercial'&&au.searchParams.get('response_type')==='code'&&au.searchParams.get('redirect_uri')==='https://sb.co/functions/v1/toconline/callback','endereço de autorização do TOConline');
r=await call('/callback?code=abc&state='+encodeURIComponent('emp-1.'+(Date.now()+60000)+'.falso'),null,'GET');ok(/toconline=erro/.test(r.loc),'"state" falsificado é recusado');
r=await call('/callback?code=abc&state='+encodeURIComponent(au.searchParams.get('state')),null,'GET');
ok(/#definicoes\?toconline=ok/.test(r.loc)&&DB.toconline_ligacoes[0].refresh_token==='RT1','código trocado por tokens e volta à app');
// emitir
DB.registos.push({empresa_id:E,colecao:'autos',id:'a1',dados:{id:'a1',estado:'aprovado',numero:3}},{empresa_id:E,colecao:'autos',id:'a2',dados:{id:'a2',estado:'enviado',numero:4}});
const fat={numeroAuto:3,obraCodigo:'O-01',obraDesignacao:'Moradia',clienteNome:'Mary Smith',clienteNif:'501964843',valor:10000,ivaPct:22,retencaoGarantiaPct:5};
r=await call('/emitir',{empresa:E,auto_id:'a2',fatura:fat});ok(r.s===400&&/aprovado/.test(r.j.erro),'auto não aprovado não se fatura');
r=await call('/emitir',{empresa:E,auto_id:'a1',fatura:{...fat,clienteNif:'123'}});ok(r.s===400&&/NIF/.test(r.j.erro),'sem NIF válido não se fatura');
TOC.falhaDoc=true;r=await call('/emitir',{empresa:E,auto_id:'a1',fatura:fat});TOC.falhaDoc=false;
ok(r.s===502&&/Série inexistente/.test(r.j.erro)&&DB.toconline_envios.at(-1).estado==='erro','erro do TOConline mostrado e registado, sem fatura');
r=await call('/emitir',{empresa:E,auto_id:'a1',fatura:fat});
const a1=DB.registos.find(x=>x.id==='a1').dados;
ok(r.s===200&&r.j.numero==='FT 2026/1'&&a1.estado==='faturado'&&a1.faturaNum==='FT 2026/1','fatura emitida: o auto fica faturado com o n.º do TOConline');
ok(TOC.customers.some(c=>c.attributes.tax_registration_number==='501964843'),'cliente criado no TOConline pelo NIF');
const corpo=TOC.docs[0].b;ok(corpo.lines[0].tax_country_region==='PT-MA'&&corpo.document_series_prefix==='FT2026'&&corpo.lines[0].tax_percentage===22,'fatura com IVA da Madeira e série da empresa');
ok(a1.faturaAnexo&&FILES[a1.faturaAnexo.id]===4,'PDF da fatura guardado nos anexos');
r=await call('/emitir',{empresa:E,auto_id:'a1',fatura:fat});ok((r.s===409||r.s===400)&&TOC.docs.length===1,'o mesmo auto não é faturado duas vezes');
// token expirado → renova
DB.toconline_ligacoes[0].expira_em=new Date(Date.now()-1000).toISOString();DB.registos.push({empresa_id:E,colecao:'autos',id:'a3',dados:{id:'a3',estado:'aprovado',numero:5}});
r=await call('/emitir',{empresa:E,auto_id:'a3',fatura:{...fat,numeroAuto:5}});ok(r.s===200&&TOC.refresh===1&&DB.toconline_ligacoes[0].refresh_token==='RT2','token expirado é renovado sozinho');
ok(TOC.customers.filter(c=>c.attributes.tax_registration_number==='501964843').length===1,'o cliente não é criado duas vezes');
// ligação expirada
DB.toconline_ligacoes[0].expira_em=new Date(Date.now()-1000).toISOString();DB.toconline_ligacoes[0].refresh_ate=new Date(Date.now()-1000).toISOString();DB.registos.push({empresa_id:E,colecao:'autos',id:'a4',dados:{id:'a4',estado:'aprovado',numero:6}});
r=await call('/emitir',{empresa:E,auto_id:'a4',fatura:fat});ok(r.s===502&&/autorizar outra vez/.test(r.j.erro),'ligação expirada: pede para autorizar outra vez');
ADMIN=false;r=await call('/emitir',{empresa:E,auto_id:'a4',fatura:fat});ok(r.s===403,'quem não é administrador não emite');
console.log(f?f+' FALHA(S)':'TUDO OK');
// manter as ligações vivas
DB.toconline_ligacoes[0].refresh_ate=new Date(Date.now()+3600e3).toISOString();DB.toconline_ligacoes[0].refresh_token='RT2';
let rm=await handler(new Request('https://sb.co/functions/v1/toconline/manter',{method:'POST'}));ok(rm.status===403,'"manter" sem o segredo do agendamento é recusado');
rm=await handler(new Request('https://sb.co/functions/v1/toconline/manter',{method:'POST',headers:{'x-cron-secret':'segredo-de-teste'}}));const jm=await rm.json();
ok(jm.renovadas===1&&new Date(DB.toconline_ligacoes[0].refresh_ate).getTime()>Date.now()+7*3600e3,'o agendamento renova a ligação por mais 8 horas');
console.log(f?f+' FALHA(S) no total':'TUDO OK no total');
