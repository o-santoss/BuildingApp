import React from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import "./legacy.css";
import App from "./App";
import Inicio, { mostrarInicio } from "./react/Inicio";
import { instalarDatas } from "./react/datas";

// Antes de o React arrancar: as caixas de data passam a mostrar dd/mm/aaaa.
instalarDatas();

// Bibliotecas que os ecrãs da aplicação usam.
(window as any).supabase = { createClient };
(window as any).jspdf = { jsPDF };

// Ligação ao Supabase: vem das variáveis do projeto (ver .env.example).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
(window as any).LPJ_CLOUD = { url: url || "", anonKey: anonKey || "", regiao: (import.meta.env.VITE_DATA_REGION as string) || "União Europeia (Frankfurt)" };
// Modo local com dados de exemplo, sem base de dados: só no build dos testes (testes-app/correr.mjs).
const modoLocal = import.meta.env.VITE_MODO_LOCAL === "1" && !url;
(window as any).LPJ_LOCAL = modoLocal;

// Quem chega sem sessão vê a página inicial; os botões Entrar e Registar abrem a app.
if (!modoLocal && mostrarInicio()) {
  document.body.classList.add("lp-body");
  document.title = "Construction Desk · Gestão de obra simples, do orçamento ao último auto";
  createRoot(document.getElementById("root")!).render(<Inicio />);
} else {
  createRoot(document.getElementById("root")!).render(<App />);
}
