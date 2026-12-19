import { cx } from "./bridge";

// Peças pequenas partilhadas pelos ecrãs React (mesmas classes do resto da aplicação).
export function Pill({ t, cls }: { t: string; cls?: string }) {
  return <span className={cx("pill", cls)}>{t}</span>;
}
export function Kpi({ l, v, s, cls }: { l: string; v: string; s?: string; cls?: string }) {
  return (
    <div className={cx("kpi", cls)}>
      <div className="kl">{l}</div>
      <div className="kv">{v}</div>
      <div className="ks">{s || ""}</div>
    </div>
  );
}
export function Head({ eyebrow, title, children }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="phead">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function Empty({ t, p, children }: { t: string; p: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <h3>{t}</h3>
      <p>{p}</p>
      {children}
    </div>
  );
}
export function NoAccess({ X }: { X: any }) {
  return (
    <div className="wrap">
      {X.mode === "cloud"
        ? <Empty t="Sem acesso" p="A sua conta não tem acesso a esta área. Se precisar, peça ao administrador ou ao responsável da obra."><a className="btn" href="#resumo">Voltar ao início</a></Empty>
        : <Empty t="Sem acesso" p={`O perfil ${X.ROLES[X.role]} não tem acesso a esta área.`} />}
    </div>
  );
}
// Ponto de cor e código da obra, como no resto da app.
export function ObLabel({ o, X }: { o: any; X: any }) {
  return (
    <span className="ob-label">
      <span className="dot" style={{ background: o.cor || X.CORES[0] }} />
      <span className="mono ob-cod">{o.codigo}</span> {o.designacao}
    </span>
  );
}
