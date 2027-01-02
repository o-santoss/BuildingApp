import { useSyncExternalStore } from "react";

// Acesso aos dados e funções da aplicação (definidos em public/legacy, ver window.LPJ).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const L = (): any => (window as any).LPJ;

// Os ecrãs React voltam a desenhar-se sempre que a aplicação muda dados (render()).
let tick = 0;
const subs = new Set<() => void>();
export function refresh() {
  tick++;
  subs.forEach((f) => f());
}
export function useLegacy() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => tick,
  );
}

// Ecrã React ativo dentro de #view: "portal" (dono de obra) ou "hoje" (obra do dia).
export type Screen = "perfil" | "notificacoes" | "fichas" | "perguntas" | "ocorrencias" | "materiais" | "maquinas" | "contactos" | "agenda" | "equipas" | "documentos" | "tesouraria" | "fatmovel" | "portal" | "equip" | "equipficha" | "hoje" | "resumo" | "fotos" | "diario" | "obras" | "obra" | "plan" | "tarefas" | "desenhos" | "mensagens" | null;
let screen: Screen = null;
const screenSubs = new Set<() => void>();
export function useScreen() {
  return useSyncExternalStore(
    (f) => {
      screenSubs.add(f);
      return () => screenSubs.delete(f);
    },
    () => screen,
  );
}
function show(s: Screen) {
  if (s !== screen) {
    screen = s;
    screenSubs.forEach((f) => f());
  }
  refresh();
}
function screenFor(route: string, role: string): Screen {
  // «O meu perfil» abre para todos, também para o dono de obra (17/12/2026)
  if (route === "perfil") return "perfil";
  if (role === "dono") return "portal";
  if (route === "hoje") return "hoje";
  if (route === "notificacoes") return "notificacoes";
  if (route === "resumo") return "resumo";
  if (route === "equipamentos") return "equip";
  if (route.startsWith("equip-")) return "equipficha";
  if (route === "fotos") return "fotos";
  if (route === "diario") return "diario";
  if (route === "obras") return "obras";
  if (route.startsWith("obra-")) return "obra";
  if (route === "planeamento") return "plan";
  if (route === "tarefas") return "tarefas";
  if (route === "desenhos") return "desenhos";
  if (route === "mensagens") return "mensagens";
  if (route === "documentos") return "documentos";
  if (route === "agenda") return "agenda";
  if (route === "tesouraria") return "tesouraria";
  if (route === "ocorrencias" || route === "materiais" || route === "maquinas" || route === "contactos") return route;
  if (route === "fichas" || route === "perguntas") return route;
  // telemóvel, construtor e administrador: a faturação simplificada dos esboços (até pedir a completa)
  if (route === "faturacao") { const X = (window as any).LPJ; if (X && ["construtor", "admin"].includes(X.perfil) && !(X.membro && X.membro.convidado) && window.matchMedia("(max-width: 820px)").matches && !(window as any).LPJ_COMPLETO) return "fatmovel"; }
  // menu acordado do construtor: Equipas passa a ecrã próprio (pessoas e equipas, arrastar, conflitos)
  if (route === "equipas") { const X = (window as any).LPJ; if (X && ["construtor", "admin"].includes(X.perfil) && !(X.membro && X.membro.convidado)) return "equipas"; }
  return null;
}
(window as any).LPJ_REACT = { refresh, show, screenFor };

// Ajudas
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

// Convidado de um projeto (entra sem ser da empresa): não vê o painel da empresa, valores internos nem horas.
export const convidado = (X: any) => !!(X && X.membro && X.membro.convidado);
// Conta sem administração (17/12/2026): convidados e colegas que não são administradores; só veem os seus projetos.
export const participante = (X: any) => !!(X && X.participante);
