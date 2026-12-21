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

// Projeto aberto (17/12/2026): tudo o que é de um projeto vive dentro dele. Ao abrir uma obra (#obra-<id>)
// o projeto fica aberto; os ecrãs de projeto (tarefas, fotos, desenhos…) mostram-se dentro dele, filtrados.
// Ao ir para uma página da empresa (Hoje, Projetos, Agenda, Admin…) o projeto fecha.
export const ROTAS_PROJETO = ["tarefas", "presencas", "fotos", "diario", "ocorrencias", "materiais", "desenhos", "fichas", "perguntas", "documentos", "contactos", "hoje"];
const KP = "lpjcdb-projeto-aberto";
let aberto = "";
try { aberto = sessionStorage.getItem(KP) || ""; } catch (e) { /* sem armazenamento */ }
function seguirRota(inicio = false) {
  const r = (typeof location !== "undefined" ? location.hash : "").replace(/^#/, "").split(/[?&/]/)[0];
  const antes = aberto;
  if (r.startsWith("obra-")) aberto = r.slice(5);
  else if (!ROTAS_PROJETO.includes(r)) aberto = "";
  if (aberto === antes) return;
  try { sessionStorage.setItem(KP, aberto); } catch (e) { /* sem armazenamento */ }
  if (aberto && !inicio) setFiltroObra(aberto, false);
}
if (typeof window !== "undefined") { (window as any).LPJ_PROJETO_ABERTO = projetoAberto; seguirRota(true); window.addEventListener("hashchange", () => seguirRota()); }
// Sair da obra: ao carregar no menu principal (barra do lado ou barra de baixo) a obra fecha, mesmo que o
// destino seja um ecrã que também existe dentro das obras (Presenças, por exemplo).
export function fecharProjeto() {
  if (!aberto) return;
  aberto = "";
  try { sessionStorage.setItem(KP, ""); } catch (e) { /* sem armazenamento */ }
}
if (typeof document !== "undefined") document.addEventListener("click", (e) => {
  const el = e.target as HTMLElement | null;
  if (el && el.closest && el.closest(".rail-i, #barra-baixo a, #barra-baixo button, .mais-coluna a") && !el.closest(".rail-ob") && aberto) { fecharProjeto(); setTimeout(refresh, 0); }
}, true);
// O projeto aberto agora (vazio quando se está numa página da empresa).
export function projetoAberto(route?: string): string {
  const r = String(route || "");
  if (r.startsWith("obra-")) return r.slice(5);
  return ROTAS_PROJETO.includes(r) ? aberto : "";
}
