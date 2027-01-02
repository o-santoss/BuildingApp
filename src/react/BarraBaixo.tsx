import { useEffect, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { menuDe, iconDe, rotuloCurto, dicaBadge } from "./NavMenu";
import { useEmpresa } from "./Admin";
import { todosOsAvisos } from "./CentralAvisos";
import { irDesenhos, minhasDe, projetoDe, vistaDesenhos, vistaProjeto, type Projeto } from "./Desenhos";
import { novoMenu, secaoDe, entradaSecao, quadrosDe, MaisColuna, ICONES, barraSec } from "./Construtor";

// Telemóvel: barra fixa em baixo com 5 botões, diferente por perfil. O resto fica nas barras seguintes,
// a que se chega pela seta (o modo noturno e a conta estão no topo).
// O dono de obra tem a sua própria barra, na área do cliente (Portal.tsx).
const BARRA: Record<string, string[]> = {
  encarregado: ["hoje", "fotos", "diario", "desenhos"],
  construtor: ["resumo", "obras", "tarefas", "aprovacoes"],
  pm: ["resumo", "obras", "tarefas", "aprovacoes"],
  admin: ["resumo", "obras", "tarefas", "aprovacoes"],
  arquiteto: ["resumo", "obras", "desenhos", "tarefas"],
  engenheiro: ["resumo", "obras", "desenhos", "tarefas"],
};
const NOMES: Record<string, string> = { resumo: "Hoje", hoje: "Hoje", fotos: "Fotos", diario: "Diário", desenhos: "Desenhos", obras: "Obras", tarefas: "Tarefas", aprovacoes: "Aprovações" };

const DS_BARRA: [Projeto, string, string][] = [
  ["arq", "Arquitetura", '<path d="M4 20h16M6 20V8l6-4 6 4v12"/><path d="M10 20v-5h4v5"/>'],
  ["eng", "Engenharia", ""],
  ["pai", "Paisagismo", '<path d="M12 21v-8"/><path d="M12 13c-4 0-6-3-6-6s3-4 6-4 6 1 6 4-2 6-6 6z"/><path d="M7 21h10"/>'],
];

export default function BarraBaixo() {
  useLegacy();
  const X = L();
  const [mais, setMais] = useState(false);
  const [pag, setPag] = useState(-1);
  const ativo = !!(X && X.S && X.perfil && X.role !== "dono" && !document.body.classList.contains("entrar"));
  useEffect(() => {
    document.body.classList.toggle("com-barra", ativo);
  });
  const [vista, setV] = useState(vistaDesenhos);
  useEffect(() => { const f = () => setV(vistaDesenhos()); window.addEventListener("ds-mudou", f); return () => window.removeEventListener("ds-mudou", f); }, []);
  const rota = X && X.route;
  useEffect(() => { setMais(false); setPag(-1); }, [rota]);
  if (!ativo) return null;
  if (novoMenu(X)) return <BarraNova X={X} mais={mais} setMais={setMais} />;
  const { grupos, itens, bd, cur } = menuDe(X);
  const todos = grupos.flatMap((g) => g[1]);
  const barra = (BARRA[X.perfil] || BARRA.construtor).filter((h) => todos.includes(h));
  // Folha 1 do arquiteto (21/12/2026): o «Mais» passa a uma seta que muda a barra para os outros botões,
  // de 4 em 4; na última barra, a seta volta à primeira. O número em cima da seta é o que está por ver nas outras barras.
  const resto = grupos.flatMap(([, hs]) => hs).filter((h) => !barra.includes(h) && itens[h]);
  const pags: string[][] = [barra];
  for (let i = 0; i < resto.length; i += 4) pags.push(resto.slice(i, i + 4));
  // Nos desenhos, a primeira barra do arquiteto e do engenheiro são os três projetos, como no menu do computador (02/01/2027)
  const arqEng = minhasDe(X).length > 0;
  if (arqEng && cur === "desenhos") pags.unshift(["resumo", ...DS_BARRA.map(([k]) => "ds:" + k)]);
  const proj = projetoDe(X, vista);
  const doCur = arqEng && cur === "desenhos" ? 0 : Math.max(0, pags.findIndex((p) => p.includes(cur)));
  const p = Math.min(pag < 0 ? doCur : pag, pags.length - 1);
  const ultima = p === pags.length - 1;
  const bdOutras = pags.reduce((n, pg, i) => (i === p ? n : n + pg.reduce((m, h) => m + (bd[h] || 0), 0)), 0);
  return (
    <div id="barra-baixo">
      <nav className="pbar" aria-label={"Menu principal" + (pags.length > 1 ? ", barra " + (p + 1) + " de " + pags.length : "")}>
        {pags[p].map((h) => h.startsWith("ds:") ? DS_BARRA.filter(([k]) => "ds:" + k === h).map(([k, nome, icone]) => (
          <button key={h} type="button" className={cx("pnav", proj === k && "on")} aria-current={proj === k ? "page" : undefined} onClick={() => irDesenhos(vistaProjeto(X, k))}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icone || iconDe(X, "desenhos") }} /><span>{nome}</span>
          </button>
        )) : (
          <a key={h} href={"#" + h} className={cx("pnav", cur === h && "on")} aria-current={cur === h ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconDe(X, h) }} />
            <span>{arqEng && h === "obras" ? "Projetos" : NOMES[h] || itens[h][0]}</span>
            {bd[h] ? <b className="badge">{bd[h]}</b> : null}
          </a>
        ))}
        {pags[p].length < 4 ? Array.from({ length: 4 - pags[p].length }).map((_, i) => <span key={"v" + i} className="pnav pnav-vazio" aria-hidden="true" />) : null}
        {pags.length > 1 ? (
          <button type="button" className="pnav pnav-seta" aria-label={ultima ? "Voltar aos primeiros botões" : "Mais botões"} onClick={() => setPag(ultima ? 0 : p + 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ultima ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
            <span>{ultima ? "Voltar" : "Mais"}</span>
            {bdOutras ? <b className="badge">{bdOutras}</b> : null}
          </button>
        ) : null}
      </nav>
    </div>
  );
}

// Construtor e administrador: Hoje · Operações · Equipas · Gestão · Mais (esboços de 14/12/2026).
function BarraNova({ X, mais, setMais }: { X: any; mais: boolean; setMais: (v: boolean) => void }) {
  const { cur } = menuDe(X);
  const sec = secaoDe(X);
  const emp = useEmpresa(X.perfil === "admin" ? X : null);
  const nHoje = todosOsAvisos(X, X.perfil === "admin" ? emp : null).length;
  const BS = barraSec(X);
  const emMais = !!sec && !BS.includes(sec.g);
  return (
    <div id="barra-baixo">
      {mais ? <MaisColuna X={X} fechar={() => setMais(false)} /> : null}
      <nav className="pbar" aria-label="Menu principal">
        <a href="#resumo" className={cx("pnav", cur === "resumo" && !mais && "on")} aria-current={cur === "resumo" ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES.resumo }} />
          <span>Hoje</span>
          {nHoje ? <b className="badge laranja" title={dicaBadge("hoje", nHoje)} aria-label={dicaBadge("hoje", nHoje)}>{nHoje}</b> : null}
        </a>
        {BS.map((g) => {
          const q = quadrosDe(X, g);
          if (!q.length) return null;
          const on = !!sec && sec.g === g && !mais;
          return (
            <a key={g} href={"#" + entradaSecao(g, q)} className={cx("pnav", on && "on")} aria-current={on ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES[g] }} />
              <span>{rotuloCurto(g)}</span>
            </a>
          );
        })}
        <button type="button" className={cx("pnav", (mais || emMais) && "on")} aria-expanded={mais} aria-haspopup="menu" onClick={() => setMais(!mais)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES.mais }} />
          <span>Mais</span>
        </button>
      </nav>
    </div>
  );
}
