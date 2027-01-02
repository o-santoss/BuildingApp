import { useEffect, useState } from "react";
import { L, cx, useLegacy } from "./bridge";
import { NoAccess } from "./Ui";
import Conversa from "./Conversa";
import { T as TC } from "./AreaCliente";
import { nomeCurtoObra, iniciaisObra } from "./Construtor";
import { escreveMensagens } from "./escreveMensagens";
import { eu } from "./Tarefas";
import { canalDe, ehPessoas, fiosDaObra, fiosMsgs, outrosNomes } from "./conversas";
import type { Canal, Fio, Pessoa } from "./conversas";

export type Alvo = { ob: string; canal: Canal; com: Pessoa[] };
export const nomeFio = (X: any, ob: any, canal: Canal, com: Pessoa[]) => (ehPessoas(canal) ? outrosNomes(X, com) || "Só eu" : nomeCurtoObra(ob) + (canal === "interno" ? " · equipa" : " · cliente"));
export const Cara = ({ X, ob, canal, com }: { X: any; ob: any; canal?: Canal; com?: Pessoa[] }) => {
  const o = canal && ehPessoas(canal) ? outrosNomes(X, com || []) : "";
  return <span className="doca-cara" style={{ background: ob.cor || X.CORES[0] }} aria-hidden="true">{o ? (com!.length > 2 ? com!.length - 1 : o.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase()) : iniciaisObra(ob)}</span>;
};
export const haQuanto = (em: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(em).getTime()) / 60000));
  return m < 60 ? (m || 1) + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " d";
};
// Uma linha da lista de conversas, igual na janela do computador, no telemóvel e na página
export const LinhaFio = ({ X, f, on, abrir }: { X: any; f: Fio; on?: boolean; abrir: () => void }) => (
  <button type="button" className={cx("mp-item", on && "on")} onClick={abrir}>
    <Cara X={X} ob={f.ob} canal={f.canal} com={f.com} />
    <span className="mp-txt"><strong>{nomeFio(X, f.ob, f.canal, f.com)}</strong>
      {ehPessoas(f.canal) ? <small className="muted">{nomeCurtoObra(f.ob)}</small> : null}
      <span className="muted"><span className="doca-ult">{f.ult.autor ? f.ult.autor + ": " : ""}{f.ult.texto || "anexo"}</span> · {haQuanto(f.ult.em)}</span></span>
    {f.porLer ? <span className="mp-ponto on" aria-label="Por ler" /> : null}
  </button>
);

const PAPEL: Record<string, string> = { responsavel: "Construtor", construtor: "Construtor", arquiteto: "Arquitetura", engenheiro: "Engenharia", encarregado: "Encarregado", admin: "Administração", fiscalizacao: "Fiscalização", pm: "Gestão de projeto" };
type Linha = Pessoa & { papel: string; conta: boolean };
// Quem pode estar numa conversa desta obra: quem foi convidado para ela e a equipa da empresa.
export function usePessoas(X: any, obId: string): { lista: Linha[] | null; erro: boolean } {
  const [r, setR] = useState<{ ob: string; lista: Linha[] | null; erro: boolean }>({ ob: "", lista: null, erro: false });
  useEffect(() => {
    if (!obId) return;
    if (X.mode !== "cloud" || !X.sb) {
      setR({ ob: obId, erro: false, lista: Object.entries(X.PERFIS).filter(([k]) => k !== "cliente").map(([k, p]: [string, any]) => ({ id: "perfil:" + k, nome: p.nome, papel: "", conta: true })) });
      return;
    }
    let vivo = true;
    Promise.all([
      X.sb.from("projeto_membros").select("user_id,email,nome,papel").eq("empresa_id", X.empId).eq("ref", obId),
      X.sb.from("membros").select("user_id,email,nome,perfil,papel,ativo").eq("empresa_id", X.empId),
    ]).then(([a, b]: any[]) => {
      if (!vivo) return;
      const m = new Map<string, Linha>();
      const junta = (x: any, papel: string) => { const id = x.user_id || "email:" + x.email; if (!m.has(id)) m.set(id, { id, nome: x.nome || x.email, papel: PAPEL[papel] || "", conta: !!x.user_id }); };
      // o cliente fica de fora: com ele fala-se na conversa da obra com o cliente
      (a.data || []).filter((x: any) => x.papel !== "cliente").forEach((x: any) => junta(x, x.papel));
      const clientes = new Set((a.data || []).filter((x: any) => x.papel === "cliente").map((x: any) => x.user_id));
      (b.data || []).filter((x: any) => x.ativo && x.papel !== "cliente" && x.perfil !== "cliente" && !clientes.has(x.user_id)).forEach((x: any) => junta(x, x.papel === "admin" ? "admin" : x.perfil));
      setR({ ob: obId, lista: [...m.values()], erro: !!a.error && !!b.error });
    }, () => { if (vivo) setR({ ob: obId, lista: [], erro: true }); });
    return () => { vivo = false; };
  }, [obId]); // eslint-disable-line react-hooks/exhaustive-deps
  return r.ob === obId ? r : { lista: null, erro: false };
}

// Nova conversa: primeiro a obra a que fica ligada, depois com quem.
export function NovaConversa({ X, obraId, comecar, fechar }: { X: any; obraId?: string; comecar: (a: Alvo) => void; fechar: () => void }) {
  const obras = X.list("obras").filter((o: any) => !o.arquivada && escreveMensagens(X, o.id));
  const [ob, setOb] = useState(obraId || (obras.length === 1 ? obras[0].id : ""));
  const [sel, setSel] = useState<string[]>([]);
  const { lista, erro } = usePessoas(X, ob);
  const me = eu(X), pessoas = (lista || []).filter((p) => p.id !== me.id).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const comecarP = () => {
    const com = [{ id: me.id, nome: me.nome }, ...pessoas.filter((p) => sel.includes(p.id)).map((p) => ({ id: p.id, nome: p.nome }))];
    comecar({ ob, canal: canalDe(com), com });
  };
  return (
    <div className="nova-conv">
      <div className="nc-cab"><strong>Nova conversa</strong><button type="button" className="btn link" onClick={fechar}>Cancelar</button></div>
      {obraId ? null : <label>Obra<select value={ob} onChange={(e) => { setOb(e.target.value); setSel([]); }}><option value="">Escolher a obra…</option>{obras.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}</select></label>}
      {ob ? (
        <>
          <span className="nc-tit">Com quem? Escolha uma ou mais pessoas</span>
          <div className="nc-todos">
            <button type="button" className="btn sm" onClick={() => comecar({ ob, canal: "interno", com: [] })}>Equipa toda</button>
            {X.can("obras", 2) ? <button type="button" className="btn sm" onClick={() => comecar({ ob, canal: "cliente", com: [] })}>Cliente</button> : null}
          </div>
          <div className="nc-lista" role="group" aria-label="Pessoas">
            {lista === null ? <p className="muted">A procurar as pessoas desta obra…</p> : erro ? <p className="muted">Não foi possível ver as pessoas desta obra. Tente outra vez.</p> : pessoas.length ? pessoas.map((p) => (
              <label key={p.id} className={cx("nc-p", !p.conta && "sem")}><input type="checkbox" disabled={!p.conta} checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} /><span>{p.nome}<small className="muted">{[p.papel, p.conta ? "" : "ainda não aceitou o convite"].filter(Boolean).join(" · ")}</small></span></label>
            )) : <p className="muted">Ainda não há mais ninguém nesta obra. Convide em «Pessoas e convites», na ficha da obra.</p>}
          </div>
          <button type="button" className="btn primary" disabled={!sel.length} onClick={comecarP}>{sel.length ? "Começar com " + (sel.length === 1 ? pessoas.find((p) => p.id === sel[0])?.nome : sel.length + " pessoas") : "Escolha com quem falar"}</button>
        </>
      ) : null}
    </div>
  );
}

// Página «Mensagens»: a lista e a conversa lado a lado; no telemóvel, uma de cada vez.
export function MensagensPagina() {
  useLegacy();
  const X = L();
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const [nova, setNova] = useState(false);
  const [filtro, setFiltro] = useState("");
  if (!X.can("obras")) return <NoAccess X={X} />;
  const fios = fiosMsgs(X), obras = [...new Map(fios.map((f) => [f.ob.id, f.ob])).values()];
  const vis = fios.filter((f) => !filtro || f.ob.id === filtro), ob = alvo && X.S.obras[alvo.ob];
  const pode = X.list("obras").some((o: any) => !o.arquivada && escreveMensagens(X, o.id));
  return (
    <div className={cx("wrap msgs-pag", (ob || nova) && "aberta")}>
      <div className="phead"><div><div className="eyebrow">Obras</div><h1>Mensagens</h1></div>{pode ? <div className="actions"><button type="button" className="btn primary" onClick={() => { setNova(true); setAlvo(null); }}>+ Nova conversa</button></div> : null}</div>
      <div className="msgs-2">
        <section className="card msgs-l" aria-label="Conversas">
          {obras.length > 1 ? <select aria-label="Obra" value={filtro} onChange={(e) => setFiltro(e.target.value)}><option value="">Todas as obras</option>{obras.map((o: any) => <option key={o.id} value={o.id}>{nomeCurtoObra(o)}</option>)}</select> : null}
          <div className="doca-fios">{vis.length ? vis.map((f) => <LinhaFio key={f.ob.id + f.canal} X={X} f={f} on={!!alvo && alvo.ob === f.ob.id && alvo.canal === f.canal} abrir={() => { setNova(false); setAlvo({ ob: f.ob.id, canal: f.canal, com: f.com }); }} />) : <p className="muted doca-vazio">Ainda não há mensagens.</p>}</div>
        </section>
        <section className="card msgs-c" aria-label="Conversa">
          {nova ? <NovaConversa X={X} comecar={(a) => { setNova(false); setAlvo(a); }} fechar={() => setNova(false)} />
            : ob && alvo ? <><div className="msgs-cab"><button type="button" className="doca-bt msgs-volta" aria-label="Voltar às conversas" onClick={() => setAlvo(null)}>‹</button><Cara X={X} ob={ob} canal={alvo.canal} com={alvo.com} /><strong>{nomeFio(X, ob, alvo.canal, alvo.com)}</strong><a href={"#obra-" + ob.id + "/mensagens"}>{nomeCurtoObra(ob)}</a></div>
              <Conversa key={alvo.ob + alvo.canal} X={X} ob={ob} lado="equipa" canal={alvo.canal} com={alvo.com} T={TC} ed={escreveMensagens(X, ob.id)} /></>
              : <p className="muted msgs-vazio">Escolha uma conversa.</p>}
        </section>
      </div>
    </div>
  );
}

// Arquivo de conversas de uma obra, na ficha da obra: todas as que lá aconteceram.
export function ArquivoObra({ X, ob }: { X: any; ob: any }) {
  const [alvo, setAlvo] = useState<Alvo>({ ob: ob.id, canal: X.ui.mCanal === "interno" ? "interno" : "cliente", com: [] });
  const [nova, setNova] = useState(false);
  const ed = escreveMensagens(X, ob.id);
  const deP = fiosDaObra(X, ob).filter((f) => ehPessoas(f.canal));
  const ver = (a: Alvo) => { X.ui.mCanal = a.canal === "cliente" ? "cliente" : "interno"; setAlvo(a); setNova(false); };
  const Ch = ({ a, n }: { a: Alvo; n: string }) => <button type="button" className={cx("chip", !nova && alvo.canal === a.canal && "on")} aria-pressed={!nova && alvo.canal === a.canal} onClick={() => ver(a)}>{n}</button>;
  return (
    <div className="card area-cli of-msgs">
      <div className="cb">
        <div className="chips" role="group" aria-label="Conversas desta obra">
          <Ch a={{ ob: ob.id, canal: "cliente", com: [] }} n="Conversa com o cliente" />
          <Ch a={{ ob: ob.id, canal: "interno", com: [] }} n="Conversa interna da equipa" />
          {deP.map((f) => <Ch key={f.canal} a={{ ob: ob.id, canal: f.canal, com: f.com }} n={f.com.map((p) => p.nome).join(", ")} />)}
          {ehPessoas(alvo.canal) && !deP.some((f) => f.canal === alvo.canal) ? <Ch a={alvo} n={alvo.com.map((p) => p.nome).join(", ")} /> : null}
          {ed ? <button type="button" className="chip" onClick={() => setNova(true)}>+ Nova conversa</button> : null}
        </div>
        {nova ? <NovaConversa X={X} obraId={ob.id} comecar={ver} fechar={() => setNova(false)} />
          : <Conversa key={alvo.canal} X={X} ob={ob} lado="equipa" canal={alvo.canal} com={alvo.com} T={TC} ed={ed} />}
      </div>
    </div>
  );
}
