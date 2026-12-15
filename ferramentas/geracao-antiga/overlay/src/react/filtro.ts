import { useEffect, useSyncExternalStore } from "react";
import { L, refresh } from "./bridge";

// Filtro "Todas as obras", comum aos ecrãs (presenças, fotos, diário, desenhos, tarefas, planeamento, faturação…).
// Vazio = todas as obras. Guardado no browser, para se manter ao mudar de ecrã.
const K = "lpjcdb-filtro-obra";
let valor = "";
try { valor = localStorage.getItem(K) || ""; } catch (e) { /* sem armazenamento */ }
const subs = new Set<() => void>();

// Os ecrãs antigos têm o seu próprio filtro de obra em "ui": passam a seguir este.
function aplicarAntigos(id: string) {
  const X = L();
  if (!X || !X.ui) return;
  X.ui.presObra = id; X.ui.fatObra = id; X.ui.mapaObra = id; X.ui.histObra = id;
}
export function filtroObra(): string { return valor; }
export function setFiltroObra(id: string, redesenhar = true) {
  valor = id || "";
  try { localStorage.setItem(K, valor); } catch (e) { /* sem armazenamento */ }
  aplicarAntigos(valor);
  subs.forEach((f) => f());
  const X = L();
  if (redesenhar && X && X.render) X.render(); else refresh();
}
export function useFiltroObra(): string {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => valor);
}
// Para ecrãs com filtro próprio: acompanham o filtro comum quando ele muda.
export function useSeguirFiltro(aplicar: (id: string) => void) {
  const f = useFiltroObra();
  useEffect(() => { aplicar(f); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [f]);
}
export function prepararFiltro() { aplicarAntigos(valor); }

// Obras mais usadas: conta as vezes que cada obra é aberta.
const KU = "lpjcdb-obras-uso";
export function contarUsoObra(id: string) {
  try {
    const m = JSON.parse(localStorage.getItem(KU) || "{}");
    m[id] = (m[id] || 0) + 1;
    localStorage.setItem(KU, JSON.stringify(m));
  } catch (e) { /* sem armazenamento */ }
}
export function usoObras(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(KU) || "{}"); } catch (e) { return {}; }
}
