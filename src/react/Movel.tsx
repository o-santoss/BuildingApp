import { useState } from "react";
import { cx, L, useLegacy } from "./bridge";
import { useFiltroObra, setFiltroObra } from "./filtro";
import { abrirGrupoObra, abrirItemObra, grupoObraAberto, ICONE_GRUPO, iconeItemObra, menuObra, dataCurta, nomeCurtoObra, obrasFiltro } from "./Construtor";
import { conflitosPessoas } from "./EquipasEcra";
import { Peca } from "./AreaCliente";
import Tesouraria from "./Tesouraria";
import { EquipHoje } from "./Equipamentos";
import { PresencasCartao, OcorrenciasCartao } from "./Estaleiro";

// Ecrãs simplificados do telemóvel, desenhados a partir dos esboços de 14/12/2026 (construtor e administrador).
// Cada um tem uma ligação para a versão completa de sempre.
const DS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dm = (d: string) => { const x = new Date(d + "T12:00:00"); return x.getDate() + " " + MS[x.getMonth()]; };
const semEx = (t: string) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");
const primeiro = (t: string) => semEx(t).split(" ")[0];

const eur0 = (v: number) => new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 0 }).format(Math.round(v || 0)).replace(/\u202f|\u00a0/g, " ") + " €";

// "Ver a versão completa": vale até se sair desse ecrã.
let rotaCompleta = "";
export function emCompleto(X: any) { return rotaCompleta === String(X.route || ""); }
// (a faturação é um ecrã antigo: a escolha fica também à vista da app antiga)
const marcar = () => { (window as any).LPJ_COMPLETO = rotaCompleta === "faturacao"; };
export function pedirCompleto(X: any) { rotaCompleta = String(X.route || ""); marcar(); X.render(); }
// Voltar da ficha completa ao ecrã simples (o menu da obra, no telemóvel).
export function sairCompleto(X: any) { rotaCompleta = ""; marcar(); X.render(); }
export function limparCompleto(X: any) { if (rotaCompleta && rotaCompleta !== String(X.route || "")) { rotaCompleta = ""; marcar(); } }

function Completo({ onClick, txt }: { onClick: () => void; txt: string }) {
  return <button type="button" className="mv-completo" onClick={onClick}>{txt} ›</button>;
}

// ---------- Dentro da obra ----------
export function ObraMovel({ X, ob, completa }: { X: any; ob: any; completa: () => void }) {
  const c = X.obraCalc(ob);
  const pct = Math.max(0, Math.min(100, Math.round(c.avanco || 0)));
  const fin = X.can("custos");
  const obras = obrasFiltro(X);
  const [trocar, setTrocar] = useState(false);
  const [grupo, setGrupo] = useState<string>(grupoObraAberto(ob));
  return (
    <div className="wrap mv">
      <h1>{nomeCurtoObra(ob)}</h1>
      {trocar ? (
        <select className="mv-trocar-sel" aria-label="Trocar de obra" autoFocus value={ob.id} onChange={(e) => { setFiltroObra(e.target.value, false); location.hash = "#obra-" + e.target.value; setTrocar(false); }} onBlur={() => setTrocar(false)}>
          {obras.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
        </select>
      ) : (
        <button type="button" className="mv-pill" onClick={() => setTrocar(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3" /></svg>Trocar de obra
        </button>
      )}
      <div className="mv-avanco">
        <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avanço da obra"><i style={{ width: pct + "%" }} /></div>
        <div className="muted">{pct}% feito{ob.conclusao ? " · fim previsto a " + dm(ob.conclusao) : ""}{c.atrasada ? " · atrasada " + c.diasAtraso + " dia(s)" : ""}</div>
      </div>
      <div className="ob-botoes ob-grupos">
        {menuObra(X, ob).map(([g]) => (
          <button key={g} type="button" data-g={g} className={cx("sm-q", grupo === g && "on")} aria-expanded={grupo === g} onClick={() => { const n = grupo === g ? "" : g; abrirGrupoObra(ob, n); setGrupo(n); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconeItemObra(X, ICONE_GRUPO[g] ? ICONE_GRUPO[g].slice(3) : "dados") }} />
            <span>{g}</span>
          </button>
        ))}
      </div>
      {menuObra(X, ob).filter(([g]) => g === grupo).map(([g, its]) => (
        <section key={g} className="mv-grupo" aria-label={g}>
          <h2 className="mv-h2">{g}</h2>
          <div className="mv-card card">
            {its.map((i) => (
              <button key={i.k} type="button" className="mv-linha" data-t={i.k} onClick={() => {
                if (i.tipo === "tab") { setFiltroObra(ob.id, false); X.ui.tab[ob.id] = i.k; completa(); } else abrirItemObra(X, ob, i);
              }}>
                <span className="mv-l1"><strong>{i.nome}</strong></span><span className="mv-lado">›</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {fin || X.can("orc") ? (
        <>
          <h2 className="mv-h2">Resumo desta obra</h2>
          {fin && c.custoPrevExec > 0 && c.desvioPct > 5 ? <span className="pill warn mv-custo">Custo {X.nf(c.desvioPct, 1)}% acima do orçamentado</span> : null}
          <div className="mv-kpis">
            <div className="mv-kpi"><div className="kl">Adjudicado</div><div className="kv">{eur0(c.adjud)}</div></div>
            <div className="mv-kpi"><div className="kl">Faturado</div><div className="kv">{eur0(c.certificado || 0)}</div></div>
          </div>
          {fin ? <a className="mv-link" href="#faturacao" onClick={() => setFiltroObra(ob.id, false)}>Custos e faturas desta obra em Gestão ›</a> : null}
        </>
      ) : null}
      {X.perfil === "encarregado" ? (
        <>
          <div className="hc-grelha so-pc"><div className="hc-col"><PresencasCartao X={X} ob={ob} /></div><div className="hc-col"><OcorrenciasCartao X={X} ob={ob} /></div></div>
          <h2 className="mv-h2">Máquinas hoje</h2>
          {X.list("equipamentos").some((e: any) => e.obraId === ob.id && e.ativo !== false && (e.tipo || "maquina") === "maquina")
            ? <EquipHoje X={X} ob={ob} dia={X.today()} ed={X.can("pres", 2)} />
            : <div className="card"><div className="cb muted">Não há máquinas nesta obra.</div></div>}
        </>
      ) : <Completo onClick={() => { X.ui.tab[ob.id] = "dados"; completa(); }} txt="Resumo e dados da obra" />}
    </div>
  );
}

// ---------- Operações · Tarefas ----------
export function TarefasMovel({ X, completo }: { X: any; completo: () => void }) {
  const f = useFiltroObra();
  const hj = X.today(), sem = X.addDays(hj, 7);
  const ts = X.list("tarefas").filter((t: any) => t.estado !== "feita" && (!f || t.obraId === f));
  const hoje = ts.filter((t: any) => !t.prazo || t.prazo <= hj).sort((a: any, b: any) => String(a.prazo || "9").localeCompare(String(b.prazo || "9")));
  const semana = ts.filter((t: any) => t.prazo && t.prazo > hj && t.prazo <= sem).sort((a: any, b: any) => String(a.prazo).localeCompare(String(b.prazo)));
  const lado = (t: any) => t.hora ? t.hora : !t.prazo ? "—" : t.prazo < hj ? "Atrasada" : t.prazo === hj ? "Hoje" : DS[new Date(t.prazo + "T12:00:00").getDay()];
  const Linha = ({ t }: { t: any }) => (
    <button type="button" className="mv-linha" onClick={completo}>
      <span className="mv-l1"><strong>{semEx(t.titulo)}</strong><span className="muted">{[t.obraId && X.S.obras[t.obraId] ? nomeCurtoObra(X.S.obras[t.obraId]) : "", t.responsavel ? primeiro(t.responsavel) : ""].filter(Boolean).join(" · ")}</span></span>
      <span className={cx("mv-lado", (lado(t) === "Atrasada" || t.cronoInicio) && "warn")}>{t.cronoInicio ? "⏱ a contar" : lado(t)}</span>
    </button>
  );
  return (
    <div className="wrap mv">
      <section className="card mv-card"><h3>Hoje</h3>{hoje.length ? hoje.map((t: any) => <Linha key={t.id} t={t} />) : <div className="muted">Nada para hoje.</div>}</section>
      <section className="card mv-card"><h3>Esta semana</h3>{semana.length ? semana.map((t: any) => <Linha key={t.id} t={t} />) : <div className="muted">Nada marcado para esta semana.</div>}</section>
      <Completo onClick={completo} txt="Quadro de tarefas e nova tarefa" />
    </div>
  );
}

// ---------- Equipas · Planeamento ----------
export function PlaneamentoMovel({ X, completo }: { X: any; completo: () => void }) {
  const f = useFiltroObra();
  const hj = X.today();
  const seg = X.addDays(hj, -((new Date(hj + "T12:00:00").getDay() + 6) % 7));
  const dias = [0, 1, 2, 3, 4].map((i) => X.addDays(seg, i));
  const [dia, setDia] = useState<string>(dias.includes(hj) ? hj : dias[0]);
  const conf = conflitosPessoas(X);
  const nome = (id: string) => primeiro((X.S.trabalhadores[id] || {}).nome || "?");
  const eqNome = (id: string) => semEx((X.S.equipas[id] || {}).nome || "");
  const equipasDaPessoa = (t: string) => X.list("equipas").filter((e: any) => (e.membros || []).includes(t)).map((e: any) => eqNome(e.id));
  const c0 = conf[0];
  const ed = X.can("plan", 2);
  const obras = obrasFiltro(X).filter((o: any) => !f || o.id === f);
  const planos = X.planosDia(dia);
  const dt = new Date(dia + "T12:00:00");
  return (
    <div className="wrap mv">
      {c0 ? (
        <section className="atencao-card mv-conf" aria-label="Pessoa em duas obras à mesma hora">
          <span className="mv-eyebrow">{dataCurta(X, c0.data)} · {c0.a.entrada || ""}</span>
          <strong>{(() => { const eqs = equipasDaPessoa(c0.pessoa); const n = semEx((X.S.trabalhadores[c0.pessoa] || {}).nome || "Uma pessoa"); return eqs.length > 1 ? `${n} está na ${eqs[0]} e na ${eqs[1]}, marcadas em duas obras à mesma hora` : `${n} está marcado em ${nomeCurtoObra(X.S.obras[c0.a.obraId])} e em ${nomeCurtoObra(X.S.obras[c0.b.obraId])} à mesma hora`; })()}</strong>
          {conf.length > 1 ? <span className="mv-mais">e mais {conf.length - 1}</span> : null}
          {ed ? <button type="button" className="btn" data-act="editPlano" data-id={c0.b.id} onClick={() => setDia(c0.data)}>Resolver</button> : null}
        </section>
      ) : null}
      <div className="mv-dias" role="tablist" aria-label="Dia">
        {dias.map((d) => {
          const x = new Date(d + "T12:00:00");
          return (
            <button key={d} type="button" role="tab" aria-selected={d === dia} className={cx("mv-dia", d === dia && "on")} onClick={() => setDia(d)}>
              <span>{DS[x.getDay()]}</span><strong>{x.getDate()}</strong>
              {conf.some((c) => c.data === d) ? <i className="mv-ponto" aria-label="conflito" /> : null}
            </button>
          );
        })}
      </div>
      <section className="card mv-card">
        <h3>{["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][dt.getDay()]}, {dt.getDate()} · quem vai para onde</h3>
        {obras.map((o: any) => {
          const ps = planos.filter((p: any) => p.obraId === o.id);
          const pessoas: string[] = [];
          ps.forEach((p: any) => (p.trabalhadores || []).forEach((t: string) => !pessoas.includes(t) && pessoas.push(t)));
          const eqs = ps.map((p: any) => p.equipaId).filter(Boolean);
          const sub = !ps.length ? "Ninguém marcado" : eqs.length ? eqs.map(eqNome).join(" e ") + " · " + pessoas.length + " pessoas" : "Pessoa a pessoa · sem equipa";
          return (
            <button key={o.id} type="button" className="mv-quem" disabled={!ed} {...(ps.length ? { "data-act": "editPlano", "data-id": ps[0].id } : { "data-act": "newPlano", "data-d": dia, "data-ob": o.id })}>
              <span className="mv-l1"><strong>{nomeCurtoObra(o)}</strong><span className="muted">{sub}</span></span>
              <span className="mv-lado">{ps.length ? ps[0].entrada || "" : "—"}</span>
              {pessoas.length ? <span className="mv-chips">{pessoas.map((t) => <span key={t} className={cx("mv-chip", conf.some((c) => c.pessoa === t && c.data === dia) && "warn")}>{nome(t)}</span>)}</span> : null}
            </button>
          );
        })}
      </section>
      {ed ? <button type="button" className="btn primary mv-grande" data-act="newPlano" data-d={dia} data-ob={f || ""}>+ Marcar equipa ou pessoa</button> : null}
      <Completo onClick={completo} txt="Planeamento da semana completo" />
    </div>
  );
}

// ---------- Gestão · Faturação ----------
export function FaturacaoMovel({ X, completo }: { X: any; completo: () => void }) {
  useLegacy();
  const f = useFiltroObra();
  const hj = X.today();
  const autos = X.list("autos").filter((a: any) => !f || a.obraId === f);
  const abertos = autos.filter((a: any) => X.CERT.includes(a.estado) && !a.recebido);
  const venc = (a: any) => a.prevReceb || X.addDays(a.dataAprov || a.data || hj, 30);
  const aReceber = abertos.reduce((s: number, a: any) => s + X.fatRow(a).receber, 0);
  const vencido = abertos.filter((a: any) => venc(a) < hj).reduce((s: number, a: any) => s + X.fatRow(a).receber, 0);
  const prontos = autos.filter((a: any) => a.estado === "aprovado" && X.autoTemAprovacao(a));
  const ultimas = autos.filter((a: any) => a.estado === "faturado" || a.faturaNum).sort((a: any, b: any) => String(b.faturaData || b.exportadoEm || "").localeCompare(String(a.faturaData || a.exportadoEm || ""))).slice(0, 5);
  const ed = X.can("fat", 2);
  const p0 = prontos[0];
  return (
    <div className="wrap mv">
      <div className="mv-kpis">
        <div className="mv-kpi"><div className="kl">A receber</div><div className="kv">{X.eur(aReceber)}</div></div>
        <div className="mv-kpi"><div className="kl">Vencido</div><div className={cx("kv", vencido > 0 && "warn")}>{X.eur(vencido)}</div></div>
      </div>
      {p0 ? (
        <section className="atencao-card" aria-label="Pronto a faturar">
          <span className="mv-eyebrow">Pronto a faturar{prontos.length > 1 ? " · " + prontos.length + " autos" : ""}</span>
          <strong>Auto n.º {p0.numero} aprovado · {nomeCurtoObra(X.S.obras[p0.obraId])}</strong>
          {ed ? <button type="button" className="btn" data-act="fatEmit" data-id={p0.id}>Emitir fatura</button> : null}
        </section>
      ) : null}
      <section className="card mv-card">
        <h3>Últimas faturas</h3>
        {ultimas.length ? ultimas.map((a: any) => {
          const r = X.fatRow(a);
          return (
            <div key={a.id} className="mv-linha estatica">
              <span className="mv-l1"><strong>{a.faturaNum || "Auto n.º " + a.numero} · {nomeCurtoObra(r.ob)}</strong><span className="muted">Auto n.º {a.numero} · {a.recebido ? "paga" : "vence " + dm(venc(a))}</span></span>
              <span className="mv-lado forte">{X.eur(r.total)}</span>
            </div>
          );
        }) : <div className="muted">Ainda não há faturas.</div>}
      </section>
      <Completo onClick={completo} txt="Faturação completa" />
    </div>
  );
}

// ---------- Operações · Documentos (os documentos de cada obra, os mesmos da ficha da obra) ----------
export function Documentos() {
  useLegacy();
  const X = L();
  const f = useFiltroObra();
  if (!X.can("obras")) return <div className="wrap"><div className="empty"><h3>Sem acesso</h3></div></div>;
  // quem tem um papel na obra anexa documentos se a sua ficha de acesso o deixar (revisão de 19/12/2026)
  const pfDoc = X.podeCol ? X.podeCol("documentos", true) : null;
  const ed = pfDoc === null ? X.can("obras", 2) : !!pfDoc;
  const obras = obrasFiltro(X).filter((o: any) => !f || o.id === f);
  return (
    <div className="wrap">
      <div className="phead"><div><div className="eyebrow">Obra</div><h1>Documentos</h1></div></div>
      {!ed ? <p className="muted">Pode consultar os documentos. Só quem tem edição em Documentos nesta obra os pode anexar.</p> : null}
      {obras.map((o: any) => (
        <div key={o.id}>
          {!f ? <h2 className="mv-h2">{nomeCurtoObra(o)}</h2> : null}
          <Peca html={X.cDocs(o, ed)} />
        </div>
      ))}
      {!obras.length ? <div className="card"><div className="cb muted">Não há obras em curso.</div></div> : null}
    </div>
  );
}

// ---------- Gestão · Tesouraria (a de cada obra) ----------
export function TesourariaGeral() {
  useLegacy();
  const X = L();
  const f = useFiltroObra();
  if (!X.can("custos")) return <div className="wrap"><div className="empty"><h3>Sem acesso</h3></div></div>;
  const ob = f ? X.S.obras[f] : null;
  const obras = obrasFiltro(X);
  return (
    <div className="wrap">
      <div className="phead"><div><div className="eyebrow">Gestão</div><h1>Tesouraria{ob ? " · " + nomeCurtoObra(ob) : ""}</h1></div></div>
      {ob ? <Tesouraria X={X} ob={ob} /> : (
        <div className="card mv-card">
          <h3>Escolha a obra</h3>
          {obras.map((o: any) => (
            <button key={o.id} type="button" className="mv-linha" onClick={() => setFiltroObra(o.id)}>
              <span className="mv-l1"><strong>{nomeCurtoObra(o)}</strong><span className="muted">{o.codigo}</span></span><span className="mv-lado">›</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
