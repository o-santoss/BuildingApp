import { eu } from "./Tarefas";
// Conversas de uma obra (02/01/2027): com o cliente, com a equipa toda ("interno") ou só com as pessoas escolhidas ("p:…").
// As das pessoas escolhidas são mensagens do canal interno com mais um campo, «conversa», que diz quem está nela: por isso
// ficam no arquivo da obra e seguem as mesmas regras de acesso da conversa interna.
export type Canal = string;
export type Pessoa = { id: string; nome: string };
const chavePessoas = (com: Pessoa[]) => com.map((p) => p.id).sort().join("|");
export const canalDe = (com: Pessoa[]): Canal => "p:" + chavePessoas(com);
export const ehPessoas = (canal: Canal) => canal.startsWith("p:");
// campos a gravar com a mensagem, conforme a conversa
export const camposCanal = (canal: Canal, com?: Pessoa[]) => (ehPessoas(canal) ? { canal: "interno", conversa: { k: canal.slice(2), com: com || [] } } : { canal });
export const participa = (X: any, com: Pessoa[]) => com.some((p) => p.id === eu(X).id);
export const outrosNomes = (X: any, com: Pessoa[]) => com.filter((p) => p.id !== eu(X).id).map((p) => p.nome).join(", ");
export const comDe = (ms: any[]): Pessoa[] => (ms[0] && ms[0].conversa && ms[0].conversa.com) || [];

// «por ler» das conversas entre pessoas: a última mensagem que esta pessoa viu, guardada neste aparelho
const K = "lpjcdb-msg-vistas";
const vistas = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) { return {}; } };
const chaveV = (X: any, obId: string, canal: Canal) => [X.empId || "", eu(X).id, obId, canal].join("/");
export function marcarVista(X: any, obId: string, canal: Canal, ms: any[]) {
  const u = ms[ms.length - 1], v = vistas(), k = chaveV(X, obId, canal);
  if (!u || !ehPessoas(canal) || (v[k] || "") >= u.em) return false;
  try { localStorage.setItem(K, JSON.stringify({ ...v, [k]: u.em })); } catch (e) { return false; }
  return true;
}

export type Fio = { ob: any; canal: Canal; com: Pessoa[]; ult: any; porLer: boolean; ms: any[] };
// Todas as conversas de uma obra, a mais recente primeiro (o arquivo da obra).
export function fiosDaObra(X: any, o: any): Fio[] {
  const v = vistas(), m: Record<string, any[]> = {};
  X.list("mensagens").filter((x: any) => x.obraId === o.id).forEach((x: any) => { const c = x.conversa ? "p:" + x.conversa.k : x.canal || "cliente"; (m[c] = m[c] || []).push(x); });
  return Object.entries(m).map(([canal, ms]) => {
    ms.sort((a, b) => String(a.em).localeCompare(String(b.em)));
    const ult = ms[ms.length - 1], com = comDe(ms);
    const porLer = canal === "cliente" ? ms.some((x) => x.lado === "cliente" && !x.lidaEquipa)
      : ehPessoas(canal) && participa(X, com) && ult.autorId !== eu(X).id && (v[chaveV(X, o.id, canal)] || "") < ult.em;
    return { ob: o, canal, com, ult, ms, porLer };
  }).sort((a, b) => String(b.ult.em).localeCompare(String(a.ult.em)));
}
// As conversas da pessoa: as da equipa e do cliente, e das outras só aquelas em que participa.
export const fiosMsgs = (X: any): Fio[] => X.list("obras").filter((o: any) => !o.arquivada).flatMap((o: any) => fiosDaObra(X, o))
  .filter((f: Fio) => !ehPessoas(f.canal) || participa(X, f.com)).sort((a: Fio, b: Fio) => String(b.ult.em).localeCompare(String(a.ult.em)));
export const porLerMsgs = (X: any): number => X.list("obras").reduce((n: number, o: any) => n + X.naoLidasEq(o), 0) + fiosMsgs(X).filter((f) => ehPessoas(f.canal) && f.porLer).length;
