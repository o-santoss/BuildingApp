import { novoMenu, useMovel } from "./Construtor";
import { TarefasMovel, emCompleto, pedirCompleto } from "./Movel";
import { useSeguirFiltro } from "./filtro";
import { Fragment, useEffect, useRef, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { Pill, Kpi, Head, Empty } from "./Ui";

// Tarefas: um quadro geral para toda a equipa, não preso a um perfil.
// Cada pessoa cria as suas; vê só as suas ou o quadro de todos, com filtro por obra e por perfil.
// A tarefa pode estar ligada a uma obra (e, por ela, ao projeto e aos honorários) ou não.
// O tempo estimado e gasto, vezes o valor por hora da pessoa (ou o valor base da empresa), compara-se com os honorários.

const ESTADOS: [string, string, string][] = [["por-fazer", "Por fazer", ""], ["em-curso", "Em curso", "acc"], ["feita", "Feita", "ok"]];
const FASES: [string, string][] = [["", "Sem fase"], ["projeto", "Projeto"], ["licenciamento", "Licenciamento"], ["execucao", "Execução"], ["acompanhamento", "Acompanhamento de obra"], ["outra", "Outra"]];
const AREAS = ["construtor", "arquiteto", "pm", "engenheiro", "encarregado", "admin"];
const UI_KEY = "lpjcdb-tarefas-vista";
// Prioridade (24/12/2026): bandeira com cor, como no ClickUp; toca-se para mudar.
const PRIORIDADES: [string, string, string][] = [["", "Sem prioridade", ""], ["baixa", "Baixa", "#8A9099"], ["normal", "Normal", "#2F6F8F"], ["alta", "Alta", "#D49A1A"], ["urgente", "Urgente", "#C0392B"]];

type Vista = { ver: "minhas" | "todas"; obra: string; area: string; modo?: "lista" | "quadro" | "cronograma" | "tempo" };

export function eu(X: any) {
  // Quem está a usar: com contas reais, a pessoa da conta; sem contas, o perfil escolhido.
  if (X.mode === "cloud" && X.eu) return { id: String(X.eu.id), nome: (X.membro && X.membro.nome) || X.eu.email || "Eu" };
  const p = X.PERFIS[X.perfil] || {};
  return { id: "perfil:" + X.perfil, nome: p.nome || "Eu" };
}
const lerVista = (): Vista => {
  try { const v = JSON.parse(localStorage.getItem(UI_KEY) || "null"); if (v && v.ver) return { obra: "", area: "", ...v }; } catch (e) { /* sem armazenamento */ }
  return { ver: "minhas", obra: "", area: "" };
};


// Subtarefas dentro da janela da tarefa (24/12/2026): ver, marcar como feitas e acrescentar.
function SubtarefasForm({ X, t, me }: { X: any; t: any; me: { id: string; nome: string } }) {
  const [txt, setTxt] = useState("");
  const [, setN] = useState(0);
  if (t.paiId) { const pai = X.S.tarefas && X.S.tarefas[t.paiId]; return pai ? <p className="muted" style={{ margin: "9px 0 0" }}>Subtarefa de «{pai.titulo}».</p> : null; }
  const subs = X.list("tarefas").filter((x: any) => x.paiId === t.id).sort((a: any, b: any) => String(a.criado || "").localeCompare(String(b.criado || "")));
  const juntar = () => {
    const v = txt.trim(); if (!v) return;
    const o = { id: X.uid(), titulo: v, estado: "por-fazer", area: t.area || "", responsavel: t.responsavel || me.nome, obraId: t.obraId || "", fase: t.fase || "", criadoPor: me, criado: X.nowIso(), paiId: t.id };
    X.put("tarefas", o.id, o); X.render(); setTxt(""); setN((n) => n + 1);
  };
  return (
    <div className="fld tf-subs" style={{ marginTop: 9 }}>
      <span className="lbl">Subtarefas{subs.length ? " · " + subs.filter((x: any) => x.estado === "feita").length + "/" + subs.length + " feitas" : ""}</span>
      {subs.map((x: any) => (
        <label key={x.id} className="tf-sub-l">
          <input type="checkbox" checked={x.estado === "feita"} onChange={(e) => { X.put("tarefas", x.id, { ...x, estado: e.target.checked ? "feita" : "por-fazer", feitaEm: e.target.checked ? X.today() : undefined, atualizado: X.nowIso() }); X.render(); setN((n) => n + 1); }} />
          <span className={x.estado === "feita" ? "muted" : ""} style={x.estado === "feita" ? { textDecoration: "line-through" } : undefined}>{x.titulo}</span>
          {x.responsavel ? <span className="muted"> · {x.responsavel}</span> : null}
        </label>
      ))}
      {X.S.tarefas && X.S.tarefas[t.id] ? (
        <div className="tf-sub-nova">
          <input aria-label="Nova subtarefa" placeholder="Nova subtarefa e Enter" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); juntar(); } }} />
          <button type="button" className="btn sm" onClick={juntar}>Juntar</button>
        </div>
      ) : <span className="muted" style={{ fontSize: 12.5 }}>Grave a tarefa primeiro; depois pode juntar subtarefas.</span>}
    </div>
  );
}

function Formulario({ X, t, fechar, me }: { X: any; t: any; fechar: () => void; me: { id: string; nome: string } }) {
  const [v, setV] = useState<any>(() => ({ ...t }));
  const set = (k: string, x: any) => setV((o: any) => ({ ...o, [k]: x }));
  const pessoas = nomesPessoas(X, me);
  const obras = X.list("obras").filter((o: any) => !o.arquivada || o.id === v.obraId).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const novo = !X.S.tarefas[t.id];
  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!String(v.titulo || "").trim()) { X.toast("Escreva o que é para fazer."); return; }
    const o = { ...v, titulo: String(v.titulo).trim(), estimativaH: X.blank(v.estimativaH) ? "" : X.num(v.estimativaH), gastasH: X.blank(v.gastasH) ? "" : X.num(v.gastasH), atualizado: X.nowIso() };
    if (o.estado === "feita" && !o.feitaEm) o.feitaEm = X.today();
    if (o.estado !== "feita") delete o.feitaEm;
    X.put("tarefas", o.id, o);
    X.toast(novo ? "Tarefa criada." : "Tarefa guardada.");
    fechar();
    X.render();
  };
  const apagar = () => {
    X.askConfirm("Apagar a tarefa \"" + (t.titulo || "") + "\"?", "Apagar", () => { X.del("tarefas", t.id); X.render(); });
    fechar();
  };
  return (
    <div className="ov" onKeyDown={(e) => { if (e.key === "Escape") fechar(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="tf-tit">
        <form id="tform" onSubmit={guardar}>
          <div className="mh"><h2 id="tf-tit">{novo ? "Nova tarefa" : "Tarefa"}</h2><button type="button" className="x" aria-label="Fechar" onClick={fechar}>×</button></div>
          <div className="mb">
            <div className="fld"><label htmlFor="t-titulo">O que é para fazer *</label><input id="t-titulo" autoFocus value={v.titulo || ""} onChange={(e) => set("titulo", e.target.value)} /></div>
            <div className="grid2" style={{ marginTop: 9 }}>
              <div className="fld"><span className="lbl">Quem faz (uma ou mais pessoas, ou equipas)</span>
                <div className="tf-quem"><EscolherVarios X={X} t={v} pessoas={pessoas} largo gravar={(l) => setV((o: any) => comQuem(o, l))} /></div>
              </div>
              <div className="fld"><label htmlFor="t-area">Perfil</label>
                <select id="t-area" value={v.area || ""} onChange={(e) => set("area", e.target.value)}>
                  {AREAS.map((a) => <option key={a} value={a}>{(X.PERFIS[a] || {}).nome || a}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="t-obra">Obra</label>
                <select id="t-obra" value={v.obraId || ""} onChange={(e) => set("obraId", e.target.value)}>
                  <option value="">Sem obra</option>
                  {obras.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="t-fase">Fase</label>
                <select id="t-fase" value={v.fase || ""} onChange={(e) => set("fase", e.target.value)}>
                  {FASES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="t-estado">Estado</label>
                <select id="t-estado" value={v.estado || "por-fazer"} onChange={(e) => set("estado", e.target.value)}>
                  {ESTADOS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="t-pri">Prioridade</label>
                <select id="t-pri" value={v.prioridade || ""} onChange={(e) => set("prioridade", e.target.value)}>
                  {PRIORIDADES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              <div className="fld"><label htmlFor="t-ini">Início</label><input id="t-ini" type="date" value={v.inicio || ""} max={v.prazo || undefined} onChange={(e) => set("inicio", e.target.value)} /></div>
              <div className="fld"><label htmlFor="t-prazo">Prazo</label><input id="t-prazo" type="date" value={v.prazo || ""} onChange={(e) => set("prazo", e.target.value)} /></div>
              <div className="fld"><label htmlFor="t-est">Tempo estimado (horas)</label><input id="t-est" type="number" step="any" min="0" inputMode="decimal" value={v.estimativaH ?? ""} onChange={(e) => set("estimativaH", e.target.value)} /></div>
              {<div className="fld"><label htmlFor="t-gas">Tempo gasto (horas){v.cronoInicio ? " · cronómetro a contar" : ""}</label><input id="t-gas" type="number" step="any" min="0" inputMode="decimal" value={v.gastasH ?? ""} onChange={(e) => set("gastasH", e.target.value)} /></div>}
            </div>
            <SubtarefasForm X={X} t={v} me={me} />
            <div className="fld" style={{ marginTop: 9 }}><label htmlFor="t-desc">Notas</label><textarea id="t-desc" rows={3} value={v.descricao || ""} onChange={(e) => set("descricao", e.target.value)} /></div>
            <p className="muted" style={{ fontSize: 12, margin: "8px 0 0" }}>Criada por {v.criadoPor ? v.criadoPor.nome : me.nome}.</p>
          </div>
          <div className="mf">
            {!novo ? <button type="button" className="btn danger" onClick={apagar}>Apagar</button> : null}
            <span className="sp" />
            <button type="button" className="btn" onClick={fechar}>Cancelar</button>
            <button type="submit" className="btn primary">Guardar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Tempo das tarefas: cronómetro (guardado na tarefa, por isso continua a contar se a pessoa fechar a app
// ou mudar de aparelho) e tempo acrescentado à mão. Cada registo fica na lista "tempos" da tarefa.
export const fmtTempo = (h: number) => {
  const m = Math.round(h * 60);
  return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
};
const relogio = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = (n: number) => String(n).padStart(2, "0");
  return (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + d(Math.floor((s % 3600) / 60)) + ":" + d(s % 60);
};
function somarTempo(X: any, t: any, horas: number, registo: any) {
  const gastas = Math.round((X.num(t.gastasH) + horas) * 100) / 100;
  const o = { ...t, gastasH: gastas, tempos: [...(Array.isArray(t.tempos) ? t.tempos : []), registo], atualizado: X.nowIso() };
  delete o.cronoInicio; delete o.cronoPor;
  return o;
}
export function pararCronometro(X: any, t: any) {
  if (!t.cronoInicio) return t;
  const ate = new Date();
  const horas = Math.max(0, (ate.getTime() - new Date(t.cronoInicio).getTime()) / 3600000);
  return somarTempo(X, t, horas, { de: t.cronoInicio, ate: ate.toISOString(), min: Math.round(horas * 60), por: (t.cronoPor && t.cronoPor.nome) || "", modo: "cronometro" });
}
function Relogio({ desde }: { desde: string }) {
  const [, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  return <span className="tc-relogio" aria-live="off">{relogio(Date.now() - new Date(desde).getTime())}</span>;
}
function useTempo(X: any, t: any, me: { id: string; nome: string }) {
  const [mao, setMao] = useState(false);
  const [hh, setHh] = useState("");
  const [mm, setMm] = useState("");
  const iniciar = () => {
    // só um cronómetro de cada vez por pessoa: o que estava a contar para e guarda o tempo
    X.list("tarefas").filter((x: any) => x.cronoInicio && x.id !== t.id && x.cronoPor && x.cronoPor.id === me.id)
      .forEach((x: any) => X.put("tarefas", x.id, pararCronometro(X, x)));
    const o = { ...t, cronoInicio: new Date().toISOString(), cronoPor: me, atualizado: X.nowIso() };
    if ((o.estado || "por-fazer") === "por-fazer") o.estado = "em-curso";
    X.put("tarefas", t.id, o); X.render();
  };
  const parar = () => {
    const o = pararCronometro(X, t);
    X.put("tarefas", t.id, o); X.render();
    X.toast("Guardado: " + fmtTempo(X.num(o.gastasH) - X.num(t.gastasH)) + " nesta tarefa.");
  };
  const juntar = () => {
    const h = (X.num(hh) || 0) + (X.num(mm) || 0) / 60;
    if (!(h > 0)) { X.toast("Escreva as horas ou os minutos."); return; }
    X.put("tarefas", t.id, somarTempo(X, t, h, { ate: new Date().toISOString(), min: Math.round(h * 60), por: me.nome, modo: "manual" }));
    X.render(); X.toast("Acrescentado: " + fmtTempo(h) + ".");
    setMao(false); setHh(""); setMm("");
  };
  return { mao, setMao, hh, setHh, mm, setMm, iniciar, parar, juntar };
}
function TempoTarefa({ X, t, me }: { X: any; t: any; me: { id: string; nome: string } }) {
  const { mao, setMao, hh, setHh, mm, setMm, iniciar, parar, juntar } = useTempo(X, t, me);
  const apagar = () => X.askConfirm("Apagar a tarefa \"" + (t.titulo || "") + "\"? Não se pode desfazer.", "Apagar", () => { X.del("tarefas", t.id); X.render(); });
  // o cronómetro e o tempo gasto são para todos, também para quem é convidado num projeto (24/12/2026)
  const comTempo = true;
  return (
    <div className="tc-tempo">
      {comTempo ? (t.cronoInicio ? (
        <button type="button" className="btn sm tc-parar" onClick={parar} aria-label={"Parar o cronómetro de " + t.titulo}>■ Parar <Relogio desde={t.cronoInicio} /></button>
      ) : (
        <button type="button" className="btn sm" onClick={iniciar} aria-label={"Iniciar o cronómetro de " + t.titulo}>▶ Iniciar</button>
      )) : null}
      {comTempo ? <button type="button" className="btn sm" aria-expanded={mao} onClick={() => setMao(!mao)}>+ Tempo</button> : null}
      <span className="sp" />
      <button type="button" className="btn sm tc-apagar" onClick={apagar} aria-label={"Apagar a tarefa " + t.titulo}>Apagar</button>
      {mao ? (
        <div className="tc-mao">
          <label>Horas<input type="number" min="0" step="1" inputMode="numeric" value={hh} onChange={(e) => setHh(e.target.value)} autoFocus /></label>
          <label>Minutos<input type="number" min="0" max="59" step="5" inputMode="numeric" value={mm} onChange={(e) => setMm(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") juntar(); }} /></label>
          <button type="button" className="btn sm primary" onClick={juntar}>Acrescentar</button>
        </div>
      ) : null}
    </div>
  );
}

export function nomesPessoas(X: any, me: { nome: string }) {
  const s = new Set<string>([me.nome]);
  X.list("colaboradores").forEach((c: any) => c.nome && s.add(c.nome));
  X.list("trabalhadores").forEach((c: any) => c.nome && s.add(c.nome));
  X.list("tarefas").forEach((t: any) => t.responsavel && s.add(t.responsavel));
  return [...s].sort((a, b) => a.localeCompare(b, "pt"));
}


// ---------- Lista como no ClickUp (24/12/2026): grupos por estado, colunas Responsável, Prazo, Prioridade e Tempo ----------
// Nome do projeto de uma obra: o do projeto ligado a ela, se houver; senão a designação da obra.
const nomeProj = (X: any, ob: any) => {
  if (!ob) return "Sem projeto";
  const pj = X.projDaObra ? X.projDaObra(ob) : null;
  return String((pj && pj.nome) || ob.designacao || ob.codigo).replace(/\s*\(exemplo\)\s*$/i, "");
};
const iniciais = (n: string) => String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
const DSEM = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
function prazoTexto(X: any, d: string, hoje: string) {
  const dias = Math.round((new Date(d + "T12:00:00").getTime() - new Date(hoje + "T12:00:00").getTime()) / 86400000);
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Amanhã";
  if (dias === -1) return "Ontem";
  if (dias > 1 && dias < 7) return DSEM[new Date(d + "T12:00:00").getDay()];
  return X.fdate(d);
}
function TempoCelula({ X, t, me }: { X: any; t: any; me: { id: string; nome: string } }) {
  const { mao, setMao, hh, setHh, mm, setMm, iniciar, parar, juntar } = useTempo(X, t, me);
  const g = X.num(t.gastasH);
  return (
    <div className="tl-tempo">
      {t.cronoInicio ? (
        <button type="button" className="tl-play on" onClick={parar} aria-label={"Parar o cronómetro de " + t.titulo}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" /></svg></button>
      ) : (
        <button type="button" className="tl-play" onClick={iniciar} aria-label={"Iniciar a tarefa " + t.titulo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg></button>
      )}
      <span className="tl-t">{t.cronoInicio ? <Relogio desde={t.cronoInicio} /> : fmtTempo(g)}{t.cronoInicio && g > 0 ? <small className="muted"> + {fmtTempo(g)}</small> : null}</span>
      <button type="button" className="tl-mais" aria-expanded={mao} aria-label={"Pôr à mão o tempo de " + t.titulo} title="Esqueceu-se de iniciar? Ponha aqui o tempo" onClick={() => setMao(!mao)}>+</button>
      {mao ? (
        <div className="tl-pop" role="dialog" aria-label="Tempo gasto">
          <strong>Quanto tempo levou?</strong>
          <div className="tl-pop-l">
            <label>Horas<input type="number" min="0" step="1" inputMode="numeric" value={hh} onChange={(e) => setHh(e.target.value)} autoFocus /></label>
            <label>Minutos<input type="number" min="0" max="59" step="5" inputMode="numeric" value={mm} onChange={(e) => setMm(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") juntar(); if (e.key === "Escape") setMao(false); }} /></label>
          </div>
          <div className="tl-pop-b"><button type="button" className="btn sm" onClick={() => setMao(false)}>Cancelar</button><button type="button" className="btn sm primary" onClick={juntar}>Acrescentar</button></div>
        </div>
      ) : null}
    </div>
  );
}
// Escolher na própria linha (responsável, prioridade): abre uma lista pequena por baixo do botão.
function Escolher({ rotulo, botao, opcoes, valor, mostrar, escolher }: { rotulo: string; botao: any; opcoes: [string, string][]; valor: string; mostrar: (k: string, l: string) => any; escolher: (v: string) => void }) {
  const [ab, setAb] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ab) return;
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAb(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setAb(false); };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, [ab]);
  return (
    <div className="tl-esc" ref={ref}>
      <button type="button" className="tl-esc-b" aria-haspopup="listbox" aria-expanded={ab} aria-label={rotulo} onClick={() => setAb(!ab)}>{botao}</button>
      {ab ? (
        <ul className="tl-esc-l" role="listbox" aria-label={rotulo}>
          {opcoes.map(([k, l]) => (
            <li key={k || "-"} role="option" aria-selected={k === valor}>
              <button type="button" className={cx(k === valor && "on")} onClick={() => { escolher(k); setAb(false); }}>{mostrar(k, l)}</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// Várias pessoas ou equipas numa tarefa (24/12/2026): "responsaveis" guarda os nomes das pessoas e "equipa:<id>" para as equipas.
// "responsavel" continua a ter a primeira pessoa, para o que já usava um só nome (filtros, valor por hora, base de dados).
export const quemFaz = (t: any): string[] => (Array.isArray(t.responsaveis) && t.responsaveis.length ? t.responsaveis : t.responsavel ? [t.responsavel] : []);
const nomeQuem = (X: any, k: string) => (k.startsWith("equipa:") ? "Equipa " + String(((X.S.equipas || {})[k.slice(7)] || {}).nome || "?").replace(/\s*\(exemplo\)\s*$/i, "") : k);
const comQuem = (t: any, lista: string[]) => ({ ...t, responsaveis: lista, responsavel: lista.find((k) => !k.startsWith("equipa:")) || "" });
function EscolherVarios({ X, t, pessoas, gravar, largo }: { X: any; t: any; pessoas: string[]; gravar: (lista: string[]) => void; largo?: boolean }) {
  const [ab, setAb] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ab) return;
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAb(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setAb(false); };
    document.addEventListener("mousedown", f); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", f); document.removeEventListener("keydown", k); };
  }, [ab]);
  const lista = quemFaz(t);
  const equipas = X.list("equipas").filter((e: any) => e.ativo !== false);
  const alterna = (k: string) => gravar(lista.includes(k) ? lista.filter((x) => x !== k) : [...lista, k]);
  const av = (k: string) => <span key={k} className={cx("tl-av", k.startsWith("equipa:") && "eq")} title={nomeQuem(X, k)}>{k.startsWith("equipa:") ? "EQ" : iniciais(k)}</span>;
  const texto = lista.length === 0 ? "" : lista.length === 1 ? nomeQuem(X, lista[0]).split(" ").slice(0, largo ? 3 : 1).join(" ") : lista.length === 2 ? lista.map((k) => nomeQuem(X, k).split(" ")[0]).join(" e ") : nomeQuem(X, lista[0]).split(" ")[0] + " +" + (lista.length - 1);
  return (
    <div className="tl-esc" ref={ref}>
      <button type="button" className="tl-esc-b" aria-haspopup="listbox" aria-expanded={ab} aria-label={"Quem faz: " + t.titulo + (lista.length ? " (" + lista.map((k) => nomeQuem(X, k)).join(", ") + ")" : "")} onClick={() => setAb(!ab)}>
        {lista.length ? <><span className="tl-avs">{lista.slice(0, 3).map(av)}</span><span className="tl-nm">{texto}</span></> : <span className="tl-vazio"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="4" /><path d="M3 20c0-3.5 3-6 7-6M18 15v6M15 18h6" /></svg></span>}
      </button>
      {ab ? (
        <div className="tl-esc-l tl-varios" role="listbox" aria-multiselectable="true" aria-label={"Quem faz: " + t.titulo}>
          <span className="tl-esc-t">Pessoas</span>
          {pessoas.map((n) => (
            <label key={n} className={cx("tl-esc-o", lista.includes(n) && "on")}><input type="checkbox" checked={lista.includes(n)} onChange={() => alterna(n)} />{av(n)}{n}</label>
          ))}
          {equipas.length ? <span className="tl-esc-t">Equipas</span> : null}
          {equipas.map((e: any) => {
            const k = "equipa:" + e.id;
            return <label key={k} className={cx("tl-esc-o", lista.includes(k) && "on")}><input type="checkbox" checked={lista.includes(k)} onChange={() => alterna(k)} />{av(k)}{nomeQuem(X, k)}<span className="muted"> · {(e.membros || []).length}</span></label>;
          })}
          {lista.length ? <button type="button" className="tl-esc-limpar" onClick={() => gravar([])}>Tirar todos</button> : null}
        </div>
      ) : null}
    </div>
  );
}
function ListaTarefas({ X, ts, me, hoje, abrir, mover, vistaObra, criar }: { X: any; ts: any[]; me: { id: string; nome: string }; hoje: string; abrir: (t: any) => void; mover: (t: any, e: string) => void; vistaObra: string; criar: (titulo: string, estado: string, obraId: string, paiId?: string) => void }) {
  const [fechados, setFechados] = useState<Record<string, boolean>>({});
  const fechado = (k: string) => (k in fechados ? fechados[k] : k.endsWith("|feita"));
  const [novaEm, setNovaEm] = useState("");
  const [txt, setTxt] = useState("");
  // o cronómetro e o tempo gasto são para todos, também para quem é convidado num projeto (24/12/2026)
  const comTempo = true;
  const pessoas = nomesPessoas(X, me);
  const grava = (t: any, mud: any) => { X.put("tarefas", t.id, { ...t, ...mud, atualizado: X.nowIso() }); X.render(); };
  // Subtarefas (24/12/2026): tarefas com «paiId»; aparecem por baixo da tarefa principal, com o seu estado, responsável e tempo.
  const [subFech, setSubFech] = useState<Record<string, boolean>>({});
  const [novaSub, setNovaSub] = useState("");
  const subsDe = (t: any) => X.list("tarefas").filter((x: any) => x.paiId === t.id).sort((a: any, b: any) => String(a.criado || "").localeCompare(String(b.criado || "")));
  const criarSub = (titulo: string, pai: any) => criar(titulo, "por-fazer", pai.obraId || "", pai.id);
  // uma secção por obra, como os projetos do ClickUp; as tarefas sem obra ficam no fim
  const obrasL: string[] = [...new Set(ts.map((t: any) => String(t.obraId || "")))].sort((a, b) => (!a ? 1 : !b ? -1 : String((X.S.obras[a] || {}).codigo).localeCompare(String((X.S.obras[b] || {}).codigo))));
  if (!obrasL.length) obrasL.push(vistaObra && vistaObra !== "-" ? vistaObra : "");
  const ORDEM: [string, string, string][] = [ESTADOS[1], ESTADOS[0], ESTADOS[2]];
  const icEstado = (k: string) => k === "feita" ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" className="cheio" /><path d="M8 12.5l3 3 5-6" className="visto" /></svg>
    : k === "em-curso" ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" className="cheio" /></svg>
    : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" strokeDasharray="3 3" /></svg>;
  const seguinte = (k: string) => (k === "por-fazer" ? "em-curso" : k === "em-curso" ? "feita" : "por-fazer");
  // uma linha de tarefa; as subtarefas aparecem por baixo, um pouco para dentro
  const linha = (t: any, sub: boolean): any => {
                  const late = t.estado !== "feita" && t.prazo && t.prazo < hoje;
                  const pri = PRIORIDADES.find((p) => p[0] === (t.prioridade || "")) || PRIORIDADES[0];
                  return (
                    <div key={t.id} className={cx("tl-l", "tl-c-" + (t.estado || "por-fazer"), t.estado === "feita" && "feita", !comTempo && "sem-tempo", sub && "tl-sub")} style={{ ["--pc" as any]: (PRIORIDADES.find((p) => p[0] === (t.prioridade || "")) || PRIORIDADES[0])[2] || "transparent" }} role="row">
                      <span className="tl-nome" role="cell">
                        <button type="button" className={cx("tl-est", "tl-" + (t.estado || "por-fazer"))} aria-label={"Passar a " + (ESTADOS.find((e) => e[0] === seguinte(t.estado || "por-fazer")) || ["", ""])[1]} title="Mudar o estado" onClick={() => mover(t, seguinte(t.estado || "por-fazer"))}>{icEstado(t.estado || "por-fazer")}</button>
                        {!sub && subsDe(t).length ? <button type="button" className="tl-subseta" aria-expanded={!subFech[t.id]} aria-label={(subFech[t.id] ? "Mostrar" : "Esconder") + " as subtarefas"} onClick={() => setSubFech({ ...subFech, [t.id]: !subFech[t.id] })}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={subFech[t.id] ? "M9 6l6 6-6 6" : "M6 9l6 6 6-6"} /></svg></button> : null}
                        <button type="button" className="tl-titulo" onClick={() => abrir(t)}><span>{t.titulo}</span></button>{" "}
                        {!sub && subsDe(t).length ? <span className="tl-subcont" title="Subtarefas feitas">{subsDe(t).filter((x: any) => x.estado === "feita").length}/{subsDe(t).length}</span> : null}
                        {!sub ? <button type="button" className="tl-subadd" aria-label={"Nova subtarefa de " + t.titulo} title="Nova subtarefa" onClick={() => { setSubFech({ ...subFech, [t.id]: false }); setNovaSub(t.id); setTxt(""); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v9a3 3 0 0 0 3 3h9M14 12l4 4-4 4" /></svg><span>Subtarefa</span></button> : null}
                      </span>
                      <span role="cell"><EscolherVarios X={X} t={t} pessoas={pessoas} gravar={(l) => { X.put("tarefas", t.id, { ...comQuem(t, l), atualizado: X.nowIso() }); X.render(); }} /></span>
                      <span role="cell" className="tl-data">
                        <button type="button" className={cx(t.prazo ? "tl-prazo" : "tl-vazio", late && "neg")} aria-label={"Data limite de " + t.titulo + (t.prazo ? ": " + X.fdate(t.prazo) : "")} onClick={(e) => { const inp = (e.currentTarget.nextSibling as HTMLInputElement); try { inp.showPicker(); } catch (er) { inp.focus(); inp.click(); } }}>
                          {t.prazo ? prazoTexto(X, t.prazo, hoje) : <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M16 15v5M13.5 17.5h5" /></svg>}
                        </button>
                        <input type="date" tabIndex={-1} aria-hidden="true" className="tl-data-inp" value={t.prazo || ""} onChange={(e) => grava(t, { prazo: e.target.value })} />
                        {t.prazo ? <button type="button" className="tl-limpar" aria-label="Tirar a data limite" onClick={() => grava(t, { prazo: "" })}>×</button> : null}
                      </span>
                      <span role="cell"><Escolher rotulo={"Prioridade de " + t.titulo} botao={<span className={cx("tl-pri", !pri[0] && "tl-vazio")} style={{ ["--pc" as any]: pri[2] || "currentColor" }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" className={pri[0] ? "cheia" : ""} /></svg>{pri[0] ? <span>{pri[1]}</span> : null}</span>}
                        opcoes={PRIORIDADES.map(([k, l]) => [k, l] as [string, string])} valor={t.prioridade || ""} mostrar={(k, l) => { const c = (PRIORIDADES.find((x) => x[0] === k) || PRIORIDADES[0])[2]; return <span className="tl-pri" style={{ ["--pc" as any]: c || "currentColor" }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" className={k ? "cheia" : ""} /></svg>{l}</span>; }} escolher={(v) => grava(t, { prioridade: v })} /></span>
                      <span role="cell"><input className="tl-est-h" type="number" min="0" step="0.5" inputMode="decimal" aria-label={"Tempo estimado de " + t.titulo + ", em horas"} placeholder="—" defaultValue={X.blank(t.estimativaH) ? "" : String(t.estimativaH)} key={t.id + ":" + (t.estimativaH ?? "")} onBlur={(e) => { const v = e.target.value; if (String(v) !== String(t.estimativaH ?? "")) grava(t, { estimativaH: v }); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /><span className="muted tl-h">h</span></span>
                      {comTempo ? <span role="cell"><TempoCelula X={X} t={t} me={me} /></span> : null}
                    </div>
                  );
  };
  const gravarNova = (estado: string, obraId: string) => { const v = txt.trim(); if (v) criar(v, estado, obraId); setTxt(""); };
  return (
    <div className="tl" role="table" aria-label="Tarefas">
      {obrasL.map((oid) => {
        const ob = oid ? X.S.obras[oid] : null;
        const doProj = ts.filter((t: any) => (t.obraId || "") === oid && !(t.paiId && X.S.tarefas && X.S.tarefas[t.paiId]));
        const projAberto = !fechado("o:" + oid);
        return (
        <section key={oid || "-"} className="tl-proj" aria-label={nomeProj(X, ob)}>
          <div className="tl-pcab">
            <span className="tl-migalha muted">Projetos{ob ? " / " + ob.codigo : ""}</span>
            <div className="tl-ptit">
              <button type="button" className="tl-seta" aria-expanded={projAberto} aria-label={(projAberto ? "Fechar " : "Abrir ") + nomeProj(X, ob)} onClick={() => setFechados({ ...fechados, ["o:" + oid]: projAberto })}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={projAberto ? "M6 9l6 6 6-6" : "M9 6l6 6-6 6"} /></svg>
              </button>
              <h2>{nomeProj(X, ob)}</h2>
              <span className="muted">{doProj.length} {doProj.length === 1 ? "tarefa" : "tarefas"} · {fmtTempo(X.sum(doProj, (t: any) => X.num(t.gastasH)))} gastas{X.sum(doProj, (t: any) => X.num(t.estimativaH)) ? " de " + X.nf(X.sum(doProj, (t: any) => X.num(t.estimativaH)), 1) + " h estimadas" : ""}</span>
            </div>
          </div>
          {projAberto ? <>
          <div className={cx("tl-l tl-cab", !comTempo && "sem-tempo")} role="row">
            <span role="columnheader">Nome</span><span role="columnheader">Responsável</span><span role="columnheader">Data limite</span><span role="columnheader">Prioridade</span><span role="columnheader">Estimado</span>{comTempo ? <span role="columnheader">Tempo gasto</span> : null}
          </div>
      {ORDEM.map(([k, l, c]) => {
        const grupo = doProj.filter((t: any) => (t.estado || "por-fazer") === k);
        const gk = oid + "|" + k;
        const aberto = !fechado(gk);
        return (
          <div key={k} className={cx("tl-grupo", k === "em-curso" && grupo.length > 0 && "ativo")} role="rowgroup">
            <div className="tl-gcab">
              <button type="button" className="tl-seta" aria-expanded={aberto} aria-label={(aberto ? "Fechar " : "Abrir ") + l} onClick={() => setFechados({ ...fechados, [gk]: aberto })}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={aberto ? "M6 9l6 6 6-6" : "M9 6l6 6-6 6"} /></svg>
              </button>
              <span className={cx("tl-pill", "tl-" + k)}>{icEstado(k)}{l.toUpperCase()}</span>
              <span className="muted">{grupo.length}</span>
              <button type="button" className="tl-add-cab" aria-label={"Nova tarefa em " + l} onClick={() => { setFechados({ ...fechados, [gk]: false }); setNovaEm(gk); setTxt(""); }}>+</button>
            </div>
            {aberto ? (
              <>
                {grupo.map((t: any) => (
                  <Fragment key={t.id}>
                    {linha(t, false)}
                    {!subFech[t.id] ? subsDe(t).map((x: any) => linha(x, true)) : null}
                    {novaSub === t.id ? (
                      <div className="tl-l tl-nova tl-sub" role="row">
                        <span className="tl-nome" role="cell">
                          <span className="tl-est">{icEstado("por-fazer")}</span>
                          <input autoFocus aria-label={"Nome da subtarefa de " + t.titulo} placeholder="Nome da subtarefa e Enter" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { const v = txt.trim(); if (v) criarSub(v, t); setTxt(""); } if (e.key === "Escape") { setNovaSub(""); setTxt(""); } }} onBlur={() => { const v = txt.trim(); if (v) criarSub(v, t); setTxt(""); setNovaSub(""); }} />
                        </span>
                      </div>
                    ) : null}
                  </Fragment>
                ))}
                {novaEm === gk ? (
                  <div className="tl-l tl-nova" role="row">
                    <span className="tl-nome" role="cell">
                      <span className="tl-est">{icEstado(k)}</span>
                      <input autoFocus aria-label="Nome da tarefa nova" placeholder="Nome da tarefa e Enter" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") gravarNova(k, oid); if (e.key === "Escape") { setNovaEm(""); setTxt(""); } }} onBlur={() => { gravarNova(k, oid); setNovaEm(""); }} />
                    </span>
                  </div>
                ) : (
                  <button type="button" className="tl-adicionar" onClick={() => { setNovaEm(gk); setTxt(""); }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>Adicionar tarefa</button>
                )}
              </>
            ) : null}
          </div>
        );
      })}
          </> : null}
        </section>
        );
      })}
    </div>
  );
}


// Mapa do tempo (24/12/2026): quanto tempo está a levar cada tarefa, por projeto, face ao estimado; e o total por pessoa.
function MapaTempo({ X, ts }: { X: any; ts: any[] }) {
  const [ver, setVer] = useState<"projetos" | "pessoas">("projetos");
  const obrasL: string[] = [...new Set(ts.map((t: any) => String(t.obraId || "")))].sort((a, b) => (!a ? 1 : !b ? -1 : String((X.S.obras[a] || {}).codigo).localeCompare(String((X.S.obras[b] || {}).codigo))));
  const gasto = (t: any) => X.num(t.gastasH) + (t.cronoInicio ? (Date.now() - new Date(t.cronoInicio).getTime()) / 3600000 : 0);
  const Barra = ({ g, e }: { g: number; e: number }) => {
    const max = Math.max(g, e, 0.01);
    const passou = e > 0 && g > e;
    return (
      <span className="mt-barra" title={fmtTempo(g) + (e ? " de " + X.nf(e, 1) + " h estimadas" : "")}>
        {e > 0 ? <i className="mt-est" style={{ width: (e / max) * 100 + "%" }} /> : null}
        <i className={cx("mt-gas", passou && "passou")} style={{ width: (g / max) * 100 + "%" }} />
      </span>
    );
  };
  const Pct = ({ g, e }: { g: number; e: number }) => (e > 0 ? <Pill t={X.nf((g / e) * 100, 0) + " %"} cls={g > e ? "bad" : g > e * 0.8 ? "warn" : "ok"} /> : <span className="muted">—</span>);
  const csv = () => {
    const l = [["Projeto", "Tarefa", "Responsável", "Estado", "Estimado (h)", "Gasto (h)"]];
    ts.forEach((t: any) => { const ob = t.obraId && X.S.obras[t.obraId]; l.push([nomeProj(X, ob), t.titulo, quemFaz(t).map((k) => nomeQuem(X, k)).join(", "), (ESTADOS.find((e) => e[0] === t.estado) || ["", ""])[1], String(X.num(t.estimativaH)).replace(".", ","), String(Math.round(gasto(t) * 100) / 100).replace(".", ",")]); });
    const txt = "\ufeff" + l.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const u = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = u; a.download = X.today().replace(/-/g, "") + "-Mapa do tempo das tarefas.csv"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  };
  const pessoas = [...new Set(ts.flatMap((t: any) => (quemFaz(t).length ? quemFaz(t).map((k) => nomeQuem(X, k)) : ["Sem responsável"])))].sort((a, b) => a.localeCompare(b, "pt"));
  const totG = X.sum(ts, gasto), totE = X.sum(ts, (t: any) => X.num(t.estimativaH));
  return (
    <div className="mt">
      <div className="mt-topo">
        <div className="seg" role="tablist" aria-label="Ver o tempo por">
          <button type="button" role="tab" aria-selected={ver === "projetos"} className={cx(ver === "projetos" && "on")} onClick={() => setVer("projetos")}>Por projeto</button>
          <button type="button" role="tab" aria-selected={ver === "pessoas"} className={cx(ver === "pessoas" && "on")} onClick={() => setVer("pessoas")}>Por pessoa</button>
        </div>
        <span className="mt-tot"><strong>{fmtTempo(totG)}</strong> gastas{totE ? <> de <strong>{X.nf(totE, 1)} h</strong> estimadas</> : null}</span>
        <button type="button" className="btn sm" onClick={csv}>Descarregar (Excel)</button>
      </div>
      <p className="muted mt-leg"><i className="mt-sw gas" /> gasto <i className="mt-sw est" /> estimado <i className="mt-sw passou" /> passou do estimado</p>
      {ver === "projetos" ? obrasL.map((oid) => {
        const ob = oid ? X.S.obras[oid] : null;
        const doP = ts.filter((t: any) => String(t.obraId || "") === oid);
        // as subtarefas ficam logo a seguir à sua tarefa
        const tt = doP.filter((t: any) => !t.paiId || !doP.some((x: any) => x.id === t.paiId)).sort((a: any, b: any) => gasto(b) - gasto(a))
          .flatMap((t: any) => [t, ...doP.filter((x: any) => x.paiId === t.id)]);
        const g = X.sum(tt, gasto), e = X.sum(tt, (t: any) => X.num(t.estimativaH));
        return (
          <section key={oid || "-"} className="card mt-proj">
            <div className="ch"><h3>{nomeProj(X, ob)}</h3><span className="muted">{fmtTempo(g)}{e ? " de " + X.nf(e, 1) + " h" : ""}</span></div>
            <div className="tw">
              <table>
                <colgroup><col /><col style={{ width: "16%" }} /><col style={{ width: "10%" }} /><col style={{ width: "11%" }} /><col style={{ width: "26%" }} /><col style={{ width: "8%" }} /></colgroup>
                <thead><tr><th>Tarefa</th><th>Responsável</th><th className="r">Estimado</th><th className="r">Gasto</th><th /><th className="r">%</th></tr></thead>
                <tbody>
                  {tt.map((t: any) => (
                    <tr key={t.id}>
                      <td>{t.paiId ? <span className="muted">↳ </span> : null}{t.titulo}{t.cronoInicio ? <span className="mt-agora"> · a contar</span> : null}</td>
                      <td>{quemFaz(t).map((k) => nomeQuem(X, k)).join(", ") || "—"}</td>
                      <td className="r">{X.num(t.estimativaH) ? X.nf(t.estimativaH, 1) + " h" : "—"}</td>
                      <td className="r">{fmtTempo(gasto(t))}</td>
                      <td><Barra g={gasto(t)} e={X.num(t.estimativaH)} /></td>
                      <td className="r"><Pct g={gasto(t)} e={X.num(t.estimativaH)} /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={2}><strong>Total do projeto</strong></td><td className="r"><strong>{e ? X.nf(e, 1) + " h" : "—"}</strong></td><td className="r"><strong>{fmtTempo(g)}</strong></td><td><Barra g={g} e={e} /></td><td className="r"><Pct g={g} e={e} /></td></tr></tfoot>
              </table>
            </div>
          </section>
        );
      }) : (
        <section className="card mt-proj">
          <div className="tw">
            <table>
              <colgroup><col /><col style={{ width: "10%" }} /><col style={{ width: "10%" }} /><col style={{ width: "11%" }} /><col style={{ width: "30%" }} /><col style={{ width: "8%" }} /></colgroup>
              <thead><tr><th>Pessoa</th><th className="r">Tarefas</th><th className="r">Estimado</th><th className="r">Gasto</th><th /><th className="r">%</th></tr></thead>
              <tbody>
                {pessoas.map((n) => {
                  const tt = ts.filter((t: any) => (quemFaz(t).length ? quemFaz(t).map((k) => nomeQuem(X, k)) : ["Sem responsável"]).includes(n));
                  const g = X.sum(tt, gasto), e = X.sum(tt, (t: any) => X.num(t.estimativaH));
                  return <tr key={n}><td>{n}</td><td className="r">{tt.length}</td><td className="r">{e ? X.nf(e, 1) + " h" : "—"}</td><td className="r">{fmtTempo(g)}</td><td><Barra g={g} e={e} /></td><td className="r"><Pct g={g} e={e} /></td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}


// ---------- Cronograma (diagrama de Gantt), 29/12/2026 ----------
// Uma linha por tarefa (as subtarefas por baixo), agrupadas por projeto; a barra vai do início à data limite.
// Arrastar a barra muda as duas datas; arrastar a ponta direita muda só a data limite.
const DIA_MS = 86400000;
const dIso = (t: string) => new Date(t + "T12:00:00");
const isoD = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const somaDias = (t: string, n: number) => { const d = dIso(t); d.setDate(d.getDate() + n); return isoD(d); };
const entre = (a: string, b: string) => Math.round((dIso(b).getTime() - dIso(a).getTime()) / DIA_MS);
const MESES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DSEM_C = ["dom", "2ª", "3ª", "4ª", "5ª", "6ª", "sáb"];
const semanaN = (t: string) => { const d = dIso(t); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const j = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d.getTime() - j.getTime()) / DIA_MS - 3 + ((j.getDay() + 6) % 7)) / 7); };
// No telemóvel (02/01/2027): uma semana ou cinco de cada vez, à largura do ecrã. O nome fica por cima da barra e muda-se
// de datas com as setas; nada se arrasta para o lado. Tocar numa tarefa abre-a, para mudar as datas.
function CronogramaMovel({ X, ts, hoje, abrir }: { X: any; ts: any[]; hoje: string; abrir: (t: any) => void }) {
  const [n, setN] = useState(7);
  const seg = (d: string) => somaDias(d, -((dIso(d).getDay() + 6) % 7));
  const [de, setDe] = useState(seg(hoje));
  const ate = somaDias(de, n - 1), dias = Array.from({ length: n }, (_, i) => somaDias(de, i));
  const dm = (d: string) => dIso(d).getDate() + " " + MESES_C[dIso(d).getMonth()];
  const obrasL: string[] = [...new Set(ts.map((t: any) => String(t.obraId || "")))];
  return (
    <div className="gm">
      <div className="gm-nav">
        <button type="button" className="btn" aria-label="Datas anteriores" onClick={() => setDe(somaDias(de, -n))}>‹</button>
        <strong aria-live="polite">{dm(de)} – {dm(ate)}</strong>
        <button type="button" className="btn" aria-label="Datas seguintes" onClick={() => setDe(somaDias(de, n))}>›</button>
      </div>
      <div className="gm-nav">
        <div className="seg" role="group" aria-label="Escala">
          <button type="button" className={cx(n === 7 && "on")} aria-pressed={n === 7} onClick={() => setN(7)}>Semana</button>
          <button type="button" className={cx(n === 35 && "on")} aria-pressed={n === 35} onClick={() => { setN(35); }}>5 semanas</button>
        </div>
        <button type="button" className="btn" onClick={() => setDe(seg(hoje))}>Hoje</button>
      </div>
      {obrasL.map((oid) => (
        <section key={oid} className="card gm-p" aria-label={nomeProj(X, oid ? X.S.obras[oid] : null)}>
          <h3>{nomeProj(X, oid ? X.S.obras[oid] : null)}</h3>
          <div className="gm-dias" aria-hidden="true">{dias.filter((_, i) => n === 7 || i % 7 === 0).map((d) => <span key={d} className={cx(d === hoje && n === 7 && "hoje")}>{n === 7 ? <>{DSEM_C[dIso(d).getDay()]}<b>{dIso(d).getDate()}</b></> : dm(d)}</span>)}</div>
          {ts.filter((t: any) => String(t.obraId || "") === oid).sort((a: any, b: any) => String(a.inicio || a.prazo || "9999").localeCompare(String(b.inicio || b.prazo || "9999"))).map((t: any) => {
            const i = t.inicio || t.prazo, f = t.prazo || t.inicio;
            const a = i ? Math.max(0, entre(de, i)) : 0, b = i ? Math.min(n - 1, entre(de, f)) : -1;
            const late = t.estado !== "feita" && f && f < hoje;
            return (
              <button key={t.id} type="button" className={cx("gm-t", t.paiId && "sub")} onClick={() => abrir(t)}>
                <span className="gm-n"><span className={cx("gt-est", "e-" + (t.estado || "por-fazer"))} aria-hidden="true" /><span>{t.titulo}</span><small className={cx("muted", late && "neg")}>{!i ? "sem datas" : i === f ? dm(f) : dm(i) + " – " + dm(f)}</small></span>
                {b >= a ? <span className="gm-l" style={{ backgroundSize: 100 / (n === 7 ? 7 : 5) + "% 100%" }} aria-hidden="true">{hoje >= de && hoje <= ate ? <i className="gm-h" style={{ left: ((entre(de, hoje) + 0.5) / n) * 100 + "%" }} /> : null}<i className={cx("gm-b", "e-" + (t.estado || "por-fazer"), late && "atraso")} style={{ left: (a / n) * 100 + "%", width: ((b - a + 1) / n) * 100 + "%" }} /></span>
                  : i ? <small className="muted gm-fora">{f < de ? "‹ antes destas datas" : "depois destas datas ›"}</small> : null}
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}
function Cronograma({ X, ts, hoje, abrir }: { X: any; ts: any[]; hoje: string; abrir: (t: any) => void }) {
  const [escala, setEscala] = useState<"semana" | "mes">("semana");
  const [arr, setArr] = useState<{ id: string; modo: "mover" | "fim"; x0: number; dd: number } | null>(null);
  // tarefa sem datas: clicar num dia marca esse dia; arrastar marca do primeiro ao último dia (como no ClickUp)
  const [agd, setAgd] = useState<{ id: string; a: string; b: string } | null>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const DW = escala === "semana" ? 44 : 16;
  const iniDe = (t: any) => t.inicio || t.prazo || "";
  const fimDe = (t: any) => t.prazo || t.inicio || "";
  const datas = ts.flatMap((t: any) => [iniDe(t), fimDe(t)]).filter(Boolean).sort();
  let a0 = somaDias(datas[0] && datas[0] < hoje ? datas[0] : hoje, -7);
  const dA = dIso(a0); a0 = somaDias(a0, -((dA.getDay() + 6) % 7)); // começa numa segunda
  const fim = somaDias(datas.length && datas[datas.length - 1] > hoje ? datas[datas.length - 1] : hoje, 42);
  const nDias = entre(a0, fim) + 1;
  const dias = Array.from({ length: nDias }, (_, i) => somaDias(a0, i));
  const xDe = (d: string) => entre(a0, d) * DW;
  useEffect(() => { if (corpo.current) corpo.current.scrollLeft = Math.max(0, xDe(hoje) - 3 * DW - (escala === "semana" ? 0 : 60)); }, [escala, a0]);
  const irHoje = () => { if (corpo.current) corpo.current.scrollTo({ left: Math.max(0, xDe(hoje) - 3 * DW), behavior: "smooth" }); };
  const grava = (t: any, mud: any) => { X.put("tarefas", t.id, { ...t, ...mud, atualizado: X.nowIso() }); X.render(); };
  // linhas: projeto, tarefas, subtarefas
  const obrasL: string[] = [...new Set(ts.map((t: any) => String(t.obraId || "")))].sort((a, b) => (!a ? 1 : !b ? -1 : String((X.S.obras[a] || {}).codigo).localeCompare(String((X.S.obras[b] || {}).codigo))));
  const linhas: { tipo: "proj" | "tar"; oid: string; t?: any; sub?: boolean }[] = [];
  obrasL.forEach((oid) => {
    linhas.push({ tipo: "proj", oid });
    const doP = ts.filter((t: any) => String(t.obraId || "") === oid);
    doP.filter((t: any) => !t.paiId || !doP.some((x: any) => x.id === t.paiId))
      .sort((a: any, b: any) => String(iniDe(a) || "9999").localeCompare(String(iniDe(b) || "9999")))
      .forEach((t: any) => { linhas.push({ tipo: "tar", oid, t }); doP.filter((x: any) => x.paiId === t.id).forEach((x: any) => linhas.push({ tipo: "tar", oid, t: x, sub: true })); });
  });
  const projIntervalo = (oid: string) => {
    const ds = ts.filter((t: any) => String(t.obraId || "") === oid).flatMap((t: any) => [iniDe(t), fimDe(t)]).filter(Boolean).sort();
    return ds.length ? [ds[0], ds[ds.length - 1]] : null;
  };
  const diaEm = (e: React.PointerEvent) => {
    const g = corpo.current && corpo.current.querySelector(".gt-grelha");
    if (!g) return agd ? agd.b : hoje;
    const r = g.getBoundingClientRect();
    return somaDias(a0, Math.max(0, Math.floor((e.clientX - r.left) / DW)));
  };
  const mover = (e: React.PointerEvent) => {
    if (agd) { const d = diaEm(e); if (d !== agd.b) setAgd({ ...agd, b: d }); return; }
    if (!arr) return;
    const dd = Math.round((e.clientX - arr.x0) / DW);
    if (dd !== arr.dd) setArr({ ...arr, dd });
  };
  const largar = () => {
    if (agd) {
      const t = X.S.tarefas[agd.id];
      const [i, f] = agd.a <= agd.b ? [agd.a, agd.b] : [agd.b, agd.a];
      if (t) grava(t, { inicio: i, prazo: f });
      setAgd(null); return;
    }
    if (!arr) return;
    const t = X.S.tarefas[arr.id];
    if (t && arr.dd) {
      if (arr.modo === "mover") grava(t, { inicio: somaDias(iniDe(t), arr.dd), prazo: somaDias(fimDe(t), arr.dd) });
      else { const nf = somaDias(fimDe(t), arr.dd); grava(t, { prazo: nf < iniDe(t) ? iniDe(t) : nf, inicio: iniDe(t) }); }
    }
    setArr(null);
  };
  const semanas = dias.filter((d, i) => i === 0 || dIso(d).getDay() === 1);
  const quem = (t: any) => quemFaz(t);
  const ROW = 40;
  return (
    <div className="gt">
      <div className="gt-barra">
        <button type="button" className="btn sm" onClick={irHoje}>Hoje</button>
        <div className="seg" role="tablist" aria-label="Escala">
          <button type="button" role="tab" aria-selected={escala === "semana"} className={cx(escala === "semana" && "on")} onClick={() => setEscala("semana")}>Semana</button>
          <button type="button" role="tab" aria-selected={escala === "mes"} className={cx(escala === "mes" && "on")} onClick={() => setEscala("mes")}>Mês</button>
        </div>
        <span className="muted gt-dica">Sem datas? Clique num dia da linha da tarefa ou arraste pelos dias. Arraste a barra para mudar as datas; a ponta direita muda só a data limite.</span>
      </div>
      <div className="gt-quadro">
        <div className="gt-nomes">
          <div className="gt-cab gt-cab-n">Nome</div>
          {linhas.map((l, i) => l.tipo === "proj" ? (
            <div key={"p" + l.oid + i} className="gt-l gt-proj" style={{ height: ROW }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" /></svg><strong>{nomeProj(X, l.oid ? X.S.obras[l.oid] : null)}</strong></div>
          ) : (
            <button key={l.t.id} type="button" className={cx("gt-l gt-tar", l.sub && "sub", "tl-c-" + (l.t.estado || "por-fazer"))} style={{ height: ROW }} onClick={() => abrir(l.t)} title={l.t.titulo}>
              <span className={cx("gt-est", "e-" + (l.t.estado || "por-fazer"))} aria-hidden="true" />
              <span className="gt-tit">{l.t.titulo}</span>
            </button>
          ))}
        </div>
        <div className="gt-tempo" ref={corpo} onPointerMove={mover} onPointerUp={largar} onPointerLeave={largar}>
          <div style={{ width: nDias * DW, position: "relative" }}>
            <div className="gt-cab">
              <div className="gt-sem">{semanas.map((d) => <span key={d} style={{ left: xDe(d) }}><b>S{semanaN(d)}</b> {escala === "semana" ? dIso(d).getDate() + " " + MESES_C[dIso(d).getMonth()] + " – " + dIso(somaDias(d, 6)).getDate() + " " + MESES_C[dIso(somaDias(d, 6)).getMonth()] : dIso(d).getDate() + " " + MESES_C[dIso(d).getMonth()]}</span>)}</div>
              <div className="gt-dias">{dias.map((d) => { const w = dIso(d).getDay(); return <span key={d} className={cx(d === hoje && "hoje", (w === 0 || w === 6) && "fds")} style={{ left: xDe(d), width: DW }}>{escala === "semana" ? DSEM_C[w] + " " + dIso(d).getDate() : dIso(d).getDate()}</span>; })}</div>
            </div>
            <div className="gt-grelha" style={{ height: linhas.length * ROW, backgroundSize: DW + "px 100%" }}>
              {dias.map((d) => { const w = dIso(d).getDay(); return w === 0 || w === 6 ? <i key={d} className="gt-fds" style={{ left: xDe(d), width: DW }} /> : null; })}
              <i className="gt-hoje" style={{ left: xDe(hoje) + DW / 2 }} />
              {linhas.map((l, i) => {
                const top = i * ROW;
                if (l.tipo === "proj") {
                  const iv = projIntervalo(l.oid);
                  return iv ? <i key={"pb" + l.oid + i} className="gt-pbar" style={{ top: top + ROW / 2 - 3, left: xDe(iv[0]), width: (entre(iv[0], iv[1]) + 1) * DW }} /> : null;
                }
                const t = l.t; const ini = iniDe(t), fi = fimDe(t);
                if (!ini) {
                  const sel = agd && agd.id === t.id ? (agd.a <= agd.b ? [agd.a, agd.b] : [agd.b, agd.a]) : null;
                  return (
                    <div key={t.id} className="gt-agendar" style={{ top, height: ROW }} title="Clique ou arraste para agendar a tarefa"
                      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); const d = diaEm(e); setAgd({ id: t.id, a: d, b: d }); }}
                      onPointerMove={mover} onPointerUp={largar}>
                      {sel ? <i className="gt-bar e-por-fazer gt-fantasma" style={{ top: 7, left: xDe(sel[0]), width: (entre(sel[0], sel[1]) + 1) * DW - 2, height: ROW - 14 }} /> : null}
                    </div>
                  );
                }
                const d = arr && arr.id === t.id ? arr.dd : 0;
                const x = xDe(ini) + (arr && arr.id === t.id && arr.modo === "mover" ? d * DW : 0);
                const w = Math.max(1, entre(ini, fi) + 1 + (arr && arr.id === t.id ? (arr.modo === "fim" ? d : 0) : 0)) * DW;
                const late = t.estado !== "feita" && fi < hoje;
                return (
                  <div key={t.id} className={cx("gt-bar", "e-" + (t.estado || "por-fazer"), late && "atraso", arr && arr.id === t.id && "arr")} style={{ top: top + 7, left: x, width: w - 2, height: ROW - 14 }}
                    onPointerDown={(e) => { if ((e.target as HTMLElement).classList.contains("gt-pega")) return; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); setArr({ id: t.id, modo: "mover", x0: e.clientX, dd: 0 }); }}
                    onDoubleClick={() => abrir(t)} title={t.titulo + " · " + X.fdate(ini) + (fi !== ini ? " → " + X.fdate(fi) : "")}>
                    <span className="gt-fora"><span className="gt-quem">{quem(t).slice(0, 2).map((k) => <b key={k}>{k.startsWith("equipa:") ? "EQ" : iniciais(k)}</b>)}</span><span className="gt-bt">{t.titulo}</span></span>
                    <i className="gt-pega" onPointerDown={(e) => { e.stopPropagation(); setArr({ id: t.id, modo: "fim", x0: e.clientX, dd: 0 }); }} aria-hidden="true" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TarefasCompleto() {
  useLegacy();
  const X = L();
  const me = eu(X);
  const movelC = useMovel();
  const [vista, setVista] = useState<Vista>(lerVista);
  const [aberta, setAberta] = useState<any>(null);
  useEffect(() => { try { localStorage.setItem(UI_KEY, JSON.stringify(vista)); } catch (e) { /* sem armazenamento */ } }, [vista]);
  useSeguirFiltro((id) => setVista((v: any) => (v.obra === id ? v : { ...v, obra: id })));

  const verValores = X.can("custos") || X.can("proj");
  const tx = (X.S.taxas && X.S.taxas.tarefas) || { valorBase: "", porPessoa: {} };
  const valorHora = (nome: string) => {
    const p = (tx.porPessoa || {})[nome];
    return tx.modo === "pessoa" && p != null && p !== "" ? X.num(p) : X.num(tx.valorBase);
  };
  const minha = (t: any) => (t.criadoPor && t.criadoPor.id === me.id) || quemFaz(t).includes(me.nome);
  const todas = X.list("tarefas");
  const ts = todas
    .filter((t: any) => vista.ver === "todas" || minha(t))
    .filter((t: any) => !vista.obra || (vista.obra === "-" ? !t.obraId : t.obraId === vista.obra))
    .filter((t: any) => !vista.area || t.area === vista.area)
    .sort((a: any, b: any) => String(a.prazo || "9999").localeCompare(String(b.prazo || "9999")) || String(a.titulo).localeCompare(String(b.titulo), "pt"));
  const hoje = X.today();
  const obrasComTarefas = X.list("obras").filter((o: any) => todas.some((t: any) => t.obraId === o.id) || (!o.arquivada && X.ATIVAS.includes(o.estado)) || o.id === vista.obra)
    .sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const nova = () => setAberta({ id: X.uid(), titulo: "", estado: "por-fazer", area: AREAS.includes(String(X.papelProjeto || "")) ? String(X.papelProjeto) : X.perfil && AREAS.includes(X.perfil) ? X.perfil : "construtor", responsavel: me.nome, obraId: vista.obra && vista.obra !== "-" ? vista.obra : "", fase: "", criadoPor: me, criado: X.nowIso() });
  const modo = vista.modo || "lista";
  const criar = (titulo: string, estado: string, obraId: string, paiId?: string) => {
    const base = { id: X.uid(), titulo, estado, area: AREAS.includes(String(X.papelProjeto || "")) ? String(X.papelProjeto) : X.perfil && AREAS.includes(X.perfil) ? X.perfil : "construtor", responsavel: me.nome, obraId, fase: "", criadoPor: me, criado: X.nowIso(), ...(paiId ? { paiId } : {}) };
    X.put("tarefas", base.id, base); X.render();
  };
  const mover = (t: any, estado: string) => {
    const o = { ...(estado === "feita" ? pararCronometro(X, t) : t), estado, atualizado: X.nowIso() };
    if (estado === "feita") o.feitaEm = X.today(); else delete o.feitaEm;
    X.put("tarefas", t.id, o); X.render();
  };
  const atrasadas = ts.filter((t: any) => t.estado !== "feita" && t.prazo && t.prazo < hoje).length;
  const somaH = (k: string, l: any[]) => X.sum(l, (t: any) => X.num(t[k]));

  // Tempo vs honorários, por obra com projeto.
  const comp = verValores ? obrasComTarefas.map((o: any) => {
    const tt = ts.filter((t: any) => t.obraId === o.id);
    if (!tt.length) return null;
    const pj = X.projDaObra(o);
    const est = X.sum(tt, (t: any) => X.num(t.estimativaH) * valorHora(t.responsavel));
    const gas = X.sum(tt, (t: any) => X.num(t.gastasH) * valorHora(t.responsavel));
    const hon = pj ? X.num(pj.valor) : 0;
    return { o, pj, hEst: somaH("estimativaH", tt), hGas: somaH("gastasH", tt), est, gas, hon };
  }).filter(Boolean) : [];

  const pessoasQ = nomesPessoas(X, me);
  const Cartao = ({ t }: { t: any }) => {
    const ob = t.obraId && X.S.obras[t.obraId];
    const late = t.estado !== "feita" && t.prazo && t.prazo < hoje;
    const i = ESTADOS.findIndex((e) => e[0] === t.estado);
    return (
      <li className={cx("tcard", late && "late")}>
        <button type="button" className="tc-main" onClick={() => setAberta(t)} aria-label={"Abrir tarefa " + t.titulo}>
          <strong>{t.titulo}</strong>
          <span className="tc-meta">
            <Pill t={(X.PERFIS[t.area] || {}).nome || t.area || "—"} />
            {ob ? <span className="mono">{ob.codigo}</span> : <span className="muted">Sem obra</span>}
            {t.fase ? <span className="muted">{(FASES.find((f) => f[0] === t.fase) || ["", ""])[1]}</span> : null}
          </span>
          <span className="tc-meta">
          </span>
        </button>
        <div className="tc-resp" onClick={(e) => e.stopPropagation()}>
          <EscolherVarios X={X} t={t} pessoas={pessoasQ} largo gravar={(l) => { X.put("tarefas", t.id, { ...comQuem(t, l), atualizado: X.nowIso() }); X.render(); }} />
        </div>
        <button type="button" className="tc-main tc-main2" onClick={() => setAberta(t)} aria-label={"Abrir tarefa " + t.titulo}>
          <span className="tc-meta">
            {t.prazo ? <span className={late ? "neg" : "muted"}>{late ? "Atrasada · " : ""}{X.fdate(t.prazo)}</span> : null}
            {!X.blank(t.estimativaH) || X.num(t.gastasH) > 0 ? <span className="muted">{[!X.blank(t.estimativaH) ? X.nf(t.estimativaH, 1) + " h est." : "", X.num(t.gastasH) > 0 ? fmtTempo(X.num(t.gastasH)) + " gastas" : ""].filter(Boolean).join(" · ")}</span> : null}
          </span>
        </button>
        <div className="tc-acoes">
          {i > 0 ? <button type="button" className="btn sm" onClick={() => mover(t, ESTADOS[i - 1][0])} aria-label={"Voltar a " + ESTADOS[i - 1][1]}>‹ {ESTADOS[i - 1][1]}</button> : null}
          {i < ESTADOS.length - 1 ? <button type="button" className="btn sm" onClick={() => mover(t, ESTADOS[i + 1][0])} aria-label={"Passar a " + ESTADOS[i + 1][1]}>{ESTADOS[i + 1][1]} ›</button> : null}
        </div>
        <TempoTarefa X={X} t={t} me={me} />
      </li>
    );
  };

  return (
    <div className="wrap tarefas">
      <Head eyebrow={vista.ver === "minhas" ? "As minhas tarefas · " + me.nome : "Quadro geral"} title="Tarefas">
        <button type="button" className="btn primary" onClick={nova}>+ Nova tarefa</button>
      </Head>
      <div className="toolbar tf-filtros">
        <div className="chips" role="group" aria-label="Que tarefas ver">
          <button type="button" className={cx("chip", vista.ver === "minhas" && "on")} aria-pressed={vista.ver === "minhas"} onClick={() => setVista({ ...vista, ver: "minhas" })}>Só as minhas</button>
          <button type="button" className={cx("chip", vista.ver === "todas" && "on")} aria-pressed={vista.ver === "todas"} onClick={() => setVista({ ...vista, ver: "todas" })}>Quadro geral</button>
        </div>
        <select className="filtro-proprio" aria-label="Filtrar por obra" value={vista.obra} onChange={(e) => setVista({ ...vista, obra: e.target.value })} style={{ width: "auto" }}>
          <option value="">Todas as obras</option>
          <option value="-">Sem obra</option>
          {obrasComTarefas.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}
        </select>
        <select aria-label="Filtrar por perfil" value={vista.area} onChange={(e) => setVista({ ...vista, area: e.target.value })} style={{ width: "auto" }}>
          <option value="">Todos os perfis</option>
          {AREAS.map((a) => <option key={a} value={a}>{(X.PERFIS[a] || {}).nome || a}</option>)}
        </select>
      </div>
      {modo !== "quadro" ? null : <div className="kpis">
        <Kpi l="Por fazer" v={String(ts.filter((t: any) => t.estado === "por-fazer").length)} s={atrasadas ? atrasadas + " atrasada(s)" : "nenhuma atrasada"} cls={atrasadas ? "bad" : "hl"} />
        <Kpi l="Em curso" v={String(ts.filter((t: any) => t.estado === "em-curso").length)} />
        <Kpi l="Tempo estimado" v={X.nf(somaH("estimativaH", ts.filter((t: any) => t.estado !== "feita")), 1) + " h"} s="nas tarefas por acabar" />
        {<Kpi l="Tempo gasto" v={X.nf(somaH("gastasH", ts), 1) + " h"} s="registado nas tarefas" />}
      </div>}
      <div className="seg tf-modo" role="tablist" aria-label="Como ver">
        <button type="button" role="tab" aria-selected={modo === "lista"} className={cx(modo === "lista" && "on")} onClick={() => setVista({ ...vista, modo: "lista" })}>Lista</button>
        <button type="button" role="tab" aria-selected={modo === "quadro"} className={cx(modo === "quadro" && "on")} onClick={() => setVista({ ...vista, modo: "quadro" })}>Quadro</button>
        <button type="button" role="tab" aria-selected={modo === "cronograma"} className={cx(modo === "cronograma" && "on")} onClick={() => setVista({ ...vista, modo: "cronograma" })} title="Diagrama de Gantt">Cronograma</button>
        <button type="button" role="tab" aria-selected={modo === "tempo"} className={cx(modo === "tempo" && "on")} onClick={() => setVista({ ...vista, modo: "tempo" })}>Mapa do tempo</button>
      </div>
      {modo === "tempo" && ts.length ? <MapaTempo X={X} ts={ts} /> : null}
      {modo === "cronograma" && ts.length ? (movelC ? <CronogramaMovel X={X} ts={ts} hoje={hoje} abrir={setAberta} /> : <Cronograma X={X} ts={ts} hoje={hoje} abrir={setAberta} />) : null}
      {(modo === "tempo" || modo === "cronograma") && ts.length ? null : modo === "lista" && (ts.length || todas.length) ? (
        <ListaTarefas X={X} ts={ts} me={me} hoje={hoje} abrir={setAberta} mover={mover} vistaObra={vista.obra} criar={criar} />
      ) : !ts.length ? (
        <div className="card">
          <Empty t={todas.length ? "Nenhuma tarefa com estes filtros" : "Ainda não há tarefas"} p={todas.length ? "Mude os filtros ou veja o quadro geral." : "Crie a primeira: o que é para fazer, quem faz, até quando e quanto tempo deve levar."}>
            <button type="button" className="btn primary" onClick={nova}>Nova tarefa</button>
          </Empty>
        </div>
      ) : (
        <>{[...new Set(ts.map((t: any) => String(t.obraId || "")))].sort((a: any, b: any) => (!a ? 1 : !b ? -1 : String((X.S.obras[a] || {}).codigo).localeCompare(String((X.S.obras[b] || {}).codigo)))).map((oid: any) => {
          const ob = oid ? X.S.obras[oid] : null;
          const doProj = ts.filter((t: any) => String(t.obraId || "") === oid && !t.paiId);
          return (
            <section key={oid || "-"} className="tb-proj" aria-label={nomeProj(X, ob)}>
              <div className="tl-pcab"><span className="tl-migalha muted" style={{ marginLeft: 0 }}>Projetos{ob ? " / " + ob.codigo : ""}</span><div className="tl-ptit"><h2>{nomeProj(X, ob)}</h2><span className="muted">{doProj.length}</span></div></div>
              <div className="tboard">
                {ESTADOS.map(([k, l, c]) => {
                  const col = doProj.filter((t: any) => (t.estado || "por-fazer") === k);
                  return (
                    <section key={k} className="tcol" aria-label={l}>
                      <h3><Pill t={l} cls={c} /> <span className="muted">{col.length}</span></h3>
                      <ul>{col.map((t: any) => <Cartao key={t.id} t={t} />)}</ul>
                    </section>
                  );
                })}
              </div>
            </section>
          );
        })}</>
      )}
      {verValores && comp.length ? (
        <div className="card">
          <div className="ch"><h3>Tempo face aos honorários</h3><span className="muted">Horas × valor por hora de cada responsável, por obra (com os filtros de cima).</span></div>
          <div className="tw">
            <table>
              <thead><tr><th>Obra</th><th className="r">Horas estimadas</th><th className="r">Valor estimado</th><th className="r">Horas gastas</th><th className="r">Valor gasto</th><th className="r">Honorários (sem IVA)</th><th className="r">Gasto / honorários</th></tr></thead>
              <tbody>
                {comp.map((r: any) => {
                  const pct = r.hon > 0 ? (r.gas / r.hon) * 100 : null;
                  return (
                    <tr key={r.o.id}>
                      <td><span className="mono">{r.o.codigo}</span> {r.pj ? <span className="muted">· {r.pj.nome}</span> : <span className="muted">· sem projeto</span>}</td>
                      <td className="r">{X.nf(r.hEst, 1)} h</td>
                      <td className="r">{X.eur(r.est)}</td>
                      <td className="r">{X.nf(r.hGas, 1)} h</td>
                      <td className="r">{X.eur(r.gas)}</td>
                      <td className="r">{r.pj ? X.eur(r.hon) : "—"}</td>
                      <td className="r">{pct == null ? "—" : <Pill t={X.nf(pct, 0) + " %"} cls={pct > 100 ? "bad" : pct > 80 ? "warn" : "ok"} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!X.num(tx.valorBase) && !Object.keys(tx.porPessoa || {}).length ? <div className="cb note" style={{ margin: 0 }}>Para ver os valores, defina o valor por hora em <a href="#definicoes">Definições</a>.</div> : null}
        </div>
      ) : null}
      {aberta ? <Formulario X={X} t={aberta} me={me} fechar={() => setAberta(null)} /> : null}
    </div>
  );
}

// Telemóvel (construtor e administrador): a versão simplificada dos esboços; "completo" abre a de sempre.
export default function Tarefas() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  if (movel && novoMenu(X) && !emCompleto(X)) return <TarefasMovel X={X} completo={() => pedirCompleto(X)} />;
  return <TarefasCompleto />;
}
