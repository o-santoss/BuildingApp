import { useState } from "react";
import { Empty } from "./Ui";
import { escreveEm } from "./escreveMensagens";
import { deEngenharia, especsPara, fasesPara } from "./Desenhos";

// Documentos e ficheiros dos projetos (02/01/2027): dossiês técnicos, memórias e ficheiros de trabalho (DWG, PLN, DWF…).
// Não são folhas: só têm nome e data, sem número nem legenda. Guardam-se em "documentos", sempre fora da vista do cliente
// (visivel: false), com a especialidade e a fase. A app guarda e descarrega; não abre DWG, PLN nem DWF.
export const ehFolha = (f: File) => /\.(pdf|png|jpe?g|webp)$/i.test(f.name) || /^image\/(png|jpeg|webp)$/.test(f.type) || f.type === "application/pdf";
export const TIPOS_TECNICOS = ".dwg,.dxf,.dwf,.dwfx,.pln,.pla";
const ACEITES = "application/pdf,image/*,.doc,.docx,.xls,.xlsx,.zip," + TIPOS_TECNICOS;
export const aceite = (f: File) => ehFolha(f) || /\.(docx?|xlsx?|zip|dwg|dxf|dwfx?|pln|pla)$/i.test(f.name);
const ext = (n: string) => ((String(n || "").match(/\.([a-z0-9]{1,5})$/i) || ["", "ficheiro"])[1] as string).toUpperCase();
const semExt = (n: string) => n.replace(/\.[a-z0-9]{1,5}$/i, "");
const tamanho = (b: number) => (b ? (b / 1e6 < 0.1 ? Math.max(1, Math.round(b / 1e3)) + " KB" : (b / 1e6).toFixed(1).replace(".", ",") + " MB") : "");
export const ficheirosDe = (X: any) => X.list("documentos").filter((d: any) => d.projeto);

export function BotaoFicheiros({ cls, escolher }: { cls: string; escolher: (fs: File[]) => void }) {
  return <label className={cls}>Carregar documentos<input type="file" multiple accept={ACEITES} hidden onChange={(e) => { const fs = Array.from(e.target.files || []); e.target.value = ""; if (fs.length) escolher(fs); }} /></label>;
}

export function ListaFicheiros({ X, lista, carregar }: { X: any; lista: any[]; carregar: React.ReactNode }) {
  const fase = (k: string) => String((X.DES_FASES.find((x: any) => x[0] === k) || ["", ""])[1]).split(" · ").pop();
  const apagar = (d: any) => X.askConfirm("Apagar " + d.titulo + "?", "Apagar", () => { X.del("documentos", d.id); X.render(); });
  if (!lista.length) return <div className="card"><Empty t="Ainda não há documentos aqui" p="Guarde dossiês técnicos, memórias e ficheiros de trabalho (DWG, PLN, DWF). Só precisam de nome e data.">{carregar}</Empty></div>;
  return (
    <div className="card fd-lista">
      {[...lista].sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(a.titulo).localeCompare(String(b.titulo), "pt")).map((d) => (
        <div key={d.id} className="fd-l" data-doc={d.id}>
          <b className="fd-tipo">{ext(d.anexo && d.anexo.nome)}</b>
          <span className="fd-nome"><strong>{d.titulo}</strong><small className="muted">{[d.especialidade, fase(d.fase), X.fdate(d.data), (X.S.obras[d.obraId] || {}).codigo, tamanho(d.anexo && d.anexo.tam)].filter(Boolean).join(" · ")}</small></span>
          {escreveEm(X, d.obraId, "documentos") ? <button type="button" className="btn sm" onClick={() => apagar(d)}>Apagar</button> : null}
          <button type="button" className="btn sm primary" onClick={() => X.openAnexo(d.anexo)}>{/\.(pdf|png|jpe?g|webp)$/i.test((d.anexo && d.anexo.nome) || "") ? "Abrir" : "Descarregar"}</button>
        </div>
      ))}
    </div>
  );
}

export function GuardarFicheiros({ X, ficheiros, obraIni, espIni, faseIni, consultar, fechar }: { X: any; ficheiros: File[]; obraIni: string; espIni: string; faseIni: string; consultar: boolean; fechar: (guardou?: boolean) => void }) {
  const obras = X.list("obras").filter((o: any) => !o.arquivada && escreveEm(X, o.id, "documentos")).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const [obraId, setObra] = useState(obras.some((o: any) => o.id === obraIni) ? obraIni : obras.length === 1 ? obras[0].id : "");
  const [espE, setEsp] = useState(espIni);
  const especs = especsPara(X, obraId, consultar), esp = especs.length === 1 ? especs[0] : especs.includes(espE) ? espE : "";
  const [faseE, setFase] = useState(faseIni || "exe");
  const fases = fasesPara(X, deEngenharia(X, obraId, esp, consultar)), fase = fases.some(([k]) => k === faseE) ? faseE : "exe";
  const [data, setData] = useState(X.today());
  const [linhas, setLinhas] = useState(ficheiros.map((f) => ({ f, nome: semExt(f.name), feito: false })));
  const [prog, setProg] = useState("");
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obraId) { X.toast("Escolha a obra."); return; }
    if (!esp) { X.toast("Escolha a especialidade."); return; }
    if (!data) { X.toast("Indique a data."); return; }
    if (linhas.some((l) => !l.nome.trim())) { X.toast("Falta o nome de um documento."); return; }
    const me = { id: X.eu ? X.eu.id : "", nome: (X.membro && X.membro.nome) || "" };
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (l.feito) continue; // se a rede falhar a meio, não volta a guardar os que já foram
      setProg("A guardar " + (i + 1) + " de " + linhas.length + "…");
      try {
        const anexo = await X.storeFile(l.f), id = X.uid();
        X.put("documentos", id, { id, obraId, projeto: true, pasta: "Outros", titulo: l.nome.trim(), especialidade: esp, fase, data, visivel: false, autor: me.nome, anexo });
        l.feito = true;
      } catch (er: any) {
        setProg("");
        X.toast(/maximum|too large|size/i.test(String((er && er.message) || "")) || (er && er.code === "toobig") ? "«" + l.f.name + "» (" + tamanho(l.f.size) + ") é maior do que o armazenamento da app aceita." : "Não foi possível guardar «" + l.f.name + "». Tente outra vez.");
        return;
      }
    }
    X.toast(linhas.length === 1 ? "Documento guardado." : linhas.length + " documentos guardados."); X.render(); fechar(true);
  };
  return (
    <div className="ov" onKeyDown={(e) => { if (e.key === "Escape" && !prog) fechar(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="fd-tit">
        <form onSubmit={guardar}>
          <div className="mh"><h2 id="fd-tit">Guardar documentos</h2><button type="button" className="x" aria-label="Fechar" disabled={!!prog} onClick={() => fechar()}>×</button></div>
          <div className="mb">
            <div className="grid2">
              <div className="fld"><label htmlFor="fd-obra">Obra *</label><select id="fd-obra" value={obraId} onChange={(e) => setObra(e.target.value)}><option value="">Escolher…</option>{obras.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}</select></div>
              {especs.length > 1 ? <div className="fld"><label htmlFor="fd-esp">Especialidade *</label><select id="fd-esp" value={esp} onChange={(e) => setEsp(e.target.value)}><option value="">Escolher…</option>{especs.map((x) => <option key={x} value={x}>{x}</option>)}</select></div> : null}
              <div className="fld"><label htmlFor="fd-fase">Fase</label><select id="fd-fase" value={fase} onChange={(e) => setFase(e.target.value)}>{fases.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="fld"><label htmlFor="fd-data">Data</label><input id="fd-data" type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
            </div>
            {linhas.map((l, i) => (
              <div key={i} className="fld"><label htmlFor={"fd-n" + i}>Nome · {ext(l.f.name)} · {tamanho(l.f.size)}</label><input id={"fd-n" + i} value={l.nome} disabled={!!prog} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} /></div>
            ))}
            <p className="muted">Ficam só para a equipa; o cliente não os vê. Para medir e pôr notas num desenho, carregue também o PDF.</p>
          </div>
          <div className="mf"><button type="button" className="btn" disabled={!!prog} onClick={() => fechar()}>Cancelar</button><button type="submit" className="btn primary" disabled={!!prog}>{prog || "Guardar"}</button></div>
        </form>
      </div>
    </div>
  );
}
