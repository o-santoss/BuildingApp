// Quem pode escrever numa coleção de uma obra (24/12/2026): a equipa da empresa com edição nas obras ou,
// para quem está num projeto (por exemplo um arquiteto convidado), o seu papel nesse projeto.
export function escreveEm(X: any, obId: string, colecao: string) {
  if (X.can("obras", 2)) return true;
  const r = X.meusPapeis && X.meusPapeis.get(X.empId + "/" + obId);
  if (!r) return false;
  if (r.papel === "responsavel") return true;
  return !!(window as any).LPJ_PERMISSOES && (window as any).LPJ_PERMISSOES(r, X.permEmp || {}, true).includes(colecao);
}
export const escreveMensagens = (X: any, obId: string) => escreveEm(X, obId, "mensagens");
