import { useState } from "react";
import { cx } from "./bridge";
import { Pill, Kpi, Empty } from "./Ui";

// Separador "Orçamento" da ficha da obra, em React.
// As ações (criar, editar artigos, aprovar versão…) continuam a ser as da aplicação antiga, através de data-act.
const HID: React.CSSProperties = { position: "absolute", opacity: 0, width: 1, height: 1 };

export default function Orcamento({ X, ob }: { X: any; ob: any }) {
  const [fechados, setFechados] = useState<Record<string, boolean>>({});
  const [busca, setBusca] = useState("");
  const [so, setSo] = useState<"" | "marcados">("");
  const { orcs, sel } = X.selOrc(ob);
  const ed = X.can("orc", 2);
  const showC = X.can("custos") || X.can("orc", 2);
  if (!orcs.length) {
    return (
      <div className="card">
        <Empty t="Sem orçamento" p="Crie a primeira versão do orçamento: capítulos, artigos e composições de custo. Ao aprovar uma versão, o valor adjudicado da obra fica fixado.">
          {ed ? <button type="button" className="btn primary" data-act="newOrc" data-ob={ob.id}>Criar orçamento</button> : null}
        </Empty>
      </div>
    );
  }
  const lock = sel.estado !== "rascunho";
  const T = X.orcTotais(sel);
  const canEd = ed && !lock;
  const ncol = showC ? 7 : 6;
  const caps: any[] = sel.capitulos || [];
  const q = busca.trim().toLowerCase();
  const passa = (a: any) =>
    (!q || [a.codigo, a.desig, a.nota, a.fornecedor].some((v) => String(v || "").toLowerCase().includes(q))) && (!so || !!a.marca);
  const filtrar = !!q || !!so;
  const nArt = caps.reduce((n, cp) => n + (cp.artigos || []).length, 0);
  const nMarc = caps.reduce((n, cp) => n + (cp.artigos || []).filter((a: any) => a.marca).length, 0);
  const pct = (v: number) => (T.venda ? X.nf((v / T.venda) * 100, 1) + " %" : "—");

  return (
    <div className="card orc">
      <div className="ch">
        <div className="chips" role="group" aria-label="Versões do orçamento">
          {orcs.map((o: any) => (
            <button key={o.id} type="button" className={cx("chip", o.id === sel.id && "on")} aria-pressed={o.id === sel.id} data-act="selOrc" data-ob={ob.id} data-id={o.id}>
              Versão {o.versao} · {X.ORC_ST[o.estado] || o.estado}
            </button>
          ))}
        </div>
        <div className="actions">
          <button type="button" className="btn" data-act="proposta" data-o={sel.id}>Ver proposta</button>
          {canEd ? <button type="button" className="btn" data-act="orcParams" data-o={sel.id}>Parâmetros</button> : null}
          {canEd ? <button type="button" className="btn" data-act="addCap" data-o={sel.id}>+ Capítulo</button> : null}
          {ed ? <button type="button" className="btn" data-act="dupOrc" data-o={sel.id}>Nova versão</button> : null}
          {X.can("orc", 3) && !lock ? <button type="button" className="btn primary" data-act="aprovOrc" data-o={sel.id}>Aprovar versão</button> : null}
        </div>
      </div>
      {lock ? <div className="cb muted orc-aviso">Esta versão está fechada. Para alterar o orçamento, crie uma nova versão.</div> : null}

      <div className="kpis orc-kpis">
        {showC ? <Kpi l="Custo direto" v={X.eur(T.custo)} s={`encargos ${X.nf(sel.encargos, 1)} %`} /> : null}
        <Kpi l="Total sem IVA" v={X.eur(T.venda)} s={`margem de lucro ${X.nf(sel.margem, 1)} %`} cls="acc" />
        {showC ? <Kpi l="Margem bruta" v={X.nf(T.margem, 1) + " %"} s={X.eur(T.venda - T.custo) + " acima do custo direto"} /> : null}
        <Kpi l="Total com IVA" v={X.eur(T.venda + T.iva)} s={`IVA ${X.nf(sel.iva, 0)} %`} />
      </div>
      {showC ? (
        <p className="muted orc-formula">
          <strong>Margem de lucro ({X.nf(sel.margem, 1)} %)</strong>: o que se soma ao custo direto mais os encargos de estrutura ({X.nf(sel.encargos, 1)} %).{" "}
          <strong>Margem bruta ({X.nf(T.margem, 1)} %)</strong>: (total sem IVA − custo direto) ÷ total sem IVA. É maior porque inclui os encargos de estrutura e a margem de lucro.
        </p>
      ) : null}

      {nArt > 6 || nMarc ? (
        <div className="toolbar orc-filtro">
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar artigo, código ou fornecedor" aria-label="Procurar no orçamento" />
          {nMarc ? (
            <button type="button" className={cx("chip", so && "on")} aria-pressed={!!so} onClick={() => setSo(so ? "" : "marcados")}>
              Por aprovar e extras ({nMarc})
            </button>
          ) : null}
          {caps.length > 1 ? (
            <button type="button" className="btn sm" onClick={() => {
              const todos = caps.every((cp) => fechados[cp.id]);
              setFechados(todos ? {} : Object.fromEntries(caps.map((cp) => [cp.id, true])));
            }}>
              {caps.every((cp) => fechados[cp.id]) ? "Abrir capítulos" : "Fechar capítulos"}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="tw">
        <table className="orc-tab">
          <thead>
            <tr>
              <th>Código</th><th>Designação</th><th>Un.</th><th className="r">Quantidade</th>
              {showC ? <th className="r">Custo unit.</th> : null}
              <th className="r">Preço unit.</th><th className="r">Total</th>
            </tr>
          </thead>
          <tbody>
            {!caps.length ? (
              <tr><td colSpan={ncol} className="muted">Ainda não há capítulos. Comece por criar um capítulo.</td></tr>
            ) : null}
            {caps.map((cp) => {
              const arts: any[] = cp.artigos || [];
              const vis = arts.filter(passa);
              if (filtrar && !vis.length) return null;
              const tc = X.sum(arts, (a: any) => X.num(a.qtd) * X.artPreco(a, sel));
              const fechado = !filtrar && !!fechados[cp.id];
              return [
                <tr key={cp.id} className="cap">
                  <td colSpan={ncol - 1}>
                    <button type="button" className="orc-cap-t" aria-expanded={!fechado} onClick={() => setFechados({ ...fechados, [cp.id]: !fechados[cp.id] })}>
                      <span aria-hidden="true">{fechado ? "▸" : "▾"}</span> {cp.nome}
                      <span className="muted orc-cap-n"> · {arts.length} {arts.length === 1 ? "artigo" : "artigos"} · {pct(tc)}</span>
                    </button>
                    {canEd ? (
                      <span className="orc-cap-acoes">
                        <button type="button" className="btn sm" data-act="addArt" data-o={sel.id} data-cap={cp.id}>+ Artigo</button>
                        <button type="button" className="btn sm" data-act="addTipo" data-o={sel.id} data-cap={cp.id}>+ Artigo-tipo</button>
                        {X.sampleCap ? (
                          <>
                            <label className="btn sm" htmlFor={`lq-${cp.id}`}>+ De orçamento de fornecedor</label>
                            <input type="file" id={`lq-${cp.id}`} data-ch="lerOrc" data-o={sel.id} data-cap={cp.id} accept="application/pdf,image/*" style={HID} />
                          </>
                        ) : null}
                        <button type="button" className="btn sm" data-act="renCap" data-o={sel.id} data-cap={cp.id}>Renomear</button>
                        <button type="button" className="btn sm danger" data-act="delCap" data-o={sel.id} data-cap={cp.id}>Apagar</button>
                      </span>
                    ) : null}
                  </td>
                  <td className="r">{X.eur(tc)}</td>
                </tr>,
                ...(fechado
                  ? []
                  : vis.length
                  ? vis.map((a: any) => {
                      const m = a.marca && X.MARCAS[a.marca];
                      return (
                        <tr key={a.id} className="click" data-act="editArt" data-o={sel.id} data-cap={cp.id} data-art={a.id} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }} aria-label={`Abrir artigo ${a.codigo || ""} ${a.desig || ""}`}>
                          <td className="mono">{a.codigo}</td>
                          <td>
                            {a.desig}
                            {m ? <> <Pill t={m[0]} cls={m[1]} /></> : null}
                            {a.comp && a.comp.length ? <span className="muted orc-meta"> · {a.comp.length} recursos</span> : null}
                            {a.fornecedor ? <span className="muted orc-meta"> · {a.fornecedor}</span> : null}
                            {a.nota ? <div className="muted orc-meta">{a.nota}</div> : null}
                          </td>
                          <td>{a.un}</td>
                          <td className="r">{X.nf(a.qtd)}</td>
                          {showC ? <td className="r">{X.eur(X.artCusto(a))}</td> : null}
                          <td className="r">{X.eur(X.artPreco(a, sel))}</td>
                          <td className="r">{X.eur(X.num(a.qtd) * X.artPreco(a, sel))}</td>
                        </tr>
                      );
                    })
                  : [<tr key={cp.id + "-v"}><td colSpan={ncol} className="muted">Capítulo sem artigos.</td></tr>]),
              ];
            })}
            {filtrar && !caps.some((cp) => (cp.artigos || []).some(passa)) ? (
              <tr><td colSpan={ncol} className="muted">Nenhum artigo corresponde à procura.</td></tr>
            ) : null}
            {showC ? (
              <tr className="tot"><td colSpan={ncol - 1}>Custo direto</td><td className="r">{X.eur(T.custo)}</td></tr>
            ) : null}
            <tr className="tot">
              <td colSpan={ncol - 1}>
                Total sem IVA{" "}
                <span className="muted orc-sub">
                  · encargos {X.nf(sel.encargos, 1)} %, margem {X.nf(sel.margem, 1)} %{showC ? ", margem bruta " + X.nf(T.margem, 1) + " %" : ""}
                </span>
              </td>
              <td className="r">{X.eur(T.venda)}</td>
            </tr>
            <tr><td colSpan={ncol - 1}>IVA {X.nf(sel.iva, 0)} %</td><td className="r">{X.eur(T.iva)}</td></tr>
            <tr className="tot"><td colSpan={ncol - 1}>Total com IVA</td><td className="r">{X.eur(T.venda + T.iva)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
