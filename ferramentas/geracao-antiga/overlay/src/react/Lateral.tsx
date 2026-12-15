import { useEffect, useState, useSyncExternalStore } from "react";
import { convidado, cx, L, useLegacy } from "./bridge";
import { iconDe, menuDe } from "./NavMenu";
import NavMenu from "./NavMenu";
import { setFiltroObra, usoObras } from "./filtro";
import { barraSec, entradaSecao, FiltroObra, ic, ICONES, MaisColuna, nomeCurtoObra, nomeEntrada, novoMenu, quadrosDe, secaoDe, seccoes, BOTOES_OBRA, useMovel } from "./Construtor";
import { avisosHoje } from "./hoje";
import { obrasEnc } from "./Estaleiro";

// Computador (PDF de 15/12/2026): o menu fica sempre recolhido aos ícones, com o nome por baixo,
// e por baixo as 3 obras mais usadas (iniciais e cor de cada uma) e «Mais obras».
// Uma secção com opções (uma obra, Operações, Equipas, Gestão…) abre ao lado uma coluna estreita com elas.
// O botão de cima abre e fecha o menu completo à mão.
const KA = "lpjcdb-menu-aberto";
let aberto = false;
try { aberto = localStorage.getItem(KA) === "1"; } catch (e) { /* sem armazenamento */ }
const subsA = new Set<() => void>();
const setAberto = (v: boolean) => { aberto = v; try { localStorage.setItem(KA, v ? "1" : "0"); } catch (e) { /* sem armazenamento */ } subsA.forEach((f) => f()); };
const useAberto = () => useSyncExternalStore((f) => { subsA.add(f); return () => subsA.delete(f); }, () => aberto);

export function railAtivo(X: any) {
  return !!(X && X.S && X.perfil && X.role !== "dono" && !document.body.classList.contains("entrar"));
}
export const iniciaisObra = (o: any) => {
  const p = nomeCurtoObra(o).replace(/^(o|a|os|as|de|da|do)\s+/i, "").split(/\s+/).filter((w) => w.length > 2 || /^[A-Z]/.test(w));
  return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : (p[0] || "").charAt(1) || "")).toUpperCase();
};
// Obras para a barra: as mais usadas primeiro.
export function obrasRail(X: any) {
  if (X.perfil === "encarregado") return obrasEnc(X);
  if (!X.can("obras") && !X.can("pres")) return [];
  const uso = usoObras();
  return X.list("obras").filter((o: any) => !o.arquivada && !["cancelada", "concluida"].includes(o.estado) && o.estado !== "proposta")
    .sort((a: any, b: any) => (uso[b.id] || 0) - (uso[a.id] || 0) || String(a.codigo).localeCompare(String(b.codigo)));
}

type Item = { k: string; nome: string; href?: string; icone: string; on: boolean; badge?: number };
function itens(X: any): Item[] {
  const r: string = X.route || "";
  const out: Item[] = [];
  const { grupos, itens: it, cur } = menuDe(X);
  const todos = grupos.flatMap((g) => g[1]);
  const home = todos.includes("resumo") ? "resumo" : todos.includes("hoje") ? "hoje" : todos[0];
  out.push({ k: "hoje", nome: "Hoje", href: "#" + home, icone: ICONES.resumo, on: r === home, badge: novoMenu(X) ? avisosHoje(X).length : 0 });
  if (todos.includes("agenda") || novoMenu(X)) out.push({ k: "agenda", nome: "Agenda", href: "#agenda", icone: ICONES.agenda, on: r === "agenda" });
  if (novoMenu(X)) {
    const s = secaoDe(X);
    barraSec(X).forEach((g) => {
      const q = quadrosDe(X, g);
      if (q.length) out.push({ k: g, nome: g, href: "#" + entradaSecao(g, q), icone: ICONES[g] || ic(X, q[0]), on: !!s && s.g === g && !r.startsWith("obra-") });
    });
  } else {
    grupos.filter(([g]) => !["Conta", "Cadastro"].includes(g)).forEach(([g, hs]) => {
      const l = hs.filter((h) => !["resumo", "agenda", "hoje"].includes(h) || (h === "hoje" && home !== "hoje"));
      if (!l.length) return;
      out.push({ k: g, nome: g.replace("Os meus projetos", "Projetos"), href: "#" + l[0], icone: ICONES[g] || iconDe(X, l[0]), on: l.includes(cur) && !r.startsWith("obra-") });
    });
  }
  return out.map((i) => ({ ...i, nome: it[i.k] && i.k !== "hoje" ? it[i.k][0] : i.nome }));
}

// Entradas do «Mais» de quem não tem o menu novo: Cadastro e Conta do menu antigo.
function MaisAntigo({ X, fechar }: { X: any; fechar: () => void }) {
  const { grupos, itens: it } = menuDe(X);
  const hs = grupos.filter(([g]) => ["Conta", "Cadastro"].includes(g)).flatMap((g) => g[1]);
  return (
    <div className="mais-coluna" role="menu" aria-label="Mais">
      {hs.map((h) => (
        <a key={h} role="menuitem" href={"#" + h} className="sm-q" onClick={fechar}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconDe(X, h) }} /><span>{it[h][0]}</span>
        </a>
      ))}
    </div>
  );
}

export default function Lateral() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const ab = useAberto();
  const [mais, setMais] = useState(false);
  const ativo = railAtivo(X) && !movel;
  useEffect(() => {
    document.body.classList.toggle("rail", ativo && !ab);
    document.body.classList.toggle("rail-aberto", ativo && ab);
  });
  const rota = X && X.route;
  useEffect(() => { setMais(false); }, [rota]);
  if (!X || !X.S) return null;
  if (!ativo) return <NavMenu />;
  const alternar = (
    <button type="button" className="rail-alt" aria-label={ab ? "Recolher o menu" : "Abrir o menu completo"} aria-expanded={ab} onClick={() => setAberto(!ab)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M9.5 5v14" /></svg>
    </button>
  );
  if (ab) return <>{alternar}<NavMenu /></>;
  const its = itens(X);
  const obras = obrasRail(X);
  const r: string = X.route || "";
  const obAtual = r.startsWith("obra-") ? r.slice(5) : "";
  return (
    <div className="rail-in">
      {alternar}
      {its.map((i) => (
        <a key={i.k} href={i.href} className={cx("rail-i", i.on && !mais && "on")} aria-current={i.on ? "page" : undefined}>
          <span className="rail-ic">
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: i.icone }} />
            {i.badge ? <b className="badge laranja" aria-label={i.badge + " avisos"}>{i.badge}</b> : null}
          </span>
          <span className="rail-n">{i.nome}</span>
        </a>
      ))}
      <button type="button" className={cx("rail-i", mais && "on")} aria-expanded={mais} aria-haspopup="menu" onClick={() => setMais(!mais)}>
        <span className="rail-ic"><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES.mais }} /></span>
        <span className="rail-n">Mais</span>
      </button>
      {mais ? (
        <div className="rail-mais" onClick={(e) => { if ((e.target as Element).closest("a,button")) setTimeout(() => setMais(false), 0); }}>
          {novoMenu(X) ? <MaisColuna X={X} fechar={() => setMais(false)} /> : <MaisAntigo X={X} fechar={() => setMais(false)} />}
        </div>
      ) : null}
      {obras.length ? (
        <div className="rail-obras" aria-label="Obras">
          <span className="rail-sep">Obras</span>
          {obras.slice(0, 3).map((o: any) => (
            <a key={o.id} href={"#obra-" + o.id} className={cx("rail-ob", obAtual === o.id && "on")} style={{ background: o.cor || X.CORES[0] }} title={nomeCurtoObra(o)} aria-label={nomeCurtoObra(o)} onClick={() => setFiltroObra(o.id, false)}>
              {iniciaisObra(o)}
            </a>
          ))}
          {X.can("obras") || obras.length > 3 ? (
            <a href="#obras" className={cx("rail-ob rail-ob-mais", r === "obras" && "on")} title="Mais obras" aria-label="Mais obras">
              <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES.mais }} />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// Segunda coluna: as partes da obra aberta, ou as opções da secção (com o filtro de obra).
export function Coluna2() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const ab = useAberto();
  const ativo = railAtivo(X) && !movel && !ab;
  const conteudo = ativo ? colunaDe(X) : null;
  useEffect(() => { document.body.classList.toggle("com-col2", !!conteudo); });
  return conteudo;
}
function colunaDe(X: any) {
  const r: string = X.route || "";
  if (r.startsWith("obra-")) {
    const ob = X.S.obras[r.slice(5)];
    if (!ob) return null;
    let pct = 0;
    try { pct = Math.max(0, Math.min(100, Math.round(X.obraCalc(ob).avanco || 0))); } catch (e) { pct = 0; }
    const ir = (href: string) => () => { setFiltroObra(ob.id, false); location.hash = href; };
    return (
      <div className="col2-in">
        <div className="col2-cab"><strong>{nomeCurtoObra(ob)}</strong><span className="muted">{pct}% feito{ob.conclusao ? " · fim a " + X.fdate(ob.conclusao).slice(0, 5) : ""}</span></div>
        <a className="col2-i on" href={"#obra-" + ob.id} aria-current="page">Resumo</a>
        {BOTOES_OBRA.map(([k, nome, href]) => <button key={k} type="button" className="col2-i" onClick={ir(href)}>{nome}</button>)}
        <a className="col2-fim" href={X.can("obras") ? "#obras" : "#resumo"}>Trocar de obra</a>
      </div>
    );
  }
  if (novoMenu(X)) {
    const s = secaoDe(X);
    if (!s || s.q.length < 2 || s.g === "Mais") return null;
    const { bd } = menuDe(X);
    return (
      <div className="col2-in">
        <div className="col2-cab"><strong>{s.g}</strong></div>
        {seccoes(X)[s.g].filtro ? <FiltroObra X={X} /> : null}
        {s.q.map((h) => (
          <a key={h} href={"#" + h} className={cx("col2-i", s.cur === h && "on")} aria-current={s.cur === h ? "page" : undefined}>
            <span>{nomeEntrada(h)}</span>{bd[h] ? <b className="badge">{bd[h]}</b> : null}
          </a>
        ))}
      </div>
    );
  }
  const { grupos, itens: it, bd, cur } = menuDe(X);
  const g = grupos.find(([n, hs]) => !["Conta", "Cadastro"].includes(n) && hs.includes(cur));
  if (!g) return null;
  const hs = g[1].filter((h) => !["resumo", "agenda"].includes(h));
  if (hs.length < 2) return null;
  return (
    <div className="col2-in">
      <div className="col2-cab"><strong>{g[0].replace("Os meus projetos", "Projetos")}</strong></div>
      {hs.map((h) => (
        <a key={h} href={"#" + h} className={cx("col2-i", cur === h && "on")} aria-current={cur === h ? "page" : undefined}>
          <span>{it[h][0]}</span>{bd[h] ? <b className="badge">{bd[h]}</b> : null}
        </a>
      ))}
    </div>
  );
}
export { convidado };
