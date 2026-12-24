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

// ---------- Agenda como a do Vagar Hub (24/12/2026): caixa «Marcar» que percebe uma frase, e vistas Dia, Semana, Mês e Lista ----------
const iso = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const deIso = (t: string) => new Date(t + "T12:00:00");
const mais = (t: string, n: number) => { const d = deIso(t); d.setDate(d.getDate() + n); return iso(d); };
const segunda = (t: string) => { const d = deIso(t); return mais(t, -((d.getDay() + 6) % 7)); };
const CORES = ["#9B5138", "#455738", "#2F6F8F", "#8A6A2E", "#7A4E8C", "#3F7F73", "#A0465F", "#5B6470"];
const sem = (t: string) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PALAVRAS_OBRA = new Set(["casa", "obra", "moradia", "projeto", "quinta", "villa", "vila", "rua", "de", "da", "do", "das", "dos", "e", "ii", "i"]);

// Lê uma frase como «reunião com a Teresa quinta às 10h na obra da Amendoeira» e devolve o que conseguir perceber.
// Não usa inteligência artificial: procura dias, horas, durações, nomes de obras e de pessoas. O resto fica para confirmar no formulário.
export function lerFrase(X: any, frase: string, hoje: string) {
  const t = " " + sem(frase) + " ";
  let data = "", hora = "", duracao = 0;
  const dias = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
  let m: RegExpMatchArray | null;
  if (/ depois de amanha /.test(t)) data = mais(hoje, 2);
  else if (/ amanha /.test(t)) data = mais(hoje, 1);
  else if (/ hoje /.test(t)) data = hoje;
  else if ((m = t.match(/ (\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))? /))) {
    const a = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : hoje.slice(0, 4);
    data = a + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
    if (!m[3] && data < hoje) data = String(Number(a) + 1) + data.slice(4);
  } else if ((m = t.match(/ (?:dia )?(\d{1,2}) de (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/))) {
    const mm = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"].indexOf(m[2]) + 1;
    data = hoje.slice(0, 4) + "-" + String(mm).padStart(2, "0") + "-" + m[1].padStart(2, "0");
    if (data < hoje) data = String(Number(hoje.slice(0, 4)) + 1) + data.slice(4);
  } else {
    const k = dias.findIndex((d) => new RegExp(" (?:na |no |esta |este |proxima |proximo )?" + d + "(?:-feira)? ").test(t));
    if (k >= 0) { const n = (k - deIso(hoje).getDay() + 7) % 7 || 7; data = mais(hoje, n); }
    else if ((m = t.match(/ dia (\d{1,2}) /))) { data = hoje.slice(0, 8) + m[1].padStart(2, "0"); if (data < hoje) { const d = deIso(hoje.slice(0, 8) + "01"); d.setMonth(d.getMonth() + 1); data = iso(d).slice(0, 8) + m[1].padStart(2, "0"); } }
  }
  if ((m = t.match(/ (?:as |a |pelas )?(\d{1,2})(?:h|:|\s?horas?)(\d{2})? /)) || (m = t.match(/ (?:as|pelas) (\d{1,2}) /))) {
    let h = Number(m[1]); if (/ (da tarde|da noite) /.test(t) && h < 12) h += 12;
    if (h < 24) hora = String(h).padStart(2, "0") + ":" + (m[2] || "00");
  } else if (/ (de )?manha /.test(t) && !/ amanha /.test(t)) hora = "09:00";
  if ((m = t.match(/ (\d+) ?(?:min|minutos) /))) duracao = Number(m[1]);
  else if ((m = t.match(/ (\d)(?:,5)? ?h(?:ora)?s? de (?:reuniao|duracao) /))) duracao = Number(m[1]) * 60;
  // obra: a que tiver uma palavra própria do nome na frase
  let obraId = "", melhor = 0;
  X.list("obras").filter((o: any) => !o.arquivada).forEach((o: any) => {
    const ps = sem(semEx(o.designacao || "") + " " + (o.codigo || "")).split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !PALAVRAS_OBRA.has(p));
    const n = ps.filter((p) => t.includes(" " + p + " ") || t.includes(" " + p)).length;
    if (n > melhor) { melhor = n; obraId = o.id; }
  });
  // pessoas: «com a Teresa e o Rui»
  const participantes: any[] = [];
  const ob = obraId ? X.S.obras[obraId] : null;
  const ps = pessoasDaObra(X, ob);
  if ((m = frase.match(/\bcom\s+(?:o|a|os|as)?\s*([^,.]+?)(?=\s+(?:na|no|em|amanh|hoje|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|[àa]s|pelas|dia|\d)|[,.]|$)/i))) {
    m[1].split(/\s+e\s+(?:o\s+|a\s+)?|,\s*/i).map((n) => n.trim()).filter(Boolean).forEach((n) => {
      const p = ps.find((x) => sem(x.nome).split(" ")[0] === sem(n).split(" ")[0]);
      participantes.push(p || { k: "x:" + n, nome: n.replace(/^./, (c) => c.toUpperCase()), tipo: "Outro" });
    });
  }
  // assunto: a frase sem o dia e a hora
  const titulo = frase.replace(/\s*\b(hoje|amanh[ãa]|depois de amanh[ãa])\b/gi, "")
    .replace(/\s*\b(na |no |esta |este |pr[óo]xim[ao] )?(segunda|ter[çc]a|quarta|quinta|sexta)(-feira)?\b|\s*\b(no |na )?(s[áa]bado|domingo)\b/gi, "")
    .replace(/(^|\s)(?:[àa]s|pelas)\s+\d{1,2}(?:h|:|\s?horas?)?\d{0,2}\b|\s*\b\d{1,2}h\d{0,2}\b/gi, "")
    .replace(obraId ? /\s+(?:na|no|em)\s+(?:obra|casa|moradia|projeto)?\s*(?:d[aoe]s?\s+)?[^,.]*$/i : /$^/, "")
    .replace(/\s*\bdia \d{1,2}( de \w+)?\b|\s*\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b/gi, "")
    .replace(/\s{2,}/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
  return { data, hora, duracao, obraId, participantes, titulo };
}

// Ditar: usa o reconhecimento de voz do navegador, quando existe (Chrome, Edge, Safari).
function useDitar(aoOuvir: (t: string) => void) {
  const [ouvir, setOuvir] = useState(false);
  const W: any = typeof window !== "undefined" ? window : {};
  const SR = W.SpeechRecognition || W.webkitSpeechRecognition;
  const comecar = () => {
    if (!SR) return;
    const r = new SR(); r.lang = "pt-PT"; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e: any) => aoOuvir(e.results[0][0].transcript);
    r.onend = () => setOuvir(false); r.onerror = () => setOuvir(false);
    setOuvir(true); r.start();
  };
  return { pode: !!SR, ouvir, comecar };
}

function Marcar({ X, f, preparar }: { X: any; f: string; preparar: (r: any) => void }) {
  const [txt, setTxt] = useState("");
  const voz = useDitar((t) => setTxt((v) => (v ? v + " " : "") + t));
  const ir = () => {
    const hj = X.today();
    const p = lerFrase(X, txt, hj);
    preparar({ obraId: p.obraId || f || "", titulo: p.titulo, data: p.data || hj, hora: p.hora || "09:00", duracao: p.duracao || 60, participantes: p.participantes });
    setTxt("");
  };
  return (
    <section className="card ag-marcar">
      <h2>Marcar</h2>
      <p className="muted">Escreva ou dite o que é e quando — ex.: «reunião com a Teresa quinta às 10h na obra da Amendoeira».</p>
      <div className="ag-marcar-l">
        <textarea aria-label="O quê e quando" rows={2} value={txt} placeholder="O quê e quando…" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && txt.trim()) { e.preventDefault(); ir(); } }} />
        {voz.pode ? (
          <button type="button" className={cx("ag-mic", voz.ouvir && "on")} aria-label={voz.ouvir ? "A ouvir…" : "Ditar"} aria-pressed={voz.ouvir} onClick={voz.comecar}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </button>
        ) : null}
      </div>
      <div className="ag-marcar-b">
        <button type="button" className="btn" disabled={!txt.trim()} onClick={ir}>Preparar a reunião</button>
        <button type="button" className="ag-mao" onClick={() => preparar({ obraId: f || "" })}>Ou preencher à mão</button>
      </div>
    </section>
  );
}

const corDe = (X: any, obraId: string) => { const i = X.list("obras").findIndex((o: any) => o.id === obraId); return CORES[(i < 0 ? 0 : i) % CORES.length]; };
function Chip({ X, r, abrir }: { X: any; r: any; abrir: () => void }) {
  const ob = X.S.obras[r.obraId];
  return (
    <button type="button" className="ag-chip" style={{ ["--c" as any]: corDe(X, r.obraId) }} title={r.hora + " · " + semEx(r.titulo) + (ob ? " · " + semEx(ob.designacao || ob.codigo) : "")} onClick={(e) => { e.stopPropagation(); abrir(); }}>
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
            <div key={d} className={cx("ag-g-col", d === hj && "ag-hoje")} onClick={(e) => {
              if (!ed || e.target !== e.currentTarget) return;
              const y = e.nativeEvent.offsetY; const m = Math.floor(y / HORA_PX * 2) * 30;
              nova({ data: d, hora: String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") });
            }}>
              {rs.map((r: any) => {
                const i0 = minDe(r.hora), du = Number(r.duracao) || 60, k = lane.get(r.id) || 0;
                const ob = X.S.obras[r.obraId];
                return (
                  <button key={r.id} type="button" className="ag-g-ev" style={{ top: i0 / 60 * HORA_PX, height: Math.max(22, du / 60 * HORA_PX - 2), left: (k / n * 100) + "%", width: "calc(" + (100 / n) + "% - 4px)", ["--c" as any]: corDe(X, r.obraId) }} onClick={() => abrir(r)} title={r.hora + "–" + fim(r) + " · " + semEx(r.titulo)}>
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
            <div key={d} role="gridcell" className={cx("ag-cel", d.slice(0, 7) !== cur.slice(0, 7) && "fora", d === hj && "ag-hoje")} onClick={() => { setCur(d); setVista("dia"); }}>
              <span className="ag-n">{deIso(d).getDate() === 1 ? <><span className="ag-so-pc">{"1 de " + MS[deIso(d).getMonth()].slice(0, 3)}</span><span className="ag-so-tel">01</span></> : String(deIso(d).getDate()).padStart(2, "0")}</span>
              {rs.slice(0, 3).map((r: any) => <Chip key={r.id} X={X} r={r} abrir={() => abrir(r)} />)}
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
      {ed ? <Marcar X={X} f={f} preparar={(p) => nova(p)} /> : null}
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
      {corpo}
      {form ? <Formulario X={X} r={form} fechar={() => setForm(null)} /> : null}
    </div>
  );
}
