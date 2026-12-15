import { useState, useRef, useLayoutEffect } from "react";
import { cx } from "./bridge";
import { Pill, Empty } from "./Ui";

// Separador "Custos" da ficha da obra (antes vinha da aplicação antiga).
// O resultado da obra, a mão de obra pelas presenças e as comissões continuam a vir da aplicação antiga (Peca);
// os formulários (custo, fatura, ler fatura) são os mesmos de sempre, chamados pelos botões com data-act.
function Peca({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (ref.current) ref.current.innerHTML = html; });
  return html ? <div ref={ref} /> : null;
}
const FILTROS: [string, string][] = [["todos", "Todos"], ["faturas", "Faturas"], ["porpagar", "Por pagar"], ["equipamento", "Equipamento"], ["maodeobra", "Mão de obra"]];

export default function Custos({ X, ob }: { X: any; ob: any }) {
  const [f, setF] = useState("todos");
  const c = X.obraCalc(ob);
  const orc = X.obraOrc(ob);
  const hj = X.today();
  const ed = X.can("custos", 2);
  const todos = X.list("custos").filter((x: any) => x.obraId === ob.id).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const am: Record<string, any> = {}, capOf: Record<string, string> = {};
  ((orc && orc.capitulos) || []).forEach((cp: any) => (cp.artigos || []).forEach((a: any) => { am[a.id] = a; capOf[a.id] = cp.id; }));
  const cert = X.obraAutos(ob).filter((a: any) => X.CERT.includes(a.estado));
  const caps = ((orc && orc.capitulos) || []).map((cp: any) => ({
    nome: cp.nome,
    prev: (cp.artigos || []).reduce((s: number, a: any) => s + X.num(a.qtd) * X.artCusto(a), 0),
    exec: (cp.artigos || []).reduce((s: number, a: any) => s + cert.reduce((t: number, au: any) => t + X.num((au.linhas || {})[a.id]), 0) * X.artCusto(a), 0),
    real: todos.filter((x: any) => capOf[x.artigoId] === cp.id).reduce((s: number, x: any) => s + X.num(x.valor), 0),
  }));
  const sem = todos.filter((x: any) => !capOf[x.artigoId]).reduce((s: number, x: any) => s + X.num(x.valor), 0);
  const ehEquip = (x: any) => x.origem === "equipamento";
  const ehMO = (x: any) => x.origem === "presencas";
  const porPagar = (x: any) => !x.pago && !ehEquip(x);
  const cs = todos.filter((x: any) => (f === "faturas" ? X.isDoc(x) : f === "porpagar" ? porPagar(x) : f === "equipamento" ? ehEquip(x) : f === "maodeobra" ? ehMO(x) : true));
  const total = cs.reduce((s: number, x: any) => s + X.num(x.valor), 0);
  const estadoPag = (x: any) => {
    if (ehEquip(x)) return <Pill t="Horas de máquina" cls="acc" />;
    if (x.pago) return <Pill t={"Pago " + X.fdate(x.pago)} cls="ok" />;
    if (X.isDoc(x) && X.cVenc(x) < hj) return <Pill t={"Vencida " + X.fdate(X.cVenc(x))} cls="bad" />;
    return <Pill t={"Previsto " + X.fdate(x.pagPrev || x.data)} cls="warn" />;
  };
  return (
    <div className="custos">
      <Peca html={X.resCard(ob, c)} />
      <div className="card">
        <div className="ch"><h3>Previsto e real por capítulo</h3></div>
        {orc ? (
          <div className="tw"><table>
            <thead><tr><th>Capítulo</th><th className="r">Custo previsto total</th><th className="r">Previsto para o executado</th><th className="r">Custo real</th><th className="r">Desvio</th></tr></thead>
            <tbody>
              {caps.map((x: any, i: number) => {
                const dv = x.real - x.exec;
                return (
                  <tr key={i}>
                    <td>{x.nome}</td><td className="r">{X.eur(x.prev)}</td><td className="r">{X.eur(x.exec)}</td><td className="r">{X.eur(x.real)}</td>
                    <td className="r">{x.exec > 0 ? (dv > 0 ? <Pill t={"+" + X.nf((dv / x.exec) * 100, 1) + " %"} cls="warn" /> : X.nf((dv / x.exec) * 100, 1) + " %") : "—"}</td>
                  </tr>
                );
              })}
              {sem ? <tr><td className="muted">Custos sem artigo associado (inclui horas de máquina e mão de obra)</td><td></td><td></td><td className="r">{X.eur(sem)}</td><td></td></tr> : null}
            </tbody>
          </table></div>
        ) : <div className="cb muted">Sem orçamento aprovado, os custos não podem ser comparados com o previsto.</div>}
      </div>
      <Peca html={X.moCard(ob)} />
      <Peca html={X.comCard(ob)} />
      <div className="card">
        <div className="ch">
          <h3>Registo de custos e faturas</h3>
          {ed ? (
            <div className="actions">
              {X.sampleCap ? (
                <>
                  <label className="btn" htmlFor="ler-fat-ob">Ler fatura</label>
                  <input type="file" id="ler-fat-ob" data-ch="lerFat" data-ob={ob.id} accept="application/pdf,image/*" style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} />
                </>
              ) : null}
              <button type="button" className="btn" data-act="newFatura" data-ob={ob.id}>Nova fatura</button>
              <button type="button" className="btn primary" data-act="newCusto" data-ob={ob.id}>Novo custo</button>
            </div>
          ) : null}
        </div>
        {todos.length ? (
          <>
            <div className="cb chips" role="group" aria-label="Filtrar custos">
              {FILTROS.map(([k, l]) => (
                <button key={k} type="button" aria-pressed={f === k} className={cx("chip", f === k && "on")} onClick={() => setF(k)}>{l}</button>
              ))}
              <span className="muted custos-total">{cs.length} registo(s) · {X.eur(total)}</span>
            </div>
            {cs.length ? (
              <div className="tw"><table>
                <thead><tr><th>Data</th><th>Descrição</th><th>Entidade</th><th>Artigo</th><th className="r">Valor</th><th>Pagamento</th><th></th></tr></thead>
                <tbody>
                  {cs.map((x: any) => {
                    const abrir = ed && !ehEquip(x) ? { "data-act": "editCusto", "data-ob": ob.id, "data-id": x.id } : {};
                    return (
                      <tr key={x.id} className={cx(ed && !ehEquip(x) && "click")} data-custo={x.id} {...abrir}>
                        <td>{X.fdate(x.data)}</td>
                        <td>{x.desc}{x.assumido ? <> <Pill t="Assumido" cls="warn" /></> : null}{X.isDoc(x) ? <div className="muted" style={{ fontSize: 11 }}>{(x.tipoDoc || "Documento") + " " + (x.numDoc || "")}</div> : null}</td>
                        <td>{x.entidade || "—"}</td>
                        <td className="mono">{(am[x.artigoId] || {}).codigo || "—"}</td>
                        <td className="r">{X.eur(x.valor)}</td>
                        <td>{estadoPag(x)}</td>
                        <td className="r">
                          {ehEquip(x) && x.equipamentoId ? <a className="btn sm" href={"#equip-" + x.equipamentoId}>Máquina</a> : null}
                          {x.anexo ? <button type="button" className="btn sm" data-act="anexo" data-c="custos" data-id={x.id} data-k="anexo">Anexo</button> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
            ) : <div className="cb muted">Nenhum custo com este filtro.</div>}
          </>
        ) : <Empty t="Sem custos registados" p="Registe cada custo da obra com o artigo do orçamento a que pertence. É isto que permite saber se a obra está a dar lucro." />}
      </div>
    </div>
  );
}
