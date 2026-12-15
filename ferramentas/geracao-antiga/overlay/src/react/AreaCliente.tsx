import { useLayoutEffect, useRef } from "react";
import { cx } from "./bridge";
import { Pill } from "./Ui";
import Conversa from "./Conversa";

// Separador "Área do cliente" da ficha da obra: o que a equipa partilha com o dono de obra.
// Mensagens (com a conversa interna à parte) e atas, calendário e prazo em React;
// fotografias, desenhos, documentos, orçamentos e escolhas continuam a vir da aplicação antiga (Peca).
const PT: Record<string, string> = {
  sobre: "Sobre", traducao: "Tradução", traduzir: "Traduzir", semMsgs: "Sem mensagens.", escreva: "Escreva uma mensagem…",
  anexar: "Anexar", enviar: "Enviar", msgEnviada: "Mensagem enviada.",
};
export const T = (k: string) => PT[k] || k;
const SUB: [string, string][] = [["msgs", "Mensagens"], ["atas", "Atas e calendário"], ["fotos", "Fotografias"], ["des", "Desenhos"], ["docs", "Documentos"], ["orcs", "Orçamentos"], ["esc", "Escolhas"]];
const LEG: Record<string, string> = { fotos: "cFotos", des: "cDes", docs: "cDocs", orcs: "cOrcs", esc: "cEsc" };
const ETP: Record<string, [string, string]> = { "por-fazer": ["Por fazer", ""], "em-curso": ["Em curso", "acc"], feita: ["Feita", "ok"] };
const PRZ: Record<string, [string, string]> = { proposto: ["Para aprovar", "warn"], aprovado: ["Aprovada", "ok"], rejeitado: ["Rejeitada", "bad"], informado: ["Comunicada", ""] };

export function Peca({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (ref.current) ref.current.innerHTML = html; });
  return <div ref={ref} />;
}

function Atas({ X, ob, ed }: { X: any; ob: any; ed: boolean }) {
  const as = X.byOb("atas", ob).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const et = X.byOb("etapas", ob).sort((a: any, b: any) => String(a.inicio).localeCompare(String(b.inicio)) || X.num(a.ordem) - X.num(b.ordem));
  const pz = X.byOb("prazos", ob).sort((a: any, b: any) => String(b.em).localeCompare(String(a.em)));
  const partilhar = (a: any) => { X.put("atas", a.id, { ...a, partilhada: !a.partilhada }); X.toast(a.partilhada ? "A ata passou a interna: o cliente deixa de a ver." : "Ata partilhada: o cliente já a vê."); X.render(); };
  return (
    <div className="ac-atas">
      <div className="card">
        <div className="ch"><h3>Atas de reunião</h3>{ed ? <button type="button" className="btn primary sm" data-act="newAta" data-ob={ob.id}>Nova ata</button> : null}</div>
        {as.length ? (
          <div className="tw"><table>
            <thead><tr><th>Data</th><th>Reunião</th><th>O cliente vê?</th><th></th></tr></thead>
            <tbody>{as.map((a: any) => (
              <tr key={a.id} data-ata={a.id}>
                <td>{X.fdate(a.data)}</td>
                <td>{a.titulo || ""}<div className="muted" style={{ fontSize: 11.5 }}>{a.participantes || ""}</div>{a.decisoes ? <div className="ac-dec">{a.decisoes}</div> : null}</td>
                <td>{ed ? (
                  <label className="ac-sw"><input type="checkbox" checked={!!a.partilhada} onChange={() => partilhar(a)} aria-label={"Partilhar a ata de " + X.fdate(a.data) + " com o cliente"} /> {a.partilhada ? <Pill t="Partilhada" cls="ok" /> : <Pill t="Interna" />}</label>
                ) : a.partilhada ? <Pill t="Partilhada" cls="ok" /> : <Pill t="Interna" />}</td>
                <td className="r nowrap"><button type="button" className="btn sm" data-act="ataPdf" data-id={a.id} data-lang="pt">PDF</button>{ed ? <> <button type="button" className="btn sm" data-act="editAta" data-id={a.id}>Editar</button></> : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <div className="cb muted">Sem atas. Depois de cada reunião, registe quem esteve, o que se decidiu e as tarefas; partilhe com o cliente as que ele deve ver.</div>}
      </div>
      <div className="card">
        <div className="ch"><h3>Calendário da obra</h3>{ed ? <button type="button" className="btn sm" data-act="newEtp" data-ob={ob.id}>Nova etapa</button> : null}</div>
        {et.length ? (
          <div className="tw"><table><tbody>{et.map((e: any) => { const s = ETP[e.estado] || ETP["por-fazer"]; return (
            <tr key={e.id}><td>{e.nome}</td><td>{X.fdate(e.inicio)} – {X.fdate(e.fim)}</td><td><Pill t={s[0]} cls={s[1]} /></td><td className="r">{ed ? <button type="button" className="btn sm" data-act="editEtp" data-id={e.id}>Editar</button> : null}</td></tr>
          ); })}</tbody></table></div>
        ) : <div className="cb muted">Sem etapas. Registe as etapas principais: o cliente vê-as no calendário e a próxima no ecrã de início.</div>}
      </div>
      <div className="card">
        <div className="ch"><h3>Prazo · conclusão prevista {ob.conclusao ? X.fdate(ob.conclusao) : "—"}</h3>{ed ? <button type="button" className="btn sm" data-act="newPrazo" data-ob={ob.id}>Alterar prazo</button> : null}</div>
        {pz.length ? (
          <div className="tw"><table><tbody>{pz.map((z: any) => { const s = PRZ[z.estado] || [z.estado, ""]; return (
            <tr key={z.id}><td>{X.fdate((z.em || "").slice(0, 10))}</td><td>{X.fdate(z.anterior)} → <strong>{X.fdate(z.novaData)}</strong></td><td>{z.motivo || ""}{z.estado === "rejeitado" && z.motivoRej ? <div className="muted">Rejeitada: {z.motivoRej}</div> : null}</td><td><Pill t={s[0]} cls={s[1]} /></td></tr>
          ); })}</tbody></table></div>
        ) : <div className="cb muted">O prazo ainda não foi alterado.</div>}
      </div>
    </div>
  );
}

export default function AreaCliente({ X, ob }: { X: any; ob: any }) {
  const ed = X.can("obras", 2);
  X.ui.ctab = X.ui.ctab || {};
  const t: string = X.ui.ctab[ob.id] || "msgs";
  const canal: "cliente" | "interno" = X.ui.mCanal === "interno" ? "interno" : "cliente";
  const nl = X.naoLidasEq(ob);
  const pend = X.pendCli(ob).length;
  const cli = X.S.clientes[ob.clienteId];
  const msgs = X.msgsOb(ob, canal);
  return (
    <div className="area-cli">
      <div className="card">
        <div className="cb ac-cab">
          <span>{cli ? <>Cliente: <strong>{cli.nome}</strong> · {pend ? <Pill t={pend + " à espera da decisão dele"} cls="warn" /> : "nada à espera dele"}</> : <Pill t="Associe um cliente à obra para ele ter acesso" cls="warn" />}</span>
          <span className="toolbar">
            {ed ? <label className="toolbar" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" data-ch="obOrcOrig" data-id={ob.id} defaultChecked={!!ob.portalOrcOriginal} /> O cliente vê os orçamentos dos fornecedores como chegaram</label> : null}
            {ed ? <button type="button" className="btn sm" data-act="cliCfg" data-id={ob.id}>Equipa e avanço</button> : null}
            {cli ? <button type="button" className="btn sm" data-act="verCli" data-id={ob.id}>Ver como o cliente</button> : null}
          </span>
        </div>
      </div>
      <div className="chips ac-sub" role="tablist" aria-label="Área do cliente">
        {SUB.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={t === k} className={cx("chip", t === k && "on")} data-act="cTab" data-id={ob.id} data-t={k}>
            {l}{k === "msgs" && nl ? <> <b className="badge">{nl}</b></> : null}
          </button>
        ))}
      </div>
      {t === "msgs" ? (
        <>
          <div className="ac-canal">
            <div className="chips" role="group" aria-label="Conversa">
              <button type="button" className={cx("chip", canal === "cliente" && "on")} aria-pressed={canal === "cliente"} data-act="mCanal" data-c="cliente">Conversa com o cliente</button>
              <button type="button" className={cx("chip", canal === "interno" && "on")} aria-pressed={canal === "interno"} data-act="mCanal" data-c="interno">Conversa interna da equipa</button>
            </div>
            {X.sampleCap && msgs.length > 3 ? <button type="button" className="btn sm" data-act="msgResumo" data-ob={ob.id} data-c={canal}>Resumir e propor tarefas</button> : null}
          </div>
          <Conversa key={canal} X={X} ob={ob} lado="equipa" canal={canal} T={T} ed={ed} />
        </>
      ) : t === "atas" ? <Atas X={X} ob={ob} ed={ed} /> : <Peca html={X[LEG[t]](ob, ed)} />}
    </div>
  );
}
