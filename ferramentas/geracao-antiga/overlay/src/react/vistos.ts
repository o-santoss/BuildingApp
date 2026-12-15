// "Visto" num desenho aprovado: fica na base de dados como prova de quem viu cada revisão e quando.
// Na versão online a base de dados grava o nome, o perfil e a hora do servidor; o registo não se altera nem se apaga.
export function quemSouEu(X: any): { chave: string; userId: string | null; nome: string; perfil: string } {
  if (X.mode === "cloud" && X.eu) {
    const m = X.membro || {};
    return { chave: "u" + X.eu.id, userId: X.eu.id, nome: m.nome || m.email || X.eu.email || "", perfil: m.perfil || X.perfil };
  }
  const p = (X.PERFIS && X.PERFIS[X.perfil]) || {};
  return { chave: "p" + X.perfil, userId: null, nome: p.nome || X.perfil, perfil: X.perfil };
}
export const idVisto = (desenhoId: string, chave: string) => `${desenhoId}__${chave}`.replace(/[^\w-]+/g, "_");
export function jaViu(X: any, desenhoId: string) {
  return !!(X.S.vistos && X.S.vistos[idVisto(desenhoId, quemSouEu(X).chave)]);
}
export function marcarVisto(X: any, d: any, como: "visto" | "aberto") {
  const q = quemSouEu(X);
  const id = idVisto(d.id, q.chave);
  if (X.S.vistos && X.S.vistos[id]) return; // um registo por pessoa e revisão; nunca se reescreve
  X.put("vistos", id, {
    id, desenhoId: d.id, obraId: d.obraId, numero: d.numero, revisao: d.revisao || "0",
    userId: q.userId, nome: q.nome, perfil: q.perfil, como, em: new Date().toISOString(),
  });
}
export function vistosDe(X: any, desenhoId: string) {
  return Object.values(X.S.vistos || {})
    .filter((v: any) => v && v.desenhoId === desenhoId)
    .sort((a: any, b: any) => String(a.em).localeCompare(String(b.em)));
}
export function quando(X: any, iso: string) {
  if (!iso) return "";
  const t = new Date(iso);
  if (isNaN(+t)) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(t.getDate())}/${p(t.getMonth() + 1)}/${t.getFullYear()} às ${p(t.getHours())}:${p(t.getMinutes())}`;
}
