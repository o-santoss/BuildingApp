// Admin › Pessoas › Criar conta (17/12/2026), como no Office 365.
// O administrador da empresa cria a conta de um colega: fica registado o acesso à empresa (tabela convites,
// com as regras de sempre: só o admin o pode fazer e conta para o limite de utilizadores do plano) e o
// colega recebe um email do Supabase para escolher a palavra-passe. Ao entrar, fica logo na empresa.
//
// Só esta função usa a chave service_role, e só para enviar o email de criação de conta.
// A chave fica no servidor do Supabase (variável SUPABASE_SERVICE_ROLE_KEY, posta lá pelo próprio Supabase):
// nunca vai para a app nem para o repositório.
// Publicar: supabase functions deploy criar-conta
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const PERFIS = ["admin", "construtor", "pm", "arquiteto", "engenheiro", "encarregado", "cliente"];
const resposta = (corpo: unknown, estado = 200) =>
  new Response(JSON.stringify(corpo), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resposta({ erro: "Só POST." }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const servico = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return resposta({ erro: "Sem sessão." }, 401);

  let b: any;
  try { b = await req.json(); } catch { return resposta({ erro: "Pedido inválido." }, 400); }
  const email = String(b.email || "").trim().toLowerCase();
  const nome = String(b.nome || "").trim().slice(0, 120) || null;
  const perfil = PERFIS.includes(b.perfil) ? b.perfil : "construtor";
  const papel = b.admin ? "admin" : "membro";
  const empresa = String(b.empresa_id || "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return resposta({ erro: "Email inválido." }, 400);
  if (!empresa) return resposta({ erro: "Falta a empresa." }, 400);

  // 1) Com a sessão de quem pede: as regras da base de dados decidem (só o admin da empresa, limites do plano).
  const comoEle = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: ele } = await comoEle.auth.getUser();
  if (!ele || !ele.user) return resposta({ erro: "Sem sessão." }, 401);
  const { data: adm, error: eAdm } = await comoEle.rpc("eh_admin", { e: empresa });
  if (eAdm || !adm) return resposta({ erro: "Só o administrador da empresa pode criar contas." }, 403);
  const ins = await comoEle.from("convites").insert({ empresa_id: empresa, email, nome, perfil, papel });
  if (ins.error && !/duplicate|unique/i.test(ins.error.message)) return resposta({ erro: ins.error.message }, 400);

  // 2) Com a chave de serviço: cria a conta e envia o email para escolher a palavra-passe.
  const servidor = createClient(url, servico, { auth: { persistSession: false } });
  const volta = typeof b.voltar === "string" && /^https:\/\//.test(b.voltar) ? b.voltar : undefined;
  const { error: eConv } = await servidor.auth.admin.inviteUserByEmail(email, { data: { nome }, redirectTo: volta });
  if (eConv) {
    // A pessoa já tinha conta: não se cria outra. Ao entrar com o email dela, fica logo nesta empresa.
    if (/already|registered|exists/i.test(eConv.message)) return resposta({ ok: true, jaTinhaConta: true });
    return resposta({ erro: eConv.message }, 400);
  }
  return resposta({ ok: true, jaTinhaConta: false });
});
