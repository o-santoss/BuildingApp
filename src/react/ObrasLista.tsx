import { L, useLegacy, cx } from "./bridge";
import { Pill, Head, Empty, NoAccess, ObLabel } from "./Ui";

// Lista de obras. Os botões que abrem formulários usam as ações da aplicação (data-act),
// para o tutorial os encontrar; a lista em si é desenhada aqui.
export default function ObrasLista() {
  useLegacy();
  const X = L();
  if (!X.can("obras")) return <NoAccess X={X} />;
  const all = X.list("obras");
  const f: string = X.ui.estado || "todas";
  const rows = all
    .filter((o: any) => (f === "arquivadas" ? o.arquivada : !o.arquivada && (f === "todas" || o.estado === f)))
    .sort((a: any, b: any) => String(b.codigo).localeCompare(String(a.codigo)));
  const chips: [string, string][] = [["todas", "Todas"], ...(Object.entries(X.ESTADOS) as [string, string][]), ["arquivadas", "Arquivadas"]];
  // só o administrador cria obras (decisão de 19/12/2026)
  const podeCriar = X.can("obras", 2) && !X.participante;
  const verValor = X.can("custos") || X.can("orc");
  const nova = podeCriar ? <button type="button" className="btn primary" data-act="newObra">+ Nova obra</button> : null;
  return (
    <div className="wrap">
      <Head eyebrow={contaObras(rows.length, all.filter((o: any) => !o.arquivada).length, f)} title="Obras">{nova}</Head>
      <div className="chips obras-chips" role="group" aria-label="Filtrar por estado">
        {chips.map(([k, l]) => (
          <button key={k} type="button" className={cx("chip", f === k && "on")} aria-pressed={f === k} onClick={() => X.setUi({ estado: k })}>{l}</button>
        ))}
      </div>
      {/* No telemóvel, os 10 filtros ocupavam 4 linhas: aí mostra-se um só menu. */}
      <label className="obras-estado">
        <span>Estado</span>
        <select value={f} onChange={(e) => X.setUi({ estado: e.target.value })}>
          {chips.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      {!all.length ? (
        <div className="card">
          <Empty t="Sem obras" p="Crie a primeira obra: código, dono de obra, prazos e retenção. Depois faz o orçamento dentro da ficha.">
            {podeCriar ? <button type="button" className="btn primary" data-act="newObra">Nova obra</button> : null}
          </Empty>
        </div>
      ) : (
        <div className="card tw">
          <table>
            <thead>
              <tr><th>Obra</th><th>Dono de obra</th><th>Estado</th><th>Avanço</th><th className="r">Adjudicado</th><th>Conclusão</th></tr>
            </thead>
            <tbody>
              {rows.length ? rows.map((o: any) => {
                const c = X.obraCalc(o);
                return (
                  <tr key={o.id} className="click" data-act="go" data-h={`obra-${o.id}`} tabIndex={0}
                    onKeyDown={(e) => { if (e.key === "Enter") location.hash = `#obra-${o.id}`; }}>
                    <td><ObLabel o={o} X={X} /></td>
                    <td>{(X.S.clientes[o.clienteId] || {}).nome || "—"}</td>
                    <td><Pill t={X.ESTADOS[o.estado] || o.estado} cls={X.ECLS[o.estado] || ""} /></td>
                    <td style={{ minWidth: 110 }}>
                      <div className="bar"><i style={{ width: Math.min(c.avanco, 100).toFixed(0) + "%" }} /></div>
                      <span className="muted" style={{ fontSize: 11.5 }}>{X.nf(c.avanco, 0)} %</span>
                    </td>
                    <td className="r">{verValor ? X.eur(c.adjud) : "—"}</td>
                    <td>{X.fdate(o.conclusao)}{c.atrasada ? <> <Pill t="Atrasada" cls="bad" /></> : null}</td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={6} className="muted">Não há obras neste estado.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// «3 obras», ou com filtro «1 de 3 obras».
function contaObras(n: number, tot: number, f: string): string {
  const pl = (k: number) => (k === 1 ? "obra" : "obras");
  if (f === "todas") return tot + " " + pl(tot);
  if (f === "arquivadas") return n + " " + (n === 1 ? "obra arquivada" : "obras arquivadas");
  return n + " de " + tot + " " + pl(tot);
}
