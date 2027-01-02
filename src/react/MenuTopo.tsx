import { useEffect, useRef, useState } from "react";
import { cx, L, useLegacy } from "./bridge";
import { mudarTema, temaNoite } from "./Tema";

// Barra de menus no topo (30/12/2026, como no Archicad e no e-mail): Ficheiro, Editar, Ver, Obra e Ajuda,
// com as funções básicas de qualquer ecrã. O resto continua nas barras do lado. Só no computador.
const TXT_K = "lpjcdb-texto-maior";
export function aplicarTexto() {
  let on = false;
  try { on = localStorage.getItem(TXT_K) === "1"; } catch (e) { /* sem armazenamento */ }
  document.documentElement.classList.toggle("texto-maior", on);
  return on;
}
const clicar = (sel: string) => { const b = document.querySelector(sel) as HTMLElement | null; if (b) b.click(); };
type Item = { nome: string; atalho?: string; fazer: () => void; desligado?: boolean; marcado?: boolean } | "-";

export function MenuTopo() {
  useLegacy();
  const X = L();
  const [ab, setAb] = useState<string | null>(null);
  const [, refazer] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { aplicarTexto(); }, []);
  const rota = X && X.route;
  useEffect(() => { setAb(null); }, [rota]);
  useEffect(() => {
    if (!ab) return;
    const fora = (e: MouseEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) setAb(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAb(null); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [ab]);
  if (!X || !X.S) return null;
  const undo = document.getElementById("undo") as HTMLButtonElement | null;
  const noite = temaNoite();
  const maior = document.documentElement.classList.contains("texto-maior");
  const recolhido = document.body.classList.contains("rail");
  // botões da página atual (vistas e Excel): o menu só os mostra quando a página os tem
  const botao = (txt: string, sel = "button") => Array.from(document.querySelectorAll("#view " + sel)).find((b) => (b.textContent || "").trim().startsWith(txt)) as HTMLElement | undefined;
  const depois = (hash: string, txt: string) => { location.hash = hash; setTimeout(() => { const b = botao(txt, "button,#view label.btn"); if (b) b.click(); }, 300); };
  const vistas = ["Lista", "Quadro", "Cronograma", "Mapa do tempo", "Dia", "Semana", "Mês"].filter((v) => botao(v, "[role=tab],.seg button,.ag-vistas button"));
  const excel = botao("Descarregar (Excel)") || botao("Descarregar");
  const obAberta = X.S.obras[(X.route || "").replace(/^obra-/, "")] || null;
  const menus: [string, Item[]][] = [
    ["Ficheiro", [
      { nome: "Carregar desenhos…", fazer: () => depois("#desenhos", "Carregar desenhos") },
      { nome: "Nova tarefa", fazer: () => depois("#tarefas", "+ Nova tarefa") },
      { nome: "Marcar reunião", fazer: () => depois("#agenda", "+ Marcar reunião") },
      "-",
      { nome: "Descarregar esta lista em Excel", fazer: () => excel && excel.click(), desligado: !excel },
      { nome: "Imprimir ou guardar em PDF", atalho: "Ctrl+P", fazer: () => window.print() },
      "-",
      { nome: "A minha conta", fazer: () => clicar(".topo-ic .ti.ini") },
    ]],
    ["Editar", [
      { nome: "Anular a última alteração", atalho: "Ctrl+Z", fazer: () => clicar("#undo"), desligado: !undo || undo.disabled },
      { nome: "Pesquisar", fazer: () => { const i = document.querySelector(".pesq input") as HTMLInputElement | null; if (i) i.focus(); } },
      { nome: "Copiar o link desta página", fazer: () => { try { navigator.clipboard.writeText(location.href); X.toast("Link copiado."); } catch (e) { /* sem permissão */ } } },
    ]],
    ["Ver", [
      { nome: "Modo noturno", marcado: noite, fazer: () => mudarTema(!noite) },
      { nome: "Letra maior", marcado: maior, fazer: () => { try { localStorage.setItem(TXT_K, maior ? "0" : "1"); } catch (e) { /* */ } aplicarTexto(); } },
      { nome: recolhido ? "Mostrar os nomes do menu" : "Recolher o menu aos ícones", fazer: () => clicar(".rail-alt") },
      { nome: "Mostrar as mensagens", fazer: () => clicar(".doca-pilula") },
      ...(vistas.length ? ["-" as const, ...vistas.map((v) => ({ nome: v, fazer: () => { const b = botao(v, "[role=tab],.seg button,.ag-vistas button"); if (b) b.click(); } }))] : []),
    ]],
    ["Obra", [
      { nome: "Mudar de obra…", fazer: () => clicar("#col2 .trocar-obra-bt") },
      { nome: "Ficha desta obra", fazer: () => { if (obAberta) location.hash = "#obra-" + obAberta.id; }, desligado: !obAberta },
      { nome: "Desenhos", fazer: () => { location.hash = "#desenhos"; } },
      { nome: "Tarefas", fazer: () => { location.hash = "#tarefas"; } },
      "-",
      { nome: "Todas as obras", fazer: () => { location.hash = "#obras"; } },
    ]],
    ["Ajuda", [
      { nome: "Ajuda", fazer: () => { location.hash = "#ajuda"; } },
      { nome: "Começar o tutorial", fazer: () => { location.hash = "#tutorial"; } },
    ]],
  ];
  return (
    <div className="menu-topo" ref={caixa} role="menubar" aria-label="Menu principal">
      {menus.map(([nome, its]) => (
        <div key={nome} className="mt-m">
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={ab === nome} className={cx("mt-bt", ab === nome && "on")}
            onClick={() => setAb(ab === nome ? null : nome)} onMouseEnter={() => { if (ab && ab !== nome) setAb(nome); }}>{nome}</button>
          {ab === nome ? (
            <div className="mt-lista" role="menu" aria-label={nome}>
              {its.map((i, n) => i === "-" ? <hr key={n} /> : (
                <button key={i.nome} type="button" role={i.marcado === undefined ? "menuitem" : "menuitemcheckbox"} aria-checked={i.marcado === undefined ? undefined : i.marcado}
                  className="mt-i" disabled={i.desligado} onClick={() => { setAb(null); i.fazer(); refazer((v) => v + 1); X.render(); }}>
                  <span className="mt-v" aria-hidden="true">{i.marcado ? "✓" : ""}</span>
                  <span className="mt-n">{i.nome}</span>
                  {i.atalho ? <span className="mt-a">{i.atalho}</span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
