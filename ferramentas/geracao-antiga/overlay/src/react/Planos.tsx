import { useEffect, useState } from "react";
import { L, useLegacy } from "./bridge";

// Plano da empresa (todas as pessoas da empresa) e, para os administradores da app (LPJ Sports),
// o catálogo de planos editável e a atribuição de planos às empresas. Só na versão online.
const eur = (v: any) => (v == null || v === "" ? "—" : Number(v).toLocaleString("pt-PT", { style: "currency", currency: "EUR" }));
const lim = (v: any) => (v == null ? "sem limite" : String(v));
const dataPt = (iso: string) => {
  const d = new Date(iso);
  return isNaN(+d) ? "" : d.toLocaleDateString("pt-PT");
};

function PlanoEmpresa({ X }: { X: any }) {
  const [u, setU] = useState<any>(null);
  useEffect(() => {
    let ok = true;
    X.sb.rpc("uso_do_plano", { p_empresa: X.empId }).then((r: any) => { if (ok && !r.error) setU(r.data); });
    return () => { ok = false; };
  }, [X.empId]);
  if (!u) return null;
  const dias = u.experimental_ate ? Math.ceil((+new Date(u.experimental_ate) - Date.now()) / 86400000) : null;
  return (
    <div className="card plano-emp">
      <div className="ch"><h3>Plano da empresa</h3></div>
      <div className="cb">
        <p className="plano-nome">
          <strong>{u.nome}</strong>
          {u.preco_mensal ? <span className="muted"> · {eur(u.preco_mensal)} por mês</span> : null}
        </p>
        {u.plano === "experimental" ? (
          <p className={u.bloqueado ? "neg" : ""}>
            {u.bloqueado
              ? "O período experimental terminou. Os projetos que já tem continuam disponíveis, mas para criar ou ativar projetos é preciso escolher um plano."
              : `Período experimental até ${dataPt(u.experimental_ate)} (${dias} ${dias === 1 ? "dia" : "dias"}).`}
          </p>
        ) : u.bloqueado ? <p className="neg">A empresa não tem plano: não pode criar projetos próprios.</p> : null}
        <div className="plano-uso">
          <div><span className="muted">Projetos ativos</span><strong>{u.projetos_ativos} de {lim(u.limite_projetos)}</strong></div>
          <div><span className="muted">Utilizadores internos</span><strong>{u.internos} de {lim(u.limite_internos)}</strong></div>
        </div>
        <p className="muted plano-nota">Os convidados dos projetos não contam. Contam como ativos as obras adjudicadas, em curso ou suspensas e os projetos adjudicados ou em curso; as propostas, as concluídas e as arquivadas não contam.</p>
      </div>
    </div>
  );
}

function PlanosApp({ X }: { X: any }) {
  const [planos, setPlanos] = useState<any[]>([]);
  const [emps, setEmps] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [ia, setIa] = useState<Record<string, any>>({});
  const carregar = () => {
    X.sb.from("planos").select("*").order("ordem").then((r: any) => { if (!r.error) setPlanos((r.data || []).slice().sort((a: any, b: any) => a.ordem - b.ordem)); });
    X.sb.rpc("admin_empresas").then((r: any) => { if (!r.error) setEmps(r.data || []); });
    X.sb.rpc("admin_ia_mes").then((r: any) => { if (!r.error) { const m: Record<string, any> = {}; (r.data || []).forEach((x: any) => (m[x.empresa_id] = x.estado)); setIa(m); } });
  };
  useEffect(carregar, [X.iaEstadoAtual]); // volta a ler quando há pedidos de IA novos
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const guardarPlano = async (p: any, f: HTMLFormElement) => {
    const g = (k: string) => (f.elements.namedItem(k) as HTMLInputElement).value;
    const novo = { nome: g("nome").trim() || p.nome, preco_mensal: num(g("preco")), limite_projetos: num(g("proj")), limite_internos: num(g("int")), ia_pedidos_mes: num(g("ia")), dias: p.id === "experimental" ? num(g("dias")) : null };
    const r = await X.sb.from("planos").update(novo).eq("id", p.id);
    setMsg(r.error ? "Não foi possível guardar: " + r.error.message : `Plano "${novo.nome}" guardado.`);
    carregar();
  };
  const mudarPlano = async (e: any, plano: string) => {
    const r = await X.sb.rpc("admin_definir_plano", { p_empresa: e.id, p_plano: plano });
    setMsg(r.error ? "Não foi possível mudar o plano: " + r.error.message : `${e.nome} passou para ${(planos.find((p) => p.id === plano) || { nome: plano }).nome}.`);
    carregar();
  };
  return (
    <div className="card planos-app">
      <div className="ch"><h3>Planos da app</h3><span className="pill acc">Administração LPJ Sports</span></div>
      <div className="cb">
        <p className="muted">Preços e limites provisórios. Vazio = sem limite (nos pedidos de IA: conta, mas ainda não limita). Os convidados dos projetos nunca contam. O período experimental começa sozinho quando a empresa se regista.</p>
        {msg ? <p role="status" className="plano-msg">{msg}</p> : null}
        <div className="planos-lista">
          <div className="planos-cab muted" aria-hidden="true"><span>Plano</span><span>Preço por mês (€)</span><span>Projetos ativos</span><span>Utilizadores internos</span><span>Pedidos de IA por mês</span><span>Dias</span><span></span></div>
          {planos.map((p) => (
            <form key={p.id} className="planos-form" onSubmit={(ev) => { ev.preventDefault(); guardarPlano(p, ev.currentTarget); }}>
              <input name="nome" defaultValue={p.nome} aria-label={`Nome do plano ${p.nome}`} />
              <input name="preco" inputMode="decimal" defaultValue={p.preco_mensal ?? ""} aria-label={`Preço por mês do plano ${p.nome}`} />
              <input name="proj" inputMode="numeric" defaultValue={p.limite_projetos ?? ""} aria-label={`Projetos ativos do plano ${p.nome}`} />
              <input name="int" inputMode="numeric" defaultValue={p.limite_internos ?? ""} aria-label={`Utilizadores internos do plano ${p.nome}`} />
              <input name="ia" inputMode="numeric" defaultValue={p.ia_pedidos_mes ?? ""} placeholder="por definir" aria-label={`Pedidos de IA por mês do plano ${p.nome}`} />
              {p.id === "experimental" ? <input name="dias" inputMode="numeric" defaultValue={p.dias ?? ""} aria-label="Dias do período experimental" /> : <span className="muted">—</span>}
              <button type="submit" className="btn sm primary">Guardar</button>
            </form>
          ))}
        </div>
        <h4 className="planos-sub">Empresas</h4>
        <div className="tw">
          <table>
            <thead><tr><th>Empresa</th><th>Plano</th><th className="r">Projetos ativos</th><th className="r">Internos</th><th className="r">IA este mês</th><th>Fim do experimental</th></tr></thead>
            <tbody>
              {!emps.length ? <tr><td colSpan={6} className="muted">Ainda não há empresas.</td></tr> : null}
              {emps.map((e) => (
                <tr key={e.id}>
                  <td>{e.nome}</td>
                  <td>
                    <select value={e.plano} onChange={(ev) => mudarPlano(e, ev.target.value)} aria-label={`Plano de ${e.nome}`}>
                      {planos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                      {!planos.some((p) => p.id === e.plano) ? <option value={e.plano}>{e.plano}</option> : null}
                      <option value="sem_plano">Sem plano</option>
                    </select>
                  </td>
                  <td className="r">{e.projetos_ativos} / {lim(e.limite_projetos)}</td>
                  <td className="r">{e.internos} / {lim(e.limite_internos)}</td>
                  <td className="r">{ia[e.id] ? <>{ia[e.id].usados} / {lim(ia[e.id].quota)}{ia[e.id].aviso ? <> <span className="pill warn">{ia[e.id].aviso} %</span></> : null}</> : "—"}</td>
                  <td>{e.plano === "experimental" && e.experimental_ate ? dataPt(e.experimental_ate) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function Planos() {
  useLegacy();
  const X = L();
  const [adminApp, setAdminApp] = useState(false);
  const temSb = !!(X && X.mode === "cloud" && X.sb && X.empId);
  useEffect(() => {
    if (!temSb) return;
    X.sb.rpc("eh_admin_app").then((r: any) => setAdminApp(!r.error && r.data === true));
  }, [temSb]);
  if (!temSb) return null;
  return (
    <>
      <PlanoEmpresa X={X} />
      {adminApp ? <PlanosApp X={X} /> : null}
    </>
  );
}
