import { Pill, Kpi, Empty } from "./Ui";

// Separador "Tesouraria" da ficha da obra, mês a mês (antes vinha da aplicação antiga).
// Os números vêm da mesma função de sempre (tesouraria() em public/legacy).
export default function Tesouraria({ X, ob }: { X: any; ob: any }) {
  const T = X.tesouraria(ob);
  const hoje = X.today().slice(0, 7);
  if (!T.rows.length) return <div className="card"><Empty t="Sem movimentos" p="A tesouraria mostra, mês a mês, o que a obra recebe dos autos aprovados e o que paga em custos." /></div>;
  const max = Math.max(1, ...T.rows.map((r: any) => Math.max(r.ent, r.sai)));
  const agora = T.rows.filter((r: any) => r.mes <= hoje);
  const atual = agora.length ? agora[agora.length - 1].acum : 0;
  const fim = T.rows[T.rows.length - 1].acum;
  const pior = T.rows.reduce((m: any, r: any) => (r.acum < m.acum ? r : m), T.rows[0]);
  return (
    <div className="tes">
      <div className="kpis">
        <Kpi l="Saldo acumulado até hoje" v={X.eur(atual)} s="recebido menos pago" cls={atual < 0 ? "bad" : "ok"} />
        <Kpi l="Saldo no fim" v={X.eur(fim)} s={"em " + X.fmes(T.rows[T.rows.length - 1].mes)} cls={fim < 0 ? "bad" : "hl"} />
        <Kpi l="Mês mais apertado" v={X.eur(pior.acum)} s={X.fmes(pior.mes)} cls={pior.acum < 0 ? "bad" : ""} />
      </div>
      <div className="card">
        <div className="ch"><h3>Tesouraria da obra, mês a mês</h3><span className="tes-leg"><i className="e" /> Recebimentos <i className="s" /> Pagamentos</span></div>
        <div className="tw"><table>
          <thead><tr><th>Mês</th><th className="tes-graf" aria-hidden="true"></th><th className="r">Recebimentos</th><th className="r">Pagamentos</th><th className="r">Saldo do mês</th><th className="r">Saldo acumulado</th><th></th></tr></thead>
          <tbody>
            {T.rows.map((r: any) => (
              <tr key={r.mes}>
                <td className="mono">{X.fmes(r.mes)}</td>
                <td className="tes-graf" aria-hidden="true">
                  <div className="tes-b e" style={{ width: (r.ent / max) * 100 + "%" }} />
                  <div className="tes-b s" style={{ width: (r.sai / max) * 100 + "%" }} />
                </td>
                <td className="r">{X.eur(r.ent)}</td>
                <td className="r">{X.eur(r.sai)}</td>
                <td className="r">{r.saldo < 0 ? <Pill t={X.eur(r.saldo)} cls="warn" /> : X.eur(r.saldo)}</td>
                <td className="r">{r.acum < 0 ? <Pill t={X.eur(r.acum)} cls="warn" /> : X.eur(r.acum)}</td>
                <td>{r.prev || r.mes > hoje ? <Pill t="Com previsões" cls="acc" /> : <Pill t="Real" cls="ok" />}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="cb muted" style={{ fontSize: 12 }}>
          Recebimentos: autos aprovados, sem a retenção e com IVA de {X.nf(T.iva, 0)} %, na data de recebimento ou {T.prazo} dias depois da aprovação; parcelas do plano de pagamentos e comissões, na data prevista ou de recebimento. Pagamentos: custos com o IVA do documento, na data de pagamento, real ou prevista.
        </div>
      </div>
    </div>
  );
}
