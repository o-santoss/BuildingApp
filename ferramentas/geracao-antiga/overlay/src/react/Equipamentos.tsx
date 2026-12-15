import { useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { Empty, NoAccess } from "./Ui";
import { custoHora, avisosEquip, todosAvisosEquip, guardarHoras, apagarHoras, horasAcumuladas, qrSvg, r2 } from "./equip";

// Gestão de equipamentos: máquinas e ferramentas, cada uma com a sua ficha (regime próprio ou alugado,
// marca, matrícula, aquisição, vida útil, seguro, inspeção e manutenção), onde está, o custo à hora e um QR.
// As horas de máquina registadas no "Hoje" do encarregado passam logo a custo da obra.

const eur2 = (X: any, v: number | null) => (v === null || v === undefined ? "—" : X.nf(v, 2) + " €");
const nomeEq = (e: any) => e.designacao || e.codigo || "Equipamento";
export const podeVerEquip = (X: any) => X.can("obras") || X.can("pres");
const podeEditar = (X: any) => X.can("plan", 2);
const podeValores = (X: any) => X.can("custos", 2);
const verValores = (X: any) => X.can("custos") && !(X.membro && X.membro.convidado);
const ondeTxt = (X: any, e: any) => {
  const o = e.obraId && X.S.obras[e.obraId];
  const w = e.trabalhadorId && X.S.trabalhadores[e.trabalhadorId];
  return [o ? o.codigo + " · " + (o.designacao || "") : "No estaleiro / armazém", w ? "com " + w.nome : ""].filter(Boolean).join(" · ");
};

// Nota com um exemplo de como se chega ao custo à hora (pedido do Luís, 13/12/2026).
export function ExemploCusto({ alugado }: { alugado: boolean }) {
  return (
    <details className="eq-exemplo" open>
      <summary>Como se calcula (exemplo)</summary>
      {alugado ? (
        <p>Uma mini-giratória alugada a <strong>180 € por dia</strong>, a trabalhar <strong>8 horas</strong> por dia:<br />180 ÷ 8 = <strong>22,50 €/h</strong>. Se as horas por dia ficarem vazias, contam 8.</p>
      ) : (
        <p>Uma retroescavadora comprada por <strong>85 000 €</strong>, que vale <strong>20 000 €</strong> no fim de <strong>10 anos</strong>, trabalha <strong>1 200 horas por ano</strong>, com <strong>3 500 €</strong> de manutenção e <strong>1 200 €</strong> de seguro por ano:<br />
          (85 000 − 20 000) ÷ 10 = 6 500 € por ano de desgaste<br />
          6 500 + 3 500 + 1 200 = 11 200 € por ano<br />
          11 200 ÷ 1 200 h = <strong>9,33 €/h</strong></p>
      )}
      <p className="muted" style={{ margin: 0 }}>Cada hora registada numa obra entra nos custos dessa obra a este valor. Ex.: 6 horas × 9,33 € = 55,98 €.</p>
    </details>
  );
}

// ---------- formulário da ficha ----------
function Campo({ id, l, children, full }: { id: string; l: string; children: React.ReactNode; full?: boolean }) {
  return <div className={cx("fld", full && "full")}><label htmlFor={id}>{l}</label>{children}</div>;
}
export function EquipForm({ X, eq, fechar }: { X: any; eq: any; fechar: () => void }) {
  const novo = !X.S.equipamentos[eq.id];
  const [v, setV] = useState<any>({ ...eq });
  const [c, setC] = useState<any>({ id: eq.id, ...(X.S.equipcustos[eq.id] || {}) });
  const [erro, setErro] = useState("");
  const set = (k: string, x: any) => setV({ ...v, [k]: x });
  const setc = (k: string, x: any) => setC({ ...c, [k]: x });
  const val = podeValores(X);
  const calc = custoHora(v, c);
  const obras = X.list("obras").filter((o: any) => !o.arquivada && o.estado !== "cancelada").sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const trab = X.list("trabalhadores").filter((w: any) => w.ativo !== false).sort((a: any, b: any) => String(a.nome).localeCompare(String(b.nome), "pt"));
  const inp = (k: string, l: string, t = "text", extra: any = {}) => (
    <Campo id={"eq-" + k} l={l}><input id={"eq-" + k} type={t} value={v[k] ?? ""} onChange={(e) => set(k, e.target.value)} {...extra} /></Campo>
  );
  const num = (k: string, l: string, extra: any = {}) => (
    <Campo id={"eqc-" + k} l={l}><input id={"eqc-" + k} type="text" inputMode="decimal" autoComplete="off" value={c[k] ?? ""} onChange={(e) => setc(k, e.target.value)} {...extra} /></Campo>
  );
  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!String(v.designacao || "").trim()) { setErro("Escreva a designação (ex.: Retroescavadora JCB 3CX)."); return; }
    const o = { ...v, designacao: String(v.designacao).trim(), atualizado: X.nowIso() };
    if (o.tipo === "ferramenta" && !o.obraId) o.trabalhadorId = o.trabalhadorId || "";
    X.put("equipamentos", o.id, o);
    if (val) {
      const cc: any = { id: o.id };
      ["aquisicaoValor", "valorResidual", "vidaUtilAnos", "horasAno", "manutencaoAno", "seguroAno", "aluguerDia", "horasDia", "custoHora"].forEach((k) => {
        if (!X.blank(c[k])) cc[k] = r2(X.num(c[k]));
      });
      X.put("equipcustos", o.id, cc);
    }
    X.toast((novo ? "Equipamento criado: " : "Ficha guardada: ") + o.designacao + ".");
    fechar();
  };
  return (
    <div className="ov eq-modal" role="dialog" aria-modal="true" aria-label="Ficha do equipamento">
      <form className="modal wide" id="eqform" onSubmit={guardar}>
        <div className="mh"><h2>{novo ? "Novo equipamento" : nomeEq(eq)}</h2><button type="button" className="x" aria-label="Fechar" onClick={fechar}>×</button></div>
        <div className="mb">
          <div className="chips" role="radiogroup" aria-label="Tipo" style={{ marginBottom: 10 }}>
            {[["maquina", "Máquina"], ["ferramenta", "Ferramenta"]].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={v.tipo === k} className={cx("chip", v.tipo === k && "on")} onClick={() => set("tipo", k)}>{l}</button>
            ))}
            <span style={{ width: 12 }} />
            {[["proprio", "Próprio"], ["alugado", "Alugado"]].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={v.regime === k} className={cx("chip", v.regime === k && "on")} onClick={() => set("regime", k)}>{l}</button>
            ))}
          </div>
          <h4 className="fh">Identificação</h4>
          <div className="eq-grid">
            {inp("designacao", "Designação")}
            {inp("codigo", "Código interno")}
            {inp("marca", "Marca")}
            {inp("modelo", "Modelo")}
            {inp("matricula", v.tipo === "ferramenta" ? "N.º de série" : "Matrícula ou n.º de série")}
            {v.regime === "alugado" ? inp("fornecedor", "Alugado a") : inp("aquisicaoData", "Data de aquisição", "date")}
          </div>
          <h4 className="fh">Onde está</h4>
          <div className="eq-grid">
            <Campo id="eq-obraId" l="Obra">
              <select id="eq-obraId" value={v.obraId || ""} onChange={(e) => set("obraId", e.target.value)}>
                <option value="">No estaleiro / armazém</option>
                {obras.map((o: any) => <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>)}
              </select>
            </Campo>
            <Campo id="eq-trab" l={v.tipo === "ferramenta" ? "Trabalhador que a tem" : "Manobrador habitual"}>
              <select id="eq-trab" value={v.trabalhadorId || ""} onChange={(e) => set("trabalhadorId", e.target.value)}>
                <option value="">—</option>
                {trab.map((w: any) => <option key={w.id} value={w.id}>{w.nome}</option>)}
              </select>
            </Campo>
          </div>
          <h4 className="fh">Seguro, inspeção e manutenção</h4>
          <div className="eq-grid">
            {inp("seguradora", "Seguradora e apólice")}
            {inp("seguroAte", "Seguro válido até", "date")}
            {inp("inspecaoAte", "Próxima inspeção", "date")}
            {inp("manutProxData", "Próxima manutenção (data)", "date")}
            {inp("manutProxHoras", "Próxima manutenção (horas)", "number", { step: "any", min: "0", inputMode: "decimal" })}
            {inp("horimetro", "Horas no contador", "number", { step: "any", min: "0", inputMode: "decimal" })}
            {inp("horimetroData", "Contador lido em", "date")}
          </div>
          {val ? (
            <>
              <h4 className="fh">Custo à hora</h4>
              {v.regime === "alugado" ? (
                <div className="eq-grid">{num("aluguerDia", "Aluguer por dia (€)")}{num("horasDia", "Horas de trabalho por dia", { placeholder: "8" })}</div>
              ) : (
                <div className="eq-grid">
                  {num("aquisicaoValor", "Valor de aquisição (€)")}{num("valorResidual", "Valor residual (€)")}{num("vidaUtilAnos", "Vida útil (anos)")}
                  {num("horasAno", "Horas de trabalho por ano")}{num("manutencaoAno", "Manutenção por ano (€)")}{num("seguroAno", "Seguro por ano (€)")}
                </div>
              )}
              <ExemploCusto alugado={v.regime === "alugado"} />
              <div className="eq-calc" aria-live="polite">
                {calc.calculado !== null ? (
                  <span>Calculado: <strong data-k="calc">{X.nf(calc.calculado, 2)} €/h</strong>{v.regime === "alugado" ? "" : " = (aquisição − residual) ÷ vida útil + manutenção + seguro, a dividir pelas horas por ano"}</span>
                ) : (
                  <span className="muted">Para calcular sozinho falta: {calc.falta.join(", ")}.</span>
                )}
              </div>
              <div className="eq-grid">
                {num("custoHora", "Custo à hora usado (€/h)", { placeholder: calc.calculado !== null ? X.nf(calc.calculado, 2) : "" })}
              </div>
              <p className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>Deixe vazio para usar o valor calculado. Se escrever um valor, é esse que passa para as obras. As horas já registadas mantêm o custo com que foram registadas.</p>
            </>
          ) : null}
          <Campo id="eq-notas" l="Notas" full><textarea id="eq-notas" rows={2} value={v.notas || ""} onChange={(e) => set("notas", e.target.value)} /></Campo>
          {erro ? <div className="merr" role="alert">{erro}</div> : null}
        </div>
        <div className="mf">
          {!novo ? <button type="button" className="btn" onClick={() => { X.put("equipamentos", eq.id, { ...eq, ativo: eq.ativo === false }); X.toast(eq.ativo === false ? "Equipamento reativado." : "Equipamento retirado de serviço."); fechar(); }}>{eq.ativo === false ? "Voltar a pôr em serviço" : "Retirar de serviço"}</button> : null}
          <span className="sp"></span>
          <button type="button" className="btn" onClick={fechar}>Cancelar</button>
          <button type="submit" className="btn primary">Guardar</button>
        </div>
      </form>
    </div>
  );
}

// ---------- lista ----------
export default function Equipamentos() {
  useLegacy();
  const X = L();
  const [filtro, setFiltro] = useState("todos");
  const [aberto, setAberto] = useState<any>(null);
  if (!podeVerEquip(X) || X.perfil === "encarregado") return <NoAccess X={X} />;
  const fin = verValores(X);
  const todos = X.list("equipamentos").sort((a: any, b: any) => String(nomeEq(a)).localeCompare(String(nomeEq(b)), "pt"));
  const lista = todos.filter((e: any) => (filtro === "todos" ? e.ativo !== false : filtro === "parados" ? e.ativo === false : e.ativo !== false && (e.tipo || "maquina") === filtro));
  const avisos = todosAvisosEquip(X);
  const novo = () => setAberto({ id: X.uid(), tipo: "maquina", regime: "proprio", ativo: true, criado: X.nowIso() });
  return (
    <div className="wrap equip">
      <div className="phead">
        <div><div className="eyebrow">Equipas</div><h1>Equipamentos</h1></div>
        {podeEditar(X) ? <div className="actions"><button type="button" className="btn primary" onClick={novo}>Novo equipamento</button></div> : null}
      </div>
      {avisos.length ? (
        <section className="atencao-card" aria-label="Avisos de equipamento">
          <span className="eyebrow">Seguro, inspeção e manutenção</span>
          <strong>{avisos.length} {avisos.length === 1 ? "aviso" : "avisos"}</strong>
          <div className="rs-itens">{avisos.slice(0, 5).map((a, i) => <div key={i}><a href={"#equip-" + a.eqId} style={{ color: "#fff" }}>{a.nome}</a>: {a.txt}</div>)}</div>
        </section>
      ) : null}
      <div className="chips" role="group" aria-label="Filtrar">
        {[["todos", "Todos"], ["maquina", "Máquinas"], ["ferramenta", "Ferramentas"], ["parados", "Fora de serviço"]].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={filtro === k} className={cx("chip", filtro === k && "on")} onClick={() => setFiltro(k)}>{l}</button>
        ))}
      </div>
      {!lista.length ? (
        <div className="card"><Empty t={todos.length ? "Nenhum equipamento com este filtro" : "Ainda não há equipamentos"} p="Crie a ficha de cada máquina e ferramenta: regime, seguro, inspeção, manutenção e custo à hora.">{podeEditar(X) ? <button type="button" className="btn primary" onClick={novo}>Novo equipamento</button> : null}</Empty></div>
      ) : (
        <div className="card">
          {lista.map((e: any) => {
            const c = custoHora(e, X.S.equipcustos[e.id]);
            const av = avisosEquip(X, e);
            return (
              <a key={e.id} className="eq-linha" href={"#equip-" + e.id} data-eq={e.id}>
                <div className="eq-l1"><strong>{nomeEq(e)}</strong>{fin ? <span className="eq-ch">{c.valor !== null ? X.nf(c.valor, 2) + " €/h" : "sem custo"}</span> : null}</div>
                <div className="muted">{[e.tipo === "ferramenta" ? "Ferramenta" : "Máquina", e.regime === "alugado" ? "Alugado" : "Próprio", e.marca, e.matricula].filter(Boolean).join(" · ")}</div>
                <div className="muted">{ondeTxt(X, e)}</div>
                {av.length ? <div className="eq-avisos">{av.map((a, i) => <span key={i} className="pill warn">{a.txt}</span>)}</div> : null}
              </a>
            );
          })}
        </div>
      )}
      {aberto ? <EquipForm X={X} eq={aberto} fechar={() => setAberto(null)} /> : null}
    </div>
  );
}

// ---------- ficha (abre também pelo QR da máquina) ----------
export function EquipFicha({ id }: { id: string }) {
  useLegacy();
  const X = L();
  const [edit, setEdit] = useState(false);
  const [horas, setHoras] = useState("");
  const eq = X.S.equipamentos[id];
  if (!podeVerEquip(X)) return <NoAccess X={X} />;
  if (!eq) return <div className="wrap"><Empty t="Equipamento não encontrado" p="Esta ficha já não existe ou o QR é de outra empresa."><a className="btn" href="#equipamentos">Ver equipamentos</a></Empty></div>;
  const fin = verValores(X);
  const c = custoHora(eq, X.S.equipcustos[id]);
  const av = avisosEquip(X, eq);
  const hs = X.list("equiphoras").filter((h: any) => h.equipamentoId === id).sort((a: any, b: any) => String(b.data).localeCompare(String(a.data)));
  const url = location.origin + location.pathname + "#equip-" + id;
  const hj = X.today();
  const obra = eq.obraId && X.S.obras[eq.obraId];
  const regId = id + "_" + (eq.obraId || "") + "_" + hj;
  const jaHoje = X.S.equiphoras[regId];
  const podeRegistar = !!obra && X.can("pres", 2) && (eq.tipo || "maquina") === "maquina";
  const registar = () => {
    const h = X.num(horas);
    if (!(h > 0) || h > 24) { X.toast("Escreva as horas de hoje (entre 0 e 24)."); return; }
    guardarHoras(X, { id: regId, equipamentoId: id, obraId: eq.obraId, data: hj, horas: h, registadoPor: (X.membro && X.membro.nome) || (X.PERFIS[X.perfil] || {}).nome || "", em: X.nowIso() });
    setHoras("");
    X.toast(`${X.nf(h, 1)} h de ${nomeEq(eq)} registadas em ${obra.codigo}.`);
  };
  const imprimir = () => {
    const w = window.open("", "_blank");
    if (!w) { X.toast("O browser bloqueou a janela de impressão."); return; }
    w.document.write(`<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><title>QR · ${nomeEq(eq)}</title><style>body{font-family:Inter,Arial,sans-serif;margin:0;display:flex;justify-content:center}.et{border:1px dashed #999;padding:12px;margin:16px;text-align:center;width:70mm}.et svg{width:52mm;height:52mm}h1{font-size:14pt;margin:6px 0 2px}p{margin:0;font-size:10pt}</style></head><body><div class="et">${qrSvg(url, 4)}<h1>${nomeEq(eq).replace(/</g, "&lt;")}</h1><p>${[eq.codigo, eq.matricula].filter(Boolean).join(" · ").replace(/</g, "&lt;")}</p></div><script>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  };
  return (
    <div className="wrap equip">
      <div className="phead">
        <div><div className="eyebrow">{eq.tipo === "ferramenta" ? "Ferramenta" : "Máquina"} · {eq.regime === "alugado" ? "Alugado" : "Próprio"}{eq.ativo === false ? " · fora de serviço" : ""}</div><h1>{nomeEq(eq)}</h1></div>
        <div className="actions">
          {X.perfil !== "encarregado" ? <a className="btn" href="#equipamentos">Todos os equipamentos</a> : null}
          {podeEditar(X) ? <button type="button" className="btn primary" onClick={() => setEdit(true)}>Editar ficha</button> : null}
        </div>
      </div>
      {av.length ? (
        <section className="atencao-card" aria-label="Avisos">
          <span className="eyebrow">Precisa de atenção</span>
          <div className="rs-itens">{av.map((a, i) => <div key={i}>{a.txt}</div>)}</div>
          {podeEditar(X) ? <button type="button" className="btn" onClick={() => setEdit(true)}>Atualizar datas</button> : null}
        </section>
      ) : null}
      {podeRegistar ? (
        <section className="card">
          <div className="ch"><h3>Horas de hoje em {obra.codigo}</h3>{jaHoje ? <span className="pill ok">{X.nf(jaHoje.horas, 1)} h registadas</span> : null}</div>
          <div className="cb eq-horas">
            <input type="number" step="0.5" min="0" max="24" inputMode="decimal" aria-label="Horas de hoje" placeholder={jaHoje ? String(jaHoje.horas) : "Horas"} value={horas} onChange={(e) => setHoras(e.target.value)} />
            <button type="button" className="btn primary big" onClick={registar}>{jaHoje ? "Corrigir horas" : "Registar horas"}</button>
          </div>
        </section>
      ) : null}
      <div className="eq-cols">
        <section className="card">
          <div className="ch"><h3>Ficha</h3></div>
          <dl className="eq-dl">
            {[
              ["Marca e modelo", [eq.marca, eq.modelo].filter(Boolean).join(" ")],
              [eq.tipo === "ferramenta" ? "N.º de série" : "Matrícula", eq.matricula],
              [eq.regime === "alugado" ? "Alugado a" : "Aquisição", eq.regime === "alugado" ? eq.fornecedor : eq.aquisicaoData ? X.fdate(eq.aquisicaoData) : ""],
              ["Onde está", ondeTxt(X, eq)],
              ["Seguro", [eq.seguradora, eq.seguroAte ? "até " + X.fdate(eq.seguroAte) : ""].filter(Boolean).join(" · ")],
              ["Inspeção", eq.inspecaoAte ? X.fdate(eq.inspecaoAte) : ""],
              ["Manutenção", [eq.manutProxData ? X.fdate(eq.manutProxData) : "", eq.manutProxHoras ? "às " + X.nf(eq.manutProxHoras, 0) + " h" : ""].filter(Boolean).join(" ou ")],
              ["Horas de trabalho", X.nf(horasAcumuladas(X, eq), 1) + " h"],
            ].map(([k, val]) => <div key={k as string}><dt>{k}</dt><dd>{val || "—"}</dd></div>)}
          </dl>
        </section>
        <section className="card eq-qr">
          <div className="ch"><h3>QR da máquina</h3></div>
          <div className="cb">
            <div className="eq-qr-img" role="img" aria-label={"Código QR de " + nomeEq(eq)} dangerouslySetInnerHTML={{ __html: qrSvg(url, 4) }} />
            <p className="muted" style={{ fontSize: 12.5 }}>Cole na máquina. Lido com o telemóvel, abre esta ficha para registar as horas do dia.</p>
            <button type="button" className="btn" onClick={imprimir}>Imprimir etiqueta</button>
          </div>
        </section>
      </div>
      {fin ? (
        <section className="card">
          <div className="ch"><h3>Custo à hora</h3><strong className="eq-ch-big" data-k="custo-hora">{c.valor !== null ? X.nf(c.valor, 2) + " €/h" : "—"}</strong></div>
          <div className="cb">
            {c.linhas.length ? <table className="eq-tab"><tbody>{c.linhas.map(([k, x]) => <tr key={k}><td>{k}</td><td className="r">{k.startsWith("Horas") ? X.nf(x, 0) : eur2(X, x)}</td></tr>)}</tbody></table> : null}
            <p className="muted" style={{ fontSize: 12.5, marginBottom: 0 }}>
              {c.manual ? `Valor escrito à mão${c.calculado !== null ? " (o cálculo dá " + X.nf(c.calculado, 2) + " €/h)" : ""}.` : c.calculado !== null ? "Calculado sozinho a partir da ficha." : "Falta " + c.falta.join(", ") + " para calcular."}
            </p>
          </div>
        </section>
      ) : null}
      <section className="card">
        <div className="ch"><h3>Horas registadas</h3><span className="muted">{X.nf(hs.reduce((s: number, h: any) => s + X.num(h.horas), 0), 1)} h{fin ? " · " + eur2(X, r2(hs.reduce((s: number, h: any) => s + X.num((X.S.custos["eqh-" + h.id] || {}).valor), 0))) : ""}</span></div>
        {hs.length ? (
          <div className="tw"><table>
            <thead><tr><th>Dia</th><th>Obra</th><th className="r">Horas</th>{fin ? <th className="r">Custo</th> : null}<th>Registou</th>{podeEditar(X) ? <th></th> : null}</tr></thead>
            <tbody>{hs.slice(0, 60).map((h: any) => {
              const o = X.S.obras[h.obraId];
              return (
                <tr key={h.id}>
                  <td>{X.fdate(h.data)}</td><td>{o ? o.codigo : "—"}</td><td className="r">{X.nf(h.horas, 1)}</td>
                  {fin ? <td className="r">{eur2(X, (X.S.custos["eqh-" + h.id] || {}).valor ?? null)}</td> : null}
                  <td className="muted">{h.registadoPor || ""}</td>
                  {podeEditar(X) ? <td className="r"><button type="button" className="btn sm" onClick={() => { apagarHoras(X, h.id); X.toast("Registo de horas apagado."); }}>Apagar</button></td> : null}
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <div className="cb muted">Ainda sem horas registadas.</div>}
      </section>
      {edit ? <EquipForm X={X} eq={eq} fechar={() => setEdit(false)} /> : null}
    </div>
  );
}

// ---------- separador "Equipamento" da obra ----------
export function EquipObra({ X, ob }: { X: any; ob: any }) {
  const fin = verValores(X);
  const eqs = X.list("equipamentos").filter((e: any) => e.obraId === ob.id && e.ativo !== false);
  const maq = eqs.filter((e: any) => (e.tipo || "maquina") === "maquina");
  const fer = eqs.filter((e: any) => e.tipo === "ferramenta");
  const hs = X.list("equiphoras").filter((h: any) => h.obraId === ob.id);
  const hDe = (id: string) => hs.filter((h: any) => h.equipamentoId === id).reduce((s: number, h: any) => s + X.num(h.horas), 0);
  const custoDe = (id: string) => hs.filter((h: any) => !id || h.equipamentoId === id).reduce((s: number, h: any) => s + X.num((X.S.custos["eqh-" + h.id] || {}).valor), 0);
  const porTrab: Record<string, any[]> = {};
  fer.forEach((f: any) => { const k = f.trabalhadorId || ""; (porTrab[k] = porTrab[k] || []).push(f); });
  return (
    <div className="eq-obra">
      <section className="card">
        <div className="ch"><h3>Máquinas em obra</h3><span className="muted">{X.nf(hs.reduce((s: number, h: any) => s + X.num(h.horas), 0), 1)} h registadas{fin ? " · " + eur2(X, r2(custoDe(""))) + " em custos da obra" : ""}</span></div>
        {maq.length ? (
          <div className="tw"><table>
            <thead><tr><th>Máquina</th><th>Regime</th><th className="r">Horas nesta obra</th>{fin ? <><th className="r">€/h</th><th className="r">Custo</th></> : null}</tr></thead>
            <tbody>{maq.map((e: any) => {
              const c = custoHora(e, X.S.equipcustos[e.id]);
              return <tr key={e.id}><td><a href={"#equip-" + e.id}>{nomeEq(e)}</a><div className="muted" style={{ fontSize: 12 }}>{[e.marca, e.matricula].filter(Boolean).join(" · ")}</div></td><td>{e.regime === "alugado" ? "Alugado" : "Próprio"}</td><td className="r">{X.nf(hDe(e.id), 1)}</td>{fin ? <><td className="r">{c.valor !== null ? X.nf(c.valor, 2) : "—"}</td><td className="r">{eur2(X, r2(custoDe(e.id)))}</td></> : null}</tr>;
            })}</tbody>
          </table></div>
        ) : <div className="cb muted">Nenhuma máquina nesta obra. Escolha a obra na ficha de cada máquina.</div>}
      </section>
      <section className="card">
        <div className="ch"><h3>Ferramentas por trabalhador</h3></div>
        {fer.length ? (
          <div>{Object.entries(porTrab).map(([t, fs]) => (
            <div key={t} className="eq-trab">
              <strong>{t && X.S.trabalhadores[t] ? X.S.trabalhadores[t].nome : "Sem trabalhador atribuído"}</strong>
              <div>{fs.map((f: any) => <a key={f.id} className="chip" href={"#equip-" + f.id}>{nomeEq(f)}</a>)}</div>
            </div>
          ))}</div>
        ) : <div className="cb muted">Nenhuma ferramenta atribuída nesta obra.</div>}
      </section>
    </div>
  );
}

// ---------- "Hoje" do encarregado: horas das máquinas em obra ----------
export function EquipHoje({ X, ob, dia, ed }: { X: any; ob: any; dia: string; ed: boolean }) {
  const maq = X.list("equipamentos").filter((e: any) => e.obraId === ob.id && e.ativo !== false && (e.tipo || "maquina") === "maquina");
  const [val, setVal] = useState<Record<string, string>>({});
  if (!maq.length) return null;
  const nome = (X.membro && X.membro.nome) || (X.PERFIS[X.perfil] || {}).nome || "";
  const guardar = (e: any) => {
    const id = e.id + "_" + ob.id + "_" + dia;
    const raw = val[e.id];
    if (raw === undefined) return;
    const h = X.num(raw);
    if (h < 0 || h > 24) { X.toast("As horas de um dia vão de 0 a 24."); return; }
    guardarHoras(X, { id, equipamentoId: e.id, obraId: ob.id, data: dia, horas: h, registadoPor: nome, em: X.nowIso() });
    setVal({ ...val, [e.id]: undefined as any });
    X.toast(h > 0 ? `${X.nf(h, 1)} h de ${nomeEq(e)} registadas.` : `Horas de ${nomeEq(e)} apagadas.`);
  };
  return (
    <section className="card eq-hoje">
      <div className="ch"><h3>Máquinas em obra</h3></div>
      <ul className="hoje-lista">
        {maq.map((e: any) => {
          const reg = X.S.equiphoras[e.id + "_" + ob.id + "_" + dia];
          return (
            <li key={e.id} className="hoje-maq" data-eq={e.id}>
              <div className="hp-nome"><strong>{nomeEq(e)}</strong><span className="muted">{reg ? X.nf(reg.horas, 1) + " h registadas" : "sem horas neste dia"}</span></div>
              {ed ? (
                <div className="hp-acoes">
                  <input type="number" step="0.5" min="0" max="24" inputMode="decimal" aria-label={"Horas de " + nomeEq(e)} placeholder="h" value={val[e.id] ?? ""} onChange={(ev) => setVal({ ...val, [e.id]: ev.target.value })} style={{ width: 90, fontSize: 16, padding: 8 }} />
                  <button type="button" className="btn primary big" disabled={val[e.id] === undefined || val[e.id] === ""} onClick={() => guardar(e)}>Guardar</button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
