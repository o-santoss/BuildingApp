import HojeDesenhos from "./HojeDesenhos";
import { carregarLivro, livroAgora, porResponder } from "./livro";
import { useRef, useState } from "react";
import { cx } from "./bridge";
import { filtroObra, projetoAberto, setFiltroObra, useFiltroObra, usoObras } from "./filtro";
import { dataCurta, nomeCurtoObra, nomePessoa, saudacao } from "./Construtor";
import { EquipHoje } from "./Equipamentos";
import { ProximasReunioes } from "./Agenda";
import { ProgObra } from "./Resumo";
import Conversa from "./Conversa";
import { T as TC } from "./AreaCliente";

// Ecrãs do encarregado (PDF de 15/12/2026): Hoje, Ocorrências, Materiais, Máquinas e Contactos.
// Nada aqui mostra dinheiro: os materiais guardam quantidades e entregas, nunca preços
// (a base de dados recusa valores na coleção "materiais").
const semEx = (t: string) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");
const agora = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const MAT_ST: Record<string, [string, string]> = {
  pedido: ["Pedido", ""], encomendado: ["Encomendado", ""], caminho: ["A caminho", ""], entregue: ["Entregue", "ok"], falta: ["Em falta", "warn"],
};
const UNIDADES = ["un", "m²", "m³", "m", "kg", "sacos", "paletes", "l"];

// Obras do encarregado: as que estão em curso, primeiro a que tem gente planeada hoje.
export function obrasEnc(X: any) {
  const hj = X.today();
  const planos = X.planosDia(hj);
  const uso = usoObras();
  return X.list("obras")
    .filter((o: any) => (!o.arquivada && X.ATIVAS.includes(o.estado)) || (X.perfil !== "encarregado" && o.id === filtroObra()))
    .sort((a: any, b: any) => {
      const pa = planos.some((p: any) => p.obraId === a.id) ? 0 : 1, pb = planos.some((p: any) => p.obraId === b.id) ? 0 : 1;
      const ea = a.estado === "em-curso" ? 0 : 1, eb = b.estado === "em-curso" ? 0 : 1;
      return pa - pb || ea - eb || (uso[b.id] || 0) - (uso[a.id] || 0) || String(a.codigo).localeCompare(String(b.codigo));
    });
}
// A obra a mostrar: a do filtro, senão a do dia.
function useObraAtual(X: any) {
  const f = useFiltroObra();
  const obras = obrasEnc(X);
  return obras.find((o: any) => o.id === f) || obras[0] || null;
}
const TIT_EST: Record<string, string> = { ocorrencias: "Ocorrências", materiais: "Materiais", contactos: "Contactos", maquinas: "Máquinas" };
function EscolhaObra({ X, ob }: { X: any; ob: any }) {
  // dentro de uma obra já se sabe qual é: em vez do seletor, o nome do ecrã
  if (X.perfil !== "encarregado" && projetoAberto(String(X.route || ""))) return <h1 className="sm-tit est-tit">{TIT_EST[String(X.route || "")] || ""}</h1>;
  const obras = obrasEnc(X);
  if (obras.length < 2) return <div className="est-obra"><span className="dot" style={{ background: ob.cor || X.CORES[0] }} />{nomeCurtoObra(ob)}</div>;
  return (
    <label className="sm-filtro est-filtro">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4 2v-8.5z" /></svg>
      <select aria-label="Obra" value={ob.id} onChange={(e) => setFiltroObra(e.target.value)}>
        {obras.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
      </select>
    </label>
  );
}

// ---------- avisos do encarregado: entregas por confirmar e materiais em falta ----------
export type AvisoEnc = { k: string; quando: string; txt: string; botao: string; acao?: (X: any) => void; href?: string };
export function avisosEnc(X: any): AvisoEnc[] {
  const hj = X.today();
  const out: AvisoEnc[] = [];
  const obs = obrasEnc(X).map((o: any) => o.id);
  // perguntas para o encarregado (livro de obra)
  carregarLivro(X);
  porResponder(X, livroAgora()).filter(({ p }) => obs.includes(p.obra_id)).forEach(({ p }) => out.push({ k: "pq" + p.id, quando: String(p.criado_em).slice(0, 16), txt: "Pergunta de " + (p.nome || "—") + ": " + String(p.texto || "").slice(0, 90), botao: "Responder", href: "#perguntas" }));
  X.list("materiais").filter((m: any) => obs.includes(m.obraId)).forEach((m: any) => {
    if (["encomendado", "caminho"].includes(m.estado) && m.previsto && m.previsto <= hj)
      out.push({ k: "m" + m.id, quando: m.previsto + (m.hora ? "T" + m.hora : ""), txt: "Entrega de " + semEx(m.nome).toLowerCase() + ": falta confirmar a receção", botao: "Confirmar", acao: (Y) => receber(Y, m) });
    if (m.estado === "falta") out.push({ k: "f" + m.id, quando: m.faltaEm || "", txt: "Em falta: " + semEx(m.nome).toLowerCase() + (m.faltaNota ? " (" + m.faltaNota + ")" : ""), botao: "Ver", href: "#materiais" });
  });
  return out;
}
function receber(X: any, m: any) {
  X.put("materiais", m.id, { ...m, estado: "entregue", entregue: X.today(), recebidoPor: nomePessoa(X) });
  X.render();
  X.toast("Receção confirmada: " + semEx(m.nome) + ".");
}
const quando = (X: any, q: string) => {
  if (!q) return "";
  const d = q.slice(0, 10), h = q.slice(11, 16);
  return (d === X.today() ? "Hoje" : dataCurta(X, d)) + (h ? ", " + h : "");
};

// ---------- Hoje ----------
export function HojeEncarregado({ X }: { X: any }) {
  const hj = X.today();
  const obras = obrasEnc(X);
  const ob = obras[0];
  const avisos = avisosEnc(X);
  const [todos, setTodos] = useState(false);
  const eu = nomePessoa(X).split(" ")[0];
  const planeados = ob ? new Set(X.planosDia(hj).filter((p: any) => p.obraId === ob.id).flatMap((p: any) => p.trabalhadores || [])).size : 0;
  const marcadas = ob ? X.list("presencas").filter((p: any) => p.data === hj && p.obraId === ob.id).length : 0;
  const diario = ob ? X.S.diario[ob.id + "_" + hj] : null;
  const minhas = X.list("tarefas").filter((t: any) => t.estado !== "feita" && (!t.prazo || t.prazo <= hj) && (t.area === "encarregado" || (eu && String(t.responsavel || "").split(" ")[0] === eu)) && (!t.obraId || obras.some((o: any) => o.id === t.obraId)));
  return (
    <div className="wrap resumo hoje-c">
      <h1>{saudacao(X)}</h1>
      <HojeDesenhos X={X} />
      <h2 className="mv-h2">As suas obras</h2>
      <div className="hc-obras" aria-label="As suas obras">
        {obras.slice(0, 3).map((o: any) => (
          <a key={o.id} className="hc-ob" href={"#obra-" + o.id} onClick={() => setFiltroObra(o.id, false)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10l8-6 8 6v10" /><path d="M10 20v-5h4v5" /></svg>
            <span className="hc-nome">{nomeCurtoObra(o)}</span>
            <ProgObra X={X} o={o} />
          </a>
        ))}
        <a className="hc-ob hc-mais" href="#obras">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
          <span className="hc-nome">Mais obras</span>
        </a>
      </div>

      <div className="hc-grelha"><div className="hc-col">
      <div className="hc-sec"><h2 className="mv-h2">Avisos {avisos.length ? <b className="hc-n">{avisos.length}</b> : null}</h2>{avisos.length > 1 ? <button type="button" className="lnk" onClick={() => setTodos(!todos)}>{todos ? "Ver menos" : "Ver os " + avisos.length}</button> : null}</div>
      {avisos.length ? (todos ? avisos : avisos.slice(0, 1)).map((a) => (
        <section key={a.k} className="atencao-card hc-aviso" aria-label="Aviso">
          {a.quando ? <span className="mv-eyebrow">{quando(X, a.quando)}</span> : null}
          <strong>{a.txt}</strong>
          {a.acao ? <button type="button" className="btn" onClick={() => a.acao && a.acao(X)}>{a.botao}</button> : <a className="btn" href={a.href}>{a.botao}</a>}
        </section>
      )) : <div className="card"><div className="cb muted">Sem avisos.</div></div>}
      {ob ? <PresencasCartao X={X} ob={ob} /> : null}
      </div><div className="hc-col">
      <div className="hc-sec"><h2 className="mv-h2">Tarefas do dia</h2><a href="#tarefas">Ver todas</a></div>
      <section className="card">
        {ob ? (
          <a className="rs-tarefa hc-t" href="#presencas" onClick={() => setFiltroObra(ob.id, false)}>
            <span style={{ flex: 1 }}><strong>Marcar presenças</strong><span className="muted hc-sub">{marcadas ? marcadas + " de " + planeados + " marcadas" : planeados + (planeados === 1 ? " pessoa prevista" : " pessoas previstas")}</span></span>
            <span className="hc-lado">{marcadas && marcadas >= planeados ? "Feito" : "8:00"}</span>
          </a>
        ) : null}
        {minhas.map((t: any) => (
          <a key={t.id} className="rs-tarefa hc-t" href="#tarefas">
            <span style={{ flex: 1 }}><strong>{semEx(t.titulo)}</strong><span className="muted hc-sub">{t.pedidoPor ? "Pedido por " + t.pedidoPor : t.obraId && X.S.obras[t.obraId] ? nomeCurtoObra(X.S.obras[t.obraId]) : ""}</span></span>
            <span className={t.prazo && t.prazo < hj ? "pill warn" : "hc-lado"}>{t.hora || (t.prazo && t.prazo < hj ? "Atrasada" : "Hoje")}</span>
          </a>
        ))}
        {ob ? (
          <a className="rs-tarefa hc-t" href="#diario" onClick={() => setFiltroObra(ob.id, false)}>
            <span style={{ flex: 1 }}><strong>Diário de obra</strong><span className="muted hc-sub">{diario && diario.texto ? "Escrito hoje" : "Fecha às 18:00"}</span></span>
            <span className="hc-lado">{diario && diario.texto ? "Feito" : "—"}</span>
          </a>
        ) : null}
      </section>
      {ob ? <OcorrenciasCartao X={X} ob={ob} /> : null}
      <ProximasReunioes X={X} />
      </div></div>
    </div>
  );
}
// Computador: presenças de hoje e ocorrências da obra no Hoje do encarregado.
export function PresencasCartao({ X, ob }: { X: any; ob: any }) {
  const hj = X.today();
  const ids = Array.from(new Set(X.planosDia(hj).filter((p: any) => p.obraId === ob.id).flatMap((p: any) => p.trabalhadores || []))) as string[];
  if (!ids.length) return null;
  const pres = (t: string) => X.S.presencas[X.presId(hj, t)];
  const todos = () => {
    ids.forEach((t) => {
      const p = pres(t);
      if (p && (p.lancado || p.estado)) return;
      const pl = X.planosDia(hj).find((x: any) => x.obraId === ob.id && (x.trabalhadores || []).includes(t));
      X.put("presencas", X.presId(hj, t), { id: X.presId(hj, t), data: hj, trabalhadorId: t, obraId: ob.id, pausa: X.num(pl && pl.pausa) || 60, estado: "presente", entrada: (pl && pl.entrada) || "08:00" });
    });
    X.render(); X.toast("Presenças marcadas. Corrija quem faltou em Presenças.");
  };
  const falta = ids.some((t) => !pres(t));
  return (
    <section className="card mv-card so-pc">
      <div className="hc-sec"><h3>Presenças de hoje</h3><a href="#presencas" onClick={() => setFiltroObra(ob.id, false)}>Abrir presenças</a></div>
      {ids.slice(0, 6).map((t) => {
        const p = pres(t);
        return (
          <div key={t} className="mv-linha est-linha">
            <span className="mv-l1"><strong>{semEx((X.S.trabalhadores[t] || {}).nome || "?")}</strong><span className="muted">{p && p.entrada ? "Entrada " + p.entrada : "Ainda não chegou"}</span></span>
            <span className={cx("mv-lado", p && p.estado === "falta" && "warn")}>{p ? (p.estado === "presente" ? "No estaleiro" : p.estado === "falta" ? "Faltou" : p.estado) : "—"}</span>
          </div>
        );
      })}
      {falta && X.can("pres", 2) ? <div className="est-bts" style={{ justifyContent: "flex-end", paddingTop: 10 }}><button type="button" className="btn primary" onClick={todos}>Todos presentes</button></div> : null}
    </section>
  );
}
export function OcorrenciasCartao({ X, ob }: { X: any; ob: any }) {
  const abertas = X.list("ocorrencias").filter((o: any) => o.obraId === ob.id && o.estado === "aberta").sort((a: any, b: any) => String(b.em || b.data).localeCompare(String(a.em || a.data)));
  return (
    <section className="card mv-card so-pc">
      <div className="hc-sec"><h3>Ocorrências {abertas.length ? <b className="hc-n">{abertas.length}</b> : null}</h3><a href="#ocorrencias" onClick={() => setFiltroObra(ob.id, false)}>Nova ocorrência</a></div>
      {abertas.length ? (
        <div className="atencao-card hc-aviso hc-aviso-linha">
          <span className="mv-eyebrow">Aberta {haQuanto(X, abertas[0].data)}</span>
          <strong>{abertas[0].titulo}</strong>
          <a className="btn" href="#ocorrencias" onClick={() => setFiltroObra(ob.id, false)}>Ver</a>
        </div>
      ) : <div className="muted">Sem ocorrências abertas.</div>}
    </section>
  );
}

// ---------- Ocorrências ----------
export function Ocorrencias({ X }: { X: any }) {
  const ob = useObraAtual(X);
  const [nova, setNova] = useState(false);
  const [aberta, setAberta] = useState("");
  if (!ob) return <div className="wrap"><div className="card"><div className="cb muted">Não há obras em curso.</div></div></div>;
  const ocs = X.list("ocorrencias").filter((o: any) => o.obraId === ob.id).sort((a: any, b: any) => String(b.em || b.data).localeCompare(String(a.em || a.data)));
  const ultima = ocs.find((o: any) => o.estado === "aberta" && String(o.em || o.data).slice(0, 10) === X.today());
  const ed = X.can("pres", 2) || X.can("obras", 2);
  const resolver = (o: any) => { X.put("ocorrencias", o.id, { ...o, estado: "resolvida", resolvida: X.today(), resolvidaPor: nomePessoa(X) }); X.render(); X.toast("Ocorrência marcada como resolvida."); };
  const avisar = (o: any) => {
    X.msgAdd(ob, { canal: "interno", lado: "equipa", autor: nomePessoa(X), texto: "Ocorrência: " + o.titulo + (o.zona ? " (" + o.zona + ")" : "") + (o.desc ? ". " + o.desc : ""), lig: null });
    X.put("ocorrencias", o.id, { ...o, avisados: true }); X.render(); X.toast("A equipa da obra foi avisada nas mensagens.");
  };
  return (
    <div className="wrap mv est">
      <div className="est-cab">
        <span />
        {ed ? <button type="button" className="btn primary" onClick={() => setNova(true)}>+ Nova ocorrência</button> : null}
      </div>
      {nova ? <NovaOcorrencia X={X} ob={ob} fechar={() => setNova(false)} /> : null}
      {ultima ? (
        <section className="atencao-card hc-aviso">
          <span className="mv-eyebrow">{quando(X, ultima.em || ultima.data)}{ultima.fotoId ? " · com foto" : ""}</span>
          <strong>{ultima.titulo}{ultima.zona ? ", " + ultima.zona : ""}</strong>
          <button type="button" className="btn" onClick={() => setAberta(ultima.id)}>{ultima.avisados ? "Ver" : "Ver e avisar"}</button>
        </section>
      ) : null}
      <section className="card mv-card">
        <h3>Ocorrências desta obra</h3>
        {ocs.length ? ocs.map((o: any) => (
          <div key={o.id} className="est-item">
            <button type="button" className="mv-linha" aria-expanded={aberta === o.id} onClick={() => setAberta(aberta === o.id ? "" : o.id)}>
              <span className="mv-l1"><strong>{o.titulo}</strong><span className="muted">{o.estado === "aberta" ? "Aberta " + haQuanto(X, o.data) : "Resolvida" + (o.resolvidaPor ? " por " + o.resolvidaPor.split(" ")[0] : "")}{o.avisados ? " · equipa avisada" : ""}</span></span>
              <span className={cx("mv-lado", o.estado === "aberta" && "warn")}>{o.estado === "aberta" ? "Aberta" : "Resolvida"}</span>
            </button>
            {aberta === o.id ? (
              <div className="est-det">
                {o.zona ? <div><span className="muted">Onde: </span>{o.zona}</div> : null}
                {o.desc ? <p>{o.desc}</p> : null}
                <div className="muted">Registada por {o.autor || "—"} · {quando(X, o.em || o.data)}</div>
                <div className="est-bts">
                  {o.fotoId && X.S.fotos[o.fotoId] ? <button type="button" className="btn sm" onClick={() => X.openAnexo(X.S.fotos[o.fotoId].anexo)}>Ver a foto</button> : null}
                  {ed && !o.avisados ? <button type="button" className="btn sm" onClick={() => avisar(o)}>Avisar a equipa</button> : null}
                  {ed && o.estado === "aberta" ? <button type="button" className="btn sm primary" onClick={() => resolver(o)}>Marcar resolvida</button> : null}
                </div>
              </div>
            ) : null}
          </div>
        )) : <div className="muted">Sem ocorrências nesta obra.</div>}
      </section>
    </div>
  );
}
const haQuanto = (X: any, d: string) => {
  const n = Math.round((Date.parse(X.today()) - Date.parse(String(d).slice(0, 10))) / 864e5);
  return n <= 0 ? "hoje" : n === 1 ? "ontem" : "há " + n + " dias";
};
function NovaOcorrencia({ X, ob, fechar }: { X: any; ob: any; fechar: () => void }) {
  const [tit, setTit] = useState("");
  const [zona, setZona] = useState("");
  const [desc, setDesc] = useState("");
  const [avisar, setAvisar] = useState(true);
  const [foto, setFoto] = useState<File | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const fr = useRef<HTMLInputElement>(null);
  const gravar = async () => {
    if (!tit.trim()) { X.toast("Escreva o que se passa."); return; }
    setAGravar(true);
    let fotoId = "";
    if (foto) {
      try { const a = await X.storeFile(foto); fotoId = X.uid(); X.put("fotos", fotoId, { id: fotoId, obraId: ob.id, data: X.today(), zona: zona.trim(), legenda: "Ocorrência: " + tit.trim(), visivel: false, anexo: a, autor: (X.eu && X.eu.email) || "" }); }
      catch (e) { X.toast(X.anexoErr(e)); }
    }
    const id = X.uid();
    const o = { id, obraId: ob.id, titulo: tit.trim(), zona: zona.trim(), desc: desc.trim(), data: X.today(), em: X.today() + "T" + agora(), estado: "aberta", fotoId, autor: nomePessoa(X), avisados: avisar };
    X.put("ocorrencias", id, o);
    if (avisar) X.msgAdd(ob, { canal: "interno", lado: "equipa", autor: nomePessoa(X), texto: "Ocorrência: " + o.titulo + (o.zona ? " (" + o.zona + ")" : "") + (o.desc ? ". " + o.desc : ""), lig: null });
    X.render(); X.toast(avisar ? "Ocorrência registada e equipa avisada." : "Ocorrência registada.");
    fechar();
  };
  return (
    <section className="card est-form" aria-label="Nova ocorrência">
      <h3>Nova ocorrência</h3>
      <label>O que se passa<input type="text" value={tit} onChange={(e) => setTit(e.target.value)} placeholder="Ex.: fissura na parede" autoFocus /></label>
      <label>Onde<input type="text" value={zona} onChange={(e) => setZona(e.target.value)} placeholder="Ex.: piso 1, junto à escada" /></label>
      <label>Mais pormenores<textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
      <div className="est-bts">
        <button type="button" className="btn" onClick={() => fr.current && fr.current.click()}>{foto ? "Foto: " + foto.name.slice(0, 18) : "Tirar ou escolher foto"}</button>
        <input ref={fr} type="file" accept="image/*" capture="environment" hidden onChange={(e) => setFoto((e.target.files && e.target.files[0]) || null)} />
      </div>
      <label className="est-check"><input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />Avisar a equipa da obra nas mensagens</label>
      <div className="est-bts">
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        <button type="button" className="btn primary" disabled={aGravar} onClick={gravar}>{aGravar ? "A guardar…" : "Registar"}</button>
      </div>
    </section>
  );
}

// ---------- Materiais ----------
export function Materiais({ X }: { X: any }) {
  const ob = useObraAtual(X);
  const [novo, setNovo] = useState(false);
  const [falta, setFalta] = useState("");
  const [nota, setNota] = useState("");
  if (!ob) return <div className="wrap"><div className="card"><div className="cb muted">Não há obras em curso.</div></div></div>;
  const ms = X.list("materiais").filter((m: any) => m.obraId === ob.id);
  const ed = X.can("pres", 2) || X.can("obras", 2);
  const encomenda = X.can("custos", 2);
  const grupos: [string, any[]][] = [
    ["Por chegar", ms.filter((m: any) => ["pedido", "encomendado", "caminho"].includes(m.estado)).sort((a: any, b: any) => String(a.previsto || "9").localeCompare(String(b.previsto || "9")))],
    ["Em falta", ms.filter((m: any) => m.estado === "falta")],
    ["Entregues", ms.filter((m: any) => m.estado === "entregue").sort((a: any, b: any) => String(b.entregue || "").localeCompare(String(a.entregue || ""))).slice(0, 8)],
  ];
  const marcarFalta = (m: any) => {
    X.put("materiais", m.id, { ...m, estado: "falta", faltaEm: X.today(), faltaNota: nota.trim() });
    X.msgAdd(ob, { canal: "interno", lado: "equipa", autor: nomePessoa(X), texto: "Material em falta: " + semEx(m.nome) + (nota.trim() ? " (" + nota.trim() + ")" : ""), lig: null });
    setFalta(""); setNota(""); X.render(); X.toast("Falta registada e equipa avisada.");
  };
  const qtd = (m: any) => (m.qtd ? X.nf(X.num(m.qtd), X.num(m.qtd) % 1 ? 1 : 0) + " " + (m.un || "") : "");
  return (
    <div className="wrap mv est">
      <div className="est-cab">
        <span />
        {ed ? <button type="button" className="btn primary" onClick={() => setNovo(true)}>+ Pedir material</button> : null}
      </div>
      <p className="muted est-nota">Quantidades e entregas. Os preços ficam na encomenda e nos custos da obra.</p>
      {novo ? <NovoMaterial X={X} ob={ob} fechar={() => setNovo(false)} /> : null}
      {grupos.map(([g, l]) => (l.length || g === "Por chegar") ? (
        <section key={g} className="card mv-card">
          <h3>{g}</h3>
          {l.length ? l.map((m: any) => (
            <div key={m.id} className="est-item">
              <div className="mv-linha est-linha">
                <span className="mv-l1"><strong>{semEx(m.nome)}</strong><span className="muted">{[qtd(m), m.fornecedor ? semEx(m.fornecedor) : "", m.estado === "entregue" ? "entregue " + (m.entregue === X.today() ? "hoje" : X.fdate(m.entregue)) : m.previsto ? "previsto " + (m.previsto === X.today() ? "hoje" : X.fdate(m.previsto)) + (m.hora ? " às " + m.hora : "") : ""].filter(Boolean).join(" · ")}</span></span>
                <span className={cx("mv-lado", MAT_ST[m.estado] && MAT_ST[m.estado][1])}>{(MAT_ST[m.estado] || [m.estado])[0]}</span>
              </div>
              {ed && m.estado !== "entregue" ? (
                <div className="est-bts">
                  {encomenda && m.estado === "pedido" ? <button type="button" className="btn sm" onClick={() => { X.put("materiais", m.id, { ...m, estado: "encomendado" }); X.render(); }}>Marcar encomendado</button> : null}
                  {m.estado !== "pedido" ? <button type="button" className="btn sm primary" onClick={() => receber(X, m)}>Confirmar receção</button> : null}
                  {m.estado !== "falta" ? <button type="button" className="btn sm" onClick={() => setFalta(falta === m.id ? "" : m.id)}>Falta</button> : null}
                </div>
              ) : null}
              {falta === m.id ? (
                <div className="est-falta">
                  <input type="text" aria-label="O que falta" placeholder="Ex.: falta 1 palete" value={nota} onChange={(e) => setNota(e.target.value)} />
                  <button type="button" className="btn sm primary" onClick={() => marcarFalta(m)}>Registar falta</button>
                </div>
              ) : null}
            </div>
          )) : <div className="muted">Nada por chegar.</div>}
        </section>
      ) : null)}
    </div>
  );
}
function NovoMaterial({ X, ob, fechar }: { X: any; ob: any; fechar: () => void }) {
  const [nome, setNome] = useState("");
  const [q, setQ] = useState("");
  const [un, setUn] = useState("un");
  const [para, setPara] = useState(X.addDays(X.today(), 2));
  const [nota, setNota] = useState("");
  const gravar = () => {
    if (!nome.trim()) { X.toast("Escreva o material."); return; }
    const id = X.uid();
    X.put("materiais", id, { id, obraId: ob.id, nome: nome.trim(), qtd: X.num(q), un, previsto: para, nota: nota.trim(), estado: "pedido", pedidoPor: nomePessoa(X), pedidoEm: X.today() });
    X.msgAdd(ob, { canal: "interno", lado: "equipa", autor: nomePessoa(X), texto: "Pedido de material: " + nome.trim() + (q ? ", " + q + " " + un : "") + (para ? ", para " + X.fdate(para) : ""), lig: null });
    X.render(); X.toast("Pedido registado. O escritório recebeu a mensagem."); fechar();
  };
  return (
    <section className="card est-form" aria-label="Pedir material">
      <h3>Pedir material</h3>
      <label>Material<input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: cimento cola" autoFocus /></label>
      <div className="est-2">
        <label>Quantidade<input type="number" inputMode="decimal" min="0" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label>Unidade<select value={un} onChange={(e) => setUn(e.target.value)}>{UNIDADES.map((u) => <option key={u}>{u}</option>)}</select></label>
      </div>
      <label>Para quando<input type="date" value={para} onChange={(e) => setPara(e.target.value)} /></label>
      <label>Nota<input type="text" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Opcional" /></label>
      <div className="est-bts">
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        <button type="button" className="btn primary" onClick={gravar}>Pedir</button>
      </div>
    </section>
  );
}

// ---------- Máquinas (horas de hoje, sem valores) ----------
export function Maquinas({ X }: { X: any }) {
  const ob = useObraAtual(X);
  if (!ob) return <div className="wrap"><div className="card"><div className="cb muted">Não há obras em curso.</div></div></div>;
  const tem = X.list("equipamentos").some((e: any) => e.obraId === ob.id && e.ativo !== false && (e.tipo || "maquina") === "maquina");
  return (
    <div className="wrap mv est">
      {tem ? <EquipHoje X={X} ob={ob} dia={X.today()} ed={X.can("pres", 2)} /> : <div className="card"><div className="cb muted">Não há máquinas nesta obra.</div></div>}
      <p className="muted est-nota">Lance as horas no fim do dia. Passam logo para o registo da máquina.</p>
    </div>
  );
}

// ---------- Contactos da obra ----------
export function Contactos({ X }: { X: any }) {
  const ob = useObraAtual(X);
  if (!ob) return <div className="wrap"><div className="card"><div className="cb muted">Não há obras em curso.</div></div></div>;
  const pessoas: [string, string, string][] = [];
  if (ob.diretor) pessoas.push([semEx(ob.diretor), "Diretor de obra", ""]);
  let cli = "";
  try { cli = X.cliNome(ob) || ""; } catch (e) { cli = ""; }
  if (cli) pessoas.push([/^dono de obra$/i.test(semEx(cli)) ? "Nome não disponível para este perfil" : semEx(cli), "Dono de obra", ""]);
  const ids = new Set<string>();
  X.planosDia(X.today()).filter((p: any) => p.obraId === ob.id).forEach((p: any) => (p.trabalhadores || []).forEach((t: string) => ids.add(t)));
  const equipa = Array.from(ids).map((t) => X.S.trabalhadores[t]).filter(Boolean);
  const forn = Array.from(new Set(X.list("materiais").filter((m: any) => m.obraId === ob.id && m.fornecedor).map((m: any) => semEx(m.fornecedor)))) as string[];
  const Linha = ({ n, papel, tel }: { n: string; papel: string; tel?: string }) => (
    <div className="mv-linha est-linha">
      <span className="mv-l1"><strong>{n}</strong><span className="muted">{papel}</span></span>
      {tel ? <a className="btn sm" href={"tel:" + String(tel).replace(/\s/g, "")}>Ligar</a> : null}
    </div>
  );
  return (
    <div className="wrap mv est">
      <div className="est-cab"><EscolhaObra X={X} ob={ob} /></div>
      <section className="card mv-card"><h3>Obra</h3>{pessoas.length ? pessoas.map(([n, p]) => <Linha key={p + n} n={n} papel={p} />) : <div className="muted">Sem contactos.</div>}</section>
      <section className="card mv-card"><h3>Equipa de hoje</h3>{equipa.length ? equipa.map((t: any) => <Linha key={t.id} n={semEx(t.nome)} papel={semEx(t.categoria || "")} tel={t.telefone || t.tel} />) : <div className="muted">Ninguém planeado para hoje.</div>}</section>
      {forn.length ? <section className="card mv-card"><h3>Fornecedores</h3>{forn.map((f) => <Linha key={f} n={f} papel="Materiais desta obra" />)}</section> : null}
      {X.perfil === "encarregado" ? (
        <section className="card mv-card est-conversa"><h3>Conversa da equipa</h3><Conversa X={X} ob={ob} lado="equipa" canal="interno" T={TC} ed={true} /></section>
      ) : null}
      {X.can("obras") && X.perfil !== "encarregado" ? (
        <button type="button" className="mv-link mv-ligacao" onClick={() => {
          X.ui.mCanal = "interno"; X.ui.tab[ob.id] = "mensagens"; location.hash = "#obra-" + ob.id + "/mensagens";
          setTimeout(() => { const t = document.querySelector(".of-msgs textarea") as HTMLTextAreaElement | null; if (t) t.focus(); }, 500);
        }}>Escrever à equipa da obra ›</button>
      ) : null}
    </div>
  );
}

