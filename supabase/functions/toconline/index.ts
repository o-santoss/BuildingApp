// Função do servidor (Supabase Edge Function, Deno): ligação de cada empresa ao TOConline.
// Publicar com: supabase functions deploy toconline
// Segredos (supabase secrets set …): SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (já existem),
//   TOC_STATE_SECRET (texto aleatório longo), APP_URL (endereço da app, para voltar depois de autorizar).
//
// Caminhos (todos sob /functions/v1/toconline):
//   POST /configurar  {empresa, client_id, client_secret, oauth_url, api_url, regiao_iva, serie}  (administrador)
//   POST /autorizar   {empresa} → {url}: a app abre esse endereço; o TOConline pede para autorizar e volta a /callback
//   GET  /callback?code=…&state=…  → troca o código por tokens e volta à app (#definicoes)
//   POST /emitir      {empresa, auto_id, fatura}  (administrador) → emite a fatura FT do auto e guarda n.º e PDF
//   POST /desligar    {empresa}  (administrador)
//   POST /manter      (agendamento, cabeçalho x-cron-secret) renova os tokens de todas as empresas ligadas
// Nenhuma credencial nem token volta para o browser.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corpoFatura, corpoCliente, lerDocumento, clienteDaLista, urlDoPdf, problemasFatura, type FaturaAuto } from "../_shared/toconline_map.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STATE_SECRET = Deno.env.get("TOC_STATE_SECRET") || "";
const APP_URL = Deno.env.get("APP_URL") || "";
const CALLBACK = `${URL_SB}/functions/v1/toconline/callback`;

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const erro = (msg: string, status = 400) => json({ erro: msg }, status);
const admin = createClient(URL_SB, SERVICE, { auth: { persistSession: false } });

// ---------- "state" assinado (liga a autorização à empresa e expira em 15 minutos) ----------
async function hmac(txt: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(STATE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(txt));
  return btoa(String.fromCharCode(...new Uint8Array(s))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" }[c]!));
}
async function assinar(empresa: string) { const p = `${empresa}.${Date.now() + 15 * 60e3}`; return `${p}.${await hmac(p)}`; }
async function verificar(state: string): Promise<string | null> {
  const [e, exp, sig] = String(state || "").split(".");
  if (!e || !exp || !sig || Number(exp) < Date.now()) return null;
  return (await hmac(`${e}.${exp}`)) === sig ? e : null;
}

// ---------- quem pede: utilizador com sessão e administrador da empresa ----------
async function eAdmin(req: Request, empresa: string) {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!jwt || !empresa) return null;
  const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false } });
  const { data: user } = await u.auth.getUser(jwt);
  if (!user || !user.user) return null;
  const { data: ok } = await u.rpc("eh_admin", { e: empresa });
  return ok ? user.user : null;
}

// ---------- tokens ----------
async function ligacao(empresa: string) {
  const { data } = await admin.from("toconline_ligacoes").select("*").eq("empresa_id", empresa).maybeSingle();
  return data;
}
async function pedirToken(l: any, corpo: Record<string, string>) {
  const r = await fetch(`${l.oauth_url.replace(/\/$/, "")}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", Authorization: "Basic " + btoa(`${l.client_id}:${l.client_secret}`) },
    body: new URLSearchParams({ ...corpo, scope: "commercial" }),
  });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) throw new Error("O TOConline recusou a autorização (" + r.status + "). Volte a ligar a conta em Definições.");
  const agora = Date.now();
  await admin.from("toconline_ligacoes").update({
    access_token: t.access_token,
    refresh_token: t.refresh_token || l.refresh_token,
    expira_em: new Date(agora + (Number(t.expires_in) || 14400) * 1000 - 60e3).toISOString(),
    // o refresh token dura 8 horas (documentação do TOConline); cada renovação devolve um novo
    refresh_ate: t.refresh_token ? new Date(agora + 8 * 3600e3 - 60e3).toISOString() : l.refresh_ate,
    ultimo_erro: null, atualizado_em: new Date().toISOString(),
  }).eq("empresa_id", l.empresa_id);
  return t.access_token as string;
}
async function tokenValido(l: any) {
  if (l.access_token && l.expira_em && new Date(l.expira_em).getTime() > Date.now()) return l.access_token as string;
  if (!l.refresh_token || (l.refresh_ate && new Date(l.refresh_ate).getTime() < Date.now()))
    throw new Error("A ligação ao TOConline expirou. Um administrador tem de a autorizar outra vez em Definições.");
  return await pedirToken(l, { grant_type: "refresh_token", refresh_token: l.refresh_token });
}
async function api(l: any, token: string, metodo: string, caminho: string, corpo?: unknown) {
  const r = await fetch(`${l.api_url.replace(/\/$/, "")}${caminho}`, {
    method: metodo,
    headers: { "Content-Type": "application/vnd.api+json", Accept: "application/json", Authorization: `Bearer ${token}` },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const txt = await r.text();
  let dados: any = null;
  try { dados = txt ? JSON.parse(txt) : null; } catch { dados = txt; }
  if (!r.ok) {
    const det = dados && dados.errors ? dados.errors.map((e: any) => e.detail || e.title).join("; ") : String(txt).slice(0, 300);
    throw new Error(`TOConline respondeu ${r.status}: ${det}`);
  }
  return dados;
}

// ---------- caminhos ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caminho = new URL(req.url).pathname.replace(/^.*\/toconline/, "") || "/";
  try {
    if (caminho === "/callback" && req.method === "GET") {
      const q = new URL(req.url).searchParams;
      const empresa = await verificar(q.get("state") || "");
      const volta = (r: string) => Response.redirect(`${APP_URL}#definicoes?toconline=${r}`, 302);
      if (!empresa || !q.get("code")) return volta("erro");
      const l = await ligacao(empresa);
      if (!l) return volta("erro");
      try {
        await pedirToken(l, { grant_type: "authorization_code", code: q.get("code")! });
        await admin.from("toconline_ligacoes").update({ ligado_em: new Date().toISOString() }).eq("empresa_id", empresa);
        return volta("ok");
      } catch (e) {
        await admin.from("toconline_ligacoes").update({ ultimo_erro: String((e as Error).message) }).eq("empresa_id", empresa);
        return volta("erro");
      }
    }
    if (req.method !== "POST") return erro("Pedido inválido.", 405);
    // Manter as ligações vivas: o "refresh token" do TOConline só dura 8 horas. Um agendamento (pg_cron,
    // de 3 em 3 horas) chama este caminho com o cabeçalho x-cron-secret = TOC_STATE_SECRET.
    if (caminho === "/manter") {
      if (!STATE_SECRET || req.headers.get("x-cron-secret") !== STATE_SECRET) return erro("Sem permissão.", 403);
      const { data: ls } = await admin.from("toconline_ligacoes").select("*");
      let renovadas = 0, falhas = 0;
      for (const l of ls || []) {
        if (!l.refresh_token || !l.refresh_ate || new Date(l.refresh_ate).getTime() < Date.now()) continue;
        try { await pedirToken(l, { grant_type: "refresh_token", refresh_token: l.refresh_token }); renovadas++; }
        catch (e) { falhas++; await admin.from("toconline_ligacoes").update({ ultimo_erro: String((e as Error).message) }).eq("empresa_id", l.empresa_id); }
      }
      return json({ renovadas, falhas });
    }
    const b = await req.json().catch(() => ({}));
    const user = await eAdmin(req, b.empresa);
    if (!user) return erro("Só um administrador da empresa pode fazer isto.", 403);

    if (caminho === "/configurar") {
      const okUrl = (u: string) => /^https:\/\/[^\s]+$/.test(String(u || ""));
      if (!b.client_id || !okUrl(b.oauth_url) || !okUrl(b.api_url)) return erro("Preencha o client ID, o endereço OAuth e o endereço da API (https://…).");
      const atual = await ligacao(b.empresa);
      const novo: Record<string, unknown> = {
        empresa_id: b.empresa, client_id: String(b.client_id).trim(), oauth_url: String(b.oauth_url).trim(), api_url: String(b.api_url).trim(),
        regiao_iva: ["PT", "PT-MA", "PT-AC"].includes(b.regiao_iva) ? b.regiao_iva : "PT", serie: b.serie ? String(b.serie).trim() : null,
        atualizado_em: new Date().toISOString(),
      };
      if (b.client_secret) novo.client_secret = String(b.client_secret).trim();
      else if (!atual || !atual.client_secret) return erro("Falta o client secret.");
      // credenciais novas: obriga a autorizar outra vez
      if (!atual || atual.client_id !== novo.client_id || b.client_secret) Object.assign(novo, { access_token: null, refresh_token: null, expira_em: null, refresh_ate: null, ligado_em: null });
      const { error } = await admin.from("toconline_ligacoes").upsert(novo);
      if (error) return erro(error.message, 500);
      return json({ ok: true, callback: CALLBACK });
    }
    if (caminho === "/autorizar") {
      const l = await ligacao(b.empresa);
      if (!l || !l.client_id) return erro("Guarde primeiro os dados da API do TOConline.");
      const u = new URL(`${l.oauth_url.replace(/\/$/, "")}/auth`);
      u.search = new URLSearchParams({ client_id: l.client_id, redirect_uri: CALLBACK, response_type: "code", scope: "commercial", state: await assinar(b.empresa) }).toString();
      return json({ url: u.toString() });
    }
    if (caminho === "/desligar") {
      await admin.from("toconline_ligacoes").update({ access_token: null, refresh_token: null, expira_em: null, refresh_ate: null, ligado_em: null }).eq("empresa_id", b.empresa);
      return json({ ok: true });
    }
    if (caminho === "/emitir") {
      // 1. o auto: da empresa, aprovado (com aprovação registada) e ainda não faturado
      const { data: reg } = await admin.from("registos").select("dados,obra_id").eq("empresa_id", b.empresa).eq("colecao", "autos").eq("id", b.auto_id).maybeSingle();
      if (!reg) return erro("Auto não encontrado.", 404);
      const a = reg.dados as any;
      if (a.estado !== "aprovado") return erro("Só se fatura um auto aprovado.");
      const f = b.fatura as FaturaAuto;
      const probs = problemasFatura(f || ({} as FaturaAuto));
      if (probs.length) return erro(probs.join(" "));
      // 2. reservar (impede faturar o mesmo auto duas vezes, mesmo com dois cliques)
      const { data: env, error: eRes } = await admin.from("toconline_envios").insert({ empresa_id: b.empresa, colecao: "autos", registo_id: b.auto_id, estado: "em_curso", total: f.valor, por: user.id }).select("id").single();
      if (eRes) return erro("Este auto já foi faturado no TOConline, ou está a ser faturado agora.", 409);
      let doc: { id: string | null; numero: string | null; total: number | null } | null = null;
      try {
        const l = await ligacao(b.empresa);
        if (!l) throw new Error("A empresa não está ligada ao TOConline.");
        const token = await tokenValido(l);
        // 3. cliente pelo NIF (cria se não existir)
        const nif = String(f.clienteNif).replace(/\D/g, "");
        let cid = clienteDaLista(await api(l, token, "GET", `/customers?filter[tax_registration_number]=${nif}`), nif);
        // (os caminhos são relativos ao "endereço da API" da empresa; a documentação mostra a criação de documentos
        //  em /api/v1/commercial_sales_documents e o resto sem prefixo: experimenta os dois, a confirmar numa empresa de teste)
        if (!cid) cid = lerDocumento(await api(l, token, "POST", "/customers", corpoCliente(f))).id;
        // 4. a fatura (fica finalizada no TOConline: não se apaga nem se altera; corrige-se com nota de crédito)
        const corpo = corpoFatura(f, { customerId: cid ?? undefined, serie: l.serie, regiaoIva: l.regiao_iva });
        let resp: any;
        try { resp = await api(l, token, "POST", "/api/v1/commercial_sales_documents", corpo); }
        catch (e) { if (!/respondeu 404/.test(String((e as Error).message))) throw e; resp = await api(l, token, "POST", "/commercial_sales_documents", corpo); }
        doc = lerDocumento(resp);
        if (!doc.id) throw new Error("O TOConline não devolveu o documento criado.");
        // 5. o PDF, guardado nos anexos da empresa
        let anexo: any = null;
        try {
            const pdf = urlDoPdf(await api(l, token, "GET", `/url_for_print/${doc.id}?filter[type]=Document&filter[copies]=1`));
          if (pdf) {
            const bin = await (await fetch(pdf)).arrayBuffer();
            const path = `${b.empresa}/toc-${doc.id}.pdf`;
            const up = await admin.storage.from("anexos").upload(path, new Uint8Array(bin), { contentType: "application/pdf", upsert: true });
            if (!up.error) anexo = { id: path, sb: 1, nome: `Fatura ${doc.numero || doc.id}.pdf`, tipo: "application/pdf", tam: bin.byteLength };
          }
        } catch { /* sem PDF: o número fica registado e o PDF tira-se no TOConline */ }
        // 6. o auto passa a faturado, com o n.º e o PDF
        const hoje = new Date().toISOString().slice(0, 10);
        const numero = doc.numero || `TOConline ${doc.id}`;
        const novo = { ...a, estado: "faturado", faturaNum: numero, faturaData: hoje, exportadoEm: new Date().toISOString(), faturaToc: { id: doc.id, total: doc.total }, ...(anexo ? { faturaAnexo: anexo } : {}) };
        await admin.from("registos").update({ dados: novo }).eq("empresa_id", b.empresa).eq("colecao", "autos").eq("id", b.auto_id);
        await admin.from("toconline_envios").update({ estado: "ok", toc_id: doc.id, numero: novo.faturaNum, total: doc.total ?? f.valor }).eq("id", env.id);
        return json({ ok: true, numero: novo.faturaNum, toc_id: doc.id, pdf: !!anexo });
      } catch (e) {
        const msg = String((e as Error).message || e);
        if (doc && doc.id) {
          // a fatura JÁ existe no TOConline: nunca deixar emitir outra; regista o que se sabe e avisa
          await admin.from("toconline_envios").update({ estado: "ok", toc_id: doc.id, numero: doc.numero, erro: "Fatura criada; falhou depois: " + msg }).eq("id", env.id);
          return json({ ok: true, numero: doc.numero || `TOConline ${doc.id}`, toc_id: doc.id, pdf: false, aviso: "A fatura foi criada no TOConline, mas não consegui atualizar tudo na app: " + msg });
        }
        await admin.from("toconline_envios").update({ estado: "erro", erro: msg }).eq("id", env.id);
        await admin.from("toconline_ligacoes").update({ ultimo_erro: msg }).eq("empresa_id", b.empresa);
        return erro(msg, 502);
      }
    }
    return erro("Caminho desconhecido.", 404);
  } catch (e) {
    return erro(String((e as Error).message || e), 500);
  }
});
