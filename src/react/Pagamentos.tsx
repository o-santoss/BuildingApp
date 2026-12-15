import { cx } from "./bridge";
import { Pill, Kpi, Empty } from "./Ui";

// Separador "Pagamentos" (plano de parcelas do cliente) da ficha da obra, em React.
// Criar, editar, registar fatura e pagamento e o pedido de pagamento continuam a ser as ações da aplicação antiga (data-act).
export default function Pagamentos({ X, ob }: { X: any; ob: any }) {
  const ps: any[] = X.obraParc(ob);
  const ed = X.can("fat", 2);
  const iva = X.obraIva(ob);
  const cIva = (v: number) => v * (1 + iva / 100);
  if (!ps.length) {
    return (
      <div className="card">
        <Empty
          t="Sem plano de pagamentos"
          p="Para obras pagas por fases (por exemplo 30 % na adjudicação, 40 % a meio e 30 % no fim), crie aqui o plano: cada parcela tem data prevista, fatura e pagamento. Nas obras medidas por autos, este separador pode ficar vazio."
        >
          {ed ? (
            <>
              <button type="button" className="btn primary" data-act="parcPlano" data-ob={ob.id}>Criar plano por percentagens</button>{" "}
              <button type="button" className="btn" data-act="newParc" data-ob={ob.id}>+ Parcela</button>
            </>
          ) : null}
        </Empty>
      </div>
    );
  }
  const base = X.parcBase(ob);
  const linhas = ps.map((p) => ({ p, v: X.parcValor(p, ob), atraso: X.parcAtraso(p) }));
  const comPct = ps.filter((p) => !X.blank(p.pct));
  const pct = X.sum(comPct, (p: any) => X.num(p.pct));
  const pctMal = comPct.length > 0 && Math.abs(pct - 100) > 0.01;
  const tot = X.sum(linhas, (l: any) => l.v);
  const pagas = X.sum(linhas.filter((l) => l.p.estado === "paga"), (l: any) => l.v);
  const atr = linhas.filter((l) => l.atraso);
  const prox = linhas.find((l) => l.p.estado !== "paga" && !l.atraso && l.p.data);
  const pctPago = tot ? (pagas / tot) * 100 : 0;
  const estado = (p: any, atraso: boolean) =>
    atraso ? <Pill t={p.estado === "faturada" ? "Faturada · em atraso" : "Em atraso"} cls="bad" /> : <Pill t={X.PARC_ST[p.estado][0]} cls={X.PARC_ST[p.estado][1]} />;

  return (
    <>
      <div className="kpis">
        <Kpi l="Plano" v={X.eur(cIva(tot))} s={`com IVA · ${X.eur(tot)} sem IVA`} cls="hl" />
        <Kpi l="Pago" v={X.eur(cIva(pagas))} s={`${X.nf(pctPago, 0)} % do plano`} cls="ok" />
        <Kpi l="Em falta" v={X.eur(cIva(tot - pagas))} s={atr.length ? `${atr.length} parcela(s) em atraso` : "nada em atraso"} cls={atr.length ? "bad" : ""} />
        <Kpi
          l="Próxima parcela"
          v={prox ? X.eur(cIva(prox.v)) : "—"}
          s={prox ? `${prox.p.desc} · ${X.fdate(prox.p.data)}` : atr.length ? "há parcelas em atraso" : "nenhuma por pagar"}
        />
      </div>
      <div className="card pag">
        <div className="ch">
          <h3>Plano de pagamentos do cliente</h3>
          <div className="actions">
            <button type="button" className="btn" data-act="pedido" data-ob={ob.id}>Pedido de pagamento</button>
            {ed ? <button type="button" className="btn primary" data-act="newParc" data-ob={ob.id}>+ Parcela</button> : null}
          </div>
        </div>
        <div className="pag-barra" role="img" aria-label={`${X.nf(pctPago, 0)} % do plano pago`}>
          <i style={{ width: Math.min(100, pctPago) + "%" }}></i>
        </div>
        <div className="tw">
          <table className="pag-tab">
            <thead>
              <tr>
                <th>Parcela</th><th className="r">%</th><th className="r">Valor s/ IVA</th><th className="r">Total c/ IVA</th>
                <th>Data prevista</th><th>Estado</th><th>Fatura</th><th></th>
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ p, v, atraso }, i) => (
                <tr key={p.id} className={cx(atraso && "pag-atraso", prox && prox.p.id === p.id && "pag-prox")}>
                  <td>
                    <strong>{i + 1}. {p.desc}</strong>
                    {p.nota ? <div className="muted pag-nota">{p.nota}</div> : null}
                  </td>
                  <td className="r">{X.blank(p.pct) ? "—" : X.nf(p.pct, 1) + " %"}</td>
                  <td className="r">{X.eur(v)}</td>
                  <td className="r">{X.eur(cIva(v))}</td>
                  <td>{X.fdate(p.data)}</td>
                  <td>
                    {estado(p, atraso)}
                    {p.pagoEm ? <div className="muted pag-nota">{X.fdate(p.pagoEm)}</div> : null}
                  </td>
                  <td>
                    {p.faturaNum ? (
                      <>
                        {p.faturaNum}
                        <div className="muted pag-nota">{X.fdate(p.faturaData)}</div>
                      </>
                    ) : "—"}
                    {p.faturaAnexo && p.faturaAnexo.id ? (
                      <button type="button" className="btn sm" onClick={() => X.openAnexo(p.faturaAnexo)}>Ver fatura</button>
                    ) : null}
                  </td>
                  <td className="r">
                    {ed ? (
                      <div className="pag-acoes">
                        {p.estado === "prevista" ? <button type="button" className="btn sm" data-act="parcFat" data-id={p.id}>Registar fatura</button> : null}
                        {p.estado !== "paga" ? <button type="button" className="btn sm primary" data-act="parcPagar" data-id={p.id}>Registar pagamento</button> : null}
                        <button type="button" className="btn sm" data-act="editParc" data-ob={ob.id} data-id={p.id}>Editar</button>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
              <tr className="tot">
                <td>Total</td>
                <td className={cx("r", pctMal && "neg")}>{comPct.length ? X.nf(pct, 1) + " %" : "—"}</td>
                <td className="r">{X.eur(tot)}</td>
                <td className="r">{X.eur(cIva(tot))}</td>
                <td colSpan={4}></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className={cx("cb pag-rodape", !pctMal && "muted")}>
          As percentagens aplicam-se ao valor adjudicado, com os trabalhos a mais aprovados: {X.eur(base)} sem IVA. IVA de {X.nf(iva, 0)} %. Ao registar a fatura, o valor da parcela fica fixo.
          {pctMal ? <strong className="neg"> Atenção: as percentagens somam {X.nf(pct, 1)} %, não 100 %.</strong> : null}
        </div>
      </div>
    </>
  );
}
