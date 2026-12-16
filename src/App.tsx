import { Fichas, Mapas, Media3D, Modelos, Perguntas } from "./react/DesenhosObra";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { LEGACY_FILES } from "./legacyFiles";
import { useScreen, useLegacy, L } from "./react/bridge";
import Lateral, { Coluna2 } from "./react/Lateral";
import { PerguntarBotao, PerguntarPainel, Pesquisa } from "./react/Perguntar";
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
import { instalarPlurais } from "./react/plurais";
import Equipamentos, { EquipFicha } from "./react/Equipamentos";
import BarraBaixo from "./react/BarraBaixo";
import TemaCard, { TemaSync } from "./react/Tema";
import IaUso from "./react/IaUso";
import EquipasEcra from "./react/EquipasEcra";
import Agenda from "./react/Agenda";
import { Documentos, TesourariaGeral, FaturacaoMovel, limparCompleto, pedirCompleto } from "./react/Movel";
import { SubMenu, TopoIcones, TabelasCartoes } from "./react/Construtor";
import Toconline from "./react/Toconline";
import { Ocorrencias, Materiais, Maquinas, Contactos } from "./react/Estaleiro";

const DEMO = (() => { try { return new URLSearchParams(location.search).has("demo"); } catch (e) { return false; } })();

// Estrutura da página. Os ecrãs são desenhados pelos módulos em public/legacy,
// que usam estes ids (#nav, #view, #modal-root…). Não mudar os ids sem mudar os módulos.
function Shell() {
  return (
    <>
      <aside id="side" aria-label="Menu principal">
        <div className="brand">
          <a href="https://www.lpjsports.pt" target="_blank" rel="noopener">
            <img className="lpjlogo" src="/logo-lpj-sports.jpg" alt="LPJ Sports.pt" />
          </a>
          <div className="prod">Construction Desk</div>
          <div className="emp" id="emp"></div>
        </div>
        <nav id="nav"><Lateral /></nav>
        <div id="sync"><i></i><span>A ligar aos dados…</span></div>
      </aside>
      <nav id="col2" aria-label="Opções da secção"><Coluna2 /></nav>
      <div id="main">
        <header id="top">
          <button className="btn sm" id="menu" type="button" data-act="menu" aria-label="Abrir menu">Menu</button>
          <a id="toplogo" href="https://www.lpjsports.pt" target="_blank" rel="noopener">
            <img className="lpjlogo" src="/logo-lpj-sports.jpg" alt="LPJ Sports.pt" />
          </a>
          <span className="sp"></span>
          <button className="btn sm" id="undo" type="button" data-act="undo" disabled title="Não há nada para anular">Anular</button>
          <PerguntarBotao />
          <Pesquisa />
          <TopoIcones />
          <button type="button" className="perfbtn" id="perfbtn" data-act="trocarPerfil" title="A sua conta"></button>
          <select id="role" data-ch="role" aria-label="Ver como" style={{ display: "none" }}></select>
        </header>
        {DEMO ? (
          <div id="demo-bar" role="note">
            <strong>Modo de demonstração.</strong> Obras e dados fictícios, guardados só neste browser. Nada daqui chega às contas reais.
            <a href={typeof location !== "undefined" ? location.pathname : "/"}>Sair da demonstração</a>
          </div>
        ) : null}
        <div id="rx-avisos"></div>
        <SubMenu />
        <main id="view"><div className="empty"><h3>A carregar os dados…</h3></div></main>
      </div>
      <aside id="ia-painel" aria-label="Perguntar à app"><PerguntarPainel /></aside>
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
  const iaEl = typeof document !== "undefined" ? document.getElementById("rx-ia") : null;
  const tocEl = typeof document !== "undefined" ? document.getElementById("rx-toc") : null;
  return (
    <>
      {taxas ? createPortal(<ValorHora />, taxas) : null}
      {avisos ? createPortal(<AvisosDesenhos />, avisos) : null}
      {planos ? createPortal(<Planos />, planos) : null}
      {tema ? createPortal(<TemaCard />, tema) : null}
      {iaEl ? createPortal(<IaUso />, iaEl) : null}
      {tocEl ? createPortal(<Toconline />, tocEl) : null}
      {pessoas ? createPortal(<Pessoas key={pessoas.dataset.ref} refId={pessoas.dataset.ref || ""} />, pessoas) : null}
    </>
  );
}

function ReactScreen() {
  const screen = useScreen();
  useLegacy();
  if (L()) limparCompleto(L());
  const host = typeof document !== "undefined" ? document.getElementById("rx-view") : null;
  if (!screen || !host) return null;
  const ecras = { portal: <Portal />, hoje: <ObraDoDia />, resumo: <Resumo />, equip: <Equipamentos />, equipficha: <EquipFicha key={String(L().route)} id={String(L().route || "").slice(6)} />, fotos: <ObraDoDia key="fotos" so="fotos" />, diario: <ObraDoDia key="diario" so="diario" />, obras: <ObrasLista />, obra: <ObraFicha />, plan: <Planeamento />, tarefas: <Tarefas />, desenhos: <Desenhos />, equipas: <EquipasEcra />, agenda: <Agenda />, documentos: <Documentos />, tesouraria: <TesourariaGeral />, fatmovel: <FaturacaoMovel X={L()} completo={() => pedirCompleto(L())} />, ocorrencias: <Ocorrencias X={L()} />, materiais: <Materiais X={L()} />, maquinas: <Maquinas X={L()} />, contactos: <Contactos X={L()} />, mapas: <Mapas />, fichas: <Fichas />, media3d: <Media3D />, ifc: <Modelos />, perguntas: <Perguntas />, notificacoes: <CentralAvisos /> };
  return createPortal(ecras[screen], host);
}

export default function App() {
  useEffect(() => { loadLegacy(); instalarPlurais(); }, []);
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
