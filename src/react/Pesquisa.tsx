import { useState } from "react";
import { L, useLegacy } from "./bridge";
import { setFiltroObra } from "./filtro";
import { nomeCurtoObra, useMovel } from "./Construtor";
import { railAtivo } from "./Lateral";

const tira = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const semEx = (t: string) => String(t || "").replace(/\s*\(exemplo\)\s*$/i, "");

// Pesquisa do topo (computador): obras, tarefas, desenhos, pessoas e cadastro que a pessoa pode ver.
type Res = { k: string; t: string; s: string; href: string; ob?: string };
export default function Pesquisa() {
  useLegacy();
  const X = L();
  const movel = useMovel();
  const [q, setQ] = useState("");
  const [foco, setFoco] = useState(false);
  if (!railAtivo(X) || movel) return null;
  const t = tira(q.trim());
  const res: Res[] = [];
  if (t.length >= 2) {
    const tem = (s: string) => tira(s).includes(t);
    X.list("obras").filter((o: any) => tem(o.designacao) || tem(o.codigo)).forEach((o: any) => res.push({ k: "o" + o.id, t: nomeCurtoObra(o), s: "Obra · " + (o.codigo || ""), href: "#obra-" + o.id, ob: o.id }));
    X.list("tarefas").filter((x: any) => tem(x.titulo)).forEach((x: any) => res.push({ k: "t" + x.id, t: semEx(x.titulo), s: "Tarefa", href: "#tarefas", ob: x.obraId }));
    X.list("desenhos").filter((x: any) => tem(x.titulo || x.nome || "") || tem(x.codigo || "")).forEach((x: any) => res.push({ k: "d" + x.id, t: semEx(x.titulo || x.nome || x.codigo), s: "Desenho", href: "#desenhos", ob: x.obraId }));
    X.list("materiais").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "m" + x.id, t: semEx(x.nome), s: "Material", href: "#materiais", ob: x.obraId }));
    X.list("ocorrencias").filter((x: any) => tem(x.titulo)).forEach((x: any) => res.push({ k: "c" + x.id, t: x.titulo, s: "Ocorrência", href: "#ocorrencias", ob: x.obraId }));
    if (X.can("pess")) X.list("trabalhadores").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "p" + x.id, t: semEx(x.nome), s: "Pessoa", href: "#equipas" }));
    if (X.can("cad")) {
      X.list("clientes").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "k" + x.id, t: semEx(x.nome), s: "Cliente", href: "#clientes" }));
      X.list("fornecedores").filter((x: any) => tem(x.nome)).forEach((x: any) => res.push({ k: "f" + x.id, t: semEx(x.nome), s: "Fornecedor", href: "#fornecedores" }));
    }
  }
  const abrir = (r: Res) => { if (r.ob) setFiltroObra(r.ob, false); location.hash = r.href; setQ(""); setFoco(false); };
  return (
    <div className="pesq" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFoco(false); }}>
      <input type="search" placeholder="Pesquisar" aria-label="Pesquisar" value={q} onFocus={() => setFoco(true)} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && res[0]) abrir(res[0]); if (e.key === "Escape") { setQ(""); setFoco(false); } }} />
      {foco && t.length >= 2 ? (
        <div className="pesq-res" role="listbox" aria-label="Resultados">
          {res.length ? res.slice(0, 8).map((r) => (
            <button key={r.k} type="button" role="option" aria-selected={false} className="pesq-i" onClick={() => abrir(r)}><strong>{r.t}</strong><span className="muted">{r.s}</span></button>
          )) : <div className="pesq-i muted">Nada encontrado.</div>}
        </div>
      ) : null}
    </div>
  );
}
