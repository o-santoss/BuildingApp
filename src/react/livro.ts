import { useSyncExternalStore } from "react";

// Livro de obra: perguntas, respostas e decisões sobre materiais. Fica registado e não se altera nem se apaga.
// Com contas reais vem da tabela livro_obra (a base de dados escreve quem, papel e data).
// Na demonstração e na versão local fica só neste browser.
export type Entrada = {
  id: string; obra_id: string; tipo: string; ref: string | null; quem: string | null; nome: string; papel: string;
  para: string[] | null; para_papeis: string[] | null; texto: string; dados: any; criado_em: string;
};

// Perfis a quem se pode fazer uma pergunta (o valor é o papel no projeto; "cliente" é o dono de obra).
export const PAPEIS: [string, string][] = [
  ["arquiteto", "Arquiteto"], ["engenheiro", "Engenheiro"], ["construtor", "Construtor"],
  ["pm", "Gestor de projeto"], ["encarregado", "Encarregado"], ["cliente", "Dono de obra"],
];
export const nomePapel = (p: string) => (PAPEIS.find((x) => x[0] === p) || ["", p])[1];

let cache: Entrada[] = [];
let chave = "";
const fs = new Set<() => void>();
const avisar = () => { cache = cache.slice(); fs.forEach((f) => f()); };
const local = (X: any) => "lpjcdb-livro-" + (X.DEMO ? "demo" : "local");

// O papel desta pessoa: na demonstração, o perfil escolhido; com contas, também o papel no projeto.
export const meuPapel = (X: any) => (X.role === "dono" || X.perfil === "cliente" ? "cliente" : X.perfil === "admin" ? "construtor" : X.perfil);
export const meuId = (X: any) => (X.eu && X.eu.id) || "eu";

function exemplos(X: any): Entrada[] {
  // só no modo de demonstração
  const ob = X.list("obras").filter((o: any) => !o.arquivada)[0];
  if (!ob) return [];
  const h = X.today();
  return [
    { id: "lx1", obra_id: ob.id, tipo: "pergunta", ref: null, quem: "x-enc", nome: "Rui Martins", papel: "encarregado", para: null, para_papeis: ["arquiteto"],
      texto: "A soleira da porta de entrada fica à cota +0,15 ou +0,20?", dados: { desenho: "A-101" }, criado_em: h + "T08:40:00" },
    { id: "lx2", obra_id: ob.id, tipo: "pergunta", ref: null, quem: "x-arq", nome: "Sofia Lopes", papel: "arquiteto", para: null, para_papeis: ["construtor", "encarregado"],
      texto: "Podem confirmar a largura do vão da cozinha antes de fecharem a alvenaria?", dados: {}, criado_em: h + "T09:15:00" },
    { id: "lx3", obra_id: ob.id, tipo: "pergunta", ref: null, quem: "x-con", nome: "Luís Pereira", papel: "construtor", para: null, para_papeis: ["cliente"],
      texto: "Prefere o azulejo da casa de banho em branco mate ou em cinzento claro?", dados: {}, criado_em: h + "T10:02:00" },
  ];
}

export async function carregarLivro(X: any, forcar = false) {
  const k = (X.mode || "") + ":" + (X.empId || "") + ":" + (X.DEMO ? "d" : "");
  if (k === chave && !forcar) return;
  chave = k;
  if (X.mode === "cloud" && X.sb && X.empId) {
    const r = await X.sb.from("livro_obra").select("*").eq("empresa_id", X.empId).order("criado_em", { ascending: true }).limit(2000);
    if (!r.error) { cache = (r.data || []).map((x: any) => ({ ...x, id: String(x.id) })); avisar(); if (X.render) X.render(); }
    return;
  }
  try { cache = JSON.parse(localStorage.getItem(local(X)) || "null") || []; } catch (e) { cache = []; }
  if (X.DEMO && !cache.length) { cache = exemplos(X); try { localStorage.setItem(local(X), JSON.stringify(cache)); } catch (e) { /* sem armazenamento */ } }
  avisar();
  if (cache.length && X.render) setTimeout(() => X.render(), 0);
}

export async function escreverLivro(X: any, e: Partial<Entrada>) {
  if (X.mode === "cloud" && X.sb && X.empId) {
    const r = await X.sb.from("livro_obra").insert({ empresa_id: X.empId, obra_id: e.obra_id, tipo: e.tipo, ref: e.ref || null, para: e.para || null, para_papeis: e.para_papeis || null, texto: e.texto || null, dados: e.dados || {} }).select("*").single();
    if (r.error) throw r.error;
    cache.push({ ...r.data, id: String(r.data.id) }); avisar();
    return;
  }
  const n: Entrada = {
    id: X.uid(), obra_id: e.obra_id || "", tipo: e.tipo || "pergunta", ref: e.ref || null, quem: meuId(X),
    nome: (X.membro && X.membro.nome) || nomeDemo(X), papel: meuPapel(X), para: e.para || null, para_papeis: e.para_papeis || null,
    texto: e.texto || "", dados: e.dados || {}, criado_em: new Date().toISOString(),
  };
  cache.push(n);
  try { localStorage.setItem(local(X), JSON.stringify(cache)); } catch (err) { /* sem armazenamento */ }
  avisar();
}
const NOMES: Record<string, string> = { construtor: "Luís Pereira", admin: "Luís Pereira", encarregado: "Rui Martins", pm: "Ana Costa", arquiteto: "Sofia Lopes", engenheiro: "Vítor Santos", cliente: "Dono de obra" };
const nomeDemo = (X: any) => NOMES[X.perfil] || (X.PERFIS[X.perfil] || {}).nome || "";

export function useLivro(X: any): Entrada[] {
  if (X && X.S) carregarLivro(X);
  return useSyncExternalStore((f) => { fs.add(f); return () => { fs.delete(f); }; }, () => cache);
}
export const livroAgora = () => cache;

// Perguntas com a resposta (se já houver)
export function perguntas(lv: Entrada[]) {
  const resp: Record<string, Entrada> = {};
  lv.filter((e) => e.tipo === "resposta" && e.ref).forEach((e) => { resp[String(e.ref)] = e; });
  return lv.filter((e) => e.tipo === "pergunta").map((p) => ({ p, r: resp[p.id] || null }));
}
// A pergunta é para mim? (para esta pessoa ou para o seu papel, e não fui eu que a fiz)
export function paraMim(X: any, p: Entrada) {
  if (p.quem && p.quem === meuId(X)) return false;
  if (p.para && p.para.includes(meuId(X))) return true;
  return !!(p.para_papeis && p.para_papeis.includes(meuPapel(X)));
}
export function porResponder(X: any, lv: Entrada[]) {
  return perguntas(lv).filter(({ p, r }) => !r && paraMim(X, p));
}

// Quem aprova materiais numa obra: 1 ou 2 níveis; sem nada, aprova o arquiteto.
export const niveisObra = (ob: any): string[] => (ob && Array.isArray(ob.aprovaMateriais) && ob.aprovaMateriais.length ? ob.aprovaMateriais : ["arquiteto"]);
// a quem cabe decidir agora (1.º nível enquanto está proposta, 2.º depois de validada)
export const quemDecide = (ob: any, f: any) => { const n = niveisObra(ob); return (f.estado || "proposta") === "validada" ? n[1] : n[0]; };
