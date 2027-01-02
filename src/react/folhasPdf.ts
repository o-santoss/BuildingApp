// Ler as folhas de um PDF ou imagem (01/01/2027): desenhar, ler a legenda, separar e comparar.
// O pdf.js (Mozilla) só é descarregado quando alguém abre ou carrega um desenho.
import { PDFDocument } from "pdf-lib";
type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let lib: Promise<PdfJs> | null = null;
function pdfjs() {
  if (!lib) {
    lib = import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).href;
      return m;
    });
    lib.catch(() => { lib = null; }); // sem rede: tenta outra vez da próxima
  }
  return lib;
}

export type Tipo = "planta" | "alcado" | "corte" | "pormenor" | "mapa" | "outro" | "capa";
export const TIPOS: [Tipo, string, string][] = [
  ["planta", "Planta", "Plantas"], ["alcado", "Alçado", "Alçados"], ["corte", "Corte", "Cortes"],
  ["pormenor", "Pormenor", "Pormenores"], ["mapa", "Mapa", "Mapas"], ["outro", "Outro", "Outros"], ["capa", "Capa", "Capas"],
];
const semAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function tipoDe(titulo: string): Tipo {
  const t = semAcentos(titulo);
  if (/\b(capa|indice|lista de desenhos|folha de rosto)\b/.test(t)) return "capa";
  if (/\b(pormenor|pormenores|detalhe|detalhes)\b/.test(t)) return "pormenor";
  if (/\b(mapa|quadro) de\b/.test(t)) return "mapa";
  if (/\b(alcado|alcados|fachada|fachadas)\b/.test(t)) return "alcado";
  if (/\b(corte|cortes|perfil|perfis)\b/.test(t)) return "corte";
  if (/\b(planta|plantas|cobertura|implantacao|localizacao|piso|levantamento)\b/.test(t)) return "planta";
  return "outro";
}
// «A-101 Planta piso 0» → número A-101 e título «Planta piso 0»
export const lerNome = (nome: string) => {
  const b = nome.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const m = b.match(/^([A-Za-z]{0,5}[-.\s]?\d{1,4}(?:[-.]\d{1,3})?)(?=$|[\s\-–·.:])\s*[-–·.:]?\s*(.*)$/);
  return m ? { numero: m[1].replace(/\s+/g, "-").toUpperCase(), titulo: m[2].trim() } : { numero: "", titulo: b };
};

export type Texto = { s: string; x: number; y: number; h: number }; // posição e altura de 0 a 1 na folha
const NUM = /^(?:(?:des(?:enho)?|folha|n)\.?\s*(?:n\.?\s*)?[ºo°]?\s*:?\s*)?([A-Z]{1,4}[-. ]?\d{2,4}(?:[.-]\d{1,3})?|\d{2,3}[.-]\d{2,3})$/i;
const TITULO = /\b(planta|alcado|corte|pormenor|detalhe|mapa|cobertura|implantacao|localizacao|perfil|fachada|quadro de|capa|indice)/;
// Lê número e título em todas as folhas de um ficheiro. A legenda costuma estar em baixo ou à direita, por isso esses
// textos pesam mais; um código repetido na maioria das folhas é o do projeto, não o do desenho.
// Campos da legenda com nome («Desenho Nº», «Título Desenho»…): o valor está por baixo do nome, na mesma coluna, ou ao lado.
const ROT_NUM = [/^(desenho n|n do desenho|n de desenho|numero do desenho|numero de desenho|desenho numero|folha n|n da folha)$/, /^(drawing number|drawing no|sheet number|sheet no)$/];
const ROT_TIT = [/^(titulo( do| de)? desenho|titulo da folha|nome do desenho|designacao( do desenho)?|desenho)$/, /^(drawing name|drawing title|sheet name|sheet title)$/];
const ROT_OUTROS = /^(titulo|title|escalas?|scale|data|date|codigo|code|equipa( tecnica)?|team|fase|stage|phase|disciplina|discipline|especialidade|localizacao|local|location|projec?to|project( title| name)?|promotor|requerente|cliente|client|owner|revisao|revision|rev|folha|sheet|numero|number|n)$/;
const rotulo = (s: string) => semAcentos(s).replace(/[º°ª.:#/]/g, " ").replace(/\bno\b/g, "n").replace(/\bn o\b/g, "n").replace(/\s+/g, " ").trim();
const ehRotulo = (s: string) => { const r = rotulo(s); return ROT_OUTROS.test(r) || [...ROT_NUM, ...ROT_TIT].some((x) => x.test(r)); };
function campo(ts: Texto[], rot: RegExp[], serve: (s: string) => boolean): string {
  for (const re of rot) for (const l of ts) {
    if (!re.test(rotulo(l.s))) continue;
    const c = ts.filter((t) => t !== l && serve(t.s.trim()) && !ehRotulo(t.s));
    const baixo = c.filter((t) => Math.abs(t.x - l.x) < 0.02 && t.y > l.y && t.y - l.y < 0.03 + t.h).sort((a, b) => a.y - b.y)[0];
    const lado = c.filter((t) => Math.abs(t.y - l.y) < Math.max(t.h, l.h) && t.x > l.x && t.x - l.x < 0.12).sort((a, b) => a.x - b.x)[0];
    const v = baixo || lado;
    if (!v) continue;
    // um título comprido pode ocupar mais linhas, com a mesma letra
    let txt = v.s.trim(), y = v.y;
    if (rot === ROT_TIT) for (const t of c.filter((t) => t.y > v.y && Math.abs(t.x - v.x) < 0.01 && Math.abs(t.h - v.h) < 0.0008).sort((a, b) => a.y - b.y)) { if (t.y - y > v.h * 1.7) break; txt += " " + t.s.trim(); y = t.y; }
    return txt;
  }
  return "";
}
const ehNumero = (s: string) => /^(?=.*\d)[A-Z]{0,5}[-. ]?\d{1,4}(?:[.\-/]\d{1,3}){0,3}[A-Z]?$/i.test(s);
export function lerLegendas(folhas: { textos: Texto[]; rotulo: string }[]) {
  const peso = (t: Texto) => t.h * 12 + Math.max(t.x, 0.35) + Math.max(t.y, 0.35);
  const cods = folhas.map((f) => f.textos.map((t) => ({ t, n: (t.s.trim().match(NUM) || [])[1] })).filter((c) => c.n));
  const vezes: Record<string, number> = {};
  cods.forEach((c) => new Set(c.map((x) => x.n!.toUpperCase())).forEach((n) => { vezes[n] = (vezes[n] || 0) + 1; }));
  const repetido = (n: string) => folhas.length > 2 && vezes[n.toUpperCase()] > folhas.length / 2;
  // primeiro o que a legenda diz; só depois o nome nos marcadores do PDF e, no fim, o que parecer um número ou um título
  const legN = folhas.map((f) => campo(f.textos, ROT_NUM, ehNumero)), legT = folhas.map((f) => campo(f.textos, ROT_TIT, (s) => /\p{L}{3}/u.test(s)));
  const dif = (l: string[]) => folhas.length < 3 || new Set(l.filter(Boolean)).size > 1; // igual em todas: não é o do desenho
  const usaN = dif(legN), usaT = dif(legT);
  return folhas.map((f, i) => {
    const ln = usaN ? legN[i] : "", lt = usaT ? legT[i] : "";
    const r = lerNome(f.rotulo);
    const cod = cods[i].filter((c) => !repetido(c.n!)).sort((a, b) => peso(b.t) - peso(a.t))[0];
    const tit = f.textos.filter((t) => t.s.trim().length < 90 && TITULO.test(semAcentos(t.s))).sort((a, b) => peso(b) - peso(a))[0];
    const numero = (ln ? ln.replace(/\s+/g, "-").toUpperCase() : "") || r.numero || (cod ? cod.n!.replace(/\s+/g, "-").toUpperCase() : "");
    const titulo = lt || (r.numero || !tit ? r.titulo : "") || (tit ? tit.s.trim() : "");
    const capa = tipoDe(titulo) === "capa" || (!numero && i === 0 && folhas.length > 1 && !(tit && tipoDe(tit.s) !== "capa"));
    return { numero: capa ? "" : numero, titulo: titulo || (capa ? "Capa" : ""), tipo: capa ? ("capa" as Tipo) : tipoDe(titulo) };
  });
}

const ehPdf = async (b: Blob) => b.type === "application/pdf" || new TextDecoder().decode(await b.slice(0, 5).arrayBuffer()) === "%PDF-";
// Uma folha pronta a desenhar: «larg» e «alt» em pontos (1/72 de polegada) no PDF, em pixels na imagem.
export type Folha = { larg: number; alt: number; mm: number; textos: () => Promise<Texto[]>; desenhar: (c: HTMLCanvasElement, largura: number) => { pronto: Promise<void>; parar: () => void } };
export type Documento = { folhas: number; rotulos: string[]; folha: (i: number) => Promise<Folha>; fechar: () => void };

export async function abrirFicheiro(b: Blob): Promise<Documento> {
  if (!(await ehPdf(b))) {
    const url = URL.createObjectURL(b);
    const img = new Image();
    try { await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("imagem")); img.src = url; }); } catch (e) { URL.revokeObjectURL(url); throw e; }
    const larg = img.naturalWidth, alt = img.naturalHeight;
    return {
      folhas: 1, rotulos: [""], fechar: () => URL.revokeObjectURL(url),
      folha: async () => ({
        larg, alt, mm: 0, textos: async () => [],
        desenhar: (c, w) => { c.width = Math.round(w); c.height = Math.round((w * alt) / larg); c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); return { pronto: Promise.resolve(), parar: () => {} }; },
      }),
    };
  }
  const m = await pdfjs();
  const tarefa = m.getDocument({ data: new Uint8Array(await b.arrayBuffer()), isEvalSupported: false });
  const doc = await tarefa.promise;
  const rotulos: string[] = Array.from({ length: doc.numPages }, () => "");
  // os marcadores do PDF trazem o nome dos layouts do Archicad
  const marcas = async (l: any[]): Promise<void> => {
    for (const o of l || []) {
      try {
        const d = typeof o.dest === "string" ? await doc.getDestination(o.dest) : o.dest;
        const i = d && d[0] ? await doc.getPageIndex(d[0]) : -1;
        if (i >= 0 && !rotulos[i]) rotulos[i] = String(o.title || "").trim();
      } catch (e) { /* marcador sem destino */ }
      await marcas(o.items);
    }
  };
  try { await marcas(await doc.getOutline()); } catch (e) { /* sem marcadores */ }
  return {
    folhas: doc.numPages, rotulos, fechar: () => { tarefa.destroy(); },
    folha: async (i) => {
      const pg = await doc.getPage(i + 1);
      const v = pg.getViewport({ scale: 1 });
      return {
        larg: v.width, alt: v.height, mm: 25.4 / 72,
        textos: async () => (await pg.getTextContent()).items.filter((t: any) => t.str && t.str.trim()).map((t: any) => {
          const [x, y] = v.convertToViewportPoint(t.transform[4], t.transform[5]);
          return { s: t.str, x: x / v.width, y: y / v.height, h: Math.hypot(t.transform[2], t.transform[3]) / v.height };
        }),
        desenhar: (c, w) => {
          const vp = pg.getViewport({ scale: w / v.width });
          c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          const r = pg.render({ canvasContext: c.getContext("2d")!, viewport: vp });
          return { pronto: r.promise, parar: () => r.cancel() };
        },
      };
    },
  };
}

async function tela(f: Folha, largura: number) {
  const c = document.createElement("canvas");
  await f.desenhar(c, largura).pronto;
  return c;
}
// Miniatura guardada com o desenho, para a lista não ter de descarregar os ficheiros (poucos KB).
export async function miniatura(f: Folha) { return (await tela(f, f.larg >= f.alt ? 220 : 150)).toDataURL("image/jpeg", 0.6); }

// Grelha de sítios onde duas folhas diferem (null: não deu para comparar).
export const COL = 48, LIN = 34;
export async function diferencas(a: Folha, b: Folha): Promise<Set<number> | null> {
  if (Math.abs(a.larg / a.alt - b.larg / b.alt) > 0.02) return null;
  const W = 1200, H = Math.round((W * a.alt) / a.larg);
  const px = async (f: Folha) => {
    const t = await tela(f, W), c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(t, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  const p = await px(a), q = await px(b), r = new Set<number>();
  for (let i = 0; i < p.length; i += 4) {
    if (Math.abs(p[i] + p[i + 1] + p[i + 2] - q[i] - q[i + 1] - q[i + 2]) > 150) {
      const n = i / 4;
      r.add(Math.floor((Math.floor(n / W) / H) * LIN) * COL + Math.floor(((n % W) / W) * COL));
    }
  }
  return r;
}
// Que folhas mudaram mesmo: o que muda em quase todas (data e versão na legenda) não conta.
export function mudaram(dif: (Set<number> | null)[]) {
  const ok = dif.filter((d): d is Set<number> => !!d), vezes: Record<number, number> = {};
  ok.forEach((d) => d.forEach((c) => { vezes[c] = (vezes[c] || 0) + 1; }));
  return dif.map((d) => !d || [...d].some((c) => ok.length < 3 || vezes[c] < ok.length * 0.8));
}

// Separar: cada folha fica num PDF próprio, para quem só vê as aprovadas não receber as outras no mesmo ficheiro.
export async function separar(f: File, paginas: number[]): Promise<Record<number, Blob>> {
  const doc = await PDFDocument.load(await f.arrayBuffer());
  const r: Record<number, Blob> = {};
  for (const i of paginas) {
    const um = await PDFDocument.create();
    um.addPage((await um.copyPages(doc, [i]))[0]);
    r[i] = new Blob([(await um.save()) as BlobPart], { type: "application/pdf" });
  }
  return r;
}
export async function juntar(blobs: Blob[]): Promise<Blob> {
  const tudo = await PDFDocument.create();
  for (const b of blobs) {
    if (await ehPdf(b)) {
      const d = await PDFDocument.load(await b.arrayBuffer());
      (await tudo.copyPages(d, d.getPageIndices())).forEach((p) => tudo.addPage(p));
    } else {
      const bytes = await b.arrayBuffer();
      const img = b.type === "image/png" ? await tudo.embedPng(bytes) : await tudo.embedJpg(bytes);
      tudo.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    }
  }
  return new Blob([(await tudo.save()) as BlobPart], { type: "application/pdf" });
}
