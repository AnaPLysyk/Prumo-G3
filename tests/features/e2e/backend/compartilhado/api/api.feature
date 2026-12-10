# language: pt
@documentacao @e2e @backend @api @FEAT-API-01
Funcionalidade: API da plataforma: isolamento entre contas, estabilidade e documentação Swagger
  # Identificador: FEAT-API-01
  # Módulo: compartilhado/api
  # Tipo de teste: e2e · Camada: backend
  # Objetivo: que a plataforma multiusuário seja segura, previsível e aprendível
  # Cenários: 4 (identificados como CT-API-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @backend @CT-API-001 @CT-API-002
  Cenário: A interface mostra exatamente as operações do contrato commitado
    # prova: tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts :: a interface mostra exatamente as operações do contrato
    # por quê: a documentação é usada antes de chamar a API. Conta as operações do JSON servido em "/docs/json" e exige que sejam iguais às de docs/gerados/openapi.yaml e ao número de blocos na tela; todos os grupos (tags) aparecem com descrição e a página não mostra erro de carregamento. Importante: o número descreve a plataforma padrão (as rotas do piloto de agenda ficam fora do contrato por regra do AGENTS.md).
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade (alinhado em c2733d3 fix(docs): Swagger explica cada operacao com o arquivo responsavel e alinha a integracao com a dev)
    Dado o servidor de teste e o docs/gerados/openapi.yaml
    Quando se abre "/docs/"
    Então a quantidade de operações e grupos na tela é igual à do documento

  @e2e @backend @CT-API-003
  Cenário: A busca filtra por rota ou tag e volta ao total, e o deep link abre o grupo
    # prova: tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts :: a busca filtra por rota e volta ao total
    # prova: tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts :: o deep link abre o grupo anunciado na URL
    # por quê: o esperado do filtro sai do próprio documento ("autoriz"), não de um número copiado; um termo inexistente zera e limpar volta ao total; "/docs/#/tag/Sites" abre o grupo Sites com operações visíveis.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado a interface aberta
    Quando se digita "autoriz", um termo inexistente e vazio, e se abre o link do grupo
    Então as rotas visíveis são as esperadas e o grupo abre

  @e2e @backend @CT-API-004
  Cenário: Um endpoint expõe parâmetros, respostas, esquema e exemplo executável
    # prova: tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts :: um endpoint expõe parâmetro, respostas, esquema e exemplo executável
    # por quê: o Swagger é material de aprendizado (AGENTS.md). Para "PUT /api/v1/me/sites/rascunho" exige os códigos 200, 400, 401, 404 e 409, os modelos PortfolioDocument e ErrorResponse e o corpo de exemplo com "revisaoEsperada" e "conteudo".
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado a operação de salvar rascunho aberta na interface
    Quando se ativa "Try it out"
    Então os cinco códigos, os dois modelos e o exemplo pré-preenchido aparecem

  Cenário: A página não depende de nada fora da própria origem
    # prova: tests/steps/e2e/backend/compartilhado/api/swagger-ui.spec.ts :: a página não depende de nada fora da própria origem
    # por quê: com CSP, CDN ou fonte externa bloqueados quebram a documentação. Nenhuma requisição sai de 127.0.0.1/localhost, todos os scripts são locais, o console não tem erro e a CSP contém "script-src 'self'", "object-src 'none'" e "frame-ancestors 'self'".
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado a página de documentação
    Quando carrega
    Então nenhuma requisição externa e nenhum erro de console
