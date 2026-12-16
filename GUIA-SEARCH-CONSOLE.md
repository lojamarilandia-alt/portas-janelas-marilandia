# Ligar as palavras-chave do Google ao painel

Este repositório é público: **nunca** salve aqui o arquivo JSON, senha ou token.
Cole-os somente em Supabase > Edge Functions > Secrets.

## 1. Publicar a função (uma vez)
Supabase > Edge Functions > Deploy a new function > Via Editor. Nome: `gsc`.
Cole o conteúdo de `supabase/functions/gsc/index.ts` e clique em Deploy.
Nos detalhes da função, desligue a opção "Verify JWT" (pode aparecer como "Verify JWT with legacy secret") (a própria função confere se é lojista).

## 2. Criar a chave no Google (com a conta dona do Search Console)
1. Abra console.cloud.google.com e crie um projeto (ex.: `painel-marilandia`).
2. APIs e serviços > Biblioteca > "Google Search Console API" > Ativar.
3. IAM e administrador > Contas de serviço > Criar conta de serviço. Nome: `painel`. Não precisa de papel nenhum.
4. Abra a conta criada > Chaves > Adicionar chave > Criar nova > JSON. Um arquivo será baixado.
5. Copie o e-mail da conta (termina em `.iam.gserviceaccount.com`).
6. No Search Console > Configurações > Usuários e permissões > Adicionar usuário.
   Cole o e-mail e escolha **Restrito** (só leitura).
7. No Supabase > Edge Functions > Secrets, crie `GSC_SERVICE_ACCOUNT` e cole o texto inteiro do JSON.
8. Apague o arquivo baixado e atualize o painel.

## Plano B: se o passo 6 disser "email not found"
É uma falha do Google relatada em 2026 com contas de serviço novas. Use a sua própria conta:
1. No mesmo projeto: Google Auth Platform (tela de consentimento) > Externo, preencha nome e e-mail,
   e em Público-alvo clique em **Publicar app** (em modo de teste o token vence em 7 dias).
2. Clientes > Criar cliente > Aplicativo da Web. Em URIs de redirecionamento, adicione
   `https://developers.google.com/oauthplayground`.
3. Abra developers.google.com/oauthplayground > engrenagem > "Use your own OAuth credentials"
   e cole o ID e a chave secreta do cliente.
4. No campo de escopo, digite `https://www.googleapis.com/auth/webmasters.readonly` > Authorize APIs.
   Entre com a conta do Search Console (no aviso de app não verificado: Avançado > continuar).
5. Clique em "Exchange authorization code for tokens" e copie o **Refresh token**.
6. No Supabase Secrets, crie `GSC_CLIENT_ID`, `GSC_CLIENT_SECRET` e `GSC_REFRESH_TOKEN`.
