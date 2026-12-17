import { useEffect, useState } from "react";
import { L, useLegacy, cx } from "./bridge";

// Pessoas de um projeto (obra ou projeto de arquitetura): quem está, com que papel,
// e o que cada convidado vê e escreve. As regras finais estão na base de dados
// (supabase/migrations): aqui só se mostra e se pede.
export const PAPEIS: [string, string][] = [
  ["responsavel", "Responsável"], ["cliente", "Dono de obra"], ["arquiteto", "Arquiteto"], ["engenheiro", "Engenheiro"],
  ["construtor", "Construtor"], ["fiscalizacao", "Fiscalização"], ["pm", "Gestor de projeto"], ["encarregado", "Encarregado"], ["outro", "Outro"],
];
const nomePapel = (p: string) => (PAPEIS.find((x) => x[0] === p) || [p, p])[1];

// O que se pode dar a ver ou a escrever, por grupos (cada grupo junta coleções da base de dados).
const AREAS: [string, string, string[], boolean][] = [
  // [chave, nome, coleções, tem valores]
  ["desenhos", "Desenhos", ["desenhos"], false],
  ["tarefas", "Tarefas", ["tarefas"], false],
  ["diario", "Diário de obra", ["diario"], false],
  ["fotos", "Fotografias", ["fotos"], false],
  ["atas", "Atas", ["atas"], false],
  ["documentos", "Documentos", ["documentos", "docs"], false],
  ["mensagens", "Mensagens", ["mensagens"], false],
  ["planos", "Planeamento e prazos", ["planos", "etapas", "prazos"], false],
  ["orcamentos", "Orçamento", ["orcamentos", "propostas", "pedidos"], true],
  ["autos", "Autos e aprovações", ["autos", "aprovacoes"], true],
  ["parcelas", "Pagamentos do cliente", ["parcelas"], true],
  ["tma", "Trabalhos a mais", ["tma"], true],
  ["custos", "Custos", ["custos"], true],
];
const PADRAO_VER: Record<string, string[]> = {
  cliente: ["obras", "projetos", "autos", "aprovacoes", "parcelas", "fotos", "desenhos", "documentos", "docs", "atas", "etapas", "mensagens", "propostas", "pedidos", "escolhas"],
  fiscalizacao: ["obras", "projetos", "desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "etapas", "prazos", "documentos", "docs", "mensagens", "planos", "autos", "aprovacoes"],
  encarregado: ["obras", "planos", "presencas", "fotos", "diario", "desenhos", "tarefas", "vistos"],
  _: ["obras", "projetos", "desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "etapas", "prazos", "documentos", "docs", "mensagens", "planos"],
};
const PADRAO_ESC: Record<string, string[]> = {
  cliente: ["aprovacoes", "mensagens", "escolhas"],
  fiscalizacao: ["desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "documentos", "docs", "mensagens", "aprovacoes"],
  encarregado: ["fotos", "diario", "tarefas", "vistos"],
  _: ["desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "documentos", "docs", "mensagens"],
};
export const verDe = (m: any): string[] => m.ver || PADRAO_VER[m.papel] || PADRAO_VER._;
export const escDe = (m: any): string[] => m.escrever || PADRAO_ESC[m.papel] || PADRAO_ESC._;
// Conta para o limite de 3: convidado que não é dono de obra e escreve mais do que o "visto".
export const editaConta = (m: any) => !m.interno && m.papel !== "cliente" && escDe(m).filter((c) => c !== "vistos").length > 0;
export const LIMITE_EDICAO = 3;

type Membro = { id: string; ref: string; user_id: string | null; email: string | null; nome: string | null; papel: string; interno: boolean; ver: string[] | null; escrever: string[] | null; aceite_em: string | null };

function Permissoes({ m, outros, fechar, guardar }: { m: Membro; outros: Membro[]; fechar: () => void; guardar: (ver: string[], esc: string[]) => void }) {
  const enc = m.papel === "encarregado";
  const [ver, setVer] = useState<string[]>(verDe(m));
  const [esc, setEsc] = useState<string[]>(escDe(m));
  const tem = (a: string[], cs: string[]) => cs.every((c) => a.includes(c));
  const troca = (a: string[], cs: string[], on: boolean) => (on ? Array.from(new Set([...a, ...cs])) : a.filter((c) => !cs.includes(c)));
  const editores = outros.filter((o) => o.id !== m.id && editaConta(o)).length;
  const vaiEditar = !m.interno && m.papel !== "cliente" && esc.filter((c) => c !== "vistos").length > 0;
  const cheio = vaiEditar && editores >= LIMITE_EDICAO;
  return (
    <div className="ov pp-modal" role="dialog" aria-modal="true" aria-label={"O que " + (m.nome || m.email) + " vê"}>
      <div className="modal">
        <div className="mh"><h2>O que {m.nome || m.email} vê e escreve</h2><button type="button" className="x" aria-label="Fechar" onClick={fechar}>×</button></div>
        <div className="mb">
          <p className="muted" style={{ marginTop: 0, fontSize: 12.5 }}>
            Parte do padrão de {nomePapel(m.papel).toLowerCase()}. A mudança vale só neste projeto. {enc ? "O encarregado nunca vê valores, mesmo que os marque." : ""}
          </p>
          <div className="tw">
            <table className="pp-tab">
              <thead><tr><th>Área</th><th className="c">Vê</th><th className="c">Escreve</th></tr></thead>
              <tbody>
                {AREAS.map(([k, n, cs, valores]) => {
                  const bloq = enc && valores;
                  const v = !bloq && tem(ver, cs);
                  const e = !bloq && tem(esc, cs);
                  return (
                    <tr key={k} className={cx(bloq && "muted")}>
                      <td>{n}{bloq ? " (sem valores)" : ""}</td>
                      <td className="c"><input type="checkbox" aria-label={"Vê " + n} disabled={bloq} checked={v} onChange={(ev) => { setVer(troca(ver, cs, ev.target.checked)); if (!ev.target.checked) setEsc(troca(esc, cs, false)); }} /></td>
                      <td className="c"><input type="checkbox" aria-label={"Escreve " + n} disabled={bloq || !v} checked={e} onChange={(ev) => setEsc(troca(esc, cs, ev.target.checked))} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: 12.5 }}>
            Quem vê os desenhos pode sempre dar o "visto". Os convidados não registam presenças nem horas.
          </p>
          {cheio ? (
            <div className="note pp-cheio" role="alert">
              Este projeto já tem {LIMITE_EDICAO} convidados com edição. Para este também editar, tire primeiro a edição a outro convidado. Pode guardar só com leitura.
            </div>
          ) : null}
        </div>
        <div className="mf">
          <button type="button" className="btn" onClick={() => { setVer(PADRAO_VER[m.papel] || PADRAO_VER._); setEsc(PADRAO_ESC[m.papel] || PADRAO_ESC._); }}>Voltar ao padrão</button>
          <span className="sp"></span>
          <button type="button" className="btn" onClick={fechar}>Cancelar</button>
          <button type="button" className="btn primary" disabled={cheio} onClick={() => guardar(ver, esc)}>Guardar</button>
        </div>
      </div>
    </div>
  );
}

export default function Pessoas({ refId, titulo }: { refId: string; titulo?: string }) {
  useLegacy();
  const X = L();
  const [lista, setLista] = useState<Membro[] | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [membrosEmp, setMembrosEmp] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [papel, setPapel] = useState("arquiteto");
  const [aEditar, setAEditar] = useState<Membro | null>(null);
  const cloud = X.mode === "cloud" && X.sb && X.empId;

  const carregar = async () => {
    if (!cloud) return;
    const r = await X.sb.from("projeto_membros").select("id,ref,user_id,email,nome,papel,interno,ver,escrever,aceite_em").eq("empresa_id", X.empId).eq("ref", refId).order("criado_em");
    if (r.error) { setErro(r.error.message); setLista([]); return; }
    setErro("");
    setLista(r.data || []);
    const m = await X.sb.from("membros").select("user_id,email,nome,perfil,papel,ativo").eq("empresa_id", X.empId);
    setMembrosEmp((m.data || []).filter((x: any) => x.ativo !== false && x.perfil !== "cliente"));
  };
  useEffect(() => { carregar(); }, [refId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cloud)
    return (
      <div className="card pessoas">
        <div className="ch"><h3>Pessoas do projeto</h3></div>
        <div className="cb muted">Os convites e as permissões por projeto funcionam com contas reais. Neste modo local (só para testes), cada pessoa entra pelo seu perfil.</div>
      </div>
    );
  if (!lista) return <div className="card pessoas"><div className="ch"><h3>Pessoas do projeto</h3></div><div className="cb muted">A carregar…</div></div>;

  const euId = X.eu && X.eu.id;
  const admin = X.membro && X.membro.papel === "admin";
  const gere = admin || lista.some((m) => m.user_id === euId && m.papel === "responsavel" && m.interno);
  const editores = lista.filter(editaConta).length;
  const estado = (m: Membro) => (m.user_id ? (m.interno ? "Da empresa" : "Convidado") : "À espera de aceitar");

  const convidar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso("");
    const em = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { setAviso("Escreva um email válido."); return; }
    if (lista.some((m) => (m.email || "").toLowerCase() === em)) { setAviso("Essa pessoa já está neste projeto."); return; }
    const da = membrosEmp.find((m) => (m.email || "").toLowerCase() === em);
    if (papel === "responsavel" && !da) { setAviso("O responsável tem de ser uma pessoa da empresa."); return; }
    const row: any = { empresa_id: X.empId, ref: refId, email: em, nome: nome.trim() || (da && da.nome) || null, papel, interno: !!da };
    if (da) row.user_id = da.user_id;
    // Convidados de fora (17/12/2026): o convite segue por email (função convidar-projeto) e só dá acesso depois de aceite.
    // Sem a função publicada no Supabase, o convite grava-se na mesma e aparece na app quando a pessoa entrar.
    let enviado = "";
    if (!da) {
      const ob = (X.S.obras || {})[refId] || (X.S.projetos || {})[refId];
      let f: any = null;
      try { f = await X.sb.functions.invoke("convidar-projeto", { body: { empresa_id: X.empId, ref: refId, email: em, nome: row.nome, papel, projeto: ob ? ob.designacao || ob.nome || ob.codigo : "", voltar: location.origin + location.pathname + "?conta-registada" } }); } catch (x) { f = { error: x }; }
      const st = f && f.error && f.error.context && f.error.context.status;
      if (f && !f.error && f.data && f.data.ok) enviado = f.data.email === "nao_enviado" ? "sem-email" : "email";
      else if (f && f.error && st && st !== 404) {
        let m = ""; try { m = (await f.error.context.json()).erro; } catch (x) { /* sem corpo */ }
        setAviso(m || "Não foi possível enviar o convite."); return;
      }
    }
    if (!enviado) {
      const r = await X.sb.from("projeto_membros").insert(row);
      if (r.error) { setAviso(r.error.message); return; }
    }
    const so = !da && papel !== "cliente" && editores >= LIMITE_EDICAO;
    X.toast(so ? `${em} entra só com leitura: o projeto já tem ${LIMITE_EDICAO} convidados com edição.`
      : da ? `${row.nome || em} foi juntado ao projeto.`
        : enviado === "email" ? `Convite enviado por email a ${em}. Entra no projeto depois de aceitar.`
          : `Convite registado para ${em}. Aparece-lhe na app ao entrar; entra no projeto depois de aceitar.`);
    setEmail(""); setNome("");
    carregar();
  };
  const guardarPerm = async (m: Membro, ver: string[], esc: string[]) => {
    const r = await X.sb.from("projeto_membros").update({ ver, escrever: esc }).eq("id", m.id);
    if (r.error) { X.toast(r.error.message); return; }
    setAEditar(null);
    X.toast("Permissões de " + (m.nome || m.email) + " guardadas.");
    carregar();
  };
  const retirar = async (m: Membro) => {
    if (!confirm(`Retirar ${m.nome || m.email} deste projeto? O que escreveu fica no projeto, com o nome dele como autor.`)) return;
    const r = await X.sb.from("projeto_membros").delete().eq("id", m.id);
    if (r.error) { X.toast(r.error.message); return; }
    X.toast((m.nome || m.email) + " saiu do projeto.");
    carregar();
  };

  return (
    <div className="card pessoas">
      <div className="ch">
        <h3>Pessoas do projeto{titulo ? " · " + titulo : ""}</h3>
        <span className={cx("pill", editores >= LIMITE_EDICAO && "warn")} title="O dono de obra não conta">Convidados com edição: {editores} de {LIMITE_EDICAO}</span>
      </div>
      {erro ? <div className="cb neg">{erro}</div> : null}
      <div className="tw">
        <table>
          <thead><tr><th>Pessoa</th><th>Papel</th><th>Acesso</th><th></th></tr></thead>
          <tbody>
            {lista.length ? lista.map((m) => (
              <tr key={m.id} data-email={m.email || ""}>
                <td>{m.nome || ""}<div className="muted" style={{ fontSize: 12 }}>{m.email || ""} · {estado(m)}</div></td>
                <td>{nomePapel(m.papel)}</td>
                <td>{m.interno ? <span className="muted">Conforme o perfil na empresa</span> : m.papel === "cliente" ? "Aprova e comenta" : editaConta(m) ? "Edita" : "Só lê"}</td>
                <td className="r">
                  {gere && !m.interno ? <button type="button" className="btn sm" onClick={() => setAEditar(m)}>O que vê</button> : null}{" "}
                  {gere && m.user_id !== euId ? <button type="button" className="btn sm" onClick={() => retirar(m)}>Retirar</button> : null}
                </td>
              </tr>
            )) : <tr><td colSpan={4} className="muted">Ainda ninguém neste projeto.</td></tr>}
          </tbody>
        </table>
      </div>
      {gere ? (
        <form className="cb pp-conv" onSubmit={convidar}>
          <h4 className="fh">Convidar para este projeto</h4>
          <div className="pp-grid">
            <div className="fld"><label htmlFor={"pp-e-" + refId}>Email</label><input id={"pp-e-" + refId} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div className="fld"><label htmlFor={"pp-n-" + refId}>Nome (opcional)</label><input id={"pp-n-" + refId} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
            <div className="fld"><label htmlFor={"pp-p-" + refId}>Papel</label>
              <select id={"pp-p-" + refId} value={papel} onChange={(e) => setPapel(e.target.value)}>
                {PAPEIS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </div>
          </div>
          {aviso ? <div className="merr" role="alert">{aviso}</div> : null}
          <p className="muted" style={{ fontSize: 12.5, margin: "6px 0 10px" }}>
            Os convidados recebem um email e só entram depois de aceitar o convite. Entram de graça e só veem este projeto. No máximo {LIMITE_EDICAO} convidados editam; os outros só leem. O dono de obra não conta. Quem é da empresa entra conforme o seu perfil.
          </p>
          <button type="submit" className="btn primary big">Convidar</button>
        </form>
      ) : (
        <div className="cb muted" style={{ fontSize: 12.5 }}>Só o responsável do projeto ou o administrador da empresa convida pessoas.</div>
      )}
      {aEditar ? <Permissoes m={aEditar} outros={lista} fechar={() => setAEditar(null)} guardar={(v, e) => guardarPerm(aEditar, v, e)} /> : null}
    </div>
  );
}
