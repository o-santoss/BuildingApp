import { useState } from "react";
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

export default function Agenda() {
  useLegacy();
  const X = L();
  const f = useFiltroObra();
  const [form, setForm] = useState<any>(null);
  const [antigas, setAntigas] = useState(false);
  const hj = X.today();
  const ed = X.can("obras") || X.can("pres") || X.can("proj");
  const todas = reunioesDe(X, f);
  const lista = todas.filter((r: any) => terminou(X, r) === antigas);
  if (antigas) lista.reverse();
  const dias: Record<string, any[]> = {};
  lista.forEach((r: any) => (dias[r.data] = dias[r.data] || []).push(r));
  const nova = () => setForm({ id: X.uid(), obraId: f || "", titulo: "", data: hj, hora: "09:00", duracao: 60, local: "", link: "", participantes: [], notas: "", estado: "marcada", criadoPor: (X.membro && X.membro.nome) || (X.PERFIS[X.perfil] || {}).nome || "" });
  const cancelar = (r: any) => X.askConfirm("Cancelar a reunião «" + semEx(r.titulo) + "» de " + diaLongo(r.data) + "?", "Cancelar a reunião", () => { X.put("reunioes", r.id, { ...r, estado: "cancelada" }); X.render(); X.toast("Reunião cancelada."); });
  return (
    <div className="wrap ag">
      <div className="phead">
        <div><div className="eyebrow">Todos os intervenientes</div><h1>Agenda</h1></div>
        {ed ? <div className="actions"><button type="button" className="btn primary" onClick={nova}>+ Marcar reunião</button></div> : null}
      </div>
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
      )) : <div className="card"><div className="cb muted">{antigas ? "Ainda não houve reuniões." : "Não há reuniões marcadas."}{ed && !antigas ? " Toque em «+ Marcar reunião»." : ""}</div></div>}
      {form ? <Formulario X={X} r={form} fechar={() => setForm(null)} /> : null}
    </div>
  );
}
