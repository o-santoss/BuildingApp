import { useEffect, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { menuDe, iconDe, Ligacao, rotuloGrupo, rotuloCurto, dicaBadge } from "./NavMenu";
import { useIaEstado } from "./IaUso";
import { useEmpresa } from "./Admin";
import { todosOsAvisos } from "./CentralAvisos";
import { ModoNoturno } from "./Tema";
import { novoMenu, secaoDe, entradaSecao, quadrosDe, MaisColuna, ICONES, barraSec } from "./Construtor";

// Telemóvel: barra fixa em baixo com 5 botões, diferente por perfil. O resto (orçamento, autos, faturas,
// tesouraria, definições…) fica em "Mais", porque se usa sobretudo no computador.
// O dono de obra tem a sua própria barra, na área do cliente (Portal.tsx).
const BARRA: Record<string, string[]> = {
  encarregado: ["hoje", "fotos", "diario", "desenhos"],
  construtor: ["resumo", "obras", "tarefas", "aprovacoes"],
  pm: ["resumo", "obras", "tarefas", "aprovacoes"],
  admin: ["resumo", "obras", "tarefas", "aprovacoes"],
  arquiteto: ["resumo", "projetos", "desenhos", "tarefas"],
  engenheiro: ["resumo", "projetos", "desenhos", "tarefas"],
};
const NOMES: Record<string, string> = { resumo: "Hoje", hoje: "Hoje", fotos: "Fotos", diario: "Diário", desenhos: "Desenhos", obras: "Obras", tarefas: "Tarefas", aprovacoes: "Aprovações", projetos: "Projetos" };

export default function BarraBaixo() {
  useLegacy();
  const X = L();
  const [mais, setMais] = useState(false);
  const ativo = !!(X && X.S && X.perfil && X.role !== "dono" && !document.body.classList.contains("entrar"));
  useEffect(() => {
    document.body.classList.toggle("com-barra", ativo);
  });
  const rota = X && X.route;
  useEffect(() => { setMais(false); }, [rota]);
  if (!ativo) return null;
  if (novoMenu(X)) return <BarraNova X={X} mais={mais} setMais={setMais} />;
  const { grupos, itens, bd, cur } = menuDe(X);
  const todos = grupos.flatMap((g) => g[1]);
  const barra = (BARRA[X.perfil] || BARRA.construtor).filter((h) => todos.includes(h));
  const resto: [string, string[]][] = grupos.map(([g, hs]) => [g, hs.filter((h) => !barra.includes(h))] as [string, string[]]).filter(([, hs]) => hs.length);
  const emMais = !barra.includes(cur);
  const bdMais = resto.reduce((n, [, hs]) => n + hs.reduce((m, h) => m + (bd[h] || 0), 0), 0);
  return (
    <div id="barra-baixo">
      {mais ? (
        <div className="pmais" role="dialog" aria-label="Mais opções">
          {resto.map(([g, hs]) => (
            <div key={g}>
              <div className="ng">{rotuloGrupo(g)}</div>
              {hs.map((h) => <Ligacao key={h} X={X} h={h} nome={itens[h][0]} bd={bd[h]} on={cur === h} className="pnav" />)}
            </div>
          ))}
          <div className="pm-linha"><ModoNoturno curto /></div>
          <div className="pm-linha">
            <span className="muted" style={{ fontSize: 13 }}>{(X.membro && (X.membro.nome || X.membro.email)) || (X.PERFIS[X.perfil] || {}).nome}</span>
            <button type="button" className="btn sm" data-act="trocarPerfil">A sua conta</button>
          </div>
        </div>
      ) : null}
      <nav className="pbar" aria-label="Menu principal">
        {barra.map((h) => (
          <a key={h} href={"#" + h} className={cx("pnav", cur === h && "on")} aria-current={cur === h ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconDe(X, h) }} />
            <span>{NOMES[h] || itens[h][0]}</span>
            {bd[h] ? <b className="badge">{bd[h]}</b> : null}
          </a>
        ))}
        <button type="button" className={cx("pnav", (mais || emMais) && "on")} aria-expanded={mais} onClick={() => setMais(!mais)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconDe(X, "mais") }} />
          <span>Mais</span>
          {bdMais ? <b className="badge">{bdMais}</b> : null}
        </button>
      </nav>
    </div>
  );
}

// Construtor e administrador: Hoje · Operações · Equipas · Gestão · Mais (esboços de 14/12/2026).
function BarraNova({ X, mais, setMais }: { X: any; mais: boolean; setMais: (v: boolean) => void }) {
  const { cur } = menuDe(X);
  const sec = secaoDe(X);
  const ia = useIaEstado();
  const emp = useEmpresa(X.perfil === "admin" ? X : null);
  const nHoje = todosOsAvisos(X, ia, X.perfil === "admin" ? emp : null).length;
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
