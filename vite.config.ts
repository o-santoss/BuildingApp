import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No Cloudflare, os builds de ramos que não são o main (pré-visualizações dos PRs)
// não recebem a ligação ao Supabase: assim uma alteração em teste nunca mexe nos dados reais.
// Nessas pré-visualizações a app funciona com dados no browser ou com ?demo.
const preVisualizacao = process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH !== "main";

export default defineConfig({
  plugins: [react()],
  server: { host: "::", port: 8080 },
  define: preVisualizacao
    ? {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
        "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(""),
      }
    : {},
});
