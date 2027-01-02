import { minhasDe } from "./Desenhos";
import { porLerMsgs } from "./conversas";
import { useState } from "react";
import { convidado, L, participante, useLegacy, cx } from "./bridge";
import { todosAvisosEquip } from "./equip";

// Menu por perfil: cada perfil vê só as suas entradas, por esta ordem.
// No computador: barra lateral com 4 ou 5 secções que se recolhem. No telemóvel: barra de baixo (BarraBaixo.tsx).
export type Grupo = [string, string[]];
const MENUS: Record<string, Grupo[]> = {
  // Menu acordado com o Luís e a Beatriz (14/12/2026). No telemóvel: Hoje, Operações, Equipas, Gestão e Mais.
  construtor: [
    ["Operações", ["resumo", "obras", "tarefas", "aprovacoes", "documentos", "agenda", "desenhos", "avisos"]],
    ["Equipas", ["planeamento", "presencas", "equipas", "equipamentos"]],
    ["Gestão", ["faturacao", "faturas", "tesouraria", "resultados", "estado"]],
    ["Cadastro", ["clientes", "fornecedores", "subempreiteiros", "trabalhadores", "precos", "despesas"]],
    ["Conta", ["definicoes", "historico", "ajuda"]],
  ],
  admin: [
    ["Operações", ["resumo", "obras", "projetos", "licenciamento", "tarefas", "aprovacoes", "documentos", "agenda", "desenhos", "avisos"]],
    ["Equipas", ["planeamento", "presencas", "equipas", "equipamentos"]],
    ["Gestão", ["faturacao", "faturas", "tesouraria", "resultados", "estado"]],
    ["Cadastro", ["clientes", "fornecedores", "subempreiteiros", "trabalhadores", "colaboradores", "precos", "despesas"]],
    ["Conta", ["definicoes", "historico", "ajuda"]],
  ],
  pm: [
    ["Operação", ["resumo", "painel", "obras", "tarefas", "agenda", "aprovacoes", "mensagens", "avisos"]],
    ["Projeto", ["projetos", "desenhos", "licenciamento"]],
    ["Equipas", ["planeamento", "presencas", "equipamentos"]],
    ["Gestão", ["resultados"]],
    ["Conta", ["ajuda"]],
  ],
  arquiteto: [
    ["Projeto", ["resumo", "tarefas", "agenda", "projetos", "desenhos", "licenciamento"]],
    ["Gestão", ["despesas", "estado"]],
    ["Cadastro", ["clientes", "colaboradores"]],
    ["Conta", ["definicoes", "ajuda"]],
  ],
  engenheiro: [
    ["Obra", ["resumo", "obras", "tarefas", "agenda", "desenhos", "aprovacoes", "mensagens"]],
    ["Projeto", ["projetos", "licenciamento"]],
    ["Gestão", ["precos"]],
    ["Conta", ["ajuda"]],
  ],
  // Encarregado (PDF de 15/12/2026): sem dinheiro; Operações, Equipa, Desenhos e Mais.
  encarregado: [
    ["Operações", ["resumo", "tarefas", "ocorrencias", "materiais", "hoje", "fotos", "diario", "agenda"]],
    ["Equipa", ["presencas", "planeamento", "maquinas"]],
    ["Obra", ["desenhos", "contactos"]],
    ["Conta", ["ajuda"]],
  ],
};
// Entradas que não estão no menu antigo.
const EXTRA: Record<string, [string, string]> = {
  resumo: ["Hoje", "*"], agenda: ["Agenda", "*"], equipas: ["Equipas", "pres"], documentos: ["Documentos", "obras"], tesouraria: ["Tesouraria", "custos"], equipamentos: ["Equipamentos", "obras"], hoje: ["Obra do dia", "pres"], ocorrencias: ["Ocorrências", "pres|obras"], materiais: ["Materiais", "pres|obras"], maquinas: ["Máquinas", "pres"], contactos: ["Contactos", "pres|obras"], fotos: ["Fotos", "pres"], diario: ["Diário", "pres"], tarefas: ["Tarefas", "*"], desenhos: ["Desenhos", "obras|proj"],
  fichas: ["Fichas técnicas", "obras|proj"], perguntas: ["Perguntas", "*"],
};
const ICON_EXTRA: Record<string, string> = {
  desenhos: '<path d="M4 20h16"/><path d="M6 16l8-8 3 3-8 8H6z"/><path d="M13 7l3-3 3 3-3 3"/>',
  tarefas: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
  hoje: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  resumo: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  fotos: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
  diario: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 14h8M8 18h5"/>',
  equipas: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.5c.6-.3 1.3-.5 2-.5 2.8 0 4 2 4 5"/>',
  equipamentos: '<path d="M3 17h11V9H8l-3 4H3z"/><path d="M14 12h3l3 3v2h-6"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  documentos: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  tesouraria: '<circle cx="12" cy="12" r="8.5"/><path d="M15 9.5a3 3 0 0 0-5.5 1.5c0 3.5 6 1.5 6 5a3 3 0 0 1-5.8.8M12 6v1.5M12 16.5V18"/>',
  agenda: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><circle cx="12" cy="15" r="1.5"/>',
  mais: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
};
export const iconDe = (X: any, h: string) => ICON_EXTRA[h] || (X.ICONS && X.ICONS[h]) || "";

// Grupos, nomes, contadores e entrada atual do menu do utilizador.
export function menuDe(X: any) {
  const itens: Record<string, [string, string]> = { ...EXTRA };
  (X.NAV as [string, [string, string, string][]][]).forEach(([, it]) => it.forEach(([h, l, a]) => (itens[h] = [l, a])));
  const pode = (h: string) => {
    const i = itens[h];
    // o menu segue o perfil da pessoa (o que tem a mais como dona de um projeto fica dentro do projeto)
    // convidado de fora (revisão de 19/12/2026): só vê no menu o que algum dos seus papéis nas obras deixa
    const c = convidado(X) ? X.can : X.canBase || X.can;
    return !!i && (i[1] === "*" || i[1].split("|").some((a) => c(a)));
  };
  let grupos: Grupo[];
  const menu: Grupo[] | undefined = X.perfil ? MENUS[X.perfil] : undefined;
  // o arquiteto e o engenheiro têm os documentos da câmara dentro de cada projeto, no separador Licenciamento
  const CONV = ["resumo", "obras", "projetos", ...(minhasDe(X).length ? [] : ["licenciamento"]), "tarefas", "agenda", "desenhos", "aprovacoes", "mensagens", ...(X.perfil === "encarregado" ? ["hoje", "fotos", "diario"] : [])];
  // Áreas da empresa que o administrador deu a esta pessoa (17/12/2026): aparecem no grupo «Empresa».
  const EMP = ["faturacao", "faturas", "tesouraria", "resultados", "despesas", "estado", "precos", "clientes", "fornecedores", "subempreiteiros", "trabalhadores", "equipas"];
  // Equipa (18/12/2026): o planeamento semanal volta ao encarregado e ao gestor de projeto, as máquinas ao
  // encarregado e os equipamentos ao gestor de projeto (só colegas da empresa, não convidados de fora).
  const EQ = [
    ...(["pm", "encarregado"].includes(X.perfil) ? ["planeamento"] : []),
    ...(X.perfil === "encarregado" ? ["maquinas"] : []),
    ...(X.perfil === "pm" && !convidado(X) ? ["equipamentos"] : []),
  ];
  if (participante(X)) grupos = [["As minhas obras", CONV.filter((h) => pode(h))], ["Equipa", EQ.filter((h) => pode(h))], ["Empresa", EMP.filter((h) => pode(h))], ["Conta", ["ajuda"]]];
  else if (menu) grupos = menu.map(([g, hs]) => [g, hs.filter((h) => pode(h) && (EXTRA[h] || !X.navOn || X.navOn(h)))] as Grupo);
  else {
    // quem vê tudo (administrador): o menu antigo, com "Projeto" junto a "Operação" para ficarem 5 secções
    const base = (X.NAV as [string, [string, string, string][]][]).map(([g, it]) => [g, it.map((i) => i[0])] as Grupo);
    const op = base.find((g) => g[0] === "Operação");
    const pj = base.find((g) => g[0] === "Projeto");
    if (op && pj) { op[1] = [...op[1], ...pj[1]]; base.splice(base.indexOf(pj), 1); }
    grupos = base.map(([g, hs]) => {
      const l = [...hs];
      if (g === "Operação") { l.unshift("resumo"); const ko = l.indexOf("obras"); l.splice(ko + 1, 0, "tarefas", "desenhos"); }
      const k = l.indexOf("planeamento");
      if (k >= 0) l.splice(k, 0, "hoje");
      if (g === "Equipas") l.push("equipamentos");
      return [g, l.filter((h) => (EXTRA[h] || X.navOn(h)) && pode(h))] as Grupo;
    });
  }
  grupos = grupos.filter(([, hs]) => hs.length);
  const hj = X.today();
  const pendN = X.list("autos").filter((a: any) => a.estado === "enviado").length + X.list("tma").filter((t: any) => t.estado === "proposto").length;
  const bd: Record<string, number> = {
    mensagens: porLerMsgs(X),
    aprovacoes: X.can("autos") ? pendN : 0,
    faturas: X.list("custos").filter((c: any) => X.isDoc(c) && !c.pago && X.cVenc(c) < hj).length,
    avisos: X.avisosN(),
    equipamentos: todosAvisosEquip(X).length,
  };
  const r: string = X.route || "";
  const cur = r.startsWith("obra-") ? "obras" : r.startsWith("projeto-") ? "projetos" : r;
  return { grupos, itens, bd, cur };
}

// Nome que se vê de cada grupo (a chave interna não muda). «Equipas» era também o nome de uma página.
const ROTULOS: Record<string, string> = { Equipas: "Pessoas", Cadastro: "Registos" };
export const rotuloGrupo = (g: string) => ROTULOS[g] || g;
const CURTOS: Record<string, string> = { Equipas: "Pessoas", Cadastro: "Registos" };
export const rotuloCurto = (g: string) => CURTOS[g] || g;
// O que quer dizer o número ao lado de cada página.
const DICAS: Record<string, [string, string]> = {
  hoje: ["aviso para tratar hoje", "avisos para tratar hoje"],
  mensagens: ["mensagem por ler", "mensagens por ler"],
  aprovacoes: ["auto ou trabalho a mais à espera de aprovação", "autos e trabalhos a mais à espera de aprovação"],
  faturas: ["fatura de fornecedor vencida por pagar", "faturas de fornecedores vencidas por pagar"],
  avisos: ["aviso por tratar", "avisos por tratar"],
  equipamentos: ["equipamento com revisão, seguro ou inspeção a tratar", "equipamentos com revisão, seguro ou inspeção a tratar"],
};
export const dicaBadge = (h: string, n: number) => { const d = DICAS[h]; return n + " " + (d ? (n === 1 ? d[0] : d[1]) : n === 1 ? "aviso" : "avisos"); };
const LF = "lpjcdb-favoritos";
const lerFav = (): string[] => { try { return JSON.parse(localStorage.getItem(LF) || "[]"); } catch (e) { return []; } };
const LS = "lpjcdb-nav-fechado";
const lerFechados = (): string[] => { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch (e) { return []; } };

export function Ligacao({ X, h, nome, bd, on, className }: { X: any; h: string; nome: string; bd?: number; on: boolean; className?: string }) {
  return (
    <a href={"#" + h} className={cx(className, on && "on")} aria-current={on ? "page" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconDe(X, h) }} />
      <span>{nome}</span>
      {bd ? <span className="badge" title={dicaBadge(h, bd)} aria-label={dicaBadge(h, bd)}>{bd}</span> : null}
    </a>
  );
}

export default function NavMenu() {
  useLegacy();
  const X = L();
  const [fechados, setFechados] = useState<string[]>(lerFechados);
  const [fav, setFav] = useState<string[]>(lerFav);
  if (!X || !X.S) return null;
  if (X.role === "dono") return null;
  const { grupos, itens, bd, cur } = menuDe(X);
  const troca = (g: string) => {
    const n = fechados.includes(g) ? fechados.filter((x) => x !== g) : [...fechados, g];
    setFechados(n);
    try { localStorage.setItem(LS, JSON.stringify(n)); } catch (e) { /* sem armazenamento */ }
  };
  const trocaFav = (h: string) => {
    const n = fav.includes(h) ? fav.filter((x) => x !== h) : [...fav, h];
    setFav(n);
    try { localStorage.setItem(LF, JSON.stringify(n)); } catch (e) { /* sem armazenamento */ }
  };
  const favs = fav.filter((h) => itens[h] && grupos.some(([, hs]) => hs.includes(h)));
  const estrela = (h: string) => (
    <button type="button" className={cx("nav-fav", fav.includes(h) && "on")} aria-pressed={fav.includes(h)} title={fav.includes(h) ? "Tirar dos favoritos" : "Pôr nos favoritos"} aria-label={(fav.includes(h) ? "Tirar dos favoritos: " : "Pôr nos favoritos: ") + itens[h][0]} onClick={() => trocaFav(h)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
    </button>
  );
  return (
    <>
      {favs.length ? (
        <div className="ngrp nav-favs">
          <div className="ng">Favoritos</div>
          {favs.map((h) => <div key={h} className="nav-li"><Ligacao X={X} h={h} nome={itens[h][0]} bd={bd[h]} on={cur === h} />{estrela(h)}</div>)}
        </div>
      ) : null}
      {grupos.map(([g, hs]) => {
        const aberto = !fechados.includes(g) || hs.includes(cur);
        const id = "ng-" + g.toLowerCase().replace(/[^a-z]/g, "");
        return (
          <div key={g} className="ngrp">
            <button type="button" className="ng ngb" aria-expanded={aberto} aria-controls={id} onClick={() => troca(g)}>
              <span>{rotuloGrupo(g)}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <div id={id} hidden={!aberto}>
              {hs.map((h) => <div key={h} className="nav-li"><Ligacao X={X} h={h} nome={itens[h][0]} bd={bd[h]} on={cur === h} />{estrela(h)}</div>)}
            </div>
          </div>
        );
      })}
    </>
  );
}
