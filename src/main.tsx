import React from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import "./legacy.css";
import App from "./App";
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

createRoot(document.getElementById("root")!).render(<App />);
