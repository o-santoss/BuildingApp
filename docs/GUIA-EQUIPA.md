# Guia rápido: como pedir alterações à app com o Claude

Este guia é para quem **não programa**. Não precisas de saber Git nem de escrever código: pedes ao Claude em português e ele trata do resto. O Afonso revê tudo antes de entrar na app oficial.

## Quem está no repositório

| Pessoa | Utilizador no GitHub | Papel |
| --- | --- | --- |
| Afonso | `o-santoss` | Dono do repositório. Revê e aprova todos os PRs. |
| Beatriz | `beaunisantos-cmd` | Pede alterações ao Claude. |
| Luís | `luispjasmins-boop` | Pede alterações ao Claude. |

## As 4 palavras que vais ouvir

- **Repositório**: a pasta online (no GitHub) onde está o código da app.
- **main**: a versão oficial da app. Ninguém mexe nela diretamente.
- **Ramo**: a tua cópia de trabalho do main. Cada pessoa tem um só ramo, que dura sempre: `beatriz/trabalho`, `luis/trabalho` e `afonso/trabalho`. Assim ninguém estraga o trabalho dos outros.
- **PR (pull request)**: o pedido para juntar o teu ramo ao main. O Afonso vê, aprova e junta.

## Preparar (só uma vez)

1. Já foste adicionado ao repositório pelo Afonso.
2. Se ainda não aceitaste, vais encontrar um email do GitHub com um convite para o repositório **buildingapp**. Clica em **Accept invitation**.
3. Abre [claude.ai/code](https://claude.ai/code) (ou a app do Claude, separador Code) e entra com a tua conta.
4. Liga o GitHub quando o Claude pedir (botão **Connect GitHub**) e autoriza o acesso ao repositório `o-santoss/buildingapp`.

## Pedir uma alteração (sempre assim)

1. Em claude.ai/code, começa uma **sessão nova** e escolhe o repositório `o-santoss/buildingapp`.
2. Escreve o pedido como falarias com uma pessoa. Quanto mais concreto, melhor:
   - ✅ "No ecrã das Obras, o botão 'Nova obra' devia ficar verde e por cima da lista."
   - ✅ "Na fatura em PDF, acrescenta o NIF do cliente por baixo do nome."
   - ❌ "Melhora a app." (demasiado vago)
3. O Claude põe o teu ramo em dia com o main, explica o que vai fazer, faz a alteração no teu ramo e no fim dá-te o **link para o PR**.
4. Tens sempre **um só PR aberto**. Se já tiveres um à espera do Afonso, as alterações novas entram nesse mesmo PR. Quando o Afonso o juntar, o próximo pedido abre um PR novo.
5. Uma alteração = uma sessão. Para outra coisa diferente, começa outra sessão (o ramo continua a ser o mesmo).

## Ver a alteração antes de entrar na app oficial

1. Abre o link do PR.
2. Passado 1 ou 2 minutos aparece um comentário do **Cloudflare** com o link de pré-visualização do teu ramo. Esse link é sempre o mesmo: podes guardá-lo nos favoritos.
3. Acrescenta `?demo` ao fim do endereço para ver a app com dados de exemplo. Exemplo: `https://...pages.dev/?demo`
4. Se não estiver como querias, volta à **mesma sessão** do Claude e diz o que falta. O link de pré-visualização atualiza sozinho.

A pré-visualização **não** mexe nos dados reais da empresa. Podes experimentar à vontade.

## Depois

- O Afonso revê o PR. Se pedir alguma mudança, aparece no PR: copia o comentário para a sessão do Claude e ele trata.
- Quando o Afonso aprova e junta, a alteração vai para a app oficial em poucos minutos. O teu ramo não se apaga: continuas a trabalhar nele.

## Regras de ouro

- Nunca escrevas palavras-passe, chaves ou dados de clientes no chat.
- Não peças alterações à base de dados (tabelas, permissões) sem falar primeiro com o Afonso.
- Se o Claude disser que algo falhou e não perceberes, manda o link do PR ao Afonso.
- Na dúvida, pergunta ao Claude: "Explica-me isto como se eu não soubesse nada de programação."
