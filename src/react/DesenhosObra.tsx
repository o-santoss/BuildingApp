import { useEffect, useRef, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { useFiltroObra, setFiltroObra } from "./filtro";
import { ICONES, nomeCurtoObra, obrasFiltro, secaoDe } from "./Construtor";
import { carregarLivro, escreverLivro, meuId, meuPapel, niveisObra, nomePapel, paraMim, perguntas, PAPEIS, quemDecide, useLivro } from "./livro";
export { niveisObra, quemDecide };

// Desenhos de obra (esboços de 15/12/2026): Fichas técnicas e Perguntas.
// Mapas, 3D e vídeos e IFC saíram na fase 0 e voltam na fase 3 (ramo arquivo/fases-2-e-3).
// Nada aqui guarda preços (a base de dados recusa valores nas fichas técnicas).

// ---------- quadrados no topo para quem não os tem no menu (construtor, PM, encarregado) ----------
export const ABAS: [string, string, string][] = [
  ["desenhos", "Desenhos", '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'],
  ["fichas", "Fichas técnicas", '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M10 12h6M10 16h4"/>'],
];
export function DesenhosAbas({ X }: { X: any }) {
  const s = secaoDe(X);
  // o arquiteto e o engenheiro já têm estes quadrados no menu
  if (s && s.q.includes("fichas")) return null;
  const r = String(X.route || "");
  const abas = ABAS;
  return (
    <div className="sm-quadros des-abas" style={{ gridTemplateColumns: "repeat(" + abas.length + ", minmax(0, 1fr))" }}>
      {abas.map(([k, nome, icone]) => (
        <a key={k} href={"#" + k} className={cx("sm-q", r === k && "on")} aria-current={r === k ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icone }} /><span>{nome}</span>
        </a>
      ))}
    </div>
  );
}

// obra escolhida no filtro ("Todas as obras" = vazio)
function useObras(X: any) {
  const f = useFiltroObra();
  const obras = obrasFiltro(X);
  return { f, obras, ob: obras.find((o: any) => o.id === f) || null };
}
function EscolherObra({ X, valor, mudar }: { X: any; valor: string; mudar: (v: string) => void }) {
  return (
    <label>Obra
      <select value={valor} onChange={(e) => mudar(e.target.value)}>
        <option value="">Escolher…</option>
        {obrasFiltro(X).map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
      </select>
    </label>
  );
}
const podeEditar = (X: any) => X.perfil !== "encarregado" && X.role !== "dono" && (X.can("obras", 2) || X.can("proj", 2));
const nomeEu = (X: any) => (X.membro && X.membro.nome) || ({ construtor: "Luís Pereira", admin: "Luís Pereira", pm: "Ana Costa", arquiteto: "Sofia Lopes", engenheiro: "Vítor Santos" } as Record<string, string>)[X.perfil] || "";

// ---------- Fichas técnicas ----------
export const CATEGORIAS: [string, string][] = [
  ["revestimentos", "Revestimentos"], ["pavimentos", "Pavimentos"], ["sanitarios", "Sanitários"], ["caixilharia", "Caixilharia"],
  ["portas", "Portas"], ["iluminacao", "Iluminação"], ["equipamentos", "Equipamentos"], ["estrutura", "Estrutura"], ["outros", "Outros"],
];
const EST_FICHA: Record<string, [string, string]> = {
  proposta: ["Por aprovar", "warn"], validada: ["Validada, falta aprovar", "warn"], aprovada: ["Aprovada", "ok"], rejeitada: ["Rejeitada", "neg"],
};

export function Fichas() {
  useLegacy();
  const X = L();
  useLivro(X);
  const { f, ob } = useObras(X);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [nova, setNova] = useState(false);
  const [aberta, setAberta] = useState("");
  const ed = podeEditar(X);
  const fs = X.list("fichas")
    .filter((x: any) => (!f || x.obraId === f) && (!cat || x.categoria === cat))
    .filter((x: any) => !q || [x.nome, x.marca, x.modelo, x.ref, x.ondeUsada].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a: any, b: any) => (a.estado === "proposta" || a.estado === "validada" ? 0 : 1) - (b.estado === "proposta" || b.estado === "validada" ? 0 : 1) || String(b.criado || "").localeCompare(String(a.criado || "")));
  const decidir = async (x: any, d: "aprovar" | "rejeitar") => {
    const obx = X.S.obras[x.obraId] || {};
    const nota = d === "rejeitar" ? (window.prompt("Porque rejeita esta ficha? (fica registado)") || "") : "";
    try {
      let novo = "";
      if (X.mode === "cloud") {
        const r = await X.sb.rpc("decidir_ficha", { p_empresa: X.empId, p_id: x.id, p_decisao: d, p_nota: nota || null });
        if (r.error) throw r.error;
        novo = r.data.estado;
        // a base de dados já guardou: atualiza só a cópia deste browser
        X.S.fichas[x.id] = { ...x, estado: novo, decididoEm: X.nowIso() };
        await carregarLivro(X, true);
      } else {
        const n = niveisObra(obx);
        novo = d === "rejeitar" ? "rejeitada" : (x.estado || "proposta") === "proposta" && n.length > 1 ? "validada" : "aprovada";
        X.put("fichas", x.id, { ...x, estado: novo, decididoEm: X.nowIso() });
        await escreverLivro(X, { obra_id: x.obraId, tipo: novo === "rejeitada" ? "material_rejeitado" : novo === "validada" ? "material_validado" : "material_aprovado", ref: x.id, texto: nota, para_papeis: n, dados: { ficha: x.nome } });
      }
      X.render();
      X.toast(novo === "aprovada" ? "Ficha aprovada. Fica registado no livro de obra." : novo === "validada" ? "Ficha validada. Segue para o 2.º nível de aprovação." : "Ficha rejeitada. Fica registado no livro de obra.");
    } catch (e: any) { X.toast((e && e.message) || "Não foi possível guardar a decisão."); }
  };
  return (
    <div className="wrap mv est">
      <DesenhosAbas X={X} />
      {ob ? <QuemAprova X={X} ob={ob} /> : null}
      <div className="est-cab">
        <span className="muted">{ob ? "Fichas técnicas de " + nomeCurtoObra(ob) : "Fichas técnicas de todas as obras"}</span>
        {ed || X.perfil === "construtor" ? <button type="button" className="btn primary" onClick={() => setNova(true)}>+ Propor ficha</button> : null}
      </div>
      {nova ? <NovaFicha X={X} obraId={f} fechar={() => setNova(false)} /> : null}
      <div className="fx-filtros">
        <input type="search" placeholder="Procurar marca, modelo, referência…" aria-label="Procurar fichas técnicas" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas as categorias</option>
          {CATEGORIAS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <section className="card mv-card">
        {fs.length ? fs.map((x: any) => {
          const est = EST_FICHA[x.estado || "proposta"] || EST_FICHA.proposta;
          const obx = X.S.obras[x.obraId] || {};
          const cabe = quemDecide(obx, x);
          const decido = ["proposta", "validada"].includes(x.estado || "proposta") && cabe === meuPapel(X);
          return (
            <div key={x.id} className="est-item">
              <button type="button" className="mv-linha" aria-expanded={aberta === x.id} onClick={() => setAberta(aberta === x.id ? "" : x.id)}>
                <span className="mv-l1"><strong>{x.nome}</strong><span className="muted">{[(CATEGORIAS.find((c) => c[0] === x.categoria) || ["", ""])[1], !f ? nomeCurtoObra(obx) : "", x.ondeUsada].filter(Boolean).join(" · ")}</span></span>
                <span className={cx("mv-lado", est[1] === "warn" && "warn")}>{est[0]}</span>
              </button>
              {aberta === x.id ? (
                <div className="est-det">
                  {x.marca || x.modelo ? <div><span className="muted">Marca e modelo: </span>{[x.marca, x.modelo].filter(Boolean).join(" · ")}</div> : null}
                  {x.ref ? <div><span className="muted">Referência: </span>{x.ref}</div> : null}
                  {x.cor ? <div><span className="muted">Cor e acabamento: </span>{x.cor}</div> : null}
                  {x.ondeUsada ? <div><span className="muted">Onde é usada: </span>{x.ondeUsada}</div> : null}
                  <div className="muted">Proposta por {x.autor || "—"}{x.criado ? " · " + X.fdate(String(x.criado).slice(0, 10)) : ""}{["proposta", "validada"].includes(x.estado || "proposta") ? " · decide: " + nomePapel(cabe) : ""}</div>
                  <div className="est-bts">
                    {x.anexo && x.anexo.id ? <button type="button" className="btn sm" onClick={() => X.openAnexo(x.anexo)}>Abrir a ficha (PDF)</button> : null}
                    {x.link ? <a className="btn sm" href={x.link} target="_blank" rel="noopener noreferrer">Página do fabricante</a> : null}
                    {decido ? <button type="button" className="btn sm" onClick={() => decidir(x, "rejeitar")}>Rejeitar</button> : null}
                    {decido ? <button type="button" className="btn sm primary" onClick={() => decidir(x, "aprovar")}>{niveisObra(obx).length > 1 && (x.estado || "proposta") === "proposta" ? "Validar" : "Aprovar"}</button> : null}
                  </div>
                </div>
              ) : null}
            </div>
          );
        }) : <div className="muted">{q || cat ? "Nenhuma ficha com estes filtros." : "Ainda não há fichas técnicas" + (ob ? " nesta obra." : ".")}</div>}
      </section>
    </div>
  );
}
function NovaFicha({ X, obraId, fechar }: { X: any; obraId: string; fechar: () => void }) {
  const [v, setV] = useState<any>({ obraId, nome: "", marca: "", modelo: "", ref: "", cor: "", categoria: "revestimentos", ondeUsada: "", link: "" });
  const [pdf, setPdf] = useState<File | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const fr = useRef<HTMLInputElement>(null);
  const set = (k: string, x: string) => setV({ ...v, [k]: x });
  const gravar = async () => {
    if (!v.obraId) { X.toast("Escolha a obra."); return; }
    if (!String(v.nome).trim()) { X.toast("Escreva o nome do material."); return; }
    setAGravar(true);
    let anexo = null;
    if (pdf) { try { anexo = await X.storeFile(pdf); } catch (e) { X.toast(X.anexoErr(e)); setAGravar(false); return; } }
    const id = X.uid();
    X.put("fichas", id, { ...v, id, nome: String(v.nome).trim(), estado: "proposta", anexo, autor: nomeEu(X) || (X.PERFIS[X.perfil] || {}).nome || "", criado: X.nowIso() });
    if (X.mode !== "cloud") await escreverLivro(X, { obra_id: v.obraId, tipo: "material_proposta", ref: id, texto: String(v.nome).trim(), para_papeis: niveisObra(X.S.obras[v.obraId]), dados: { ficha: v.nome } });
    X.render(); X.toast("Ficha proposta. Quem aprova materiais nesta obra recebe o aviso."); fechar();
  };
  return (
    <section className="card est-form" aria-label="Propor ficha técnica">
      <h3>Propor ficha técnica</h3>
      <EscolherObra X={X} valor={v.obraId} mudar={(x) => set("obraId", x)} />
      <label>Material<input type="text" value={v.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Ex.: Azulejo 30x60 branco mate" /></label>
      <label>Categoria<select value={v.categoria} onChange={(e) => set("categoria", e.target.value)}>{CATEGORIAS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <div className="fx-2">
        <label>Marca<input type="text" value={v.marca} onChange={(e) => set("marca", e.target.value)} /></label>
        <label>Modelo<input type="text" value={v.modelo} onChange={(e) => set("modelo", e.target.value)} /></label>
      </div>
      <div className="fx-2">
        <label>Referência do fabricante<input type="text" value={v.ref} onChange={(e) => set("ref", e.target.value)} /></label>
        <label>Cor e acabamento<input type="text" value={v.cor} onChange={(e) => set("cor", e.target.value)} /></label>
      </div>
      <label>Onde é usada<input type="text" value={v.ondeUsada} onChange={(e) => set("ondeUsada", e.target.value)} placeholder="Ex.: RV01, casas de banho do piso 1" /></label>
      <label>Link da ficha do fabricante<input type="url" value={v.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" /></label>
      <div className="est-bts">
        <button type="button" className="btn" onClick={() => fr.current && fr.current.click()}>{pdf ? "PDF: " + pdf.name.slice(0, 24) : "Juntar a ficha em PDF"}</button>
        <input ref={fr} type="file" accept="application/pdf,image/*" hidden onChange={(e) => setPdf((e.target.files && e.target.files[0]) || null)} />
      </div>
      <p className="muted fx-nota">Sem preços: o valor fica na proposta do fornecedor ou no custo da obra.</p>
      <div className="est-bts">
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        <button type="button" className="btn primary" disabled={aGravar} onClick={gravar}>{aGravar ? "A guardar…" : "Propor"}</button>
      </div>
    </section>
  );
}
// "Quem aprova materiais" nesta obra: 1 ou 2 níveis (arquiteto, project manager ou dono de obra)
const APROVADORES: [string, string][] = [["arquiteto", "Arquiteto"], ["pm", "Gestor de projeto"], ["cliente", "Dono de obra"]];
function QuemAprova({ X, ob }: { X: any; ob: any }) {
  const n = niveisObra(ob);
  const ed = podeEditar(X) && X.can("obras", 2);
  const gravar = (a: string, b: string) => { X.put("obras", ob.id, { ...ob, aprovaMateriais: [a, b].filter(Boolean) }); X.render(); X.toast("Guardado: quem aprova materiais em " + nomeCurtoObra(ob) + "."); };
  return (
    <section className="card mv-card fx-aprova">
      <h3>Quem aprova materiais nesta obra</h3>
      {ed ? (
        <div className="fx-2">
          <label>1.º nível<select value={n[0]} onChange={(e) => gravar(e.target.value, n[1] && n[1] !== e.target.value ? n[1] : "")}>{APROVADORES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>2.º nível (opcional)<select value={n[1] || ""} onChange={(e) => gravar(n[0], e.target.value)}><option value="">Só um nível</option>{APROVADORES.filter(([k]) => k !== n[0]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
      ) : <div className="muted">{n.map(nomePapel).join(" valida, depois ") + (n.length > 1 ? " aprova." : " aprova.")}</div>}
    </section>
  );
}

// ---------- Perguntas ----------
// Feitas a um ou mais perfis da obra, com captura opcional (fotografia ou imagem da folha com caneta, seta e texto).
// Chegam ao Hoje de quem tem de responder; responde-se com Sim, Não ou texto. Ficam no livro de obra, sem se alterar.
export function Perguntas() {
  useLegacy();
  const X = L();
  const lv = useLivro(X);
  const { f } = useObras(X);
  const [nova, setNova] = useState(() => { try { return sessionStorage.getItem("lpjcdb-nova-pergunta") === "1"; } catch (e) { return false; } });
  useEffect(() => { try { sessionStorage.removeItem("lpjcdb-nova-pergunta"); } catch (e) { /* */ } }, []);
  const [ver, setVer] = useState<"minhas" | "todas">("minhas");
  const ps = perguntas(lv).filter(({ p }) => !f || p.obra_id === f).sort((a, b) => (a.r ? 1 : 0) - (b.r ? 1 : 0) || String(b.p.criado_em).localeCompare(String(a.p.criado_em)));
  const lista = ver === "minhas" ? ps.filter(({ p }) => paraMim(X, p) || p.quem === meuId(X)) : ps;
  return (
    <div className="wrap mv est">
      {secaoDe(X) && (secaoDe(X) as any).q.includes("perguntas") ? null : <h1 className="sm-tit">Perguntas{f && X.S.obras[f] ? " · " + nomeCurtoObra(X.S.obras[f]) : ""}</h1>}
      <div className="est-cab">
        <div className="seg" role="tablist" aria-label="Que perguntas">
          <button type="button" role="tab" aria-selected={ver === "minhas"} className={cx(ver === "minhas" && "on")} onClick={() => setVer("minhas")}>As minhas</button>
          <button type="button" role="tab" aria-selected={ver === "todas"} className={cx(ver === "todas" && "on")} onClick={() => setVer("todas")}>Todas</button>
        </div>
        <button type="button" className="btn primary" onClick={() => setNova(true)}>+ Pergunta</button>
      </div>
      {nova ? <NovaPergunta X={X} obraId={f} fechar={() => setNova(false)} /> : null}
      <section className="card mv-card">
        {lista.length ? lista.map(({ p, r }) => <CartaoPergunta key={p.id} X={X} p={p} r={r} />) : <div className="muted">Sem perguntas{ver === "minhas" ? " para si nem feitas por si" : ""}.</div>}
      </section>
      <p className="muted fx-nota">As perguntas e as respostas ficam no registo desta obra, com nome e hora, e não se alteram. Este registo não substitui o livro de obra que a lei exige.</p>
    </div>
  );
}
export function CartaoPergunta({ X, p, r }: { X: any; p: any; r: any }) {
  const [txt, setTxt] = useState("");
  const [aGravar, setAGravar] = useState(false);
  const minha = !r && paraMim(X, p);
  const responder = async (resposta: string, texto: string) => {
    setAGravar(true);
    try { await escreverLivro(X, { obra_id: p.obra_id, tipo: "resposta", ref: p.id, texto, para: p.quem ? [p.quem] : null, dados: { resposta } }); X.render(); X.toast("Resposta enviada."); }
    catch (e: any) { X.toast((e && e.message) || "Não foi possível enviar."); }
    setAGravar(false);
  };
  const cap = p.dados && p.dados.captura;
  return (
    <div className="est-item fx-perg">
      <div className="fx-p-cab"><strong>{p.nome || "—"}</strong><span className="muted">{nomePapel(p.papel)} · {nomeCurtoObra(X.S.obras[p.obra_id])} · {X.fdate(String(p.criado_em).slice(0, 10))} {String(p.criado_em).slice(11, 16)}</span></div>
      <p className="fx-p-txt">{p.texto}</p>
      <div className="muted fx-p-para">Para: {[...(p.para_papeis || []).map(nomePapel), ...((p.para || []).length ? ["pessoas escolhidas"] : [])].join(", ")}{p.dados && p.dados.desenho ? " · desenho " + p.dados.desenho : ""}</div>
      {cap && cap.id ? <button type="button" className="btn sm" onClick={() => X.openAnexo(cap)}>Ver a captura</button> : null}
      {r ? (
        <div className="fx-resp"><span className={cx("pill", r.dados && r.dados.resposta === "nao" ? "neg" : "ok")}>{r.dados && r.dados.resposta === "sim" ? "Sim" : r.dados && r.dados.resposta === "nao" ? "Não" : "Resposta"}</span>
          {r.texto ? <span>{r.texto}</span> : null}<span className="muted">{r.nome} · {X.fdate(String(r.criado_em).slice(0, 10))} {String(r.criado_em).slice(11, 16)}</span></div>
      ) : minha ? (
        <div className="fx-responder">
          <div className="est-bts">
            <button type="button" className="btn" disabled={aGravar} onClick={() => responder("sim", "")}>Sim</button>
            <button type="button" className="btn" disabled={aGravar} onClick={() => responder("nao", "")}>Não</button>
          </div>
          <div className="mp-resp">
            <input type="text" placeholder="Ou escreva a resposta…" aria-label="Resposta" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && txt.trim()) responder("texto", txt.trim()); }} />
            <button type="button" className="mp-env" aria-label="Enviar" disabled={aGravar || !txt.trim()} onClick={() => responder("texto", txt.trim())}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" /></svg></button>
          </div>
        </div>
      ) : <div className="muted">À espera de resposta.</div>}
    </div>
  );
}
function NovaPergunta({ X, obraId, fechar }: { X: any; obraId: string; fechar: () => void }) {
  const [ob, setOb] = useState(obraId);
  const [para, setPara] = useState<string[]>([]);
  const [txt, setTxt] = useState("");
  const [des, setDes] = useState("");
  const [cap, setCap] = useState<Blob | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const desenhos = X.list("desenhos").filter((d: any) => d.obraId === ob && (d.estado || "aprovado") === "aprovado");
  const eu = meuPapel(X);
  // funções com alguém ativo nesta obra (auditoria de 19/12/2026): não se pergunta a uma função sem ninguém
  const [ativos, setAtivos] = useState<string[] | null>(null);
  const [pend, setPend] = useState<string[]>([]);
  useEffect(() => {
    setAtivos(null);
    if (!ob || X.mode !== "cloud" || !X.sb) return;
    let vivo = true;
    X.sb.from("projeto_membros").select("user_id,papel").eq("empresa_id", X.empId).eq("ref", ob).then((r: any) => {
      const ms = (r && r.data) || [];
      const pp = (m: any) => (m.papel === "responsavel" ? "construtor" : m.papel);
      if (vivo && ms.length > 1) { setAtivos(ms.filter((m: any) => m.user_id).map(pp)); setPend(ms.filter((m: any) => !m.user_id).map(pp)); }
    }, () => { /* sem lista: não se desativa nada */ });
    return () => { vivo = false; };
  }, [ob]); // eslint-disable-line react-hooks/exhaustive-deps
  const semNinguem = (k: string) => !!ativos && !ativos.includes(k);
  const gravar = async () => {
    if (!ob) { X.toast("Escolha a obra."); return; }
    if (!para.length) { X.toast("Escolha a quem pergunta."); return; }
    if (!txt.trim()) { X.toast("Escreva a pergunta."); return; }
    setAGravar(true);
    try {
      let captura = null;
      if (cap) captura = await X.storeFile(new File([cap], "pergunta-" + X.today() + ".png", { type: "image/png" }));
      // com contas reais, as pessoas da obra com esses papéis recebem-na pelo nome (o encarregado só vê as que são para ele)
      let ids: string[] | null = null;
      if (X.mode === "cloud" && X.sb) {
        const r = await X.sb.from("projeto_membros").select("user_id,papel").eq("empresa_id", X.empId).eq("ref", ob);
        ids = (r.data || []).filter((m: any) => m.user_id && para.includes(m.papel === "responsavel" ? "construtor" : m.papel)).map((m: any) => m.user_id);
      }
      await escreverLivro(X, { obra_id: ob, tipo: "pergunta", texto: txt.trim(), para: ids && ids.length ? ids : null, para_papeis: para, dados: { desenho: des || undefined, captura } });
      X.render(); X.toast("Pergunta enviada. Aparece no Hoje de quem tem de responder."); fechar();
    } catch (e: any) { X.toast((e && e.message) || X.anexoErr(e)); setAGravar(false); }
  };
  return (
    <section className="card est-form" aria-label="Nova pergunta">
      <h3>Nova pergunta</h3>
      <EscolherObra X={X} valor={ob} mudar={setOb} />
      <div className="fx-quem">
        <span className="muted">Para quem</span>
        <div className="fx-quem-q">
          {PAPEIS.filter(([k]) => k !== eu).map(([k, l]) => {
            const on = para.includes(k);
            return <button key={k} type="button" className={cx("sm-q", on && "on")} aria-pressed={on} disabled={semNinguem(k)} title={semNinguem(k) ? "Ainda não há ninguém com esta função nesta obra" : undefined} onClick={() => setPara(on ? para.filter((x) => x !== k) : [...para, k])}><span>{l.replace("Engenheiro", "Engen\u00ADheiro").replace("Encarregado", "Encarre\u00ADgado").replace("Construtor", "Constru\u00ADtor")}</span>{semNinguem(k) ? <small className="sm-q-nota">{pend.includes(k) ? "Convite pendente" : "Sem ninguém"}</small> : null}</button>;
          })}
        </div>
        {ativos && PAPEIS.some(([k]) => k !== eu && semNinguem(k)) ? <span className="muted" style={{ fontSize: 12 }}>As funções marcadas «Sem ninguém» ou «Convite pendente» ainda não podem receber perguntas nesta obra.</span> : null}
      </div>
      <label>Pergunta<textarea rows={3} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ex.: A soleira fica à cota +0,15 ou +0,20?" /></label>
      {desenhos.length ? <label>Sobre o desenho (opcional)<select value={des} onChange={(e) => setDes(e.target.value)}><option value="">Nenhum</option>{desenhos.map((d: any) => <option key={d.id} value={d.numero}>{d.numero} · {d.titulo}</option>)}</select></label> : null}
      <Captura mudar={setCap} />
      <div className="est-bts">
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        <button type="button" className="btn primary" disabled={aGravar} onClick={gravar}>{aGravar ? "A enviar…" : "Enviar"}</button>
      </div>
    </section>
  );
}

// Captura: uma fotografia ou imagem da folha, com caneta, seta e texto por cima (cor laranja).
function Captura({ mudar }: { mudar: (b: Blob | null) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const fr = useRef<HTMLInputElement>(null);
  const [tem, setTem] = useState(false);
  const [ferr, setFerr] = useState<"caneta" | "seta" | "texto">("caneta");
  const ini = useRef<{ x: number; y: number } | null>(null);
  const base = useRef<ImageData | null>(null);
  const COR = "#A8472D";
  const carregar = (f: File) => {
    const img = new Image();
    img.onload = () => {
      const c = cv.current; if (!c) return;
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext("2d"); if (!g) return;
      g.drawImage(img, 0, 0, c.width, c.height); setTem(true); exportar();
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };
  const exportar = () => { const c = cv.current; if (c) c.toBlob((b) => mudar(b), "image/png"); };
  const pos = (e: React.PointerEvent) => { const c = cv.current!; const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) }; };
  const g = () => { const x = cv.current!.getContext("2d")!; x.strokeStyle = COR; x.fillStyle = COR; x.lineWidth = Math.max(3, cv.current!.width / 250); x.lineCap = "round"; x.lineJoin = "round"; return x; };
  const seta = (x: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) => {
    const an = Math.atan2(b.y - a.y, b.x - a.x), t = x.lineWidth * 5;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
    x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(b.x - t * Math.cos(an - 0.45), b.y - t * Math.sin(an - 0.45)); x.lineTo(b.x - t * Math.cos(an + 0.45), b.y - t * Math.sin(an + 0.45)); x.closePath(); x.fill();
  };
  const baixo = (e: React.PointerEvent) => {
    if (!tem) return;
    const p = pos(e), x = g();
    if (ferr === "texto") {
      const t = window.prompt("Texto a escrever na captura:");
      if (t) { x.font = "600 " + Math.round(cv.current!.width / 32) + "px sans-serif"; x.fillText(t, p.x, p.y); exportar(); }
      return;
    }
    (e.target as Element).setPointerCapture(e.pointerId);
    ini.current = p;
    base.current = x.getImageData(0, 0, cv.current!.width, cv.current!.height);
    if (ferr === "caneta") { x.beginPath(); x.moveTo(p.x, p.y); }
  };
  const mover = (e: React.PointerEvent) => {
    if (!ini.current) return;
    const p = pos(e), x = g();
    if (ferr === "caneta") { x.lineTo(p.x, p.y); x.stroke(); }
    else if (base.current) { x.putImageData(base.current, 0, 0); seta(x, ini.current, p); }
  };
  const cima = () => { if (ini.current) { ini.current = null; exportar(); } };
  return (
    <div className="fx-cap">
      <div className="est-bts">
        <button type="button" className="btn" onClick={() => fr.current && fr.current.click()}>{tem ? "Trocar a imagem" : "Juntar captura (foto ou imagem da folha)"}</button>
        <input ref={fr} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) carregar(f); }} />
        {tem ? <button type="button" className="btn" onClick={() => { setTem(false); mudar(null); }}>Tirar a captura</button> : null}
      </div>
      {tem ? (
        <div className="seg" role="group" aria-label="Ferramenta">
          {(["caneta", "seta", "texto"] as const).map((k) => <button key={k} type="button" aria-pressed={ferr === k} className={cx(ferr === k && "on")} onClick={() => setFerr(k)}>{k === "caneta" ? "Caneta" : k === "seta" ? "Seta" : "Texto"}</button>)}
        </div>
      ) : null}
      <canvas ref={cv} className="fx-canvas" hidden={!tem} onPointerDown={baixo} onPointerMove={mover} onPointerUp={cima} onPointerCancel={cima} />
    </div>
  );
}
