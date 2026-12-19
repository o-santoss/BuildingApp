import { useState } from "react";
import { L, useLegacy } from "./bridge";
import { Head } from "./Ui";
import { nomePessoa } from "./Construtor";

// O meu perfil (17/12/2026): cada pessoa muda aqui os seus dados, o email e a palavra-passe.
// Os dados pessoais ficam na própria conta (Supabase Auth), por isso não mexem em regras de acesso.
// Abre-se nas iniciais, no canto superior direito («O meu perfil»).

type Msg = { ok: boolean; txt: string } | null;
const Aviso = ({ m }: { m: Msg }) => (m ? <div className={m.ok ? "ac-msg ok" : "ac-msg erro"} role={m.ok ? "status" : "alert"} style={{ marginTop: 10 }}>{m.txt}</div> : null);

const traduzir = (e: string) => {
  const t = String(e || "");
  if (/same|different from the old/i.test(t)) return "A palavra-passe nova tem de ser diferente da atual.";
  if (/reauthenticat|recent/i.test(t)) return "Por segurança, saia e volte a entrar na conta, e depois mude a palavra-passe.";
  if (/weak|at least/i.test(t)) return "A palavra-passe é demasiado fraca. Use pelo menos 8 caracteres, com letras e números.";
  if (/already|registered|exists/i.test(t)) return "Já existe uma conta com esse email.";
  if (/invalid.*email|email.*invalid/i.test(t)) return "Esse email não parece válido.";
  if (/rate|too many/i.test(t)) return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
  return "Não foi possível guardar (" + t + ").";
};

const PERFIL_EN: Record<string, string> = {"Mostrar as palavras-passe": "Show passwords", "Apagar a minha conta": "Delete my account", "Dados pessoais": "Personal details", "Descarregar os meus dados": "Download my data", "Email de entrada": "Sign-in email", "Email novo": "New email", "Empresa com que está a trabalhar": "Company you are working with", "Empresa": "Company", "Nome": "Name", "Não sabe? Saia da conta e use «Esqueci-me da palavra-passe».": "Don't know it? Sign out and use “Forgot my password”.", "Os seus dados": "Your data", "Palavra-passe atual": "Current password", "Palavra-passe nova": "New password", "Palavra-passe": "Password", "Pelo menos 8 caracteres.": "At least 8 characters.", "Pode descarregar o que a aplicação guarda sobre si ou apagar a sua conta. Os registos das obras pertencem à empresa e ficam nela.": "You can download what the app stores about you or delete your account. Project records belong to the company and stay with it.", "Política de privacidade": "Privacy policy", "Repetir a palavra-passe": "Repeat the password", "Saia da conta neste dispositivo. Os dados ficam guardados.": "Sign out on this device. Your data stays saved.", "Sair da conta": "Sign out", "Sessão": "Session", "Telemóvel": "Mobile phone", "‹ Voltar à obra": "‹ Back to the project", "O meu perfil": "My profile", "A sua conta": "Your account", "Guardar": "Save"};
export default function Perfil() {
  useLegacy();
  const X = L();
  // dono de obra com a área em inglês (revisão de 19/12/2026)
  const tx = (t: string) => (X && X.perfil === "cliente" && X.ui && X.ui.portalLang === "en" && PERFIL_EN[t]) || t;
  const cloud = !!(X && X.mode === "cloud" && X.sb && X.eu);
  const eu = (X && X.eu) || {};
  const meta = eu.user_metadata || {};
  const [nome, setNome] = useState<string>(meta.nome || (X && X.membro && X.membro.nome) || (X ? nomePessoa(X) : ""));
  const [tel, setTel] = useState<string>(meta.telefone || "");
  const [email, setEmail] = useState<string>("");
  const [p0, setP0] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [ver, setVer] = useState(false);
  const [aGuardar, setAGuardar] = useState("");
  const [mDados, setMDados] = useState<Msg>(null);
  const [mEmail, setMEmail] = useState<Msg>(null);
  const [mPass, setMPass] = useState<Msg>(null);
  if (!X || !X.S) return null;
  const membros: any[] = X.membros || [];

  const membro = X.membro || {};
  const empresa = (membro.empresas && membro.empresas.nome) || ((X.S.config || {}).empresa || {}).nome || "";
  const papel = membro.convidado ? "Convidado de um projeto" : membro.papel === "admin" ? "Administrador da empresa" : (X.PERFIS[X.perfil] || {}).nome || "";
  const semConta = "Disponível só com uma conta real (este é o modo de testes).";

  const guardarDados = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = nome.trim();
    if (!n) { setMDados({ ok: false, txt: "Escreva o seu nome." }); return; }
    if (!cloud) { setMDados({ ok: false, txt: semConta }); return; }
    setAGuardar("dados"); setMDados(null);
    const r = await X.sb.auth.updateUser({ data: { nome: n, telefone: tel.trim() } });
    if (r.error) { setAGuardar(""); setMDados({ ok: false, txt: traduzir(r.error.message) }); return; }
    // o nome que os colegas veem (lista de utilizadores e convidados dos projetos)
    try { await X.sb.rpc("mudar_meu_nome", { p_nome: n }); } catch (er) { /* fica só na conta */ }
    if (X.membro) X.membro.nome = n;
    setAGuardar(""); setMDados({ ok: true, txt: "Dados guardados." });
    X.render();
  };
  const mudarEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { setMEmail({ ok: false, txt: "Esse email não parece válido." }); return; }
    if (v === String(eu.email || "").toLowerCase()) { setMEmail({ ok: false, txt: "Esse já é o seu email." }); return; }
    if (!cloud) { setMEmail({ ok: false, txt: semConta }); return; }
    setAGuardar("email"); setMEmail(null);
    const r = await X.sb.auth.updateUser({ email: v }, { emailRedirectTo: location.origin + location.pathname });
    setAGuardar("");
    if (r.error) { setMEmail({ ok: false, txt: traduzir(r.error.message) }); return; }
    setEmail("");
    setMEmail({ ok: true, txt: "Enviámos um email de confirmação para " + v + ". O email só muda depois de abrir esse link. Até lá, continue a entrar com o email atual." });
  };
  // Mudar a palavra-passe (18/12/2026): pede primeiro a atual, para ninguém a mudar num computador deixado com a sessão aberta.
  const mudarPass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!p0) { setMPass({ ok: false, txt: "Escreva a sua palavra-passe atual." }); return; }
    if (p1.length < 8) { setMPass({ ok: false, txt: "A palavra-passe tem de ter pelo menos 8 caracteres." }); return; }
    if (p1 !== p2) { setMPass({ ok: false, txt: "As duas palavras-passe não são iguais." }); return; }
    if (!cloud) { setMPass({ ok: false, txt: semConta }); return; }
    setAGuardar("pass"); setMPass(null);
    const c = await X.sb.auth.signInWithPassword({ email: eu.email, password: p0 });
    if (c.error) {
      setAGuardar("");
      setMPass({ ok: false, txt: /invalid|credentials/i.test(c.error.message) ? "A palavra-passe atual não está certa." : traduzir(c.error.message) });
      return;
    }
    const r = await X.sb.auth.updateUser({ password: p1 });
    setAGuardar("");
    if (r.error) { setMPass({ ok: false, txt: traduzir(r.error.message) }); return; }
    setP0(""); setP1(""); setP2("");
    setMPass({ ok: true, txt: "Palavra-passe mudada. Da próxima vez, entre com a nova." });
  };

  const ini = (nome || eu.email || "?").trim().split(/\s+/).map((w: string) => w.charAt(0)).slice(0, 2).join("").toUpperCase();
  return (
    <div className="wrap perfil">
      {X.role === "dono" ? <p style={{ margin: "0 0 8px" }}><a href="#">{tx("‹ Voltar à obra")}</a></p> : null}
      <Head eyebrow={tx("A sua conta")} title={tx("O meu perfil")} />
      <div className="card">
        <div className="cb perfil-cab">
          <span className="perfil-ini" aria-hidden="true">{ini}</span>
          <div>
            <strong>{nome || eu.email || nomePessoa(X)}</strong>
            <div className="muted">{[eu.email, papel, empresa].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
      </div>

      <form className="card" noValidate onSubmit={guardarDados}>
        <div className="ch"><h3>{tx("Dados pessoais")}</h3></div>
        <div className="cb">
          <div className="grid2">
            <div className="fld"><label htmlFor="pf-nome">{tx("Nome")}</label><input id="pf-nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} /></div>
            <div className="fld"><label htmlFor="pf-tel">{tx("Telemóvel")}</label><input id="pf-tel" type="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="Opcional" /></div>
          </div>
          <button type="submit" className="btn primary" disabled={aGuardar === "dados"}>{aGuardar === "dados" ? "A guardar…" : "Guardar dados"}</button>
          <Aviso m={mDados} />
        </div>
      </form>

      <form className="card" noValidate onSubmit={mudarEmail}>
        <div className="ch"><h3>{tx("Email de entrada")}</h3></div>
        <div className="cb">
          <p className="muted" style={{ marginTop: 0 }}>Email atual: <strong>{eu.email || "—"}</strong>. Para o mudar, escreva o novo. Enviamos um link de confirmação para esse endereço.</p>
          <div className="grid2">
            <div className="fld"><label htmlFor="pf-email">{tx("Email novo")}</label><input id="pf-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          </div>
          <button type="submit" className="btn" disabled={aGuardar === "email" || !email.trim()}>{aGuardar === "email" ? "A enviar…" : "Mudar email"}</button>
          <Aviso m={mEmail} />
        </div>
      </form>

      <form className="card" noValidate onSubmit={mudarPass}>
        <div className="ch"><h3>{tx("Palavra-passe")}</h3></div>
        <div className="cb">
          <div className="grid2">
            <div className="fld"><label htmlFor="pf-p0">{tx("Palavra-passe atual")}</label><input id="pf-p0" type={ver ? "text" : "password"} autoComplete="current-password" value={p0} onChange={(e) => setP0(e.target.value)} aria-describedby="pf-p0-ajuda" /><small id="pf-p0-ajuda">{tx("Não sabe? Saia da conta e use «Esqueci-me da palavra-passe».")}</small></div>
            <div className="fld" aria-hidden="true" />
            <div className="fld"><label htmlFor="pf-p1">{tx("Palavra-passe nova")}</label><input id="pf-p1" type={ver ? "text" : "password"} autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} aria-describedby="pf-p-ajuda" /><small id="pf-p-ajuda">{tx("Pelo menos 8 caracteres.")}</small></div>
            <div className="fld"><label htmlFor="pf-p2">{tx("Repetir a palavra-passe")}</label><input id="pf-p2" type={ver ? "text" : "password"} autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} /></div>
          </div>
          <label className="perfil-ver"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar as palavras-passe</label>
          <button type="submit" className="btn primary" disabled={aGuardar === "pass" || !p0 || !p1}>{aGuardar === "pass" ? "A guardar…" : "Mudar palavra-passe"}</button>
          <Aviso m={mPass} />
        </div>
      </form>

      {cloud && membros.length > 1 ? (
        <div className="card">
          <div className="ch"><h3>{tx("Empresa")}</h3></div>
          <div className="cb">
            <div className="fld" style={{ maxWidth: 360 }}><label htmlFor="pf-emp">{tx("Empresa com que está a trabalhar")}</label>
              <select id="pf-emp" value={X.empId || ""} onChange={(e) => { try { localStorage.setItem("lpjcd-empresa", e.target.value); } catch (er) { /* sem armazenamento */ } location.reload(); }}>
                {membros.map((m: any) => <option key={m.empresa_id} value={m.empresa_id}>{(m.empresas && m.empresas.nome) || m.empresa_id}</option>)}
              </select>
            </div>
          </div>
        </div>
      ) : null}

      {/* Os seus dados (17/12/2026): saíram da janela «A sua conta», que deixou de existir */}
      {cloud ? (
        <div className="card">
          <div className="ch"><h3>{tx("Os seus dados")}</h3></div>
          <div className="cb">
            <p className="muted" style={{ marginTop: 0 }}>{tx("Pode descarregar o que a aplicação guarda sobre si ou apagar a sua conta. Os registos das obras pertencem à empresa e ficam nela.")}</p>
            <div className="toolbar">
              <button type="button" className="btn" data-act="meusDados">{tx("Descarregar os meus dados")}</button>
              <a className="btn" href="privacidade.html" target="_blank" rel="noopener">{tx("Política de privacidade")}</a>
              <button type="button" className="btn danger" data-act="apagarConta">{tx("Apagar a minha conta")}</button>
            </div>
          </div>
        </div>
      ) : null}

      {cloud ? (
        <div className="card">
          <div className="ch"><h3>{tx("Sessão")}</h3></div>
          <div className="cb perfil-sessao">
            <p className="muted" style={{ margin: 0 }}>{tx("Saia da conta neste dispositivo. Os dados ficam guardados.")}</p>
            <button type="button" className="btn danger" data-act="sair">{tx("Sair da conta")}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
