import re, os, shutil, json
SRC='/home/claude/lpj-cd-cloud/app/index.html'
OUT='/home/claude/lpj-cd-lovable'
s=open(SRC,encoding='utf-8').read()
if os.path.exists(OUT): shutil.rmtree(OUT)
for d in ['src','public/legacy']: os.makedirs(os.path.join(OUT,d),exist_ok=True)

css='\n'.join(re.findall(r'<style>(.*?)</style>',s,re.S))
js=re.findall(r'<script>(.*?)</script>',s,re.S)[0]
assert js.lstrip().startswith("'use strict';")
body=js.lstrip()[len("'use strict';"):]
# pontos de corte: início das secções
cuts=[('base','utilitários'),('formularios-cadastros','formulários em modal'),('painel-obras-orcamento','painel'),
 ('aprovacoes-faturacao-planeamento','aprovações, faturação, base de preços'),('faturas-definicoes-ajuda','faturas de fornecedores'),
 ('historico-pagamentos-avisos','histórico e anular'),('textos-orcamento-custos-leitura','textos para o cliente (português e inglês)'),
 ('exportacoes-zip-excel-pdf','ZIP e Excel (feitos aqui, sem bibliotecas)'),('tutorial','tutorial de boas-vindas: missões, como nos jogos'),
 ('acoes','ações'),('arranque-perfis-contas','arranque'),('area-do-cliente','Beta: área do dono de obra'),('projetos-licenciamento-e-arranque','Beta: projetos, honorários, despesas, contas com o Estado e licenciamento')]
pos=[]
for name,title in cuts:
    m=re.search(r'\n/\* -{6,} '+re.escape(title)+r' -{6,} \*/',body)
    assert m, title
    pos.append((name,m.start()))
pos[0]=(pos[0][0],0)
pos.sort(key=lambda x:x[1])
files=[]
for i,(name,p) in enumerate(pos):
    e=pos[i+1][1] if i+1<len(pos) else len(body)
    chunk=body[p:e].strip('\n')
    fn=f'{i+1:02d}-{name}.js'
    open(os.path.join(OUT,'public/legacy',fn),'w',encoding='utf-8').write("'use strict';\n"+chunk+'\n')
    files.append(fn)
assert sum(len(open(os.path.join(OUT,'public/legacy',f),encoding='utf-8').read())-len("'use strict';\n")-1 for f in files) >= len(body.strip('\n'))-len(files)*2

open(os.path.join(OUT,'src/legacy.css'),'w',encoding='utf-8').write(css+'\n#root{display:flex;flex:1;min-width:0;height:100%}\n')
shutil.copy('/home/claude/lpj-cd-cloud/app/logo-lpj-sports.jpg',os.path.join(OUT,'public/logo-lpj-sports.jpg'))

head=re.search(r'<head>(.*?)</head>',s,re.S).group(1)
meta='\n'.join(l for l in head.splitlines() if l.strip().startswith('<meta') or l.strip().startswith('<title') or l.strip().startswith('<link'))
# letra Inter (paleta aprovada a 13/12/2026)
meta=re.sub(r'family=Barlow\+Condensed[^"]*','family=Inter:wght@400;500;600;700&display=swap',meta)
meta=meta.replace('Painel escuro com destaque em bronze, parecido com um software de gestão de empreitadas.','Fundo claro e quente de dia, modo noturno opcional, azul-petróleo para informação e laranja para o que pede atenção.')
open(os.path.join(OUT,'index.html'),'w',encoding='utf-8').write(f'''<!DOCTYPE html>
<html lang="pt-PT">
<head>
{meta}
</head>
<body>
<div id="root"></div>
<script type="module" src="/src/main.tsx"></script>
</body>
</html>
''')

open(os.path.join(OUT,'src/legacyFiles.ts'),'w',encoding='utf-8').write(
"// Ecrãs da aplicação (código original, por módulos). Carregados por esta ordem.\nexport const LEGACY_FILES = "+json.dumps(files,indent=2,ensure_ascii=False)+" as const;\n")

open(os.path.join(OUT,'src/main.tsx'),'w',encoding='utf-8').write('''import React from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import "./legacy.css";
import App from "./App";

// Bibliotecas que os ecrãs da aplicação usam.
(window as any).supabase = { createClient };
(window as any).jspdf = { jsPDF };

// Ligação ao Supabase: vem das variáveis do projeto (ver .env.example).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
(window as any).LPJ_CLOUD = { url: url || "", anonKey: anonKey || "", regiao: (import.meta.env.VITE_DATA_REGION as string) || "União Europeia (Frankfurt)" };

createRoot(document.getElementById("root")!).render(<App />);
''')

open(os.path.join(OUT,'src/App.tsx'),'w',encoding='utf-8').write('''import { useEffect } from "react";
import { LEGACY_FILES } from "./legacyFiles";

// Estrutura da página. Os ecrãs são desenhados pelos módulos em public/legacy,
// que usam estes ids (#nav, #view, #modal-root…). Não mudar os ids sem mudar os módulos.
function Shell() {
  return (
    <>
      <aside id="side" aria-label="Menu principal">
        <div className="brand">
          <a href="https://www.lpjsports.pt" target="_blank" rel="noopener">
            <img className="lpjlogo" src="/logo-lpj-sports.jpg" alt="LPJ Sports.pt" />
          </a>
          <div className="prod">Construction Desk</div>
          <div className="emp" id="emp"></div>
        </div>
        <nav id="nav"></nav>
        <div id="sync"><i></i><span>A ligar aos dados…</span></div>
      </aside>
      <div id="main">
        <header id="top">
          <button className="btn sm" id="menu" type="button" data-act="menu" aria-label="Abrir menu">Menu</button>
          <a id="toplogo" href="https://www.lpjsports.pt" target="_blank" rel="noopener">
            <img className="lpjlogo" src="/logo-lpj-sports.jpg" alt="LPJ Sports.pt" />
          </a>
          <span className="sp"></span>
          <button className="btn sm" id="undo" type="button" data-act="undo" disabled title="Não há nada para anular">Anular</button>
          <button type="button" className="perfbtn" id="perfbtn" data-act="trocarPerfil" title="A sua conta"></button>
          <select id="role" data-ch="role" aria-label="Ver como" style={{ display: "none" }}></select>
          <button className="btn sm" type="button" data-act="theme">Tema</button>
        </header>
        <main id="view"><div className="empty"><h3>A carregar os dados…</h3></div></main>
      </div>
      <div id="modal-root"></div>
      <div id="rgpd" hidden></div>
      <div id="toast" role="status"></div>
    </>
  );
}

// Carrega os módulos uma só vez, por ordem, depois de a estrutura existir.
let started = false;
function loadLegacy() {
  if (started) return;
  started = true;
  const next = (i: number) => {
    if (i >= LEGACY_FILES.length) return;
    const el = document.createElement("script");
    el.src = "/legacy/" + LEGACY_FILES[i];
    el.async = false;
    el.onload = () => next(i + 1);
    el.onerror = () => console.error("Não foi possível carregar " + LEGACY_FILES[i]);
    document.body.appendChild(el);
  };
  next(0);
}

export default function App() {
  useEffect(() => { loadLegacy(); }, []);
  return <Shell />;
}
''')

open(os.path.join(OUT,'package.json'),'w').write(json.dumps({
 "name":"lpj-construction-desk","private":True,"version":"0.1.0","type":"module",
 "scripts":{"dev":"vite","build":"tsc -b && vite build","preview":"vite preview"},
 "dependencies":{"@supabase/supabase-js":"^2.49.0","jspdf":"^2.5.1","pdf-lib":"^1.17.1","react":"^18.3.1","react-dom":"^18.3.1"},
 "devDependencies":{"@types/react":"^18.3.0","@types/react-dom":"^18.3.0","@vitejs/plugin-react":"^4.3.0","typescript":"^5.5.0","vite":"^5.4.0"}},indent=2))
open(os.path.join(OUT,'vite.config.ts'),'w').write('''import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { host: "::", port: 8080 },
});
''')
open(os.path.join(OUT,'tsconfig.json'),'w').write(json.dumps({"compilerOptions":{"target":"ES2020","lib":["ES2020","DOM","DOM.Iterable"],"module":"ESNext","moduleResolution":"bundler","jsx":"react-jsx","strict":True,"skipLibCheck":True,"noEmit":True,"types":["vite/client"]},"include":["src"]},indent=2))
open(os.path.join(OUT,'.env.example'),'w').write('# Copiar para .env (ou definir nas variáveis do projeto no Lovable)\nVITE_SUPABASE_URL=\nVITE_SUPABASE_ANON_KEY=\nVITE_DATA_REGION=União Europeia (Frankfurt)\n')
open(os.path.join(OUT,'.gitignore'),'w').write('node_modules\ndist\n.env\n')
os.makedirs(os.path.join(OUT,'supabase'),exist_ok=True)
shutil.copy('/home/claude/lpj-cd-cloud/supabase/schema.sql',os.path.join(OUT,'supabase/schema.sql'))
open(os.path.join(OUT,'README.md'),'w',encoding='utf-8').write('''# LPJ Construction Desk

Aplicação de gestão de obra (nome provisório). React + Vite, com dados no Supabase.

## Estrutura

- `index.html` e `src/` — React + Vite. `src/App.tsx` desenha a estrutura da página e carrega os ecrãs.
- `public/legacy/*.js` — os ecrãs da aplicação, por módulo, carregados por ordem (lista em `src/legacyFiles.ts`). Partilham variáveis entre si: não mudar a ordem.
- `src/legacy.css` — estilos (cores LPJ Sports).
- `supabase/schema.sql` — base de dados, regras de acesso e funções RGPD. Correr uma vez no SQL Editor.

## Variáveis

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (chave pública) e `VITE_DATA_REGION`. A chave de serviço nunca vai para a app.

## Novos ecrãs

Os ecrãs novos fazem-se em React dentro de `src/`. Os ecrãs existentes passam para React um a um, quando for preciso mexer neles.
''')
# ecrãs em React e estilos extra
ov='/home/claude/lpj-cd-cloud/build/overlay'
shutil.copytree(ov+'/src/react',os.path.join(OUT,'src/react'))
shutil.copy(ov+'/src/App.tsx',os.path.join(OUT,'src/App.tsx'))
if os.path.isdir(ov+'/public'):
    for fn in os.listdir(ov+'/public'): shutil.copy(os.path.join(ov+'/public',fn),os.path.join(OUT,'public',fn))
with open(os.path.join(OUT,'src/legacy.css'),'a',encoding='utf-8') as fh: fh.write('\n'+open(ov+'/css-extra.css',encoding='utf-8').read())
print('ok',files)
