import { L, useLegacy } from "./bridge";
import { avisosHoje, type AvisoHoje } from "./hoje";
import { useIaEstado } from "./IaUso";
import { useEmpresa } from "./Admin";
import { Head, Empty } from "./Ui";

// Central de avisos (16/12/2026): todos os avisos num só sítio, por tipo.
// É o destino do «Ver os N» do painel Hoje, por isso conta exatamente os mesmos avisos.
const TIPOS: [string, string, (k: string) => boolean][] = [
  ["Perguntas para si", "perguntas", (k) => k.startsWith("pq")],
  ["Fichas técnicas por aprovar", "fichas", (k) => k.startsWith("fi")],
  ["Conflitos de planeamento", "conflitos", (k) => /^p(?!q)/.test(k)],
  ["Pagamentos em atraso", "pagamentos", (k) => k.startsWith("f") && !k.startsWith("fi")],
  ["Equipamentos", "equipamentos", (k) => k.startsWith("e")],
  ["Uso da IA", "ia", (k) => k === "ia"],
  ["Convites", "convites", (k) => k === "conv"],
];

export function todosOsAvisos(X: any, ia: any, emp: any): AvisoHoje[] {
  const out = avisosHoje(X);
  if (ia && ia.aviso) out.unshift({ k: "ia", quando: "", txt: ia.aviso === "100" ? "Quota do mês esgotada: a empresa já usou todos os pedidos de IA" : "Já foram usados " + Math.round(ia.pct) + " % da quota de utilização (" + ia.usados + " de " + ia.quota + " pedidos)", href: "#definicoes", botao: "Ver o uso" });
  if (emp && emp.novos) out.push({ k: "conv", quando: "", txt: emp.novos + (emp.novos === 1 ? " convite novo" : " convites novos") + " esta semana. Pode retirar o acesso a qualquer momento.", href: "#definicoes", botao: "Ver convites" });
  return out;
}

export default function CentralAvisos() {
  useLegacy();
  const X = L();
  const ia = useIaEstado();
  const emp = useEmpresa(X);
  if (!X || !X.S) return null;
  const todos = todosOsAvisos(X, ia, X.perfil === "admin" ? emp : null);
  const grupos = TIPOS.map(([t, id, f]) => [t, id, todos.filter((a) => f(a.k))] as [string, string, AvisoHoje[]]);
  const resto = todos.filter((a) => !TIPOS.some(([, , f]) => f(a.k)));
  if (resto.length) grupos.push(["Obra", "obra", resto]);
  const comAvisos = grupos.filter((g) => g[2].length);
  const n = todos.length;
  return (
    <div className="wrap central-avisos">
      <Head eyebrow={n === 1 ? "1 aviso" : n + " avisos"} title="Avisos" />
      {comAvisos.length ? (
        <>
          <nav className="chips" aria-label="Tipos de aviso">
            {comAvisos.map(([t, id, l]) => <a key={id} className="chip" href={"#notificacoes"} onClick={(e) => { e.preventDefault(); const el = document.getElementById("av-" + id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{t} · {l.length}</a>)}
          </nav>
          {comAvisos.map(([t, id, l]) => (
            <section key={id} id={"av-" + id} className="card" aria-label={t}>
              <div className="ch"><h3>{t}</h3><span className="muted">{l.length === 1 ? "1 aviso" : l.length + " avisos"}</span></div>
              <ul className="av-lista">
                {l.map((a) => (
                  <li key={a.k}>
                    <span className="av-txt">{a.txt}{a.quando ? <small className="muted"> · {X.fdate(a.quando)}</small> : null}</span>
                    <a className="btn sm" href={a.href}>{a.botao}</a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {X.can("fat") || X.can("custos") ? <p className="muted" style={{ fontSize: 12.5 }}>Os prazos de pagamento a receber e a pagar nos próximos dias estão em <a href="#avisos">Pagamentos e prazos</a>.</p> : null}
        </>
      ) : (
        <div className="card"><Empty t="Sem avisos" p="Quando houver perguntas, aprovações, conflitos ou pagamentos em atraso, aparecem aqui." /></div>
      )}
    </div>
  );
}
