import { L, useLegacy, cx } from "./bridge";
import { Pill, Head, Empty, NoAccess, ObLabel } from "./Ui";

// Lista de obras. Os botões que abrem formulários usam as ações da aplicação (data-act),
// para o tutorial os encontrar; a lista em si é desenhada aqui.
const GRUPOS: [string, string, string[]][] = [
  ["todas", "Todas", []],
  ["preparacao", "Em preparação", ["contacto", "proposta"]],
  ["ativas", "Ativas", ["adjudicada", "em-curso", "suspensa"]],
  ["fechadas", "Fechadas", ["concluida", "garantia", "encerrada", "cancelada"]],
  ["arquivadas", "Arquivadas", []],
];

export default function ObrasLista() {
  useLegacy();
  const X = L();
  if (!X.can("obras")) return <NoAccess X={X} />;
  const all = X.list("obras");
  const f: string = X.ui.estado || "todas";
  // Estados arrumados em 3 grupos (29/12/2026): em cima escolhe-se o grupo; os estados desse grupo aparecem por baixo.
  const grupoDe = (k: string) => GRUPOS.find(([g, , es]) => g === k || es.includes(k)) || GRUPOS[0];
  const [gk, gl, ges] = grupoDe(f);
  const vivas = all.filter((o: any) => !o.arquivada);
  const quantas = (k: string) => (k === "todas" ? vivas.length : k === "arquivadas" ? all.length - vivas.length : vivas.filter((o: any) => (grupoDe(k)[0] === k ? grupoDe(k)[2] : [k]).includes(o.estado)).length);
  const rows = all
    .filter((o: any) => (f === "arquivadas" ? o.arquivada : !o.arquivada && (f === "todas" || (f === gk ? ges.includes(o.estado) : o.estado === f))))
    .sort((a: any, b: any) => String(b.codigo).localeCompare(String(a.codigo)));
  // só o administrador cria obras (decisão de 19/12/2026)
  const podeCriar = X.can("obras", 2) && !X.participante;
  const verValor = X.can("custos") || X.can("orc");
  const nova = podeCriar ? <button type="button" className="btn primary" data-act="newObra">+ Nova obra</button> : null;
  return (
    <div className="wrap">
      <Head eyebrow={contaObras(rows.length, all.filter((o: any) => !o.arquivada).length, f)} title="Obras">{nova}</Head>
      <div className="obras-chips">
        <div className="seg obras-grupos" role="group" aria-label="Filtrar por estado">
          {GRUPOS.map(([k, l]) => (
            <button key={k} type="button" className={cx(gk === k && "on")} aria-pressed={gk === k} onClick={() => X.setUi({ estado: k })}>{l}<span className="obras-n">{quantas(k)}</span></button>
          ))}
        </div>
        {ges.length ? (
          <div className="chips obras-sub" role="group" aria-label={"Estados em " + gl}>
            <button type="button" className={cx("chip", f === gk && "on")} aria-pressed={f === gk} onClick={() => X.setUi({ estado: gk })}>Todas</button>
            {ges.map((k) => <button key={k} type="button" className={cx("chip", f === k && "on")} aria-pressed={f === k} onClick={() => X.setUi({ estado: k })}>{X.ESTADOS[k] || k}<span className="obras-n">{quantas(k)}</span></button>)}
          </div>
        ) : null}
      </div>
      {/* No telemóvel, os 10 filtros ocupavam 4 linhas: aí mostra-se um só menu. */}
      <label className="obras-estado">
        <span>Estado</span>
        <select value={f} onChange={(e) => X.setUi({ estado: e.target.value })}>
          {GRUPOS.map(([k, l, es]) => es.length ? (
            <optgroup key={k} label={l}>
              <option value={k}>{l} · todas ({quantas(k)})</option>
              {es.map((e) => <option key={e} value={e}>{X.ESTADOS[e] || e} ({quantas(e)})</option>)}
            </optgroup>
          ) : <option key={k} value={k}>{l} ({quantas(k)})</option>)}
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
  if (f === "preparacao" || f === "ativas" || f === "fechadas") return n + " de " + tot + " " + pl(tot);
  return n + " de " + tot + " " + pl(tot);
}
