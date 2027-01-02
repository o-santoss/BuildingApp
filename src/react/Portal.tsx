import { abrirDesenho } from "./carimboDesenho";
import { escreverLivro, niveisObra, paraMim, perguntas, quemDecide, useLivro } from "./livro";
import { PropostaDono, propostaPorResponder } from "./ObraFases";
import { CartaoPergunta } from "./DesenhosObra";
import { useEffect, useRef, useState } from "react";
import { ProximasReunioes } from "./Agenda";
import Conversa from "./Conversa";
import { L, useLegacy, cx } from "./bridge";

// Área do dono de obra: o que o cliente vê. Telemóvel primeiro (barra em baixo), PT e EN.
// Nunca mostra custos internos, margens, preço do fornecedor, fotografias internas nem a conversa interna.

type Sec = "inicio" | "aprov" | "msgs" | "fotos" | "orcs" | "contas" | "des" | "atas" | "docs";
type Ctx = { X: any; ob: any; cli: any; lang: string; T: (k: string) => string; go: (s: Sec) => void };

const ICON: Record<Sec, string> = {
  inicio: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>',
  aprov: '<path d="M5 12l4 4 10-10"/>',
  msgs: '<path d="M4 5h16v11H8l-4 4z"/>',
  fotos: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l2-2h4l2 2"/>',
  orcs: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  contas: '<rect x="3" y="6" width="18" height="13" rx="1"/><path d="M3 10h18M7 15h4"/>',
  des: '<path d="M3 21l6-18 3 9 3-6 6 15z"/>',
  atas: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  docs: '<path d="M3 6h7l2 2h9v12H3z"/>',
};
const SECS: Sec[] = ["inicio", "aprov", "msgs", "fotos", "orcs", "contas", "des", "atas", "docs"];

function Icon({ s }: { s: Sec }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[s] }} />;
}
function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="card">
      <div className="ch"><h3>{title}</h3>{action}</div>
      {children}
    </div>
  );
}
function Pill({ t, cls }: { t: string; cls?: string }) {
  return <span className={cx("pill", cls)}>{t}</span>;
}
function Thumb({ X, a, alt, h = 120 }: { X: any; a: any; alt?: string; h?: number }) {
  const u = X.isImg(a) ? X.axUrl(a) : "";
  if (u) return <img src={u} alt={alt || ""} loading="lazy" style={{ width: "100%", height: h, objectFit: "cover", borderRadius: 5, display: "block", background: "var(--surface2)" }} />;
  return <div className="muted" style={{ height: h, borderRadius: 5, background: "var(--surface2)", display: "flex", alignItems: "center", justifyContent: "center" }}>{a && a.id ? a.nome || "ficheiro" : "—"}</div>;
}
const prazoTxt = (X: any, d: string, T: Ctx["T"]) => {
  if (!d) return "";
  const n = X.diffDays(X.today(), d);
  return n < 0 ? T("atrasado") : n === 0 ? T("hoje") : `${T("faltam")} ${n} ${T("dias")}`.trim();
};

/* ---------- Início ---------- */
function Inicio({ X, ob, lang, T, go }: Ctx) {
  const c = X.obraCalc(ob);
  const pend = X.pendCli(ob);
  const visto = X.seenGet(ob.id);
  const etp = X.byOb("etapas", ob).sort((a: any, b: any) => String(a.inicio).localeCompare(String(b.inicio)) || X.num(a.ordem) - X.num(b.ordem));
  const prox = etp.find((e: any) => e.estado !== "feita");
  const pa = X.obraParc(ob).filter((p: any) => p.estado !== "paga").sort((a: any, b: any) => String(a.data || "9").localeCompare(String(b.data || "9")))[0];
  const fs = X.fotosOb(ob, 1).slice(0, 6);
  const ata = X.byOb("atas", ob).filter((a: any) => a.partilhada).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)))[0];
  const msg = X.msgsOb(ob, "cliente").filter((m: any) => m.lado === "equipa").pop();
  const av = Math.min(100, Math.max(0, X.blank(ob.avancoFisico) ? c.avanco : X.num(ob.avancoFisico)));
  return (
    <>
      {pend.length ? (
        <div className="card pdec"><div className="cb">
          <h3 style={{ margin: "0 0 4px" }}>{T("decisao")}</h3>
          <p style={{ margin: "0 0 8px" }}><strong>{pend.length}</strong> {T("itensDec")}</p>
          <p className="muted" style={{ margin: "0 0 10px" }}>{T("maisUrg")}: {T("t_" + pend[0].t)} · {pend[0].tit}{pend[0].prazo ? " · " + T("prazoDec") + " " + X.fdate(pend[0].prazo) : ""}</p>
          <button type="button" className="btn primary big" onClick={() => go("aprov")}>{T("verTudo")}</button>
        </div></div>
      ) : null}
      {visto.conclusao && ob.conclusao && visto.conclusao !== ob.conclusao ? (
        <div className="note">{T("prazoMudou")}: {X.fdate(ob.conclusao)} ({T("antes")} {X.fdate(visto.conclusao)}).</div>
      ) : null}
      {/* esboços de 15/12/2026: primeiro os avisos, depois as fotografias, para o dono de obra ver a obra a avançar */}
      {!fs.length && ["proposta", "contacto"].includes(ob.estado) ? null : <Card title={T("fotosRec")} action={fs.length ? <button type="button" className="btn sm" onClick={() => go("fotos")}>{T("verTudo")}</button> : null}>
        {fs.length ? (
          <div className="cb pfotos">
            {fs.map((f: any) => (
              <button key={f.id} type="button" className="pf" onClick={() => X.openAnexo(f.anexo)}>
                <Thumb X={X} a={f.anexo} alt={f.legenda} h={110} /><span>{X.fdate(f.data)}</span>
              </button>
            ))}
          </div>
        ) : <div className="cb muted">{T("semFotos")}</div>}
      </Card>}
      <div className="card"><div className="cb">
        <div className="eyebrow">{ob.codigo}</div>
        <h2 style={{ margin: "2px 0 6px" }}>{X.txL(ob, "designacao", lang)}</h2>
        <Pill t={lang === "en" ? X.ESTADOS_EN[ob.estado] : X.ESTADOS[ob.estado]} cls={X.ECLS[ob.estado] || ""} />
        <div className="bar" style={{ marginTop: 10, height: 10 }}><i style={{ width: av.toFixed(0) + "%" }} /></div>
        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{X.nf(av, 0)} % {T("avanco")}</div>
      </div></div>
      <div className="pcols">
        <Card title={T("proxEtapa")}><div className="cb">
          {prox ? <><strong>{prox.nome}</strong><div className="muted">{X.fdate(prox.inicio)}{prox.fim ? " – " + X.fdate(prox.fim) : ""}</div></> : <span className="muted">{T("nada")}</span>}
          <div style={{ marginTop: 8 }}>{T("conclusao")}: <strong>{ob.conclusao ? X.fdate(ob.conclusao) : "—"}</strong></div>
        </div></Card>
        <Card title={T("proxPag")}><div className="cb">
          {pa ? <><div className="kv">{X.eur(X.parcValor(pa, ob) * (1 + X.obraIva(ob) / 100))}</div><div className="muted">{X.txL(pa, "desc", lang)} · {X.fdate(pa.data)}</div></> : <span className="muted">{T("semPag")}</span>}
        </div></Card>
      </div>
      <div className="pcols">
        <Card title={T("ultAta")}><div className="cb">
          {ata ? <><strong>{ata.titulo || X.fdate(ata.data)}</strong><div className="muted">{X.fdate(ata.data)}</div><p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{String(ata.decisoes || "").slice(0, 240)}</p></> : <span className="muted">{T("nada")}</span>}
        </div></Card>
        <Card title={T("ultMsg")} action={<button type="button" className="btn sm" onClick={() => go("msgs")}>{T("msgs")}</button>}><div className="cb">
          {msg ? <><strong>{msg.autor || "Equipa"}</strong> <span className="muted">{X.fdt(msg.em)}</span><p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{String(msg.texto || "").slice(0, 240)}</p></> : <span className="muted">{T("nada")}</span>}
        </div></Card>
      </div>
      <ProximasReunioes X={X} obraId={ob.id} titulo={lang === "en" ? "Upcoming meetings" : "Próximas reuniões"} />
    </>
  );
}

/* ---------- Aprovações ---------- */
// Fichas técnicas que cabe ao dono de obra aprovar (quando a obra o põe em "Quem aprova materiais")
function FichasDono({ X, ob, lang }: { X: any; ob: any; lang: string }) {
  const fs = X.list("fichas").filter((f: any) => f.obraId === ob.id && ["proposta", "validada"].includes(f.estado || "proposta") && quemDecide(ob, f) === "cliente");
  if (!fs.length) return null;
  const en = lang === "en";
  const decidir = async (f: any, d: "aprovar" | "rejeitar") => {
    try {
      if (X.mode === "cloud") {
        const r = await X.sb.rpc("decidir_ficha", { p_empresa: X.empId, p_id: f.id, p_decisao: d, p_nota: null });
        if (r.error) throw r.error;
        X.S.fichas[f.id] = { ...f, estado: r.data.estado };
      } else {
        X.put("fichas", f.id, { ...f, estado: d === "rejeitar" ? "rejeitada" : "aprovada" });
        await escreverLivro(X, { obra_id: ob.id, tipo: d === "rejeitar" ? "material_rejeitado" : "material_aprovado", ref: f.id, para_papeis: niveisObra(ob), dados: { ficha: f.nome } });
      }
      X.render(); X.toast(en ? "Decision recorded." : "Decisão registada.");
    } catch (e: any) { X.toast((e && e.message) || "Erro"); }
  };
  return (
    <>
      {fs.map((f: any) => (
        <div key={f.id} className="card" data-item="ficha"><div className="cb">
          <Pill t={en ? "Material" : "Material"} cls="warn" />
          <h3 style={{ margin: "8px 0 2px" }}>{f.nome}</h3>
          <p className="muted" style={{ margin: "0 0 6px" }}>{[f.marca, f.modelo, f.cor, f.ondeUsada].filter(Boolean).join(" · ")}</p>
          <div className="pacts">
            {f.anexo && f.anexo.id ? <button type="button" className="btn big" onClick={() => X.openAnexo(f.anexo)}>{en ? "Data sheet" : "Ficha técnica"}</button> : null}
            <button type="button" className="btn primary big" onClick={() => decidir(f, "aprovar")}>{en ? "Approve" : "Aprovar"}</button>
            <button type="button" className="btn big" onClick={() => decidir(f, "rejeitar")}>{en ? "Reject" : "Rejeitar"}</button>
          </div>
        </div></div>
      ))}
    </>
  );
}
function PerguntasDono({ X, ob, lang }: { X: any; ob: any; lang: string }) {
  const lv = useLivro(X);
  const ps = perguntas(lv).filter(({ p, r }) => p.obra_id === ob.id && !r && paraMim(X, p));
  if (!ps.length) return null;
  return (
    <div className="card"><div className="ch"><h3>{lang === "en" ? "Questions for you" : "Perguntas para si"}</h3></div><div className="cb">
      {ps.map(({ p, r }) => <CartaoPergunta key={p.id} X={X} p={p} r={r} />)}
    </div></div>
  );
}
function Aprovacoes({ X, ob, lang, T, openItem }: Ctx & { openItem: (t: string, id: string) => void }) {
  const ps = X.pendCli(ob);
  const extra = <><PropostaDono X={X} ob={ob} lang={lang} /><PerguntasDono X={X} ob={ob} lang={lang} /><FichasDono X={X} ob={ob} lang={lang} /></>;
  if (!ps.length) return <><h2 className="ptit">{T("aprov")}</h2>{extra}<Card title={T("aprov")}><div className="cb muted">{T("semAprov")}</div></Card></>;
  return (
    <>
      <h2 className="ptit">{T("aprov")}</h2>
      {extra}
      {ps.map((x: any) => (
        <div key={x.t + x.id} className="card" data-item={x.t}><div className="cb">
          <div className="toolbar" style={{ justifyContent: "space-between" }}>
            <Pill t={T("t_" + x.t)} cls="warn" />
            <span className="muted" style={{ fontSize: 12 }}>{x.prazo ? `${T("prazoDec")} ${X.fdate(x.prazo)} · ${prazoTxt(X, x.prazo, T)}` : ""}</span>
          </div>
          <h3 style={{ margin: "8px 0 2px" }}>{x.tit}</h3>
          {x.desc ? <p className="muted" style={{ margin: "0 0 6px", whiteSpace: "pre-wrap" }}>{x.desc}</p> : null}
          {x.val != null ? (
            <>
              <div className="kv" style={{ fontSize: 19 }}>{x.valMax != null && x.valMax !== x.val ? X.eur(x.val) + " – " + X.eur(x.valMax) : X.eur(x.val)}</div>
              <div className="muted" style={{ fontSize: 11.5 }}>{T("comIva")}</div>
            </>
          ) : null}
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{T("enviadoPor")}: {x.por}</div>
          <div className="pacts">
            {x.t === "pedido" || x.t === "escolha" ? (
              <button type="button" className="btn primary big" data-k="ver" onClick={() => openItem(x.t, x.id)}>{T("verEsc")}</button>
            ) : (
              <>
                <button type="button" className="btn primary big" data-k="aprovar" onClick={() => X.pAprovar(x.t, x.id)}>{T("aprovar")}</button>
                {x.t === "auto" ? <button type="button" className="btn big" onClick={() => X.ACT.editAuto({ ob: ob.id, id: x.id })}>{X.tl("pt", "verMed")}</button> : null}
                <button type="button" className="btn big" data-k="rejeitar" onClick={() => X.pRejeitar(x.t, x.id)}>{T("rejeitar")}</button>
              </>
            )}
            <button type="button" className="btn big" data-k="info" onClick={() => X.pInfo(x.t, x.id)}>{T("maisInfo")}</button>
          </div>
        </div></div>
      ))}
    </>
  );
}

/* ---------- Mensagens ---------- */
function Mensagens({ X, ob, T }: Ctx) {
  return (
    <>
      <h2 className="ptit">{T("msgs")}</h2>
      <Conversa X={X} ob={ob} lado="cliente" canal="cliente" T={T as any} ed={true} />
    </>
  );
}

/* ---------- Fotografias ---------- */
function Fotografias({ X, ob, T }: Ctx) {
  const [zona, setZona] = useState("");
  const all = X.fotosOb(ob, 1);
  if (!all.length) return <Card title={T("fotos")}><div className="cb muted">{T("semFotos")}</div></Card>;
  const zonas: string[] = Array.from(new Set<string>(all.map((f: any) => f.zona).filter(Boolean))).sort();
  const fs = all.filter((f: any) => !zona || f.zona === zona);
  const sem: Record<string, any[]> = {};
  fs.forEach((f: any) => { const k = X.seg(f.data || X.today()); (sem[k] = sem[k] || []).push(f); });
  const zf = zona ? all.filter((f: any) => f.zona === zona).sort((a: any, b: any) => String(a.data).localeCompare(String(b.data))) : [];
  return (
    <>
      <h2 className="ptit">{T("fotos")}</h2>
      <div className="toolbar" style={{ marginBottom: 10 }}>
        <select aria-label={T("zona")} value={zona} onChange={(e) => setZona(e.target.value)} style={{ width: "auto" }}>
          <option value="">{T("todas")}</option>
          {zonas.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
      </div>
      {zf.length > 1 ? (
        <Card title={T("antesDepois") + " · " + zona}>
          <div className="cb pad">
            {[zf[0], zf[zf.length - 1]].map((f: any) => (
              <div key={f.id}><Thumb X={X} a={f.anexo} alt={f.legenda} h={200} /><div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{X.fdate(f.data)}</div></div>
            ))}
          </div>
        </Card>
      ) : null}
      {Object.keys(sem).sort().reverse().map((k) => (
        <Card key={k} title={T("semana") + " " + X.fdate(k)} action={<button type="button" className="btn sm" onClick={() => X.ACT.fotoZip({ ob: ob.id, w: k, z: zona })}>{T("descSemana")}</button>}>
          <div className="cb pfotos">
            {sem[k].map((f: any) => (
              <div key={f.id} className="pfi">
                <button type="button" className="pf" onClick={() => X.openAnexo(f.anexo)}><Thumb X={X} a={f.anexo} alt={f.legenda} h={130} /></button>
                <div style={{ fontSize: 12, marginTop: 4 }}>{f.legenda || ""}</div>
                <div className="muted" style={{ fontSize: 11 }}>{X.fdate(f.data)}{f.zona ? " · " + f.zona : ""}</div>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </>
  );
}

/* ---------- Orçamentos ---------- */
function Orcamentos({ X, ob, T, pedId, setPedId }: Ctx & { pedId: string; setPedId: (s: string) => void }) {
  const [arquivo, setArquivo] = useState(false);
  const iva = (x: any) => X.prpIva(x);
  const total = (x: any) => X.prpCli(x, ob) * (1 + iva(x) / 100);
  const p = pedId && X.S.pedidos[pedId] && X.S.pedidos[pedId].obraId === ob.id ? X.S.pedidos[pedId] : null;
  if (p) {
    const snap = p.snap && p.snap.props ? p.snap : null;
    const rows = (snap ? snap.props : X.propsPed(p).map((x: any) => ({ id: x.id, fornecedor: x.fornecedor, total: total(x), entrega: x.prazoEntrega || "", validade: x.validade || "", inclui: x.inclui || "", exclui: x.exclui || "", estado: x.estado })))
      .map((x: any) => ({ ...x, estado: (X.S.propostas[x.id] || {}).estado || x.estado }));
    const aberto = p.estado === "decidir";
    const arq = rows.filter((x: any) => x.estado === "nao-escolhido" || x.estado === "rejeitado");
    const shown = arquivo ? rows : aberto ? rows.filter((x: any) => x.estado === "decidir") : rows.filter((x: any) => x.estado === "aprovado");
    const est = (e: string) => (e === "aprovado" ? T("escolhido") : e === "rejeitado" ? T("rejeitado") : T("naoEscolhido"));
    return (
      <>
        <div style={{ marginBottom: 8 }}><button type="button" className="btn link" onClick={() => { setPedId(""); setArquivo(false); }}>← {T("orcs")}</button></div>
        <div className="card"><div className="cb">
          <div className="eyebrow">{p.zona || ""}</div>
          <h2 style={{ margin: "2px 0" }}>{p.nome}</h2>
          {aberto ? <div className="muted">{T("prazoDec")} {X.fdate(p.prazoDecisao)} · {prazoTxt(X, p.prazoDecisao, T)}</div>
            : <div className="muted">{T("decididoEm")} {X.fdt(p.decididoEm)} {T("por")} {p.decididoPor || ""}</div>}
          {p.notas ? <p style={{ whiteSpace: "pre-wrap" }}>{p.notas}</p> : null}
        </div></div>
        {snap && snap.resumo ? <Card title={T("resumoIA")}><div className="cb" style={{ whiteSpace: "pre-wrap" }}>{snap.resumo}</div></Card> : null}
        {snap && snap.recom ? <Card title={T("recom")}><div className="cb" style={{ whiteSpace: "pre-wrap" }}>{snap.recom}</div></Card> : null}
        <div className="pprops">
          {shown.map((x: any) => {
            const cur = X.S.propostas[x.id] || {};
            return (
              <div key={x.id} className={cx("pprop", x.estado === "aprovado" && "ok")} data-fornecedor={x.fornecedor}>
                <div className="toolbar" style={{ justifyContent: "space-between" }}>
                  <strong>{x.fornecedor}</strong>
                  {x.estado !== "decidir" ? <Pill t={est(x.estado)} cls={x.estado === "aprovado" ? "ok" : ""} /> : null}
                </div>
                <div className="kv" style={{ fontSize: 20, margin: "4px 0" }}>{X.eur(x.total)}</div>
                <div className="muted" style={{ fontSize: 11.5, marginBottom: 6 }}>{T("precoIva")}</div>
                {x.entrega ? <div><span className="muted">{T("entrega")}:</span> {x.entrega}</div> : null}
                {x.validade ? <div><span className="muted">{T("validade")}:</span> {X.fdate(x.validade)}</div> : null}
                {x.inclui ? <div style={{ marginTop: 4 }}><span className="muted">{T("inclui")}:</span> {x.inclui}</div> : null}
                {x.exclui ? <div><span className="muted">{T("exclui")}:</span> {x.exclui}</div> : null}
                <div className="pacts">
                  {aberto && x.estado === "decidir" ? <button type="button" className="btn primary big" data-k="escolher" onClick={() => X.pEscolher(x.id)}>{T("escolher")}</button> : null}
                  {ob.portalOrcOriginal && cur.anexo && cur.anexo.id ? <button type="button" className="btn big" onClick={() => X.openAnexo(cur.anexo)}>{T("verOrig")}</button> : null}
                </div>
              </div>
            );
          })}
        </div>
        <div className="pacts" style={{ marginTop: 10 }}>
          {aberto ? <>
            <button type="button" className="btn big" onClick={() => X.pInfo("pedido", p.id)}>{T("maisInfo")}</button>
            <button type="button" className="btn big" onClick={() => X.pRejeitar("pedido", p.id)}>{T("rejTodos")}</button>
          </> : null}
          {!aberto && arq.length ? <button type="button" className="btn big" data-k="arquivo" onClick={() => setArquivo(!arquivo)}>{arquivo ? T("aprovados") : T("verArquivo") + " (" + arq.length + ")"}</button> : null}
        </div>
      </>
    );
  }
  const ps = X.byOb("pedidos", ob).filter((q: any) => q.estado !== "preparacao");
  const dec = ps.filter((q: any) => q.estado === "decidir");
  const ap = ps.filter((q: any) => q.estado !== "decidir");
  const apv = X.list("propostas").filter((x: any) => x.estado === "aprovado" && ap.some((q: any) => q.id === x.pedidoId));
  const Row = ({ q }: { q: any }) => {
    const a = X.propsPed(q).find((x: any) => x.estado === "aprovado");
    return (
      <button type="button" className="prow" data-ped={q.id} onClick={() => setPedId(q.id)}>
        <span><strong>{q.nome}</strong><span className="muted" style={{ display: "block", fontSize: 12 }}>{q.zona ? q.zona + " · " : ""}{q.estado === "decidir" ? T("prazoDec") + " " + X.fdate(q.prazoDecisao) : q.estado === "rejeitado" ? T("rejeitado") : a ? a.fornecedor : ""}</span></span>
        <span className="r">{a ? X.eur(total(a)) : q.estado === "decidir" ? <Pill t={T("paraDecidir")} cls="warn" /> : <Pill t={T("rejeitado")} cls="bad" />}</span>
      </button>
    );
  };
  return (
    <>
      <h2 className="ptit">{T("orcs")}</h2>
      <Card title={T("paraDecidir")}>{dec.length ? <div className="cb">{dec.map((q: any) => <Row key={q.id} q={q} />)}</div> : <div className="cb muted">{T("semPed")}</div>}</Card>
      <Card title={T("aprovados")}>
        {ap.length ? <>
          <div className="cb">{ap.map((q: any) => <Row key={q.id} q={q} />)}</div>
          <div className="cb" style={{ borderTop: "1px solid var(--line)" }}><strong>{T("totalAprov")}: {X.eur(apv.reduce((s: number, x: any) => s + total(x), 0))}</strong> <span className="muted">({T("comIva")})</span></div>
        </> : <div className="cb muted">{T("semAprovados")}</div>}
      </Card>
    </>
  );
}

/* ---------- Contas ---------- */
function Contas({ X, ob, lang, T }: Ctx) {
  const c = X.obraCalc(ob), f = 1 + X.obraIva(ob) / 100;
  const ts = X.obraTma(ob).filter((t: any) => t.estado === "aprovado").reduce((s: number, t: any) => s + X.num(t.valor), 0);
  const adj = X.num(ob.valorAdjudicado) || Math.max(0, c.adjud - ts), tot = (adj + ts) * f;
  const pago = X.obraParc(ob).filter((p: any) => p.estado === "paga").reduce((s: number, p: any) => s + X.parcValor(p, ob), 0) * f
    + X.obraAutos(ob).filter((a: any) => X.CERT.includes(a.estado) && a.recebido).reduce((s: number, a: any) => s + X.autoValor(a, X.obraOrc(ob)) * (1 - X.num(a.retencaoPct) / 100), 0) * f;
  const fat = [
    ...X.obraAutos(ob).filter((a: any) => a.faturaNum).map((a: any) => ({ n: a.faturaNum, d: a.faturaData, v: X.autoValor(a, X.obraOrc(ob)) * f, ax: a.faturaAnexo, id: "a" + a.id })),
    ...X.obraParc(ob).filter((p: any) => p.faturaNum).map((p: any) => ({ n: p.faturaNum, d: p.faturaData || p.data, v: X.parcValor(p, ob) * f, ax: p.faturaAnexo, id: "p" + p.id })),
  ].sort((a, b) => String(b.d).localeCompare(String(a.d)));
  const ast: Record<string, [string, string]> = { enviado: ["Para aprovar", "To approve"], aprovado: ["Aprovado", "Approved"], faturado: ["Faturado", "Invoiced"], devolvido: ["Devolvido", "Returned"] };
  const pst = (p: any) => p.estado === "paga" ? <Pill t={X.tl(lang, "paga")} cls="ok" /> : p.data && p.data < X.today() ? <Pill t={X.tl(lang, "atrasada")} cls="bad" /> : p.estado === "faturada" ? <Pill t={X.tl(lang, "faturada")} cls="acc" /> : <Pill t={X.tl(lang, "prevista")} />;
  const au = X.obraAutos(ob).filter((a: any) => a.estado !== "rascunho");
  const K = ({ l, v, s, cls }: { l: string; v: string; s?: string; cls?: string }) => <div className={cx("kpi", cls)}><div className="kl">{l}</div><div className="kv">{v}</div><div className="ks">{s || ""}</div></div>;
  return (
    <>
      <h2 className="ptit">{T("contas")}</h2>
      <div className="kpis">
        <K l={T("adjud")} v={X.eur(adj * f)} s={T("comIva")} />
        <K l={T("tmaAprov")} v={X.eur(ts * f)} />
        <K l={T("total")} v={X.eur(tot)} cls="hl" />
        <K l={T("pago")} v={X.eur(pago)} cls="ok" />
        <K l={T("falta")} v={X.eur(Math.max(0, tot - pago))} />
      </div>
      {X.obraParc(ob).length ? <Card title={T("plano")}><div className="tw"><table><tbody>
        {X.obraParc(ob).map((p: any) => <tr key={p.id}><td>{X.txL(p, "desc", lang)}</td><td>{X.fdate(p.data)}</td><td className="r">{X.eur(X.parcValor(p, ob) * f)}</td><td>{pst(p)}</td></tr>)}
      </tbody></table></div></Card> : null}
      {au.length ? <Card title={T("autos")}><div className="tw"><table><tbody>
        {au.map((a: any) => <tr key={a.id}><td className="mono">{a.numero}</td><td>{X.fdate(a.de)} – {X.fdate(a.ate)}</td><td className="r">{X.eur(X.autoValor(a, X.obraOrc(ob)) * f)}</td>
          <td>{ast[a.estado] ? <Pill t={ast[a.estado][lang === "en" ? 1 : 0]} cls={a.estado === "enviado" ? "warn" : X.CERT.includes(a.estado) ? "ok" : ""} /> : null}</td>
          <td className="r"><button type="button" className="btn sm" onClick={() => X.ACT.editAuto({ ob: ob.id, id: a.id })}>{X.tl(lang, "verMed")}</button></td></tr>)}
      </tbody></table></div></Card> : null}
      <Card title={T("faturas")}>{fat.length ? <div className="tw"><table><tbody>
        {fat.map((x) => <tr key={x.id}><td className="mono">{x.n}</td><td>{X.fdate(x.d)}</td><td className="r">{X.eur(x.v)}</td><td className="r">{x.ax && x.ax.id ? <button type="button" className="btn sm" onClick={() => X.openAnexo(x.ax)}>PDF</button> : null}</td></tr>)}
      </tbody></table></div> : <div className="cb muted">{T("semFat")}</div>}</Card>
      {tot - pago > 0.005 && (fat.length || au.length || X.obraParc(ob).length) ? <div className="pacts"><button type="button" className="btn big primary" onClick={() => X.ACT.pedido({ ob: ob.id })}>{T("pedPag")}</button></div> : <div className="note">{lang === "en" ? "No payments pending." : "Sem pagamentos pendentes."}</div>}
    </>
  );
}

/* ---------- Desenhos ---------- */
function Desenhos({ X, ob, T, lang }: Ctx) {
  const ds = X.byOb("desenhos", ob).filter((d: any) => d.estado === "aprovado");
  const v = X.seenGet(ob.id);
  const novos = v.des ? ds.filter((d: any) => !v.des.includes(d.id)) : [];
  if (!ds.length) return <Card title={T("des")}><div className="cb muted">{T("semDes")}</div></Card>;
  return (
    <>
      <h2 className="ptit">{T("des")}</h2>
      {novos.length ? <div className="note">{T("revNova")}: {novos.map((d: any) => d.numero + " " + T("rev") + " " + (d.revisao || "0")).join(", ")}</div> : null}
      {X.DES_FASES.map(([k]: [string]) => {
        const fs = ds.filter((d: any) => (d.fase || "exe") === k).sort((a: any, b: any) => String(a.numero).localeCompare(String(b.numero), "pt", { numeric: true }));
        return fs.length ? (
          <Card key={k} title={T("fase_" + k)}><div className="cb">
            {fs.map((d: any) => (
              <div key={d.id} className="prow" style={{ cursor: "default" }}>
                <span><strong className="mono">{d.numero}</strong> {d.titulo || ""}<span className="muted" style={{ display: "block", fontSize: 12 }}>{T("rev")} {d.revisao || "0"} · {X.fdate(d.data)}{novos.includes(d) ? " · Novo" : ""}</span></span>
                <span className="pacts" style={{ margin: 0 }}>
                  {d.anexo && d.anexo.id ? <button type="button" className="btn sm" onClick={() => abrirDesenho(X, d, lang === "en")}>{T("ver")}</button> : null}
                  <button type="button" className="btn sm" onClick={() => X.pInfo("desenho", d.id)}>{T("comentar")}</button>
                </span>
              </div>
            ))}
          </div></Card>
        ) : null;
      })}
    </>
  );
}

/* ---------- Atas e prazo ---------- */
function Atas({ X, ob, lang, T }: Ctx) {
  const as = X.byOb("atas", ob).filter((a: any) => a.partilhada).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const et = X.byOb("etapas", ob).sort((a: any, b: any) => String(a.inicio).localeCompare(String(b.inicio)) || X.num(a.ordem) - X.num(b.ordem));
  const pz = X.byOb("prazos", ob).filter((z: any) => z.estado === "aprovado" || z.estado === "informado").sort((a: any, b: any) => String(b.em).localeCompare(String(a.em)));
  const est: Record<string, [string, string]> = { "por-fazer": [T("porFazer"), ""], "em-curso": [T("emCurso"), "acc"], feita: [T("feita"), "ok"] };
  return (
    <>
      <h2 className="ptit">{T("atas")}</h2>
      <div className="kpis"><div className="kpi hl"><div className="kl">{T("conclusao")}</div><div className="kv">{ob.conclusao ? X.fdate(ob.conclusao) : "—"}</div><div className="ks"></div></div></div>
      <Card title={T("calendario")}>{et.length ? <div className="tw"><table>
        <thead><tr><th></th><th>{T("inicioL")}</th><th>{T("fim")}</th><th></th></tr></thead>
        <tbody>{et.map((e: any) => { const s = est[e.estado] || est["por-fazer"]; return <tr key={e.id}><td>{e.nome}</td><td>{X.fdate(e.inicio)}</td><td>{X.fdate(e.fim)}</td><td><Pill t={s[0]} cls={s[1]} /></td></tr>; })}</tbody>
      </table></div> : <div className="cb muted">{T("nada")}</div>}</Card>
      {pz.length ? <Card title={T("historicoPrazo")}><div className="tw"><table><tbody>
        {pz.map((z: any) => <tr key={z.id}><td>{X.fdate((z.em || "").slice(0, 10))}</td><td>{X.fdate(z.anterior)} → <strong>{X.fdate(z.novaData)}</strong></td><td>{z.motivo || ""}</td></tr>)}
      </tbody></table></div></Card> : null}
      <Card title={T("reunioes")}>{as.length ? as.map((a: any) => (
        <div key={a.id} className="cb" style={{ borderBottom: "1px solid var(--line)" }}>
          <div className="toolbar" style={{ justifyContent: "space-between" }}><strong>{a.titulo || ""} · {X.fdate(a.data)}</strong><button type="button" className="btn sm" onClick={() => X.ataPdf(a.id, lang)}>PDF</button></div>
          {a.participantes ? <div className="muted" style={{ fontSize: 12 }}>{T("partic")}: {a.participantes}</div> : null}
          {a.decisoes ? <div style={{ marginTop: 6 }}><span className="muted">{T("decisoes")}:</span><div style={{ whiteSpace: "pre-wrap" }}>{a.decisoes}</div></div> : null}
          {a.tarefas ? <div style={{ marginTop: 6 }}><span className="muted">{T("tarefas")}:</span><div style={{ whiteSpace: "pre-wrap" }}>{a.tarefas}</div></div> : null}
        </div>
      )) : <div className="cb muted">{T("semAtas")}</div>}</Card>
    </>
  );
}

/* ---------- Documentos ---------- */
function Documentos({ X, ob, lang, T }: Ctx) {
  const ds = X.byOb("documentos", ob).filter((d: any) => d.visivel !== false), hj = X.today();
  return (
    <>
      <h2 className="ptit">{T("docs")}</h2>
      {X.PASTAS.map((pa: string) => {
        const fs = ds.filter((d: any) => (d.pasta || "Outros") === pa).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
        return (
          <Card key={pa} title={lang === "en" ? X.PASTAS_EN[pa] : pa}>
            {fs.length ? <div className="cb">{fs.map((d: any) => (
              <div key={d.id} className="prow" style={{ cursor: "default" }}>
                <span><strong>{d.titulo || ""}</strong><span className="muted" style={{ display: "block", fontSize: 12 }}>{T("carregado")} {X.fdate(d.data)}{d.validade ? <> · {T("valida")} <span className={d.validade < hj ? "neg" : ""}>{X.fdate(d.validade)}</span></> : null}</span></span>
                {d.anexo && d.anexo.id ? <button type="button" className="btn sm" onClick={() => X.openAnexo(d.anexo)}>{T("descarregar")}</button> : null}
              </div>
            ))}</div> : <div className="cb muted" style={{ fontSize: 12.5 }}>{T("semDocs")}</div>}
          </Card>
        );
      })}
      {ds.some((d: any) => ["Garantias", "Manual da casa", "Outros"].includes(d.pasta)) ? <div className="pacts"><button type="button" className="btn big primary" data-k="pacote" onClick={() => X.ACT.docsZip({ ob: ob.id })}>{T("pacote")}</button></div> : null}
    </>
  );
}

/* ---------- Área do cliente ---------- */
export default function Portal() {
  useLegacy();
  const X = L();
  const ui = X.ui;
  const [mais, setMais] = useState(false);
  const cls = X.list("clientes").filter((c: any) => c.ativo !== false).sort((a: any, b: any) => a.nome.localeCompare(b.nome, "pt"));
  const cid = X.S.clientes[ui.portalCliente] ? ui.portalCliente : cls[0] && cls[0].id;
  // Dono de obra convidado (auditoria de 19/12/2026): as obras dele são as dos convites que aceitou, mesmo em Proposta
  // e mesmo que a obra ainda não tenha a ficha de cliente associada.
  const convCli = !!(X.membro && X.membro.convidado) && !ui.vistaCli;
  const cli = cid ? X.S.clientes[cid] : convCli ? { id: "", nome: (X.membro && X.membro.nome) || "" } : null;
  const lang: string = ui.portalLang || (cli && cli.idioma === "en" ? "en" : "pt");
  const T = (k: string) => (X.P10[lang] || X.P10.pt)[k] || X.tl(lang, k);
  const obs = cli ? X.list("obras").filter((o: any) => (convCli ? true : o.clienteId === cid && ((ui.vistaCli && o.id === ui.vistaCli.obra) || (o.estado !== "proposta" && o.estado !== "contacto"))) && !o.arquivada && o.estado !== "cancelada").sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo))) : [];
  const ob = obs.find((o: any) => o.id === ui.pObra) || obs[0];
  const sec: Sec = SECS.includes(ui.pSec) ? ui.pSec : "inicio";

  // guardar o que o cliente já viu (prazo e desenhos), para avisar de mudanças na próxima visita
  useEffect(() => {
    if (!ob) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem("lpjcdb-visto-" + ob.id, JSON.stringify({ conclusao: ob.conclusao || "", des: X.byOb("desenhos", ob).filter((d: any) => d.estado === "aprovado").map((d: any) => d.id) }));
      } catch (e) { /* sem armazenamento */ }
    }, 4000);
    return () => clearTimeout(t);
  }, [ob && ob.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pré-visualização pela equipa («Ver como o cliente»): faixa fixa com a saída num clique.
  const faixa = ui.vistaCli ? (
    <div className="vista-cli" role="status">
      <span>Está a ver esta obra como o cliente a vê.</span>
      <button type="button" className="btn sm" data-act="sairVistaCli">Sair da pré-visualização</button>
    </div>
  ) : null;
  if (!cli) return <div className="wrap pwrap">{faixa}<div className="empty"><h3>Sem clientes</h3><p>Ainda não há donos de obra registados.</p></div></div>;

  const go = (s: Sec) => { setMais(false); X.setUi({ pSec: s, pPed: "" }); try { window.scrollTo(0, 0); } catch (e) { /* */ } };
  const openItem = (t: string, id: string) => (t === "pedido" ? X.setUi({ pSec: "orcs", pPed: id }) : X.pEscolhaView(id));
  const setLang = (l: string) => X.setUi({ portalLang: l });

  const top = (
    <div className="ptop">
      <div className="toolbar">
        {convCli ? null : <strong style={{ fontSize: 15 }}>{cli.nome}</strong>}
        <select aria-label="Idioma" value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: "auto" }}>
          <option value="pt">PT</option><option value="en">EN</option>
        </select>
        <button type="button" className="p-balao" aria-label={T("msgs") + (X.naoLidasCli(ob || {}) ? ", " + X.naoLidasCli(ob) : "")} onClick={() => go("msgs")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
          {ob && X.naoLidasCli(ob) ? <b className="badge">{X.naoLidasCli(ob)}</b> : null}
        </button>
      </div>
      {obs.length > 1 ? (
        <select aria-label={T("obra")} className="pobsel" value={ob.id} onChange={(e) => X.setUi({ pObra: e.target.value, pPed: "" })}>
          {obs.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {X.txL(o, "designacao", lang)}</option>)}
        </select>
      ) : null}
    </div>
  );
  if (!ob) return <div className="wrap pwrap" lang={lang}>{faixa}{top}<div className="empty"><h3>{cli.nome}</h3><p>{T("semObra")}</p>{ui.vistaCli ? <p className="muted">O cliente só passa a ver a obra depois de a proposta lhe ser enviada ou de a obra ser adjudicada.</p> : null}</div></div>;

  const cnt: Partial<Record<Sec, number>> = { aprov: X.pendCli(ob).length + (propostaPorResponder(X, ob) ? 1 : 0), msgs: X.naoLidasCli(ob) };
  const ctx: Ctx = { X, ob, cli, lang, T, go };
  // Barra de baixo (telemóvel, esboços de 15/12/2026): A minha obra · Fotos · Pagamentos · Decisões · Mais.
  // As mensagens ficam no balão do canto superior; o resto abre numa coluna de quadrados por cima do Mais.
  const BAR: Sec[] = ["inicio", "fotos", "contas", "aprov"];
  const MAIS = SECS.filter((s) => !BAR.includes(s) && s !== "msgs");
  const NOME_BAR: Partial<Record<Sec, [string, string]>> = { inicio: ["A minha obra", "My project"], fotos: ["Fotos", "Photos"], contas: ["Pagamentos", "Payments"], aprov: ["Decisões", "Decisions"] };
  const Item = ({ s, bar }: { s: Sec; bar?: boolean }) => (
    <button type="button" className={cx("pnav", s === sec && "on")} data-s={s} onClick={() => go(s)}>
      <Icon s={s} /><span>{bar && NOME_BAR[s] ? NOME_BAR[s]![lang === "en" ? 1 : 0] : T(s)}</span>{cnt[s] ? <b className="badge">{cnt[s]}</b> : null}
    </button>
  );
  let body: React.ReactNode;
  switch (sec) {
    case "aprov": body = <Aprovacoes {...ctx} openItem={openItem} />; break;
    case "msgs": body = <Mensagens key={ob.id} {...ctx} />; break;
    case "fotos": body = <Fotografias key={ob.id} {...ctx} />; break;
    case "orcs": body = <Orcamentos {...ctx} pedId={ui.pPed || ""} setPedId={(id) => X.setUi({ pPed: id })} />; break;
    case "contas": body = <Contas {...ctx} />; break;
    case "des": body = <Desenhos {...ctx} />; break;
    case "atas": body = <Atas {...ctx} />; break;
    case "docs": body = <Documentos {...ctx} />; break;
    default: body = <Inicio {...ctx} />;
  }
  return (
    <div className="wrap pwrap" lang={lang}>
      {faixa}
      {top}
      {["proposta", "contacto"].includes(ob.estado) ? (
        <div className="card pfase" role="status">
          <div className="cb">
            <strong>{ob.designacao} · {lang === "en" ? "Proposal" : "Proposta"}</strong>
            <p className="muted" style={{ margin: "6px 0 0" }}>{ob.propostaEnviada
              ? (lang === "en" ? "The proposal is ready for your answer, under Approvals." : "A proposta está pronta para a sua resposta, em Aprovações.")
              : (lang === "en" ? "The team is still preparing the proposal. When it is sent, it appears here for you to accept. Meanwhile you can write to the team under Messages." : "A equipa ainda está a preparar a proposta. Quando for enviada, aparece aqui para aceitar. Entretanto pode escrever à equipa em Mensagens.")}</p>
          </div>
        </div>
      ) : null}
      <div className="pgrid">
        <nav className="pside" aria-label={T("obra")}>{SECS.map((s) => <Item key={s} s={s} />)}</nav>
        <div className="pmain">{body}</div>
      </div>
      <nav className="pbar" aria-label={T("obra")}>
        {BAR.map((s) => <Item key={s} s={s} bar />)}
        <button type="button" className={cx("pnav", MAIS.includes(sec) && "on")} data-s="mais" onClick={() => setMais(!mais)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
          <span>{T("mais")}</span>
        </button>
      </nav>
      {mais ? (
        <div className="mais-coluna p-mais-col" role="menu" aria-label={T("mais")}>
          {MAIS.map((s) => (
            <button key={s} type="button" role="menuitem" className={cx("sm-q", s === sec && "on")} onClick={() => go(s)}>
              <Icon s={s} /><span>{T(s)}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
