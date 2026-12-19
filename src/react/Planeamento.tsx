import { novoMenu, useMovel } from "./Construtor";
import { PlaneamentoMovel, emCompleto, pedirCompleto } from "./Movel";
import { L, useLegacy, cx } from "./bridge";
import { Pill, Kpi, Head, Empty, NoAccess, ObLabel } from "./Ui";

// Planeamento semanal: que equipa faz que tarefa, em que obra e em que dia.
// Criar e alterar planeamentos usa os formulários da aplicação (data-act), que o tutorial também aponta.
function PlaneamentoCompleto() {
  useLegacy();
  const X = L();
  if (!X.can("plan")) return <NoAccess X={X} />;
  const w: string = X.ui.semana || X.seg(X.today());
  const fim: string = X.addDays(w, 6), hoje: string = X.today(), pfPl = X.podeCol ? X.podeCol("planos", true) : null, ed = pfPl === null ? X.can("plan", 2) : !!pfPl && X.can("plan", 2), vc = X.verCustoMO();
  const pls = X.list("planos").filter((p: any) => p.data >= w && p.data <= fim);
  const dias: string[] = [0, 1, 2, 3, 4, 5].map((i) => X.addDays(w, i));
  if (pls.some((p: any) => p.data === fim)) dias.push(fim);
  const ids = new Set<string>(X.list("obras").filter((o: any) => !o.arquivada && X.ATIVAS.includes(o.estado)).map((o: any) => o.id));
  pls.forEach((p: any) => ids.add(p.obraId));
  const obs = [...ids].map((id) => X.S.obras[id]).filter(Boolean).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const cf = X.conflitos(w, fim);
  const cfk = new Set(cf.map((c: any) => X.presId(c.d, c.t)));
  const ts = X.list("trabalhadores").filter((t: any) => t.ativo !== false).sort((a: any, b: any) => a.nome.localeCompare(b.nome, "pt"));
  const pd = X.sum(pls, (p: any) => (p.trabalhadores || []).length);
  const Th = () => <>{dias.map((d) => <th key={d} className={cx(d === hoje && "hoje")}>{X.DIAS[X.wd(d)]} {X.fdm(d)}</th>)}</>;

  const Bloco = ({ p }: { p: any }) => {
    const eq = X.S.equipas[p.equipaId];
    const vivos = (p.trabalhadores || []).filter((id: string) => X.S.trabalhadores[id]);
    const warn = (p.trabalhadores || []).some((t: string) => cfk.has(X.presId(p.data, t)));
    const nome = eq ? eq.nome : vivos.length === 1 ? (X.S.trabalhadores[vivos[0]] || {}).nome || "1 pessoa" : "Sem equipa";
    // Conflito: um ícone destacado; o detalhe aparece ao passar o rato e ao abrir o bloco.
    const cfTxt = warn ? cf.filter((c: any) => c.d === p.data && (p.trabalhadores || []).includes(c.t)).map((c: any) => ((X.S.trabalhadores[c.t] || {}).nome || "?") + " também em " + c.ps.filter((x: any) => x.id !== p.id).map((x: any) => (X.S.obras[x.obraId] || {}).codigo || "?").join(", ")).join("; ") : "";
    const inner = (
      <>
        {warn ? <span className="plc-cf" role="img" title={cfTxt} aria-label={"Conflito: " + cfTxt}>!</span> : null}
        <strong title={p.tarefa ? nome + " · " + p.tarefa : nome}>{nome}</strong>
        <span className="plc-h"><span className="nw">{p.entrada || ""}–{p.saida || ""}</span> · {vivos.length} {vivos.length === 1 ? "pessoa" : "pessoas"}</span>
        {p.tarefa ? <span className="muted plc-t">{p.tarefa}</span> : null}
      </>
    );
    const st = { borderLeftColor: (eq && eq.cor) || "#6B7280" };
    return ed
      ? <button type="button" className="plc" data-act="editPlano" data-id={p.id} style={st}>{inner}</button>
      : <div className="plc" style={st}>{inner}</div>;
  };

  return (
    <div className="wrap">
      <Head eyebrow="Pessoas" title="Planeamento semanal">
        <button type="button" className="btn" data-act="semana" data-n="-7">‹ Anterior</button>
        <button type="button" className="btn" data-act="semana" data-n="0">Esta semana</button>
        <button type="button" className="btn" data-act="semana" data-n="7">Seguinte ›</button>
        {ed ? (
          <>
            <button type="button" className="btn" data-act="copiarSemana">Copiar semana anterior</button>
            <button type="button" className="btn primary" data-act="newPlano" data-d={dias.includes(hoje) ? hoje : w} data-ob="">+ Planear</button>
          </>
        ) : null}
      </Head>
      <div className="kpis">
        <Kpi l="Semana" v={X.fdm(w) + " a " + X.fdate(fim)} s={pls.length + (pls.length === 1 ? " planeamento" : " planeamentos")} cls="hl" />
        <Kpi l="Pessoas-dia planeadas" v={String(pd)} s={obs.length + (obs.length === 1 ? " obra" : " obras")} />
        {vc ? <Kpi l="Custo previsto" v={X.eur(X.sum(pls, X.planCusto))} s="mão de obra planeada" /> : null}
        <Kpi l="Conflitos" v={String(cf.length)} s={cf.length ? "pessoas em duas obras no mesmo dia" : "sem sobreposições"} cls={cf.length ? "bad" : "ok"} />
      </div>
      {cf.length ? (
        <div className="note">
          {cf.map((c: any, i: number) => (
            <span key={i}>
              <strong>{(X.S.trabalhadores[c.t] || {}).nome || "?"}</strong> está planeado em {c.ps.map((p: any) => (X.S.obras[p.obraId] || {}).codigo || "?").join(" e ")} no dia {X.DIAS[X.wd(c.d)].toLowerCase()} {X.fdm(c.d)}.{" "}
            </span>
          ))}
        </div>
      ) : null}
      <div className="card">
        <div className="ch"><h3>Equipas por obra</h3>{ed ? <span className="muted">Clique num bloco para alterar.</span> : null}</div>
        {obs.length ? (
          <div className="tw">
            <table className="plg">
              <thead><tr><th>Obra</th><Th />{vc ? <th className="r">Custo previsto</th> : null}</tr></thead>
              <tbody>
                {obs.map((o: any) => {
                  const op = pls.filter((p: any) => p.obraId === o.id);
                  return (
                    <tr key={o.id}>
                      <td className="pn"><ObLabel o={o} X={X} /></td>
                      {dias.map((d) => (
                        <td key={d} className={cx(d === hoje && "hoje")}>
                          {op.filter((p: any) => p.data === d).map((p: any) => <Bloco key={p.id} p={p} />)}
                          {ed ? <button type="button" className="pla" data-act="newPlano" data-d={d} data-ob={o.id} aria-label={`Planear ${o.codigo} em ${X.fdm(d)}`}>+</button> : null}
                        </td>
                      ))}
                      {vc ? <td className="r">{X.eur(X.sum(op, X.planCusto))}</td> : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty t="Sem obras ativas" p="O planeamento faz-se para obras adjudicadas ou em curso." />}
      </div>
      <div className="card">
        <div className="ch"><h3>Onde está cada trabalhador</h3></div>
        {ts.length ? (
          <div className="tw">
            <table className="plg">
              <thead><tr><th>Trabalhador</th><Th /><th className="r">Dias</th></tr></thead>
              <tbody>
                {ts.map((t: any) => {
                  let n = 0;
                  const cells = dias.map((d) => {
                    const ps = X.planDe(d, t.id), pr = X.S.presencas[X.presId(d, t.id)];
                    if (ps.length) n++;
                    const aus = pr && pr.estado !== "presente" ? X.PRES_ST[pr.estado] : null;
                    return (
                      <td key={d} className={cx(d === hoje && "hoje")}>
                        {ps.length ? ps.map((p: any, i: number) => <span key={p.id}>{i ? <br /> : null}<span className="mono">{(X.S.obras[p.obraId] || {}).codigo || "?"}</span></span>) : <span className="muted">—</span>}
                        {ps.length > 1 ? <> <Pill t="2 obras" cls="bad" /></> : null}
                        {aus ? <><br /><Pill t={aus[0]} cls={aus[1]} /></> : null}
                      </td>
                    );
                  });
                  return (
                    <tr key={t.id}>
                      <td className="pn"><strong>{t.nome}</strong><div className="muted" style={{ fontSize: 11 }}>{t.categoria || ""}</div></td>
                      {cells}
                      <td className="r">{n}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          X.participante && !X.can("pres", 2) ? <Empty t="Sem trabalhadores" p="Ainda não há trabalhadores registados. Só o administrador da empresa os pode registar." /> : <Empty t="Sem trabalhadores" p="Registe os trabalhadores e as equipas para os poder planear."><a className="btn" href="#trabalhadores">Trabalhadores</a></Empty>
        )}
      </div>
    </div>
  );
}

// Telemóvel (construtor e administrador): a versão simplificada dos esboços; "completo" abre a de sempre.
export default function Planeamento() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  if (movel && novoMenu(X) && !emCompleto(X)) return <PlaneamentoMovel X={X} completo={() => pedirCompleto(X)} />;
  return <PlaneamentoCompleto />;
}
