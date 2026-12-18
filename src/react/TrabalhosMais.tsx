import { Pill, Kpi, Empty } from "./Ui";
import { podeDecidir } from "./Pessoas";

// Separador "Trabalhos a mais" da ficha da obra (antes vinha da aplicação antiga).
// Os botões usam as mesmas ações da aplicação (formulário, aprovar, rejeitar), para as regras ficarem num só sítio.
const ST: Record<string, [string, string]> = { proposto: ["Proposto", "warn"], aprovado: ["Aprovado", "ok"], rejeitado: ["Rejeitado", "bad"], confirmar: ["Por confirmar", "acc"] };

export default function TrabalhosMais({ X, ob }: { X: any; ob: any }) {
  const ts = X.obraTma(ob).slice().sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const ed = X.can("autos", 2);
  const decide = X.can("autos", 3);
  const fin = X.can("custos") && !(X.membro && X.membro.convidado);
  const soma = (f: (t: any) => boolean, k = "valor") => ts.filter(f).reduce((s: number, t: any) => s + X.num(t[k]), 0);
  const aprov = soma((t) => t.estado === "aprovado");
  const espera = soma((t) => t.estado === "proposto" || t.estado === "confirmar");
  const custoAprov = soma((t) => t.estado === "aprovado", "custoPrev");
  const nEspera = ts.filter((t: any) => t.estado === "proposto" || t.estado === "confirmar").length;
  return (
    <div className="tma">
      {ts.length ? (
        <div className="kpis">
          <Kpi l="Aprovados" v={X.eur(aprov)} s="somam ao valor adjudicado" cls="ok" />
          <Kpi l="À espera de decisão" v={X.eur(espera)} s={nEspera ? nEspera + " trabalho(s)" : "nenhum"} cls={nEspera ? "warn" : ""} />
          {fin ? <Kpi l="Margem dos aprovados" v={aprov ? X.nf(((aprov - custoAprov) / aprov) * 100, 1) + " %" : "—"} s={"custo previsto " + X.eur(custoAprov)} cls="hl" /> : null}
        </div>
      ) : null}
      <div className="card">
        <div className="ch">
          <h3>Trabalhos a mais</h3>
          {ed ? <button type="button" className="btn primary" data-act="newTma" data-ob={ob.id}>Novo trabalho a mais</button> : null}
        </div>
        {ts.length ? (
          <div className="tw">
            <table>
              <thead>
                <tr><th>Data</th><th>Designação</th><th className="r">Valor</th>{fin ? <th className="r">Custo previsto</th> : null}<th>Estado</th><th></th></tr>
              </thead>
              <tbody>
                {ts.map((t: any) => {
                  const st = ST[t.estado] || [t.estado, ""];
                  return (
                    <tr key={t.id} data-tma={t.id}>
                      <td>{X.fdate(t.data)}</td>
                      <td>{t.desig}{t.descricao ? <div className="muted" style={{ fontSize: 12 }}>{t.descricao}</div> : null}{t.decididoEm ? <div className="muted" style={{ fontSize: 12 }}>Decidido em {X.fdate(t.decididoEm)}</div> : null}</td>
                      <td className="r">{X.eur(t.valor)}</td>
                      {fin ? <td className="r">{X.eur(t.custoPrev)}</td> : null}
                      <td><Pill t={st[0]} cls={st[1]} /></td>
                      <td className="r tma-acoes">
                        {ed ? <button type="button" className="btn sm" data-act="editTma" data-ob={ob.id} data-id={t.id}>Editar</button> : null}
                        {(t.estado === "confirmar" && ed) || (t.estado === "proposto" && decide) ? (
                          <>
                            <button type="button" className="btn sm primary" data-act="tmaSet" data-id={t.id} data-s="aprovado" hidden={!podeDecidir(X, ob, "tma")}>{t.estado === "confirmar" ? "Confirmar" : "Aprovar"}</button>
                            <button type="button" className="btn sm" data-act="tmaSet" data-id={t.id} data-s="rejeitado">Rejeitar</button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty t="Sem trabalhos a mais" p="Registe aqui os trabalhos pedidos fora do orçamento. Depois de aprovados, somam ao valor adjudicado e podem ser medidos nos autos." />
        )}
      </div>
    </div>
  );
}
