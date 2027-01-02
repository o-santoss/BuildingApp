import { escreveMensagens } from "./escreveMensagens";
import { podeDecidir } from "./Pessoas";
import { nomeCurtoObra } from "./Construtor";
import { conjuntosDe } from "./ConjuntosDesenhos";
import { escreveDesenhos } from "./Desenhos";
import { eu } from "./Tarefas";
import { jaViu, marcarVisto } from "./vistos";

// Desenhos no «Hoje» (02/01/2027): o que pede ação vai para os cartões (notas que outra pessoa nos mandou e desenhos de
// outros à espera da nossa aprovação); o que só informa (desenhos carregados, também os nossos) fica numa lista discreta.
const n = (q: number, um: string, mais: string) => q + " " + (q === 1 ? um : mais);
const igual = (a: any, b: any) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
export const idNotas = (msgId: string) => "notas-" + msgId; // «já revi» guarda-se como um visto, com nome e hora

export function notasPara(X: any, me: { id: string; nome: string }): { m: any; notas: any[] }[] {
  return X.list("mensagens").filter((m: any) => m.notas && m.notas.length && X.S.obras[m.obraId] && !X.S.obras[m.obraId].arquivada && m.autorId !== me.id && !(!m.autorId && igual(m.autor, me.nome)) && !jaViu(X, idNotas(m.id)))
    .map((m: any) => ({ m, notas: m.notas.filter((x: any) => (x.paraId ? x.paraId === me.id : x.para ? igual(x.para, me.nome) : escreveMensagens(X, m.obraId))) }))
    .filter((x: any) => x.notas.length).sort((a: any, b: any) => String(b.m.em).localeCompare(String(a.m.em)));
}
// um conjunto conta como um só; os desenhos soltos contam um a um
function entradas(X: any, me: { id: string; nome: string }) {
  const soltos = X.list("desenhos").filter((d: any) => !d.conjunto).map((d: any) => ({ k: d.id, d, nome: d.numero + (d.titulo ? " · " + d.titulo : ""), folhas: [d] }));
  return [...conjuntosDe(X).map((c) => ({ k: c.id, d: c.folhas[0], nome: c.nome, folhas: c.folhas })), ...soltos]
    .filter((e) => X.S.obras[e.d.obraId] && !X.S.obras[e.d.obraId].arquivada)
    .map((e) => ({ ...e, meu: e.d.autorId ? e.d.autorId === me.id : igual(e.d.autor, me.nome), em: String(e.d.atualizado || e.d.data || "") }))
    .sort((a, b) => b.em.localeCompare(a.em));
}
export function desenhosPorAprovar(X: any) {
  const me = eu(X);
  return entradas(X, me).filter((e) => !e.meu && e.folhas.some((f: any) => f.estado === "estudo") && escreveDesenhos(X, e.d.obraId) && podeDecidir(X, X.S.obras[e.d.obraId], "desenhos"));
}

export default function HojeDesenhos({ X }: { X: any }) {
  const me = eu(X), notas = notasPara(X, me), aprovar = desenhosPorAprovar(X);
  const desde = X.addDays(X.today(), -7);
  const novos = entradas(X, me).filter((e) => e.em.slice(0, 10) >= desde && !aprovar.some((a) => a.k === e.k)).slice(0, 5);
  const obra = (id: string) => nomeCurtoObra(X.S.obras[id]);
  const ver = (e: any) => { if (!(window as any).LPJ_ABRIR_FOLHA(e.d.id)) location.hash = "#desenhos"; };
  const dia = (em: string) => (em.slice(0, 10) === X.today() ? "hoje" : X.fdate(em.slice(0, 10)));
  return (
    <>
      {notas.map(({ m, notas: l }) => (
        <section key={m.id} className="atencao-card" aria-label="Notas nos desenhos para rever">
          <span className="eyebrow">Notas nos desenhos para rever · {obra(m.obraId)}</span>
          <strong>{n(l.length, "nota", "notas")} de {m.autor || "equipa"}</strong>
          <div className="rs-itens">{l.slice(0, 3).map((x: any) => <div key={x.id}>{(X.S.desenhos[x.d] || {}).numero ? X.S.desenhos[x.d].numero + ": " : ""}{x.texto}</div>)}{l.length > 3 ? <div>e mais {l.length - 3}</div> : null}</div>
          <div className="hd-bts">
            {X.S.desenhos[l[0].d] ? <button type="button" className="btn" onClick={() => (window as any).LPJ_ABRIR_FOLHA(l[0].d)}>Ver no desenho</button> : null}
            <button type="button" className="btn" onClick={() => { marcarVisto(X, { id: idNotas(m.id), obraId: m.obraId, numero: "", revisao: "" }, "visto"); X.toast("Marcado como revisto."); X.render(); }}>Já revi</button>
          </div>
        </section>
      ))}
      {aprovar.length ? (
        <section className="atencao-card" aria-label="Desenhos para aprovar">
          <span className="eyebrow">Desenhos para aprovar</span>
          <strong>{n(aprovar.reduce((s, e) => s + e.folhas.filter((f: any) => f.estado === "estudo").length, 0), "desenho", "desenhos")}</strong>
          <div className="rs-itens">{aprovar.slice(0, 3).map((e) => <div key={e.k}>{e.nome} · {obra(e.d.obraId)}{e.d.autor ? " · de " + e.d.autor : ""}</div>)}{aprovar.length > 3 ? <div>e mais {aprovar.length - 3}</div> : null}</div>
          <button type="button" className="btn hd-bt" onClick={() => ver(aprovar[0])}>Ver</button>
        </section>
      ) : null}
      {novos.length ? (
        <section className="card" aria-label="Desenhos carregados">
          <div className="ch rs-hdr"><h3>Desenhos carregados</h3><a href="#desenhos">Ver todos</a></div>
          <div>{novos.map((e) => (
            <button key={e.k} type="button" className="rs-tarefa hd-l" onClick={() => ver(e)}>
              <span>{e.nome}<span className="muted"> · {obra(e.d.obraId)}{e.folhas.length > 1 ? " · " + n(e.folhas.length, "folha", "folhas") : ""}</span></span>
              <span className="muted">{e.meu ? "por si" : e.d.autor ? "por " + e.d.autor : ""}, {dia(e.em)}</span>
            </button>
          ))}</div>
        </section>
      ) : null}
    </>
  );
}
