import { DesenhosAbas } from "./DesenhosObra";
import { podeDecidir } from "./Pessoas";
import { useSeguirFiltro } from "./filtro";
import { useEffect, useMemo, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { Pill, Kpi, Head, Empty, NoAccess } from "./Ui";
import { marcarSubstituido } from "./marcaSubstituido";
import { vistosDe, quando } from "./vistos";

// Desenhos com versões. Cada registo de "desenhos" é uma revisão; as revisões com o mesmo número,
// na mesma obra, formam o histórico de um desenho. Ao aprovar uma revisão, a aprovada anterior passa a substituída
// (a mesma regra que a área do cliente e a Obra do dia já usam: só veem a revisão aprovada).

const ESTADOS: Record<string, [string, string]> = { estudo: ["Em estudo", "warn"], aprovado: ["Aprovado", "ok"], substituido: ["Substituído", ""] };
const ESPECIALIDADES = ["Arquitetura", "Estruturas", "Águas e esgotos", "Eletricidade", "Telecomunicações (ITED)", "AVAC", "Gás", "Segurança contra incêndio", "Paisagismo", "Outra"];
// Folha 1 do arquiteto (21/12/2026): a especialidade de quem está a ver. Os seus desenhos organizam-se pelas fases do
// projeto; os das outras especialidades ficam em «Consultar desenhos». Por agora só se sabe a do arquiteto.
// É arquiteto quem entra como arquiteto ou quem tem o papel de arquiteto num projeto desta empresa
// (um convidado pode ser arquiteto num projeto e responsável noutro: o perfil geral passa a ser o de gestor).
export const ehArquiteto = (X: any) => X.perfil === "arquiteto" || (!!X.meusPapeis && [...X.meusPapeis].some(([k, p]: [string, any]) => String(k).startsWith(X.empId + "/") && p && p.papel === "arquiteto"));
const propriaDe = (X: any) => (ehArquiteto(X) ? "Arquitetura" : "");
const UI_KEY = "lpjcdb-desenhos-vista";

// Próxima revisão: 0 → 1, A → B, 1.2 → 1.3; se não der para adivinhar, acrescenta "+1".
export function proxRev(r: string) {
  const s = String(r ?? "").trim();
  if (s === "") return "0";
  if (/^\d+$/.test(s)) return String(Number(s) + 1);
  const m = s.match(/^(.*?)(\d+)$/);
  if (m) return m[1] + String(Number(m[2]) + 1);
  if (/^[A-Y]$/i.test(s)) return String.fromCharCode(s.charCodeAt(0) + 1);
  return s + "+1";
}
const chave = (d: any) => (d.obraId || "") + "|" + String(d.numero || "").trim().toUpperCase();

// Quem pode carregar e rever desenhos numa obra: quem edita obras ou projetos (administrador, construtor,
// gestor de projeto) e, em cada projeto, o responsável e quem tem «Desenhos» nas áreas em que escreve
// (por padrão o arquiteto e o engenheiro, como na base de dados).
export function escreveDesenhos(X: any, obraId: string) {
  if (X.can("obras", 2) || X.can("proj", 2)) return true;
  const m = obraId && X.meusPapeis && X.empId ? X.meusPapeis.get(X.empId + "/" + obraId) : null;
  if (!m) return false;
  if (m.papel === "responsavel") return true;
  const f = (window as any).LPJ_PERMISSOES;
  return !!(f && f(m, X.permEmp || {}, true).includes("desenhos"));
}

function Formulario({ X, d, novoDesenho, fechar }: { X: any; d: any; novoDesenho: boolean; fechar: () => void }) {
  const [v, setV] = useState<any>(() => ({ ...d }));
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  const [aGuardar, setAGuardar] = useState(false);
  const set = (k: string, x: any) => setV((o: any) => ({ ...o, [k]: x }));
  const obras = X.list("obras").filter((o: any) => (!o.arquivada || o.id === v.obraId) && (o.id === v.obraId || escreveDesenhos(X, o.id))).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const existe = !!X.S.desenhos[d.id];
  const anteriores = X.list("desenhos").filter((x: any) => x.id !== d.id && chave(x) === chave(v));
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.obraId) { X.toast("Escolha a obra."); return; }
    if (!String(v.numero || "").trim()) { X.toast("Indique o número do desenho."); return; }
    if (!existe && anteriores.some((x: any) => String(x.revisao) === String(v.revisao))) { X.toast("Já existe a revisão " + v.revisao + " deste desenho."); return; }
    if (!existe && anteriores.length && !String(v.alteracoes || "").trim()) { X.toast("Escreva o que mudou nesta revisão."); return; }
    setAGuardar(true);
    let anexo = v.anexo;
    if (ficheiro) {
      try { anexo = await X.storeFile(ficheiro); } catch (err) { X.toast(X.anexoErr(err)); setAGuardar(false); return; }
    }
    const o = { ...v, numero: String(v.numero).trim(), anexo, atualizado: X.nowIso() };
    if (o.estado === "aprovado") {
      if (!o.aprovadoEm) { o.aprovadoEm = X.nowIso(); o.aprovadoPor = (X.membro && X.membro.nome) || (X.PERFIS[X.perfil] || {}).nome || ""; }
      X.list("desenhos").filter((x: any) => x.id !== o.id && chave(x) === chave(o) && x.estado === "aprovado")
        .forEach((x: any) => X.put("desenhos", x.id, { ...x, estado: "substituido", substituidoPor: o.id }));
    }
    X.put("desenhos", o.id, o);
    X.toast(existe ? "Desenho guardado." : novoDesenho ? "Desenho criado." : "Revisão " + o.revisao + " criada.");
    fechar();
    X.render();
  };
  const apagar = () => {
    X.askConfirm("Apagar a revisão " + (d.revisao || "0") + " do desenho " + (d.numero || "") + "?", "Apagar", () => { X.del("desenhos", d.id); X.render(); });
    fechar();
  };
  // revisões aprovadas ou substituídas não se alteram nem se apagam (regra também na base de dados)
  const fechada = existe && ["aprovado", "substituido"].includes(String(d.estado || ""));
  const titulo = existe ? `Desenho ${d.numero} · revisão ${d.revisao || "0"}` : novoDesenho ? "Novo desenho" : `Nova revisão de ${d.numero}`;
  return (
    <div className="ov" onKeyDown={(e) => { if (e.key === "Escape") fechar(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="df-tit">
        <form id="dform" onSubmit={guardar}>
          <div className="mh"><h2 id="df-tit">{titulo}</h2><button type="button" className="x" aria-label="Fechar" onClick={fechar}>×</button></div>
          <div className="mb">
            <div className="grid2">
              <div className="fld"><label htmlFor="d-obra">Obra *</label>
                <select id="d-obra" value={v.obraId || ""} disabled={!novoDesenho || existe} onChange={(e) => set("obraId", e.target.value)}>
                  <option value="">Escolher…</option>
                  {obras.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="d-num">Número *</label><input id="d-num" placeholder="ex.: A-101" value={v.numero || ""} disabled={!novoDesenho || existe} onChange={(e) => set("numero", e.target.value)} /></div>
              <div className="fld" style={{ gridColumn: "1 / -1" }}><label htmlFor="d-tit">Título</label><input id="d-tit" placeholder="ex.: Planta do piso 0" value={v.titulo || ""} onChange={(e) => set("titulo", e.target.value)} /></div>
              <div className="fld"><label htmlFor="d-esp">Especialidade</label>
                <select id="d-esp" value={v.especialidade || ""} onChange={(e) => set("especialidade", e.target.value)}>
                  <option value="">—</option>
                  {ESPECIALIDADES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="d-fase">Fase</label>
                <select id="d-fase" value={v.fase || "exe"} onChange={(e) => set("fase", e.target.value)}>
                  {X.DES_FASES.map(([k, l]: [string, string]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="d-rev">Revisão</label><input id="d-rev" value={v.revisao ?? ""} onChange={(e) => set("revisao", e.target.value)} /></div>
              <div className="fld"><label htmlFor="d-data">Data</label><input id="d-data" type="date" value={v.data || ""} onChange={(e) => set("data", e.target.value)} /></div>
              <div className="fld"><label htmlFor="d-autor">Autor</label><input id="d-autor" value={v.autor || ""} onChange={(e) => set("autor", e.target.value)} /></div>
              <div className="fld"><label htmlFor="d-estado">Estado</label>
                <select id="d-estado" value={v.estado || "estudo"} onChange={(e) => set("estado", e.target.value)}>
                  <option value="estudo">Em estudo (só a equipa vê)</option>
                  <option value="aprovado">Aprovado (vai para obra e o cliente vê)</option>
                  <option value="substituido">Substituído</option>
                </select>
              </div>
            </div>
            <div className="fld" style={{ marginTop: 9 }}>
              <label htmlFor="d-alt">O que mudou nesta revisão{anteriores.length ? " *" : ""}</label>
              <textarea id="d-alt" rows={3} placeholder={anteriores.length ? "ex.: Janela da sala passou de 1,20 m para 1,50 m." : "Primeira emissão (opcional)."} value={v.alteracoes || ""} onChange={(e) => set("alteracoes", e.target.value)} />
            </div>
            <div className="fld" style={{ marginTop: 9 }}>
              <label htmlFor="d-fich">Ficheiro do desenho (PDF ou imagem)</label>
              <input id="d-fich" type="file" accept="application/pdf,image/*" onChange={(e) => setFicheiro((e.target.files && e.target.files[0]) || null)} />
              {v.anexo && v.anexo.id && !ficheiro ? <small>Atual: {v.anexo.nome || "ficheiro"}</small> : null}
            </div>
            {v.estado === "aprovado" && anteriores.some((x: any) => x.estado === "aprovado") ? (
              <div className="note" style={{ marginTop: 9 }}>Ao aprovar, a revisão aprovada anterior deste desenho passa a substituída.</div>
            ) : null}
          </div>
          {fechada ? <div className="note" style={{ margin: "0 18px 10px" }}>Esta revisão já foi {d.estado === "aprovado" ? "aprovada" : "substituída"}: fica guardada tal como está e não se apaga. Para mudar o desenho, crie uma revisão nova.</div> : null}
          <div className="mf">
            {existe && !fechada && escreveDesenhos(X, d.obraId) ? <button type="button" className="btn danger" onClick={apagar}>Apagar revisão</button> : null}
            <span className="sp" />
            <button type="button" className="btn" onClick={fechar}>{fechada ? "Fechar" : "Cancelar"}</button>
            {fechada ? null : <button type="submit" className="btn primary" disabled={aGuardar}>{aGuardar ? "A guardar…" : "Guardar"}</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

type Vista = { obra: string; fase: string; esp: string; q: string; estado: string; modo?: "meus" | "consultar" };
const lerVista = (): Vista => {
  try { const v = JSON.parse(localStorage.getItem(UI_KEY) || "null"); if (v) return { obra: "", fase: "", esp: "", q: "", estado: "", ...v }; } catch (e) { /* sem armazenamento */ }
  return { obra: "", fase: "", esp: "", q: "", estado: "" };
};


// Carregar vários desenhos de uma vez (24/12/2026): arrastar um conjunto de ficheiros para o ecrã, ou escolhê-los.
// O número e o título vêm do nome do ficheiro («A-101 Planta piso 0.pdf» → A-101 · Planta piso 0) e podem corrigir-se
// antes de gravar. Se o número já existe nessa obra, entra como nova revisão desse desenho.
const lerNome = (nome: string) => {
  const b = nome.replace(/\.[^.]+$/, "").replace(/_/g, " ").trim();
  const m = b.match(/^([A-Za-z]{0,5}[-.\s]?\d{1,4}(?:[-.]\d{1,3})?)\s*[-–·.]?\s*(.*)$/);
  return m ? { numero: m[1].replace(/\s+/g, "-").toUpperCase(), titulo: m[2].trim() } : { numero: "", titulo: b };
};
function Lote({ X, ficheiros, obraIni, faseIni, espIni, fechar }: { X: any; ficheiros: File[]; obraIni: string; faseIni: string; espIni: string; fechar: () => void }) {
  const obras = X.list("obras").filter((o: any) => !o.arquivada && escreveDesenhos(X, o.id)).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const [obraId, setObra] = useState(obraIni && obras.some((o: any) => o.id === obraIni) ? obraIni : obras.length === 1 ? obras[0].id : "");
  const [fase, setFase] = useState(faseIni || "exe");
  const [esp, setEsp] = useState(espIni || "");
  const [mudou, setMudou] = useState("");
  const [linhas, setLinhas] = useState(() => ficheiros.map((f) => ({ f, ...lerNome(f.name) })));
  const [prog, setProg] = useState(-1);
  const hoje = X.today();
  const ultima = (num: string) => X.list("desenhos").filter((x: any) => chave(x) === chave({ obraId, numero: num })).sort((a: any, b: any) => String(b.revisao).localeCompare(String(a.revisao), undefined, { numeric: true }))[0];
  const revs = linhas.filter((l) => l.numero && ultima(l.numero)).length;
  const muda = (i: number, k: string, v: string) => setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obraId) { X.toast("Escolha a obra."); return; }
    if (linhas.some((l) => !String(l.numero).trim())) { X.toast("Falta o número em algum desenho."); return; }
    const nums = linhas.map((l) => String(l.numero).trim().toUpperCase());
    if (new Set(nums).size !== nums.length) { X.toast("Há dois ficheiros com o mesmo número."); return; }
    if (revs && !mudou.trim()) { X.toast("Escreva o que mudou nas novas revisões."); return; }
    const autor = (X.membro && X.membro.nome) || "";
    for (let i = 0; i < linhas.length; i++) {
      setProg(i);
      const l = linhas[i];
      let anexo;
      try { anexo = await X.storeFile(l.f); } catch (err) { X.toast(X.anexoErr(err) + " (" + l.f.name + ")"); setProg(-1); return; }
      const u = ultima(l.numero);
      const base = u ? { ...u, revisao: proxRev(u.revisao), alteracoes: mudou.trim(), aprovadoEm: undefined, aprovadoPor: undefined, substituidoPor: undefined } : { obraId, numero: String(l.numero).trim(), fase, especialidade: esp, revisao: "0" };
      const id = X.uid();
      X.put("desenhos", id, { ...base, id, titulo: l.titulo || (u && u.titulo) || "", data: hoje, estado: "estudo", autor, anexo, atualizado: X.nowIso() });
    }
    X.toast(linhas.length + (linhas.length === 1 ? " desenho carregado." : " desenhos carregados."));
    fechar(); X.render();
  };
  return (
    <div className="ov" onKeyDown={(e) => { if (e.key === "Escape" && prog < 0) fechar(); }}>
      <div className="modal ds-lote" role="dialog" aria-modal="true" aria-labelledby="dl-tit">
        <form onSubmit={guardar}>
          <div className="mh"><h2 id="dl-tit">Carregar {linhas.length} desenhos</h2><button type="button" className="x" aria-label="Fechar" disabled={prog >= 0} onClick={fechar}>×</button></div>
          <div className="mb">
            <div className="grid3">
              <div className="fld"><label htmlFor="dl-obra">Obra *</label>
                <select id="dl-obra" value={obraId} onChange={(e) => setObra(e.target.value)}>
                  <option value="">Escolher…</option>
                  {obras.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {String(o.designacao || "").replace(/\s*\(exemplo\)\s*$/i, "")}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="dl-fase">Fase</label>
                <select id="dl-fase" value={fase} onChange={(e) => setFase(e.target.value)}>{X.DES_FASES.map(([k, l]: [string, string]) => <option key={k} value={k}>{l}</option>)}</select>
              </div>
              <div className="fld"><label htmlFor="dl-esp">Especialidade</label>
                <select id="dl-esp" value={esp} onChange={(e) => setEsp(e.target.value)}><option value="">—</option>{ESPECIALIDADES.map((x) => <option key={x} value={x}>{x}</option>)}</select>
              </div>
            </div>
            <div className="ds-lote-lista" role="table" aria-label="Desenhos a carregar">
              <div className="ds-lote-l cab" role="row"><span role="columnheader">Ficheiro</span><span role="columnheader">Número *</span><span role="columnheader">Título</span><span role="columnheader" /></div>
              {linhas.map((l, i) => {
                const u = l.numero && ultima(l.numero);
                return (
                  <div key={i} className={cx("ds-lote-l", prog > i && "feito", prog === i && "agora")} role="row">
                    <span className="muted" role="cell" title={l.f.name}>{l.f.name}</span>
                    <input role="cell" aria-label={"Número de " + l.f.name} value={l.numero} onChange={(e) => muda(i, "numero", e.target.value)} />
                    <input role="cell" aria-label={"Título de " + l.f.name} value={l.titulo} onChange={(e) => muda(i, "titulo", e.target.value)} />
                    <span role="cell" className="ds-lote-est">{prog > i ? "✓" : prog === i ? "A carregar…" : u ? "Revisão " + proxRev(u.revisao) : "Novo"}{prog < 0 ? <button type="button" className="x" aria-label={"Tirar " + l.f.name} onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))}>×</button> : null}</span>
                  </div>
                );
              })}
            </div>
            {revs ? <div className="fld"><label htmlFor="dl-mudou">O que mudou nas {revs} {revs === 1 ? "revisão nova" : "revisões novas"} *</label><input id="dl-mudou" value={mudou} onChange={(e) => setMudou(e.target.value)} placeholder="Ex.: correções pedidas pela Câmara" /></div> : null}
          </div>
          <div className="mf">
            <button type="button" className="btn" disabled={prog >= 0} onClick={fechar}>Cancelar</button>
            <button type="submit" className="btn primary" disabled={prog >= 0 || !linhas.length}>{prog >= 0 ? "A carregar " + (prog + 1) + " de " + linhas.length + "…" : "Carregar " + linhas.length}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Menu do lado do arquiteto (21/12/2026): as fases de «Projetos» e as especialidades de «Consultar desenhos»
// abrem este ecrã já filtrado. «ds-ir» vem do menu para o ecrã; «ds-mudou» vai do ecrã para o menu (para marcar a linha).
export const ESPEC_CONSULTA = (X: any) => ESPECIALIDADES.filter((x) => x !== propriaDe(X) && x !== "Outra");
export const vistaDesenhos = lerVista;
export function irDesenhos(p: Partial<Vista>) {
  try { localStorage.setItem(UI_KEY, JSON.stringify({ ...lerVista(), q: "", estado: "", ...p })); } catch (e) { /* sem armazenamento */ }
  window.dispatchEvent(new Event("ds-ir"));
  window.dispatchEvent(new Event("ds-mudou"));
  if (location.hash !== "#desenhos") location.hash = "#desenhos";
}

export default function Desenhos() {
  useLegacy();
  const X = L();
  const [vista, setVista] = useState<Vista>(lerVista);
  const [aberto, setAberto] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState<{ d: any; novo: boolean } | null>(null);
  useEffect(() => { try { localStorage.setItem(UI_KEY, JSON.stringify(vista)); } catch (e) { /* sem armazenamento */ } window.dispatchEvent(new Event("ds-mudou")); }, [vista]);
  useEffect(() => { const f = () => setVista(lerVista()); window.addEventListener("ds-ir", f); return () => window.removeEventListener("ds-ir", f); }, []);
  useSeguirFiltro((id) => setVista((v: any) => (v.obra === id ? v : { ...v, obra: id })));
  const todos = X.list("desenhos");
  const grupos = useMemo(() => {
    const m: Record<string, any[]> = {};
    todos.forEach((d: any) => { (m[chave(d)] = m[chave(d)] || []).push(d); });
    return Object.values(m).map((revs) => {
      revs.sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")) || String(b.revisao).localeCompare(String(a.revisao), "pt", { numeric: true }));
      const ultima = revs[0];
      const aprovada = revs.find((r) => r.estado === "aprovado");
      return { k: chave(ultima), revs, ultima, aprovada };
    });
  }, [todos]);
  if (!(X.can("obras") || X.can("proj"))) return <NoAccess X={X} />;
  // quem tem um papel nesta obra edita os desenhos se a sua ficha de acesso o deixar (auditoria de 19/12/2026)
  const pfDes = X.podeCol ? X.podeCol("desenhos", true) : null;
  const ed = pfDes === null ? X.can("obras", 2) || X.can("proj", 2) || X.list("obras").some((o: any) => escreveDesenhos(X, o.id)) : !!pfDes;
  const edOb = (obraId: string) => (pfDes === null ? escreveDesenhos(X, obraId) : !!pfDes);
  const q = vista.q.trim().toLowerCase();
  const propria = propriaDe(X);
  const consultar = !!propria && vista.modo === "consultar";
  // Na vista «os meus desenhos» só entram os da própria especialidade (e os que ainda não têm especialidade);
  // em «Consultar» entram os das outras.
  const daVista = (g: any) => !propria || (consultar ? !!g.ultima.especialidade && g.ultima.especialidade !== propria : !g.ultima.especialidade || g.ultima.especialidade === propria);
  const naObra = grupos.filter((g) => !vista.obra || g.ultima.obraId === vista.obra).filter(daVista);
  const vis = grupos
    .filter(daVista)
    .filter((g) => !vista.obra || g.ultima.obraId === vista.obra)
    .filter((g) => consultar || !vista.fase || (g.ultima.fase || "exe") === vista.fase)
    .filter((g) => !vista.esp || g.ultima.especialidade === vista.esp)
    .filter((g) => !vista.estado || (vista.estado === "estudo" ? g.ultima.estado === "estudo" : vista.estado === "semaprov" ? !g.aprovada : true))
    .filter((g) => !q || (g.ultima.numero + " " + (g.ultima.titulo || "")).toLowerCase().includes(q))
    .sort((a, b) => {
      const oa = (X.S.obras[a.ultima.obraId] || {}).codigo || "", ob = (X.S.obras[b.ultima.obraId] || {}).codigo || "";
      return String(oa).localeCompare(String(ob)) || String(a.ultima.numero).localeCompare(String(b.ultima.numero), "pt", { numeric: true });
    });
  const obrasCom = X.list("obras").filter((o: any) => grupos.some((g) => g.ultima.obraId === o.id) || o.id === vista.obra || (!o.arquivada && X.ATIVAS.includes(o.estado)))
    .sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const emEstudo = grupos.filter((g) => g.ultima.estado === "estudo").length;
  const hoje = X.today(), h30 = X.addDays(hoje, -30);
  const revRecentes = todos.filter((d: any) => d.data && d.data >= h30).length;
  const [lote, setLote] = useState<File[] | null>(null);
  const [arrastar, setArrastar] = useState(false);
  const novo = () => setForm({ novo: true, d: { id: X.uid(), obraId: vista.obra && edOb(vista.obra) ? vista.obra : "", numero: "", titulo: "", fase: (!consultar && vista.fase) || "exe", especialidade: consultar ? vista.esp : propria, revisao: "0", data: hoje, estado: "estudo", autor: (X.membro && X.membro.nome) || "" } });
  const novaRev = (g: any) => setForm({ novo: false, d: { ...g.ultima, id: X.uid(), revisao: proxRev(g.ultima.revisao), data: hoje, estado: "estudo", alteracoes: "", anexo: null, aprovadoEm: undefined, substituidoPor: undefined, autor: (X.membro && X.membro.nome) || g.ultima.autor || "" } });
  const aprovar = (d: any) => {
    X.list("desenhos").filter((x: any) => x.id !== d.id && chave(x) === chave(d) && x.estado === "aprovado")
      .forEach((x: any) => X.put("desenhos", x.id, { ...x, estado: "substituido", substituidoPor: d.id }));
    X.put("desenhos", d.id, { ...d, estado: "aprovado", aprovadoEm: X.nowIso(), aprovadoPor: (X.membro && X.membro.nome) || (X.PERFIS[X.perfil] || {}).nome || "" });
    X.toast("Revisão " + (d.revisao || "0") + " aprovada. Já vai para obra e o cliente vê.");
    X.render();
  };
  // Ficheiro de uma revisão substituída: sai sempre com a marca "SUBSTITUÍDO".
  const abrirSubstituido = async (r: any) => {
    try {
      const b = await X.axBlob(r.anexo);
      if (!b) { X.toast("Não foi possível abrir o ficheiro."); return; }
      const atual = X.S.desenhos[r.substituidoPor] || X.list("desenhos").find((x: any) => chave(x) === chave(r) && x.estado === "aprovado");
      const m = await marcarSubstituido(b, { numero: r.numero, revisao: r.revisao || "0", porRevisao: atual ? atual.revisao || "0" : "", data: X.fdate(X.today()) });
      const ext = m.type === "application/pdf" ? "pdf" : m.type === "image/png" ? "png" : String((r.anexo.nome || "").split(".").pop() || "bin");
      const u = URL.createObjectURL(m), a = document.createElement("a");
      a.href = u; a.download = `${String(r.numero).replace(/[^\w.-]+/g, "_")}_rev${r.revisao || "0"}_SUBSTITUIDO.${ext}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 3000);
      X.toast("Ficheiro descarregado com a marca de substituído.");
    } catch (e) { X.toast("Não foi possível marcar o ficheiro como substituído."); }
  };
  const abrir = (r: any) => (r.estado === "substituido" ? abrirSubstituido(r) : X.openAnexo(r.anexo));
  const Estado = ({ d }: { d: any }) => { const s = ESTADOS[d.estado] || ESTADOS.estudo; return <Pill t={s[0]} cls={s[1]} />; };
  const fase = (k: string) => (X.DES_FASES.find((x: any) => x[0] === (k || "exe")) || ["", ""])[1];

  return (
    <div className={cx("wrap desenhos", arrastar && "ds-arrastar")}
      onDragOver={(e) => { if (ed && Array.from(e.dataTransfer.types || []).includes("Files")) { e.preventDefault(); if (!arrastar) setArrastar(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setArrastar(false); }}
      onDrop={(e) => { if (!ed) return; e.preventDefault(); setArrastar(false); const fs = Array.from(e.dataTransfer.files || []).filter((f) => /pdf|image/.test(f.type) || /\.(pdf|png|jpe?g)$/i.test(f.name)); if (fs.length) setLote(fs); else X.toast("Só se carregam PDF ou imagens."); }}>
      {arrastar ? <div className="ds-largar" aria-hidden="true">Largue aqui os desenhos</div> : null}
      <Head eyebrow="Projeto" title="Desenhos">{ed ? <>
        <label className="btn">Carregar vários<input type="file" multiple accept="application/pdf,image/*" hidden onChange={(e) => { const fs = Array.from(e.target.files || []); e.target.value = ""; if (fs.length) setLote(fs); }} /></label>
        <button type="button" className="btn primary" onClick={novo}>+ Novo desenho</button>
      </> : null}</Head>
      {ed ? <p className="muted ds-arrastar-dica">Pode arrastar vários desenhos de uma vez para esta página.</p> : null}
      <DesenhosAbas X={X} />
      <div className="kpis">
        <Kpi l="Desenhos" v={String(grupos.length)} s={todos.length + " revisões no total"} cls="hl" />
        <Kpi l="Em estudo" v={String(emEstudo)} s="última revisão ainda não aprovada" cls={emEstudo ? "warn" : ""} />
        <Kpi l="Revisões nos últimos 30 dias" v={String(revRecentes)} />
      </div>
      {propria ? (
        <div className="seg ds-modo" role="group" aria-label="Que desenhos ver">
          <button type="button" className={cx(!consultar && "on")} aria-pressed={!consultar} onClick={() => setVista({ ...vista, modo: "meus", esp: "", fase: "" })}>Os meus desenhos · {propria}</button>
          <button type="button" className={cx(consultar && "on")} aria-pressed={consultar} onClick={() => setVista({ ...vista, modo: "consultar", esp: "", fase: "" })}>Consultar desenhos</button>
        </div>
      ) : null}
      {consultar ? (
        <nav className="ds-setas" aria-label="Especialidades">
          {[["", "Todas"], ...ESPECIALIDADES.filter((x) => x !== propria && x !== "Outra").map((x) => [x, x])].map(([k, l]) => {
            const n = naObra.filter((g) => !k || g.ultima.especialidade === k).length;
            return <button key={k || "todas"} type="button" className={cx("ds-seta", vista.esp === k && "on", !n && "zero")} aria-pressed={vista.esp === k} onClick={() => setVista({ ...vista, esp: k })}>{l}<b>{n}</b></button>;
          })}
        </nav>
      ) : (
        <nav className="ds-setas" aria-label="Fases do projeto">
          {[["", "Todas"], ...X.DES_FASES].map(([k, l]: [string, string]) => {
            const n = naObra.filter((g) => !k || (g.ultima.fase || "exe") === k).length;
            const [cod, nome] = k ? l.split(" · ") : ["", l];
            return <button key={k || "todas"} type="button" className={cx("ds-seta", vista.fase === k && "on", !n && "zero")} aria-pressed={vista.fase === k} title={l} onClick={() => setVista({ ...vista, fase: k })}>{cod ? <strong>{cod}</strong> : null}{nome}<b>{n}</b></button>;
          })}
        </nav>
      )}
      <div className="toolbar ds-filtros">
        <input type="search" aria-label="Procurar por número ou título" placeholder="Procurar número ou título" value={vista.q} onChange={(e) => setVista({ ...vista, q: e.target.value })} style={{ width: 220 }} />
        <select className="filtro-proprio" aria-label="Filtrar por obra" value={vista.obra} onChange={(e) => setVista({ ...vista, obra: e.target.value })} style={{ width: "auto" }}>
          <option value="">Todas as obras</option>
          {obrasCom.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}
        </select>
        {!propria ? (
          <select aria-label="Filtrar por especialidade" value={vista.esp} onChange={(e) => setVista({ ...vista, esp: e.target.value })} style={{ width: "auto" }}>
            <option value="">Todas as especialidades</option>
            {ESPECIALIDADES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        ) : null}
        <select aria-label="Filtrar por estado" value={vista.estado} onChange={(e) => setVista({ ...vista, estado: e.target.value })} style={{ width: "auto" }}>
          <option value="">Todos os estados</option>
          <option value="estudo">Com revisão em estudo</option>
          <option value="semaprov">Sem revisão aprovada</option>
        </select>
      </div>
      {!vis.length ? (
        <div className="card">
          <Empty t={todos.length ? "Nenhum desenho com estes filtros" : "Ainda não há desenhos"} p={todos.length ? "Mude os filtros." : (ed ? "Carregue o primeiro desenho de uma obra, no botão «+ Novo desenho». Cada nova revisão fica guardada com o que mudou, e só a aprovada vai para obra e para o cliente." : "Quando a equipa de projeto carregar desenhos, aparecem aqui. Só quem tem edição nesta parte os pode carregar.")}>
            {ed && !todos.length ? <button type="button" className="btn primary" onClick={novo}>Novo desenho</button> : null}
          </Empty>
        </div>
      ) : (
        <div className="card tw">
          <table className="ds-tab">
            <thead><tr><th>Obra</th><th>N.º</th><th>Título</th><th>Especialidade · fase</th><th>Última revisão</th><th>Em obra</th><th></th></tr></thead>
            <tbody>
              {vis.map((g) => {
                const u = g.ultima, ob = X.S.obras[u.obraId] || {};
                const exp = !!aberto[g.k];
                return [
                  <tr key={g.k} className={cx("ds-linha", exp && "on")}>
                    <td className="mono">{ob.codigo || "—"}</td>
                    <td className="mono"><strong>{u.numero}</strong></td>
                    <td>{u.titulo || ""}</td>
                    <td><span className="muted">{[u.especialidade, fase(u.fase)].filter(Boolean).join(" · ")}</span></td>
                    <td>Rev. {u.revisao || "0"} · {X.fdate(u.data)} <Estado d={u} /></td>
                    <td>{g.aprovada ? <span>Rev. {g.aprovada.revisao || "0"}</span> : <span className="muted">nenhuma aprovada</span>}</td>
                    <td className="r ds-acoes">
                      {u.anexo && u.anexo.id ? <button type="button" className="btn sm" onClick={() => abrir(u)}>Abrir</button> : null}
                      {ed && u.estado === "estudo" && podeDecidir(X, X.S.obras[u.obraId], "desenhos") ? <button type="button" className="btn sm primary" onClick={() => aprovar(u)}>Aprovar</button> : null}
                      {ed ? <button type="button" className="btn sm" onClick={() => novaRev(g)}>Nova revisão</button> : null}
                      <button type="button" className="btn sm" aria-expanded={exp} aria-label={`Histórico de ${u.numero}`} onClick={() => setAberto({ ...aberto, [g.k]: !exp })}>
                        {exp ? "Fechar" : `Histórico (${g.revs.length})`}
                      </button>
                    </td>
                  </tr>,
                  exp ? (
                    <tr key={g.k + ":h"} className="ds-hist">
                      <td colSpan={7}>
                        <ol className="ds-revs">
                          {g.revs.map((r: any) => (
                            <li key={r.id} className={cx("ds-rev", r.estado === "aprovado" && "ok")}>
                              <div className="ds-rev-cab">
                                <strong>Rev. {r.revisao || "0"}</strong> <Estado d={r} />
                                <span className="muted">{X.fdate(r.data)}{r.autor ? " · " + r.autor : ""}{r.aprovadoEm ? " · aprovada a " + X.fdate(String(r.aprovadoEm).slice(0, 10)) + (r.aprovadoPor ? " por " + r.aprovadoPor : "") : ""}</span>
                              </div>
                              <div className="ds-rev-txt">{r.alteracoes || <span className="muted">Sem descrição das alterações.</span>}</div>
                              {r.aprovadoEm ? (() => {
                                const vs = vistosDe(X, r.id);
                                return (
                                  <div className="ds-vistos">
                                    <span className="ds-vistos-t">{vs.length ? `Visto por ${vs.length} ${vs.length === 1 ? "pessoa" : "pessoas"}:` : "Ainda ninguém em obra deu o visto."}</span>
                                    {vs.length ? (
                                      <ul>
                                        {vs.map((v: any) => (
                                          <li key={v.id}>
                                            <strong>{v.nome || "?"}</strong>
                                            <span className="muted"> ({(X.PERFIS[v.perfil] || {}).nome || v.perfil}) a {quando(X, v.em)}{v.como === "aberto" ? ", ao abrir o desenho" : ""}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : null}
                                  </div>
                                );
                              })() : null}
                              <div className="ds-rev-acoes">
                                {r.anexo && r.anexo.id ? <button type="button" className="btn sm" onClick={() => abrir(r)}>{r.estado === "substituido" ? "Descarregar (marcado como substituído)" : "Abrir ficheiro"}</button> : <span className="muted">sem ficheiro</span>}
                                {ed && r.estado !== "aprovado" && podeDecidir(X, X.S.obras[r.obraId], "desenhos") ? <button type="button" className="btn sm" onClick={() => aprovar(r)}>Aprovar esta revisão</button> : null}
                                {ed ? <button type="button" className="btn sm" onClick={() => setForm({ novo: false, d: r })}>Editar</button> : null}
                              </div>
                            </li>
                          ))}
                        </ol>
                      </td>
                    </tr>
                  ) : null,
                ];
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted" style={{ fontSize: 12.5 }}>Só a revisão aprovada aparece na Obra do dia do encarregado e na área do dono de obra. As revisões em estudo ficam só para a equipa.</p>
      {lote ? <Lote X={X} ficheiros={lote} obraIni={vista.obra} faseIni={(!consultar && vista.fase) || ""} espIni={consultar ? vista.esp : propria} fechar={() => setLote(null)} /> : null}
      {form ? <Formulario X={X} d={form.d} novoDesenho={form.novo} fechar={() => setForm(null)} /> : null}
    </div>
  );
}
