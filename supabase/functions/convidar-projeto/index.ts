// Projeto › Pessoas e convites › Convidar (17/12/2026).
// 1) Com a sessão de quem convida, grava o convite (as regras de sempre: só o administrador ou o responsável
//    do projeto convidam; limite de convidados com edição). O convite fica à espera de ser aceite.
// 2) Envia um email à pessoa convidada:
//    - sem conta: o email de criação de conta do Supabase (modelo «Invite user»), com os dados do convite
//      (motivo = "projeto", projeto, papel, quem convidou) para o modelo poder dizer «Foi convidado para…»;
//    - com conta: o email de entrada do Supabase (modelo «Magic Link»). Ao entrar, vê o convite na app.
// Só a criação de conta usa a chave service_role, que fica no servidor do Supabase (nunca na app nem no repositório).
// Publicar: supabase functions deploy convidar-projeto
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const PAPEIS = ["responsavel", "cliente", "arquiteto", "engenheiro", "construtor", "fiscalizacao", "pm", "encarregado", "outro"];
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
  const papel = PAPEIS.includes(b.papel) ? b.papel : "outro";
  const empresa = String(b.empresa_id || "");
  const ref = String(b.ref || "");
  const projeto = String(b.projeto || "").slice(0, 160);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return resposta({ erro: "Email inválido." }, 400);
  if (!empresa || !ref) return resposta({ erro: "Falta o projeto." }, 400);

  // 1) o convite, com a sessão de quem convida (as regras da base de dados decidem)
  const comoEle = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: ele } = await comoEle.auth.getUser();
  if (!ele || !ele.user) return resposta({ erro: "Sem sessão." }, 401);
  const { data: gere } = await comoEle.rpc("gere_projeto", { e: empresa, p_ref: ref });
  if (!gere) return resposta({ erro: "Só o administrador ou o responsável do projeto podem convidar." }, 403);
  const ins = await comoEle.from("projeto_membros").insert({ empresa_id: empresa, ref, email, nome, papel, interno: false }).select("id").single();
  if (ins.error) return resposta({ erro: /duplicate|unique/i.test(ins.error.message) ? "Essa pessoa já foi convidada para este projeto." : ins.error.message }, 400);

  // 2) o email
  const volta = typeof b.voltar === "string" && /^https:\/\//.test(b.voltar) ? b.voltar : undefined;
  const quem = (ele.user.user_metadata && ele.user.user_metadata.nome) || ele.user.email;
  const servidor = createClient(url, servico, { auth: { persistSession: false } });
  const conv = await servidor.auth.admin.inviteUserByEmail(email, { data: { nome, motivo: "projeto", projeto, papel, convidado_por: quem }, redirectTo: volta });
  if (!conv.error) return resposta({ ok: true, id: ins.data.id, email: "conta_nova" });
  if (/already|registered|exists/i.test(conv.error.message)) {
    // quem já tem conta volta à app sem a página «Conta registada com sucesso»
    const ent = await comoEle.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: volta && volta.replace(/\?conta-registada$/, "") } });
    return resposta({ ok: true, id: ins.data.id, email: ent.error ? "nao_enviado" : "entrada" });
  }
  return resposta({ ok: true, id: ins.data.id, email: "nao_enviado", aviso: conv.error.message });
});
