# language: pt
@documentacao @unitario @backend @mex @FEAT-MEX-02
Funcionalidade: Modelos de site de partida (portfólio, açaí, barbearia, G3 institucional, Studio)
  # Identificador: FEAT-MEX-02
  # Módulo: sites-gerados/modelos-e-exemplos
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que o modelo seja só um ponto de partida: editável, salvo na API e idêntico no site publicado
  # Cenários: 2 (identificados como CT-MEX-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento modelos.feature por tipo de teste e camada
  Como dona de uma conta (ou administradora)
  Quero começar um site a partir de um modelo pronto e ainda poder editar cada pedaço
  Para que o modelo seja só um ponto de partida: editável, salvo na API e idêntico no site publicado

  # O que este módulo faz
  # Os modelos são funções que devolvem um documento de site completo (criarSitePortfolioProfissional,
  # criarSiteG3Institucional, criarSiteMvpAcai, criarSite('servicos','barbearia') e o modelo Studio, que a
  # administradora cria). O módulo prova três coisas: (1) o modelo só usa o que o painel Aparência e a
  # biblioteca de componentes realmente oferecem; (2) a API aceita e devolve o documento sem cortar estrutura;
  # (3) o editor consegue selecionar, editar e publicar cada pedaço do modelo e o visitante vê o resultado.
  #
  # Onde está o código: frontend/sites-gerados/modelos/ (modelo-*.ts), frontend/sites-gerados/documento-do-site/,
  # frontend/plataforma/editor/ (painéis e inspetor), backend/sites-gerados/modelos-e-exemplos/ (modelo-studio.json).
  #
  # Mudança de produto importante (b8966e8, 2026-12-09): os "sites completos prontos" saíram da aba Conteúdo do editor,
  # para que o design de uma pessoa não fique à mão de qualquer conta. Hoje os modelos completos entram no e2e
  # por tests/steps/e2e/frontend/plataforma/editor/modelo-no-editor.ts (aplicarModeloNoEditor), que grava o modelo na API
  # e recarrega o editor. Os nomes dos arquivos ainda dizem "modelos completos".

  Contexto:
    Dado a API de teste em memória (tests/config/servidor-teste.ts) ou o app Fastify em memória

  # ---------------------------------------------------------------------------
  # 1. Modelos completos usam só o que o produto oferece e a API os guarda inteiros
  # ---------------------------------------------------------------------------

  @unitario @backend @CT-MEX-006 @CT-MEX-007
  Cenário: O modelo Studio traz fluxos de assistente válidos e respostas fiéis ao conteúdo
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: site studio usa seções e elementos editáveis e fluxos válidos
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: Studio responde: <pergunta>
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: Studio não inventa resposta a assunto externo
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/studio-prumo.test.mjs :: contexto de contato do assistente não escreve rótulos vazios quando o perfil não tem contato
    # por quê: o Studio nasce com 7 seções, 15 fluxos (um com condição) e a marca animada; seis perguntas esperadas respondem com um trecho conhecido; pergunta fora de escopo ("capital da Islândia") cai em "ainda não tenho"; e o contexto de contato não escreve rótulos vazios. (O assistente em si é testado no módulo assistente-do-site.)
    # origem: 8a16c1f feat(studio): cria demonstracao editavel com assistente e secoes avancadas
    Dado o JSON modelo-studio.json e a identidade do Prumo G3
    Quando o motor responde as perguntas do roteiro
    Então cada resposta contém o trecho esperado e o assunto externo recebe o aviso

  Cenário: Protótipos VESTA preservados cabem no contrato de publicação
    # prova: tests/steps/unitario/backend/sites-gerados/modelos-e-exemplos/prototipos-vesta.test.mjs :: protótipos VESTA preservados são documentos compatíveis com o contrato de publicação
    # por quê: o exemplo guardado em docs/exemplos/vesta/vesta.json precisa passar pelo schema PortfolioDocument; senão a administradora não conseguiria publicá-lo. O laço percorre uma lista de um só arquivo ('vesta').
    # origem: 4b173ea docs(vesta): preserva prototipos recuperados e valida contrato
    Dado o JSON de docs/exemplos/vesta
    Quando é validado pelo schema registrado no Fastify
    Então a resposta é 200
