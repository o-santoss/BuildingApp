// Datas sempre em dd/mm/aaaa (16/12/2026).
// As caixas de data do browser seguem a língua do Chrome (em inglês aparece 12/16/2026).
// Mantemos a caixa do browser (o valor continua aaaa-mm-dd para o resto da app) e, quando não está a ser
// editada, mostramos por cima a data em dd/mm/aaaa. Ao clicar, abre o calendário.
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const fmt = (v: string) => { const m = ISO.exec(v || ""); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };
// Horas sempre em 24 h (17:00, não 05:00 PM).
const fmtH = (v: string) => { const m = /^(\d{2}):(\d{2})/.exec(v || ""); return m ? m[1] + ":" + m[2] : ""; };
const TIPOS = (t: string) => t === "date" || t === "time";
const SEL = 'input[type="date"],input[type="time"]';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

function pintar(el: HTMLInputElement) {
  if (!el || !TIPOS(el.type) || !el.isConnected) return;
  const hora = el.type === "time";
  const cs = getComputedStyle(el);
  const t = hora ? fmtH(el.value) : fmt(el.value);
  const fs = parseFloat(cs.fontSize) || 14;
  const h = Math.ceil(fs * 1.5);
  const cor = t ? cs.color : "#8D949F";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="${h}"><text x="0" y="${(h / 2 + fs * 0.35).toFixed(1)}" font-family="${esc(cs.fontFamily)}" font-size="${fs}" font-weight="${cs.fontWeight}" fill="${esc(cor)}">${t || (hora ? "--:--" : "dd/mm/aaaa")}</text></svg>`;
  el.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  el.style.backgroundRepeat = "no-repeat";
  el.style.backgroundPosition = `${cs.paddingLeft} center`;
  if (!el.classList.contains("dmy")) el.classList.add("dmy");
  if (!el.title) el.title = hora ? "Hora (00:00 a 23:59)" : "Data (dia/mês/ano)";
}
const todas = () => document.querySelectorAll<HTMLInputElement>(SEL).forEach(pintar);
function procurar(n: Node) {
  if (n.nodeType !== 1) return;
  const e = n as Element;
  if (e.tagName === "INPUT") pintar(e as HTMLInputElement);
  else e.querySelectorAll<HTMLInputElement>(SEL).forEach(pintar);
}

export function instalarDatas() {
  const w = window as any;
  if (typeof document === "undefined" || w.__datasDmy) return;
  w.__datasDmy = true;
  // Só nos browsers com caixa de data do Chrome/Edge (onde se pode esconder o texto do browser).
  if (!/Chrome\/|Edg\//.test(navigator.userAgent)) return;
  document.documentElement.classList.add("datas-dmy");
  // Quando a app muda o valor por código (React ou ecrãs antigos), volta a pintar.
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (d && d.set && d.get) {
    Object.defineProperty(HTMLInputElement.prototype, "value", {
      configurable: true, enumerable: d.enumerable, get: d.get,
      set(v: string) { d.set!.call(this, v); if (TIPOS(this.type)) queueMicrotask(() => pintar(this)); },
    });
  }
  ["input", "change", "blur"].forEach((ev) => document.addEventListener(ev, (e) => { const t = e.target as HTMLInputElement; if (t && TIPOS(t.type)) pintar(t); }, true));
  // Clicar na caixa abre o calendário (escrever à mão continua possível).
  document.addEventListener("click", (e) => { const t = e.target as any; if (t && TIPOS(t.type) && !t.disabled && !t.readOnly && t.showPicker) { try { t.showPicker(); } catch (x) { /* o browser não deixou */ } } }, true);
  const ir = () => {
    todas();
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === "attributes") { if (m.target === document.documentElement || m.target === document.body) todas(); else pintar(m.target as HTMLInputElement); }
        else m.addedNodes.forEach(procurar);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["value", "class", "data-tema", "data-theme"] });
  };
  if (document.body) ir(); else document.addEventListener("DOMContentLoaded", ir);
}
