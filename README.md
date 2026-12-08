# Portfólio — Ana Paula de Lima Lysyk

Sou Analista de Testes Pleno. Meu trabalho combina testes funcionais e exploratórios, investigação de falhas em APIs e integrações, evidências e automação com Playwright/TypeScript.

**Projetos autorais:** Prumo QA (código privado, [publicações e versões](https://github.com/AnaPLysyk/Prumo-QA-Releases)), Prumo QA Lab (laboratório de testes controlados, código privado) e este portfólio (código público). Não publico código nem dados de antigos empregadores.

Este repositório mantém o portfólio público da Ana e a base de uma plataforma em que cada conta possui seu próprio portfólio. A página visual ainda utiliza o protótipo aprovado dentro de um iframe; ele foi conectado à API sem redesenhar o layout.

Aplicação web do portfólio profissional com editor visual e API própria.

## Status

### Front-end
Baseline visual concluído para seguir com a arquitetura do produto.

O front já cobre:
- portfólio público;
- tema claro/escuro;
- responsividade e prévia por aparelho;
- editor visual;
- catálogo inicial com dez tipos de site, segmentos e segmentos personalizados;
- criação, edição, duplicação, exclusão e organização de seções simples de texto;
- edição de texto/estilos;
- elementos livres;
- assistente visual;
- fluxo de visualizar/editar.

O cadeado permite criar uma conta com confirmação por e-mail, entrar com senha, código de acesso ou Google e recuperar a senha. No primeiro login Google, a pessoa pode criar uma senha própria do Prumo por código enviado ao e-mail verificado; a senha do Google nunca é solicitada nem recebida. Depois, o login por e-mail e senha funciona sem conexão Google. Cada sessão pode ser encerrada individualmente; alterar ou redefinir a senha encerra as demais sessões. O editor mantém `localStorage` apenas como cache de prévia; ao confirmar, o estado visual é enviado ao backend e publicado no PostgreSQL. Outro navegador carrega o estado publicado pela API.

Em desenvolvimento local, a administradora padrão usa `ana@ana.com` e `dev123`. Em produção, credenciais e segredos ficam somente nas variáveis privadas do servidor. Senhas são armazenadas com `scrypt`; o JWT expira em duas horas e sua sessão pode ser revogada no servidor.

### Backend
Base implementada:

- Fastify + TypeScript;
- contrato OpenAPI;
- Swagger UI;
- autenticação JWT;
- confirmação de cadastro, códigos de acesso e recuperação de senha por e-mail via Brevo;
- login Google OAuth no servidor, com state de uso único e PKCE;
- vinculação de conta Google somente após autenticação e confirmação do mesmo e-mail;
- listagem e revogação individual de sessões;
- leitura pública do portfólio;
- save autenticado com controle de revisão;
- endpoint do assistente;
- repositório PostgreSQL (com `DATABASE_URL`) ou em memória (testes locais).

## Stack

Front:
- React
- TypeScript
- Vite
- CSS responsivo

Backend:
- Node.js
- TypeScript
- Fastify
- OpenAPI / Swagger
- JWT

Persistência:
- PostgreSQL (Neon), com repositório em memória nos testes

## Desenvolvimento local

Instale as dependências:

```bash
npm install
```

### Front-end

```bash
npm run dev:front
```

Acesse:

```text
http://localhost:5173
```

### API

Crie o arquivo local de ambiente:

PowerShell:

```powershell
Copy-Item .env.example .env
```

Para persistência local ou Neon, configure URLs separadas das usadas em produção:

```env
DATABASE_URL=postgresql://...
DATABASE_URL_UNPOOLED=postgresql://...
ADMIN_EMAIL=seu-email
ADMIN_PASSWORD=sua-senha-forte
JWT_SECRET=um-segredo-com-pelo-menos-32-caracteres
BREVO_API_KEY=chave-da-api
EMAIL_FROM=remetente-verificado-no-brevo
EMAIL_FROM_NAME=Prumo | G3
GOOGLE_CLIENT_ID=cliente-oauth
GOOGLE_CLIENT_SECRET=segredo-oauth
```

Brevo e Google são opcionais no desenvolvimento local; os respectivos fluxos só funcionam quando configurados. Para Google, o callback local é `http://127.0.0.1:3333/api/v1/auth/google/callback`.

Suba a API:

```bash
npm run dev:api
```

API:

```text
http://localhost:3333
```

Swagger:

```text
http://localhost:3333/docs
```

Health:

```text
http://localhost:3333/api/v1/health
```

Crie as tabelas antes do primeiro uso com PostgreSQL. Primeiro veja em qual banco o comando vai cair e o que falta aplicar — `db:migrate:check` não escreve nada:

```bash
npm run db:migrate:check
npm run db:migrate
```

`db:migrate:check` imprime `MIGRATION_APLICADA`/`MIGRATION_PENDENTE` por arquivo, a linha `AMBIENTE | banco=...` e sai com código 1 quando há pendência. O schema que essas migrations produzem está medido em `docs/inventario-banco.json`; `npm run db:inventario:check` falha se o conjunto de arquivos deixar de gerar aquele estado.

Sem `DATABASE_URL`, a API usa memória somente para desenvolvimento e testes.

## Plataforma multiusuário

- `POST /api/v1/auth/register` cria conta e portfólio inicial;
- `POST /api/v1/auth/register/verify` confirma o e-mail e cria a sessão;
- `POST /api/v1/auth/login` cria sessão revogável por senha;
- `/api/v1/auth/login/code` permite solicitar e validar um código de acesso;
- `/api/v1/auth/password/forgot` e `/api/v1/auth/password/reset` recuperam a senha;
- `/api/v1/auth/google` inicia OAuth; `/api/v1/auth/google/session` troca o ticket de uso único por uma sessão;
- `/api/v1/auth/sessions` lista sessões, e `/api/v1/auth/sessions/:id` revoga uma sessão;
- `PUT /api/v1/auth/password` altera a senha autenticada;
- `GET/PUT /api/v1/me/sites/rascunho` acessa somente o rascunho do site da sessão;
- `GET /api/v1/sites/{endereco}` expõe somente conteúdo publicado;
- `/api/v1/admin/usuarios` permite à administradora listar, bloquear, revogar sessões e remover (logicamente) contas; `/api/v1/admin/sites` gerencia os sites;
- a conta comum só edita os próprios sites pelas rotas `/api/v1/me/sites/...`; as escritas administrativas de um site exigem autorização de edição da dona.

O endereço público individual pode ser aberto como `/p/endereco` ou `/?portfolio=endereco` quando frontend e API estiverem no mesmo Web Service.

### Documentação da ferramenta

- `/documentacao` é a documentação pública, ligada na tela de login, com objetivo, primeiros passos, recursos, publicação, planos, segurança e dúvidas frequentes. Não expõe infraestrutura interna, credenciais nem dados pessoais;
- a aba **Comercial → Infraestrutura** reúne o diagnóstico medido, o inventário editável dos componentes, a documentação técnica da stack e o Swagger incorporado;
- `/docs` continua sendo a interface Swagger/OpenAPI gerada a partir das rotas reais da API.

### Assinatura com Pix manual

A primeira versão comercial não integra intermediador financeiro e não realiza cobrança automática. A conta comum tem 30 dias gratuitos a partir da primeira publicação e, depois, pode aceitar o plano **Site no ar**, de R$ 19,90 por mês para um site. A administradora configura o Pix na área **Comercial**. A pessoa aceita a proposta, faz o Pix fora do sistema e informa o nome de quem pagou; somente a administradora, depois da conferência bancária, confirma e libera 30 dias de assinatura.

- rascunhos continuam disponíveis sem assinatura e nunca são apagados por vencimento;
- sites que já estavam publicados são preservados pela cortesia de transição da migration `009`;
- aceitar a assinatura e informar o pagamento são etapas separadas, e nenhuma delas libera publicação sozinha;
- confirmação repetida é impedida por transação atômica no PostgreSQL;
- pagamentos, renovações, vencimentos, cortesias e ações administrativas ficam no histórico;
- solicitações usam um contrato neutro e guardam o método `pix_manual`, permitindo adicionar um adaptador Asaas futuramente sem refazer as telas ou a regra de acesso.

O plano oferecido hoje não inclui criação personalizada nem manutenção pela equipe: a pessoa edita o próprio conteúdo, e a mensalidade serve para manter o site disponível e permitir novas edições e publicações. Planos antigos permanecem apenas no histórico e na administração, indisponíveis para novas contratações.

Em desenvolvimento sem PostgreSQL, o mesmo fluxo usa o repositório em memória. A migration `010-pix-manual.sql` atualiza bancos que já receberam a fundação comercial anterior.

### Assistente configurável

A tela `IA` reúne a chave geral, a permissão para usar o conteúdo publicado do portfólio, a busca e a lista de fluxos. O editor visual trabalha somente com `pergunta`, `resposta`, `condicao` e `ligacao`, com teste integrado. O usuário salva um rascunho privado e publica somente quando estiver pronto.

O motor não usa IA externa. Ele normaliza a pergunta, calcula uma pontuação determinística de correspondência, aplica o percentual mínimo de cada bloco e segue as conexões do fluxo. O conhecimento do portfólio só é consultado quando `usePortfolioKnowledge` está ligado; sem correspondência, o assistente usa a mensagem alternativa registrada. Conhecimentos legados são preservados e migrados para fluxos quando o documento ainda não possui `flows`.

- `GET/PUT /api/v1/me/assistant` lê e salva o rascunho da sessão;
- `POST /api/v1/me/assistant/publish` publica uma cópia validada;
- `POST /api/v1/me/assistant/lab/message` retorna resposta, caminho, percentual e diagnóstico;
- `POST /api/v1/me/assistant/lab/tests` executa os cenários PASS/FAIL;
- `POST /api/v1/sites/{endereco}/assistant/messages` conversa somente com a versão pública.

## Cardápio com pedido, WhatsApp e movimento contínuo

Três elementos do editor (Conteúdo > Adicionar elemento) servem a qualquer segmento comercial; o site demonstrativo **Açaí da Thaís** (`frontend/telas/editor/modelo-acai-da-thais.ts`) usa os três.

- **Cardápio com pedido** (`cardapio`, categoria Comercial): categorias, produtos (nome, tamanho, preço, foto, descrição, disponível, visível, quantidade máxima) e complementos, tudo editável no painel (adicionar, duplicar, reordenar, excluir). Preços em **centavos**. O visitante monta o pedido (vários copos, complementos por copo, quantidades, observações e, quando habilitado, endereço de entrega); o pedido vive só no navegador dele e nunca altera o site publicado. Regras em `frontend/compartilhado/pedido.ts` (testadas em `tests/unitario/pedido-whatsapp.test.mjs`).
- **WhatsApp** (`whatsapp`, categoria Contato): ao escolher o elemento o editor pede o número comercial (`55` + DDD + telefone) e só habilita "Adicionar componente" quando ele é válido. O servidor também recusa componente ativo sem número válido (schema do `PortfolioDocument`). O proprietário pode habilitar o campo de endereço; o visitante o preenche no pedido e o valor segue na mensagem do WhatsApp. O botão abre `https://wa.me/NUMERO?text=...` com a mensagem montada do pedido atual (itens, quantidades, complementos, observações, endereço, subtotais e total, conforme as opções do componente). O visitante confirma o envio no próprio WhatsApp; nada é enviado automaticamente.
- **Movimento contínuo** (`fluxo`, categoria Mídia): camada única que atravessa as seções sem reiniciar. Modo *mídia* (GIF, imagem ou vídeo, com posição, largura, opacidade, camada, rolagem, cursor e alternativa estática) ou modo *cascata* (foto + textura de líquido desenhadas em canvas 2D, descendo até passar do fim da página). É imagem + canvas: **não há simulação 3D**. Respeita "reduzir movimento", pausa com a aba oculta e tem o botão público "Pausar movimento".

Novas opções de aparência usadas pelo modelo: rodapé "Só navegação", disposição de seção "Conteúdo à direita", "Fundo único" e "Títulos em itálico".

O cardápio pode ter preço antigo riscado (combos), complementos incluídos com limite por tamanho (ex.: 2, 3 ou 4), grupos de complementos (Frutas, Premium) e combos fechados. O site **MVP Açaí** (`modelo-mvp-acai.ts`) usa o mesmo modelo visual com o cardápio real da empresa.

Para criar a MVP Açaí (modelo visual do Açaí da Thaís) como site novo numa conta existente (sem tocar no site principal; limite de 5 sites por conta):

```bash
DATABASE_URL_UNPOOLED='<url do Neon>' npm run seed:exemplos -- --acai-na-conta=<email da conta>
```

O modelo já traz o número comercial atual da loja, que pode ser alterado no editor. Os preços são demonstrativos.

## Sites de exemplo da galeria

Nove sites demonstrativos (portfólio, açaí, restaurante, loja de roupas, software, apresentação, projeto open-source, serviços e institucional) são documentos do próprio editor, com dados fictícios e imagens desenhadas por código. Cada um vive numa conta demonstrativa (`exemplo-<chave>@exemplos.g3.invalid`) e pode ser aberto e editado por ela.

```bash
# local (API em http://127.0.0.1:3333, senha padrão só para ambiente local)
npm run seed:exemplos

# homologação (informe a senha das contas demonstrativas; nunca versionar)
BASE_URL=https://g3-api-hml.onrender.com EXEMPLOS_SENHA='<senha>' npm run seed:exemplos
```

**Modo banco (homologação).** Os e-mails `@exemplos.g3.invalid` não recebem o código de confirmação do cadastro, então a semeadura por HTTP só funciona onde o código é conhecido (local e testes). Para homologação, o script grava direto no PostgreSQL, com a conta já verificada, sem criar rota nova na API, e além dos nove publica o site oficial **Prumo G3** (modelo G3 Institucional):

```bash
# todos (os nove + G3) ou só os que você listar
DATABASE_URL_UNPOOLED='<url do Neon de homologação>' EXEMPLOS_SENHA='<senha>' npm run seed:exemplos -- --banco
DATABASE_URL_UNPOOLED='<url do Neon de homologação>' EXEMPLOS_SENHA='<senha>' npm run seed:exemplos -- --banco g3
```

Para colocar o G3 numa conta que já existe (a do próprio Prumo G3, por exemplo), sem senha de exemplo:

```bash
DATABASE_URL_UNPOOLED='<url do Neon de homologação>' npm run seed:exemplos -- --g3-na-conta=prumog3@gmail.com
```

Ele publica o G3 no site principal da conta e o deixa visível em `/exemplos`. Se esse site já tiver conteúdo, o comando recusa; para trocá-lo pelo G3, acrescente `--substituir`.

O comando é idempotente: reexecutar atualiza os mesmos nove sites e não toca em outras contas. Se a API limitar cadastros (429), aguarde 15 minutos ou aumente `AUTH_LIMITE_TENTATIVAS` no servidor; as contas já criadas são reaproveitadas. As definições ficam em `backend/site-publico/banco/exemplos-de-sites.ts` e o script em `semear-exemplos.ts` (rodam com `tsx`, fora do build do servidor). O teste `tests/e2e/exemplos-galeria.spec.ts` semeia, confere a galeria, abre cada site e o editor da dona.

## Render Web Service (homologação)

Mantenha o Static Site de produção ativo durante a homologação. O Web Service usa a branch `dev` e faz deploy automático:

- build: `npm ci && npm run build`;
- start: `npm run db:migrate && npm start`;
- health check: `/api/v1/health`;
- variáveis privadas obrigatórias: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `JWT_SECRET`;
- autenticação por e-mail: `BREVO_API_KEY`, `EMAIL_FROM` (remetente verificado no Brevo) e, opcionalmente, `EMAIL_FROM_NAME`;
- OAuth Google: `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`;
- callback Google: `https://g3-api-hml.onrender.com/api/v1/auth/google/callback`;
- branch: `dev`, com auto-deploy habilitado para homologação.

O OAuth é concluído no backend; não requer origem JavaScript autorizada no Google Cloud. Cadastre o callback acima como URI de redirecionamento autorizada no cliente OAuth Web. A migration `005-autenticacao-completa.sql` é executada pelo comando de start. Se `ADMIN_EMAIL` já existir como administradora, mudar `ADMIN_PASSWORD` no Render não substitui a senha armazenada; use o fluxo de recuperação para alterá-la. O servidor usa `PORT` e escuta `0.0.0.0` automaticamente no Render. Não publique em produção sem autorização explícita.

## Build

Front + API:

```bash
npm run build
```

Somente front:

```bash
npm run build:front
```

Somente API:

```bash
npm run build:api
```

## Contrato da API

- `docs/openapi.yaml` — contrato OpenAPI
- `docs/API_RULES.md` — regras de negócio e decisões da API
- `/docs` — Swagger UI quando a API estiver rodando

Principais endpoints (lista completa em `/docs` e `docs/openapi.yaml`):

- `GET /api/v1/health`
- `GET /api/v1/exemplos` — galeria curada: portfólio da administradora e sites-modelo oficiais (contas `@exemplos.g3.invalid`) publicados, exceto os ocultados pela dona
- `PUT /api/v1/me/sites/exemplo` — a dona desmarca ou marca "Em exemplos" para ocultar ou mostrar o próprio site
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me/sites` — lista os sites da própria conta
- `GET /api/v1/me/sites/rascunho` — rascunho do site escolhido (ou do principal)
- `PUT /api/v1/me/sites/rascunho` — salva com `revisaoEsperada`
- `POST /api/v1/sites/{endereco}/assistant/messages`

## Organização

Front (telas em `frontend/telas/`, compartilhados em `frontend/compartilhado/`):

- `frontend/compartilhado/App.tsx` — `/` (tela inicial ou área do usuário), `/exemplos` e `/p/:endereco` (página pública)
- `frontend/telas/login/TelaInicial.tsx` — Entrar / Criar conta; `frontend/telas/login/sessao.ts` — login e cadastro
- `frontend/telas/exemplos/ExemplosDeSites.tsx` — página pública `/exemplos`, com o portfólio da Ana e os sites-modelo oficiais
- `frontend/telas/editor/EditorDeSite.tsx` — editor declarativo das contas comuns, com estrutura, componentes, aparência, prévia responsiva e histórico
- `frontend/compartilhado/modelo-site.ts` — tipos, modelos iniciais e sugestões por segmento; `frontend/telas/site-publico/RenderizadorDeSite.tsx` — renderizador compartilhado por prévia e publicação
- `frontend/site-generico.html` — entrada pública de sites genéricos; `/p/ana` mantém `frontend/prototipo.html` e sua aparência original
- `frontend/prototipo.html` — protótipo original da Ana e integração legada usada pela aba IA
- `frontend/telas/editor/`, `frontend/telas/site-publico/` — estilos e telas React organizados por responsabilidade
- `frontend/compartilhado/` — base (`base.css`, `identidade-visual.css`), **sistema de design** (`sistema-de-design.css`: único lugar das cores, formas e estados do editor, da central Comercial e do pagamento; leia o comentário no topo do arquivo), ponte com a API (`ponte-api.js`), `autenticacao/` (cadeado e login do protótipo), `refinamentos/` e `assistente/` (chat e gerenciador de IA, usados pelo editor e pelo site publicado)
- `administracao` existe só no backend: ainda não tem tela

Backend (uma pasta por módulo):

- `backend/compartilhado/aplicacao.ts` — configuração do Fastify/Swagger
- `backend/compartilhado/servidor.ts` — inicialização da API
- `backend/compartilhado/contratos.ts` + `backend/compartilhado/tipos.ts` — contratos de domínio
- `backend/compartilhado/banco/repositorio-plataforma.ts` — usuários, sessões e portfólios da plataforma
- `backend/site-publico/banco/semente-portfolio.ts` — seed
- `backend/*/banco/` — acesso/persistência por módulo
- `backend/*/controlador-*.ts` — endpoints HTTP
- `backend/*/servico-*.ts` — regras de aplicação
- `backend/compartilhado/documentos/` — schemas e docs usados pelo Swagger/runtime

## Testes

Só existem dois tipos de teste:

- `tests/unitario/` — roda em memória, sem rede e sem navegador: `npm run test:unit`
- `tests/e2e/` — Playwright contra a aplicação compilada (API + front) na porta 3333: `npm run test:e2e`; `tests/e2e/site-builder.spec.ts` usa respostas de API isoladas para validar criação, edição, publicação e responsividade
- `tests/carga/` — carga na parte pública (visitantes lendo sites e exemplos), sem dependência nova: `npm run test:carga` (ou `BASE_URL=... npm run test:carga` contra um ambiente no ar)

O `npm run validate:api` continua como verificação rápida dos endpoints usada no GitHub Actions.

## Estratégia de evolução

1. congelar o baseline visual do front;
2. validar o contrato OpenAPI (feito);
3. ligar autenticação e persistência do editor à API (feito);
4. substituir `localStorage`;
5. adicionar testes de API (feito);
6. modelar PostgreSQL e migrations (feito);
7. substituir o repositório em memória pelo banco (feito);
8. preparar deploy do front e da API (homologação no Render em andamento).
