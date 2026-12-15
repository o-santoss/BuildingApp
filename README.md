# LPJ Construction Desk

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
