// Substitui @supabase/supabase-js na versão de teste "com contas" (porta 8768).
// O Supabase simulado (supabase/testes/mock-supabase.js) é carregado antes da app,
// pelo <script src="/supabase.js">, e deixa window.supabase pronto. Aqui só se reencaminha.
const simulado = (window as any).supabase;
export function createClient(...args: any[]) {
  return simulado.createClient(...args);
}
