# language: pt
@documentacao @unitario @backend @api @FEAT-API-03
Funcionalidade: API da plataforma: isolamento entre contas, estabilidade e documentação Swagger
  # Identificador: FEAT-API-03
  # Módulo: compartilhado/api
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que a plataforma multiusuário seja segura, previsível e aprendível
  # Cenários: 7 (identificados como CT-API-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento api.feature por tipo de teste e camada
  Como visitante, dona de site ou administradora da plataforma
  Quero que a API proteja os dados de cada conta, resista a falhas de banco e e-mail e se explique no Swagger
  Para que a plataforma multiusuário seja segura, previsível e aprendível

  # O que este módulo faz
  # É o conjunto de testes que exercita a API Fastify como um todo, sem pertencer a um recurso só:
  #   - platform.test.mjs (32 testes): o "contrato de ponta a ponta" da plataforma multiusuário sobre o repositório em memória:
  #     visitante, conta comum e administradora, rascunho x publicado, vários sites por conta, galeria de exemplos, assistente,
  #     segurança de entrada (links, HTML, tamanho, cabeçalhos), sessões, senha e limites de tentativa;
  #   - estabilidade-da-api.test.mjs (11 testes): comportamento quando o banco ou o e-mail caem, saúde da aplicação,
  #     diagnóstico de infraestrutura e formato dos erros de validação;
  #   - swagger-ui.spec.ts (5 testes de navegador): a documentação interativa em /docs mostra exatamente o contrato.
  #
  # Onde está o código: backend/compartilhado/aplicacao.ts (buildApp), backend/compartilhado/controlador-saude.ts,
  # backend/compartilhado/banco/repositorio-plataforma.ts, backend/plataforma/*, backend/sites-gerados/publicacao/*,
  # backend/compartilhado/documentos/ (OpenAPI) e docs/gerados/openapi.yaml.
  #
  # Origem comum: platform.test.mjs nasce em 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário
  # e ganha testes de 28 de novembro a 9 de dezembro de 2026; a última revisão grande foi 5cffb8e
  # fix: limites do assistente iguais aos do site, cadastro sem vazar existencia de e-mail e outros achados do QA de API.

  Contexto:
    Dado o app Fastify em memória com uma administradora, a conta A e a conta B

  # ---------------------------------------------------------------------------
  # 1. Quem enxerga o quê: visitante, conta comum e administradora
  # ---------------------------------------------------------------------------

  @unitario @backend @CT-API-025 @CT-API-026
  Cenário: A aplicação segue viva com o banco fora, e só fica "pronta" com o banco de volta
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: liveness responde mesmo com o banco fora; readiness separa o que está pronto do que não está
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: banco fora do ar: erro controlado sem vazar credencial, e nada se perde nem duplica na volta
    # por quê: o balanceador do Render precisa de duas perguntas: "o processo vive?" (200 sempre) e "pode receber tráfego?" (503 com banco fora, 200 na volta). A resposta pública não pode conter "postgres", senha nem texto de conexão. Com o banco fora, o login dá 500 INTERNAL_ERROR sem vazar a string de conexão, nenhuma conta aparece ou some e, de volta, o login funciona sem reiniciar. (O "banco fora" é um Proxy sobre o repositório em memória: simula o efeito, não o PostgreSQL real.)
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado um repositório que falha em toda consulta quando "fora do ar"
    Quando se consulta a saúde, o login e depois o banco volta
    Então vivo=200, pronto=503 com resposta sem detalhe e tudo volta ao normal

  @unitario @backend @CT-API-027
  Cenário: E-mail fora do ar falha de forma controlada e o resto da plataforma continua
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: Brevo fora do ar: o envio de código falha de forma controlada e o resto da plataforma continua
    # por quê: se o provedor de e-mail cai, o cadastro devolve 503 "EMAIL_INDISPONIVEL" mas a plataforma segue pronta, quem já tem conta entra e o editor funciona.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado um enviador de e-mail que falha
    Quando alguém tenta se cadastrar e outra pessoa já cadastrada entra
    Então o cadastro dá 503 e a entrada e o editor continuam funcionando

  @unitario @backend @CT-API-028
  Cenário: Em produção a plataforma não sobe em memória sem PostgreSQL
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: em produção a plataforma não sobe em memória quando o PostgreSQL não está configurado
    # por quê: subir em memória em produção perderia todos os dados a cada reinício. Sem DATABASE_URL com RENDER=true ou NODE_ENV=production o repositório se recusa com "DATABASE_URL não configurada"; em desenvolvimento a memória continua valendo.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o ambiente sem DATABASE_URL
    Quando se pede o repositório em produção e em desenvolvimento
    Então produção lança erro e desenvolvimento usa memória

  @unitario @backend @CT-API-029
  Cenário: Toda resposta traz um identificador de correlação
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: cada resposta traz um identificador de correlação; o enviado pelo cliente só vale se for simples
    # por quê: permite achar no log o pedido de quem reclamou ("suporte-123"); um valor com espaço ou quebra de linha seria injeção de cabeçalho e é trocado por um gerado.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado pedidos sem cabeçalho, com cabeçalho simples e com cabeçalho malicioso
    Então o primeiro ganha um id gerado, o segundo mantém o seu e o terceiro é substituído

  @unitario @backend @CT-API-030
  Cenário: O diagnóstico de infraestrutura é só da administradora, sem credencial, sem fingir saúde e auditado
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: diagnóstico de infraestrutura: só a administradora vê, com números reais e "não verificado" no resto
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: inventário da infraestrutura é editável só pela administradora e fica auditado
    # por quê: sem sessão 401 e conta comum 403; a administradora vê liveness, readiness e banco "ok", e e-mail, backups e último deploy como "nao_verificado" (nunca "ok" inventado); latência vem de requisições reais; nenhuma credencial na resposta; quando o banco engasga, banco e readiness viram "falha" e o liveness continua "ok"; a queda simulada vira incidente. O inventário editável exige administradora, recusa lista vazia (400) e registra "infraestrutura_alterada" na auditoria comercial.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado a administradora, uma conta comum e um visitante
    Quando consultam e editam o diagnóstico
    Então só a administradora vê, nada de segredo aparece e a edição fica na auditoria

  @unitario @backend @CT-API-031
  Cenário: O índice técnico do código é só da administradora e não contém código-fonte nem segredos
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: índice técnico exige administradora, não contém código ou segredos e identifica arquivos reais
    # por quê: a central técnica lista mais de 300 arquivos com símbolos e linhas (EditorDeSite.tsx e servico-autenticacao.ts conferidos), tabelas SQL e nunca arquivos ".env", campo "fonte" nem "conteudo"; a resposta não contém ADMIN_PASSWORD nem JWT_SECRET e vem com cache "no-store". Cobre também o AGENTS.md: o índice mapeia o código que mudou de pasta.
    # origem: 3089a19 feat(documentacao): publica guia e central tecnica editavel
    Dado o índice gerado a partir do repositório
    Quando a administradora o pede
    Então recebe só nomes, linhas e tabelas, sem código nem segredo

  Cenário: Corpo vazio ou malformado é erro do cliente, e a mensagem de validação diz qual campo está errado
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: corpo vazio ou JSON malformado é erro do cliente (400 REQUISICAO_INVALIDA), não falha do servidor
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: cadastro com nome só de espaços é recusado já no cadastro, não depois do código
    # prova: tests/steps/unitario/backend/compartilhado/api/estabilidade-da-api.test.mjs :: erro de validação diz qual campo está errado e por quê, sem esconder o detalhe técnico
    # por quê: antes um JSON malformado virava 500; agora é 400 REQUISICAO_INVALIDA. Nome só de espaços dá VALIDATION_ERROR no cadastro (não depois de gastar um e-mail). A mensagem cita o campo e a regra ("campo \"nome\" precisa ter pelo menos 2 caracteres") e o detalhe técnico (keyword minLength) fica em details.validation.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade (a revisão de mensagens veio de 5cffb8e fix: limites do assistente iguais aos do site, cadastro sem vazar existencia de e-mail e outros achados do QA de API)
    Dado pedidos com corpo vazio, "{x" e dados inválidos
    Quando são enviados ao cadastro e ao login
    Então a resposta é 400 com código próprio e mensagem em português com o campo

  # ---------------------------------------------------------------------------
  # 7. Swagger UI no navegador
  # ---------------------------------------------------------------------------
