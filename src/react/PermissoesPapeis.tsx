import { useEffect, useState } from "react";
import { L, useLegacy, cx } from "./bridge";
import { AREAS, PAPEIS_EMPRESA, internoDe } from "./Pessoas";

// Admin › Permissões (17/12/2026): o que cada papel vê e escreve num projeto, para os funcionários da empresa.
// Cada papel tem um padrão; o administrador muda-o aqui para toda a empresa (tabela papeis_permissoes).
// Em cada projeto, «Pessoas e convites» › «O que vê» muda ainda uma pessoa só nesse projeto.
// Quem garante as regras é a base de dados (migração 20261217200000_permissoes_por_papel.sql).
export default function PermissoesPapeis() {
  useLegacy();
  const X = L();
  const cloud = !!(X && X.mode === "cloud" && X.sb && X.empId);
  const adm = !!(X && (X.perfil === "admin" || (X.membro && X.membro.papel === "admin")));
  const [emp, setEmp] = useState<any>({});
  const [papel, setPapel] = useState("pm");
  const [ver, setVer] = useState<string[]>([]);
  const [esc, setEsc] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [aGuardar, setAGuardar] = useState(false);

  const carregar = async () => {
    if (!cloud) return;
    const r = await X.sb.from("papeis_permissoes").select("papel,ver,escrever").eq("empresa_id", X.empId);
    const o: any = {};
    ((r && r.data) || []).forEach((x: any) => { o[x.papel] = x; });
    setEmp(o);
  };
  useEffect(() => { carregar(); }, [X && X.empId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setVer(internoDe({ papel }, emp, false));
    setEsc(internoDe({ papel }, emp, true));
    setMsg("");
  }, [papel, emp]);

  if (!X || !X.S) return null;
  const enc = papel === "encarregado";
  const mudado = !!emp[papel];
  const tem = (a: string[], cs: string[]) => cs.every((c) => a.includes(c));
  const troca = (a: string[], cs: string[], on: boolean) => (on ? Array.from(new Set([...a, ...cs])) : a.filter((c) => !cs.includes(c)));
  const nomeP = (PAPEIS_EMPRESA.find((p) => p[0] === papel) || [papel, papel])[1];

  const guardar = async () => {
    setAGuardar(true);
    const r = await X.sb.from("papeis_permissoes").upsert({ empresa_id: X.empId, papel, ver, escrever: esc.filter((c) => ver.includes(c)) });
    setAGuardar(false);
    if (r.error) { setMsg("Não foi possível guardar (" + r.error.message + ")."); return; }
    setMsg("Guardado. Vale para todos os " + nomeP.toLowerCase() + "s da empresa, nos projetos onde não lhes escolheu outra coisa.");
    carregar();
  };
  const padrao = async () => {
    setAGuardar(true);
    const r = await X.sb.from("papeis_permissoes").delete().eq("empresa_id", X.empId).eq("papel", papel);
    setAGuardar(false);
    if (r.error) { setMsg("Não foi possível repor (" + r.error.message + ")."); return; }
    setMsg("Reposto o padrão de " + nomeP.toLowerCase() + ".");
    carregar();
  };

  return (
    <div className="card perm-papeis">
      <div className="ch"><h3>Permissões por papel</h3></div>
      <div className="cb">
        <p className="muted" style={{ marginTop: 0 }}>
          O que os funcionários da empresa veem e escrevem dentro de um projeto, conforme o papel que têm nesse projeto.
          Cada papel já vem com um padrão{adm && cloud ? "; mude-o aqui para toda a empresa" : ""}. Para mudar só uma pessoa num projeto, use «Pessoas e convites» › «O que vê», dentro do projeto.
          O administrador e o responsável de cada projeto veem sempre tudo. O encarregado nunca vê valores.
        </p>
        <div className="chips" role="group" aria-label="Papel">
          {PAPEIS_EMPRESA.map(([k, n]) => (
            <button key={k} type="button" className={cx("chip", k === papel && "on")} aria-pressed={k === papel} onClick={() => setPapel(k)}>
              {n}{emp[k] ? " •" : ""}
            </button>
          ))}
        </div>
        <div className="tw" style={{ marginTop: 12 }}>
          <table className="pp-tab">
            <thead><tr><th>Área do projeto</th><th className="c">Vê</th><th className="c">Escreve</th></tr></thead>
            <tbody>
              {AREAS.map(([k, n, cs, valores]) => {
                const bloq = enc && valores;
                const v = !bloq && tem(ver, cs);
                const e = !bloq && tem(esc, cs);
                const so = !adm || !cloud;
                return (
                  <tr key={k} className={cx(bloq && "muted")} data-area={k}>
                    <td>{n}{bloq ? " (sem valores)" : ""}</td>
                    <td className="c"><input type="checkbox" aria-label={"Vê " + n} disabled={bloq || so} checked={v} onChange={(ev) => { setVer(troca(ver, cs, ev.target.checked)); if (!ev.target.checked) setEsc(troca(esc, cs, false)); }} /></td>
                    <td className="c"><input type="checkbox" aria-label={"Escreve " + n} disabled={bloq || so || !v} checked={e} onChange={(ev) => setEsc(troca(esc, cs, ev.target.checked))} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {adm && cloud ? (
          <div className="toolbar" style={{ marginTop: 12 }}>
            <button type="button" className="btn primary" disabled={aGuardar} onClick={guardar}>Guardar {nomeP.toLowerCase()}</button>
            {mudado ? <button type="button" className="btn" disabled={aGuardar} onClick={padrao}>Voltar ao padrão</button> : null}
            <span className="muted" style={{ fontSize: 12.5 }}>{mudado ? "Mudado pelo administrador (•)." : "Padrão da aplicação."}</span>
          </div>
        ) : null}
        {msg ? <div className={cx("ac-msg", /Não foi/.test(msg) ? "erro" : "ok")} role="status" style={{ marginTop: 10 }}>{msg}</div> : null}
        {enc ? <p className="muted" style={{ fontSize: 12.5 }}>Valores (orçamento, autos, pagamentos, trabalhos a mais e custos) nunca chegam ao encarregado: a base de dados recusa-os.</p> : null}
      </div>
    </div>
  );
}
