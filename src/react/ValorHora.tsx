import { L, useLegacy, cx } from "./bridge";
import { eu, nomesPessoas } from "./Tarefas";

// Definições > Valor por hora das tarefas. Cada empresa escolhe se usa um valor para todos
// ou um valor por pessoa (quem não tiver valor usa o valor base). Os valores são sempre da empresa.
export default function ValorHora() {
  useLegacy();
  const X = L();
  if (!(X.can("custos") || X.can("proj"))) return null;
  const me = eu(X);
  const tx = (X.S.taxas && X.S.taxas.tarefas) || { modo: "todos", valorBase: "", porPessoa: {} };
  const modo: string = tx.modo === "pessoa" ? "pessoa" : "todos";
  const ed = X.can("defs", 2) || X.can("custos", 2) || X.can("proj", 2);
  const guardar = (patch: any) => { X.put("taxas", "tarefas", { ...tx, modo, ...patch }); X.render(); };
  const setPessoa = (n: string, val: string) => {
    const p = { ...(tx.porPessoa || {}) };
    if (val === "") delete p[n]; else p[n] = X.num(val);
    guardar({ porPessoa: p });
  };
  const pessoas = nomesPessoas(X, me);
  return (
    <div className="card" id="valor-hora">
      <div className="ch"><h3>Valor por hora das tarefas</h3></div>
      <div className="cb">
        <p className="muted" style={{ marginTop: 0, fontSize: 12.5 }}>Usado em Tarefas para comparar o tempo com os honorários. Não aparece a quem não vê custos nem honorários.</p>
        <div className="chips" role="radiogroup" aria-label="Como a empresa define o valor por hora">
          <button type="button" role="radio" aria-checked={modo === "todos"} disabled={!ed} className={cx("chip", modo === "todos" && "on")} onClick={() => guardar({ modo: "todos" })}>Um valor para todos</button>
          <button type="button" role="radio" aria-checked={modo === "pessoa"} disabled={!ed} className={cx("chip", modo === "pessoa" && "on")} onClick={() => guardar({ modo: "pessoa" })}>Um valor por pessoa</button>
        </div>
        <div className="fld" style={{ maxWidth: 280, marginTop: 10 }}>
          <label htmlFor="tx-base">{modo === "pessoa" ? "Valor base, para quem não tiver valor (€/hora)" : "Valor por hora (€/hora)"}</label>
          <input id="tx-base" type="number" step="any" min="0" inputMode="decimal" disabled={!ed} defaultValue={tx.valorBase ?? ""} key={"b" + tx.valorBase}
            onBlur={(e) => { const v = e.target.value === "" ? "" : X.num(e.target.value); if (v !== tx.valorBase) guardar({ valorBase: v }); }} />
        </div>
      </div>
      {modo === "pessoa" ? (
        <div className="tw">
          <table>
            <thead><tr><th>Pessoa</th><th className="r">€/hora</th></tr></thead>
            <tbody>
              {pessoas.map((n) => (
                <tr key={n}>
                  <td>{n}</td>
                  <td className="r">
                    <input type="number" step="any" min="0" inputMode="decimal" aria-label={"Valor por hora de " + n} disabled={!ed} style={{ width: 120, textAlign: "right" }}
                      placeholder={tx.valorBase !== "" && tx.valorBase != null ? "base " + X.nf(tx.valorBase, 2) : ""}
                      defaultValue={(tx.porPessoa || {})[n] ?? ""} key={n + ":" + ((tx.porPessoa || {})[n] ?? "")}
                      onBlur={(e) => { if (e.target.value !== String((tx.porPessoa || {})[n] ?? "")) setPessoa(n, e.target.value); }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
