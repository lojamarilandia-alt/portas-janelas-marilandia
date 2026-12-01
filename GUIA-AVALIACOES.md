# Avaliações e perguntas: guia rápido em 3 passos

Enquanto as chaves não forem coladas, o site continua igual e os formulários não aparecem.

## Passo 1: criar o banco gratuito

1. Crie uma conta em <https://supabase.com> e um projeto no plano **Free**. Região sugerida: **South America (São Paulo)**.
2. Abra **SQL Editor**, cole todo o conteúdo de [`supabase/instalar.sql`](supabase/instalar.sql) e clique em **Run**.

## Passo 2: criar o seu acesso ao painel

1. Em **Authentication → Users**, clique em **Add user → Create new user**, informe um e-mail seu e uma senha forte e marque **Auto Confirm User**.
2. Volte ao **SQL Editor**, troque `SEU-EMAIL` pelo e-mail que você acabou de cadastrar e rode:

   ```sql
   insert into public.lojistas (user_id)
   select id from auth.users where email = 'SEU-EMAIL'
   on conflict do nothing;
   ```

   O resultado precisa indicar 1 linha inserida.
3. Em **Authentication**, nas configurações de cadastro, desligue **Allow new users to sign up**.

## Passo 3: colar as chaves no site

1. No Supabase, clique em **Connect** e copie a **Project URL** e a **Publishable key** (`sb_publishable_...`).
2. No GitHub, edite [`assets/js/avaliacoes-config.js`](assets/js/avaliacoes-config.js), cole os dois valores entre as aspas e salve (**Commit changes**) na branch `main`.
3. Espere cerca de 10 minutos, faça uma pergunta de teste em qualquer produto e aprove em <https://portasejanelasmarilandia.com.br/admin-duvidas/>.

> **Nunca** cole no site a chave secreta (`sb_secret_...` ou `service_role`) nem a sua senha. A chave publishable pode ficar pública: quem protege os dados são as regras do banco.

## No dia a dia

| Botão | O que faz |
|---|---|
| Responder e publicar | Publica com o selo "Resposta da Loja" e a data |
| Aprovar sem resposta | Publica só a mensagem do cliente |
| Excluir | Tira da fila ou do site; fica recuperável na aba Excluídos |
| Apagar para sempre | Remove de vez (pede um segundo clique) |

- O painel não avisa quando chega mensagem nova: abra-o com frequência.
- **Regras do Google:** publique avaliações verdadeiras, positivas ou negativas. Não crie avaliações, não escolha só as boas e não ofereça vantagem em troca delas.
- As estrelas entram nos dados estruturados (JSON-LD) só quando há avaliação aprovada. Depois da primeira, teste a página no [Teste de resultados avançados](https://search.google.com/test/rich-results). O Google decide se e quando mostra as estrelas.
- Os dados estruturados não enviam avaliações ao Merchant Center; as estrelas de anúncios dependem do programa de avaliações de produto do próprio Merchant Center.
- **Plano gratuito:** o Supabase pausa projetos com pouca atividade por 7 dias. Se isso acontecer, abra o painel do Supabase e clique em **Resume project**.
- **Pedido de exclusão (LGPD):** localize a mensagem no painel, clique em Excluir e depois em Apagar para sempre.
- **Spam:** o banco aceita no máximo 15 envios por minuto e 500 pendentes no total. Em um ataque, o site oferece o WhatsApp enquanto o limite estiver atingido.
