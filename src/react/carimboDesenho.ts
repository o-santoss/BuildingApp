import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { chave } from "./Desenhos";

// Carimbo na folha ao abrir ou descarregar um desenho (02/01/2027), para quem está na obra saber se pode construir por ela:
// aprovado (com a data da aprovação), em estudo ou substituído. O ficheiro guardado nunca muda.
// Fica numa etiqueta junto à margem de cima, fora da legenda; o substituído leva também a marca na diagonal.
type Cor = [number, number, number];
type Carimbo = { texto: string; nota: string; cor: Cor; diagonal?: string };
const VERDE: Cor = [0.271, 0.302, 0.18], TERRA: Cor = [0.549, 0.333, 0.243], VERMELHO: Cor = [0.8, 0.1, 0.1];

export function carimboDe(X: any, d: any, en = false): Carimbo {
  const dia = (x: any) => (x ? X.fdate(String(x).slice(0, 10)) : ""), rev = "Rev. " + (d.revisao || "0");
  if (d.estado === "aprovado") return { cor: VERDE, texto: [en ? "APPROVED FOR CONSTRUCTION" : "APROVADO PARA OBRA", dia(d.aprovadoEm), rev].filter(Boolean).join(" · "), nota: en ? "Check in the app that this is the latest version before building." : "Confirme na app se é a última versão antes de construir." };
  if (d.estado === "substituido") {
    const atual = X.S.desenhos[d.substituidoPor] || X.list("desenhos").find((x: any) => chave(x) === chave(d) && x.estado === "aprovado");
    // foi substituído no dia em que a revisão seguinte foi aprovada
    return { cor: VERMELHO, diagonal: "SUBSTITUÍDO", texto: ["SUBSTITUÍDO", dia(atual && atual.aprovadoEm), rev].filter(Boolean).join(" · "), nota: (atual ? "Substituído pela rev. " + (atual.revisao || "0") + ". " : "") + "Não usar em obra." };
  }
  return { cor: TERRA, texto: (en ? "UNDER STUDY · DO NOT BUILD" : "EM ESTUDO · NÃO CONSTRUIR") + " · " + rev, nota: (en ? "Not approved. Printed on " : "Ainda não aprovado. Tirado da app a ") + dia(X.today()) + "." };
}

// A letra do PDF só tem os caracteres latinos; um símbolo fora disso não pode impedir o carimbo.
const latino = (s: string) => s.replace(/[^\x20-\x7e\xa0-\xff]/g, "-");

export async function carimbar(blob: Blob, c: Carimbo): Promise<Blob> {
  const texto = latino(c.texto), nota = latino(c.nota);
  if (await cabecalhoPdf(blob)) {
    const pdf = await PDFDocument.load(await blob.arrayBuffer()); // um PDF protegido dá erro: quem chama decide
    const neg = await pdf.embedFont(StandardFonts.HelveticaBold), nor = await pdf.embedFont(StandardFonts.Helvetica);
    for (const pg of pdf.getPages()) {
      // a folha como se vê: (u, v) a partir do canto de baixo à esquerda, mesmo que o PDF venha rodado ou recortado
      const cx = pg.getCropBox(), rot = ((pg.getRotation().angle % 360) + 360) % 360, deitada = rot === 90 || rot === 270;
      const L = deitada ? cx.height : cx.width, A = deitada ? cx.width : cx.height;
      const em = (u: number, v: number) => {
        const [x, y] = rot === 90 ? [cx.width - v, u] : rot === 180 ? [cx.width - u, cx.height - v] : rot === 270 ? [v, cx.height - u] : [u, v];
        return { x: cx.x + x, y: cx.y + y };
      };
      const cor = rgb(...c.cor);
      if (c.diagonal) {
        const tam = Math.min(L, A) / 7, w = neg.widthOfTextAtSize(c.diagonal, tam), ang = Math.atan2(A, L);
        pg.drawText(c.diagonal, {
          ...em(L / 2 - (w / 2) * Math.cos(ang) + (tam / 3) * Math.sin(ang), A / 2 - (w / 2) * Math.sin(ang) - (tam / 3) * Math.cos(ang)),
          size: tam, font: neg, color: cor, opacity: 0.35, rotate: degrees((ang * 180) / Math.PI + rot),
        });
      }
      // letra de cerca de 3 mm numa folha grande; mais pequena se não couber
      const larg = (t: number) => neg.widthOfTextAtSize(texto, t) + nor.widthOfTextAtSize(nota, t) + t * 3.4;
      const t = Math.min(11, (11 * L * 0.86) / larg(11)), alt = t * 1.7, u = L * 0.07, v = A - 11 - alt; // 4 mm da borda, para a impressora não cortar
      pg.drawRectangle({ ...em(u, v), width: larg(t), height: alt, color: rgb(1, 1, 1), borderColor: cor, borderWidth: 0.8, rotate: degrees(rot) });
      const wt = neg.widthOfTextAtSize(texto, t);
      pg.drawRectangle({ ...em(u, v), width: wt + t * 1.6, height: alt, color: cor, rotate: degrees(rot) });
      pg.drawText(texto, { ...em(u + t * 0.8, v + t * 0.52), size: t, font: neg, color: rgb(1, 1, 1), rotate: degrees(rot) });
      pg.drawText(nota, { ...em(u + wt + t * 2.4, v + t * 0.52), size: t, font: nor, color: rgb(0.15, 0.15, 0.15), rotate: degrees(rot) });
    }
    return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
  }
  if ((blob.type || "").startsWith("image/")) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = document.createElement("canvas"), cor = `rgb(${c.cor.map((x) => Math.round(x * 255)).join(",")})`;
      k.width = img.naturalWidth; k.height = img.naturalHeight;
      const g = k.getContext("2d");
      if (!g) throw new Error("sem imagem");
      g.drawImage(img, 0, 0); g.textBaseline = "middle";
      if (c.diagonal) {
        g.save(); g.translate(k.width / 2, k.height / 2); g.rotate(-Math.atan2(k.height, k.width));
        g.font = `bold ${Math.max(16, Math.min(k.width, k.height) / 7)}px sans-serif`; g.fillStyle = cor; g.globalAlpha = 0.35; g.textAlign = "center"; g.fillText(c.diagonal, 0, 0); g.restore();
      }
      const med = (t: number) => { g.font = `bold ${t}px sans-serif`; const a = g.measureText(texto).width; g.font = `${t}px sans-serif`; return [a, g.measureText(nota).width]; };
      const [a1, n1] = med(20), t = Math.min(k.width / 90, (20 * k.width * 0.86) / (a1 + n1 + 68)), [a, n] = med(t), x = k.width * 0.07, y = t * 0.6, alt = t * 1.7;
      g.fillStyle = "#fff"; g.fillRect(x, y, a + n + t * 3.4, alt); g.strokeStyle = cor; g.lineWidth = Math.max(1, t / 14); g.strokeRect(x, y, a + n + t * 3.4, alt);
      g.fillStyle = cor; g.fillRect(x, y, a + t * 1.6, alt);
      g.font = `bold ${t}px sans-serif`; g.fillStyle = "#fff"; g.fillText(texto, x + t * 0.8, y + alt / 2);
      g.font = `${t}px sans-serif`; g.fillStyle = "#262626"; g.fillText(nota, x + a + t * 2.4, y + alt / 2);
      return await new Promise<Blob>((res, rej) => k.toBlob((b) => (b ? res(b) : rej(new Error("sem imagem"))), "image/png"));
    } finally { URL.revokeObjectURL(url); }
  }
  throw new Error("formato sem carimbo");
}
async function cabecalhoPdf(b: Blob) {
  try { return new TextDecoder().decode(await b.slice(0, 5).arrayBuffer()) === "%PDF-"; } catch (e) { return false; }
}

// O ficheiro de um desenho, já com o carimbo. Um substituído nunca sai sem marca; os outros, se o PDF estiver protegido, saem como estão.
export async function desenhoCarimbado(X: any, d: any, en = false): Promise<{ b: Blob; marcado: boolean }> {
  const b = await X.axBlob(d.anexo);
  if (!b) throw new Error("sem ficheiro");
  try { return { b: await carimbar(b, carimboDe(X, d, en)), marcado: true }; } catch (e) { if (d.estado === "substituido") throw e; return { b, marcado: false }; }
}

// Abrir num separador novo (aprovados e em estudo). O separador abre logo no clique, senão o browser bloqueia-o.
export async function abrirDesenho(X: any, d: any, en = false) {
  const w = window.open("about:blank", "_blank");
  if (w) try { w.document.title = d.numero || "Desenho"; w.document.body.textContent = en ? "Opening the drawing…" : "A abrir o desenho…"; } catch (e) { /* sem acesso ao separador */ }
  try {
    const { b, marcado } = await desenhoCarimbado(X, d, en), u = URL.createObjectURL(b);
    if (w) w.location.href = u; else window.location.href = u;
    setTimeout(() => URL.revokeObjectURL(u), 600000);
    if (!marcado) X.toast(en ? "Opened without the stamp: this file is protected." : "Abriu sem carimbo: este ficheiro está protegido ou não é PDF nem imagem.");
  } catch (e) { if (w) w.close(); X.toast(en ? "Could not open the drawing." : "Não foi possível abrir o desenho."); }
}
// o ecrã antigo da obra (cDes) abre os desenhos pela ação «anexo»: que saiam também com o carimbo
(window as any).LPJ_abrirDesenho = (d: any) => abrirDesenho((window as any).LPJ, d);
