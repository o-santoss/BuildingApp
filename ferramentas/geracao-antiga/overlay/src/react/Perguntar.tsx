import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { cx, L, useLegacy } from "./bridge";
import { filtroObra, setFiltroObra } from "./filtro";
import { nomeCurtoObra, nomePessoa, useMovel } from "./Construtor";
import { railAtivo } from "./Lateral";

// «Perguntar à app» (PDF de 15/12/2026). No computador é o botão azul-petróleo do topo, que abre um painel
// à direita: o ecrã encolhe para lhe dar lugar e nada fica escondido. Fecha-se no ×.
// Responde com os dados das obras que a pessoa pode ver. Quando propõe fazer alguma coisa
// (abrir a fatura, enviar uma mensagem), pede sempre confirmação antes.
// Por agora responde com regras sobre os dados (sem custo de IA); a IA de linguagem entra no fim, como combinado.
let abertoP = false;
const subsP = new Set<() => void>();
export const abrirPergunta = (v: boolean) => { abertoP = v; subsP.forEach((f) => f()); };
const usePainel = () => useSyncExternalStore((f) => { subsP.add(f); return () => subsP.delete(f); }, () => abertoP);

type Proposta = { pergunta: string; nota: string; sim: string; fazer: () => void };
type Resp = { p: ReactNode[]; links?: [string, string][]; proposta?: Proposta };
type Msg = { id: number; q: string; r: Resp; feito?: "sim" | "nao" };

const tira = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const eur0 = (v: number) => new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 0 }).format(Math.round(v || 0)).replace(/ | /g, " ") + " €";
const semEx = (t: string) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");

function obraDaPergunta(X: any, q: string) {
  const t = tira(q);
  const obras = X.list("obras").filter((o: any) => !o.arquivada);
  const achada = obras.find((o: any) => tira(nomeCurtoObra(o)).split(/\s+/).filter((w: string) => w.length > 3).some((w: string) => t.includes(w)) || (o.codigo && t.includes(tira(o.codigo))));
  return achada || (filtroObra() ? X.S.obras[filtroObra()] : null);
}

export function responder(X: any, q: string): Resp {
  const t = tira(q);
  const hj = X.today();
  const ob = obraDaPergunta(X, q);
  const ativas = X.list("obras").filter((o: any) => !o.arquivada && X.ATIVAS.includes(o.estado));
  const dinheiro = /fatur|pagar|pago|receb|custo|orcament|margem|valor|dinheiro|€/.test(t);
  if (dinheiro && !(X.can("fat") || X.can("custos"))) return { p: ["Este perfil não vê valores. Pergunte ao construtor ou ao project manager."] };

  if (/fatur/.test(t) && X.can("fat")) {
    const obs = ob ? [ob] : ativas;
    const linhas = obs.map((o: any) => { const c = X.obraCalc(o); return { o, c, falta: Math.max(0, c.adjud - c.certificado) }; });
    const total = linhas.reduce((n: number, l: any) => n + l.falta, 0), adj = linhas.reduce((n: number, l: any) => n + l.c.adjud, 0);
    const p: ReactNode[] = [<>Falta faturar <strong>{eur0(total)}</strong> de {eur0(adj)} adjudicados{ob ? " no " + nomeCurtoObra(ob) : " nas obras em curso"}.</>];
    const aprovados = X.list("autos").filter((a: any) => obs.some((o: any) => o.id === a.obraId) && a.estado === "aprovado");
    const enviados = X.list("autos").filter((a: any) => obs.some((o: any) => o.id === a.obraId) && a.estado === "enviado");
    if (aprovados.length) p.push(<>O auto n.º {aprovados[0].numero}, de {eur0(X.autoValor(aprovados[0], X.obraOrc(X.S.obras[aprovados[0].obraId])))}, já está aprovado e pronto a faturar.</>);
    if (enviados.length) p.push(<>À espera de aprovação: {enviados.map((a: any) => "auto n.º " + a.numero).join(", ")}.</>);
    if (/atras/.test(t) && ob) p.push(...atrasos(X, ob));
    const r: Resp = { p, links: ob ? [["Abrir a obra", "#obra-" + ob.id], ["Ver custos", "#faturacao"]] : [["Abrir a faturação", "#faturacao"]] };
    if (aprovados.length && X.can("fat", 2)) {
      const a = aprovados[0];
      r.proposta = { pergunta: "Queres que prepare a fatura do auto n.º " + a.numero + "?", nota: "Abro a faturação desta obra com o auto. Fica em rascunho e só é emitida quando tu confirmares.", sim: "Preparar fatura", fazer: () => { setFiltroObra(a.obraId, false); location.hash = "#faturacao"; } };
    }
    return r;
  }
  if (/atras|problema|falta/.test(t) && ob) return { p: atrasos(X, ob).length ? atrasos(X, ob) : ["Não encontro nada atrasado no " + nomeCurtoObra(ob) + "."], links: [["Abrir a obra", "#obra-" + ob.id]] };
  if (/quem esta|em obra|presen|quem veio/.test(t)) {
    const p: ReactNode[] = [];
    (ob ? [ob] : ativas).forEach((o: any) => {
      const ps = X.list("presencas").filter((x: any) => x.data === hj && x.obraId === o.id && x.estado === "presente");
      const plan = new Set(X.planosDia(hj).filter((x: any) => x.obraId === o.id).flatMap((x: any) => x.trabalhadores || []));
      if (!ps.length && !plan.size) return;
      const nomes = ps.map((x: any) => semEx((X.S.trabalhadores[x.trabalhadorId] || {}).nome || "?").split(" ")[0]);
      p.push(<><strong>{nomeCurtoObra(o)}</strong>: {ps.length ? ps.length + " no estaleiro (" + nomes.join(", ") + ")" : "ninguém marcado ainda"}{plan.size ? ", " + plan.size + " planeados" : ""}.</>);
    });
    return { p: p.length ? p : ["Hoje não há ninguém planeado nem marcado em obra."], links: [["Abrir presenças", "#presencas"]] };
  }
  if (/planea|proxima semana|semana que vem/.test(t)) {
    const p: ReactNode[] = [];
    const dias = [1, 2, 3, 4, 5, 6, 7].map((i) => X.addDays(hj, i));
    (ob ? [ob] : ativas).forEach((o: any) => {
      const n = dias.reduce((s: number, d: string) => s + X.planosDia(d).filter((x: any) => x.obraId === o.id).reduce((m: number, x: any) => m + (x.trabalhadores || []).length, 0), 0);
      p.push(<><strong>{nomeCurtoObra(o)}</strong>: {n ? n + " dias de trabalho planeados nos próximos 7 dias" : "nada planeado nos próximos 7 dias"}.</>);
    });
    return { p, links: [["Abrir o planeamento", "#planeamento"]] };
  }
  if (/resumo|ponto da situacao/.test(t)) {
    const o = ob || ativas[0];
    if (!o) return { p: ["Não há obras em curso."] };
    const c = X.obraCalc(o);
    const fotos = X.list("fotos").filter((f: any) => f.obraId === o.id && f.data >= X.addDays(hj, -7)).length;
    const dia = X.list("diario").filter((d: any) => d.obraId === o.id || String(d.id).startsWith(o.id + "_")).sort((a: any, b: any) => String(b.id).localeCompare(String(a.id)))[0];
    const texto = "Ponto da situação da obra " + nomeCurtoObra(o) + ": " + Math.round(c.avanco || 0) + "% feito" + (o.conclusao ? ", fim previsto a " + X.fdate(o.conclusao) : "") + "." + (dia && dia.texto ? " Último registo do diário: " + dia.texto : "") + (fotos ? " Há " + fotos + " fotografias novas esta semana." : "");
    const r: Resp = { p: [texto] };
    if (X.can("obras", 2) && /dono|cliente/.test(t)) r.proposta = { pergunta: "Queres que envie este resumo ao dono de obra?", nota: "Vai nas mensagens com o cliente desta obra, em teu nome.", sim: "Enviar", fazer: () => { X.msgAdd(o, { canal: "cliente", lado: "equipa", autor: nomePessoa(X), texto, lig: null }); X.render(); X.toast("Resumo enviado ao dono de obra."); } };
    return r;
  }
  if (/tarefa|fazer hoje/.test(t)) {
    const ts = X.list("tarefas").filter((x: any) => x.estado !== "feita" && (!x.prazo || x.prazo <= hj) && (!ob || x.obraId === ob.id));
    return { p: ts.length ? ts.slice(0, 6).map((x: any) => <>{semEx(x.titulo)}{x.obraId && X.S.obras[x.obraId] ? " · " + nomeCurtoObra(X.S.obras[x.obraId]) : ""}{x.prazo && x.prazo < hj ? " (atrasada)" : ""}</>) : ["Não há tarefas para hoje."], links: [["Ver todas", "#tarefas"]] };
  }
  if (/material|entrega|chega/.test(t)) {
    const ms = X.list("materiais").filter((m: any) => m.estado !== "entregue" && (!ob || m.obraId === ob.id));
    return { p: ms.length ? ms.map((m: any) => <>{semEx(m.nome)}{m.previsto ? ", previsto " + (m.previsto === hj ? "hoje" : X.fdate(m.previsto)) : ""}{m.estado === "falta" ? " (em falta)" : ""}</>) : ["Não há materiais por chegar."], links: [["Abrir materiais", "#materiais"]] };
  }
  if (/ocorr|fissura|infiltr/.test(t)) {
    const os = X.list("ocorrencias").filter((o: any) => o.estado === "aberta" && (!ob || o.obraId === ob.id));
    return { p: os.length ? os.map((o: any) => <>{o.titulo}{X.S.obras[o.obraId] ? " · " + nomeCurtoObra(X.S.obras[o.obraId]) : ""}</>) : ["Não há ocorrências abertas."], links: [["Abrir ocorrências", "#ocorrencias"]] };
  }
  if (/reuni|agenda|visita/.test(t)) {
    const rs = X.list("reunioes").filter((x: any) => x.estado !== "cancelada" && x.data >= hj && (!ob || x.obraId === ob.id)).sort((a: any, b: any) => (a.data + a.hora).localeCompare(b.data + b.hora));
    return { p: rs.length ? rs.slice(0, 5).map((x: any) => <>{X.fdate(x.data).slice(0, 5)} às {x.hora}: {x.titulo}</>) : ["Não há reuniões marcadas."], links: [["Abrir a agenda", "#agenda"]] };
  }
  return { p: ["Ainda não sei responder a isso. Experimente perguntar quanto falta faturar numa obra, quem está em obra hoje, o planeamento da próxima semana, as tarefas, os materiais por chegar ou um resumo para o dono de obra."] };
}
function atrasos(X: any, ob: any): ReactNode[] {
  const hj = X.today();
  const p: ReactNode[] = [];
  const ts = X.list("tarefas").filter((t: any) => t.obraId === ob.id && t.estado !== "feita" && t.prazo && t.prazo < hj);
  if (ts.length) p.push(<>Tarefas atrasadas: {ts.map((t: any) => semEx(t.titulo)).join(", ")}.</>);
  const ms = X.list("materiais").filter((m: any) => m.obraId === ob.id && (m.estado === "falta" || (m.estado !== "entregue" && m.previsto && m.previsto < hj)));
  if (ms.length) p.push(<>Materiais em atraso ou em falta: {ms.map((m: any) => semEx(m.nome)).join(", ")}.</>);
  if (X.can("custos")) { const c = X.obraCalc(ob); if (c.custoPrevExec > 0 && c.desvioPct > 5) p.push(<>O custo vai {X.nf(c.desvioPct, 1)}% acima do orçamentado.</>); }
  return p;
}

const SUG: Record<string, string[]> = {
  encarregado: ["Quem está em obra hoje?", "Que materiais chegam?", "Tarefas de hoje"],
  dinheiro: ["Quem está em obra hoje?", "Planear a próxima semana", "Resumo para o dono de obra"],
};

export function PerguntarBotao() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const ab = usePainel();
  if (!railAtivo(X) || movel) return null;
  return (
    <button type="button" className={cx("btn perg-btn", ab && "on")} aria-expanded={ab} aria-controls="ia-painel" onClick={() => abrirPergunta(!ab)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg>Perguntar à app
    </button>
  );
}

export function PerguntarPainel() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const ab = usePainel();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [ouvir, setOuvir] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const ativo = ab && railAtivo(X) && !movel;
  useEffect(() => { document.body.classList.toggle("com-ia", ativo); });
  useEffect(() => { if (fim.current) fim.current.scrollIntoView({ block: "end" }); }, [msgs.length]);
  useEffect(() => {
    if (!ativo) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") abrirPergunta(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [ativo]);
  if (!ativo) return null;
  const perguntar = (txt: string) => {
    const t = txt.trim();
    if (!t) return;
    let r: Resp;
    try { r = responder(X, t); } catch (e) { r = { p: ["Não consegui ler os dados para responder. Tente outra vez."] }; }
    setMsgs((m) => [...m, { id: Date.now(), q: t, r }]);
    setQ("");
  };
  const decidir = (id: number, sim: boolean) => {
    setMsgs((m) => m.map((x) => (x.id === id ? { ...x, feito: sim ? "sim" : "nao" } : x)));
    const m = msgs.find((x) => x.id === id);
    if (sim && m && m.r.proposta) m.r.proposta.fazer();
  };
  const voz = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { X.toast("Este browser não deixa falar para a app. Escreva a pergunta."); return; }
    const rec = new SR(); rec.lang = "pt-PT"; rec.interimResults = false;
    rec.onresult = (e: any) => { const t = e.results[0][0].transcript; setQ(t); perguntar(t); };
    rec.onend = () => setOuvir(false);
    setOuvir(true); rec.start();
  };
  const sug = X.perfil === "encarregado" || !(X.can("fat") || X.can("custos")) ? SUG.encarregado : SUG.dinheiro;
  return (
    <div className="perg-in">
      <div className="perg-cab">
        <div><h2>Perguntar à app</h2><span className="muted">Responde com os dados das tuas obras</span></div>
        <button type="button" className="mp-x" aria-label="Fechar" onClick={() => abrirPergunta(false)}>×</button>
      </div>
      <div className="perg-corpo" aria-live="polite">
        {msgs.length ? null : <p className="muted perg-vazio">Pergunte o que precisa: o que falta faturar, quem está em obra, o que está atrasado… Antes de fazer alguma coisa, a app pede sempre confirmação.</p>}
        {msgs.map((m) => (
          <div key={m.id} className="perg-par">
            <div className="perg-q">{m.q}</div>
            <div className="perg-r">
              {m.r.p.map((x, i) => <p key={i}>{x}</p>)}
              {m.r.links ? <div className="perg-links">{m.r.links.map(([n, h]) => <a key={h + n} href={h}>{n}</a>)}</div> : null}
            </div>
            {m.r.proposta ? (
              <div className="perg-prop">
                <strong>{m.r.proposta.pergunta}</strong>
                <span className="muted">{m.r.proposta.nota}</span>
                {m.feito ? <span className="perg-feito">{m.feito === "sim" ? "Feito." : "Combinado, não fiz nada."}</span> : (
                  <div className="perg-bts">
                    <button type="button" className="btn" onClick={() => decidir(m.id, false)}>Agora não</button>
                    <button type="button" className="btn primary" onClick={() => decidir(m.id, true)}>{m.r.proposta.sim}</button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ))}
        <div ref={fim} />
      </div>
      <div className="perg-pe">
        <div className="perg-sug">{sug.map((s) => <button key={s} type="button" className="perg-chip" onClick={() => perguntar(s)}>{s}</button>)}</div>
        <div className="perg-campo">
          <input type="text" aria-label="Pergunta" placeholder="Escreve ou fala…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") perguntar(q); }} />
          <button type="button" className={cx("perg-mic", ouvir && "on")} aria-label="Falar" onClick={voz}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></button>
          <button type="button" className="perg-env" aria-label="Enviar" onClick={() => perguntar(q)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
        </div>
      </div>
    </div>
  );
}

// Pesquisa do topo (computador): obras, tarefas, desenhos, pessoas e cadastro que a pessoa pode ver.
type Res = { k: string; t: string; s: string; href: string; ob?: string };
export function Pesquisa() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const [q, setQ] = useState("");
  const [foco, setFoco] = useState(false);
  if (!railAtivo(X) || movel) return null;
  const t = tira(q.trim());
  const res: Res[] = [];
  if (t.length >= 2) {
    const tem = (s: string) => tira(s).includes(t);
    X.list("obras").filter((o: any) => tem(o.designacao) || tem(o.codigo)).forEach((o: any) => res.push({ k: "o" + o.id, t: nomeCurtoObra(o), s: "Obra · " + (o.codigo || ""), href: "#obra-" + o.id, ob: o.id }));
    X.list("tarefas").filter((x: any) => tem(x.titulo)).forEach((x: any) => res.push({ k: "t" + x.id, t: semEx(x.titulo), s: "Tarefa", href: "#tarefas", ob: x.obraId }));
    X.list("desenhos").filter((x: any) => tem(x.titulo || x.nome || "") || tem(x.codigo || "")).forEach((x: any) => res.push({ k: "d" + x.id, t: semEx(x.titulo || x.nome || x.codigo), s: "Desenho", href: "#desenhos", ob: x.obraId }));
    X.list("materiais").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "m" + x.id, t: semEx(x.nome), s: "Material", href: "#materiais", ob: x.obraId }));
    X.list("ocorrencias").filter((x: any) => tem(x.titulo)).forEach((x: any) => res.push({ k: "c" + x.id, t: x.titulo, s: "Ocorrência", href: "#ocorrencias", ob: x.obraId }));
    if (X.can("pess")) X.list("trabalhadores").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "p" + x.id, t: semEx(x.nome), s: "Pessoa", href: "#equipas" }));
    if (X.can("cad")) {
      X.list("clientes").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "k" + x.id, t: semEx(x.nome), s: "Cliente", href: "#clientes" }));
      X.list("fornecedores").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "f" + x.id, t: semEx(x.nome), s: "Fornecedor", href: "#fornecedores" }));
    }
  }
  const abrir = (r: Res) => { if (r.ob) setFiltroObra(r.ob, false); location.hash = r.href; setQ(""); setFoco(false); };
  return (
    <div className="pesq" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFoco(false); }}>
      <input type="search" placeholder="Pesquisar" aria-label="Pesquisar" value={q} onFocus={() => setFoco(true)} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && res[0]) abrir(res[0]); if (e.key === "Escape") { setQ(""); setFoco(false); } }} />
      {foco && t.length >= 2 ? (
        <div className="pesq-res" role="listbox" aria-label="Resultados">
          {res.length ? res.slice(0, 8).map((r) => (
            <button key={r.k} type="button" role="option" aria-selected={false} className="pesq-i" onClick={() => abrir(r)}><strong>{r.t}</strong><span className="muted">{r.s}</span></button>
          )) : <div className="pesq-i muted">Nada encontrado.</div>}
        </div>
      ) : null}
    </div>
  );
}
