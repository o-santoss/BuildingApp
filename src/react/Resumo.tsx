import { convidado, L, useLegacy } from "./bridge";
import { todosAvisosEquip } from "./equip";
import { useIaEstado } from "./IaUso";
import { novoMenu, nomeCurtoObra, dataCurta, saudacao } from "./Construtor";
import { HojeAdmin } from "./Admin";
import { HojeEncarregado } from "./Estaleiro";
import { ProximasReunioes } from "./Agenda";
import { avisosHoje } from "./hoje";
import { usoObras, setFiltroObra } from "./filtro";

// "Hoje": o resumo do dia. Primeiro o que pede atenção (cartões laranja), depois o estado das obras e projetos,
// e por fim as tarefas para hoje. Construtor, project manager, arquiteto, engenheiro e administrador.
// (O encarregado tem a Obra do dia; o dono de obra tem "A minha obra", na área do cliente.)
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const PEST: Record<string, string> = { proposta: "Proposta", adjudicado: "Adjudicado", "em-curso": "Em curso", concluido: "Concluído", suspenso: "Suspenso", cancelado: "Cancelado" };

export default function Resumo() {
  useLegacy();
  const X = L();
  const hj: string = X.today();
  const d = new Date(hj + "T12:00:00");
  const dataTxt = DIAS[d.getDay()] + ", " + d.getDate() + " de " + MESES[d.getMonth()];
  const conv = convidado(X);
  const fin = X.can("custos") && !conv;
  const projetista = ["arquiteto", "engenheiro"].includes(X.perfil);

  // 1. o que pede atenção
  const autos = X.can("autos") ? X.list("autos").filter((a: any) => a.estado === "enviado") : [];
  const tmas = X.can("autos") ? X.list("tma").filter((t: any) => t.estado === "proposto") : [];
  const nomeOb = (id: string) => { const o = X.S.obras[id]; return o ? o.designacao || o.codigo : ""; };
  const aprov = [
    ...autos.map((a: any) => "Auto n.º " + a.numero + " · " + nomeOb(a.obraId)),
    ...tmas.map((t: any) => "Trabalho a mais: " + (t.descricao || t.titulo || "") + " · " + nomeOb(t.obraId)),
  ];
  const desEstudo = X.list("desenhos").filter((x: any) => x.estado === "estudo" || x.estado === "semaprov");
  const msgs = X.can("obras") ? X.list("obras").reduce((n: number, o: any) => n + X.naoLidasEq(o), 0) : 0;
  const tarefas = X.list("tarefas").filter((t: any) => t.estado !== "feita");
  const atrasadas = tarefas.filter((t: any) => t.prazo && t.prazo < hj);
  const paraHoje = tarefas
    .filter((t: any) => t.prazo && t.prazo <= hj)
    .sort((a: any, b: any) => String(a.prazo).localeCompare(String(b.prazo)))
    .slice(0, 6);

  // 2. estado das obras e projetos
  const obras = X.can("obras") ? X.list("obras").filter((o: any) => !o.arquivada && X.ATIVAS.includes(o.estado)).sort((a: any, b: any) => String(a.codigo).localeCompare(String(b.codigo))) : [];
  const projetos = X.can("proj") ? X.list("projetos").filter((p: any) => !p.arquivado && !p.arquivada && !["concluido", "cancelado"].includes(p.estado)).sort((a: any, b: any) => String(a.codigo || "").localeCompare(String(b.codigo || ""))) : [];
  const avEq = X.can("obras") && !conv ? todosAvisosEquip(X) : [];
  const ia = useIaEstado();
  if (novoMenu(X) && X.perfil === "admin") return <HojeAdmin X={X} obras={obras} />;
  if (novoMenu(X) && X.perfil === "encarregado") return <HojeEncarregado X={X} />;
  if (novoMenu(X)) return <HojeConstrutor X={X} dataTxt={dataTxt} aprov={aprov} autos={autos} tmas={tmas} avEq={avEq} ia={ia} paraHoje={paraHoje} obras={obras} nomeOb={nomeOb} fin={fin} />;
  const nada = !aprov.length && !desEstudo.length && !avEq.length;

  const blocoObras = obras.length ? (
    <section className="card">
      <div className="ch rs-hdr"><h3>As minhas obras</h3><a href="#obras">Ver todas</a></div>
      <div>
        {obras.slice(0, 6).map((o: any) => {
          const c = X.obraCalc(o);
          const pct = Math.max(0, Math.min(100, Math.round(c.avanco || 0)));
          const acima = fin && c.custoPrevExec > 0 && c.desvioPct > 5;
          return (
            <a key={o.id} className="rs-obra" href={"#obra-" + o.id}>
              <div className="rs-l"><span>{o.designacao || o.codigo}</span><span>{pct}%</span></div>
              <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={"Avanço de " + (o.designacao || o.codigo)}><i style={{ width: pct + "%" }} /></div>
              {acima ? <span className="pill warn">Custo {X.nf(c.desvioPct, 1)}% acima do orçamentado</span> : null}
              <div className="muted">{c.atrasada ? "Atrasada " + c.diasAtraso + " dia(s)" : o.conclusao ? "Conclusão prevista " + X.fdate(o.conclusao) : o.codigo}</div>
            </a>
          );
        })}
      </div>
    </section>
  ) : null;
  const blocoProj = projetos.length ? (
    <section className="card">
      <div className="ch rs-hdr"><h3>Os meus projetos</h3><a href="#projetos">Ver todos</a></div>
      <div>
        {projetos.slice(0, 6).map((p: any) => (
          <a key={p.id} className="rs-obra" href={"#projeto-" + p.id}>
            <div className="rs-l"><span>{p.designacao || p.nome || p.codigo}</span><span className="pill">{PEST[p.estado] || p.estado || "—"}</span></div>
          </a>
        ))}
      </div>
    </section>
  ) : null;

  return (
    <div className="wrap resumo">
      <div>
        <div className="rs-data">{dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1)}</div>
        <h1>Hoje</h1>
      </div>
      <ProximasReunioes X={X} />

      {aprov.length ? (
        <section className="atencao-card" aria-label="Precisa da sua decisão">
          <span className="eyebrow">Precisa da sua decisão</span>
          <strong>{aprov.length} {aprov.length === 1 ? "aprovação" : "aprovações"}</strong>
          <div className="rs-itens">{aprov.slice(0, 3).map((t, i) => <div key={i}>{t}</div>)}{aprov.length > 3 ? <div>e mais {aprov.length - 3}</div> : null}</div>
          <a className="btn" href="#aprovacoes">Ver aprovações</a>
        </section>
      ) : null}
      {desEstudo.length && (projetista || X.can("proj")) ? (
        <section className="atencao-card" aria-label="Desenhos à espera de aprovação">
          <span className="eyebrow">Desenhos à espera de aprovação</span>
          <strong>{desEstudo.length} {desEstudo.length === 1 ? "desenho" : "desenhos"}</strong>
          <div className="rs-itens">{desEstudo.slice(0, 3).map((x: any) => <div key={x.id}>{x.numero} · {x.titulo || ""}</div>)}</div>
          <a className="btn" href="#desenhos">Rever</a>
        </section>
      ) : null}
      {avEq.length ? (
        <section className="atencao-card" aria-label="Avisos de equipamento">
          <span className="eyebrow">Equipamento: seguro, inspeção e manutenção</span>
          <strong>{avEq.length} {avEq.length === 1 ? "aviso" : "avisos"}</strong>
          <div className="rs-itens">{avEq.slice(0, 3).map((a, i) => <div key={i}>{a.nome}: {a.txt}</div>)}</div>
          <a className="btn" href="#equipamentos">Ver equipamentos</a>
        </section>
      ) : null}
      {ia && ia.aviso ? (
        <section className="atencao-card" aria-label="Uso da IA">
          <span className="eyebrow">Inteligência artificial</span>
          <strong>{ia.aviso === "100" ? "Quota do mês esgotada" : "80 % da quota do mês"}</strong>
          <div className="rs-itens">{ia.usados} de {ia.quota} pedidos de IA usados este mês.{ia.aviso === "100" && ia.ao_esgotar !== "continuar" ? " A IA volta no início do próximo mês." : ""}</div>
          <a className="btn" href="#definicoes">Ver o uso</a>
        </section>
      ) : null}
      {nada ? <div className="card"><div className="cb">Nada à espera da sua decisão hoje.</div></div> : null}

      <div className="rs-kpis">
        <div className="rs-kpi"><div className="kl">{projetista ? "Projetos ativos" : "Obras ativas"}</div><div className="kv">{projetista ? projetos.length : obras.length}</div></div>
        <div className="rs-kpi"><div className="kl">Tarefas atrasadas</div><div className="kv">{atrasadas.length}</div></div>
        <div className="rs-kpi"><div className="kl">Mensagens por ler</div><div className="kv">{msgs}</div></div>
      </div>

      {projetista ? <>{blocoProj}{blocoObras}</> : <>{blocoObras}{blocoProj}</>}

      <section className="card">
        <div className="ch rs-hdr"><h3>Tarefas para hoje</h3><a href="#tarefas">Abrir</a></div>
        {paraHoje.length ? (
          <div>
            {paraHoje.map((t: any) => (
              <div key={t.id} className="rs-tarefa">
                <span style={{ flex: 1 }}>{t.titulo}{t.obraId && X.S.obras[t.obraId] ? <span className="muted"> · {nomeOb(t.obraId)}</span> : null}</span>
                {t.prazo < hj ? <span className="pill warn">Atrasada</span> : <span className="muted" style={{ fontSize: 12.5 }}>hoje</span>}
              </div>
            ))}
          </div>
        ) : <div className="cb muted">Sem tarefas com prazo para hoje.</div>}
      </section>
    </div>
  );
}

// Construtor e administrador (esboço 1): saudação, as três obras mais usadas em quadrados, os avisos em cartões laranja,
// as aprovações urgentes com Aprovar e Rejeitar, e as tarefas do dia.
// No computador, cada obra mostra o que está feito e o fim previsto (PDF de 15/12/2026).
export function ProgObra({ X, o }: { X: any; o: any }) {
  let pct = 0;
  try { pct = Math.max(0, Math.min(100, Math.round(X.obraCalc(o).avanco || 0))); } catch (e) { pct = 0; }
  return (
    <span className="hc-prog">
      <span className="bar"><i style={{ width: pct + "%" }} /></span>
      <span className="muted">{pct}% feito{o.conclusao ? " · fim previsto a " + X.fdate(o.conclusao).slice(0, 5) : ""}</span>
    </span>
  );
}
function HojeConstrutor({ X, autos, tmas, paraHoje, obras, nomeOb, ia }: any) {
  const hj: string = X.today();
  const uso = usoObras();
  const todas = X.list("obras").filter((o: any) => !o.arquivada && !["cancelada", "concluida"].includes(o.estado));
  const top = [...todas].sort((a: any, b: any) => (uso[b.id] || 0) - (uso[a.id] || 0) || String(a.codigo).localeCompare(String(b.codigo))).slice(0, 3);
  const avisos = avisosHoje(X);
  if (ia && ia.aviso) avisos.push({ k: "ia", quando: "", txt: "IA: " + (ia.aviso === "100" ? "Quota do mês esgotada" : "80 % da quota do mês") + " (" + ia.usados + " de " + ia.quota + " pedidos)", href: "#definicoes", botao: "Ver o uso" });
  const dias = (d: string) => (d ? Math.round((Date.parse(hj) - Date.parse(String(d).slice(0, 10))) / 864e5) : 0);
  const ap = X.can("autos", 3);
  const semCustos = ["arquiteto", "engenheiro"].includes(X.perfil);
  const urgentes = [
    ...autos.map((a: any) => ({ id: "a" + a.id, tit: "Auto n.º " + a.numero, ob: a.obraId, v: X.autoValor(a, X.obraOrc(X.S.obras[a.obraId] || {})), ate: X.addDays(a.dataEnvio || a.data || hj, 15), d: dias(a.dataEnvio || a.data), sim: { "data-act": "autoAprov", "data-id": a.id }, nao: { "data-act": "autoDev", "data-id": a.id } })),
    ...tmas.map((t: any) => ({ id: "t" + t.id, tit: "Trabalho a mais: " + (t.desig || t.descricao || ""), ob: t.obraId, v: X.num(t.valor), ate: "", d: dias(t.data || t.criado), sim: { "data-act": "tmaSet", "data-id": t.id, "data-s": "aprovado" }, nao: { "data-act": "tmaSet", "data-id": t.id, "data-s": "rejeitado" } })),
  ].sort((a, b) => b.d - a.d);
  const lado = (t: any) => t.hora ? t.hora : !t.prazo ? "—" : t.prazo < hj ? "Atrasada" : "Hoje";
  const semEx = (t: string) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");
  return (
    <div className="wrap resumo hoje-c">
      <h1>{saudacao(X)}</h1>

      <h2 className="mv-h2">As tuas obras</h2>
      <div className="hc-obras" aria-label="Obras mais usadas">
        {top.map((o: any) => (
          <a key={o.id} className="hc-ob" href={"#obra-" + o.id} onClick={() => setFiltroObra(o.id, false)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10l8-6 8 6v10" /><path d="M10 20v-5h4v5" /></svg>
            <span className="hc-nome">{nomeCurtoObra(o)}</span>
            <ProgObra X={X} o={o} />
          </a>
        ))}
        <a className="hc-ob hc-mais" href="#obras">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
          <span className="hc-nome">Mais obras</span>
        </a>
      </div>

      <div className="hc-grelha"><div className="hc-col">
      <div className="hc-sec"><h2 className="mv-h2">Avisos {avisos.length ? <b className="hc-n">{avisos.length}</b> : null}</h2>{avisos.length ? <a href="#notificacoes">Ver os {avisos.length}</a> : null}</div>
      {avisos.length ? avisos.slice(0, 1).map((a) => (
        <section key={a.k} className="atencao-card hc-aviso" aria-label="Aviso">
          {a.quando ? <span className="mv-eyebrow">{dataCurta(X, a.quando)}</span> : null}
          <strong>{a.txt}</strong>
          <a className="btn" href={a.href}>{a.botao}</a>
        </section>
      )) : <div className="card"><div className="cb muted">Sem avisos.</div></div>}

      {/* arquiteto e engenheiro não veem os valores da construtora (autos, trabalhos a mais) */}
      {semCustos ? null : <>
      <div className="hc-sec"><h2 className="mv-h2">Aprovações urgentes</h2>{urgentes.length ? <a href="#aprovacoes">Ver as {urgentes.length}</a> : null}</div>
      {urgentes.length ? urgentes.slice(0, 2).map((u) => (
        <section key={u.id} className="card hc-aprov">
          <div className="hc-a1"><strong>{u.tit}</strong><strong>{X.eur(u.v)}</strong></div>
          <div className="muted">{nomeCurtoObra(X.S.obras[u.ob])}{u.ate ? " · até " + X.fdate(u.ate).slice(0, 5) : ""}{u.d > 0 ? " · há " + u.d + (u.d === 1 ? " dia" : " dias") : ""}</div>
          {ap ? <div className="hc-bts"><button type="button" className="btn" {...u.nao}>Rejeitar</button><button type="button" className="btn primary" {...u.sim}>Aprovar</button></div> : null}
        </section>
      )) : <div className="card"><div className="cb muted">Nada à espera da sua decisão.</div></div>}
      </>}
      </div><div className="hc-col">
      <div className="hc-sec"><h2 className="mv-h2">Tarefas do dia</h2><a href="#tarefas">Ver todas</a></div>
      <section className="card">
        {paraHoje.length ? paraHoje.map((t: any) => (
          <a key={t.id} className="rs-tarefa hc-t" href="#tarefas">
            <span style={{ flex: 1 }}><strong>{semEx(t.titulo)}</strong>{t.obraId && X.S.obras[t.obraId] ? <span className="muted hc-sub">{nomeCurtoObra(X.S.obras[t.obraId])}</span> : null}</span>
            <span className={lado(t) === "Atrasada" ? "pill warn" : "hc-lado"}>{lado(t)}</span>
          </a>
        )) : <div className="cb muted">Sem tarefas para hoje.</div>}
      </section>
      <ProximasReunioes X={X} />
      </div></div>
      {nomeOb ? null : null}
    </div>
  );
}
