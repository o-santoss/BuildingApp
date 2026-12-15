import { todosAvisosEquip } from "./equip";
import { conflitosPessoas } from "./EquipasEcra";
import { avisosEnc } from "./Estaleiro";

// Avisos do "Hoje" do construtor, do mais urgente para o menos urgente. O número aparece na bolinha laranja da barra.
export type AvisoHoje = { k: string; quando: string; txt: string; href: string; botao: string };
export function avisosHoje(X: any): AvisoHoje[] {
  const out: AvisoHoje[] = [];
  if (X.perfil === "encarregado") return avisosEnc(X).map((a) => ({ k: a.k, quando: a.quando, txt: a.txt, href: a.href || "#resumo", botao: a.botao }));
  const nome = (id: string) => String((X.S.trabalhadores[id] || {}).nome || "Uma pessoa").replace(/\s*\(exemplo\)\s*$/i, "");
  if (X.can("pess") || X.can("plan")) conflitosPessoas(X).forEach((c) => out.push({ k: "p" + c.pessoa + c.data, quando: c.data, txt: nome(c.pessoa) + " marcado em duas obras à mesma hora", href: "#planeamento", botao: "Resolver" }));
  if (X.can("fat") || X.can("custos")) {
    const g = X.avisosGrupos();
    g.atraso.forEach((x: any) => out.push({ k: "f" + x.k + x.id, quando: x.due || "", txt: (x.tipo === "pag" ? "Por pagar, em atraso: " : "Por receber, em atraso: ") + x.txt, href: "#avisos", botao: "Ver" }));
  }
  if (X.can("obras")) todosAvisosEquip(X).filter((a) => a.vencido || true).forEach((a) => out.push({ k: "e" + a.eqId + a.tipo, quando: "", txt: a.nome.replace(/\s*\(exemplo\)\s*$/i, "") + ": " + a.txt.charAt(0).toLowerCase() + a.txt.slice(1), href: "#equip-" + a.eqId, botao: "Ver" }));
  return out;
}
