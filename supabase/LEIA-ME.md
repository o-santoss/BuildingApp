# Base de dados: migrações, staging e testes

## Migrações com versão

A base de dados está descrita em `supabase/migrations/`, um ficheiro por alteração, por ordem de data:

```
supabase/migrations/20261216000000_estado_inicial.sql   ← o antigo supabase/schema.sql, tal como estava a 16/12/2026
supabase/migrations/AAAAMMDDHHMMSS_o_que_muda.sql       ← cada alteração nova
```

Regras:

- **Nunca se muda uma migração que já foi aplicada.** Para corrigir, cria-se uma migração nova.
- Cada alteração à base de dados é uma migração nova, num PR marcado com "⚠️ Mexe na base de dados".
- O nome começa pela data e hora (14 algarismos), para ficarem por ordem.

## Ambientes

| Ambiente | App | Base de dados | Como recebe as migrações |
| --- | --- | --- | --- |
| Local | `npm run dev` | (opcional) Supabase local | `supabase db reset` |
| Staging | Pré-visualização de cada ramo no Cloudflare | Supabase de staging, só dados fictícios | Sozinha, em cada PR que mexa em `supabase/migrations` (GitHub Actions › Staging) |
| Produção | Publicada a partir do `main` | Supabase de produção (Frankfurt) | À mão pelo Afonso, depois de a Beatriz e o Luís aprovarem |

As pré-visualizações do Cloudflare ligam-se ao staging quando o Cloudflare tem as variáveis
`VITE_SUPABASE_URL_STAGING` e `VITE_SUPABASE_ANON_KEY_STAGING` (ver `vite.config.ts`).
Sem elas, usam a mesma base do `main` (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`). O `main`
usa sempre estas. Em qualquer pré-visualização ligada a uma base, a app mostra uma faixa a avisar.

### Por agora (17/12/2026): uma só base de dados

Enquanto não houver dados de clientes, as pré-visualizações usam o **mesmo Supabase** que o `main`
(decisão do Afonso): sem `VITE_SUPABASE_URL_STAGING`, usam `VITE_SUPABASE_URL` e
`VITE_SUPABASE_ANON_KEY`, que o Cloudflare já tem (ver `vite.config.ts`). Os segredos `STAGING_*` **não** se põem no GitHub, para as migrações
dos PRs não se aplicarem sozinhas a essa base. Antes de entrarem os primeiros clientes, cria-se um
Supabase de staging separado e criam-se as duas variáveis `_STAGING` no Cloudflare.

## Passar a produção para as migrações (uma vez só)

A produção já tem tudo o que está em `20261216000000_estado_inicial.sql`. Para o Supabase saber
que essa migração já está aplicada, sem a correr outra vez, o Afonso corre uma vez:

```
supabase link --project-ref <referência do projeto de produção>
supabase migration repair --status applied 20261216000000
supabase migration list        # deve mostrar 20261216000000 como aplicada
```

A partir daí, para aplicar migrações novas à produção: `supabase db push` (depois do merge e da aprovação).

## Testes SQL

Correm sozinhos em cada PR (GitHub Actions › Testes › Testes SQL). Para correr à mão, com um
PostgreSQL 16 local:

```
python3 supabase/testes/correr.py            # todos
python3 supabase/testes/correr.py rls equip  # só alguns
```

Cada teste começa numa base vazia: `stub.sql` (imita o Supabase), depois todas as migrações,
depois o teste. Um teste passa quando cada coluna `"esperado X"` vale X e os erros provocados
de propósito são exatamente os de `supabase/testes/esperado/<teste>.erros`. Quando um teste
muda de propósito, atualiza-se com `python3 supabase/testes/correr.py --guardar <teste>` e
confirma-se a diferença no PR.

## Funções do servidor

A função `toconline` (fase 2) saiu do `main` na fase 0 e está guardada no ramo
`arquivo/fases-2-e-3`. As tabelas e funções SQL do TOConline e da IA continuam na base de dados,
para não se perderem dados; voltam a ser usadas nas fases 2 e 3.
