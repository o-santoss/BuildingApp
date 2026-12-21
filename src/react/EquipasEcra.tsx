import { useState } from "react";
import { cx, L, useLegacy } from "./bridge";

// Equipas (menu acordado, 14/12/2026): primeiro criam-se as pessoas; as equipas são opcionais.
// Em cima a pesquisa e os filtros por função. Arrasta-se uma pessoa para uma equipa; entre equipas escolhe-se mover ou copiar.
// No telemóvel, onde não se arrasta: toca-se na pessoa e depois na equipa.
// Aviso laranja quando a mesma pessoa está planeada em duas obras à mesma hora.
type Origem = { pessoa: string; deEquipa: string };
const min = (h: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ""); return m ? +m[1] * 60 + +m[2] : null; };

export function conflitosPessoas(X: any) {
  const hj = X.today();
  const porDia: Record<string, any[]> = {};
  X.list("planos").filter((p: any) => p.data >= hj && p.obraId).forEach((p: any) => (porDia[p.data] = porDia[p.data] || []).push(p));
  const out: { pessoa: string; data: string; a: any; b: any }[] = [];
  Object.entries(porDia).forEach(([data, ps]) => {
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      if (a.obraId === b.obraId) continue;
      const a1 = min(a.entrada) ?? 0, a2 = min(a.saida) ?? 24 * 60, b1 = min(b.entrada) ?? 0, b2 = min(b.saida) ?? 24 * 60;
      if (a1 >= b2 || b1 >= a2) continue;
      (a.trabalhadores || []).filter((t: string) => (b.trabalhadores || []).includes(t)).forEach((t: string) => {
        if (!out.some((o) => o.pessoa === t && o.data === data)) out.push({ pessoa: t, data, a, b });
      });
    }
  });
  return out.sort((x, y) => x.data.localeCompare(y.data));
}

export default function EquipasEcra() {
  useLegacy();
  const X = L();
  const [q, setQ] = useState("");
  const [funcao, setFuncao] = useState("");
  const [sel, setSel] = useState<Origem | null>(null);
  const [pergunta, setPergunta] = useState<{ o: Origem; para: string } | null>(null);
  const [sobre, setSobre] = useState("");
  if (!X.can("pess")) return <div className="wrap"><div className="empty"><h3>Sem acesso</h3><p>Este perfil não gere pessoas nem equipas.</p></div></div>;
  const ed = X.can("pess", 2);
  const pessoas = X.list("trabalhadores").filter((t: any) => t.ativo !== false).sort((a: any, b: any) => String(a.nome).localeCompare(String(b.nome), "pt"));
  const equipas = X.list("equipas").filter((e: any) => e.ativo !== false).sort((a: any, b: any) => String(a.nome).localeCompare(String(b.nome), "pt"));
  const funcoes = Array.from(new Set(pessoas.map((t: any) => t.categoria).filter(Boolean))) as string[];
  const ql = q.trim().toLowerCase();
  const conf = conflitosPessoas(X);
  const emConflito = new Set(conf.map((c) => c.pessoa));
  const nome = (id: string) => (X.S.trabalhadores[id] || {}).nome || "(pessoa removida)";
  const equipasDe = (id: string) => equipas.filter((e: any) => (e.membros || []).includes(id));

  const gravar = (e: any, membros: string[]) => { X.put("equipas", e.id, { ...e, membros }); X.render(); };
  const juntar = (o: Origem, para: string, mover: boolean) => {
    const dest = X.S.equipas[para];
    if (!dest) return;
    if (!(dest.membros || []).includes(o.pessoa)) gravar(dest, [...(dest.membros || []), o.pessoa]);
    if (mover && o.deEquipa && o.deEquipa !== para) {
      const de = X.S.equipas[o.deEquipa];
      if (de) gravar(de, (de.membros || []).filter((m: string) => m !== o.pessoa));
    }
    setSel(null); setPergunta(null);
    X.toast((mover ? "Movido para " : "Junto a ") + dest.nome + ".");
  };
  const largar = (o: Origem, para: string) => {
    if (o.deEquipa === para) { setSel(null); return; }
    if (o.deEquipa) setPergunta({ o, para }); else juntar(o, para, false);
  };
  const tirar = (e: any, t: string) => gravar(e, (e.membros || []).filter((m: string) => m !== t));
  const arrastar = (o: Origem) => (ev: React.DragEvent) => { ev.dataTransfer.setData("text/plain", JSON.stringify(o)); ev.dataTransfer.effectAllowed = "copyMove"; };
  const lerArrasto = (ev: React.DragEvent): Origem | null => { try { return JSON.parse(ev.dataTransfer.getData("text/plain")); } catch (e) { return null; } };

  const plural = (f: string, n: number) => n === 1 ? f : /[rlz]$/i.test(f) ? f + "es" : f + "s";
  const recentes = [...pessoas].sort((a: any, b: any) => String(b.atualizado || b.criado || b.id).localeCompare(String(a.atualizado || a.criado || a.id), "pt", { numeric: true }));
  const lista = (funcao === "" ? recentes.slice(0, 4) : funcao === "-sem" ? pessoas.filter((t: any) => !equipasDe(t.id).length) : pessoas.filter((t: any) => t.categoria === funcao))
    .filter((t: any) => !ql || (t.nome + " " + (t.categoria || "")).toLowerCase().includes(ql));
  // as duas funções com mais gente (as outras encontram-se na pesquisa), para os filtros caberem numa linha
  const topFuncoes = [...funcoes].sort((a, b) => pessoas.filter((t: any) => t.categoria === b).length - pessoas.filter((t: any) => t.categoria === a).length).slice(0, funcao && !["", "-sem"].includes(funcao) && ![...funcoes].slice(0, 2).includes(funcao) ? 1 : 2);
  if (funcao && !["", "-sem"].includes(funcao) && !topFuncoes.includes(funcao)) topFuncoes.push(funcao);
  const curto = (t: any) => String(t.nome || "").replace(/\s*\(exemplo\)\s*$/i, "").split(" ")[0];
  const pessoaSel = sel ? X.S.trabalhadores[sel.pessoa] : null;
  return (
    <div className="wrap eqp">
      <div className="eqp-cab"><h2 className="mv-h2">Pessoas</h2>{ed ? <button type="button" className="mv-ligacao" data-act="newEnt" data-e="trabalhadores">+ Adicionar pessoa</button> : null}</div>
      <label className="eqp-busca">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
        <input type="search" placeholder={"Procurar entre " + pessoas.length + " pessoas"} aria-label="Procurar pessoas" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="eqp-chips" role="group" aria-label="Filtrar pessoas">
        <button type="button" className={cx("chip", funcao === "" && "on")} aria-pressed={funcao === ""} onClick={() => setFuncao("")}>Recentes</button>
        <button type="button" className={cx("chip", funcao === "-sem" && "on")} aria-pressed={funcao === "-sem"} onClick={() => setFuncao("-sem")}>Sem equipa</button>
        {topFuncoes.map((f) => <button key={f} type="button" className={cx("chip", funcao === f && "on")} aria-pressed={funcao === f} onClick={() => setFuncao(funcao === f ? "" : f)}>{plural(f, 2)}</button>)}
      </div>
      <div className="eqp-tabuleiro" onDragOver={(ev) => ed && ev.preventDefault()}>
        {lista.map((t: any) => (
          <button key={t.id} type="button" className={cx("eqp-pc", emConflito.has(t.id) && "conflito", sel && sel.pessoa === t.id && !sel.deEquipa && "esc")}
            draggable={ed} onDragStart={arrastar({ pessoa: t.id, deEquipa: "" })} disabled={!ed}
            aria-pressed={!!sel && sel.pessoa === t.id && !sel.deEquipa}
            onClick={() => setSel(sel && sel.pessoa === t.id && !sel.deEquipa ? null : { pessoa: t.id, deEquipa: "" })}>
            <span className="pega" aria-hidden="true">⠿</span>{curto(t)} · {String(t.categoria || "sem função").toLowerCase()}
          </button>
        ))}
        {!lista.length ? <span className="muted">{pessoas.length ? "Ninguém com este filtro." : "Comece por adicionar as pessoas."}</span> : null}
      </div>
      <p className="eqp-dica muted">Arraste para uma equipa (no telemóvel, toque na pessoa e depois na equipa). Entre equipas, ao largar escolhe Mover ou Copiar (fica nas duas).</p>

      {sel && pessoaSel ? (
        <div className="eqp-sel" role="status">
          <span><strong>{curto(pessoaSel)}</strong>: toca na equipa para onde vai.</span>
          {ed ? <button type="button" className="btn sm" data-act="editEnt" data-e="trabalhadores" data-id={sel.pessoa}>Editar</button> : null}
          <button type="button" className="btn sm" onClick={() => setSel(null)}>Cancelar</button>
        </div>
      ) : null}

      <div className="eqp-cab"><h2 className="mv-h2">Equipas</h2>{ed ? <button type="button" className="mv-ligacao" data-act="newEnt" data-e="equipas">+ Criar equipa</button> : null}</div>
      {equipas.length ? equipas.map((e: any) => {
        const alvo = !!sel && sel.deEquipa !== e.id;
        const porFuncao: Record<string, string[]> = {};
        (e.membros || []).forEach((m: string) => { const f = (X.S.trabalhadores[m] || {}).categoria || "Outros"; (porFuncao[f] = porFuncao[f] || []).push(m); });
        return (
          <div key={e.id} className={cx("card eqp-e", sobre === e.id && "sobre", alvo && "alvo")}
            onDragOver={(ev) => { if (ed) { ev.preventDefault(); setSobre(e.id); } }}
            onDragLeave={() => setSobre("")}
            onDrop={(ev) => { ev.preventDefault(); setSobre(""); const o = lerArrasto(ev); if (o) largar(o, e.id); }}>
            <button type="button" className="eqp-ecab" disabled={!alvo} onClick={() => sel && largar(sel, e.id)}>
              <h3>{String(e.nome).replace(/\s*\(exemplo\)\s*$/i, "")}</h3>
              <span className="muted">{alvo ? "Juntar aqui" : (e.membros || []).length + " pessoas"}</span>
            </button>
            {Object.entries(porFuncao).map(([f, ms]) => (
              <div key={f} className="eqp-linha">
                <span className="eqp-f muted">{plural(f, ms.length)}</span>
                <span className="eqp-membros">
                  {ms.map((m) => (
                    <span key={m} className={cx("eqp-chip", emConflito.has(m) && "conflito", sel && sel.pessoa === m && sel.deEquipa === e.id && "esc")}
                      draggable={ed} onDragStart={arrastar({ pessoa: m, deEquipa: e.id })}>
                      <button type="button" disabled={!ed} onClick={() => setSel(sel && sel.pessoa === m && sel.deEquipa === e.id ? null : { pessoa: m, deEquipa: e.id })}>{curto(X.S.trabalhadores[m] || {})}</button>
                      {ed && sel && sel.pessoa === m && sel.deEquipa === e.id ? <button type="button" className="x" aria-label={"Tirar " + nome(m) + " da equipa"} onClick={() => { tirar(e, m); setSel(null); }}>×</button> : null}
                    </span>
                  ))}
                </span>
              </div>
            ))}
            {!(e.membros || []).length ? <div className="eqp-linha muted">Arraste pessoas para aqui.</div> : null}
          </div>
        );
      }) : <div className="card"><div className="cb muted">As equipas são opcionais. Crie uma se quiser marcar e lançar horas de várias pessoas de uma só vez.</div></div>}

      {pergunta ? (
        <div className="msg-pop-fundo" onClick={(ev) => { if (ev.target === ev.currentTarget) setPergunta(null); }}>
          <div className="msg-pop eqp-perg" role="dialog" aria-modal="true" aria-label="Mover ou copiar">
            <div className="msg-pop-cab"><h3>{nome(pergunta.o.pessoa)}</h3></div>
            <div className="msg-pop-corpo">
              <p>De <strong>{(X.S.equipas[pergunta.o.deEquipa] || {}).nome}</strong> para <strong>{(X.S.equipas[pergunta.para] || {}).nome}</strong>:</p>
              <button type="button" className="btn primary" onClick={() => juntar(pergunta.o, pergunta.para, true)}>Mover (sai da equipa de onde vem)</button>
              <button type="button" className="btn" onClick={() => juntar(pergunta.o, pergunta.para, false)}>Copiar (fica nas duas equipas)</button>
              <button type="button" className="btn" onClick={() => { setPergunta(null); setSel(null); }}>Cancelar</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
