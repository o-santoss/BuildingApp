# LPJ Construction Desk: código para o repositório Git

Este pacote tem o código da app tal como está a 15/12/2026, já com o menu do computador recolhido e o perfil do encarregado. Serve para criar o repositório, onde vamos passar a trabalhar todos ao mesmo tempo.

## O que vai para o repositório

Recomendo pôr **esta pasta inteira** no repositório, como ponto de partida.

| Pasta | O que é |
| --- | --- |
| `src/` | App em React + TypeScript + Vite. Os ecrãs novos estão em `src/react/`. `src/App.tsx` monta a estrutura. |
| `src/legacy.css` | Cores e estilos (LPJ Sports). |
| `public/legacy/*.js` | Ecrãs antigos em JavaScript simples, carregados por ordem (`src/legacyFiles.ts`). Partilham variáveis: não mudar a ordem. Ligam-se ao React pela ponte `window.LPJ` (`src/react/bridge.ts`). |
| `supabase/schema.sql` | Base de dados: tabelas, regras de acesso (RLS) e funções. Pode correr-se mais de uma vez. |
| `supabase/functions/` | Funções Deno (ligação ao TOConline). |
| `supabase/testes/` | Testes da base de dados em SQL. Cada teste tem os erros esperados indicados no início. |
| `testes-app/` | 28 testes da app com Playwright. |
| `ferramentas/geracao-antiga/` | Scripts com que eu gerava esta pasta (só como referência). **Não são precisos para trabalhar.** |

## Arrancar

```
npm install
cp .env.example .env      # preencher VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:8080
```

Para ver a app sem contas e só com dados de exemplo, abra-a com `?demo` no fim do endereço, por exemplo `http://localhost:8080/?demo`.

## Regras que não se podem quebrar

- A chave `service_role` do Supabase **nunca** vai para a app nem para o repositório. Só se usa nos segredos das funções (`supabase secrets set`).
- O `.env` não vai para o Git (já está no `.gitignore`).
- O encarregado nunca vê valores. A base de dados garante isto, não só a app.
- Os dados de exemplo só existem no modo de demonstração.
- Nada vai para as contas reais nem para produção sem aprovação da Beatriz e do Luís.

## Antes de correr os testes

Os testes ainda têm caminhos absolutos do meu ambiente (`/home/claude/...`) e esperam a app em `http://localhost:8769`. É preciso trocar esses caminhos pelos do repositório. Os testes SQL correm num PostgreSQL 16 local: primeiro `supabase/testes/stub.sql`, depois `supabase/schema.sql`, depois o teste.

## Daqui para a frente

Quando o repositório estiver criado, passo a trabalhar diretamente nele, num ramo meu. Cada alteração entra por pull request, para ninguém apagar o trabalho dos outros. Os scripts de `ferramentas/geracao-antiga` deixam de ser usados.

Base de dados de produção: Supabase, projeto "LPJ Construction Desk", região eu-central-1 (Frankfurt).
