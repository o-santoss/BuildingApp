# Regras do projeto para o Claude

Este repositório é a app **LPJ Construction Desk** (React + Vite + TypeScript, dados no Supabase).
Trabalham nele o Afonso (`o-santoss`, programador, dono do repositório) e duas pessoas que **não são programadoras** e que pedem alterações ao Claude em português: Beatriz (`beaunisantos-cmd`) e Luís (`luispjasmins-boop`). Lê este ficheiro todo antes de mexer em código.

## Como falar com quem pede

- Responde sempre em **português de Portugal**, simples, sem jargão. Se usares um termo técnico (ramo, PR, build), explica-o numa frase.
- Antes de começar uma alteração maior do que uma linha, diz em 2 ou 3 frases o que vais fazer e em que ecrã a pessoa vai notar a diferença.
- Se o pedido for ambíguo, escolhe a leitura mais provável, diz qual escolheste e avança.
- Nunca peças à pessoa para correr comandos Git ou de terminal. O Git é contigo.

## Fluxo de trabalho (obrigatório)

1. **Nunca** faças commit nem push para o `main`. O `main` está protegido e é o que está publicado.
2. Começa sempre a partir do `main` mais recente: `git fetch origin main && git checkout -b <ramo> origin/main`.
   Nome do ramo: `<nome-da-pessoa>/<descricao-curta>`, por exemplo `beatriz/botao-exportar-pdf` ou `luis/nif-na-fatura`.
3. Faz alterações **pequenas e focadas**: um pedido = um ramo = um PR. Não aproveites para "arrumar" outro código.
4. Antes de abrir o PR, corre `npm ci` (se ainda não houver `node_modules`) e `npm run build`. **O build tem de passar.**
5. Abre o pull request para o `main` com o modelo de `.github/pull_request_template.md`, em português simples, e pede revisão a `o-santoss`.
6. Dá à pessoa o link do PR e explica que daqui a 1 ou 2 minutos aparece lá um comentário do Cloudflare Pages com o link de **pré-visualização**, onde pode experimentar a alteração.
7. Se o Afonso pedir mudanças no PR, faz commits novos **no mesmo ramo** (sem force-push).
8. Se o `main` mudou entretanto e há conflitos, junta o `main` ao ramo (`git merge origin/main`), resolve, volta a correr o build e explica à pessoa o que aconteceu.
9. Só o Afonso faz merge. Nunca faças merge de um PR, nem o aproves.

## Estrutura do código

| Pasta | O que é |
| --- | --- |
| `src/` | React + TypeScript. Ecrãs novos em `src/react/`. `src/App.tsx` monta a estrutura. |
| `src/legacy.css` | Cores e estilos (LPJ Sports). |
| `public/legacy/*.js` | Ecrãs antigos em JavaScript simples, carregados por ordem (`src/legacyFiles.ts`). Partilham variáveis: **não mudar a ordem**. Ligam-se ao React pela ponte `window.LPJ` (`src/react/bridge.ts`). |
| `supabase/schema.sql` | Base de dados: tabelas, regras de acesso (RLS) e funções. |
| `supabase/functions/` | Funções Deno (ligação ao TOConline). |
| `supabase/testes/` | Testes SQL. |
| `testes-app/` | Testes Playwright (ainda com caminhos antigos, ver `LEIA-ME-GIT.md`). |
| `ferramentas/geracao-antiga/` | Só referência. Não usar nem alterar. |

- Ecrãs novos fazem-se em React em `src/react/`. Um ecrã antigo só passa para React quando for preciso mexer nele.
- A navegação usa `#` no endereço (por exemplo `#obras`, `#obra-<id>`).
- Para ver a app sem contas, abrir com `?demo` no fim do endereço (por exemplo `http://localhost:8080/?demo`).

## Regras que não se podem quebrar

- A chave `service_role` do Supabase **nunca** vai para a app nem para o repositório. Nenhum ficheiro `.env` entra no Git.
- O encarregado **nunca** vê valores (preços, custos, faturação). A base de dados garante isto, não só a app: não enfraqueças regras de acesso (RLS).
- Os dados de exemplo só existem no modo de demonstração.
- **Base de dados e funções (`supabase/`)**: não alteres sem a pessoa pedir explicitamente. Se alterares, escreve no topo da descrição do PR: "⚠️ Mexe na base de dados" e explica o quê. Estas alterações não se aplicam sozinhas: o Afonso corre-as à mão no Supabase.
- Nada vai para as contas reais nem para produção sem aprovação da Beatriz e do Luís.
- Não adiciones bibliotecas novas (`npm install <coisa>`) sem dizer porquê no PR.

## Comandos

```
npm ci            # instalar dependências (usa o package-lock.json)
npm run dev       # app em http://localhost:8080
npm run build     # verificação de tipos + build; tem de passar antes de cada PR
```
