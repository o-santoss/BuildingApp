#!/bin/bash
set -e
T=/home/claude/lpj-cd-cloud/test/lov; P=/home/claude/lpj-cd-lovable
ES=/opt/npm-tools/node_modules/.bin/esbuild
for v in dist distlocal; do rm -rf $T/$v; mkdir -p $T/$v; cp -r $P/public/* $T/$v/; done
python3 - <<'PY'
s=open('/home/claude/lpj-cd-lovable/src/main.tsx').read()
i=s.find('// Ligação ao Supabase');j=s.find('createRoot(')
open('/home/claude/lpj-cd-lovable/src/main-localtest.tsx','w').write(s[:i]+s[j:])
h=open('/home/claude/lpj-cd-lovable/index.html',encoding='utf-8').read()
open('/home/claude/lpj-cd-cloud/test/lov/dist/index.html','w',encoding='utf-8').write(h.replace('<script type="module" src="/src/main.tsx"></script>','<link rel="stylesheet" href="/assets/main.css"><script type="module" src="/assets/main.js"></script>'))
open('/home/claude/lpj-cd-cloud/test/lov/distlocal/index.html','w',encoding='utf-8').write(h.replace('<script type="module" src="/src/main.tsx"></script>','<link rel="stylesheet" href="/assets/main-localtest.css"><script type="module" src="/assets/main-localtest.js"></script>'))
PY
cd $P
A="--bundle --format=esm --jsx=automatic --loader:.css=css --alias:@supabase/supabase-js=$T/supabase-stub.js --alias:jspdf=$T/jspdf-stub.js"
NODE_PATH=/opt/npm-tools/node_modules $ES src/main.tsx $A --outdir=$T/dist/assets "--define:import.meta.env.VITE_SUPABASE_URL=\"https://x.supabase.co\"" "--define:import.meta.env.VITE_SUPABASE_ANON_KEY=\"anon\"" "--define:import.meta.env.VITE_DATA_REGION=\"UE\"" --log-level=warning
NODE_PATH=/opt/npm-tools/node_modules $ES src/main-localtest.tsx $A --outdir=$T/distlocal/assets --log-level=warning
rm src/main-localtest.tsx
echo BUILD_OK
pkill -f "http.server 876[89]" || true
cd $T && (nohup python3 -m http.server 8768 --directory dist >/tmp/s8.log 2>&1 &) && (nohup python3 -m http.server 8769 --directory distlocal >/tmp/s9.log 2>&1 &) && sleep 1
