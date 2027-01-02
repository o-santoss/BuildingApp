import PermissoesPapeis from "./react/PermissoesPapeis";
import { MenuTopo } from "./react/MenuTopo";
import { Fichas, Perguntas } from "./react/DesenhosObra";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { LEGACY_FILES } from "./legacyFiles";
import { useScreen, useLegacy, L } from "./react/bridge";
import Lateral, { Coluna2 } from "./react/Lateral";
import Pesquisa from "./react/Pesquisa";
import Portal from "./react/Portal";
import ObraDoDia from "./react/ObraDoDia";
import ObrasLista from "./react/ObrasLista";
import ObraFicha from "./react/ObraFicha";
import Planeamento from "./react/Planeamento";
import Tarefas from "./react/Tarefas";
import Desenhos from "./react/Desenhos";
import ValorHora from "./react/ValorHora";
import AvisosDesenhos from "./react/AvisosDesenhos";
import Planos from "./react/Planos";
import Pessoas from "./react/Pessoas";
import Resumo from "./react/Resumo";
import CentralAvisos from "./react/CentralAvisos";
import Perfil from "./react/Perfil";
import ConvitesProjeto from "./react/ConvitesProjeto";
import { instalarPlurais } from "./react/plurais";
import Equipamentos, { EquipFicha } from "./react/Equipamentos";
import BarraBaixo from "./react/BarraBaixo";
import TemaCard, { TemaSync } from "./react/Tema";
import EquipasEcra from "./react/EquipasEcra";
import Agenda from "./react/Agenda";
import { Documentos, TesourariaGeral, FaturacaoMovel, limparCompleto, pedirCompleto } from "./react/Movel";
import { MensagensPagina } from "./react/Mensagens";
import { SubMenu, TopoIcones, TabelasCartoes, novoMenu } from "./react/Construtor";
import { Ocorrencias, Materiais, Maquinas, Contactos } from "./react/Estaleiro";

// Pré-visualização de um ramo ligada a uma base de dados (ver vite.config.ts).
const AMBIENTE = import.meta.env.VITE_AMBIENTE as string | undefined;
const STAGING = AMBIENTE === "staging" || AMBIENTE === "pre-visualizacao-base-principal";

// Estrutura da página. Os ecrãs são desenhados pelos módulos em public/legacy,
// que usam estes ids (#nav, #view, #modal-root…). Não mudar os ids sem mudar os módulos.
function Shell() {
  return (
    <>
      <aside id="side" aria-label="Menu principal">
        <div className="brand">
          <a href="#" aria-label="Locqui, início">
            <img className="lpjlogo" src="/logo.png" alt="Locqui" />
          </a>
          <div className="prod">Locqui</div>
          <div className="emp" id="emp"></div>
        </div>
        <nav id="nav"><Lateral /></nav>
        <div id="sync"><i></i><span>A ligar aos dados…</span></div>
      </aside>
      <nav id="col2" aria-label="Opções da secção"><Coluna2 /></nav>
      <div id="main">
        <header id="top">
          <button className="btn sm" id="menu" type="button" data-act="menu" aria-label="Abrir menu">Menu</button>
          <a id="toplogo" href="#" aria-label="Locqui, início">
            <img className="lpjlogo" src="/logo.png" alt="Locqui" />
          </a>
          <MenuTopo />
          <span className="sp"></span>
          <button className="ti" id="undo" type="button" data-act="undo" disabled title="Não há nada para anular" aria-label="Anular a última alteração">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
          </button>
          <Pesquisa />
          <TopoIcones />
          <button type="button" className="perfbtn" id="perfbtn" data-act="trocarPerfil" title="A sua conta"></button>
          <select id="role" data-ch="role" aria-label="Ver como" style={{ display: "none" }}></select>
        </header>
        {STAGING ? (
          <div id="demo-bar" role="note">
            <strong>Pré-visualização de um ramo em teste.</strong> {AMBIENTE === "staging" ? "Ligada à base de dados de testes (staging)." : "Ligada à mesma base de dados da app principal: o que gravar aqui fica gravado."}
          </div>
        ) : null}
        <div id="rx-avisos"></div>
        <ConvitesProjeto />
        <SubMenu />
        <main id="view"><div className="empty"><h3>A carregar os dados…</h3></div></main>
      </div>
      <div id="modal-root"></div>
      <div id="rgpd" hidden></div>
      <div id="toast" role="status"></div>
      <BarraBaixo />
    </>
  );
}

// Carrega os módulos uma só vez, por ordem, depois de a estrutura existir.
let started = false;
function loadLegacy() {
  if (started) return;
  started = true;
  const next = (i: number) => {
    if (i >= LEGACY_FILES.length) return;
    const el = document.createElement("script");
    el.src = "/legacy/" + LEGACY_FILES[i];
    el.async = false;
    el.onload = () => next(i + 1);
    el.onerror = () => console.error("Não foi possível carregar " + LEGACY_FILES[i]);
    document.body.appendChild(el);
  };
  next(0);
}

// Ecrãs já em React, mostrados dentro de #view (a aplicação cria o #rx-view).
// Peças React dentro de ecrãs antigos (por agora: o valor por hora, em Definições).
function ReactParts() {
  useLegacy();
  const taxas = typeof document !== "undefined" ? document.getElementById("rx-taxas") : null;
  const avisos = typeof document !== "undefined" ? document.getElementById("rx-avisos") : null;
  const planos = typeof document !== "undefined" ? document.getElementById("rx-planos") : null;
  const pessoas = typeof document !== "undefined" ? document.getElementById("rx-pessoas") : null;
  const tema = typeof document !== "undefined" ? document.getElementById("rx-tema") : null;
  const permissoes = typeof document !== "undefined" ? document.getElementById("rx-permissoes") : null;
  return (
    <>
      {taxas ? createPortal(<ValorHora />, taxas) : null}
      {avisos ? createPortal(<AvisosDesenhos />, avisos) : null}
      {planos ? createPortal(<Planos />, planos) : null}
      {tema ? createPortal(<TemaCard />, tema) : null}
      {permissoes ? createPortal(<PermissoesPapeis />, permissoes) : null}
      {pessoas ? createPortal(<Pessoas key={pessoas.dataset.ref} refId={pessoas.dataset.ref || ""} />, pessoas) : null}
    </>
  );
}

function ReactScreen() {
  const screen = useScreen();
  useLegacy();
  if (L()) limparCompleto(L());
  // Um só «Hoje» (18/12/2026): o antigo «Painel» do administrador abre o Hoje, que já tem os mesmos números.
  if (L() && L().route === "painel" && novoMenu(L()) && location.hash === "#painel") location.replace("#resumo");
  const host = typeof document !== "undefined" ? document.getElementById("rx-view") : null;
  if (!screen || !host) return null;
  const ecras = { portal: <Portal />, hoje: <ObraDoDia />, resumo: <Resumo />, equip: <Equipamentos />, equipficha: <EquipFicha key={String(L().route)} id={String(L().route || "").slice(6)} />, fotos: <ObraDoDia key="fotos" so="fotos" />, diario: <ObraDoDia key="diario" so="diario" />, obras: <ObrasLista />, obra: <ObraFicha />, plan: <Planeamento />, tarefas: <Tarefas />, desenhos: <Desenhos />, mensagens: <MensagensPagina />, equipas: <EquipasEcra />, agenda: <Agenda />, documentos: <Documentos />, tesouraria: <TesourariaGeral />, fatmovel: <FaturacaoMovel X={L()} completo={() => pedirCompleto(L())} />, ocorrencias: <Ocorrencias X={L()} />, materiais: <Materiais X={L()} />, maquinas: <Maquinas X={L()} />, contactos: <Contactos X={L()} />, fichas: <Fichas />, perguntas: <Perguntas />, notificacoes: <CentralAvisos />, perfil: <Perfil /> };
  return createPortal(ecras[screen], host);
}

export default function App() {
  useEffect(() => { loadLegacy(); instalarPlurais(); }, []);
  // A app rola por dentro (#view, menus); a página em si nunca rola. Quando um botão do menu leva a uma
  // parte das Definições (Permissões, Utilizadores, Registos…), o navegador também empurrava a página para
  // cima: o menu ficava cortado, com uma faixa vazia por baixo. Aqui a página volta logo ao sítio.
  useEffect(() => {
    const fixa = () => {
      if (!window.scrollX && !window.scrollY) return;
      if (getComputedStyle(document.body).overflowY !== "hidden") return;
      window.scrollTo(0, 0);
    };
    window.addEventListener("scroll", fixa, { passive: true });
    return () => window.removeEventListener("scroll", fixa);
  }, []);
  return (
    <>
      <Shell />
      <ReactScreen />
      <ReactParts />
      <TemaSync />
      <TabelasCartoes />
    </>
  );
}
