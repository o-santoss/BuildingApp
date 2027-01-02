import { DesenhosAbas } from "./DesenhosObra";
import { podeDecidir } from "./Pessoas";
import { eu } from "./Tarefas";
import { useSeguirFiltro } from "./filtro";
import { useEffect, useMemo, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { Pill, Kpi, Head, Empty, NoAccess } from "./Ui";
import { marcarSubstituido } from "./marcaSubstituido";
import { vistosDe, quando } from "./vistos";
import { CarregarConjunto, ConjuntoAberto, ListaConjuntos, conjuntosDe } from "./ConjuntosDesenhos";
import { BotaoFicheiros, GuardarFicheiros, ListaFicheiros, TIPOS_TECNICOS, aceite, ehFolha, ficheirosDe } from "./FicheirosDesenhos";

// Desenhos com versões. Cada registo de "desenhos" é uma revisão; as revisões com o mesmo número,
// na mesma obra, formam o histórico de um desenho. Ao aprovar uma revisão, a aprovada anterior passa a substituída
// (a mesma regra que a área do cliente e a Obra do dia já usam: só veem a revisão aprovada).

export const ESTADOS: Record<string, [string, string]> = { estudo: ["Em estudo", "warn"], aprovado: ["Aprovado", "ok"], substituido: ["Substituído", ""] };
export const ESPECIALIDADES = ["Arquitetura", "Estruturas", "Águas e esgotos", "Eletricidade", "Telecomunicações (ITED)", "AVAC", "Gás", "Segurança contra incêndio", "Comportamento térmico", "Acústica", "Paisagismo", "Outra"];
// Folha 1 do arquiteto (21/12/2026): a especialidade de quem está a ver. Os seus desenhos organizam-se pelas fases do
// projeto; os dos outros projetos estão no mesmo menu, para consultar.
// É arquiteto quem entra como arquiteto ou quem tem o papel de arquiteto num projeto desta empresa
// (um convidado pode ser arquiteto num projeto e responsável noutro: o perfil geral passa a ser o de gestor).
export const ehArquiteto = (X: any) => X.perfil === "arquiteto" || (!!X.meusPapeis && [...X.meusPapeis].some(([k, p]: [string, any]) => String(k).startsWith(X.empId + "/") && p && p.papel === "arquiteto"));
const propriaDe = (X: any) => (ehArquiteto(X) ? "Arquitetura" : "");
// O engenheiro trata das especialidades todas menos arquitetura e paisagismo (02/01/2027).
export const ENGENHARIA = ESPECIALIDADES.filter((x) => x !== "Arquitetura" && x !== "Paisagismo");
const papelEm = (X: any, obraId: string) => { const m = obraId && X.meusPapeis && X.meusPapeis.get(X.empId + "/" + obraId); return (m && m.papel) || X.perfil; };
export const minhasDe = (X: any): string[] => (ehArquiteto(X) ? ["Arquitetura"] : X.perfil === "engenheiro" || (!!X.meusPapeis && [...X.meusPapeis].some(([k, p]: [string, any]) => String(k).startsWith(X.empId + "/") && p && p.papel === "engenheiro")) ? ENGENHARIA : []);
// Que especialidades se podem escolher ao carregar: a arquitetura é sempre Arquitetura, a engenharia escolhe uma das suas,
// e quem gere a obra (ou está a guardar desenhos recebidos, em «Consultar») escolhe entre todas.
export const especsPara = (X: any, obraId: string, consultar?: boolean): string[] => {
  const p = papelEm(X, obraId);
  return consultar ? ESPECIALIDADES.filter((x) => !minhasDe(X).includes(x)) : p === "arquiteto" ? ["Arquitetura"] : p === "engenheiro" ? ENGENHARIA : ESPECIALIDADES;
};
// Na engenharia só há Licenciamento e Execução (02/01/2027); «usadas» junta fases de desenhos já guardados, para nenhum ficar escondido.
export const fasesPara = (X: any, eng: boolean, usadas: string[] = []): [string, string][] => X.DES_FASES.filter(([k]: [string, string]) => !eng || k === "lic" || k === "exe" || usadas.includes(k));
export const deEngenharia = (X: any, obraId: string, esp: string, consultar?: boolean) => (!consultar && papelEm(X, obraId) === "engenheiro") || (esp !== "Outra" && ENGENHARIA.includes(esp));
// Para o arquiteto e o engenheiro, os desenhos dividem-se em três projetos: arquitetura (por fases), engenharia (por especialidades) e paisagismo.
// O projeto de quem está a ver é «meus»; os outros são «consultar». Um desenho sem especialidade fica no projeto de quem o vê.
export type Projeto = "arq" | "eng" | "pai";
export const PROJETOS: [Projeto, string][] = [["arq", "Projeto de arquitetura"], ["eng", "Projetos de engenharia"], ["pai", "Projeto de paisagismo"]];
const meuProjeto = (X: any): Projeto => (minhasDe(X).length > 1 ? "eng" : "arq");
export const projetoDe = (X: any, v: { modo?: string; esp: string }): Projeto => (v.modo !== "consultar" ? meuProjeto(X) : v.esp === "Paisagismo" ? "pai" : meuProjeto(X) === "eng" ? "arq" : "eng");
export const doProjeto = (X: any, p: Projeto, d: any) => (!d.especialidade ? meuProjeto(X) : d.especialidade === "Arquitetura" ? "arq" : d.especialidade === "Paisagismo" ? "pai" : "eng") === p;
export const vistaProjeto = (X: any, p: Projeto, fase = "", esp = "") => ({ modo: (p === meuProjeto(X) ? "meus" : "consultar") as "meus" | "consultar", fase, esp: p === "pai" ? "Paisagismo" : p === "eng" ? esp : p === meuProjeto(X) ? "" : "Arquitetura" });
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
// O mesmo desenho: a mesma obra, a mesma especialidade e o mesmo número. Sem a especialidade, a 9.1 das estruturas
// substituía a 9.1 da arquitetura (02/01/2027). Os desenhos antigos, sem especialidade, contam como arquitetura.
export const chave = (d: any) => (d.obraId || "") + "|" + (d.especialidade || "Arquitetura") + "|" + String(d.numero || "").trim().toUpperCase();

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

function Formulario({ X, d, novoDesenho, consultar, fechar }: { X: any; d: any; novoDesenho: boolean; consultar: boolean; fechar: () => void }) {
  const [v, setV] = useState<any>(() => ({ ...d }));
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  const [aGuardar, setAGuardar] = useState(false);
  const set = (k: string, x: any) => setV((o: any) => ({ ...o, [k]: x }));
  const obras = X.list("obras").filter((o: any) => (!o.arquivada || o.id === v.obraId) && (o.id === v.obraId || escreveDesenhos(X, o.id))).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const existe = !!X.S.desenhos[d.id];
  const especs = especsPara(X, v.obraId, consultar), opEsp = v.especialidade && !especs.includes(v.especialidade) && !novoDesenho ? [v.especialidade, ...especs] : especs;
  const esp = opEsp.length === 1 ? opEsp[0] : opEsp.includes(v.especialidade) ? v.especialidade : "";
  const anteriores = X.list("desenhos").filter((x: any) => x.id !== d.id && chave(x) === chave({ ...v, especialidade: esp }));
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
    const o = { ...v, especialidade: esp, numero: String(v.numero).trim(), anexo, atualizado: X.nowIso() };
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
              {opEsp.length > 1 ? <div className="fld"><label htmlFor="d-esp">Especialidade</label>
                <select id="d-esp" value={esp} onChange={(e) => set("especialidade", e.target.value)}>
                  <option value="">—</option>
                  {opEsp.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div> : null}
              <div className="fld"><label htmlFor="d-fase">Fase</label>
                <select id="d-fase" value={v.fase || "exe"} onChange={(e) => set("fase", e.target.value)}>
                  {fasesPara(X, deEngenharia(X, v.obraId, esp, consultar), [v.fase]).map(([k, l]: [string, string]) => <option key={k} value={k}>{l}</option>)}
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

type Vista = { obra: string; fase: string; esp: string; q: string; estado: string; modo?: "meus" | "consultar"; ver?: "conjuntos" | "lista" | "docs"; conjunto?: string; folha?: string };
const lerVista = (): Vista => {
  try { const v = JSON.parse(localStorage.getItem(UI_KEY) || "null"); if (v) return { obra: "", fase: "", esp: "", q: "", estado: "", ...v }; } catch (e) { /* sem armazenamento */ }
  return { obra: "", fase: "", esp: "", q: "", estado: "" };
};


// Menu do lado do arquiteto (21/12/2026): as fases e as especialidades de cada projeto
// abrem este ecrã já filtrado. «ds-ir» vem do menu para o ecrã; «ds-mudou» vai do ecrã para o menu (para marcar a linha).
export const vistaDesenhos = lerVista;
export function irDesenhos(p: Partial<Vista>) {
  try { localStorage.setItem(UI_KEY, JSON.stringify({ ...lerVista(), q: "", estado: "", conjunto: "", folha: "", ...p })); } catch (e) { /* sem armazenamento */ }
  window.dispatchEvent(new Event("ds-ir"));
  window.dispatchEvent(new Event("ds-mudou"));
  if (location.hash !== "#desenhos") location.hash = "#desenhos";
}

// A ligação «sobre» de uma mensagem com notas abre a folha (chamada por msgGo, em 10-acoes.js).
if (typeof window !== "undefined") (window as any).LPJ_ABRIR_FOLHA = (id: string) => {
  const d = L().S.desenhos[id];
  if (!d || !d.conjunto) return false;
  irDesenhos({ conjunto: d.conjunto.id, folha: id });
  return true;
};

export default function Desenhos() {
  useLegacy();
  const X = L();
  const [vistaG, setVista] = useState<Vista>(lerVista);
  const [aberto, setAberto] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState<{ d: any; novo: boolean } | null>(null);
  useEffect(() => { try { localStorage.setItem(UI_KEY, JSON.stringify(vistaG)); } catch (e) { /* sem armazenamento */ } window.dispatchEvent(new Event("ds-mudou")); }, [vistaG]);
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
  const propria = propriaDe(X);
  const minhas = minhasDe(X), eng = minhas.length > 1;
  const consultar = !!minhas.length && vistaG.modo === "consultar";
  const proj = projetoDe(X, vistaG), verEng = !!minhas.length && proj === "eng";
  const fases = fasesPara(X, verEng, todos.filter((d: any) => doProjeto(X, "eng", d)).map((d: any) => d.fase));
  // sem restos de outra vista: a fase tem de existir aqui, e a especialidade tem de ser deste projeto
  const vista: Vista = { ...vistaG, fase: fases.some(([k]) => k === vistaG.fase) ? vistaG.fase : "", ...(minhas.length ? { esp: vistaProjeto(X, proj, "", ENGENHARIA.includes(vistaG.esp) ? vistaG.esp : "").esp } : {}) };
  const q = vista.q.trim().toLowerCase();
  const daVista = (g: any) => !minhas.length || doProjeto(X, proj, g.ultima);
  const naObra = grupos.filter((g) => !vista.obra || g.ultima.obraId === vista.obra).filter(daVista);
  const vis = grupos
    .filter(daVista)
    .filter((g) => !vista.obra || g.ultima.obraId === vista.obra)
    .filter((g) => !vista.fase || (g.ultima.fase || "exe") === vista.fase)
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
  const [docs, setDocs] = useState<File[] | null>(null);
  // as folhas (PDF e imagens) vão para os desenhos; o resto (DWG, PLN, DWF…), ou tudo o que se carrega em «Documentos», fica como documento
  const receber = (fs: File[]) => {
    const bons = fs.filter(aceite), folhas = vista.ver === "docs" ? [] : bons.filter(ehFolha), outros = bons.filter((f) => !folhas.includes(f));
    if (bons.length < fs.length) X.toast("Aceita PDF, imagens, DWG, DXF, DWF, PLN, Word, Excel e ZIP.");
    if (outros.length) setDocs(outros);
    if (folhas.length) setLote(folhas);
  };
  const novo = () => setForm({ novo: true, d: { id: X.uid(), obraId: vista.obra && edOb(vista.obra) ? vista.obra : "", numero: "", titulo: "", fase: vista.fase || "exe", especialidade: consultar || eng ? vista.esp : propria, revisao: "0", data: hoje, estado: "estudo", autorId: eu(X).id, autor: (X.membro && X.membro.nome) || "" } });
  const novaRev = (g: any) => setForm({ novo: false, d: { ...g.ultima, id: X.uid(), revisao: proxRev(g.ultima.revisao), data: hoje, estado: "estudo", alteracoes: "", anexo: null, conjunto: undefined, mini: undefined, aprovadoEm: undefined, substituidoPor: undefined, autorId: eu(X).id, autor: (X.membro && X.membro.nome) || g.ultima.autor || "" } });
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

  const carregar = (txt: string, cls: string) => <label className={cls}>{txt}<input type="file" multiple accept={"application/pdf,image/*," + TIPOS_TECNICOS} hidden onChange={(e) => { const fs = Array.from(e.target.files || []); e.target.value = ""; if (fs.length) receber(fs); }} /></label>;
  const todosCj = conjuntosDe(X);
  const aberta = todosCj.find((c) => c.id === vista.conjunto);
  const cjObra = todosCj.filter((c) => (!vista.obra || c.obraId === vista.obra) && daVista({ ultima: c.folhas[0] }));
  const daVistaCj = cjObra.filter((c) => (!vista.esp || c.folhas[0].especialidade === vista.esp) && (!vista.fase || c.fase === vista.fase));
  const verDocs = vista.ver === "docs", verCj = (vista.ver || (todosCj.length ? "conjuntos" : "lista")) === "conjuntos";
  const docsObra = ficheirosDe(X).filter((d: any) => (!vista.obra || d.obraId === vista.obra) && daVista({ ultima: d }));
  const naSeta = (f: (d: any) => boolean) => (verDocs ? docsObra.filter(f) : verCj ? cjObra.filter((c) => f({ ...c.folhas[0], fase: c.fase })) : naObra.filter((g) => f(g.ultima))).length;
  if (lote) return <CarregarConjunto X={X} ficheiros={lote} obraIni={vista.obra} faseIni={vista.fase} espIni={consultar || eng ? vista.esp : propria} consultar={consultar} fechar={(id) => { setLote(null); if (id) { const c = conjuntosDe(X).find((x) => x.id === id); setVista({ ...vista, ver: "conjuntos", conjunto: id, folha: "", esp: vista.esp && c ? c.folhas[0].especialidade || "" : "", fase: vista.fase && c ? c.fase : "" }); } }} />;
  if (aberta) return <ConjuntoAberto key={aberta.id} X={X} c={aberta} folhaIni={vista.folha} fechar={() => setVista({ ...vista, conjunto: "", folha: "" })} />;
  return (
    <div className={cx("wrap desenhos", arrastar && "ds-arrastar")}
      onDragOver={(e) => { if (ed && Array.from(e.dataTransfer.types || []).includes("Files")) { e.preventDefault(); if (!arrastar) setArrastar(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setArrastar(false); }}
      onDrop={(e) => { if (!ed) return; e.preventDefault(); setArrastar(false); receber(Array.from(e.dataTransfer.files || [])); }}>
      {arrastar ? <div className="ds-largar" aria-hidden="true">Largue aqui os desenhos</div> : null}
      <Head eyebrow="Projeto" title="Desenhos">{ed ? <>
        {verDocs ? <BotaoFicheiros cls="btn primary" escolher={receber} /> : <>{carregar("Carregar desenhos", "btn")}
        <button type="button" className="btn primary" onClick={novo}>+ Novo desenho</button></>}
      </> : null}</Head>
      {ed ? <p className="muted ds-arrastar-dica">{verDocs ? "Dossiês técnicos, memórias e ficheiros DWG, PLN ou DWF: pode arrastá-los para esta página." : "Pode arrastar para esta página um PDF com as folhas todas, ou vários ficheiros."}</p> : null}
      <DesenhosAbas X={X} />
      {docs ? <GuardarFicheiros X={X} ficheiros={docs} obraIni={vista.obra} espIni={consultar || eng || !minhas.length ? vista.esp : propria} faseIni={vista.fase} consultar={consultar} fechar={(ok) => { setDocs(null); if (ok) setVista({ ...vista, ver: "docs" }); }} /> : null}
      <div className="seg obras-grupos ds-modo" role="group" aria-label="Como ver os desenhos">
        <button type="button" className={cx(verCj && "on")} aria-pressed={verCj} onClick={() => setVista({ ...vista, ver: "conjuntos" })}>Conjuntos por fase</button>
        <button type="button" className={cx(!verCj && !verDocs && "on")} aria-pressed={!verCj && !verDocs} onClick={() => setVista({ ...vista, ver: "lista" })}>Lista de desenhos</button>
        <button type="button" className={cx(verDocs && "on")} aria-pressed={verDocs} onClick={() => setVista({ ...vista, ver: "docs" })}>Documentos e ficheiros</button>
      </div>
      {verCj || verDocs ? null : <div className="kpis">
        <Kpi l="Desenhos" v={String(grupos.length)} s={todos.length + " revisões no total"} cls="hl" />
        <Kpi l="Em estudo" v={String(emEstudo)} s="última revisão ainda não aprovada" cls={emEstudo ? "warn" : ""} />
        <Kpi l="Revisões nos últimos 30 dias" v={String(revRecentes)} />
      </div>}
      {minhas.length ? (
        <div className="seg obras-grupos ds-modo ds-projetos" role="group" aria-label="Que desenhos ver">
          {PROJETOS.map(([k, l]) => <button key={k} type="button" className={cx(proj === k && "on")} aria-pressed={proj === k} onClick={() => setVista({ ...vista, ...vistaProjeto(X, k) })}>{l}</button>)}
        </div>
      ) : null}
      {verEng ? (
        <nav className="ds-setas ds-eng" aria-label="Especialidades">
          {[["", "Todas"], ...ENGENHARIA.map((x) => [x, x])].map(([k, l]) => {
            const n = naSeta((d) => !k || d.especialidade === k);
            return <button key={k || "todas"} type="button" className={cx("ds-seta", vista.esp === k && "on", !n && "zero")} aria-pressed={vista.esp === k} onClick={() => setVista({ ...vista, esp: k })}><span>{l}</span><b>{n}</b></button>;
          })}
        </nav>
      ) : (
        <nav className="ds-setas" aria-label="Fases do projeto">
          {[["", "Todas"], ...X.DES_FASES].map(([k, l]: [string, string]) => {
            const n = naSeta((d) => !k || (d.fase || "exe") === k);
            const [cod, nome] = k ? l.split(" · ") : ["", l];
            return <button key={k || "todas"} type="button" className={cx("ds-seta", vista.fase === k && "on", !n && "zero")} aria-pressed={vista.fase === k} title={l} onClick={() => setVista({ ...vista, fase: k })}><span>{cod ? <strong>{cod} </strong> : null}{nome}</span><b>{n}</b></button>;
          })}
        </nav>
      )}
      {verEng ? (
        <div className="seg obras-grupos ds-modo" role="group" aria-label="Fase dos desenhos">
          {[["", "Todos"], ...fases].map(([k, l]) => <button key={k || "todas"} type="button" className={cx(vista.fase === k && "on")} aria-pressed={vista.fase === k} onClick={() => setVista({ ...vista, fase: k })}>{l.split(" · ").pop()}</button>)}
        </div>
      ) : null}
      <div className="toolbar ds-filtros">
        {verCj || verDocs ? null : <input type="search" aria-label="Procurar por número ou título" placeholder="Procurar número ou título" value={vista.q} onChange={(e) => setVista({ ...vista, q: e.target.value })} style={{ width: 220 }} />}
        <select className="filtro-proprio" aria-label="Filtrar por obra" value={vista.obra} onChange={(e) => setVista({ ...vista, obra: e.target.value })} style={{ width: "auto" }}>
          <option value="">Todas as obras</option>
          {obrasCom.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}
        </select>
        {!minhas.length ? (
          <select aria-label="Filtrar por especialidade" value={vista.esp} onChange={(e) => setVista({ ...vista, esp: e.target.value })} style={{ width: "auto" }}>
            <option value="">Todas as especialidades</option>
            {ESPECIALIDADES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        ) : null}
        {verCj || verDocs ? null : <select aria-label="Filtrar por estado" value={vista.estado} onChange={(e) => setVista({ ...vista, estado: e.target.value })} style={{ width: "auto" }}>
          <option value="">Todos os estados</option>
          <option value="estudo">Com revisão em estudo</option>
          <option value="semaprov">Sem revisão aprovada</option>
        </select>}
      </div>
      {verDocs ? <ListaFicheiros X={X} lista={docsObra.filter((d: any) => (!vista.esp || d.especialidade === vista.esp) && (!vista.fase || (d.fase || "exe") === vista.fase))} carregar={ed ? <BotaoFicheiros cls="btn primary" escolher={receber} /> : null} /> : verCj ? <ListaConjuntos X={X} lista={daVistaCj} ed={ed} esp={vista.esp} carregar={carregar(vista.esp && !consultar ? "Carregar " + vista.esp : "Carregar desenhos", "btn primary")} abrir={(id) => setVista({ ...vista, conjunto: id, folha: "" })} /> : !vis.length ? (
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
      {form ? <Formulario consultar={consultar} X={X} d={form.d} novoDesenho={form.novo} fechar={() => setForm(null)} /> : null}
    </div>
  );
}
