import { L, useLegacy } from "./bridge";

// Convites para projetos à espera de resposta (17/12/2026): aparecem no topo da app a quem já trabalha
// numa empresa. Só dão acesso ao projeto depois de «Aceitar». (Na conta grátis aparecem em «Os meus projetos».)
export default function ConvitesProjeto() {
  useLegacy();
  const X = L();
  const cs: any[] = (X && X.mode === "cloud" && X.convProj) || [];
  if (!cs.length || document.body.classList.contains("entrar")) return null;
  return (
    <section className="card conv-proj-faixa" aria-label="Convites para projetos">
      <div className="ch"><h3>{cs.length === 1 ? "Tem um convite para um projeto" : "Tem " + cs.length + " convites para projetos"}</h3></div>
      <div className="cb">
        {cs.map((c) => (
          <div key={c.id} className="conv-proj">
            <div>
              <strong>{c.projeto || "Projeto"}</strong>
              <span className="muted">{c.empresa}{c.convidado_por ? " · convite de " + c.convidado_por : ""} · como {(X.PAPEL_NOME && X.PAPEL_NOME[c.papel]) || c.papel}</span>
            </div>
            <div className="conv-proj-bt">
              <button type="button" className="btn" data-act="convResp" data-id={c.id} data-v="">Recusar</button>
              <button type="button" className="btn primary" data-act="convResp" data-id={c.id} data-v="1">Aceitar</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
