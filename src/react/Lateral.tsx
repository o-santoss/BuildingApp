import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { convidado, cx, L, participante, useLegacy } from "./bridge";
import { iconDe, menuDe, dicaBadge, rotuloCurto, rotuloGrupo } from "./NavMenu";
import { useEmpresa } from "./Admin";
import { todosOsAvisos } from "./CentralAvisos";
import NavMenu from "./NavMenu";
import { filtroObra, projetoAberto, setFiltroObra, usoObras } from "./filtro";
import { TrocarObra, abrirGrupoObra, abrirItemObra, grupoDoItem, grupoObraAberto, menuObra, tabObra, barraSec, entradaSecao, FiltroObra, ic, ICONES, itensMais, MaisColuna, nomeCurtoObra, nomeEntrada, novoMenu, quadrosDe, secaoDe, seccoes, useMovel } from "./Construtor";
import { avisosHoje } from "./hoje";
import { obrasEnc } from "./Estaleiro";
import { ficheirosDe } from "./FicheirosDesenhos";
import { ENGENHARIA, PROJETOS, doProjeto, ehArquiteto, fasesPara, irDesenhos, minhasDe, projetoDe, vistaDesenhos, vistaProjeto, type Projeto } from "./Desenhos";

// Computador (PDF de 15/12/2026): o menu fica sempre recolhido aos ícones, com o nome por baixo,
// e por baixo as 3 obras mais usadas (iniciais e cor de cada uma) e «Mais obras».
// Uma secção com opções (uma obra, Operações, Equipas, Gestão…) abre ao lado uma coluna estreita com elas.
// O botão de cima abre e fecha o menu completo à mão.
const KA = "lpjcdb-menu-aberto";
// Um só menu no computador (15/12/2026): o menu completo antigo deixou de existir; limpa a escolha guardada.
const aberto = false;
try { localStorage.removeItem(KA); } catch (e) { /* sem armazenamento */ }
const subsA = new Set<() => void>();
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
  return X.list("obras").filter((o: any) => !o.arquivada && !["cancelada", "concluida", "contacto"].includes(o.estado) && o.estado !== "proposta")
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
  if (todos.includes("agenda") && !novoMenu(X)) out.push({ k: "agenda", nome: "Agenda", href: "#agenda", icone: ICONES.agenda, on: r === "agenda" });
  if (novoMenu(X)) {
    const s = secaoDe(X);
    barraSec(X).forEach((g) => {
      const q = quadrosDe(X, g);
      if (q.length) out.push({ k: g, nome: rotuloCurto(g), href: "#" + entradaSecao(g, q), icone: ICONES[g] || ic(X, q[0]), on: !!s && s.g === g });
    });
  } else {
    grupos.filter(([g]) => !["Conta", "Cadastro"].includes(g)).forEach(([g, hs]) => {
      const l = hs.filter((h) => !["resumo", "agenda", "hoje"].includes(h) || (h === "hoje" && home !== "hoje"));
      if (!l.length) return;
      out.push({ k: g, nome: rotuloCurto(g).replace("As minhas obras", "Obras"), href: "#" + l[0], icone: ICONES[g] || iconDe(X, l[0]), on: l.includes(cur) && !r.startsWith("obra-") });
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
  const maisBt = useRef<HTMLButtonElement>(null);
  const maisCx = useRef<HTMLDivElement>(null);
  const [alt, setAlt] = useState(typeof window !== "undefined" ? window.innerHeight : 800);
  useEffect(() => { const f = () => setAlt(window.innerHeight); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const ativo = railAtivo(X) && !movel;
  // A coluna do «Mais» abre para baixo a partir do botão; se não couber no ecrã, sobe o necessário
  // e, se mesmo assim não couber, rola por dentro. Nada fica escondido no fundo do ecrã.
  useLayoutEffect(() => {
    if (!mais || !maisBt.current || !maisCx.current) return;
    const col = maisCx.current.querySelector(".mais-coluna") as HTMLElement | null;
    if (!col) return;
    const m = 10, b = maisBt.current.getBoundingClientRect();
    col.style.maxHeight = window.innerHeight - 2 * m + "px";
    const h = col.scrollHeight;
    col.style.top = Math.max(m, Math.min(b.top, window.innerHeight - m - Math.min(h, window.innerHeight - 2 * m))) + "px";
  }, [mais]);
  useEffect(() => {
    document.body.classList.toggle("rail", ativo && !ab);
    document.body.classList.toggle("rail-aberto", ativo && ab);
  });
  const rota = X && X.route;
  useEffect(() => { setMais(false); }, [rota]);
  // O número do «Hoje» é o mesmo da página de avisos (inclui, no administrador, os convites).
  const emp = useEmpresa(X && X.perfil === "admin" ? X : null);
  if (!X || !X.S) return null;
  if (!ativo) return <NavMenu />;
  const its = itens(X);
  if (novoMenu(X) && its[0] && its[0].k === "hoje") its[0].badge = todosOsAvisos(X, X.perfil === "admin" ? emp : null).length;
  const obras = obrasRail(X);
  // Computador (15/12/2026): as obras ficam encostadas ao fundo (2 e o «…»), com o Mais logo por cima.
  // O espaço que sobra entre as secções e o Mais recebe as entradas do Mais que couberem nesta altura de ecrã;
  // as outras ficam dentro do Mais (que nunca fica vazio).
  // O Admin fica sempre à vista, no fim do menu (17/12/2026); as outras entradas entram se couberem.
  const todosExtras = novoMenu(X) ? itensMais(X) : [];
  const adm = todosExtras.filter((i) => i.k === "admin");
  const extras = todosExtras.filter((i) => i.k !== "admin");
  const ITEM = 60, BLOCO_OBRAS = obras.length ? 180 : 0;
  const livre = alt - 100 - (its.length + 1 + adm.length) * ITEM - BLOCO_OBRAS;
  const nMenu = Math.max(0, Math.min(extras.length - 1, Math.floor(livre / ITEM)));
  const noMenu = extras.slice(0, nMenu).concat(adm), noMais = extras.slice(nMenu);
  const r: string = X.route || "";
  const obAtual = r.startsWith("obra-") ? r.slice(5) : "";
  return (
    <div className="rail-in">
      <a href="#" className="rail-logo" aria-label="LOCQUI, início"><img className="lpjlogo" src="/logo.png" alt="LOCQUI" /></a>
      {its.map((i) => (
        <a key={i.k} href={i.href} className={cx("rail-i", i.on && !mais && "on")} aria-current={i.on ? "page" : undefined}>
          <span className="rail-ic">
            <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: i.icone }} />
            {i.badge ? <b className="badge laranja" title={dicaBadge(i.k, i.badge)} aria-label={dicaBadge(i.k, i.badge)}>{i.badge}</b> : null}
          </span>
          <span className="rail-n">{i.nome}</span>
        </a>
      ))}
      {noMenu.map((i) => {
        const on = i.k === "admin" ? r === "definicoes" : !!i.href && (r === i.href.slice(1) || (!!secaoDe(X) && secaoDe(X)!.g === i.k));
        const corpo = (
          <>
            <span className="rail-ic"><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: i.icone }} /></span>
            <span className="rail-n">{i.nome}</span>
          </>
        );
        return i.href
          ? <a key={i.k} href={i.href} className={cx("rail-i", on && !mais && "on")} aria-current={on ? "page" : undefined}>{corpo}</a>
          : <button key={i.k} type="button" className={cx("rail-i", on && !mais && "on")} aria-current={on ? "page" : undefined} onClick={() => i.acao && i.acao(X)}>{corpo}</button>;
      })}
      <span className="rail-espaco" aria-hidden="true" />
      <button ref={maisBt} type="button" className={cx("rail-i", mais && "on")} aria-expanded={mais} aria-haspopup="menu" onClick={() => setMais(!mais)}>
        <span className="rail-ic"><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONES.mais }} /></span>
        <span className="rail-n">Mais</span>
      </button>
      {mais ? (
        <div className="rail-mais" ref={maisCx} onClick={(e) => { if ((e.target as Element).closest("a,button")) setTimeout(() => setMais(false), 0); }}>
          {novoMenu(X) ? <MaisColuna X={X} so={noMais} fechar={() => setMais(false)} /> : <MaisAntigo X={X} fechar={() => setMais(false)} />}
        </div>
      ) : null}
      {obras.length ? (
        <div className="rail-obras" aria-label="Obras">
          <span className="rail-sep">Obras</span>
          {obras.slice(0, 2).map((o: any) => (
            <a key={o.id} href={"#obra-" + o.id} className={cx("rail-ob", obAtual === o.id && "on")} style={{ background: o.cor || X.CORES[0] }} title={nomeCurtoObra(o)} aria-label={nomeCurtoObra(o)} onClick={() => setFiltroObra(o.id, false)}>
              {iniciaisObra(o)}
            </a>
          ))}
          {X.can("obras") || obras.length > 2 ? (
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
  // Dentro de um projeto (17/12/2026): a ficha e os ecrãs do projeto (tarefas, fotos, desenhos…) mostram
  // ao lado tudo o que é deste projeto. O encarregado, o arquiteto e o engenheiro mantêm por agora o seu menu.
  const pa = r.startsWith("obra-") ? r.slice(5) : ["admin", "construtor", "pm"].includes(X.perfil) ? projetoAberto(r) : "";
  if (pa) {
    const ob = X.S.obras[pa];
    if (!ob) return null;
    let pct = 0;
    try { pct = Math.max(0, Math.min(100, Math.round(X.obraCalc(ob).avanco || 0))); } catch (e) { pct = 0; }
    const naFicha = r.startsWith("obra-");
    const tab = tabObra(X, ob);
    const rr = r === "fichas" ? "desenhos" : r;
    const atualG = grupoDoItem(X, ob, naFicha ? tab : rr);
    return (
      <div className="col2-in col2-obra">
        <div className="col2-cab"><TrocarObra X={X} ob={ob} className="col2-trocar" /><span className="muted">{X.ESTADOS[ob.estado] || ""} · {pct}% feito{ob.conclusao ? " · fim a " + X.fdate(ob.conclusao) : ""}</span></div>
        {X.can("obras") ? <button type="button" data-t="dados" className={cx("col2-i", naFicha && tab === "dados" && "on")} aria-current={naFicha && tab === "dados" ? "page" : undefined} onClick={() => abrirItemObra(X, ob, { k: "dados", tipo: "tab" })}>Resumo</button> : null}
        {menuObra(X, ob).map(([g, its]) => {
          const aberto = (grupoObraAberto(ob) || atualG) === g;
          return (
            <div key={g} className="col2-g">
              <button type="button" data-g={g} className={cx("col2-i col2-gt", aberto && "ab", atualG === g && "tem")} aria-expanded={aberto} onClick={() => { abrirGrupoObra(ob, g); X.render(); }}>
                <span>{g}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              </button>
              {aberto ? its.map((i) => {
                const on = i.tipo === "tab" ? naFicha && tab === i.k : rr === i.k;
                return <button key={i.k} type="button" data-t={i.k} className={cx("col2-i col2-sub", on && "on")} aria-current={on ? "page" : undefined} onClick={() => abrirItemObra(X, ob, i)}>{i.nome}</button>;
              }) : null}
            </div>
          );
        })}
        <a className="col2-fim" href={X.can("obras") ? "#obras" : "#resumo"}>Todas as obras</a>
      </div>
    );
  }
  // Administração: os separadores estão no próprio ecrã, sem segunda coluna
  if (r === "definicoes" && X.perfil === "admin") return null;
  // Administração: os separadores estão no próprio ecrã, sem segunda coluna
  if (r === "definicoes" && X.perfil === "admin") return null;
  // A segunda coluna mostra só o que pertence ao botão escolhido à esquerda (24/12/2026):
  // Hoje e Agenda não têm coluna; o menu do arquiteto só aparece nas obras.
  if (participante(X) && !novoMenu(X)) {
    const m = menuDe(X);
    if (["resumo", "agenda"].includes(m.cur)) return null;
    const gr = m.grupos.find(([n, hs]) => !["Conta", "Cadastro"].includes(n) && hs.includes(m.cur));
    // arquitetos e engenheiros (02/01/2027) têm as fases do projeto no menu
    if (minhasDe(X).length && gr && gr[0] === "As minhas obras") return <ColunaArquiteto X={X} mais={ehArquiteto(X) ? [] : gr[1].filter((h) => !["resumo", "agenda", "obras", "tarefas", "desenhos", "aprovacoes", "mensagens"].includes(h))} />;
  }
  if (novoMenu(X)) {
    const s = secaoDe(X);
    if (!s || s.q.length < 2 || s.g === "Mais") return null;
    const { bd } = menuDe(X);
    return (
      <div className="col2-in">
        <div className="col2-cab"><strong>{rotuloGrupo(s.g)}</strong></div>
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
      {g[0] === "Obras" || g[0] === "As minhas obras" ? <div className="col2-escolher"><TrocarObra X={X} ob={X.S.obras[filtroObra()] || null} className="col2-trocar" abrir /></div> : null}
      <div className="col2-cab"><strong>{g[0].replace("As minhas obras", "Obras")}</strong></div>
      {hs.map((h) => (
        <a key={h} href={"#" + h} className={cx("col2-i", cur === h && "on")} aria-current={cur === h ? "page" : undefined}>
          <span>{it[h][0]}</span>{bd[h] ? <b className="badge">{bd[h]}</b> : null}
        </a>
      ))}
    </div>
  );
}
export { convidado };

// Menu do lado do arquiteto e do engenheiro (02/01/2027): Projetos, o projeto de arquitetura com as fases, os de engenharia
// com as especialidades (cada uma com Licenciamento e Execução), o de paisagismo, Tarefas, Aprovações e Mensagens.
const SETA = <svg className="col2-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>;
function ColunaArquiteto({ X, mais }: { X: any; mais: string[] }) {
  const { itens: it, bd, cur } = menuDe(X);
  const [v, setV] = useState(vistaDesenhos());
  const [ab, setAb] = useState<Record<string, boolean>>({ arq: true, eng: true });
  useEffect(() => { const f = () => setV(vistaDesenhos()); window.addEventListener("ds-mudou", f); return () => window.removeEventListener("ds-mudou", f); }, []);
  const r: string = X.route || "";
  const emDes = r === "desenhos";
  const proj = projetoDe(X, v);
  // letra escura onde já há desenhos (na obra escolhida, ou em todas), para se ver onde há informação
  const obF = filtroObra();
  const des = [...X.list("desenhos"), ...ficheirosDe(X)].filter((d: any) => !obF || d.obraId === obF);
  const Sub = ({ on, tem, ir, dentro, children }: { on: boolean; tem: boolean; ir: () => void; dentro?: boolean; children: React.ReactNode }) => (
    <button type="button" className={cx("col2-s", dentro && "col2-sf", on && "on", tem ? "tem" : "vazia")} title={tem ? undefined : "Ainda sem desenhos"} aria-current={on ? "page" : undefined} onClick={ir}>{SETA}{children}</button>
  );
  const Cab = ({ k, nome, href, ir, on = r === href.slice(1) }: { k: string; nome: string; href: string; ir?: () => void; on?: boolean }) => (
    <div className="col2-grupo">
      <a href={href} onClick={() => { setAb({ ...ab, [k]: true }); if (ir) ir(); }} className={cx("col2-i", on && "on")} aria-current={on ? "page" : undefined}>{nome}</a>
      <button type="button" className="col2-abrir" aria-expanded={!!ab[k]} aria-label={(ab[k] ? "Fechar " : "Abrir ") + nome} onClick={() => setAb({ ...ab, [k]: !ab[k] })}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ab[k] ? "M6 9l6 6 6-6" : "M9 6l6 6-6 6"} /></svg>
      </button>
    </div>
  );
  // arquitetura e paisagismo: as fases todas do projeto
  const Fases = ({ p, nome }: { p: Projeto; nome: string }) => (
    <>
      <Cab k={p} nome={nome} href="#desenhos" ir={() => irDesenhos(vistaProjeto(X, p))} on={emDes && proj === p} />
      {ab[p] ? (
        <div className="col2-fases" role="group" aria-label={nome}>
          {X.DES_FASES.map(([k, l]: [string, string]) => {
            const [cod, n] = l.split(" · ");
            return <Sub key={k} on={emDes && proj === p && v.fase === k} tem={des.some((d: any) => doProjeto(X, p, d) && (d.fase || "exe") === k)} ir={() => irDesenhos(vistaProjeto(X, p, k))}><b>{cod}</b>{n}</Sub>;
          })}
        </div>
      ) : null}
    </>
  );
  const Linha = ({ h }: { h: string }) => (it[h] ? (
    <a href={"#" + h} className={cx("col2-i", cur === h && "on")} aria-current={cur === h ? "page" : undefined}>
      <span>{h === "obras" ? "Projetos" : it[h][0]}</span>{bd[h] ? <b className="badge">{bd[h]}</b> : null}
    </a>
  ) : null);
  return (
    <div className="col2-in col2-arq">
      <div className="col2-escolher"><TrocarObra X={X} ob={X.S.obras[filtroObra()] || null} className="col2-trocar" abrir /></div>
      <div className="col2-cab"><strong>Projetos</strong></div>
      <Linha h="obras" />
      <Fases p="arq" nome={PROJETOS[0][1]} />
      <Cab k="eng" nome={PROJETOS[1][1]} href="#desenhos" ir={() => irDesenhos(vistaProjeto(X, "eng"))} on={emDes && proj === "eng"} />
      {ab.eng ? (
        <div className="col2-fases" role="group" aria-label={PROJETOS[1][1]}>
          {ENGENHARIA.map((e) => {
            // dentro da especialidade aberta: Licenciamento e Execução
            const aberta = emDes && proj === "eng" && v.esp === e, dela = des.filter((d: any) => d.especialidade === e);
            const fs = aberta ? fasesPara(X, true, dela.map((d: any) => d.fase)) : [];
            return (
              <Fragment key={e}>
                <Sub on={aberta && !fs.some(([k]) => k === v.fase)} tem={!!dela.length} ir={() => irDesenhos(vistaProjeto(X, "eng", "", e))}>{e}</Sub>
                {fs.map(([k, l]) => <Sub key={k} dentro on={v.fase === k} tem={dela.some((d: any) => (d.fase || "exe") === k)} ir={() => irDesenhos(vistaProjeto(X, "eng", k, e))}>{l.split(" · ")[1]}</Sub>)}
              </Fragment>
            );
          })}
        </div>
      ) : null}
      <Fases p="pai" nome={PROJETOS[2][1]} />
      {mais.map((h) => <Linha key={h} h={h} />)}
      <Linha h="tarefas" />
      <Linha h="aprovacoes" />
      <Linha h="mensagens" />
    </div>
  );
}
