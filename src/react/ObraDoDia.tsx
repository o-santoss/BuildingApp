import { abrirDesenho } from "./carimboDesenho";
import { filtroObra, setFiltroObra, useSeguirFiltro } from "./filtro";
import { useEffect, useRef, useState } from "react";
import { convidado, L, useLegacy, cx } from "./bridge";
import { EquipHoje } from "./Equipamentos";

// Ecrã do encarregado, pensado para o telemóvel: quem está em obra hoje,
// fotografias do dia, diário e desenhos para obra.
const METEO = ["Sol", "Nublado", "Chuva", "Vento", "Frio"];
const agora = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};

// "so": no telemóvel, os botões Fotos e Diário abrem só essa parte do dia.
// Diário de uma obra num ficheiro que o Excel abre (para passar ao livro de obra).
function exportarDiario(X: any, ob: any) {
  const ds = X.list("diario").filter((d: any) => d.obraId === ob.id).sort((a: any, b: any) => String(a.data).localeCompare(String(b.data)));
  if (!ds.length) { X.toast("Esta obra ainda não tem registos no diário."); return; }
  const c = (v: any) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const linhas = [["Data", "Tempo", "Registo", "Escrito por"].map(c).join(";")].concat(ds.map((d: any) => [X.fdate(d.data), d.meteo || "", d.texto || "", d.autor || d.por || ""].map(c).join(";")));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = "diario-" + String(ob.codigo || ob.id) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function ObraDoDia({ so }: { so?: "fotos" | "diario" }) {
  useLegacy();
  const X = L();
  const [dia, setDia] = useState<string>(X.today());
  const [obraSel, setObraSel] = useState<string>(filtroObra);
  useSeguirFiltro((id) => { if (id) setObraSel(id); });
  const [zona, setZona] = useState("");
  const [aCarregar, setACarregar] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const obras = X.list("obras")
    .filter((o: any) => (!o.arquivada && ["em-curso", "adjudicada"].includes(o.estado)) || o.id === obraSel)
    .sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo)));
  const planos = X.planosDia(dia);
  const comPlano = obras.find((o: any) => planos.some((p: any) => p.obraId === o.id));
  const ob = obras.find((o: any) => o.id === obraSel) || comPlano || obras[0];

  // Diário
  const dId = (ob ? ob.id : "") + "_" + dia;
  const diario = X.S.diario[dId] || null;
  const [texto, setTexto] = useState("");
  const [meteo, setMeteo] = useState("");
  // "Todos presentes, com exceções": lista de quem faltou, antes de confirmar
  const [faltas, setFaltas] = useState<string[] | null>(null);
  useEffect(() => setFaltas(null), [dia, obraSel]);
  useEffect(() => {
    setTexto(diario ? diario.texto || "" : "");
    setMeteo(diario ? diario.meteo || "" : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dId]);
  // Diário e Fotos seguem a ficha de acesso da pessoa nesta obra (auditoria de 19/12/2026)
  const colSo = so === "diario" ? "diario" : so === "fotos" ? "fotos" : "";
  const pfVer = colSo && X.podeCol ? X.podeCol(colSo, false) : null, pfEsc = colSo && X.podeCol ? X.podeCol(colSo, true) : null;
  if (pfVer === null ? !X.can("pres") : !pfVer)
    return (
      <div className="wrap hoje">
        <div className="empty"><h3>Sem acesso</h3><p>Este perfil não tem acesso à obra do dia.</p></div>
      </div>
    );
  if (!ob)
    return (
      <div className="wrap hoje">
        <h1>{so === "fotos" ? "Fotos" : so === "diario" ? "Diário" : "Obra do dia"}</h1>
        <div className="card"><div className="cb muted">Não há obras em curso.</div></div>
      </div>
    );

  const ed = pfEsc === null ? X.can("pres", 2) : !!pfEsc;
  // Equipa: planeados para esta obra neste dia, mais quem já tem presença registada aqui.
  const ids: string[] = [];
  planos.filter((p: any) => p.obraId === ob.id).forEach((p: any) => (p.trabalhadores || []).forEach((t: string) => X.S.trabalhadores[t] && !ids.includes(t) && ids.push(t)));
  X.list("presencas").filter((p: any) => p.data === dia && p.obraId === ob.id && !ids.includes(p.trabalhadorId)).forEach((p: any) => ids.push(p.trabalhadorId));
  const planoDe = (t: string) => planos.find((p: any) => p.obraId === ob.id && (p.trabalhadores || []).includes(t));
  const presOf = (t: string) => X.S.presencas[X.presId(dia, t)];
  const outraObra = (t: string) => {
    const p = presOf(t);
    return p && (p.obraId || "") !== ob.id;
  };
  const presentes = ids.filter((t) => presOf(t) && presOf(t).estado === "presente" && !outraObra(t)).length;

  const marcar = (t: string, estado: string) => {
    const id = X.presId(dia, t),
      p = X.S.presencas[id],
      pl = planoDe(t);
    if (p && p.lancado) { X.toast("Esta presença já foi lançada nos custos e não se altera aqui."); return; }
    const base = p || { id, data: dia, trabalhadorId: t, obraId: ob.id, pausa: X.num(pl && pl.pausa) || 60 };
    const o = { ...base, obraId: ob.id, estado };
    if (estado === "presente" && !o.entrada) o.entrada = dia === X.today() ? agora() : (pl && pl.entrada) || "08:00";
    X.put("presencas", id, o);
    X.render();
  };
  const hora = (t: string, k: "entrada" | "saida", v: string) => {
    const id = X.presId(dia, t),
      p = X.S.presencas[id];
    if (!p || p.lancado) return;
    X.put("presencas", id, { ...p, [k]: v });
    X.render();
  };
  const porMarcar = ids.filter((t) => !presOf(t));
  const confirmarTodos = () => {
    const f = faltas || [];
    porMarcar.forEach((t) => marcar(t, f.includes(t) ? "falta" : "presente"));
    const np = porMarcar.length - f.filter((t) => porMarcar.includes(t)).length;
    X.toast(`${np} presente(s)` + (f.length ? ` e ${f.length} falta(s) registadas.` : " registados."));
    setFaltas(null);
  };
  const trocaFalta = (t: string) => setFaltas((f) => (f || []).includes(t) ? (f || []).filter((x) => x !== t) : [...(f || []), t]);
  const juntar = (t: string) => {
    if (t) marcar(t, "presente");
  };
  const livres = X.list("trabalhadores")
    .filter((w: any) => w.ativo !== false && !ids.includes(w.id) && !presOf(w.id))
    .sort((a: any, b: any) => String(a.nome).localeCompare(String(b.nome), "pt"));

  // Fotografias do dia
  const fotos = X.fotosOb(ob).filter((f: any) => f.data === dia);
  const enviarFotos = async (fs: FileList | null) => {
    const arr = Array.from(fs || []);
    if (!arr.length) return;
    setACarregar(arr.length);
    for (const f of arr) {
      try {
        const a = await X.storeFile(f);
        const id = X.uid();
        X.put("fotos", id, { id, obraId: ob.id, data: dia, zona: zona.trim(), legenda: "", visivel: false, anexo: a, autor: (X.eu && X.eu.email) || "" });
      } catch (e) {
        X.toast(X.anexoErr(e));
      }
      setACarregar((n) => n - 1);
    }
    X.render();
    X.toast(arr.length + " fotografia(s) guardadas. A equipa escolhe depois quais o cliente vê.");
  };

  const guardarDiario = () => {
    X.put("diario", dId, { id: dId, obraId: ob.id, data: dia, texto: texto.trim(), meteo, pessoal: presentes, autor: (X.eu && X.eu.email) || X.perfil || "", atualizado: X.nowIso() });
    X.render();
    X.toast("Diário do dia guardado.");
  };

  const desenhos = X.byOb("desenhos", ob).filter((d: any) => d.estado === "aprovado").sort((a: any, b: any) => String(a.numero).localeCompare(String(b.numero), "pt", { numeric: true }));
  const fdia = dia === X.today() ? "Hoje" : X.fdate(dia);

  return (
    <div className="wrap hoje">
      {X.mode === "cloud" && X.filaN ? (
        <div className="note hoje-rede" role="status">
          <strong>Sem rede:</strong> {X.filaN} registo(s) guardados neste aparelho. São enviados sozinhos quando a rede voltar.{" "}
          <button type="button" className="btn sm" onClick={() => X.filaEnviar()}>Tentar agora</button>
        </div>
      ) : null}
      {so === "diario" ? (
        <div className="note diario-nota">
          <span>O Diário ajuda no dia a dia, mas não substitui o livro de obra que a lei exige. Pode exportar o que escreveu aqui para o passar ao livro de obra.</span>
          <button type="button" className="btn sm" onClick={() => exportarDiario(X, ob)}>Exportar o diário desta obra</button>
        </div>
      ) : null}
      <div className="hoje-top">
        <h1>{so === "fotos" ? "Fotos" : so === "diario" ? "Diário" : "Obra do dia"}</h1>
        <div className="hoje-dia">
          <button type="button" className="btn big" aria-label="Dia anterior" onClick={() => setDia(X.addDays(dia, -1))}>‹</button>
          <strong>{fdia}</strong>
          <button type="button" className="btn big" aria-label="Dia seguinte" onClick={() => setDia(X.addDays(dia, 1))}>›</button>
        </div>
        <select aria-label="Obra" value={ob.id} onChange={(e) => { setObraSel(e.target.value); setFiltroObra(e.target.value, false); }} className="hoje-obra">
          {obras.map((o: any) => (
            <option key={o.id} value={o.id}>{o.codigo} · {o.designacao}</option>
          ))}
        </select>
      </div>

      {convidado(X) || so ? null : <section className="card">
        <div className="ch">
          <h3>Equipa em obra · {presentes} de {ids.length}</h3>
          {ed && porMarcar.length && !faltas ? <button type="button" className="btn primary" onClick={() => setFaltas([])}>Todos presentes…</button> : null}
        </div>
        {faltas ? (
          <div className="cb hoje-todos" role="group" aria-label="Todos presentes, com exceções">
            <p style={{ margin: "0 0 8px" }}><strong>Todos presentes, exceto:</strong> toque em quem faltou.</p>
            <div className="hoje-excecoes">
              {porMarcar.map((t) => {
                const w = X.S.trabalhadores[t] || { nome: "(trabalhador removido)" };
                const f = faltas.includes(t);
                return (
                  <button key={t} type="button" aria-pressed={f} className={cx("chip big", f && "on falta")} onClick={() => trocaFalta(t)}>
                    {f ? "Faltou: " : ""}{w.nome}
                  </button>
                );
              })}
            </div>
            <div className="pacts">
              <button type="button" className="btn primary big" data-k="confirmar-todos" onClick={confirmarTodos}>
                Confirmar: {porMarcar.length - faltas.length} presente(s){faltas.length ? `, ${faltas.length} falta(s)` : ""}
              </button>
              <button type="button" className="btn big" onClick={() => setFaltas(null)}>Cancelar</button>
            </div>
          </div>
        ) : null}
        {ids.length ? (
          <ul className="hoje-lista">
            {ids.map((t) => {
              const w = X.S.trabalhadores[t] || { nome: "(trabalhador removido)" };
              const p = presOf(t);
              const outra = outraObra(t);
              const pl = planoDe(t);
              return (
                <li key={t} className={cx("hoje-pessoa", p && !outra && "st-" + p.estado)}>
                  <div className="hp-nome">
                    <strong>{w.nome}</strong>
                    <span className="muted">{pl ? `planeado ${pl.entrada || ""}–${pl.saida || ""}` : "não planeado"}</span>
                  </div>
                  {outra ? (
                    <span className="muted">Registado noutra obra</span>
                  ) : (
                    <>
                      <div className="hp-acoes" role="group" aria-label={"Presença de " + w.nome}>
                        <button type="button" disabled={!ed} className={cx("btn big", p && p.estado === "presente" && "primary")} onClick={() => marcar(t, "presente")}>Presente</button>
                        <button type="button" disabled={!ed} className={cx("btn big", p && p.estado === "falta" && "danger")} onClick={() => marcar(t, "falta")}>Faltou</button>
                      </div>
                      {p && p.estado === "presente" ? (
                        <div className="hp-horas">
                          <label>Entrada <input type="time" disabled={!ed} value={p.entrada || ""} onChange={(e) => hora(t, "entrada", e.target.value)} /></label>
                          <label>Saída <input type="time" disabled={!ed} value={p.saida || ""} onChange={(e) => hora(t, "saida", e.target.value)} /></label>
                          {ed && !p.saida && dia === X.today() ? <button type="button" className="btn" onClick={() => hora(t, "saida", agora())}>Saiu agora</button> : null}
                        </div>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="cb muted">Ninguém planeado para esta obra neste dia.</div>
        )}
        {ed && livres.length ? (
          <div className="cb hp-juntar">
            <select aria-label="Juntar trabalhador" defaultValue="" onChange={(e) => { juntar(e.target.value); e.target.value = ""; }}>
              <option value="">+ Juntar alguém que não estava planeado</option>
              {livres.map((w: any) => (
                <option key={w.id} value={w.id}>{w.nome}</option>
              ))}
            </select>
          </div>
        ) : null}
      </section>}

      {so || convidado(X) ? null : <EquipHoje key={ob.id + dia} X={X} ob={ob} dia={dia} ed={X.can("pres", 2)} />}

      {so === "diario" ? null : <section className="card">
        <div className="ch"><h3>Fotografias de {fdia.toLowerCase()}</h3></div>
        <div className="cb">
          <div className="hoje-foto">
            <input type="text" placeholder="Zona ou divisão (opcional)" aria-label="Zona ou divisão" value={zona} onChange={(e) => setZona(e.target.value)} />
            <button type="button" className="btn primary big" onClick={() => fileRef.current && fileRef.current.click()}>Tirar ou escolher fotografias</button>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { enviarFotos(e.target.files); e.target.value = ""; }} />
          </div>
          {aCarregar > 0 ? <p className="muted">A carregar {aCarregar} fotografia(s)…</p> : null}
          {fotos.length ? (
            <div className="pfotos" style={{ marginTop: 10 }}>
              {fotos.map((f: any) => {
                const u = X.isImg(f.anexo) ? X.axUrl(f.anexo) : "";
                return (
                  <button key={f.id} type="button" className="pf" onClick={() => X.openAnexo(f.anexo)}>
                    {u ? <img src={u} alt={f.legenda || "Fotografia da obra"} style={{ width: "100%", height: 110, objectFit: "cover", borderRadius: 5 }} /> : <div className="pf-vazio">{f.anexo && f.anexo.nome}</div>}
                    <span>{f.zona || "sem zona"}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="muted" style={{ marginBottom: 0 }}>Ainda sem fotografias neste dia.</p>
          )}
        </div>
      </section>}

      {so === "fotos" ? null : <section className="card">
        <div className="ch"><h3>Diário de {fdia.toLowerCase()}</h3>{diario ? <span className="pill ok">Guardado</span> : null}</div>
        <div className="cb">
          <div className="hoje-meteo" role="group" aria-label="Tempo">
            {METEO.map((m) => (
              <button key={m} type="button" disabled={!ed} className={cx("chip", meteo === m && "on")} onClick={() => setMeteo(meteo === m ? "" : m)}>{m}</button>
            ))}
          </div>
          <textarea rows={5} disabled={!ed} aria-label="O que se fez hoje" placeholder="O que se fez, materiais que chegaram, problemas, visitas…" value={texto} onChange={(e) => setTexto(e.target.value)} style={{ width: "100%", marginTop: 8 }} />
          <div className="muted" style={{ fontSize: 12.5, margin: "4px 0 8px" }}>Pessoal em obra: {presentes}</div>
          {ed ? <button type="button" className="btn primary big" onClick={guardarDiario}>Guardar diário</button> : null}
        </div>
      </section>}

      {so ? null : <section className="card">
        <div className="ch"><h3>Desenhos para obra</h3></div>
        {desenhos.length ? (
          <ul className="hoje-lista">
            {desenhos.map((d: any) => (
              <li key={d.id} className="hoje-pessoa">
                <div className="hp-nome"><strong>{d.numero} · {d.titulo || ""}</strong><span className="muted">Rev. {d.revisao || "0"} · {X.fdate(d.data)}</span></div>
                {d.anexo && d.anexo.id ? <button type="button" className="btn big" onClick={() => abrirDesenho(X, d)}>Abrir</button> : null}
              </li>
            ))}
          </ul>
        ) : (
          <div className="cb muted">Sem desenhos aprovados para esta obra.</div>
        )}
      </section>}
    </div>
  );
}
