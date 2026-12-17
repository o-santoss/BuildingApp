# LPJ Construction Desk

Aplicação de gestão de obra (nome provisório). React + Vite, com dados no Supabase.

## Estrutura

- `index.html` e `src/` — React + Vite. `src/App.tsx` desenha a estrutura da página e carrega os ecrãs.
- `public/legacy/*.js` — os ecrãs da aplicação, por módulo, carregados por ordem (lista em `src/legacyFiles.ts`). Partilham variáveis entre si: não mudar a ordem.
- `src/legacy.css` — estilos (cores LPJ Sports).
- `supabase/migrations/` — base de dados, regras de acesso e funções RGPD, uma migração por alteração (ver `supabase/LEIA-ME.md`).
- `testes-app/` e `supabase/testes/` — testes da app e da base de dados, que correm em cada PR.

## Variáveis

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (chave pública) e `VITE_DATA_REGION`. Nas pré-visualizações do Cloudflare usam-se as mesmas; se existirem `VITE_SUPABASE_URL_STAGING` e `VITE_SUPABASE_ANON_KEY_STAGING`, ligam antes ao Supabase de staging. A chave de serviço nunca vai para a app.

## Novos ecrãs

Os ecrãs novos fazem-se em React dentro de `src/`. Os ecrãs existentes passam para React um a um, quando for preciso mexer neles.
