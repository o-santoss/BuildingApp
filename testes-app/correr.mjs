// Corre os testes da app (Playwright) contra duas versões de teste da app:
//   porta 8769: sem contas, em modo local com dados de exemplo (VITE_MODO_LOCAL, só existe aqui);
//   porta 8768: "com contas", ligada a um Supabase simulado no browser (supabase/testes/mock-supabase.js).
// Uso: npm run testes:app            (todos)
//      npm run testes:app -- testDemo testObras   (só estes)
// Cada teste escreve "TUDO OK" no fim quando passa.
import { build } from "vite";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, extname, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..");
const SAIDA = join(RAIZ, "testes-app", ".versoes");
mkdirSync(join(RAIZ, "testes-app", "resultados"), { recursive: true });

async function construir(nome, define, alias) {
  const outDir = join(SAIDA, nome);
  await build({
    root: RAIZ,
    logLevel: "warn",
    define,
    resolve: { alias },
    build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 4000 },
  });
  return outDir;
}

const local = await construir("local", {
  "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(""),
  "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(""),
  "import.meta.env.VITE_MODO_LOCAL": JSON.stringify("1"),
}, {});
const contas = await construir("contas", {
  "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://x.supabase.co"),
  "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify("anon"),
  "import.meta.env.VITE_DATA_REGION": JSON.stringify("UE"),
}, { "@supabase/supabase-js": join(RAIZ, "testes-app", "apoio", "supabase-falso.ts") });
// Na versão com contas, o Supabase simulado entra antes da app.
const ix = join(contas, "index.html");
writeFileSync(ix, readFileSync(ix, "utf8").replace("<head>", '<head><script src="/supabase.js"></script>'));
writeFileSync(join(contas, "supabase.js"), readFileSync(join(RAIZ, "supabase", "testes", "mock-supabase.js"), "utf8"));

const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json" };
function servir(pasta, porta) {
  return new Promise((ok) => {
    const s = createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      let f = join(pasta, p);
      if (!f.startsWith(pasta) || !existsSync(f) || statSync(f).isDirectory()) f = join(pasta, "index.html");
      res.writeHead(200, { "Content-Type": TIPOS[extname(f)] || "application/octet-stream" });
      res.end(readFileSync(f));
    });
    s.listen(porta, "127.0.0.1", () => ok(s));
  });
}
const servidores = [await servir(local, 8769), await servir(contas, 8768)];

const pedidos = process.argv.slice(2);
const testes = readdirSync(join(RAIZ, "testes-app"))
  .filter((f) => /^test.*\.js$/.test(f))
  .filter((f) => !pedidos.length || pedidos.includes(f.replace(/\.js$/, "")));

function correr(f) {
  return new Promise((ok) => {
    const p = spawn(process.execPath, [join("testes-app", f)], { cwd: RAIZ, env: process.env });
    let out = "";
    const fim = setTimeout(() => { out += "\n(tempo esgotado: 3 minutos)"; p.kill("SIGKILL"); }, 180000);
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", () => { clearTimeout(fim); ok(out); });
  });
}

// Testes que já falhavam antes da fase 0 (o ecrã mudou e o teste ficou para trás).
// Correm na mesma e aparecem no relatório, mas não bloqueiam o PR. Quando um passar, sai da lista.
const porAtualizar = readFileSync(join(RAIZ, "testes-app", "por-atualizar.txt"), "utf8")
  .split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean);

const falhados = [], conhecidos = [], jaPassam = [];
for (const f of testes) {
  const out = await correr(f);
  const passou = /TUDO OK/.test(out) && !/FALHA/.test(out);
  const conhecido = porAtualizar.includes(f.replace(/\.js$/, ""));
  console.log((passou ? "✓ " : conhecido ? "○ " : "✗ ") + f + (!passou && conhecido ? " (por atualizar)" : ""));
  if (passou && conhecido) jaPassam.push(f);
  if (!passou) {
    (conhecido ? conhecidos : falhados).push(f);
    console.log(out.split("\n").filter((l) => /FALHA|Error|erro|tempo esgotado|waiting for|locator\(/i.test(l)).slice(0, 8).map((l) => "    " + l.trim().slice(0, 200)).join("\n"));
  }
}
servidores.forEach((s) => s.close());
console.log(`\n${testes.length - falhados.length - conhecidos.length} de ${testes.length} testes passaram; ${conhecidos.length} por atualizar; ${falhados.length} falharam.`);
if (jaPassam.length) console.log("Já passam e podem sair de por-atualizar.txt: " + jaPassam.join(", "));
process.exit(falhados.length ? 1 : 0);
