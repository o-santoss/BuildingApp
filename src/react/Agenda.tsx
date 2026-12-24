import { useEffect, useRef, useState } from "react";
import { cx, L, useLegacy } from "./bridge";
import { useFiltroObra } from "./filtro";

// Agenda de reuniões entre todos (pedido do Luís, 14/12/2026): cada reunião é de uma obra, com data, hora,
// duração, local ou ligação, participantes e notas. Vê-a quem está na obra (equipa, convidados e dono de obra).
// "Adicionar ao calendário" descarrega um ficheiro .ics que abre no calendário do telemóvel ou do computador.
const DS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const semEx = (t: string) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");
const diaLongo = (d: string) => { const x = new Date(d + "T12:00:00"); return DS[x.getDay()].replace(/^./, (c) => c.toUpperCase()) + ", " + x.getDate() + " de " + MS[x.getMonth()]; };
const fim = (r: any) => { const [h, m] = String(r.hora || "09:00").split(":").map(Number); const t = h * 60 + m + (Number(r.duracao) || 60); return String(Math.floor(t / 60) % 24).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); };

export function reunioesDe(X: any, f?: string) {
  return X.list("reunioes").filter((r: any) => r.estado !== "cancelada" && (!f || r.obraId === f))
    .sort((a: any, b: any) => String(a.data + a.hora).localeCompare(String(b.data + b.hora)));
}

// Ficheiro de calendário (.ics), para o calendário de cada pessoa.
export function descarregarIcs(X: any, r: any) {
  const ob = X.S.obras[r.obraId];
  const dt = (d: string, h: string) => d.replace(/-/g, "") + "T" + h.replace(":", "") + "00";
  const esc = (t: string) => String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const quem = (r.participantes || []).map((p: any) => semEx(p.nome)).join(", ");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Locqui//PT", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", "UID:" + r.id + "@lpj-construction-desk", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
    "DTSTART;TZID=Europe/Lisbon:" + dt(r.data, r.hora || "09:00"), "DTEND;TZID=Europe/Lisbon:" + dt(r.data, fim(r)),
    "SUMMARY:" + esc(semEx(r.titulo) + (ob ? " · " + semEx(ob.designacao || ob.codigo) : "")),
    "LOCATION:" + esc(r.link || r.local || ""),
    "DESCRIPTION:" + esc([quem ? "Participantes: " + quem : "", r.notas || ""].filter(Boolean).join("\n")),
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const u = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = u; a.download = "reuniao-" + r.data + ".ics"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}

// Pessoas que se podem convidar para uma reunião desta obra.
function pessoasDaObra(X: any, ob: any) {
  const ps: { k: string; nome: string; tipo: string }[] = [];
  const junta = (k: string, nome: string, tipo: string) => { if (nome && !ps.some((p) => p.k === k)) ps.push({ k, nome, tipo }); };
  if (ob) {
    const cli = X.cliNome ? X.cliNome(ob) : "";
    if (cli) junta("cli:" + ob.clienteId, cli, "Dono de obra");
    (X.equipaOb ? X.equipaOb(ob) : []).forEach((n: string) => junta("eq:" + n, n, "Equipa"));
  }
  X.list("colaboradores").forEach((c: any) => junta("col:" + c.id, c.nome, c.funcao || "Projeto"));
  X.list("trabalhadores").filter((t: any) => t.ativo !== false && /encarregad/i.test(t.categoria || "")).forEach((t: any) => junta("tr:" + t.id, t.nome, t.categoria));
  return ps;
}

function Formulario({ X, r, fechar }: { X: any; r: any; fechar: () => void }) {
  const [v, setV] = useState<any>(r);
  const set = (k: string, val: any) => setV((o: any) => ({ ...o, [k]: val }));
  const ob = X.S.obras[v.obraId];
  const ps = pessoasDaObra(X, ob);
  const [outro, setOutro] = useState("");
  const tem = (k: string) => (v.participantes || []).some((p: any) => p.k === k);
  const alterna = (p: any) => set("participantes", tem(p.k) ? v.participantes.filter((x: any) => x.k !== p.k) : [...(v.participantes || []), p]);
  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.obraId) { X.toast("Escolha a obra."); return; }
    if (!String(v.titulo || "").trim()) { X.toast("Escreva o assunto da reunião."); return; }
    if (!v.data || !v.hora) { X.toast("Escolha o dia e a hora."); return; }
    X.put("reunioes", v.id, { ...v, titulo: String(v.titulo).trim(), duracao: Number(v.duracao) || 60 });
    X.render(); fechar(); X.toast("Reunião marcada. Quem está na obra já a vê na agenda.");
  };
  return (
    <div className="msg-pop-fundo" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <form className="msg-pop ag-form" role="dialog" aria-modal="true" aria-label="Marcar reunião" onSubmit={guardar}>
        <div className="msg-pop-cab"><h3>{X.S.reunioes && X.S.reunioes[v.id] ? "Reunião" : "Marcar reunião"}</h3><button type="button" className="mp-x" onClick={fechar} aria-label="Fechar">×</button></div>
        <div className="msg-pop-corpo">
          <div className="fld"><label htmlFor="ag-ob">Obra</label>
            <select id="ag-ob" value={v.obraId || ""} onChange={(e) => set("obraId", e.target.value)}>
              <option value="">Escolher…</option>
              {X.list("obras").filter((o: any) => !o.arquivada && o.estado !== "cancelada").map((o: any) => <option key={o.id} value={o.id}>{semEx(o.designacao || o.codigo)}</option>)}
            </select>
          </div>
          <div className="fld"><label htmlFor="ag-t">Assunto</label><input id="ag-t" value={v.titulo || ""} onChange={(e) => set("titulo", e.target.value)} placeholder="Ex.: reunião de obra semanal" /></div>
          <div className="ag-3">
            <div className="fld"><label htmlFor="ag-d">Dia</label><input id="ag-d" type="date" value={v.data || ""} onChange={(e) => set("data", e.target.value)} /></div>
            <div className="fld"><label htmlFor="ag-h">Hora</label><input id="ag-h" type="time" value={v.hora || ""} onChange={(e) => set("hora", e.target.value)} /></div>
            <div className="fld"><label htmlFor="ag-du">Duração</label>
              <select id="ag-du" value={String(v.duracao || 60)} onChange={(e) => set("duracao", Number(e.target.value))}>
                {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m < 60 ? m + " min" : m / 60 + " h"}</option>)}
              </select>
            </div>
          </div>
          <div className="fld"><label htmlFor="ag-l">Onde</label><input id="ag-l" value={v.local || ""} onChange={(e) => set("local", e.target.value)} placeholder="Ex.: na obra, no escritório" /></div>
          <div className="fld"><label htmlFor="ag-li">Ligação da videochamada (opcional)</label><input id="ag-li" type="url" value={v.link || ""} onChange={(e) => set("link", e.target.value)} placeholder="https://…" /></div>
          <div className="fld"><span className="lbl">Quem vai</span>
            <div className="ag-ps">
              {ps.map((p) => <button key={p.k} type="button" className={cx("chip", tem(p.k) && "on")} aria-pressed={tem(p.k)} onClick={() => alterna(p)}>{semEx(p.nome)}</button>)}
              {(v.participantes || []).filter((p: any) => p.k.startsWith("x:")).map((p: any) => <button key={p.k} type="button" className="chip on" aria-pressed onClick={() => alterna(p)}>{p.nome} ×</button>)}
            </div>
            <div className="ag-outro">
              <input aria-label="Outra pessoa" value={outro} onChange={(e) => setOutro(e.target.value)} placeholder="Outra pessoa (nome)" />
              <button type="button" className="btn" onClick={() => { const n = outro.trim(); if (n) { alterna({ k: "x:" + n, nome: n, tipo: "Outro" }); setOutro(""); } }}>Juntar</button>
            </div>
          </div>
          <div className="fld"><label htmlFor="ag-n">Notas (ordem de trabalhos)</label><textarea id="ag-n" rows={3} value={v.notas || ""} onChange={(e) => set("notas", e.target.value)} /></div>
          <button type="submit" className="btn primary mv-grande">Guardar</button>
          {X.S.reunioes && X.S.reunioes[v.id] ? <button type="button" className="btn mv-grande ag-dup" onClick={() => { const c = { ...v, id: X.uid(), estado: "marcada" }; X.put("reunioes", c.id, c); X.render(); fechar(); X.toast("Reunião copiada. Arraste-a ou abra-a para mudar o dia."); }}>Copiar esta reunião</button> : null}
        </div>
      </form>
    </div>
  );
}

export function ReuniaoLinha({ X, r, abrir, cancelar }: { X: any; r: any; abrir?: () => void; cancelar?: () => void }) {
  const ob = X.S.obras[r.obraId];
  return (
    <div className="ag-r">
      <div className="ag-hora"><strong>{r.hora}</strong><span className="muted">{fim(r)}</span></div>
      <div className="ag-info">
        <strong>{semEx(r.titulo)}</strong>
        <span className="muted">{ob ? semEx(ob.designacao || ob.codigo) : ""}{r.local ? " · " + r.local : ""}</span>
        {(r.participantes || []).length ? <span className="muted ag-quem">{r.participantes.map((p: any) => semEx(p.nome).split(" ")[0]).join(", ")}</span> : null}
        <span className="ag-bts">
          {r.link ? <a className="btn sm" href={r.link} target="_blank" rel="noopener">Entrar na chamada</a> : null}
          <button type="button" className="btn sm" onClick={() => descarregarIcs(X, r)}>Adicionar ao calendário</button>
          {abrir ? <button type="button" className="btn sm" onClick={abrir}>Abrir</button> : null}
          {cancelar ? <button type="button" className="btn sm" onClick={cancelar}>Cancelar</button> : null}
        </span>
      </div>
    </div>
  );
}

// Uma reunião já terminou quando o dia passou ou, sendo hoje, quando a hora de fim já passou (18/12/2026).
export function terminou(X: any, r: any) {
  const hj = X.today();
  if (r.data !== hj) return r.data < hj;
  const d = new Date(), agora = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  const f = fim(r), h = String(r.hora || "09:00");
  return f > h ? f <= agora : false; // uma reunião que passa da meia-noite conta até ao fim do dia
}
// Cartão "Próximas reuniões" para o Hoje e para o portal do dono de obra.
export function ProximasReunioes({ X, obraId, max = 3, titulo = "Próximas reuniões" }: { X: any; obraId?: string; max?: number; titulo?: string }) {
  const hj = X.today();
  const rs = reunioesDe(X, obraId).filter((r: any) => !terminou(X, r)).slice(0, max);
  if (!rs.length) return null;
  return (
    <section className="card mv-card ag-card">
      <div className="hc-sec"><h3>{titulo}</h3>{X.can && X.role !== "dono" ? <a href="#agenda">Agenda</a> : null}</div>
      {rs.map((r: any) => (
        <div key={r.id}>
          <div className="ag-dia muted">{r.data === hj ? "Hoje" : diaLongo(r.data)}</div>
          <ReuniaoLinha X={X} r={r} />
        </div>
      ))}
    </section>
  );
}

// ---------- Agenda (24/12/2026): vistas Dia, Semana, Mês e Lista, como no Outlook ----------
const iso = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const deIso = (t: string) => new Date(t + "T12:00:00");
const mais = (t: string, n: number) => { const d = deIso(t); d.setDate(d.getDate() + n); return iso(d); };
const segunda = (t: string) => { const d = deIso(t); return mais(t, -((d.getDay() + 6) % 7)); };
const CORES = ["#9B5138", "#455738", "#2F6F8F", "#8A6A2E", "#7A4E8C", "#3F7F73", "#A0465F", "#5B6470"];

const corDe = (X: any, obraId: string) => { const i = X.list("obras").findIndex((o: any) => o.id === obraId); return CORES[(i < 0 ? 0 : i) % CORES.length]; };

// Arrastar reuniões (24/12/2026): arrastar muda o dia (e a hora, na Semana e no Dia); com Ctrl, Alt ou ⌘ carregado ao largar, faz uma cópia.
const TIPO_DND = "application/x-locqui-reuniao";
const copiaAoLargar = (e: React.DragEvent) => e.ctrlKey || e.altKey || e.metaKey;
function largarReuniao(X: any, e: React.DragEvent, data: string, hora?: string) {
  const id = e.dataTransfer.getData(TIPO_DND);
  const r = id && X.S.reunioes && X.S.reunioes[id];
  if (!r) return;
  const novo = { ...r, data, ...(hora ? { hora } : {}) };
  if (copiaAoLargar(e)) {
    const c = { ...novo, id: X.uid(), estado: "marcada", criadoPor: (X.membro && X.membro.nome) || r.criadoPor || "" };
    X.put("reunioes", c.id, c); X.render(); X.toast("Reunião copiada para " + diaLongo(data) + (hora ? " às " + hora : "") + ".");
  } else {
    if (novo.data === r.data && novo.hora === r.hora) return;
    X.put("reunioes", r.id, novo); X.render(); X.toast("Reunião passada para " + diaLongo(data) + (hora ? " às " + hora : "") + ".");
  }
}
const arrastavel = (ed: boolean, r: any) => (ed ? {
  draggable: true,
  onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData(TIPO_DND, r.id); e.dataTransfer.effectAllowed = "copyMove"; },
} : {});
const alvo = (ed: boolean, ao: (e: React.DragEvent) => void) => (ed ? {
  onDragOver: (e: React.DragEvent) => { if (Array.from(e.dataTransfer.types).includes(TIPO_DND)) { e.preventDefault(); e.dataTransfer.dropEffect = copiaAoLargar(e) ? "copy" : "move"; (e.currentTarget as HTMLElement).classList.add("ag-alvo"); } },
  onDragLeave: (e: React.DragEvent) => (e.currentTarget as HTMLElement).classList.remove("ag-alvo"),
  onDrop: (e: React.DragEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.remove("ag-alvo"); ao(e); },
} : {});
function Chip({ X, r, abrir, ed }: { X: any; r: any; abrir: () => void; ed: boolean }) {
  const ob = X.S.obras[r.obraId];
  return (
    <button type="button" className="ag-chip" {...arrastavel(ed, r)} style={{ ["--c" as any]: corDe(X, r.obraId) }} title={r.hora + " · " + semEx(r.titulo) + (ob ? " · " + semEx(ob.designacao || ob.codigo) : "")} onClick={(e) => { e.stopPropagation(); abrir(); }}>
      <b>{r.hora}</b> {semEx(r.titulo)}
    </button>
  );
}


// Semana e Dia com a grelha das horas, como no Outlook: uma coluna por dia, as horas à esquerda,
// cada reunião ocupa a sua duração e a linha de agora marca a hora atual no dia de hoje.
const HORA_PX = 48;
const nomeDia = (d: string) => { const n = DS[deIso(d).getDay()]; return n.replace(/^./, (c) => c.toUpperCase()) + (n.endsWith("a") ? "-feira" : ""); };
const minDe = (h: string) => { const [a, b] = String(h || "09:00").split(":").map(Number); return a * 60 + (b || 0); };
function faixas(rs: any[]) {
  // reuniões que se sobrepõem ficam lado a lado
  const ord = [...rs].sort((a, b) => minDe(a.hora) - minDe(b.hora));
  const fim: number[] = []; const lane = new Map<string, number>();
  ord.forEach((r) => { const i0 = minDe(r.hora); let k = fim.findIndex((f) => f <= i0); if (k < 0) { k = fim.length; fim.push(0); } fim[k] = i0 + (Number(r.duracao) || 60); lane.set(r.id, k); });
  return { lane, n: Math.max(1, fim.length) };
}
function Grelha({ X, f, dias, hj, abrir, nova, ed, irDia }: { X: any; f: string; dias: string[]; hj: string; abrir: (r: any) => void; nova: (p: any) => void; ed: boolean; irDia: (d: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 60000); return () => clearInterval(t); }, []);
  useEffect(() => { if (ref.current) ref.current.scrollTop = 7.5 * HORA_PX; }, [dias[0]]);
  const minAgora = agora.getHours() * 60 + agora.getMinutes();
  const SEMC = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const um = dias.length === 1;
  return (
    <div className={cx("ag-grelha", um && "um")} style={{ ["--n" as any]: dias.length }}>
      <div className="ag-g-cab">
        <span />
        {dias.map((d) => (
          <button key={d} type="button" className={cx("ag-g-dia", d === hj && "ag-hoje")} onClick={() => irDia(d)}>
            <strong>{deIso(d).getDate()}</strong><span>{um ? nomeDia(d) : SEMC[deIso(d).getDay()]}</span>
          </button>
        ))}
      </div>
      <div className="ag-g-corpo" ref={ref}>
        <div className="ag-g-horas">{Array.from({ length: 24 }, (_, h) => <span key={h} style={{ top: h * HORA_PX }}>{h ? String(h).padStart(2, "0") : ""}</span>)}</div>
        {dias.map((d) => {
          const rs = reunioesDe(X, f).filter((r: any) => r.data === d);
          const { lane, n } = faixas(rs);
          return (
            <div key={d} className={cx("ag-g-col", d === hj && "ag-hoje")} {...alvo(ed, (e) => {
              const y = e.clientY - (e.currentTarget as HTMLElement).getBoundingClientRect().top;
              const m = Math.max(0, Math.min(23 * 60 + 45, Math.round(y / HORA_PX * 4) * 15));
              largarReuniao(X, e, d, String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"));
            })} onClick={(e) => {
              if (!ed || e.target !== e.currentTarget) return;
              const y = e.nativeEvent.offsetY; const m = Math.floor(y / HORA_PX * 2) * 30;
              nova({ data: d, hora: String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") });
            }}>
              {rs.map((r: any) => {
                const i0 = minDe(r.hora), du = Number(r.duracao) || 60, k = lane.get(r.id) || 0;
                const ob = X.S.obras[r.obraId];
                return (
                  <button key={r.id} type="button" className="ag-g-ev" {...arrastavel(ed, r)} style={{ top: i0 / 60 * HORA_PX, height: Math.max(22, du / 60 * HORA_PX - 2), left: (k / n * 100) + "%", width: "calc(" + (100 / n) + "% - 4px)", ["--c" as any]: corDe(X, r.obraId) }} onClick={() => abrir(r)} title={r.hora + "–" + fim(r) + " · " + semEx(r.titulo)}>
                    <b>{r.hora}</b> {semEx(r.titulo)}{du >= 45 && ob ? <small>{semEx(ob.designacao || ob.codigo)}</small> : null}
                  </button>
                );
              })}
              {d === hj ? <i className="ag-agora" style={{ top: minAgora / 60 * HORA_PX }} aria-hidden="true" /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const VISTAS: [string, string][] = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"], ["lista", "Lista"]];
const VKEY = "lpjcdb-agenda-vista";

export default function Agenda() {
  useLegacy();
  const X = L();
  const f = useFiltroObra();
  const [form, setForm] = useState<any>(null);
  const [antigas, setAntigas] = useState(false);
  const [vista, setVistaS] = useState<string>(() => { try { return localStorage.getItem(VKEY) || "mes"; } catch (e) { return "mes"; } });
  const setVista = (v: string) => { setVistaS(v); try { localStorage.setItem(VKEY, v); } catch (e) { /* sem armazenamento */ } };
  const hj = X.today();
  const [cur, setCur] = useState(hj);
  const ed = X.can("obras") || X.can("pres") || X.can("proj");
  const todas = reunioesDe(X, f);
  const doDia = (d: string) => todas.filter((r: any) => r.data === d);
  const base = () => ({ id: X.uid(), obraId: f || "", titulo: "", data: cur, hora: "09:00", duracao: 60, local: "", link: "", participantes: [], notas: "", estado: "marcada", criadoPor: (X.membro && X.membro.nome) || (X.PERFIS[X.perfil] || {}).nome || "" });
  const nova = (p: any = {}) => setForm({ ...base(), ...p });
  const abrir = (r: any) => (ed ? setForm({ ...r }) : (setCur(r.data), setVista("dia")));
  const cancelar = (r: any) => X.askConfirm("Cancelar a reunião «" + semEx(r.titulo) + "» de " + diaLongo(r.data) + "?", "Cancelar a reunião", () => { X.put("reunioes", r.id, { ...r, estado: "cancelada" }); X.render(); X.toast("Reunião cancelada."); });
  // navegação
  const passo = (n: number) => {
    if (vista === "dia") setCur(mais(cur, n));
    else if (vista === "semana") setCur(mais(cur, 7 * n));
    else { const d = deIso(cur.slice(0, 8) + "01"); d.setMonth(d.getMonth() + n); setCur(iso(d)); }
  };
  const dC = deIso(cur);
  const rotulo = vista === "dia" ? diaLongo(cur) + " de " + dC.getFullYear()
    : vista === "semana" ? (() => { const a = deIso(segunda(cur)), b = deIso(mais(segunda(cur), 6)); return a.getDate() + (a.getMonth() !== b.getMonth() ? " de " + MS[a.getMonth()] : "") + " a " + b.getDate() + " de " + MS[b.getMonth()] + " de " + b.getFullYear(); })()
    : MS[dC.getMonth()].replace(/^./, (c) => c.toUpperCase()) + " de " + dC.getFullYear();
  const SEM = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  let corpo: any;
  if (vista === "mes") {
    const ini = segunda(cur.slice(0, 8) + "01");
    const cels = Array.from({ length: 42 }, (_, i) => mais(ini, i));
    const linhas = cels[35].slice(0, 7) === cur.slice(0, 7) ? 6 : 5;
    corpo = (
      <div className="ag-mes" role="grid" aria-label={rotulo}>
        {["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"].map((s, i) => <div key={s} className="ag-sem" role="columnheader"><span className="ag-so-pc">{s}</span><span className="ag-so-tel">{SEM[i]}</span></div>)}
        {cels.slice(0, linhas * 7).map((d) => {
          const rs = doDia(d);
          return (
            <div key={d} role="gridcell" className={cx("ag-cel", d.slice(0, 7) !== cur.slice(0, 7) && "fora", d === hj && "ag-hoje")} onClick={() => { setCur(d); setVista("dia"); }} {...alvo(ed, (e) => largarReuniao(X, e, d))}>
              <span className="ag-n">{deIso(d).getDate() === 1 ? <><span className="ag-so-pc">{"1 de " + MS[deIso(d).getMonth()].slice(0, 3)}</span><span className="ag-so-tel">01</span></> : String(deIso(d).getDate()).padStart(2, "0")}</span>
              {rs.slice(0, 3).map((r: any) => <Chip key={r.id} X={X} r={r} abrir={() => abrir(r)} ed={ed} />)}
              {rs.length > 3 ? <span className="ag-mais">+{rs.length - 3}</span> : null}
              {rs.length ? <span className="ag-pontos" aria-hidden="true">{rs.slice(0, 4).map((r: any) => <i key={r.id} style={{ background: corDe(X, r.obraId) }} />)}</span> : null}
            </div>
          );
        })}
      </div>
    );
  } else if (vista === "semana" || vista === "dia") {
    const dias = vista === "dia" ? [cur] : Array.from({ length: 7 }, (_, i) => mais(segunda(cur), i));
    const doHoje = vista === "dia" ? doDia(cur) : [];
    corpo = <><Grelha X={X} f={f} dias={dias} hj={hj} abrir={abrir} nova={nova} ed={ed} irDia={(d) => { setCur(d); setVista("dia"); }} />
      {doHoje.length ? (
        <section className="card mv-card">
          {doHoje.map((r: any) => <div key={r.id} className="ag-linha"><ReuniaoLinha X={X} r={r} abrir={ed ? () => setForm({ ...r }) : undefined} cancelar={ed && !terminou(X, r) ? () => cancelar(r) : undefined} /></div>)}
        </section>
      ) : null}</>;
  } else {
    const lista = todas.filter((r: any) => terminou(X, r) === antigas);
    if (antigas) lista.reverse();
    const dias: Record<string, any[]> = {};
    lista.forEach((r: any) => (dias[r.data] = dias[r.data] || []).push(r));
    corpo = (
      <>
        <div className="seg" role="tablist" aria-label="Reuniões">
          <button type="button" role="tab" aria-selected={!antigas} className={cx(!antigas && "on")} onClick={() => setAntigas(false)}>Próximas</button>
          <button type="button" role="tab" aria-selected={antigas} className={cx(antigas && "on")} onClick={() => setAntigas(true)}>Anteriores</button>
        </div>
        {Object.keys(dias).length ? Object.entries(dias).map(([d, rs]) => (
          <section key={d} className="card mv-card">
            <h3>{d === hj ? "Hoje · " + diaLongo(d) : diaLongo(d)}</h3>
            {rs.map((r: any) => (
              <div key={r.id} className="ag-linha">
                <ReuniaoLinha X={X} r={r} abrir={ed ? () => setForm({ ...r }) : undefined} cancelar={ed && !antigas ? () => cancelar(r) : undefined} />
              </div>
            ))}
          </section>
        )) : <div className="card"><div className="cb muted">{antigas ? "Ainda não houve reuniões." : "Não há reuniões marcadas."}</div></div>}
      </>
    );
  }
  return (
    <div className="wrap ag">
      <div className="phead">
        <div><div className="eyebrow">Todos os intervenientes</div><h1>Agenda</h1></div>
      </div>
      <div className="ag-barra">
        {ed ? <button type="button" className="btn primary" onClick={() => nova()}>+ Marcar reunião</button> : null}
        {vista !== "lista" ? (
          <div className="ag-nav">
            <button type="button" className="btn sm" aria-label="Anterior" onClick={() => passo(-1)}>‹</button>
            <strong className="ag-rot" aria-live="polite">{rotulo}</strong>
            <button type="button" className="btn sm" aria-label="Seguinte" onClick={() => passo(1)}>›</button>
            <button type="button" className="btn sm" onClick={() => setCur(hj)}>Hoje</button>
          </div>
        ) : <span className="ag-nav" />}
        <div className="seg ag-vistas" role="tablist" aria-label="Vista">
          {VISTAS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={vista === k} className={cx(vista === k && "on")} onClick={() => setVista(k)}>{l}</button>)}
        </div>
      </div>
      {ed && vista !== "lista" ? <p className="muted ag-dica">Arraste uma reunião para outro dia{vista === "mes" ? "" : " ou hora"}. Para a copiar, carregue em Ctrl (ou Alt) ao largar.</p> : null}
      {corpo}
      {form ? <Formulario X={X} r={form} fechar={() => setForm(null)} /> : null}
    </div>
  );
}
