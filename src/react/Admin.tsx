import { useEffect, useState } from "react";
import { useLegacy } from "./bridge";
import { avisosHoje } from "./hoje";
import { dataCurta, irDefinicoes, nomeCurtoObra, saudacao } from "./Construtor";
import { setFiltroObra, usoObras } from "./filtro";
import { ProximasReunioes } from "./Agenda";

// Administrador (PDF de 14/12/2026, secção 4): o Hoje abre com a empresa (utilizadores, plano e convites),
// depois os avisos, os convites por aceitar e, no fim, as obras.
type Empresa = { utilizadores: number | null; dias?: number | null; plano: string; convites: any[]; exemplo: boolean; novos: number };

export function useEmpresa(X: any): Empresa | null {
  const t = useLegacy();
  const [e, setE] = useState<Empresa | null>(null);
  const cloud = X && X.mode === "cloud" && X.sb && X.empId;
  useEffect(() => {
    if (!X) return;
    if (!cloud) {
      // dados de exemplo (modo local dos testes): números de exemplo, só para se ver o ecrã
      const ob = X.list("obras").find((o: any) => o.id === "ob2") || X.list("obras")[0];
      setE({ utilizadores: 4, plano: "Experimental", exemplo: true, novos: 2, convites: ob ? [{ id: "cx1", nome: "Eng. Vítor (exemplo)", email: "", papel: "engenheiro", obra: ob, edita: true, pendente: true }, { id: "cx2", nome: "Arq. Sofia (exemplo)", email: "", papel: "arquiteto", obra: ob, edita: true }] : [] });
      return;
    }
    let ok = true;
    (async () => {
      const [u, c, pm] = await Promise.all([
        X.sb.rpc("uso_do_plano", { p_empresa: X.empId }),
        X.sb.from("convites").select("id,email,nome,perfil,criado_em").eq("empresa_id", X.empId).is("aceite_em", null),
        X.sb.from("projeto_membros").select("id,ref,email,nome,papel,interno,escrever,aprovacao").eq("empresa_id", X.empId).or("user_id.is.null,aprovacao.eq.pendente"),
      ]);

      if (!ok) return;
      const conv = [
        ...((c.data || []) as any[]).map((x) => ({ id: "e" + x.id, tabela: "convites", rid: x.id, nome: x.nome || x.email, email: x.email, papel: "colega da empresa", obra: null, edita: false, pendente: false })),
        ...((pm.data || []) as any[]).map((x) => ({ id: "p" + x.id, tabela: "projeto_membros", rid: x.id, nome: x.nome || x.email, email: x.email, papel: x.papel, obra: (X.S.obras || {})[x.ref] || (X.S.projetos || {})[x.ref] || null, edita: !x.interno && (x.escrever ? x.escrever.length > 0 : x.papel !== "cliente"), pendente: x.aprovacao === "pendente" })),
      ];
      const ate = u.data && u.data.plano === "experimental" && u.data.experimental_ate ? Math.ceil((+new Date(u.data.experimental_ate) - Date.now()) / 86400000) : null;
      setE({ utilizadores: u.data ? u.data.internos : null, dias: ate, plano: u.data ? u.data.nome : "", convites: conv.sort((a, b) => Number(!!b.pendente) - Number(!!a.pendente)), exemplo: false, novos: conv.length });
    })();
    return () => { ok = false; };
  }, [cloud, X && X.empId, cloud ? 0 : t]); // eslint-disable-line react-hooks/exhaustive-deps
  return e;
}

const PAPEL: Record<string, string> = { engenheiro: "editar desenhos", arquiteto: "editar desenhos", cliente: "ver e aprovar", fiscalizacao: "ver e aprovar autos", encarregado: "fotos, diário e tarefas", construtor: "editar", pm: "editar", outro: "ver" };

// Números das obras ativas (vinham do ecrã «Painel»). Os valores só aparecem a quem os pode ver.
function NumerosObras({ X }: { X: any }) {
  if (!X.can("obras")) return null;
  const cs = X.list("obras").filter((o: any) => !o.arquivada && X.ATIVAS.includes(o.estado)).map((o: any) => [o, X.obraCalc(o)]);
  if (!cs.length) return null;
  const emc = cs.filter((x: any) => x[0].estado === "em-curso");
  const atr = cs.filter((x: any) => x[1].atrasada).length;
  const fin = X.can("custos") || X.can("autos");
  const soma = (f: (x: any) => number) => cs.reduce((n: number, x: any) => n + (Number(f(x)) || 0), 0);
  const cart = soma((x) => x[1].adjud), cert = soma((x) => x[1].certificado);
  const av = emc.length ? emc.reduce((n: number, x: any) => n + (Number(x[1].avanco) || 0), 0) / emc.length : 0;
  return (
    <>
      <div className="hc-sec"><h2 className="mv-h2">Obras em números</h2><a href="#obras">Ver todas</a></div>
      <div className="mv-kpis ad-num">
        <div className="mv-kpi"><div className="kl">Obras ativas</div><div className="kv">{cs.length}</div><div className="muted">{emc.length} em curso{atr ? " · " + atr + " com prazo ultrapassado" : ""}</div></div>
        {fin ? <div className="mv-kpi"><div className="kl">Adjudicado</div><div className="kv">{X.eur(cart)}</div><div className="muted">{X.eur(cart - cert)} por executar</div></div> : null}
        {fin ? <div className="mv-kpi"><div className="kl">Certificado</div><div className="kv">{X.eur(cert)}</div><div className="muted">autos aprovados</div></div> : null}
        <div className="mv-kpi"><div className="kl">Avanço médio</div><div className="kv">{X.nf(av, 0)} %</div><div className="muted">das obras em curso</div></div>
      </div>
    </>
  );
}

export function HojeAdmin({ X, obras }: { X: any; obras: any[] }) {
  const emp = useEmpresa(X);
  const [retirados, setRetirados] = useState<string[]>([]);
  const avisos = avisosHoje(X);
  if (emp && emp.novos) avisos.push({ k: "conv", quando: "", txt: emp.novos + (emp.novos === 1 ? " convite à espera de resposta." : " convites à espera de resposta.") + " Estão na lista «Convites», mais abaixo.", href: "#", botao: "Ver convites" });
  const uso = usoObras();
  const todas = X.list("obras").filter((o: any) => !o.arquivada && !["cancelada", "concluida"].includes(o.estado));
  const top = [...(todas.length ? todas : obras)].sort((a: any, b: any) => (uso[b.id] || 0) - (uso[a.id] || 0) || String(a.codigo).localeCompare(String(b.codigo))).slice(0, 3);
  const conv = emp ? emp.convites.filter((c) => !retirados.includes(c.id)) : [];
  const [todosConv, setTodosConv] = useState(false);
  const decidir = async (c: any, sim: boolean) => {
    if (emp && emp.exemplo) { setRetirados([...retirados, c.id]); X.toast("Com dados de exemplo os convites não se gravam."); return; }
    const r = await X.sb.rpc("aprovar_convite", { p_id: c.rid, p_aprovar: sim });
    if (r.error) { X.toast(r.error.message || "Não foi possível guardar."); return; }
    setRetirados([...retirados, c.id]); X.toast(sim ? "Edição aprovada." : "Edição recusada: a pessoa continua só a ler.");
  };
  const retirar = async (c: any) => {
    if (emp && emp.exemplo) { setRetirados([...retirados, c.id]); X.toast("Com dados de exemplo os convites não se gravam."); return; }
    const r = await X.sb.from(c.tabela).delete().eq("id", c.rid);
    if (r.error) { X.toast("Não foi possível retirar o convite."); return; }
    setRetirados([...retirados, c.id]); X.toast("Convite retirado.");
  };
  const n = (v: any) => (v == null ? "—" : String(v));
  return (
    <div className="wrap resumo hoje-c">
      <h1>{saudacao(X)}</h1>

      <div className="hc-sec"><h2 className="mv-h2">A sua empresa</h2><a href="#definicoes">Gerir</a></div>
      <div className="hc-obras ad-emp">
        <button type="button" className="hc-ob" onClick={() => irDefinicoes(X, "utilizadores")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /></svg>
          <strong className="ad-v">{emp ? n(emp.utilizadores) : "…"}</strong><span className="hc-nome">Utilizadores</span>
        </button>
        <button type="button" className="hc-ob" onClick={() => irDefinicoes(X, "plano")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></svg>
          <strong className="ad-v ad-txt">{emp ? (/^(Período )?experimental$/i.test(String(emp.plano || "")) ? "Período experimental" + (emp.dias != null ? " · " + (emp.dias > 0 ? emp.dias + (emp.dias === 1 ? " dia" : " dias") : "terminou") : "") : String(emp.plano || "—")) : "…"}</strong><span className="hc-nome">Plano</span>
        </button>
        <button type="button" className="hc-ob" onClick={() => irDefinicoes(X, "utilizadores")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
          <strong className="ad-v">{emp ? conv.length : "…"}</strong><span className="hc-nome">Convites</span>
        </button>
      </div>
      {emp && emp.exemplo ? <div className="muted ad-ex">Números de exemplo: com contas reais vêm da empresa.</div> : null}

      <div className="hc-sec"><h2 className="mv-h2">Avisos {avisos.length ? <b className="hc-n">{avisos.length}</b> : null}</h2>{avisos.length ? <a href="#notificacoes">{avisos.length === 1 ? "Ver aviso" : "Ver os " + avisos.length}</a> : null}</div>
      {avisos.length ? avisos.slice(0, 1).map((a) => (
        <section key={a.k} className="atencao-card hc-aviso" aria-label="Aviso">
          <span className="mv-eyebrow">{a.k === "conv" ? "Convites" + (conv.length ? " · " + conv.length : "") : a.quando ? dataCurta(X, a.quando) : ""}</span>
          <strong>{a.txt}</strong>
          {a.k === "conv" ? <button type="button" className="btn" onClick={() => { const el = document.getElementById("ad-convites"); if (el) el.scrollIntoView({ block: "start" }); }}>{a.botao}</button> : <a className="btn" href={a.href}>{a.botao}</a>}
        </section>
      )) : <div className="card"><div className="cb muted">Sem avisos.</div></div>}

      <div className="hc-sec" id="ad-convites"><h2 className="mv-h2">Convites{conv.length ? " · " + conv.length : ""}</h2>{conv.length > 2 ? <button type="button" className="mv-ligacao" aria-expanded={todosConv} onClick={() => setTodosConv(!todosConv)}>{todosConv ? "Mostrar menos" : "Ver os " + conv.length}</button> : null}</div>
      {conv.length ? conv.slice(0, todosConv ? conv.length : 2).map((c) => (
        <section key={c.id} className="card hc-aprov">
          <div className="hc-a1"><strong>Convite: {String(c.nome || "").replace(/\s*\(exemplo\)\s*$/i, "")}</strong>{c.pendente ? <span className="pill warn">Acima do limite</span> : null}</div>
          <div className="muted">{c.obra ? nomeCurtoObra(c.obra) + " · " : ""}{c.pendente ? "pede para " + (PAPEL[c.papel] || "editar") + " · já há 3 convidados com edição; até decidir, só lê" : (PAPEL[c.papel] || c.papel) + " · ainda não aceitou"}</div>
          {c.pendente ? (
            <div className="hc-bts"><button type="button" className="btn" onClick={() => decidir(c, false)}>Recusar</button><button type="button" className="btn primary" onClick={() => decidir(c, true)}>Aprovar</button></div>
          ) : (
            <div className="hc-bts"><button type="button" className="btn" onClick={() => retirar(c)}>Retirar acesso</button><button type="button" className="btn primary" onClick={() => c.obra ? (setFiltroObra(c.obra.id, false), location.hash = "#obra-" + c.obra.id) : irDefinicoes(X, "utilizadores")}>Ver</button></div>
          )}
        </section>
      )) : <div className="card"><div className="cb muted">Não há convites à espera.</div></div>}

      {!(X.cfg() || {}).regime && X.can("defs", 2) ? (
        <section className="card ad-regime" aria-label="Regime fiscal">
          <div className="ch"><h3>Qual é o regime fiscal da empresa?</h3></div>
          <div className="cb">
            <p className="muted" style={{ margin: "0 0 10px" }}>Serve para as estimativas de «Contas com o Estado». Pode mudar depois, em Gestão › Estado › Regime e taxas. Em caso de dúvida, pergunte ao contabilista.</p>
            <div className="hc-bts">
              <button type="button" className="btn" onClick={() => { X.put("config", "empresa", { ...((X.S.config || {}).empresa || {}), regime: "sociedade" }); X.toast("Regime guardado: sociedade (IRC)."); X.render(); }}>Sociedade (IRC)</button>
              <button type="button" className="btn" onClick={() => { X.put("config", "empresa", { ...((X.S.config || {}).empresa || {}), regime: "independente" }); X.toast("Regime guardado: trabalhador independente (IRS)."); X.render(); }}>Trabalhador independente (IRS)</button>
            </div>
          </div>
        </section>
      ) : null}
      <ProximasReunioes X={X} />
      {/* O antigo «Painel» (18/12/2026): os números das obras passam a ser um bloco do Hoje. */}
      <NumerosObras X={X} />
      <h2 className="mv-h2">As suas obras</h2>
      <div className="hc-obras">
        {top.map((o: any) => (
          <a key={o.id} className="hc-ob" href={"#obra-" + o.id} onClick={() => setFiltroObra(o.id, false)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10l8-6 8 6v10" /><path d="M10 20v-5h4v5" /></svg>
            <span className="hc-nome">{nomeCurtoObra(o)}</span>
          </a>
        ))}
        <a className="hc-ob hc-mais" href="#obras">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
          <span className="hc-nome">Mais obras</span>
        </a>
      </div>
    </div>
  );
}
