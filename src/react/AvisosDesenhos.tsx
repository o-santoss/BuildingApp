import { abrirDesenho } from "./carimboDesenho";
import { useState } from "react";
import { L, useLegacy } from "./bridge";
import { jaViu, marcarVisto } from "./vistos";

// Aviso ao encarregado e ao construtor quando sai uma revisão aprovada de um desenho,
// para ninguém construir por um desenho antigo. Fica até a pessoa carregar em "Visto" (guardado neste aparelho).
const PERFIS_AVISO = ["construtor", "encarregado"];

export default function AvisosDesenhos() {
  useLegacy();
  const X = L();
  const [todos, setTodos] = useState(false);
  if (!X || !X.S || !X.S.desenhos || X.role === "dono" || !PERFIS_AVISO.includes(X.perfil)) return null;
  const desde = X.addDays(X.today(), -30);
  const novos = X.list("desenhos")
    .filter((d: any) => d.estado === "aprovado" && d.aprovadoEm && String(d.aprovadoEm).slice(0, 10) >= desde && !jaViu(X, d.id) && X.S.obras[d.obraId])
    .sort((a: any, b: any) => String(b.aprovadoEm).localeCompare(String(a.aprovadoEm)));
  if (!novos.length) return null;
  const visto = (ds: any[], como: "visto" | "aberto" = "visto") => { ds.forEach((d) => marcarVisto(X, d, como)); X.render(); };
  const mostra = todos ? novos : novos.slice(0, 3);
  return (
    <div className="des-aviso" role="region" aria-label="Desenhos novos aprovados">
      <div className="des-aviso-cab">
        <strong>{novos.length === 1 ? "Há um desenho novo aprovado" : `Há ${novos.length} desenhos novos aprovados`}</strong>
        <span>Use sempre a revisão aprovada. As anteriores já não servem para obra. O seu "Visto" fica registado com nome, data e hora.</span>
        {novos.length > 1 ? <button type="button" className="btn sm" onClick={() => visto(novos)}>Marcar todos como vistos</button> : null}
      </div>
      <ul>
        {mostra.map((d: any) => {
          const ob = X.S.obras[d.obraId] || {};
          return (
            <li key={d.id}>
              <span className="mono">{ob.codigo}</span> · <strong>{d.numero}</strong> {d.titulo || ""} · <strong>rev. {d.revisao || "0"}</strong>
              {d.alteracoes ? <span className="muted"> · {d.alteracoes}</span> : null}
              <span className="des-aviso-acoes">
                {d.anexo && d.anexo.id ? <button type="button" className="btn sm" onClick={() => { abrirDesenho(X, d); visto([d], "aberto"); }}>Abrir</button> : null}
                <button type="button" className="btn sm primary" onClick={() => visto([d])}>Visto</button>
              </span>
            </li>
          );
        })}
      </ul>
      {novos.length > 3 ? <button type="button" className="btn sm link" onClick={() => setTodos(!todos)}>{todos ? "Mostrar menos" : `Ver os ${novos.length}`}</button> : null}
    </div>
  );
}
