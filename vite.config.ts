import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Pré-visualizações do Cloudflare (builds de ramos que não são o main).
// Por agora (17/12/2026, decisão do Afonso) usam a mesma base de dados do main, porque ainda
// não há dados de clientes. O Cloudflare não passa as variáveis VITE_SUPABASE_* aos builds
// de ramos, por isso o endereço e a chave PÚBLICA (publishable/anon, a mesma que o site
// principal já entrega a qualquer visitante) ficam aqui. A chave service_role nunca entra aqui.
// Quando houver um Supabase de staging separado, basta criar no Cloudflare
// VITE_SUPABASE_URL_STAGING e VITE_SUPABASE_ANON_KEY_STAGING: passam a ter prioridade.
// Em qualquer pré-visualização ligada a uma base de dados, a app mostra uma faixa a avisar.
const preVisualizacao = process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH !== "main";
const comStaging = !!(process.env.VITE_SUPABASE_URL_STAGING && process.env.VITE_SUPABASE_ANON_KEY_STAGING);
const PRINCIPAL_URL = "https://kbvruscolegfsiksryth.supabase.co";
const PRINCIPAL_CHAVE_PUBLICA = "sb_publishable_9R4WP0w_m5tLvcVGNE0X7w_XnPP4stX";
const url = comStaging ? process.env.VITE_SUPABASE_URL_STAGING : process.env.VITE_SUPABASE_URL || PRINCIPAL_URL;
const chave = comStaging ? process.env.VITE_SUPABASE_ANON_KEY_STAGING : process.env.VITE_SUPABASE_ANON_KEY || PRINCIPAL_CHAVE_PUBLICA;

export default defineConfig({
  plugins: [react()],
  server: { host: "::", port: 8080 },
  define: preVisualizacao
    ? {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url || ""),
        "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(chave || ""),
        "import.meta.env.VITE_AMBIENTE": JSON.stringify(url && chave ? (comStaging ? "staging" : "pre-visualizacao-base-principal") : "pre-visualizacao"),
      }
    : {},
});
