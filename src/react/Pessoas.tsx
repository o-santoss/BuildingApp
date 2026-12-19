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
export const AREAS: [string, string, string[], boolean][] = [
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
  encarregado: ["obras", "planos", "presencas", "fotos", "diario", "desenhos", "tarefas", "vistos", "mensagens"],
  _: ["obras", "projetos", "desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "etapas", "prazos", "documentos", "docs", "mensagens", "planos"],
};
const PADRAO_ESC: Record<string, string[]> = {
  cliente: ["aprovacoes", "mensagens", "escolhas"],
  fiscalizacao: ["desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "documentos", "docs", "mensagens", "aprovacoes"],
  encarregado: ["fotos", "diario", "tarefas", "vistos", "mensagens"],
  _: ["desenhos", "vistos", "tarefas", "diario", "fotos", "atas", "documentos", "docs", "mensagens"],
};
export const verDe = (m: any): string[] => m.ver || PADRAO_VER[m.papel] || PADRAO_VER._;
export const escDe = (m: any): string[] => m.escrever || PADRAO_ESC[m.papel] || PADRAO_ESC._;

// Funcionários da empresa (17/12/2026): cada papel tem um padrão (igual a padrao_interno na base de dados),
// que o administrador pode mudar para toda a empresa (Admin › Permissões) ou por pessoa em cada projeto.
export const COLECOES_PROJETO = AREAS.flatMap((a) => a[2]);
export const RESERVADAS = ["custos", "cotacoes"];
export const VALORES = AREAS.filter((a) => a[3]).flatMap((a) => a[2]);
export const PAPEIS_EMPRESA: [string, string][] = [["pm", "Gestor de projeto"], ["construtor", "Construtor"], ["arquiteto", "Arquiteto"], ["engenheiro", "Engenheiro"], ["encarregado", "Encarregado"], ["fiscalizacao", "Fiscalização"], ["outro", "Outro"]];
export function padraoInterno(p: string, escrita: boolean): string[] {
  if (p === "pm" || p === "construtor") return COLECOES_PROJETO;
  // o responsável vê a obra toda menos os custos (18/12/2026): esses só se o administrador os ligar para ele
  if (p === "responsavel") return COLECOES_PROJETO.filter((c) => !RESERVADAS.includes(c));
  const base = escrita ? PADRAO_ESC[p] || PADRAO_ESC._ : PADRAO_VER[p] || PADRAO_VER._;
  if (p === "engenheiro") return escrita ? [...base, "autos"] : [...base, "orcamentos", "propostas", "pedidos", "autos", "aprovacoes"];
  return base;
}
// O que vale para um funcionário: o que se escolheu para ele neste projeto, senão o da empresa para o papel, senão o padrão.
// Para a app antiga (can() em 01-base.js): a lista que vale para esta pessoa, funcionário ou convidado.
if (typeof window !== "undefined") (window as any).LPJ_PERMISSOES = (m: any, emp: any, escrita: boolean): string[] => (m.interno ? internoDe(m, emp, escrita) : escrita ? escDe(m) : verDe(m));
export const internoDe = (m: any, emp: any, escrita: boolean): string[] => {
  const proprio = escrita ? m.escrever : m.ver;
  if (m.papel === "responsavel") return padraoInterno("responsavel", escrita).concat(RESERVADAS.filter((c) => (proprio || []).includes(c)));
  const e = emp && emp[m.papel];
  const l: string[] = proprio || (e && (escrita ? e.escrever : e.ver)) || padraoInterno(m.papel, escrita);
  return m.papel === "encarregado" ? l.filter((c) => !VALORES.includes(c)) : l;
};
// Convidado com edição: não é dono de obra e escreve mais do que o "visto".
export const editaConta = (m: any) => !m.interno && m.papel !== "cliente" && escDe(m).filter((c) => c !== "vistos").length > 0;

type Membro = { id: string; ref: string; user_id: string | null; email: string | null; nome: string | null; papel: string; interno: boolean; ver: string[] | null; escrever: string[] | null; aceite_em: string | null };

function Permissoes({ m, emp, fechar, guardar }: { m: Membro; emp: any; fechar: () => void; guardar: (ver: string[] | null, esc: string[] | null) => void }) {
  const enc = m.papel === "encarregado";
  const padraoV = m.interno ? internoDe({ papel: m.papel }, emp, false) : PADRAO_VER[m.papel] || PADRAO_VER._;
  const padraoE = m.interno ? internoDe({ papel: m.papel }, emp, true) : PADRAO_ESC[m.papel] || PADRAO_ESC._;
  const [ver, setVer] = useState<string[]>(m.interno ? internoDe(m, emp, false) : verDe(m));
  const [esc, setEsc] = useState<string[]>(m.interno ? internoDe(m, emp, true) : escDe(m));
  const tem = (a: string[], cs: string[]) => cs.every((c) => a.includes(c));
  const troca = (a: string[], cs: string[], on: boolean) => (on ? Array.from(new Set([...a, ...cs])) : a.filter((c) => !cs.includes(c)));
  return (
    <div className="ov pp-modal" role="dialog" aria-modal="true" aria-label={"O que " + (m.nome || m.email) + " vê"}>
      <div className="modal">
        <div className="mh"><h2>O que {m.nome || m.email} vê e escreve</h2><button type="button" className="x" aria-label="Fechar" onClick={fechar}>×</button></div>
        <div className="mb">
          <p className="muted" style={{ marginTop: 0, fontSize: 12.5 }}>
            Parte do padrão de {nomePapel(m.papel).toLowerCase()}{m.interno ? " definido pelo administrador em Empresa › Permissões" : ""}. A mudança vale só para esta pessoa, aqui. {enc ? "O encarregado nunca vê valores, mesmo que os marque." : ""}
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
            Quem vê os desenhos pode sempre dar o "visto".{m.interno ? "" : " Os convidados não registam presenças nem horas."}
          </p>
        </div>
        <div className="mf">
          <button type="button" className="btn" onClick={() => { setVer(padraoV); setEsc(padraoE); }}>Voltar ao padrão</button>
          <span className="sp"></span>
          <button type="button" className="btn" onClick={fechar}>Cancelar</button>
          <button type="button" className="btn primary" onClick={() => { const igual = (a: string[], b: string[]) => a.length === b.length && a.every((c) => b.includes(c)); guardar(m.interno && igual(ver, padraoV) && igual(esc, padraoE) ? null : ver, m.interno && igual(ver, padraoV) && igual(esc, padraoE) ? null : esc); }}>Guardar</button>
        </div>
      </div>
    </div>
  );
}

// «Quem decide» nesta obra (18/12/2026): uma só caixa, com um nome em cada linha. Vazio = como sempre foi.
// A base de dados faz cumprir as três primeiras linhas (migração 20261218220000); as cotações seguem as permissões da pessoa.
const DECISOES: [string, string, string][] = [
  ["tma", "Aprovar trabalhos a mais", "Quem aprova em nome da empresa. O dono de obra continua a aprovar na área dele."],
  ["desenhos", "Publicar desenhos para obra", "Quem passa uma revisão a «aprovada», pronta para executar."],
  ["autos", "Validar ou devolver autos", "Normalmente a fiscalização. Uma devolução leva motivo e prazo."],
];
// Esta pessoa pode tomar esta decisão nesta obra? (o administrador pode sempre)
export function podeDecidir(X: any, ob: any, k: string): boolean {
  const q = ob && ob.decide && ob.decide[k];
  if (!q || X.mode !== "cloud") return true;
  return !!(X.membro && X.membro.papel === "admin") || !!(X.eu && X.eu.id === q);
}
if (typeof window !== "undefined") (window as any).LPJ_PODE_DECIDIR = podeDecidir;
function QuemDecide({ X, obraId, lista, admin, emp, dar }: { X: any; obraId: string; lista: Membro[]; admin: boolean; emp: any; dar: (m: Membro, ver: string[] | null, esc: string[] | null) => void }) {
  const ob = X.S.obras[obraId];
  if (!ob) return null;
  const ativos = lista.filter((m) => m.user_id && m.papel !== "cliente" && m.papel !== "encarregado" && (m.interno || !!(m as any).aceite_em));
  // só entra na lista quem já pode mexer nessa parte da obra (a nomeação não dá acessos novos)
  const escreve = (m: Membro, col: string) => (m.interno ? internoDe(m, emp, true) : (m.escrever || PADRAO_ESC[m.papel] || PADRAO_ESC._)).includes(col);
  const COL: Record<string, string> = { tma: "tma", desenhos: "desenhos", autos: "aprovacoes" };
  const pessoasDe = (k: string) => ativos.filter((m) => escreve(m, COL[k]));
  const pessoas = ativos;
  const dec = ob.decide || {};
  const mudar = (k: string, v: string) => { const n = { ...dec }; if (v) n[k] = v; else delete n[k]; X.put("obras", ob.id, { ...ob, decide: n }); X.toast("Guardado."); X.render(); };
  // cotações: quem já vê custos vê cotações; aqui dá-se a mais uma pessoa da empresa
  const veCot = (m: Membro) => internoDe(m, emp, false).includes("cotacoes");
  const candidatos = pessoas.filter((m) => m.interno && (admin || m.papel !== "responsavel"));
  const extra = candidatos.find((m) => (m.ver || []).includes("cotacoes") && !(m.ver || []).includes("custos"));
  const darCot = (id: string) => {
    if (extra) dar(extra, (extra.ver || []).filter((c) => c !== "cotacoes").length && extra.papel !== "responsavel" ? (extra.ver || []).filter((c) => c !== "cotacoes") : null, extra.escrever);
    const m = candidatos.find((x) => x.id === id);
    if (m) dar(m, m.papel === "responsavel" ? ["cotacoes"] : [...new Set([...internoDe(m, emp, false), "cotacoes"])], m.escrever);
  };
  return (
    <div className="quem-decide">
      <div className="ch"><h3>Quem decide nesta obra</h3></div>
      <div className="cb">
        <p className="muted" style={{ margin: "0 0 10px", fontSize: 13 }}>Sem nome escolhido, decide quem tem acesso a essa parte, como até aqui. O administrador decide sempre. Em cada linha só aparece quem já aceitou o convite e já tem acesso a essa parte: nomear alguém não lhe dá acessos novos.</p>
        {DECISOES.map(([k, nome, dica]) => (
          <label key={k} className="qd-l">
            <span><strong>{nome}</strong><small className="muted">{dica}</small></span>
            <select aria-label={nome} value={dec[k] || ""} onChange={(e) => mudar(k, e.target.value)}>
              <option value="">Quem tem acesso</option>
              {pessoasDe(k).map((m) => <option key={m.id} value={m.user_id || ""}>{m.nome || m.email} · {nomePapel(m.papel)}</option>)}
              {dec[k] && !pessoasDe(k).some((m) => m.user_id === dec[k]) ? <option value={dec[k]}>(pessoa sem acesso a esta parte)</option> : null}
            </select>
            {!pessoasDe(k).length ? <small className="muted qd-sem">Ninguém nesta obra tem acesso a esta parte. Dê primeiro o acesso em «O que vê».</small> : null}
          </label>
        ))}
        <label className="qd-l">
          <span><strong>Ver cotações</strong><small className="muted">Preços dos fornecedores. Quem vê os custos já as vê{candidatos.filter(veCot).length ? " (" + candidatos.filter(veCot).map((m) => m.nome || m.email).join(", ") + ")" : ""}. O encarregado nunca.</small></span>
          <select aria-label="Ver cotações" value={extra ? extra.id : ""} onChange={(e) => darCot(e.target.value)}>
            <option value="">Só quem vê os custos</option>
            {candidatos.filter((m) => !veCot(m) || (extra && extra.id === m.id)).map((m) => <option key={m.id} value={m.id}>{m.nome || m.email} · {nomePapel(m.papel)}</option>)}
          </select>
        </label>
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
  // quem é administrador da empresa vê tudo, seja qual for o papel na obra
  const ehAdminEmp = (m: Membro) => !!m.user_id && membrosEmp.some((x) => x.user_id === m.user_id && x.papel === "admin");
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [papel, setPapel] = useState("arquiteto");
  const [aEditar, setAEditar] = useState<Membro | null>(null);
  const [permEmp, setPermEmp] = useState<any>({});
  const cloud = X.mode === "cloud" && X.sb && X.empId;

  const carregar = async () => {
    if (!cloud) return;
    const r = await X.sb.from("projeto_membros").select("id,ref,user_id,email,nome,papel,interno,ver,escrever,aceite_em").eq("empresa_id", X.empId).eq("ref", refId).order("criado_em");
    if (r.error) { setErro(r.error.message); setLista([]); return; }
    setErro("");
    setLista(r.data || []);
    const m = await X.sb.from("membros").select("user_id,email,nome,perfil,papel,ativo").eq("empresa_id", X.empId);
    setMembrosEmp((m.data || []).filter((x: any) => x.ativo !== false && x.perfil !== "cliente"));
    const pp = await X.sb.from("papeis_permissoes").select("papel,ver,escrever").eq("empresa_id", X.empId);
    const o: any = {};
    ((pp && pp.data) || []).forEach((x: any) => { o[x.papel] = x; });
    setPermEmp(o);
  };
  useEffect(() => { carregar(); }, [refId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cloud)
    return (
      <div className="card pessoas">
        <div className="ch"><h3>Pessoas da obra</h3></div>
        <div className="cb muted">Os convites e as permissões por obra funcionam com contas reais. Neste modo local (só para testes), cada pessoa entra pelo seu perfil.</div>
      </div>
    );
  if (!lista) return <div className="card pessoas"><div className="ch"><h3>Pessoas da obra</h3></div><div className="cb muted">A carregar…</div></div>;

  const eObra = !!(X.S.obras || {})[refId];
  const euId = X.eu && X.eu.id;
  const admin = X.membro && X.membro.papel === "admin";
  const gere = admin || lista.some((m) => m.user_id === euId && m.papel === "responsavel" && m.interno);
  const editores = lista.filter(editaConta).length, edAtivos = lista.filter((m) => editaConta(m) && m.user_id).length;
  const estado = (m: Membro) => (m.user_id ? (m.interno ? "Da empresa" : "Convidado") : "À espera de aceitar");

  const convidar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso("");
    const em = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { setAviso("Escreva um email válido."); return; }
    if (lista.some((m) => (m.email || "").toLowerCase() === em)) { setAviso("Essa pessoa já está " + (eObra ? "nesta obra." : "neste projeto.")); return; }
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
    X.toast(da ? `${row.nome || em} foi juntado ${eObra ? "à obra" : "ao projeto"}.`
        : enviado === "email" ? `Convite enviado por email a ${em}. Entra ${eObra ? "na obra" : "no projeto"} depois de aceitar.`
          : `Convite registado para ${em}. Aparece-lhe na app ao entrar; entra ${eObra ? "na obra" : "no projeto"} depois de aceitar.`);
    setEmail(""); setNome("");
    carregar();
  };
  const guardarPerm = async (m: Membro, ver: string[] | null, esc: string[] | null) => {
    const r = await X.sb.from("projeto_membros").update({ ver, escrever: esc }).eq("id", m.id);
    if (r.error) { X.toast(r.error.message); return; }
    setAEditar(null);
    X.toast("Permissões de " + (m.nome || m.email) + " guardadas.");
    carregar();
  };
  const retirar = async (m: Membro) => {
    if (!confirm(`Retirar ${m.nome || m.email} ${eObra ? "desta obra" : "deste projeto"}? O que escreveu fica ${eObra ? "na obra" : "no projeto"}, com o nome dele como autor.`)) return;
    const r = await X.sb.from("projeto_membros").delete().eq("id", m.id);
    if (r.error) { X.toast(r.error.message); return; }
    X.toast((m.nome || m.email) + (eObra ? " saiu da obra." : " saiu do projeto."));
    carregar();
  };

  return (
    <div className="card pessoas">
      <div className="ch">
        <h3>{eObra ? "Pessoas da obra" : "Pessoas do projeto"}{titulo ? " · " + titulo : ""}</h3>
        <span className="pill" title="O dono de obra não conta">Convidados com edição: {edAtivos === editores ? editores : edAtivos + (edAtivos === 1 ? " ativo" : " ativos") + " · " + (editores - edAtivos) + " por aceitar"}</span>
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
                <td>{m.interno ? <span className="muted">{m.interno && ehAdminEmp(m) ? "Tudo (vê custos por ser administrador)" : m.papel === "responsavel" ? ((m.ver || []).includes("custos") ? "Tudo, com custos" : "Tudo menos custos") : m.ver ? "Escolhido para esta pessoa" : "Conforme o papel"}</span> : m.papel === "cliente" ? "Aprova e comenta" : editaConta(m) ? "Edita" : "Só lê"}</td>
                <td className="r">
                  {gere && m.papel !== "responsavel" && (!m.interno || m.user_id !== euId) ? <button type="button" className="btn sm" onClick={() => setAEditar(m)}>O que vê</button> : null}{" "}
                  {admin && m.papel === "responsavel" && !ehAdminEmp(m) ? <button type="button" className="btn sm" onClick={() => ((m.ver || []).includes("custos") ? guardarPerm(m, null, null) : guardarPerm(m, RESERVADAS, RESERVADAS))}>{(m.ver || []).includes("custos") ? "Tirar os custos" : "Dar os custos"}</button> : null}{" "}
                  {gere && m.user_id !== euId ? <button type="button" className="btn sm" onClick={() => retirar(m)}>Retirar</button> : null}
                </td>
              </tr>
            )) : <tr><td colSpan={4} className="muted">{eObra ? "Ainda ninguém nesta obra." : "Ainda ninguém neste projeto."}</td></tr>}
          </tbody>
        </table>
      </div>
      {eObra && gere ? <QuemDecide X={X} obraId={refId} lista={lista} admin={!!admin} emp={permEmp} dar={guardarPerm} /> : null}
      {gere ? (
        <form className="cb pp-conv" onSubmit={convidar}>
          <h4 className="fh">{eObra ? "Convidar para esta obra" : "Convidar para este projeto"}</h4>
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
            Os convidados recebem um email e só entram depois de aceitar o convite. Entram de graça e só veem {eObra ? "esta obra" : "este projeto"}. Quem é da empresa entra conforme o seu perfil.
          </p>
          <button type="submit" className="btn primary big">Convidar</button>
        </form>
      ) : (
        <div className="cb muted" style={{ fontSize: 12.5 }}>Só o responsável {eObra ? "da obra" : "do projeto"} ou o administrador da empresa convida pessoas.</div>
      )}
      {aEditar ? <Permissoes m={aEditar} emp={permEmp} fechar={() => setAEditar(null)} guardar={(v, e) => guardarPerm(aEditar, v, e)} /> : null}
    </div>
  );
}
