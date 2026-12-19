import { useState } from "react";
import { cx } from "./bridge";
import { Pill, Kpi, Empty } from "./Ui";

// Separador "Autos" da ficha da obra, em React.
// Criar, editar, enviar, aprovar, devolver e registar o recebimento continuam a ser as ações da aplicação antiga (data-act).
const FILTROS: [string, string, (e: string) => boolean][] = [
  ["", "Todos", () => true],
  ["porEnviar", "Por enviar", (e) => e === "rascunho" || e === "devolvido"],
  ["enviado", "Em aprovação", (e) => e === "enviado"],
  ["cert", "Aprovados", (e) => e === "aprovado" || e === "faturado"],
];

const ENT: Record<string, string> = { dono: "dono de obra", fisc: "fiscalização" };
const MEIO: Record<string, string> = { portal: "no portal", email: "por email", papel: "em documento assinado", reuniao: "em reunião de obra", outro: "" };
function quando(iso: string) {
  const t = new Date(iso);
  if (!iso || isNaN(+t)) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(t.getDate())}/${p(t.getMonth() + 1)}/${t.getFullYear()} às ${p(t.getHours())}:${p(t.getMinutes())}`;
}

// Quem aprovou (dono de obra ou fiscalização), quando e como, e quem registou na app. Histórico das decisões anteriores.
function Decisao({ X, a }: { X: any; a: any }) {
  const ds: any[] = X.autoDecisoes(a);
  const ult = ds[ds.length - 1];
  const cert = X.CERT.includes(a.estado);
  if (!ds.length) {
    if (cert && !a.exemplo) return <div className="autos-nota neg">Sem registo de aprovação: não pode ser faturado.</div>;
    return a.aprovadoPor ? <div className="autos-nota muted">por {a.aprovadoPor}, {X.fdate(a.dataAprov)}</div> : null;
  }
  const linha = (d: any) => {
    const quem = d.nome ? `${d.nome}${d.entidade ? " (" + ENT[d.entidade] + ")" : ""}` : "";
    if (d.decisao === "aprovado") return `Aprovado por ${quem} a ${X.fdate(d.dataAprov)}${MEIO[d.meio] ? ", " + MEIO[d.meio] : ""}`;
    if (d.decisao === "devolvido") return `Devolvido por ${quem}: ${d.motivo || ""}`;
    return `Aprovação anulada: ${d.motivo || ""}`;
  };
  return (
    <div className="autos-dec">
      {ult.decisao === "aprovado" ? <div className="autos-nota">{linha(ult)}</div> : null}
      {ult.decisao === "aprovado" ? <div className="autos-nota muted">Registado por {ult.registadoPor} a {quando(ult.em)}</div> : null}
      {ds.length > 1 || ult.decisao !== "aprovado" ? (
        <details className="autos-hist">
          <summary>Histórico de decisões ({ds.length})</summary>
          <ol>
            {ds.map((d) => (
              <li key={d.id}>
                {linha(d)}
                <span className="muted"> · registado por {d.registadoPor} a {quando(d.em)}</span>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

export default function Autos({ X, ob }: { X: any; ob: any }) {
  const [filtro, setFiltro] = useState("");
  const orc = X.obraOrc(ob);
  const ed = X.can("autos", 2);
  const ap = X.can("autos", 3);
  if (!orc) {
    return (
      <div className="card">
        <Empty t="Ainda sem orçamento aprovado" p="Os autos medem os artigos do orçamento aprovado. Aprove primeiro uma versão do orçamento." />
      </div>
    );
  }
  const as: any[] = X.obraAutos(ob);
  const linhas = as.map((a) => {
    const v = X.autoValor(a, orc);
    const r = (v * X.num(a.retencaoPct)) / 100;
    return { a, v, r };
  });
  const cert = linhas.filter((l) => X.CERT.includes(l.a.estado));
  const tmaAprov = X.sum(X.obraTma(ob).filter((t: any) => t.estado === "aprovado"), (t: any) => X.num(t.valor));
  const adjudicado = X.orcTotais(orc).venda + tmaAprov;
  const medido = X.sum(cert, (l: any) => l.v);
  const emAprov = linhas.filter((l) => l.a.estado === "enviado");
  const porReceber = cert.filter((l) => !l.a.recebido);
  const retencoes = X.sum(cert, (l: any) => l.r);
  const f = FILTROS.find((x) => x[0] === filtro) || FILTROS[0];
  const vis = linhas.filter((l) => f[2](l.a.estado));
  const conta = (k: string) => linhas.filter((l) => (FILTROS.find((x) => x[0] === k) || FILTROS[0])[2](l.a.estado)).length;

  return (
    <div className="card autos">
      <div className="ch">
        <h3>Autos de medição</h3>
        {ed ? <button type="button" className="btn primary" data-act="newAuto" data-ob={ob.id}>+ Novo auto</button> : null}
      </div>
      {!as.length ? (
        <Empty t="Sem autos" p="Crie um auto para medir o trabalho feito num período. Depois de aprovado pelo dono de obra, segue para faturação." />
      ) : (
        <>
          <div className="kpis orc-kpis">
            <Kpi l="Medido e aprovado" v={X.eur(medido)} s={adjudicado ? `${X.nf((medido / adjudicado) * 100, 1)} % do adjudicado` : ""} cls="acc" />
            <Kpi l="Em aprovação" v={X.eur(X.sum(emAprov, (l: any) => l.v))} s={`${emAprov.length} ${emAprov.length === 1 ? "auto" : "autos"} no dono de obra`} cls={emAprov.length ? "warn" : ""} />
            <Kpi l="Por receber" v={X.eur(X.sum(porReceber, (l: any) => l.v - l.r))} s={`${porReceber.length} ${porReceber.length === 1 ? "auto" : "autos"}, sem IVA e sem retenção`} />
            <Kpi l="Retenções" v={X.eur(retencoes)} s="dos autos aprovados" />
          </div>
          {as.length > 3 ? (
            <div className="toolbar orc-filtro" role="group" aria-label="Filtrar autos">
              {FILTROS.map(([k, t]) => (
                <button key={k} type="button" className={cx("chip", filtro === k && "on")} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>
                  {t} ({conta(k)})
                </button>
              ))}
            </div>
          ) : null}
          <div className="tw">
            <table className="autos-tab">
              <thead>
                <tr><th>N.º</th><th>Período</th><th className="r">Valor</th><th className="r">Retenção</th><th>Estado</th><th>Recebimento</th><th></th></tr>
              </thead>
              <tbody>
                {!vis.length ? <tr><td colSpan={7} className="muted">Nenhum auto neste filtro.</td></tr> : null}
                {vis.map(({ a, v, r }) => {
                  const edita = (a.estado === "rascunho" || a.estado === "devolvido") && ed;
                  return (
                    <tr key={a.id} className={cx(a.estado === "devolvido" && "autos-dev")}>
                      <td className="mono">{a.numero}</td>
                      <td className="autos-per">{a.de || a.ate ? `${X.fdate(a.de)} a ${X.fdate(a.ate)}` : <span className="muted">sem período</span>}</td>
                      <td className="r">{X.eur(v)}</td>
                      <td className="r">{X.eur(r)}</td>
                      <td>
                        <Pill t={X.AUTO_ST[a.estado] || a.estado} cls={X.ACLS[a.estado] || ""} />
                        {a.estado === "devolvido" && a.motivo ? <div className="autos-nota neg">Motivo: {a.motivo}{a.prazoCorr ? " · corrigir até " + X.fdate(a.prazoCorr) : ""}</div> : null}
                        <Decisao X={X} a={a} />
                        {a.faturaNum ? <div className="autos-nota muted">Fatura {a.faturaNum}, {X.fdate(a.faturaData)}</div> : null}
                      </td>
                      <td>{a.recebido ? X.fdate(a.recebido) : X.CERT.includes(a.estado) ? <span className="muted">por receber</span> : "—"}</td>
                      <td className="r autos-acoes"><div className="autos-acoes-in">
                        {edita ? (
                          <>
                            <button type="button" className="btn sm" data-act="editAuto" data-ob={a.obraId} data-id={a.id}>Editar</button>
                            <button type="button" className="btn sm primary" data-act="autoSend" data-id={a.id}>Enviar ao dono de obra</button>
                            <button type="button" className="btn sm danger" data-act="autoDel" data-id={a.id}>Apagar</button>
                          </>
                        ) : (
                          <button type="button" className="btn sm" data-act="editAuto" data-ob={a.obraId} data-id={a.id}>Ver</button>
                        )}
                        {a.estado === "enviado" && ap ? (
                          <>
                            <button type="button" className="btn sm primary" data-act="autoAprov" data-id={a.id}>Registar aprovação</button>
                            <button type="button" className="btn sm" data-act="autoDev" data-id={a.id}>Devolver</button>
                          </>
                        ) : null}
                        {a.estado === "aprovado" && ap ? (
                          <button type="button" className="btn sm" data-act="autoAnular" data-id={a.id}>Anular aprovação</button>
                        ) : null}
                        {X.CERT.includes(a.estado) && !a.recebido && X.can("fat", 2) ? (
                          <button type="button" className="btn sm" data-act="autoReceb" data-id={a.id}>Registar recebimento</button>
                        ) : null}
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
              {vis.length > 1 ? (
                <tfoot>
                  <tr className="tot"><td colSpan={2}>Total {f[0] ? "do filtro" : "da lista"}</td><td className="r">{X.eur(X.sum(vis, (l: any) => l.v))}</td><td className="r">{X.eur(X.sum(vis, (l: any) => l.r))}</td><td colSpan={3}></td></tr>
                </tfoot>
              ) : null}
            </table>
          </div>
        </>
      )}
    </div>
  );
}
