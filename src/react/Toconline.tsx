import { useEffect, useState } from "react";
import { L, useLegacy } from "./bridge";

// Definições → TOConline: ligar a empresa ao seu TOConline para emitir as faturas dos autos.
// As credenciais vão para a função do servidor e nunca voltam ao browser.
export default function Toconline() {
  useLegacy();
  const X = L();
  const [st, setSt] = useState<any>(null);
  const [f, setF] = useState<any>({ client_id: "", client_secret: "", oauth_url: "", api_url: "", regiao_iva: "PT", serie: "" });
  const [callback, setCallback] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const carregar = () => X.sb.rpc("toconline_estado", { p_empresa: X.empId }).then((r: any) => { if (!r.error && r.data) { setSt(r.data); setF((x: any) => ({ ...x, regiao_iva: r.data.regiao_iva || x.regiao_iva, serie: r.data.serie || x.serie })); } });
  useEffect(() => {
    carregar();
    const m = /toconline=(ok|erro)/.exec(location.hash);
    if (m) X.toast(m[1] === "ok" ? "TOConline ligado. Já pode emitir faturas dos autos aprovados." : "Não foi possível ligar ao TOConline. Confirme os dados da API e tente outra vez.");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!st) return null;
  const admin = !!st.pode_emitir;
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  const chamar = async (c: string, corpo: any) => { setOcupado(true); setMsg(""); try { return await X.tocChamar(c, corpo); } catch (e: any) { setMsg(e.message); return null; } finally { setOcupado(false); } };
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await chamar("/configurar", f);
    if (r) { setCallback(r.callback); set("client_secret", ""); X.toast("Dados do TOConline guardados. Falta autorizar."); carregar(); }
  };
  const autorizar = async () => { const r = await chamar("/autorizar", {}); if (r && r.url) location.href = r.url; };
  const desligar = async () => { if (!confirm("Desligar o TOConline? As faturas já emitidas não mudam.")) return; const r = await chamar("/desligar", {}); if (r) { X.toast("TOConline desligado."); X.tocCarregar(); } };
  return (
    <div className="card toc-card">
      <div className="ch"><h3>TOConline</h3>{st.ligado ? <span className="pill ok">Ligado</span> : st.configurado ? <span className="pill warn">Falta autorizar</span> : <span className="pill">Não ligado</span>}</div>
      <div className="cb">
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
          Com o TOConline ligado, a faturação passa a ter o botão "Emitir no TOConline": a fatura certificada é criada no seu TOConline e o número e o PDF voltam para o auto. Sem ligação, continua a exportação em CSV.
        </p>
        {st.ultimo_erro ? <div className="note" role="alert">Último erro: {st.ultimo_erro}</div> : null}
        {st.ligado ? <p style={{ fontSize: 13 }}>Ligado desde {X.fdt(st.ligado_em)}.</p> : null}
        {admin ? (
          <form onSubmit={guardar} className="toc-form">
            <p style={{ fontSize: 13, margin: "0 0 8px" }}>No TOConline, em <strong>Empresa › Configurações › Dados API</strong>, copie os dados para aqui.</p>
            <div className="eq-grid">
              <div className="fld"><label htmlFor="toc-cid">Client ID</label><input id="toc-cid" value={f.client_id} onChange={(e) => set("client_id", e.target.value)} autoComplete="off" /></div>
              <div className="fld"><label htmlFor="toc-sec">Client secret</label><input id="toc-sec" type="password" value={f.client_secret} placeholder={st.configurado ? "guardado (escreva para mudar)" : ""} onChange={(e) => set("client_secret", e.target.value)} autoComplete="new-password" /></div>
              <div className="fld"><label htmlFor="toc-oauth">Endereço OAuth</label><input id="toc-oauth" type="url" placeholder="https://…" value={f.oauth_url} onChange={(e) => set("oauth_url", e.target.value)} /></div>
              <div className="fld"><label htmlFor="toc-api">Endereço da API</label><input id="toc-api" type="url" placeholder="https://…" value={f.api_url} onChange={(e) => set("api_url", e.target.value)} /></div>
              <div className="fld"><label htmlFor="toc-reg">IVA das faturas</label>
                <select id="toc-reg" value={f.regiao_iva} onChange={(e) => set("regiao_iva", e.target.value)}>
                  <option value="PT">Continente</option><option value="PT-MA">Madeira</option><option value="PT-AC">Açores</option>
                </select>
              </div>
              <div className="fld"><label htmlFor="toc-serie">Série (opcional)</label><input id="toc-serie" value={f.serie} onChange={(e) => set("serie", e.target.value)} placeholder="a série por omissão do TOConline" /></div>
            </div>
            {callback ? <div className="note" style={{ fontSize: 13 }}>No TOConline, no campo <strong>Redirect URI</strong>, ponha: <code className="toc-cb">{callback}</code></div> : null}
            {msg ? <div className="merr" role="alert">{msg}</div> : null}
            <div className="toolbar" style={{ marginTop: 8 }}>
              <button type="submit" className="btn" disabled={ocupado}>Guardar dados</button>
              {st.configurado ? <button type="button" className="btn primary" disabled={ocupado} onClick={autorizar}>{st.ligado ? "Autorizar outra vez" : "Autorizar no TOConline"}</button> : null}
              {st.ligado ? <button type="button" className="btn" disabled={ocupado} onClick={desligar}>Desligar</button> : null}
            </div>
          </form>
        ) : <p className="muted" style={{ fontSize: 13 }}>Só um administrador da empresa liga o TOConline e emite faturas.</p>}
      </div>
    </div>
  );
}
