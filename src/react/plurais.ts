// Plurais certos em todo o ecrã (16/12/2026): «1 documento», «3 documentos», nunca «documento(s)».
// Muitos textos antigos ainda escrevem «(s)» ou «(es)». Em vez de os mudar um a um, esta peça corrige o texto
// que aparece no ecrã, pelo número que o antecede na mesma frase.
const RE = /(\d[\d\s.]*)|([A-Za-zÀ-ÿ]+)\((e?s)\)/g;
function corrigir(t: string): string {
  if (t.indexOf("(s)") < 0 && t.indexOf("(es)") < 0) return t;
  let n: number | null = null;
  return t.replace(RE, (m, num, pal, suf) => {
    if (num !== undefined) { n = Number(String(num).replace(/[\s.]/g, "")); return m; }
    const um = n === 1;
    return um ? pal : pal + suf;
  });
}
function tratar(no: Node) {
  if (no.nodeType === 3) {
    const v = no.nodeValue || "";
    if (v.indexOf("(s)") >= 0 || v.indexOf("(es)") >= 0) { const c = corrigir(v); if (c !== v) no.nodeValue = c; }
    return;
  }
  if (no.nodeType !== 1) return;
  const el = no as Element;
  if (el.closest("script,style,textarea,input,[contenteditable]")) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let t: Node | null;
  while ((t = w.nextNode())) tratar(t);
}
export function instalarPlurais() {
  if (typeof document === "undefined" || (window as any).__plurais) return;
  (window as any).__plurais = true;
  const ob = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "characterData") tratar(m.target);
      else m.addedNodes.forEach(tratar);
    }
  });
  const ir = () => { tratar(document.body); ob.observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.body) ir(); else document.addEventListener("DOMContentLoaded", ir);
}
