import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

// Marca "SUBSTITUÍDO" num desenho antigo antes de o abrir ou descarregar, para ninguém construir por ele.
// PDF: texto na diagonal e faixa no topo de cada página. Imagem: o mesmo desenhado por cima.
export async function marcarSubstituido(blob: Blob, info: { numero: string; revisao: string; porRevisao?: string; data: string }): Promise<Blob> {
  const aviso = "SUBSTITUÍDO";
  const faixa = `Desenho ${info.numero} rev. ${info.revisao} SUBSTITUÍDO${info.porRevisao ? " pela rev. " + info.porRevisao : ""}. Não usar em obra. Descarregado a ${info.data}.`;
  const tipo = blob.type || "";
  if (tipo === "application/pdf" || (await cabecalhoPdf(blob))) {
    const pdf = await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
    const f = await pdf.embedFont(StandardFonts.HelveticaBold);
    for (const pg of pdf.getPages()) {
      const { width, height } = pg.getSize();
      const tam = Math.min(width, height) / 7;
      const w = f.widthOfTextAtSize(aviso, tam);
      const ang = Math.atan2(height, width);
      pg.drawText(aviso, {
        x: width / 2 - (w / 2) * Math.cos(ang) + (tam / 2) * Math.sin(ang),
        y: height / 2 - (w / 2) * Math.sin(ang) - (tam / 2) * Math.cos(ang),
        size: tam, font: f, color: rgb(0.8, 0.1, 0.1), opacity: 0.35, rotate: degrees((ang * 180) / Math.PI),
      });
      const t2 = Math.max(7, Math.min(11, width / 80));
      pg.drawRectangle({ x: 0, y: height - t2 * 2.4, width, height: t2 * 2.4, color: rgb(0.8, 0.1, 0.1), opacity: 0.9 });
      pg.drawText(faixa, { x: t2, y: height - t2 * 1.6, size: t2, font: f, color: rgb(1, 1, 1), maxWidth: width - 2 * t2 });
    }
    return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
  }
  if (tipo.startsWith("image/")) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext("2d");
      if (!g) return blob;
      g.drawImage(img, 0, 0);
      const tam = Math.max(16, Math.min(c.width, c.height) / 7);
      g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-Math.atan2(c.height, c.width));
      g.font = `bold ${tam}px sans-serif`; g.fillStyle = "rgba(204,26,26,0.35)"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(aviso, 0, 0); g.restore();
      const t2 = Math.max(12, c.width / 60);
      g.fillStyle = "rgba(204,26,26,0.9)"; g.fillRect(0, 0, c.width, t2 * 2.2);
      g.font = `bold ${t2}px sans-serif`; g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "middle";
      g.fillText(faixa, t2, t2 * 1.1, c.width - 2 * t2);
      return await new Promise<Blob>((res) => c.toBlob((b) => res(b || blob), "image/png"));
    } finally { URL.revokeObjectURL(url); }
  }
  return blob;
}
async function cabecalhoPdf(b: Blob) {
  try { return new TextDecoder().decode(await b.slice(0, 5).arrayBuffer()) === "%PDF-"; } catch (e) { return false; }
}
