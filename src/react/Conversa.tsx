import { useEffect, useRef, useState } from "react";
import { cx } from "./bridge";
import { camposCanal, ehPessoas, marcarVista } from "./conversas";
import type { Pessoa } from "./conversas";
import { eu } from "./Tarefas";

// Conversa de uma obra, usada dos dois lados: no portal do dono de obra (lado "cliente")
// e na área do cliente da ficha da obra (lado "equipa", com a conversa interna à parte).
export type Tf = (k: string) => string;
function Miniatura({ X, a, alt }: { X: any; a: any; alt?: string }) {
  const u = X.isImg(a) ? X.axUrl(a) : "";
  return u ? <img src={u} alt={alt || ""} loading="lazy" style={{ maxHeight: 140, maxWidth: 220, borderRadius: 6, display: "block" }} /> : <span className="muted">{(a && a.nome) || "fotografia"}</span>;
}
export default function Conversa({ X, ob, lado, canal, com, T, ed, autor }: { X: any; ob: any; lado: "cliente" | "equipa"; canal: string; com?: Pessoa[]; T: Tf; ed: boolean; autor?: string }) {
  const ms = X.msgsOb(ob, canal);
  const [texto, setTexto] = useState("");
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  const [quem, setQuem] = useState<string>(autor || X.ui.msgAutor || "");
  const fileRef = useRef<HTMLInputElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const campoLida = lado === "cliente" ? "lidaCliente" : "lidaEquipa";
  const outro = lado === "cliente" ? "equipa" : "cliente";
  // marcar como lidas as mensagens do outro lado (na conversa interna não há "outro lado")
  useEffect(() => {
    if (canal === "cliente") {
      const porLer = ms.filter((m: any) => m.lado === outro && !m[campoLida]);
      if (porLer.length) {
        porLer.forEach((m: any) => X.put("mensagens", m.id, { ...X.S.mensagens[m.id], [campoLida]: X.nowIso() }));
        X.render();
      }
    }
    if (marcarVista(X, ob.id, canal, ms)) X.render();
    if (fim.current) fim.current.scrollTop = fim.current.scrollHeight;
  });
  const equipa: string[] = lado === "equipa" && X.equipaOb ? X.equipaOb(ob) : [];
  const pessoas = ehPessoas(canal);
  const nomeAutor = lado === "cliente" ? X.cliNome(ob) : pessoas ? eu(X).nome : autor || quem || equipa[0] || "Equipa";
  const lig = X.ui.msgLig && X.ui.msgLig.ob === ob.id ? X.ui.msgLig : null;
  const enviar = async () => {
    const t = texto.trim();
    if (!t && !ficheiro) { X.toast(T("escreva")); return; }
    if (lado === "equipa") X.ui.msgAutor = nomeAutor;
    const id = X.msgAdd(ob, { ...camposCanal(canal, com), ...(lado === "equipa" ? { autorId: eu(X).id } : {}), lado, autor: nomeAutor, texto: t, lig: lig ? { c: lig.c, id: lig.id, label: lig.label } : null });
    const f = ficheiro;
    setTexto(""); setFicheiro(null); X.ui.msgLig = null; X.render();
    if (f) {
      try { const a = await X.storeFile(f); X.put("mensagens", id, { ...X.S.mensagens[id], anexo: a }); X.render(); } catch (e) { X.toast(X.anexoErr(e)); }
    }
    X.toast(T("msgEnviada"));
  };
  return (
    <div className="card conversa">
      {canal === "interno" ? <div className="cb note" style={{ margin: 0 }}>O cliente não vê esta conversa.</div> : null}
      {pessoas ? <div className="cb note" style={{ margin: 0 }}>Conversa entre {(com || []).map((p) => p.nome).join(", ")}. Fica no arquivo de mensagens da obra, onde a equipa da obra a pode consultar.</div> : null}
      <div className="cb mlist" ref={fim}>
        {ms.length ? ms.map((m: any) => (
          <div key={m.id} className={cx("msg", (pessoas ? m.autorId === eu(X).id : m.lado === lado) && "me")} data-msg={m.id}>
            <div className="mh2"><strong>{m.autor || (m.lado === "cliente" ? "Cliente" : "Equipa")}</strong> <span className="muted">{X.fdt(m.em)}</span></div>
            {m.lig && m.lig.label ? (
              <div style={{ fontSize: 11.5 }}>
                <a href="#" data-act="msgGo" data-id={m.id}>{T("sobre")}: {m.lig.label}</a>
                {lado === "equipa" && m.lado === "cliente" && ed ? <> · <a href="#" data-act="msgResp" data-id={m.id}>Responder sobre isto</a></> : null}
              </div>
            ) : null}
            <div style={{ whiteSpace: "pre-wrap" }}>{m.texto || ""}</div>
            {m.anexo && m.anexo.id ? (
              X.isImg(m.anexo)
                ? <button type="button" className="pf" style={{ maxWidth: 220, marginTop: 6 }} onClick={() => X.openAnexo(m.anexo)}><Miniatura X={X} a={m.anexo} alt={m.anexo.nome} /></button>
                : <div style={{ marginTop: 6 }}><button type="button" className="btn sm" onClick={() => X.openAnexo(m.anexo)}>{m.anexo.nome || "ficheiro"}</button></div>
            ) : null}
            {m.trad ? <div className="mtr"><span className="muted">{T("traducao")}:</span> {m.trad}</div> : null}
          </div>
        )) : <p className="muted">{T("semMsgs")}</p>}
      </div>
      {ed ? (
        <div className="cb mcomp" style={{ borderTop: "1px solid var(--line)" }}>
          {lig ? <div className="note" style={{ margin: "0 0 6px" }}>{T("sobre")}: {lig.label} <button type="button" className="btn sm" aria-label="Tirar a ligação" onClick={() => { X.ui.msgLig = null; X.render(); }}>×</button></div> : null}
          {lado === "equipa" && !autor && !pessoas && equipa.length > 1 ? (
            <div className="toolbar" style={{ marginBottom: 6 }}>
              <label className="muted" htmlFor={"msg-autor-" + ob.id} style={{ fontSize: 12 }}>Quem escreve</label>
              <select id={"msg-autor-" + ob.id} style={{ width: "auto" }} value={nomeAutor} onChange={(e) => setQuem(e.target.value)}>{equipa.map((n) => <option key={n}>{n}</option>)}</select>
            </div>
          ) : null}
          <textarea id="msg-txt" rows={3} placeholder={T("escreva")} aria-label={T("escreva")} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="toolbar" style={{ marginTop: 6, justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => fileRef.current && fileRef.current.click()}>{T("anexar")}</button>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => setFicheiro((e.target.files && e.target.files[0]) || null)} />
            <span className="muted" style={{ fontSize: 12 }}>{ficheiro ? ficheiro.name : ""}</span>
            <button type="button" className="btn primary" data-k="enviar" onClick={enviar}>{T("enviar")}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
