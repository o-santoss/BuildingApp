import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./bridge";
import { Empty, Pill } from "./Ui";
import { marcarSubstituido } from "./marcaSubstituido";
import { escreveEm, escreveMensagens } from "./escreveMensagens";
import { eu } from "./Tarefas";
import { usePessoas } from "./Mensagens";
import { quando, vistosDe } from "./vistos";
import { COL, LIN, TIPOS, abrirFicheiro, diferencas, juntar, lerLegendas, miniatura, mudaram, separar } from "./folhasPdf";
import type { Documento, Folha, Tipo } from "./folhasPdf";
import { ESTADOS, chave, escreveDesenhos, especsPara, deEngenharia, fasesPara, proxRev } from "./Desenhos";

// Conjuntos de desenhos (01/01/2027): carregar um PDF inteiro, separá-lo em folhas e guardar tudo como uma versão de uma
// fase (PIP · Versão 2). Cada folha continua a ser uma revisão normal de "desenhos", com o campo "conjunto" a juntá-las:
// aprovar, substituir e quem vê o quê funcionam como nos outros desenhos.
const semExemplo = (t: any) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");
const faseCod = (X: any, k: string) => ((X.DES_FASES.find((x: any) => x[0] === (k || "exe")) || ["", ""])[1] as string).split(" · ")[0];
const plural = (n: number) => n + (n === 1 ? " folha" : " folhas");

export type Conjunto = { id: string; obraId: string; fase: string; versao: number; data: string; folhas: any[]; mudaram: number; estado: [string, string]; nome: string };
export function conjuntosDe(X: any): Conjunto[] {
  const m: Record<string, any[]> = {};
  X.list("desenhos").forEach((d: any) => { if (d.conjunto && d.conjunto.id) (m[d.conjunto.id] = m[d.conjunto.id] || []).push(d); });
  const ordem = (d: any) => TIPOS.findIndex((t) => t[0] === d.conjunto.tipo);
  return Object.entries(m).map(([id, folhas]) => {
    folhas.sort((a, b) => ordem(a) - ordem(b) || String(a.numero).localeCompare(String(b.numero), "pt", { numeric: true }));
    const d = folhas[0], n = (e: string) => folhas.filter((x) => x.estado === e).length;
    const estado: [string, string] = n("aprovado") === folhas.length ? ESTADOS.aprovado : n("substituido") === folhas.length ? ESTADOS.substituido : n("aprovado") ? [n("aprovado") + " de " + folhas.length + " aprovadas", "acc"] : ESTADOS.estudo;
    return { id, obraId: d.obraId, fase: d.fase || "exe", versao: Number(d.conjunto.versao) || 1, data: d.data || "", folhas, mudaram: folhas.filter((x) => x.conjunto.mudou).length, estado, nome: faseCod(X, d.fase) + " · Versão " + d.conjunto.versao };
  }).sort((a, b) => b.versao - a.versao || b.data.localeCompare(a.data));
}
const anteriorDe = (X: any, c: Conjunto) => conjuntosDe(X).find((x) => x.obraId === c.obraId && x.fase === c.fase && x.versao < c.versao && (x.folhas[0].especialidade || "") === (c.folhas[0].especialidade || ""));
const mudouTxt = (c: Conjunto) => (c.mudaram ? (c.mudaram === 1 ? "1 folha mudou" : c.mudaram + " folhas mudaram") : "");

// O ficheiro de uma folha; o de uma revisão substituída sai sempre com a marca.
async function ficheiroDe(X: any, d: any): Promise<Blob> {
  const b = await X.axBlob(d.anexo);
  if (!b) throw new Error("sem ficheiro");
  if (d.estado !== "substituido") return b;
  const atual = X.S.desenhos[d.substituidoPor] || X.list("desenhos").find((x: any) => chave(x) === chave(d) && x.estado === "aprovado");
  return marcarSubstituido(b, { numero: d.numero, revisao: d.revisao || "0", porRevisao: atual ? atual.revisao || "0" : "", data: X.fdate(X.today()) });
}

// ---------- carregar ----------
type Linha = { f: File; i: number; paginas: number; numero: string; titulo: string; tipo: Tipo; sel: boolean; mini: string; folha: Folha };
export function CarregarConjunto({ X, ficheiros, obraIni, faseIni, espIni, consultar, fechar }: { X: any; consultar?: boolean; ficheiros: File[]; obraIni: string; faseIni: string; espIni: string; fechar: (id?: string) => void }) {
  const obras = X.list("obras").filter((o: any) => !o.arquivada && escreveDesenhos(X, o.id)).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const [obraId, setObra] = useState(obras.some((o: any) => o.id === obraIni) ? obraIni : obras.length === 1 ? obras[0].id : "");
  const [faseE, setFase] = useState(faseIni || "exe");
  const [espE, setEsp] = useState(espIni || "");
  const especs = especsPara(X, obraId, consultar), esp = especs.length === 1 ? especs[0] : especs.includes(espE) ? espE : "";
  const fases = fasesPara(X, deEngenharia(X, obraId, esp, consultar)), fase = fases.some(([k]) => k === faseE) ? faseE : "exe";
  const [data, setData] = useState(X.today());
  const [versao, setVersao] = useState(""); // vazio: a sugerida
  const [mudou, setMudou] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [aLer, setALer] = useState("A abrir o ficheiro…");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [prog, setProg] = useState("");
  const guardados = useRef(new Map<Linha["folha"], any>()); // se a rede falhar a meio, não volta a carregar o que já subiu
  useEffect(() => {
    let vivo = true;
    const docs: Documento[] = [];
    (async () => {
      for (const f of ficheiros) {
        try {
          const doc = await abrirFicheiro(f);
          docs.push(doc);
          const folhas: Folha[] = [], textos = [];
          for (let i = 0; i < doc.folhas; i++) {
            if (!vivo) return;
            setALer("A ler a folha " + (i + 1) + " de " + doc.folhas + " · " + f.name);
            const p = await doc.folha(i);
            folhas.push(p);
            textos.push({ textos: await p.textos(), rotulo: doc.rotulos[i] || (doc.folhas === 1 ? f.name.replace(/\.[^.]+$/, "") : "") });
          }
          const lidas = lerLegendas(textos);
          for (let i = 0; i < folhas.length; i++) {
            const mini = await miniatura(folhas[i]);
            if (!vivo) return;
            setLinhas((ls) => [...ls, { f, i, paginas: doc.folhas, ...lidas[i], sel: lidas[i].tipo !== "capa", mini, folha: folhas[i] }]);
          }
        } catch (e: any) {
          if (vivo) setAvisos((a) => [...a, f.name + (e && e.name === "PasswordException" ? " está protegido com palavra-passe." : ": não foi possível ler este ficheiro.")]);
        }
      }
      if (vivo) setALer("");
    })();
    return () => { vivo = false; docs.forEach((d) => d.fechar()); };
  }, []);
  const ultima = (num: string) => X.list("desenhos").filter((x: any) => chave(x) === chave({ obraId, especialidade: esp, numero: num })).sort((a: any, b: any) => String(b.revisao).localeCompare(String(a.revisao), undefined, { numeric: true }))[0];
  const versoes = conjuntosDe(X).filter((c) => c.obraId === obraId && c.fase === fase && (c.folhas[0].especialidade || "") === esp).map((c) => c.versao);
  const sugerida = Math.max(0, ...versoes) + 1;
  const ver = versao || String(sugerida);
  const escolhidas = linhas.filter((l) => l.sel);
  const revs = obraId ? escolhidas.filter((l) => l.numero.trim() && ultima(l.numero)).length : 0;
  const muda = (i: number, p: Partial<Linha>) => setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const ocupado = !!aLer || !!prog;
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obraId) { X.toast("Escolha a obra."); return; }
    if (!esp) { X.toast("Escolha a especialidade."); return; }
    if (!data) { X.toast("Indique a data."); return; }
    if (!/^[1-9]\d{0,2}$/.test(ver)) { X.toast("A versão é um número, por exemplo 2."); return; }
    if (versoes.includes(Number(ver))) { X.toast("Já existe a versão " + ver + " desta fase."); return; }
    if (escolhidas.some((l) => !l.numero.trim())) { X.toast("Falta o número em alguma folha escolhida."); return; }
    const nums = escolhidas.map((l) => l.numero.trim().toUpperCase());
    const rep = nums.find((n, i) => nums.indexOf(n) !== i);
    if (rep) { X.toast("Há duas folhas com o número " + rep + "."); return; }
    if (revs && !mudou.trim()) { X.toast("Escreva o que mudou nas novas revisões."); return; }
    const antes = escolhidas.map((l) => ultima(l.numero));
    try {
      // primeiro todos os ficheiros, e só no fim os registos: se algo falhar, não fica um conjunto a meio
      for (const f of ficheiros) {
        const faltam = escolhidas.filter((l) => l.f === f && !guardados.current.has(l.folha));
        if (!faltam.length) continue;
        setProg("A separar as folhas…");
        const partes = faltam[0].paginas > 1 ? await separar(f, faltam.map((l) => l.i)) : null;
        for (const l of faltam) {
          setProg("A guardar " + (guardados.current.size + 1) + " de " + escolhidas.length + "…");
          const nome = (l.numero + " " + l.titulo).replace(/[^\p{L}\p{N} ._-]+/gu, " ").trim() + ".pdf";
          guardados.current.set(l.folha, await X.storeFile(partes ? new File([partes[l.i]], nome, { type: "application/pdf" }) : f));
        }
      }
    } catch (err: any) {
      X.toast(err && err.code ? X.anexoErr(err) : "Não foi possível separar este PDF (pode estar protegido). Exporte-o sem proteção e tente outra vez.");
      setProg(""); return;
    }
    // que folhas mudaram mesmo, em relação à revisão que já lá estava
    const dif: (Set<number> | null)[] = [];
    for (let i = 0; i < escolhidas.length; i++) {
      setProg("A comparar " + (i + 1) + " de " + escolhidas.length + "…");
      let r: Set<number> | null = null, doc: Documento | null = null;
      if (antes[i] && antes[i].anexo) {
        try { const b = await X.axBlob(antes[i].anexo); if (b) { doc = await abrirFicheiro(b); r = await diferencas(await doc.folha(0), escolhidas[i].folha); } } catch (err) { /* fica como «mudou» */ }
        if (doc) doc.fechar();
      }
      dif.push(r);
    }
    const mud = mudaram(dif), primeira = !versoes.length, id = X.uid(), me = eu(X);
    escolhidas.forEach((l, i) => {
      const u = antes[i], did = X.uid();
      X.put("desenhos", did, {
        id: did, obraId, numero: u ? u.numero : l.numero.trim(), titulo: l.titulo.trim() || (u && u.titulo) || "", fase, especialidade: esp,
        revisao: u ? proxRev(u.revisao) : "0", alteracoes: u ? mudou.trim() : "", data, estado: "estudo", autorId: me.id, autor: (X.membro && X.membro.nome) || me.nome,
        anexo: guardados.current.get(l.folha), mini: l.mini, atualizado: X.nowIso(),
        conjunto: { id, versao: Number(ver), tipo: l.tipo, pagina: linhas.indexOf(l) + 1, mudou: u ? mud[i] : !primeira },
      });
    });
    X.toast(plural(escolhidas.length) + (escolhidas.length === 1 ? " guardada." : " guardadas."));
    X.render(); fechar(id);
  };
  return (
    <form className="wrap desenhos cj" onSubmit={guardar}>
      <div className="phead">
        <div><div className="eyebrow">Desenhos</div><h1>Carregar um conjunto de desenhos</h1></div>
        <div className="actions">
          <button type="button" className="btn" disabled={!!prog} onClick={() => fechar()}>Cancelar</button>
          <button type="submit" className="btn primary" disabled={ocupado || !escolhidas.length}>{prog || "Guardar " + plural(escolhidas.length)}</button>
        </div>
      </div>
      <div className="card cb cj-dados">
        <p className="cj-fich"><strong>{ficheiros.length === 1 ? ficheiros[0].name : ficheiros.length + " ficheiros"}</strong> · {plural(linhas.length)} · {(ficheiros.reduce((s, f) => s + f.size, 0) / 1e6).toFixed(1).replace(".", ",")} MB</p>
        <div className="fld cj-larga"><label htmlFor="cj-obra">Obra *</label>
          <select id="cj-obra" value={obraId} onChange={(e) => setObra(e.target.value)}><option value="">Escolher…</option>{obras.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {semExemplo(o.designacao)}</option>)}</select></div>
        <div className="fld cj-larga"><label htmlFor="cj-fase">Fase</label>
          <select id="cj-fase" value={fase} onChange={(e) => setFase(e.target.value)}>{fases.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        {especs.length > 1 ? <div className="fld"><label htmlFor="cj-esp">Especialidade *</label>
          <select id="cj-esp" value={esp} onChange={(e) => setEsp(e.target.value)}><option value="">Escolher…</option>{especs.map((x) => <option key={x} value={x}>{x}</option>)}</select></div> : null}
        <div className="fld"><label htmlFor="cj-ver">Versão</label><input id="cj-ver" inputMode="numeric" value={ver} onChange={(e) => setVersao(e.target.value.trim())} /></div>
        <div className="fld"><label htmlFor="cj-data">Data</label><input id="cj-data" type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
      </div>
      {avisos.map((a) => <div key={a} className="note" role="alert">{a}</div>)}
      <p className="muted cj-dica" aria-live="polite">{aLer || <>A app leu a legenda de cada folha e sugeriu o número, o nome e o tipo. <b>Confirme ou corrija</b>, e desmarque as folhas que não quer guardar. As que têm um número que já existe entram como <b>nova revisão</b>.</>}</p>
      {revs ? <div className="fld"><label htmlFor="cj-mudou">O que mudou nas {revs === 1 ? "nova revisão" : revs + " novas revisões"} *</label><input id="cj-mudou" value={mudou} onChange={(e) => setMudou(e.target.value)} placeholder="Ex.: correções pedidas pela Câmara" /></div> : null}
      <div className="cj-grelha">
        {linhas.map((l, i) => (
          <div key={i} className={cx("cj-f", l.sel && "on")} data-folha={i + 1}>
            <label className="cj-img"><img src={l.mini} alt={"Folha " + (i + 1)} />
              <input type="checkbox" checked={l.sel} disabled={!!prog} aria-label={"Guardar a folha " + (i + 1) + (l.titulo ? ", " + l.titulo : "")} onChange={(e) => muda(i, { sel: e.target.checked })} />
              {l.sel && obraId && l.numero.trim() && ultima(l.numero) ? <span className="cj-nova">nova revisão</span> : null}</label>
            <div className="cj-nt">
              <input className="mono" aria-label={"Número da folha " + (i + 1)} placeholder="N.º" value={l.numero} disabled={!!prog} onChange={(e) => muda(i, { numero: e.target.value })} />
              <select aria-label={"Tipo da folha " + (i + 1)} value={l.tipo} disabled={!!prog} onChange={(e) => muda(i, { tipo: e.target.value as Tipo })}>{TIPOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
            </div>
            <input aria-label={"Nome da folha " + (i + 1)} placeholder="Nome" value={l.titulo} disabled={!!prog} onChange={(e) => muda(i, { titulo: e.target.value })} />
          </div>
        ))}
      </div>
    </form>
  );
}

// ---------- lista por fase ----------
export function ListaConjuntos({ X, lista, abrir, ed, esp, carregar }: { X: any; lista: Conjunto[]; abrir: (id: string) => void; ed: boolean; esp?: string; carregar?: React.ReactNode }) {
  const [aJuntar, setAJuntar] = useState("");
  const descarregar = async (c: Conjunto) => {
    setAJuntar(c.id);
    try {
      const bs: Blob[] = [];
      for (const d of c.folhas) bs.push(await ficheiroDe(X, d));
      const u = URL.createObjectURL(await juntar(bs)), a = document.createElement("a");
      a.href = u; a.download = [(X.S.obras[c.obraId] || {}).codigo, faseCod(X, c.fase), "V" + c.versao].filter(Boolean).join("_").replace(/[^\w.-]+/g, "_") + ".pdf";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 3000);
    } catch (e) { X.toast("Não foi possível juntar as folhas num PDF."); }
    setAJuntar("");
  };
  const apagar = (c: Conjunto) => X.askConfirm("Apagar " + c.nome + ", com " + plural(c.folhas.length) + "?", "Apagar", () => { c.folhas.forEach((d) => X.del("desenhos", d.id)); X.render(); });
  if (!lista.length) return <div className="card"><Empty t={esp ? "Ainda não há desenhos de " + esp : "Ainda não há conjuntos aqui"} p={ed ? "Carregue um PDF com as folhas todas, em «Carregar desenhos», ou arraste-o para esta página. Fica guardado por fase e por versão." : "Quando a equipa de projeto carregar um conjunto, aparece aqui."}>{ed ? carregar : null}</Empty></div>;
  return (
    <div className="cj-lista">
      {lista.map((c) => {
        const ob = X.S.obras[c.obraId] || {};
        return (
          <section key={c.id} className="card cb cj-c" aria-label={c.nome} data-conjunto={c.id}>
            <div className="cj-c-cab">
              <span className="cj-v" aria-hidden="true">V{c.versao}</span>
              <div className="cj-c-t"><strong>{c.nome}</strong><span className="muted">{[X.fdate(c.data), semExemplo(ob.designacao || ob.codigo), plural(c.folhas.length)].join(" · ")}{c.mudaram ? <> · <b className="cj-mud">{mudouTxt(c)}</b></> : null}</span></div>
              <Pill t={c.estado[0]} cls={c.estado[1]} />
              <div className="cj-c-b">
                {ed && escreveDesenhos(X, c.obraId) && c.folhas.every((d) => d.estado === "estudo") ? <button type="button" className="btn sm" onClick={() => apagar(c)}>Apagar</button> : null}
                <button type="button" className="btn sm" disabled={!!aJuntar} onClick={() => descarregar(c)}>{aJuntar === c.id ? "A juntar…" : "Descarregar"}</button>
                <button type="button" className="btn sm primary" onClick={() => abrir(c.id)}>Abrir</button>
              </div>
            </div>
            <div className="cj-tira" aria-hidden="true">{c.folhas.slice(0, 7).map((d) => <span key={d.id}>{d.mini ? <img src={d.mini} alt="" loading="lazy" /> : null}<small className="mono">{d.numero}</small></span>)}{c.folhas.length > 7 ? <em className="muted">+ {c.folhas.length - 7}</em> : null}</div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- notas ----------
// As notas por enviar ficam neste browser; ao enviar, seguem numa só mensagem para a conversa interna da obra,
// com o campo "notas" a guardar a folha e o sítio (sem mexer na base de dados).
type Nota = { id: string; d: string; texto: string; para: string; paraId?: string; m?: string; x?: number; y?: number; w?: number; h?: number; tarefaId?: string; autor?: string; em?: string };
const kNotas = (X: any, c: Conjunto) => "lpjcdb-notas-" + (X.empId || "") + "-" + eu(X).id + "-" + c.id;
const lerNotas = (k: string): Nota[] => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { return []; } };
const nuvem = (x: number, y: number, w: number, h: number) => {
  // contorno em arcos, como as nuvens de revisão do Archicad
  const nx = Math.max(2, Math.round(w / 26)), ny = Math.max(2, Math.round(h / 26)), a = w / nx, b = h / ny;
  return `M${x} ${y}` + `a${a / 2} ${a / 2} 0 0 1 ${a} 0`.repeat(nx) + `a${b / 2} ${b / 2} 0 0 1 0 ${b}`.repeat(ny) + `a${a / 2} ${a / 2} 0 0 1 ${-a} 0`.repeat(nx) + `a${b / 2} ${b / 2} 0 0 1 0 ${-b}`.repeat(ny);
};

// ---------- folha ----------
function useFolha(X: any, d: any): { folha: Folha | null; erro: boolean } {
  const [r, setR] = useState<{ id: string; folha: Folha | null; erro: boolean }>({ id: "", folha: null, erro: false });
  const id = d ? d.id + d.estado : "";
  useEffect(() => {
    if (!d) return;
    let vivo = true, doc: Documento | null = null;
    (async () => {
      try { doc = await abrirFicheiro(await ficheiroDe(X, d)); const folha = await doc.folha(0); if (vivo) setR({ id, folha, erro: false }); else doc.fechar(); }
      catch (e) { if (vivo) setR({ id, folha: null, erro: true }); }
    })();
    return () => { vivo = false; if (doc) doc.fechar(); };
  }, [id]);
  return r.id === id ? r : { folha: null, erro: false };
}
function Tela({ folha, larg, mini, children, ...resto }: { folha: Folha; larg: number; mini?: string; children?: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLCanvasElement>(null);
  const feito = useRef<Folha | null>(null);
  useEffect(() => {
    // ao mudar o zoom estica logo o que já está desenhado e só desenha com nitidez quando parar
    let r: { pronto: Promise<void>; parar: () => void } | null = null;
    const t = setTimeout(() => {
      const px = Math.min(larg * (window.devicePixelRatio || 1), 5000); // shortcut: acima de 5000 px a folha fica menos nítida; desenhar só a parte visível se fizer falta
      const c = document.createElement("canvas");
      r = folha.desenhar(c, px);
      r.pronto.then(() => { const v = ref.current; if (v) { v.width = c.width; v.height = c.height; v.getContext("2d")!.drawImage(c, 0, 0); } }, () => { /* parado */ });
    }, feito.current === folha ? 150 : 0);
    feito.current = folha;
    return () => { clearTimeout(t); if (r) r.parar(); };
  }, [folha, larg]);
  return <div className="cj-papel" style={{ width: larg, height: (larg * folha.alt) / folha.larg, backgroundImage: mini ? `url(${mini})` : undefined /* enquanto a folha não está desenhada */ }} {...resto}><canvas ref={ref} />{children}</div>;
}
function Marcas({ dif }: { dif: Set<number> }) {
  return <svg className="cj-marcas dif" viewBox={`0 0 ${COL} ${LIN}`} preserveAspectRatio="none" aria-hidden="true">{[...dif].map((n) => <rect key={n} x={n % COL} y={Math.floor(n / COL)} width={1} height={1} />)}</svg>;
}

type Ferr = "ver" | "nota" | "nuvem" | "medir";
type Rect = { x: number; y: number; w: number; h: number };
export function ConjuntoAberto({ X, c, folhaIni, fechar }: { X: any; c: Conjunto; folhaIni?: string; fechar: () => void }) {
  const me = eu(X), ob = X.S.obras[c.obraId] || {};
  const [tipo, setTipo] = useState("");
  const [sel, setSel] = useState(folhaIni || c.folhas[0].id);
  useEffect(() => { if (folhaIni) { setSel(folhaIni); setTipo(""); } }, [folhaIni]);
  const d = c.folhas.find((x) => x.id === sel) || c.folhas[0];
  const ant = anteriorDe(X, c);
  const dAnt = ant && ant.folhas.find((x) => chave(x) === chave(d));
  const [comparar, setComparar] = useState(false);
  const comp = comparar && !!dAnt;
  const { folha, erro } = useFolha(X, d);
  const fAnt = useFolha(X, comp ? dAnt : null);
  const [dif, setDif] = useState<Set<number> | null>(null);
  useEffect(() => {
    setDif(null);
    if (!comp || !folha || !fAnt.folha) return;
    let vivo = true;
    diferencas(fAnt.folha, folha).then((r) => { if (vivo) setDif(r); }, () => { /* sem comparação */ });
    return () => { vivo = false; };
  }, [comp, folha, fAnt.folha]);

  // zoom: 1 = a folha toda à vista
  const area = useRef<HTMLDivElement>(null);
  const [cabe, setCabe] = useState({ w: 600, h: 400 });
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    if (!area.current) return;
    const o = new ResizeObserver((e) => { const r = e[0].contentRect; setCabe({ w: r.width, h: r.height }); });
    o.observe(area.current);
    return () => o.disconnect();
  }, []);
  // a roda do rato aproxima e afasta, sem perder de vista o sítio onde está o rato
  const ancora = useRef<{ p: HTMLElement; fx: number; fy: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const a = area.current;
    if (!a) return;
    const roda = (e: WheelEvent) => {
      const p = (e.target as HTMLElement).closest<HTMLElement>(".cj-papel") || a.querySelector<HTMLElement>(".cj-papel");
      if (!p) return;
      e.preventDefault();
      const r = p.getBoundingClientRect(), dy = e.deltaY * (e.deltaMode ? 33 : 1);
      ancora.current = { p, fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height, x: e.clientX, y: e.clientY };
      setZoom((z) => Math.min(8, Math.max(1, z * Math.exp(-Math.max(-150, Math.min(150, dy)) * 0.002))));
    };
    // ecrã tátil: dois dedos a afastar ou a juntar fazem o mesmo, à volta do sítio entre os dedos (e arrastam a folha com eles)
    let pin: { d: number; x: number; y: number } | null = null;
    const dedos = (e: TouchEvent) => { const [p, q] = [e.touches[0], e.touches[1]]; return { d: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) || 1, x: (p.clientX + q.clientX) / 2, y: (p.clientY + q.clientY) / 2 }; };
    const toca = (e: TouchEvent) => { pin = e.touches.length === 2 ? dedos(e) : null; if (pin) ini.current = null; };
    const estica = (e: TouchEvent) => {
      const p = (e.target as HTMLElement).closest<HTMLElement>(".cj-papel") || a.querySelector<HTMLElement>(".cj-papel");
      if (!pin || e.touches.length !== 2 || !p) return;
      e.preventDefault();
      const r = p.getBoundingClientRect(), n = dedos(e), k = n.d / pin.d;
      ancora.current = { p, fx: (pin.x - r.left) / r.width, fy: (pin.y - r.top) / r.height, x: n.x, y: n.y };
      setZoom((z) => Math.min(8, Math.max(1, z * k)));
      pin = n;
    };
    a.addEventListener("wheel", roda, { passive: false });
    a.addEventListener("touchstart", toca, { passive: true });
    a.addEventListener("touchmove", estica, { passive: false });
    a.addEventListener("touchend", toca, { passive: true });
    return () => { a.removeEventListener("wheel", roda); a.removeEventListener("touchstart", toca); a.removeEventListener("touchmove", estica); a.removeEventListener("touchend", toca); };
  }, []);
  useLayoutEffect(() => {
    const k = ancora.current, a = area.current;
    ancora.current = null;
    if (!k || !a) return;
    const r = k.p.getBoundingClientRect();
    a.scrollLeft += r.left + k.fx * r.width - k.x; a.scrollTop += r.top + k.fy * r.height - k.y;
  }, [zoom]);
  useEffect(() => { setZoom(1); setMedida(null); setSitio(null); setEscala(""); }, [d.id]);
  const largDe = (f: Folha) => Math.max(120, Math.floor(Math.min((cabe.w - (comp ? 12 : 0)) / (comp ? 2 : 1), ((cabe.h - (comp ? 26 : 0)) * f.larg) / f.alt)) * zoom);

  const podeNotas = escreveMensagens(X, c.obraId), podeTarefa = escreveEm(X, c.obraId, "tarefas");
  const k = kNotas(X, c);
  const [porEnviar, setPorEnviar] = useState<Nota[]>(() => lerNotas(k));
  const gravaNotas = (l: Nota[]) => { setPorEnviar(l); try { if (l.length) localStorage.setItem(k, JSON.stringify(l)); else localStorage.removeItem(k); } catch (e) { X.toast("Este browser não deixou guardar a nota. Envie-a antes de sair."); } };
  const [notasAb, setNotasAb] = useState(porEnviar.length > 0); // as notas só ocupam espaço quando são precisas
  const [inteiro, setInteiro] = useState(false);
  useEffect(() => {
    if (!inteiro) return;
    const t = (e: KeyboardEvent) => { if (e.key === "Escape") setInteiro(false); };
    document.addEventListener("keydown", t);
    return () => document.removeEventListener("keydown", t);
  }, [inteiro]);
  const [ferr, setFerr] = useState<Ferr>("ver");
  const [texto, setTexto] = useState("");
  const [para, setPara] = useState("");
  const [sitio, setSitio] = useState<Partial<Rect> | null>(null);
  const [medida, setMedida] = useState<Rect | null>(null);
  const [escala, setEscala] = useState("");
  const txtRef = useRef<HTMLTextAreaElement>(null);
  const ini = useRef<{ x: number; y: number; cx: number; cy: number; sl: number; st: number } | null>(null);
  // escala escrita na legenda (a que aparece mais vezes)
  useEffect(() => {
    if (!folha || !folha.mm) return;
    let vivo = true;
    folha.textos().then((ts) => {
      const n: Record<string, number> = {};
      ts.forEach((t) => { const m = t.s.match(/\b1\s*[:/]\s*(\d{1,5})\b/); if (m) n[m[1]] = (n[m[1]] || 0) + 1; });
      const e = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      if (vivo && e) setEscala((v) => v || e[0]);
    }, () => { /* sem texto */ });
    return () => { vivo = false; };
  }, [folha]);
  const enviadas: Nota[] = X.msgsOb(ob, "interno").flatMap((m: any) => (m.notas || []).map((n: any) => ({ ...n, autor: m.autor, em: m.em, m: m.id })));
  const notas = [...enviadas.filter((n) => n.d === d.id), ...porEnviar.filter((n) => n.d === d.id)];
  const pos = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), f = (v: number) => Math.min(1, Math.max(0, v)); return { x: f((e.clientX - r.left) / r.width), y: f((e.clientY - r.top) / r.height) }; };
  const baixo = (e: React.PointerEvent) => {
    if (e.button || (e.target as HTMLElement).closest("button")) return;
    const p = pos(e), a = area.current!;
    ini.current = { ...p, cx: e.clientX, cy: e.clientY, sl: a.scrollLeft, st: a.scrollTop };
    if (ferr === "nota") { setSitio(p); ini.current = null; setTimeout(() => txtRef.current && txtRef.current.focus(), 0); return; }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* sem captura */ }
  };
  const mover = (e: React.PointerEvent) => {
    const i = ini.current; if (!i) return;
    if (ferr === "ver") { if (e.pointerType === "mouse") { area.current!.scrollLeft = i.sl - (e.clientX - i.cx); area.current!.scrollTop = i.st - (e.clientY - i.cy); } return; }
    const p = pos(e);
    if (ferr === "medir") setMedida({ x: i.x, y: i.y, w: p.x - i.x, h: p.y - i.y });
    else setSitio({ x: Math.min(i.x, p.x), y: Math.min(i.y, p.y), w: Math.abs(p.x - i.x), h: Math.abs(p.y - i.y) });
  };
  const cima = () => { if (ini.current && ferr === "nuvem" && txtRef.current) txtRef.current.focus(); ini.current = null; };
  const metros = medida && folha ? (Math.hypot(medida.w * folha.larg, medida.h * folha.alt) * folha.mm * (X.num(escala) || 0)) / 1000 : 0;

  const pessoas = (usePessoas(X, c.obraId).lista || []).filter((p) => p.conta && p.id !== me.id);
  const guardarNota = (tarefa: boolean) => {
    const t = texto.trim(), pes = pessoas.find((p) => p.id === para);
    if (!t) { X.toast("Escreva a nota."); if (txtRef.current) txtRef.current.focus(); return; }
    const n: Nota = { id: X.uid(), d: d.id, texto: t, para: pes ? pes.nome : "", paraId: pes ? pes.id : undefined, ...(sitio || {}) };
    if (tarefa) {
      n.tarefaId = X.uid();
      const area0 = ["arquiteto", "engenheiro"].includes(String(X.papelProjeto || X.perfil)) ? String(X.papelProjeto || X.perfil) : "construtor";
      X.put("tarefas", n.tarefaId, { id: n.tarefaId, titulo: t.split("\n")[0].slice(0, 120), descricao: t + "\n\nDesenho " + d.numero + " rev. " + (d.revisao || "0") + " (" + c.nome + ")", estado: "por-fazer", area: area0, responsavel: pes ? pes.nome : me.nome, obraId: c.obraId, fase: "", criadoPor: me, criado: X.nowIso() });
    }
    gravaNotas([...porEnviar, n]); setTexto(""); setSitio(null); setFerr("ver");
    X.toast(tarefa ? "Tarefa criada e nota guardada." : "Nota guardada. Falta enviar."); X.render();
  };
  const enviar = () => {
    const linhas = c.folhas.flatMap((f) => porEnviar.filter((n) => n.d === f.id).map((n) => f.numero + (n.para ? " (para " + n.para + ")" : "") + ": " + n.texto));
    if (!linhas.length) return;
    X.msgAdd(ob, { canal: "interno", lado: "equipa", autor: me.nome, autorId: me.id, texto: "Notas nos desenhos " + c.nome + "\n" + linhas.join("\n"), lig: { c: "desenhos", id: porEnviar[0].d, label: c.nome }, notas: porEnviar });
    gravaNotas([]); X.toast("Notas enviadas. Quem as deve rever vê-as no Hoje."); X.render();
  };
  const nPorFolha = (id: string) => enviadas.filter((n) => n.d === id).length + porEnviar.filter((n) => n.d === id).length;
  const tipos = TIPOS.filter(([t]) => c.folhas.some((x) => x.conjunto.tipo === t));
  const visF = c.folhas.filter((x) => !tipo || x.conjunto.tipo === tipo);
  const Bt = ({ f, n }: { f: Ferr; n: string }) => <button type="button" className={cx("btn sm", ferr === f && "on")} aria-pressed={ferr === f} disabled={!folha || comp || (f === "medir" && !folha.mm)} title={f === "medir" && folha && !folha.mm ? "Só dá para medir em PDF" : undefined} onClick={() => { setFerr(ferr === f ? "ver" : f); if (f !== "medir") { setMedida(null); setNotasAb(true); } }}>{n}</button>;
  const atual = { ...(sitio || {}), id: "nova" } as Nota;
  return (
    <div className="wrap desenhos cj cj-aberto">
      <div className="phead">
        <div><div className="eyebrow"><button type="button" className="btn link" onClick={fechar}>← Conjuntos</button> · {[X.fdate(c.data), semExemplo(ob.designacao || ob.codigo), plural(c.folhas.length)].join(" · ")}</div><h1>{c.nome}</h1></div>
        <div className="actions">
          {c.mudaram && ant ? <span className="cj-mud">● {mudouTxt(c)} desde a versão {ant.versao}</span> : null}
          {ant ? <button type="button" className="btn" aria-pressed={comp} disabled={!dAnt} title={dAnt ? undefined : "Esta folha não existia na versão " + ant.versao} onClick={() => { setComparar(!comparar); setFerr("ver"); setZoom(1); }}>{comp ? "Fechar a comparação" : "Comparar com V" + ant.versao}</button> : null}
          {podeNotas ? <button type="button" className="btn primary" disabled={!porEnviar.length} onClick={enviar}>Enviar notas ({porEnviar.length})</button> : null}
        </div>
      </div>
      <div className="seg obras-grupos ds-modo" role="group" aria-label="Tipos de folha">
        {[["", "Todas", c.folhas.length] as const, ...tipos.map(([t, , n]) => [t, n, c.folhas.filter((x) => x.conjunto.tipo === t).length] as const)].map(([t, n, q]) => <button key={t} type="button" className={cx(tipo === t && "on")} aria-pressed={tipo === t} onClick={() => setTipo(t)}>{n}<span className="obras-n">{q}</span></button>)}
      </div>
      <div className="cj-salta">
        {[[-1, "‹", "Folha anterior"], [1, "›", "Folha seguinte"]].map(([p, s, l]) => <button key={s} type="button" className="btn" aria-label={String(l)} style={{ order: p === -1 ? 0 : 2 }} disabled={!visF[visF.indexOf(d) + Number(p)]} onClick={() => setSel(visF[visF.indexOf(d) + Number(p)].id)}>{s}</button>)}
        <select aria-label="Folha" value={d.id} onChange={(e) => setSel(e.target.value)}>{(visF.includes(d) ? visF : [d, ...visF]).map((x) => <option key={x.id} value={x.id}>{x.numero} · {x.titulo}{x.conjunto.mudou ? " · mudou" : ""}</option>)}</select>
      </div>
      <div className={cx("cj-3", notasAb && "com-notas", inteiro && "cj-inteiro")}>
        <nav className="cj-folhas" aria-label="Folhas">
          {tipos.filter(([t]) => !tipo || t === tipo).map(([t, , n]) => [
            <span key={t} className="cj-sep">{n}</span>,
            ...c.folhas.filter((x) => x.conjunto.tipo === t).map((x) => (
              <button key={x.id} type="button" className={cx("cj-fl", x.id === d.id && "on")} aria-current={x.id === d.id ? "true" : undefined} onClick={() => setSel(x.id)}>
                <span className="cj-fl-i">{x.mini ? <img src={x.mini} alt="" loading="lazy" /> : null}{x.conjunto.mudou ? <i title="Mudou desde a versão anterior" /> : null}</span>
                <span className="cj-fl-t"><small className="mono">{x.numero}{nPorFolha(x.id) ? " · " + nPorFolha(x.id) + (nPorFolha(x.id) === 1 ? " nota" : " notas") : ""}</small><strong>{x.titulo}</strong></span>
              </button>
            )),
          ])}
        </nav>
        <section className="cj-centro" aria-label={"Folha " + d.numero}>
          <div className="cj-barra">
            <strong>{d.numero} · rev. {d.revisao || "0"}</strong>
            <span className="sp" />
            {podeNotas ? <><Bt f="nota" n="Nota" /><Bt f="nuvem" n="Nuvem" /></> : null}<Bt f="medir" n="Medir" />
            {ferr === "medir" ? <label className="cj-escala">Escala 1:<input inputMode="numeric" value={escala} placeholder="100" onChange={(e) => setEscala(e.target.value.replace(/\D/g, ""))} /></label> : null}
            <span className="cj-zoom"><button type="button" className="btn sm" aria-label="Afastar" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom / 1.5))}>−</button>
              <button type="button" className="btn sm" title="Ver a folha toda" onClick={() => setZoom(1)}>{Math.round(zoom * 100)} %</button>
              <button type="button" className="btn sm" aria-label="Aproximar" disabled={zoom >= 8} onClick={() => setZoom(Math.min(8, zoom * 1.5))}>+</button></span>
            <button type="button" className={cx("btn sm so-pc", notasAb && "on")} aria-pressed={notasAb} onClick={() => setNotasAb(!notasAb)}>Notas{notas.length ? " · " + notas.length : ""}</button>
            <button type="button" className={cx("btn sm", inteiro && "on")} aria-pressed={inteiro} onClick={() => { setInteiro(!inteiro); setZoom(1); }}>{inteiro ? "Sair do ecrã inteiro" : "Ecrã inteiro"}</button>
          </div>
          <div className={cx("cj-area", "f-" + ferr)} ref={area} tabIndex={0} aria-label="Desenho">
            {erro || (comp && fAnt.erro) ? <p className="muted cj-msg">Não foi possível abrir o ficheiro desta folha.</p> : !folha || (comp && !fAnt.folha) ? <p className="muted cj-msg">A abrir a folha…</p> : comp ? (
              <div className="cj-par">
                <figure><figcaption>Versão {ant!.versao}</figcaption><Tela folha={fAnt.folha!} mini={dAnt.mini} larg={largDe(fAnt.folha!)}>{dif ? <Marcas dif={dif} /> : null}</Tela></figure>
                <figure><figcaption>Versão {c.versao}{dif ? (dif.size ? " · mudou o que está marcado" : " · igual") : ""}</figcaption><Tela folha={folha} mini={d.mini} larg={largDe(folha)}>{dif ? <Marcas dif={dif} /> : null}</Tela></figure>
              </div>
            ) : (
              <Tela folha={folha} mini={d.mini} larg={largDe(folha)} onPointerDown={baixo} onPointerMove={mover} onPointerUp={cima} onPointerCancel={cima}>
                <svg className="cj-marcas" viewBox={`0 0 1000 ${(1000 * folha.alt) / folha.larg}`} aria-hidden="true">
                  {[...notas, ...(sitio ? [atual] : [])].filter((n) => n.w && n.h).map((n) => { const H = (1000 * folha.alt) / folha.larg; return <path key={n.id} d={nuvem(n.x! * 1000, n.y! * H, n.w! * 1000, n.h! * H)} />; })}
                  {medida ? <line x1={medida.x * 1000} y1={(medida.y * 1000 * folha.alt) / folha.larg} x2={(medida.x + medida.w) * 1000} y2={((medida.y + medida.h) * 1000 * folha.alt) / folha.larg} /> : null}
                </svg>
                {notas.map((n, i) => n.x === undefined ? null : <span key={n.id} className={cx("cj-pino", n.em && "env")} style={{ left: n.x * 100 + "%", top: n.y! * 100 + "%" }} title={n.texto}>{i + 1}</span>)}
                {sitio ? <span className="cj-pino novo" style={{ left: sitio.x! * 100 + "%", top: sitio.y! * 100 + "%" }}>{notas.length + 1}</span> : null}
                {medida ? <span className="cj-med" style={{ left: (medida.x + medida.w) * 100 + "%", top: (medida.y + medida.h) * 100 + "%" }}>{X.num(escala) ? metros.toFixed(2).replace(".", ",") + " m" : "indique a escala"}</span> : null}
              </Tela>
            )}
          </div>
          {ferr !== "ver" ? <p className="muted cj-ajuda">{ferr === "nota" ? "Clique no sítio do desenho onde quer a nota." : ferr === "nuvem" ? "Arraste à volta da zona que quer assinalar." : "Arraste de um ponto ao outro. A medida só está certa se o PDF estiver no tamanho real da folha e a escala for a deste desenho."}</p> : null}
        </section>
        <aside className="cj-notas" aria-label="Notas nesta folha">
          <div className="cj-notas-cab"><strong>Notas nesta folha</strong>{porEnviar.length ? <span className="muted">{porEnviar.length} por enviar</span> : null}</div>
          <ol>
            {notas.map((n, i) => { const tf = n.tarefaId && X.S.tarefas[n.tarefaId]; return (
              <li key={n.id}><span className={cx("cj-pino", n.em && "env")}>{i + 1}</span>
                <div><span className="cj-nota-t">{n.texto}</span><small className="muted">Para: {n.para || "equipa"}{tf ? " · tarefa" + (tf.estado === "feita" ? " feita" : tf.prazo ? " até " + X.fdate(tf.prazo) : " por fazer") : ""}{n.em ? " · " + (n.autor || "") + ", " + X.fdt(n.em) : ""}{n.m ? vistosDe(X, "notas-" + n.m).map((v: any) => <span key={v.id} title={quando(X, v.em)}> · revista por {v.nome}</span>) : null}</small></div>
                {n.em ? null : <button type="button" className="x" aria-label={"Apagar a nota " + (i + 1)} onClick={() => gravaNotas(porEnviar.filter((x) => x.id !== n.id))}>×</button>}</li>
            ); })}
            {!notas.length ? <li className="muted">Ainda não há notas nesta folha.</li> : null}
          </ol>
          {podeNotas ? (
            <div className="cj-nova-nota">
              <label htmlFor="cj-nota">{sitio ? "Nova nota, no sítio marcado" : "Nova nota (em «Nota» marca o sítio no desenho)"}</label>
              <textarea id="cj-nota" ref={txtRef} rows={2} placeholder="Escreva a nota…" value={texto} onChange={(e) => setTexto(e.target.value)} />
              <label htmlFor="cj-para">Para</label>
              <select id="cj-para" value={para} onChange={(e) => setPara(e.target.value)}><option value="">Equipa</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
              <div className="cj-nota-b">{podeTarefa ? <button type="button" className="btn sm" onClick={() => guardarNota(true)}>Criar tarefa</button> : null}<button type="button" className="btn sm primary" onClick={() => guardarNota(false)}>Guardar nota</button></div>
              <small className="muted">As notas por enviar ficam só neste aparelho.</small>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
