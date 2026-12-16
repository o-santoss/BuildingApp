import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No Cloudflare, os builds de ramos que não são o main (pré-visualizações dos PRs) nunca recebem
// a ligação ao Supabase de produção: assim uma alteração em teste nunca mexe nos dados reais.
// Se o Cloudflare tiver as variáveis do staging (VITE_SUPABASE_URL_STAGING e
// VITE_SUPABASE_ANON_KEY_STAGING), as pré-visualizações ligam-se ao Supabase de staging,
// que só tem dados fictícios. Sem elas, funcionam só com ?demo, como antes.
const preVisualizacao = process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH !== "main";
const stagingUrl = process.env.VITE_SUPABASE_URL_STAGING || "";
const stagingChave = process.env.VITE_SUPABASE_ANON_KEY_STAGING || "";
const comStaging = !!(stagingUrl && stagingChave);

export default defineConfig({
  plugins: [react()],
  server: { host: "::", port: 8080 },
  define: preVisualizacao
    ? {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(comStaging ? stagingUrl : ""),
        "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(comStaging ? stagingChave : ""),
        "import.meta.env.VITE_AMBIENTE": JSON.stringify(comStaging ? "staging" : "pre-visualizacao"),
      }
    : {},
});
