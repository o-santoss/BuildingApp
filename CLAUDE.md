# Regras do projeto para o Claude

Este repositório é a app **LPJ Construction Desk** (React + Vite + TypeScript, dados no Supabase).
Trabalham nele o Afonso (`o-santoss`, programador, dono do repositório) e duas pessoas que **não são programadoras** e que pedem alterações ao Claude em português: Beatriz (`beaunisantos-cmd`) e Luís (`luispjasmins-boop`). Lê este ficheiro todo antes de mexer em código.

## Como falar com quem pede

- Responde sempre em **português de Portugal**, simples, sem jargão. Se usares um termo técnico (ramo, PR, build), explica-o numa frase.
- Antes de começar uma alteração maior do que uma linha, diz em 2 ou 3 frases o que vais fazer e em que ecrã a pessoa vai notar a diferença.
- Se o pedido for ambíguo, escolhe a leitura mais provável, diz qual escolheste e avança.
- Nunca peças à pessoa para correr comandos Git ou de terminal. O Git é contigo.

## Fluxo de trabalho (obrigatório)

Cada pessoa tem **um só ramo de trabalho**, que dura sempre (ramo = uma cópia de trabalho do `main`):

| Pessoa | GitHub | Ramo |
| --- | --- | --- |
| Afonso | `o-santoss` | `afonso/trabalho` |
| Beatriz | `beaunisantos-cmd` | `beatriz/trabalho` |
| Luís | `luispjasmins-boop` | `luis/trabalho` |

Usa sempre o ramo da pessoa que está a pedir, mesmo que a sessão tenha começado noutro ramo. Nunca trabalhes no ramo de outra pessoa.

1. **Nunca** faças commit nem push para o `main`. O `main` está protegido e é o que está publicado.
2. **No início de cada pedido**, põe o ramo da pessoa em dia com o `main`:
   `git fetch origin && git checkout <ramo>` (se o ramo ainda não existir: `git checkout -b <ramo> origin/main`), depois `git pull origin <ramo>` e `git merge origin/main`.
   Se houver conflitos, resolve-os, corre o build e explica à pessoa em 2 frases o que aconteceu.
3. Faz alterações **pequenas e focadas**: cada pedido é **um commit** (ou poucos) no ramo, com uma mensagem clara. Não aproveites para "arrumar" outro código.
4. Antes de cada push, corre `npm ci` (se ainda não houver `node_modules`) e `npm run build`. **O build tem de passar.** Depois `git push origin <ramo>` (sem force-push, nunca).
5. **Um PR aberto de cada vez por ramo.** Vê se já há um PR aberto deste ramo para o `main`:
   - se houver, os commits novos entram nesse PR sozinhos: acrescenta à descrição do PR uma linha com o que mudou;
   - se não houver, abre um com o modelo de `.github/pull_request_template.md`, em português simples, e pede revisão a `o-santoss`.
6. Dá à pessoa o link do PR. O link de **pré-visualização** do ramo é sempre o mesmo (por exemplo `https://luis-trabalho-buildingapp.<conta>.workers.dev/`) e atualiza-se 1 ou 2 minutos depois de cada push.
7. Se o Afonso pedir mudanças no PR, faz commits novos no mesmo ramo.
8. Só o Afonso faz merge, e sempre com **"Create a merge commit"** (não "Squash"), para os ramos de trabalho continuarem a juntar-se ao `main` sem conflitos. Nunca faças merge de um PR, nem o aproves.
9. Depois de o Afonso fazer merge, o ramo **não se apaga**: continua a ser usado. O passo 2 traz o `main` para o ramo no pedido seguinte.
10. Se a pessoa pedir duas coisas sem ligação entre si e o PR já for grande (mais de ~5 pedidos ou ~400 linhas), sugere-lhe pedir ao Afonso para rever e juntar o PR antes de continuar.

## Estrutura do código

| Pasta | O que é |
| --- | --- |
| `src/` | React + TypeScript. Ecrãs novos em `src/react/`. `src/App.tsx` monta a estrutura. |
| `src/legacy.css` | Cores e estilos (LPJ Sports). |
| `public/legacy/*.js` | Ecrãs antigos em JavaScript simples, carregados por ordem (`src/legacyFiles.ts`). Partilham variáveis: **não mudar a ordem**. Ligam-se ao React pela ponte `window.LPJ` (`src/react/bridge.ts`). |
| `supabase/migrations/` | Base de dados: tabelas, regras de acesso (RLS) e funções, uma migração por alteração (ver `supabase/LEIA-ME.md`). Nunca mudar uma migração já aplicada: criar uma nova. |
| `supabase/testes/` | Testes SQL (`python3 supabase/testes/correr.py`). |
| `testes-app/` | Testes Playwright (`npm run testes:app`). Os que ainda não estão em dia estão em `testes-app/por-atualizar.txt`. |
| `.github/workflows/` | Testes automáticos em cada PR e migrações no Supabase de staging. |
| `ferramentas/geracao-antiga/` | Só referência. Não usar nem alterar. |

- Ecrãs novos fazem-se em React em `src/react/`. Um ecrã antigo só passa para React quando for preciso mexer nele.
- A navegação usa `#` no endereço (por exemplo `#obras`, `#obra-<id>`).
- O modo de demonstração (`?demo`) foi retirado. Para ver a app, entrar com uma conta (as pré-visualizações usam a mesma base de dados do `main`). Os testes da app usam um modo local com dados de exemplo que só existe no build dos testes (`VITE_MODO_LOCAL`).
- **Fases 2 e 3 (TOConline, IA, mapas, 3D, IFC e BIM) não estão no `main`.** O código antigo está guardado no ramo `arquivo/fases-2-e-3` (não se trabalha nele nem se apaga). Não voltes a pôr estas funções na app sem o Afonso pedir.

## Regras que não se podem quebrar

- A chave `service_role` do Supabase **nunca** vai para a app nem para o repositório. Nenhum ficheiro `.env` entra no Git.
- O encarregado **nunca** vê valores (preços, custos, faturação). A base de dados garante isto, não só a app: não enfraqueças regras de acesso (RLS).
- Os dados de exemplo só existem no modo local dos testes, nunca nas contas.
- **Base de dados e funções (`supabase/`)**: não alteres sem a pessoa pedir explicitamente. Se alterares, escreve no topo da descrição do PR: "⚠️ Mexe na base de dados" e explica o quê. Cada alteração é uma migração nova em `supabase/migrations/`. Aplica-se sozinha ao Supabase de staging; na produção, só o Afonso a aplica, à mão.
- Nada vai para as contas reais nem para produção sem aprovação da Beatriz e do Luís.
- Não adiciones bibliotecas novas (`npm install <coisa>`) sem dizer porquê no PR.

## Comandos

```
npm ci            # instalar dependências (usa o package-lock.json)
npm run dev       # app em http://localhost:8080
npm run build     # verificação de tipos + build; tem de passar antes de cada PR
npm run testes:app   # testes Playwright da app
python3 supabase/testes/correr.py   # testes SQL (precisa de PostgreSQL 16)
```

Os testes correm sozinhos em cada PR (GitHub Actions). Se um teste falhar no PR, corrige antes de pedir revisão.
