import { escreveMensagens } from "./escreveMensagens";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { convidado, cx, L, participante, useLegacy } from "./bridge";
import { iconDe, menuDe, rotuloGrupo } from "./NavMenu";
import { filtroObra, prepararFiltro, projetoAberto, setFiltroObra, useFiltroObra } from "./filtro";
import { mudarTema, temaNoite } from "./Tema";
import Conversa from "./Conversa";
import { T as TC } from "./AreaCliente";
import { obrasEnc } from "./Estaleiro";
import { iniciaisObra } from "./Lateral";

// Menu acordado para o construtor (e o administrador), 14/12/2026, com os esboços da Beatriz:
// barra de baixo Hoje · Operações · Equipas · Gestão · Mais; no topo o contexto à esquerda e, à direita,
// a lua, o balão das mensagens e as iniciais; cada secção tem uma linha de quadrados e o filtro de obra.
// Dois menus (17/12/2026): este é o do administrador (gere a empresa). Quem não administra tem o menu
// «Os meus projetos» (NavMenu), e o que vê dentro de cada projeto segue o seu papel nesse projeto.
export const novoMenu = (X: any) => !!(X && X.S && !participante(X) && X.role !== "dono");

// Telemóvel (até 820 px): os ecrãs simplificados dos esboços.
const MQ = "(max-width: 820px)";
export function useMovel() {
  return useSyncExternalStore(
    (f) => { const m = window.matchMedia(MQ); m.addEventListener("change", f); return () => m.removeEventListener("change", f); },
    () => window.matchMedia(MQ).matches,
  );
}

// Quadrados de cada secção (pela ordem dos esboços) e outros ecrãs que pertencem à secção.
// Reestruturação de 17/12/2026: a secção «Operações» passa a «Projetos» (a lista de projetos e as aprovações de todos).
// O que é de um projeto (tarefas, presenças, fotos, diário, ocorrências, materiais, desenhos, documentos) saiu do menu:
// está dentro de cada projeto (botoesObra, mais abaixo). A empresa fica com as equipas, a gestão e os registos.
export const SECCOES: Record<string, { q: string[]; extra: string[]; filtro: boolean }> = {
  // 18/12/2026: «Obra» é o nome único da ficha principal (o «Projeto» é só o projeto de arquitetura dentro da obra).
  "Obras": { q: ["obras", "aprovacoes"], extra: ["tarefas", "documentos", "agenda", "desenhos", "painel", "mensagens", "fotos", "diario", "hoje", "projetos", "licenciamento", "fichas", "perguntas", "ocorrencias", "materiais", "contactos", "notificacoes"], filtro: false },
  // «Pessoas»: quem trabalha e onde (planeamento, presenças, equipas e máquinas).
  "Equipas": { q: ["planeamento", "presencas", "equipas", "equipamentos"], extra: [], filtro: true },
  // «Gestão»: todo o dinheiro, incluindo as despesas, os preços e os prazos de pagamento.
  "Gestão": { q: ["faturacao", "faturas", "despesas", "tesouraria", "resultados", "estado", "precos", "avisos"], extra: [], filtro: true },
  // «Registos»: as pessoas e empresas com quem se trabalha.
  "Cadastro": { q: ["clientes", "fornecedores", "subempreiteiros", "trabalhadores", "colaboradores"], extra: [], filtro: false },
  "Conta": { q: ["definicoes", "historico", "ajuda"], extra: ["perfil"], filtro: false },
};
export const BARRA_SEC = ["Obras", "Equipas", "Gestão"];
// Os menus próprios do encarregado, do gestor de projeto, do arquiteto e do engenheiro saíram (17/12/2026):
// os papéis só existem dentro dos projetos.
export const seccoes = (_X?: any) => SECCOES;
export const barraSec = (_X?: any) => BARRA_SEC;
// Nomes para quem ainda não tem conta (demonstração), iguais aos dos esboços.
const NOMES_DEMO: Record<string, string> = { construtor: "Luís Pereira", admin: "Luís Pereira", encarregado: "Rui Martins", pm: "Ana Costa", arquiteto: "Sofia Lopes", engenheiro: "Vítor Santos", cliente: "Dono de obra" };
export const nomePessoa = (X: any) => String((X.membro && (X.membro.nome || X.membro.email)) || (X.mode !== "cloud" && NOMES_DEMO[X.perfil]) || (X.PERFIS[X.perfil] || {}).nome || "").replace(/@.*/, "");
const NOME: Record<string, string> = {
  obras: "Todas as obras", tarefas: "Tarefas", aprovacoes: "Aprovações", documentos: "Documentos",
  planeamento: "Planeamento", presencas: "Presenças", equipas: "Pessoas e equipas", equipamentos: "Equipamentos",
  faturacao: "Faturação", faturas: "Faturas recebidas", tesouraria: "Tesouraria", resultados: "Resultados", estado: "Estado",
  clientes: "Clientes", fornecedores: "Fornecedores", subempreiteiros: "Subempreiteiros", precos: "Preços", despesas: "Despesas", avisos: "Prazos de pagamento", trabalhadores: "Trabalhadores",
  perfil: "O meu perfil", definicoes: "Definições", historico: "Histórico", ajuda: "Ajuda",
  ocorrencias: "Ocorrências", materiais: "Materiais", maquinas: "Máquinas", contactos: "Contactos", desenhos: "Desenhos", agenda: "Agenda",
  projetos: "Projetos", licenciamento: "Licenciamento", mensagens: "Mensagens", fichas: "Fichas", perguntas: "Perguntas", fotos: "Fotos", diario: "Diário", colaboradores: "Colaboradores",
};
export const nomeEntrada = (h: string) => NOME[h] || h;
export const ICONES: Record<string, string> = {
  resumo: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  "Operações": '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M8.5 10h7M8.5 14h7M8.5 18h4"/>',
  "Obras": '<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 20v-5h4v5"/>',
  "Equipas": '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.5c.6-.3 1.3-.5 2-.5 2.8 0 4 2 4 5"/>',
  "Gestão": '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  "Custos": '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  "Cadastro": '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  "Conta": '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  agenda: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><circle cx="12" cy="15" r="1.5"/>',
  mais: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  obras: '<path d="M4 20V10l8-6 8 6v10"/><path d="M10 20v-5h4v5"/>',
  tarefas: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  aprovacoes: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  documentos: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  planeamento: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6"/>',
  presencas: '<circle cx="10" cy="8" r="3.5"/><path d="M4 20c0-3.3 2.7-6 6-6 1.3 0 2.4.4 3.4 1"/><path d="M15 18l2 2 4-4"/>',
  equipas: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.5c.6-.3 1.3-.5 2-.5 2.8 0 4 2 4 5"/>',
  equipamentos: '<path d="M4 18h10"/><circle cx="6" cy="18" r="2"/><circle cx="13" cy="18" r="2"/><path d="M5 16V12h6l2 4"/><path d="M11 12l5-6 4 3-3 3"/>',
  faturacao: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  faturas: '<path d="M4 13l2-8h12l2 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  tesouraria: '<circle cx="12" cy="12" r="8.5"/><path d="M15 9.5a3 3 0 0 0-5.5 1.5c0 3.5 6 1.5 6 5a3 3 0 0 1-5.8.8M12 6v1.5M12 16.5V18"/>',
  resultados: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  estado: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  ocorrencias: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  materiais: '<path d="M3 8l9-5 9 5-9 5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  maquinas: '<path d="M4 18h10"/><circle cx="6" cy="18" r="2"/><circle cx="13" cy="18" r="2"/><path d="M5 16V12h6l2 4"/><path d="M11 12l5-6 4 3-3 3"/>',
  contactos: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="2.5"/><path d="M8 17c.6-2 2.1-3 4-3s3.4 1 4 3"/>',
  desenhos: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  "Equipa": '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.5c.6-.3 1.3-.5 2-.5 2.8 0 4 2 4 5"/>',
  "Desenhos": '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  "Projeto": '<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 20v-5h4v5"/>',
  fichas: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M10 12h6M10 16h4"/>',
  perguntas: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.7-.8 1.2v.9M12 17h.01"/>',
  "Pedidos": '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 8.5a1.6 1.6 0 1 1 1.6 1.6c-.9.3-1.6.8-1.6 1.7M12 14v.01"/>',
  "Visitas": '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M9 15.5l2 2 4-4"/>',
  projetos: '<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 20v-5h4v5"/>',
  licenciamento: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
  mensagens: '<path d="M4 5h16v11H9l-5 4z"/>',
  fotos: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
  diario: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  clientes: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  colaboradores: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 6 2 6 5.5"/>',
  "ob-orcamento": '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7.5h7M8.5 12h2M13.5 12h2M8.5 16h2M13.5 16h2"/>',
  "ob-tma": '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  "ob-autos": '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M9.5 14l2 2 4-4.5"/>',
  "ob-pagamentos": '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
  "ob-custos": '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  "ob-cliente": '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
  "ob-pessoas": '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M18 8v6M15 11h6"/>',
  "ob-equipamento": '<path d="M4 18h10"/><circle cx="6" cy="18" r="2"/><circle cx="13" cy="18" r="2"/><path d="M5 16V12h6l2 4"/><path d="M11 12l5-6 4 3-3 3"/>',
  "ob-documentos": '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  "ob-projeto": '<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 20v-5h4v5"/>',
  "ob-contacto": '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  "ob-cronograma": '<path d="M4 6h9M8 12h10M6 18h8"/><path d="M4 3v18"/>',
  "ob-compras": '<path d="M4 5h2l2 10h9l2-7H7"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  "ob-subempreitadas": '<circle cx="8" cy="8" r="3"/><path d="M2.5 19c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5"/><path d="M15 6h6M15 10h6M15 14h4"/>',
  "ob-garantia": '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M12 8v5M12 16v.01"/>',
  "ob-dados": '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>',
};
export const ic = (X: any, h: string) => ICONES[h] || iconDe(X, h);
const NOVAS = ["documentos", "tesouraria"];

// Quadrados de uma secção que este perfil pode abrir.
export function quadrosDe(X: any, g: string) {
  const { itens } = menuDe(X);
  const S = seccoes(X);
  if (!S[g]) return [];
  return S[g].q.filter((h) => NOVAS.includes(h) ? X.can(h === "documentos" ? "obras" : "custos") : !!itens[h] && (h !== "equipas" || X.can("pess")));
}
// A que secção pertence a rota atual (para a barra e para os quadrados).
export function secaoDe(X: any): { g: string; q: string[]; cur: string } | null {
  const r: string = X.route || "";
  const cur = r.startsWith("obra-") ? "obras" : r.startsWith("projeto-") ? "projetos" : r.startsWith("equip-") ? "equipamentos" : r;
  // dentro de uma obra, os ecrãs dela (presenças, contactos…) pertencem a «Obras», não à secção da empresa
  if (!r.startsWith("obra-") && projetoAberto(r) && X.S.obras[projetoAberto(r)]) return { g: "Obras", q: quadrosDe(X, "Obras"), cur };
  for (const [g, s] of Object.entries(seccoes(X))) {
    if (s.q.includes(cur) || s.extra.includes(cur)) return { g, q: quadrosDe(X, g), cur };
  }
  return null;
}

// Última entrada usada em cada secção, para o botão da barra voltar onde se estava.
const KS = "lpjcdb-secao-";
export function lembrarSecao(g: string, h: string) { try { localStorage.setItem(KS + g, h); } catch (e) { /* sem armazenamento */ } }
export function entradaSecao(g: string, hs: string[]) {
  let h = "";
  try { h = localStorage.getItem(KS + g) || ""; } catch (e) { /* sem armazenamento */ }
  return hs.includes(h) ? h : hs[0];
}

export function obrasFiltro(X: any) {
  // a obra aberta entra sempre na lista, em qualquer estado (proposta, concluída…), para as suas secções funcionarem
  const f = filtroObra();
  return X.list("obras").filter((o: any) => (!o.arquivada && X.ATIVAS.includes(o.estado)) || o.id === f).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
}
export const nomeCurtoObra = (o: any) => String((o && (o.designacao || o.codigo)) || "").replace(/\s*\(exemplo\)\s*$/i, "").replace(/^(Remodelação|Reabilitação|Construção) d[oa]s? /, "");
export function FiltroObra({ X }: { X: any }) {
  const f = useFiltroObra();
  // o encarregado trabalha numa obra de cada vez: «A minha obra», sem «Todas as obras»
  if (X.perfil === "encarregado") {
    const os = obrasEnc(X);
    const atual = os.find((o: any) => o.id === f) || os[0];
    if (!atual) return null;
    return (
      <label className="sm-filtro">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4 2v-8.5z" /></svg>
        <span className="sm-val"><span className="sm-pref">A minha obra</span><span className="sm-txt">{nomeCurtoObra(atual)}</span></span>
        <svg className="sm-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        <select aria-label="A minha obra" value={atual.id} onChange={(e) => setFiltroObra(e.target.value)}>
          {os.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
        </select>
      </label>
    );
  }
  const obras = obrasFiltro(X);
  return (
    <label className="sm-filtro">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4 2v-8.5z" /></svg>
      {/* o nome à vista quebra em 2 linhas e acaba em «…»; o seletor do sistema fica por cima, invisível */}
      <span className="sm-val" title={obras.some((o: any) => o.id === f) ? nomeCurtoObra(X.S.obras[f]) : "Todas as obras"}><span className="sm-txt">{obras.some((o: any) => o.id === f) ? nomeCurtoObra(X.S.obras[f]) : "Todas as obras"}</span></span>
      <svg className="sm-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      <select aria-label="Obra" value={obras.some((o: any) => o.id === f) ? f : ""} onChange={(e) => setFiltroObra(e.target.value)}>
        <option value="">Todas as obras</option>
        {obras.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
      </select>
    </label>
  );
}

// Título da secção, a linha de quadrados e o filtro de obra.
export function SubMenu() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const ativo = novoMenu(X) && !document.body.classList.contains("entrar");
  const s = ativo ? secaoDe(X) : null;
  const r = String((X && X.route) || "");
  // no computador as opções da secção estão na segunda coluna (Lateral.tsx)
  const mostra = movel && !!s && !r.startsWith("obra-") && !r.startsWith("equip-") && s.q.includes(s.cur);
  useEffect(() => { document.body.classList.toggle("com-sub", !!(mostra && movel)); });
  if (!mostra || !s || (movel && s.q.length < 2)) return null;
  const { bd } = menuDe(X);
  if (s.q.includes(s.cur)) lembrarSecao(s.g, s.cur);
  return (
    <div className="submenu" role="navigation" aria-label={rotuloGrupo(s.g)}>
      <h1 className="sm-tit">{rotuloGrupo(s.g)}</h1>
      <div className={cx("sm-quadros", s.q.length > 4 && "desliza")} style={{ gridTemplateColumns: s.q.length > 4 ? "repeat(" + s.q.length + ", 92px)" : "repeat(" + s.q.length + ", minmax(0, 1fr))" }}>
        {s.q.map((h) => (
          <a key={h} href={"#" + h} className={cx("sm-q", s.cur === h && "on")} aria-current={s.cur === h ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ic(X, h) }} />
            <span>{NOME[h]}</span>
            {bd[h] ? <b className="badge">{bd[h]}</b> : null}
          </a>
        ))}
      </div>
      {seccoes(X)[s.g].filtro ? <FiltroObra X={X} /> : null}
    </div>
  );
}

// Iniciais da conta (nome do membro, ou o nome do perfil na demonstração).
export function iniciais(X: any) {
  const n: string = nomePessoa(X) || "?";
  const p = n.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : (p[0] || "").charAt(1) || "")).toUpperCase();
}
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function dataLonga(X: any, d?: string) {
  const x = new Date((d || X.today()) + "T12:00:00");
  return DIAS[x.getDay()] + ", " + x.getDate() + " de " + MESES[x.getMonth()];
}
export function dataCurta(X: any, d: string) {
  const x = new Date(d + "T12:00:00");
  return DIAS[x.getDay()] + ", " + x.getDate() + " " + MESES[x.getMonth()].slice(0, 3);
}

export function nomeConta(X: any) {
  return nomePessoa(X);
}
export function saudacao(X: any) {
  const h = new Date().getHours();
  const s = h < 13 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";
  const n = X.membro && X.membro.nome ? String(X.membro.nome).split(" ")[0] : X.mode !== "cloud" ? nomePessoa(X).split(" ")[0] : "";
  return s + (n ? ", " + n : "");
}
// Abre as Definições na parte pedida (utilizadores, plano, permissões).
const ALVOS: Record<string, string> = { plano: "#rx-planos", utilizadores: "h3:Utilizadores", permissoes: "h3:Permissões por papel" };
// O administrador tem as Definições em separadores (Administração): abre o separador certo, no topo.
const SEP: Record<string, string> = { empresa: "empresa", utilizadores: "pessoas", pessoas: "pessoas", permissoes: "permissoes", registos: "registos", plano: "plano" };
export function irDefinicoes(X: any, alvo: string) {
  if (X.perfil === "admin") {
    X.ui.defsSep = SEP[alvo] || "empresa";
    if (X.route === "definicoes") X.render(); else location.hash = "#definicoes";
    setTimeout(() => { const v = document.getElementById("view"); if (v) v.scrollTop = 0; }, 30);
    return;
  }
  const ir = () => {
    const a = ALVOS[alvo] || "";
    let el: Element | null = null;
    if (a.startsWith("h3:")) el = Array.from(document.querySelectorAll("#view h3")).find((h) => (h.textContent || "").trim() === a.slice(3)) || null;
    else if (a) el = document.querySelector(a);
    const c = el ? (el.closest(".card") || el) : null;
    if (c) { c.scrollIntoView({ block: "start" }); (c as HTMLElement).classList.add("realce"); setTimeout(() => (c as HTMLElement).classList.remove("realce"), 1600); }
    else window.scrollTo(0, 0);
  };
  if (X.route === "definicoes") ir(); else { location.hash = "#definicoes"; setTimeout(ir, 450); }
}

// Dono de obra com a área em inglês (revisão de 19/12/2026): o canto e o perfil acompanham o idioma.
export const cliEn = (X: any) => !!X && X.perfil === "cliente" && !!X.ui && X.ui.portalLang === "en";
// Menu das iniciais: quem tem vários papéis troca de perfil aqui; a barra e o Hoje mudam para esse perfil.
function ContaMenu({ X, fechar }: { X: any; fechar: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    const c = (e: MouseEvent) => { if (!(e.target as Element).closest(".conta-menu, .ti.ini")) fechar(); };
    document.addEventListener("keydown", k); document.addEventListener("click", c);
    return () => { document.removeEventListener("keydown", k); document.removeEventListener("click", c); };
  }, [fechar]);
  const cloud = X.mode === "cloud";
  // no modo local dos testes todos os perfis estão disponíveis; com contas reais, os papéis da pessoa
  const perfis: string[] = cloud ? [] : Object.keys(X.PERFIS).filter((k) => k !== "cliente");
  return (
    <div className="conta-menu" role="menu" aria-label="A sua conta">
      <div className="cm-cab"><strong>{nomeConta(X)}</strong></div>
      <a role="menuitem" className="cm-op" href="#perfil" onClick={fechar}>{cliEn(X) ? "My profile" : "O meu perfil"}</a>
      {/* «Ver a app como» deixou de existir com contas reais (17/12/2026); fica só no modo local dos testes */}
      {cloud ? null : <div className="cm-cab cm-sub"><span className="muted">Ver a app como</span></div>}
      {perfis.map((k) => (
        <button key={k} type="button" role="menuitemradio" aria-checked={k === X.perfil} className="cm-op" {...(k === X.perfil ? {} : { "data-act": "entrar", "data-k": k })} onClick={fechar}>
          <span>{(X.PERFIS[k] || {}).nome || k}</span>{k === X.perfil ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg> : null}
        </button>
      ))}
      {cloud ? <button type="button" role="menuitem" className="cm-op cm-sair" data-act="sair" onClick={fechar}>{cliEn(X) ? "Sign out" : "Sair da conta"}</button> : null}
    </div>
  );
}

// Canto superior: à esquerda o contexto (data, "‹ Hoje" ou a obra filtrada); à direita a lua, o balão e as iniciais.
export function TopoIcones() {
  useLegacy();
  const X = L();
  const f = useFiltroObra();
  const [msgs, setMsgs] = useState(false);
  const [conta, setConta] = useState(false);
  const [noite, setNoite] = useState(temaNoite());
  const movelT = useMovel();
  const ativo = novoMenu(X) && !document.body.classList.contains("entrar");
  useEffect(() => { document.body.classList.toggle("novo-menu", ativo); });
  useEffect(() => { if (ativo) { prepararFiltro(); X.render(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ativo]);
  // no computador, todos os perfis têm o mesmo canto: noturno, mensagens e conta (PDF de 15/12/2026)
  const completo = ativo || (!movelT && X && X.S && !convidado(X) && X.role !== "dono" && !document.body.classList.contains("entrar"));
  if (!completo) {
    if (!X || !X.S || document.body.classList.contains("entrar")) return null;
    const nLidas = X.role !== "dono" ? X.list("obras").reduce((n: number, o: any) => n + X.naoLidasEq(o), 0) : 0;
    return (
      <div className="topo-ic so-lua">
        <button type="button" className="ti" aria-label={cliEn(X) ? (noite ? "Switch to day mode" : "Switch to night mode") : noite ? "Mudar para o modo de dia" : "Mudar para o modo noturno"} aria-pressed={noite} onClick={() => { mudarTema(!noite); setNoite(!noite); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{noite ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></> : <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />}</svg>
        </button>
        {/* Folha 1 do arquiteto (21/12/2026): quem trabalha num projeto também tem o balão das mensagens no topo,
            no computador e no telemóvel (as mensagens que vê são as que a base de dados lhe deixa ler). */}
        {X.role !== "dono" ? (
          <button type="button" className="ti" aria-label={"Mensagens" + (nLidas ? ", " + nLidas + " por ler" : "")} aria-haspopup="dialog" aria-expanded={msgs} onClick={() => setMsgs(!msgs)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
            {nLidas ? <b className="badge">{nLidas}</b> : null}
          </button>
        ) : null}
        {/* convidados e dono de obra (contas grátis): também têm «O meu perfil» e «Sair da conta» */}
        {X.mode === "cloud" ? <button type="button" className="ti ini" aria-label={cliEn(X) ? "Your account" : "A sua conta"} aria-haspopup="menu" aria-expanded={conta} title={cliEn(X) ? "Your account" : "A sua conta"} onClick={() => setConta(!conta)}>{iniciais(X)}</button> : null}
        {conta ? <ContaMenu X={X} fechar={() => setConta(false)} /> : null}
        {msgs && movelT ? <MensagensPopup X={X} fechar={() => setMsgs(false)} /> : null}
        {!movelT && X.role !== "dono" ? <MensagensDoca X={X} lista={msgs} setLista={setMsgs} /> : null}
      </div>
    );
  }
  const naoLidas = X.list("obras").reduce((n: number, o: any) => n + X.naoLidasEq(o), 0);
  const r: string = X.route || "";
  const s = secaoDe(X);
  const ctx = r === "resumo" ? <span className="tc-txt">{X.perfil === "admin" ? (X.PERFIS.admin || {}).nome + " · " + dataCurta(X, X.today()).toLowerCase() : dataLonga(X)}</span>
    : r.startsWith("obra-") ? <a className="tc-txt tc-volta" href="#resumo">‹ Hoje</a>
      : projetoAberto(r) && X.S.obras[projetoAberto(r)] ? <a className="tc-txt tc-volta" href={"#obra-" + projetoAberto(r)}>‹ {nomeCurtoObra(X.S.obras[projetoAberto(r)])}</a>
      : s && seccoes(X)[s.g] && seccoes(X)[s.g].filtro ? <span className="tc-txt">{X.perfil === "encarregado" ? nomeCurtoObra(obrasEnc(X).find((o: any) => o.id === f) || obrasEnc(X)[0] || {}) : f && X.S.obras[f] ? nomeCurtoObra(X.S.obras[f]) : "Todas as obras"}</span> : null;
  return (
    <>
      <div className="topo-ctx">{ctx}</div>
      <div className="topo-ic">
        <button type="button" className="ti" aria-label={cliEn(X) ? (noite ? "Switch to day mode" : "Switch to night mode") : noite ? "Mudar para o modo de dia" : "Mudar para o modo noturno"} aria-pressed={noite} onClick={() => { mudarTema(!noite); setNoite(!noite); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{noite ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></> : <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />}</svg>
        </button>
        <button type="button" className="ti" aria-label={"Mensagens" + (naoLidas ? ", " + naoLidas + " por ler" : "")} aria-haspopup="dialog" aria-expanded={msgs} onClick={() => { if (X.perfil === "cliente" && X.setUi) { X.setUi({ pSec: "msgs" }); try { window.scrollTo(0, 0); } catch (e) { /* */ } return; } setMsgs(!msgs); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
          {naoLidas ? <b className="badge">{naoLidas}</b> : null}
        </button>
        <button type="button" className="ti ini" aria-label="A sua conta e trocar de perfil" aria-haspopup="menu" aria-expanded={conta} title="A sua conta" onClick={() => setConta(!conta)}>{iniciais(X)}</button>
      </div>
      {conta ? <ContaMenu X={X} fechar={() => setConta(false)} /> : null}
      {msgs && (movelT || X.perfil === "cliente") ? <MensagensPopup X={X} fechar={() => setMsgs(false)} /> : null}
      {!movelT && X.perfil !== "cliente" ? <MensagensDoca X={X} lista={msgs} setLista={setMsgs} /> : null}
    </>
  );
}

// Mensagens: cartão por cima do ecrã. Em cima a conversa mais recente, com resposta rápida;
// por baixo as outras conversas. Tocar numa abre a conversa toda.
const hora = (X: any, em: string) => {
  if (!em) return "";
  const d = String(em).slice(0, 10), hj = X.today();
  if (d === hj) return String(em).slice(11, 16);
  const ontem = new Date(Date.parse(hj) - 864e5).toISOString().slice(0, 10);
  return d === ontem ? "Ontem" : X.fdate(d);
};
type Canal = "cliente" | "interno";
// as conversas que a pessoa pode ler, a mais recente primeiro (uma por obra e por canal)
function fiosMsgs(X: any) {
  const fios: { ob: any; canal: Canal; ult: any; porLer: boolean; ms: any[] }[] = [];
  X.list("obras").filter((o: any) => !o.arquivada).forEach((o: any) => (["cliente", "interno"] as const).forEach((canal) => {
    const ms = X.msgsOb(o, canal);
    if (ms.length) fios.push({ ob: o, canal, ult: ms[ms.length - 1], ms, porLer: canal === "cliente" && ms.some((m: any) => m.lado === "cliente" && !m.lidaEquipa) });
  }));
  return fios.sort((a, b) => String(b.ult.em).localeCompare(String(a.ult.em)));
}
function MensagensPopup({ X, fechar }: { X: any; fechar: () => void }) {
  const fios = fiosMsgs(X);
  const [aberta, setAberta] = useState<{ ob: string; canal: "cliente" | "interno" } | null>(null);
  const [resp, setResp] = useState("");
  // começar uma conversa num projeto onde ainda não há mensagens (24/12/2026)
  const podeComecar = X.list("obras").filter((o: any) => !o.arquivada && escreveMensagens(X, o.id));
  const [novaOb, setNovaOb] = useState("");
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [fechar]);
  const quem = (m: any, ob: any) => String(m.autor || (m.lado === "cliente" ? X.cliNome(ob) : "Equipa")).replace(/\s*\(([^)]+)\)\s*$/, " · $1");
  const topo = fios[0];
  const meus = [X.ui.msgAutor, X.membro && X.membro.nome, (X.PERFIS[X.perfil] || {}).nome].filter(Boolean);
  const eu = (m: any) => m.lado === "equipa" && (topo && topo.canal === "cliente" ? true : meus.includes(m.autor));
  const responder = () => {
    const t = resp.trim();
    if (!t || !topo) return;
    if (!escreveMensagens(X, topo.ob.id)) { X.toast("Neste projeto só pode ler as mensagens."); return; }
    const eq = X.equipaOb ? X.equipaOb(topo.ob) : [];
    X.msgAdd(topo.ob, { canal: topo.canal, lado: "equipa", autor: X.ui.msgAutor || (X.membro && X.membro.nome) || eq[0] || "Equipa", texto: t, lig: null });
    setResp(""); X.render(); X.toast("Mensagem enviada.");
  };
  const ob = aberta ? X.S.obras[aberta.ob] : null;
  return (
    <div className="msg-pop-fundo topo" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div className="msg-pop" role="dialog" aria-modal="true" aria-label="Mensagens">
        <div className="msg-pop-cab">
          {ob ? <button type="button" className="mp-volta" onClick={() => setAberta(null)} aria-label="Voltar às mensagens">‹</button> : null}
          <h3>{ob ? nomeCurtoObra(ob) + (aberta && aberta.canal === "interno" ? " · equipa" : " · cliente") : "Mensagens"}</h3>
          {!ob ? <a href="#perguntas" className="mp-perg" onClick={() => { try { sessionStorage.setItem("lpjcdb-nova-pergunta", "1"); } catch (e) { /* */ } fechar(); }}>+ Pergunta</a> : null}
          {!ob ? <a href="#mensagens" onClick={fechar}>Ver todas</a> : null}
          <button type="button" className="mp-x" onClick={fechar} aria-label="Fechar">×</button>
        </div>
        {ob && aberta ? (
          <div className="msg-pop-corpo">
            <Conversa key={aberta.ob + aberta.canal} X={X} ob={ob} lado="equipa" canal={aberta.canal} T={TC} ed={escreveMensagens(X, ob.id)} />
          </div>
        ) : topo ? (
          <div className="msg-pop-corpo sem-pad">
            <div className="mp-topo">
              <button type="button" className="mp-de" onClick={() => setAberta({ ob: topo.ob.id, canal: topo.canal })}><strong>{quem(topo.ms.filter((m: any) => !eu(m)).slice(-1)[0] || topo.ult, topo.ob)}</strong> · {nomeCurtoObra(topo.ob)}</button>
              {topo.ms.slice(-2).map((m: any) => (
                <div key={m.id} className={cx("mp-bolha", eu(m) && "minha")}>{m.texto || (m.anexo ? "Anexo: " + (m.anexo.nome || "fotografia") : "")}</div>
              ))}
              <div className="mp-resp">
                <input type="text" placeholder="Responder…" aria-label="Responder" value={resp} onChange={(e) => setResp(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") responder(); }} />
                <button type="button" className="mp-env" aria-label="Enviar" onClick={responder}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" /></svg></button>
              </div>
            </div>
            {fios.slice(1).map((x) => (
              <button key={x.ob.id + x.canal} type="button" className="mp-item" onClick={() => setAberta({ ob: x.ob.id, canal: x.canal })}>
                <span className={cx("mp-ponto", x.porLer && "on")} aria-hidden="true" />
                <span className="mp-txt"><strong>{quem(x.ult, x.ob)}</strong><span className="muted">{nomeCurtoObra(x.ob)}: {x.ult.texto || "anexo"}</span></span>
                <span className="muted mp-h">{hora(X, x.ult.em)}</span>
              </button>
            ))}
          </div>
        ) : <div className="msg-pop-corpo muted">Ainda não há mensagens.</div>}
        {!ob && podeComecar.length ? (
          <div className="mp-nova">
            <span className="muted">Nova conversa</span>
            <select aria-label="Projeto da conversa" value={novaOb} onChange={(e) => setNovaOb(e.target.value)}>
              {podeComecar.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
            </select>
            <button type="button" className="btn sm" onClick={() => setAberta({ ob: novaOb || podeComecar[0].id, canal: "interno" })}>Com a equipa</button>
            {X.can("obras", 2) ? <button type="button" className="btn sm" onClick={() => setAberta({ ob: novaOb || podeComecar[0].id, canal: "cliente" })}>Com o cliente</button> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Mensagens no computador (30/12/2026, como no Instagram e no e-mail): um botão «Mensagens» fixo no canto de baixo,
// a lista das conversas por cima dele e cada conversa aberta numa janela própria, ao lado, que se pode
// minimizar (fica só a barra do nome) ou fechar. As janelas abertas ficam guardadas neste navegador.
type JanMsg = { ob: string; canal: Canal; min?: boolean };
// «há quanto tempo», como no Instagram: 5 min, 2 h, 3 d
const haQuanto = (em: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(em).getTime()) / 60000));
  return m < 60 ? (m || 1) + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " d";
};
const DOCA_K = "lpjcdb-doca-mensagens";
const lerDoca = (): JanMsg[] => { try { const v = JSON.parse(localStorage.getItem(DOCA_K) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
function MensagensDoca({ X, lista, setLista }: { X: any; lista: boolean; setLista: (v: boolean) => void }) {
  const [jans, setJansE] = useState<JanMsg[]>(lerDoca);
  const setJans = (v: JanMsg[]) => { setJansE(v); try { localStorage.setItem(DOCA_K, JSON.stringify(v)); } catch (e) { /* sem espaço: fica só nesta sessão */ } };
  const [novaOb, setNovaOb] = useState("");
  const [nova, setNova] = useState(false);
  useEffect(() => { if (!lista) setNova(false); }, [lista]);
  useEffect(() => {
    if (!lista) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setLista(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [lista, setLista]);
  const fios = fiosMsgs(X);
  const naoLidas = X.list("obras").reduce((n: number, o: any) => n + X.naoLidasEq(o), 0);
  const podeComecar = X.list("obras").filter((o: any) => !o.arquivada && escreveMensagens(X, o.id));
  const visiveis = jans.filter((j) => X.S.obras[j.ob]);
  // abrir põe a conversa à frente (à direita); no máximo 3 janelas, a mais antiga fecha
  const abrir = (ob: string, canal: Canal) => { setJans([{ ob, canal }, ...visiveis.filter((j) => !(j.ob === ob && j.canal === canal))].slice(0, 3)); setLista(false); };
  const mudar = (j: JanMsg, d: Partial<JanMsg> | null) => setJans(d ? visiveis.map((x) => (x === j ? { ...x, ...d } : x)) : visiveis.filter((x) => x !== j));
  const caras = Array.from(new Map(fios.map((f) => [f.ob.id, f.ob])).values()).slice(0, 3);
  const nomeJan = (ob: any, canal: Canal) => nomeCurtoObra(ob) + (canal === "interno" ? " · equipa" : " · cliente");
  const cara = (ob: any) => <span className="doca-cara" style={{ background: ob.cor || X.CORES[0] }} aria-hidden="true">{iniciaisObra(ob)}</span>;
  // fora do cabeçalho: o cabeçalho fixo prenderia o botão e as janelas dentro dele
  return createPortal(
    <div className="doca" aria-label="Mensagens">
      <div className="doca-canto">
        {lista ? (
          <div className="doca-lista" role="dialog" aria-label="Conversas">
            <div className="doca-cab">
              <h3>Mensagens</h3>
              <a className="doca-bt" href="#mensagens" aria-label="Abrir as mensagens em página inteira" title="Abrir em página inteira" onClick={() => setLista(false)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 15v5h-5" /></svg>
              </a>
              <button type="button" className="doca-bt" aria-label="Fechar as mensagens" title="Fechar" onClick={() => setLista(false)}>×</button>
            </div>
            <div className="doca-fios">
              {fios.length ? fios.map((x) => (
                <button key={x.ob.id + x.canal} type="button" className="mp-item" onClick={() => abrir(x.ob.id, x.canal)}>
                  {cara(x.ob)}
                  <span className="mp-txt"><strong>{nomeJan(x.ob, x.canal)}</strong><span className="muted"><span className="doca-ult">{x.ult.autor ? x.ult.autor + ": " : ""}{x.ult.texto || "anexo"}</span> · {haQuanto(x.ult.em)}</span></span>
                  {x.porLer ? <span className="mp-ponto on" aria-label="Por ler" /> : null}
                </button>
              )) : <p className="muted doca-vazio">Ainda não há mensagens.</p>}
            </div>
            {podeComecar.length && nova ? (
              <div className="mp-nova">
                <span className="muted">Nova conversa</span>
                <select aria-label="Projeto da conversa" value={novaOb} onChange={(e) => setNovaOb(e.target.value)}>
                  {podeComecar.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}
                </select>
                <button type="button" className="btn sm" onClick={() => abrir(novaOb || podeComecar[0].id, "interno")}>Com a equipa</button>
                {X.can("obras", 2) ? <button type="button" className="btn sm" onClick={() => abrir(novaOb || podeComecar[0].id, "cliente")}>Com o cliente</button> : null}
              </div>
            ) : null}
            {podeComecar.length && !nova ? (
              <button type="button" className="doca-escrever" aria-label="Nova conversa" title="Nova conversa" onClick={() => setNova(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></svg>
              </button>
            ) : null}
          </div>
        ) : null}
        <button type="button" className="doca-pilula" aria-expanded={lista} aria-label={"Mensagens" + (naoLidas ? ", " + naoLidas + " por ler" : "")} onClick={() => setLista(!lista)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L3 10.5l7 2.5 2.5 7z" /><path d="M10 13l11-10" /></svg>
          <span className="doca-nome">Mensagens</span>
          {naoLidas ? <b className="badge">{naoLidas}</b> : null}
          {caras.length ? <span className="doca-caras">{caras.map((o) => <span key={o.id}>{cara(o)}</span>)}</span> : null}
        </button>
      </div>
      {visiveis.map((j) => {
        const ob = X.S.obras[j.ob];
        const nome = nomeJan(ob, j.canal);
        return (
          <section key={j.ob + j.canal} className={cx("doca-jan", j.min && "min")} aria-label={"Conversa " + nome}>
            <div className="doca-jan-cab">
              <button type="button" className="doca-jan-tit" aria-expanded={!j.min} onClick={() => mudar(j, { min: !j.min })}>{cara(ob)}<span>{nome}</span></button>
              <button type="button" className="doca-bt" aria-label={(j.min ? "Abrir " : "Minimizar ") + nome} title={j.min ? "Abrir" : "Minimizar"} onClick={() => mudar(j, { min: !j.min })}>{j.min ? "▴" : "–"}</button>
              <button type="button" className="doca-bt" aria-label={"Fechar " + nome} title="Fechar" onClick={() => mudar(j, null)}>×</button>
            </div>
            {!j.min ? <div className="doca-jan-corpo"><Conversa X={X} ob={ob} lado="equipa" canal={j.canal} T={TC} ed={escreveMensagens(X, ob.id)} /></div> : null}
          </section>
        );
      })}
    </div>, document.body
  );
}

// "Mais": uma coluna de quadrados por cima do botão Mais, como uma extensão da barra.
const IC_ADM = '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>';
export function abrirConta() {
  setTimeout(() => { const b = document.querySelector(".topo-ic .ti.ini") as HTMLElement | null; if (b) b.click(); }, 30);
}
// As entradas do «Mais» de cada perfil, numa só lista: o telemóvel mostra-as todas na coluna do Mais;
// o computador põe no próprio menu as que couberem e deixa o resto no Mais (Lateral.tsx).
export type ItemMais = { k: string; nome: string; icone: string; href?: string; acao?: (X: any) => void };
export function itensMais(X: any): ItemMais[] {
  const gs = ["Cadastro", "Conta"].filter((g) => quadrosDe(X, g).length);
  const grupo = (g: string): ItemMais => ({ k: g, nome: rotuloGrupo(g), icone: ICONES[g], href: "#" + entradaSecao(g, quadrosDe(X, g)) });
  if (X.perfil === "admin")
    return [
      { k: "agenda", nome: "Agenda", icone: ICONES.agenda, href: "#agenda" },
      grupo("Cadastro"),
      // Histórico e Ajuda (18/12/2026): no computador não havia caminho para eles.
      { k: "historico", nome: "Histórico", icone: ic(X, "historico"), href: "#historico" },
      { k: "ajuda", nome: "Ajuda", icone: ic(X, "ajuda"), href: "#ajuda" },
      // Administração (17/12/2026): empresa, pessoas, permissões, registos de acessos e plano num só sítio.
      // Fica sempre no fim do menu.
      { k: "admin", nome: "Empresa", icone: IC_ADM, acao: (Y: any) => irDefinicoes(Y, "empresa") },
    ];
  return [{ k: "agenda", nome: "Agenda", icone: ICONES.agenda, href: "#agenda" } as ItemMais].concat(gs.map(grupo));
}
export function MaisColuna({ X, fechar, so }: { X: any; fechar: () => void; so?: ItemMais[] }) {
  const its = so || itensMais(X);
  return (
    <div className="mais-coluna" role="menu" aria-label="Mais">
      {its.map((i) =>
        i.href ? (
          <a key={i.k} role="menuitem" href={i.href} className="sm-q" onClick={fechar}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: i.icone }} /><span>{i.nome}</span>
          </a>
        ) : (
          <button key={i.k} type="button" role="menuitem" className="sm-q" onClick={() => { fechar(); if (i.acao) i.acao(X); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: i.icone }} /><span>{i.nome}</span>
          </button>
        ),
      )}
    </div>
  );
}

// Gerir a obra (editar os dados, mudar o estado, arquivar): administrador, responsável e gestor de projeto
// (auditoria de perfis, 19/12/2026). Os outros papéis editam registos da obra, não a obra em si.
export function podeGerirObra(X: any): boolean {
  return X.can("obras", 2) && (!X.participante || ["responsavel", "pm"].includes(String(X.papelProjeto || "")));
}
// O menu de uma obra (18/12/2026): um só menu, igual no computador e no telemóvel, arrumado pelas fases da obra.
// «tab» é uma parte da ficha da obra; «rota» é um ecrã próprio, que abre já filtrado por esta obra.
// Cada pessoa vê só o que pode abrir.
export type ItemObra = { k: string; nome: string; tipo: "tab" | "rota"; pode: string };
const tb = (k: string, nome: string, pode: string): ItemObra => ({ k, nome, tipo: "tab", pode });
const rt = (k: string, nome: string, pode: string): ItemObra => ({ k, nome, tipo: "rota", pode });
export const MENU_OBRA: [string, ItemObra[]][] = [
  ["Projeto", [tb("projeto", "Projeto e licenciamento", "obras|proj"), rt("desenhos", "Desenhos e fichas", "obras|proj"), rt("perguntas", "Perguntas", "*"), rt("documentos", "Documentos", "obras")]],
  ["Orçamento e contrato", [tb("contacto", "Primeiro contacto", "obras"), tb("orcamento", "Orçamento", "orc"), tb("tma", "Trabalhos a mais", "autos")]],
  ["Execução", [tb("cronograma", "Cronograma", "obras"), rt("tarefas", "Tarefas", "*"), rt("presencas", "Presenças", "pres"), rt("diario", "Diário", "pres"), rt("fotos", "Fotos", "pres"), rt("ocorrencias", "Ocorrências", "pres|obras"), rt("materiais", "Materiais", "pres|obras"), tb("compras", "Compras e cotações", "custos"), tb("equipamento", "Equipamento", "obras")]],
  ["Dinheiro", [tb("autos", "Autos", "autos"), tb("pagamentos", "Pagamentos", "fat"), tb("custos", "Custos", "custos"), tb("subempreitadas", "Subempreitadas", "custos"), tb("tesouraria", "Tesouraria", "custos")]],
  ["Cliente e equipa", [tb("cliente", "Área do cliente", "obras"), tb("mensagens", "Mensagens", "obras"), tb("pessoas", "Pessoas e convites", "obras"), rt("contactos", "Contactos", "pres|obras")]],
  ["Garantia", [tb("garantia", "Garantia e retenções", "obras")]],
];
// O convidado só vê as partes da ficha com dados que a base de dados lhe deixou ver.
const COL_CONV: Record<string, string> = { orcamento: "orcamentos", autos: "autos", pagamentos: "parcelas", tma: "tma", custos: "custos" };
export function menuObra(X: any, ob: any): [string, ItemObra[]][] {
  const conv = convidado(X);
  const pode = (a: string) => a === "*" || a.split("|").some((x) => X.can(x));
  // para quem tem um papel nesta obra, cada ecrã aparece se a ficha de acesso o deixar ver (não pelo perfil geral)
  const COL_ROTA: Record<string, string> = { desenhos: "desenhos", documentos: "documentos", tarefas: "tarefas", presencas: "presencas", diario: "diario", fotos: "fotos", ocorrencias: "ocorrencias", materiais: "materiais" };
  const pelaFicha = (i: ItemObra) => (i.tipo === "rota" && COL_ROTA[i.k] && X.podeCol ? X.podeCol(COL_ROTA[i.k], false) : null);
  const ve = (i: ItemObra) => (pelaFicha(i) !== null ? !!pelaFicha(i) : pode(i.pode)) && (i.tipo === "rota" || (X.can("obras") && (!conv || (i.k === "mensagens" && (!X.podeCol || X.podeCol("mensagens", false) !== false)) || (!!COL_CONV[i.k] && X.list(COL_CONV[i.k]).some((r: any) => r.obraId === ob.id)))));
  return MENU_OBRA.map(([g, its]) => [g, its.filter(ve)] as [string, ItemObra[]]).filter((g) => g[1].length);
}
// Simplicidade (18/12/2026): o menu da obra mostra só os grupos; abre-se um de cada vez.
const grupoAberto: Record<string, string> = {};
export function grupoDoItem(X: any, ob: any, k: string): string {
  const g = menuObra(X, ob).find(([, its]) => its.some((i) => i.k === k));
  return g ? g[0] : "";
}
export const grupoObraAberto = (ob: any) => grupoAberto[ob.id] || "";
export function abrirGrupoObra(ob: any, g: string) { grupoAberto[ob.id] = g; }
export const ICONE_GRUPO: Record<string, string> = { "Projeto": "ob-projeto", "Orçamento e contrato": "ob-orcamento", "Execução": "ob-cronograma", "Dinheiro": "ob-pagamentos", "Cliente e equipa": "ob-cliente", "Garantia": "ob-garantia" };
export const iconeItemObra = (X: any, k: string) => ICONES["ob-" + k] || ICONES[k] || iconDe(X, k);
// A parte da ficha que está aberta («dados» é o Resumo).
export function tabObra(X: any, ob: any): string {
  const v = (X.ui.tab && X.ui.tab[ob.id]) || "";
  if (v === "dados" || menuObra(X, ob).some(([, its]) => its.some((i) => i.tipo === "tab" && i.k === v))) return v;
  return "dados";
}
// Mudar de obra sem sair do sítio (29/12/2026): quem está em várias obras escolhe aqui em qual trabalha.
// Na ficha, abre a mesma parte da outra obra; nos outros ecrãs (tarefas, desenhos…), muda o filtro da obra.
// «A trabalhar em» (30/12/2026): em cima da coluna da obra diz sempre em que obra se está; carregar abre
// uma lista com pesquisa (código, nome ou dono de obra) para escolher outra. Sem obra aberta (Obras, Projetos)
// mostra «Escolher obra…» e escolher abre a ficha dessa obra.
export function TrocarObra({ X, ob, className, abrir }: { X: any; ob: any | null; className?: string; abrir?: boolean }) {
  const [ab, setAb] = useState(false);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const obras = X.list("obras").filter((o: any) => !o.arquivada || (ob && o.id === ob.id)).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const t = q.trim().toLowerCase();
  const lista = obras.filter((o: any) => !t || [o.codigo, o.designacao, X.cliNome ? X.cliNome(o) : ""].some((v) => String(v || "").toLowerCase().includes(t)));
  const fechar = () => { setAb(false); setQ(""); setI(0); };
  const mudar = (id: string) => {
    fechar();
    const nova = X.S.obras[id];
    if (!nova || (ob && id === ob.id && !abrir)) return;
    const r: string = X.route || "";
    if (abrir) abrirItemObra(X, nova, { k: "dados", tipo: "tab" });
    else if (ob && r.startsWith("obra-")) abrirItemObra(X, nova, { k: (X.ui.tab && X.ui.tab[ob.id]) || "dados", tipo: "tab" });
    else if (ob) setFiltroObra(id);
    else abrirItemObra(X, nova, { k: "dados", tipo: "tab" });
  };
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); fechar(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setI(Math.min(i + 1, lista.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI(Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && lista[i]) { e.preventDefault(); mudar(lista[i].id); }
  };
  const podeTrocar = obras.length > 1 || !ob;
  return (
    <div className={cx("trocar-obra", className)}>
      <span className="trocar-obra-t">A trabalhar em</span>
      {podeTrocar ? (
        <button type="button" className="trocar-obra-bt" aria-haspopup="listbox" aria-expanded={ab} aria-label={(ob ? "A trabalhar em " + nomeCurtoObra(ob) : "Escolher obra") + ". Mudar de obra"} onClick={(e) => { if (ab) { fechar(); return; } const r = e.currentTarget.getBoundingClientRect(); setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 316)) }); setAb(true); }}>
          {ob ? <strong>{nomeCurtoObra(ob)}</strong> : <span className="trocar-obra-vazio">Escolher obra…</span>}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      ) : <strong className="trocar-obra-so">{nomeCurtoObra(ob)}</strong>}
      {ab ? createPortal(<>
        <div className="trocar-obra-fundo" aria-hidden="true" onClick={fechar} />
        <div className="trocar-obra-pop" style={pos || undefined} onKeyDown={tecla}>
          <input type="search" autoFocus placeholder="Pesquisar obra" aria-label="Pesquisar obra" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} />
          <div role="listbox" aria-label="Obras" className="trocar-obra-lista">
            {lista.length ? lista.map((o: any, n: number) => (
              <button key={o.id} type="button" role="option" aria-selected={!!ob && o.id === ob.id} className={cx("trocar-obra-op", n === i && "foco", ob && o.id === ob.id && "on")} onMouseEnter={() => setI(n)} onClick={() => mudar(o.id)}>
                <span className="doca-cara" style={{ background: o.cor || X.CORES[0] }} aria-hidden="true">{iniciaisObra(o)}</span>
                <span className="trocar-obra-txt"><b>{nomeCurtoObra(o)}</b><span className="muted">{o.codigo}{X.ESTADOS[o.estado] ? " · " + X.ESTADOS[o.estado] : ""}</span></span>
              </button>
            )) : <p className="muted trocar-obra-nada">Nenhuma obra com «{q}».</p>}
          </div>
        </div>
      </>, document.body) : null}
    </div>
  );
}
export function abrirItemObra(X: any, ob: any, i: { k: string; tipo: "tab" | "rota" }) {
  setFiltroObra(ob.id, false);
  if (i.tipo === "rota") { location.hash = "#" + i.k; return; }
  X.ui.tab[ob.id] = i.k;
  // cada parte da obra tem o seu endereço, para se poder guardar ou enviar o link
  const h = "#obra-" + ob.id + (i.k === "dados" ? "" : "/" + i.k);
  if (location.hash === h) X.render(); else location.hash = h;
}
// Os botões soltos da ficha saíram (18/12/2026): o menu da obra está na coluna ao lado (computador) e no ecrã da obra (telemóvel).
export function botoesObra(X: any, ob?: any): [string, string, string, string][] {
  return (ob ? menuObra(X, ob) : MENU_OBRA).flatMap(([, its]) => its).filter((i) => i.tipo === "rota").map((i) => [i.k, i.nome, "#" + i.k, iconeItemObra(X, i.k)]);
}

// No telemóvel as tabelas passam a cartões: cada linha é um cartão e cada célula leva o nome da coluna.
export function TabelasCartoes() {
  useLegacy();
  const X = L();
  const ativo = novoMenu(X);
  useEffect(() => {
    const v = document.getElementById("main");
    if (!v || !ativo) return;
    const marcar = () => {
      v.querySelectorAll("table:not(.cards):not(.nao-cartoes)").forEach((t) => {
        const tab = t as HTMLTableElement;
        const cab = tab.tHead ? Array.from(tab.tHead.rows[tab.tHead.rows.length - 1].cells).map((c) => (c.textContent || "").trim()) : [];
        if (cab.length > 9) { tab.classList.add("nao-cartoes"); return; }
        tab.classList.add("cards");
        Array.from(tab.tBodies).concat(tab.tFoot ? [tab.tFoot as any] : []).forEach((b: any) => Array.from(b.rows as HTMLCollectionOf<HTMLTableRowElement>).forEach((r) => {
          let i = 0;
          Array.from(r.cells).forEach((c) => { const l = cab[i]; if (l && !c.hasAttribute("data-label")) c.setAttribute("data-label", l); i += c.colSpan || 1; });
        }));
      });
    };
    marcar();
    const mo = new MutationObserver(() => marcar());
    mo.observe(v, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [ativo]);
  return null;
}
export { filtroObra };
