# language: pt
@documentacao @e2e @frontend @dem @FEAT-DEM-01
Funcionalidade: Demonstração interativa e documentação do Prumo QA
  # Identificador: FEAT-DEM-01
  # Módulo: sites-gerados/demonstracoes/prumo-qa
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que a apresentação seja segura de publicar e confiável de usar
  # Cenários: 3 (identificados como CT-DEM-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento prumo-qa.feature por tipo de teste e camada
  Como visitante que quer conhecer o Prumo QA (e como dona do produto que o apresenta)
  Quero um player de demonstração e um manual que funcionem sem login real, sem dados reais e sem sair do site
  Para que a apresentação seja segura de publicar e confiável de usar

  # O que este módulo faz
  # O Prumo QA tem uma demonstração gravada (player em iframe isolado, com 219 falas narradas e 16 capítulos) e um
  # portal de documentação nativo (26 páginas, busca, downloads, player incorporado). A demonstração não pode
  # carregar dado real nem falar com nenhuma rede; o player precisa navegar por etapa sem recarregar a página;
  # a narração precisa ter áudio para toda fala; e o manual precisa ser legível em várias larguras.
  #
  # Onde está o código: frontend/sites-gerados/demonstracoes/prumo-qa/ (index.html, jogador.js, ponte.js, midia/narracao-cadu/),
  # frontend/sites-gerados/componentes/documentacao/ (portal de documentação) e rotas de servidor que entregam a página
  # com Content-Security-Policy "connect-src 'none'" e sandbox.

  Contexto:
    Dado a página da demonstração servida pela API de teste em "/sites-gerados/demonstracoes/prumo-qa/index.html"

  # ---------------------------------------------------------------------------
  # 1. Segurança da demonstração pública
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-DEM-001 @CT-DEM-002
  Cenário: O player real é isolado, sem rede, e aceita login opcional com campos fictícios
    # prova: tests/steps/e2e/frontend/sites-gerados/demonstracoes/prumo-qa/demonstracao-prumo-qa-real.spec.ts :: player real isolado: login opcional e busca bidirecional por etapa
    # por quê: confere cabeçalhos (Content-Security-Policy com "connect-src 'none'" e "sandbox allow-scripts allow-forms"), que todos os scripts têm um preload, que o login pode ser enviado em branco ou com dados fictícios, que o player continua a mesma janela ao entrar, que pode ir à etapa 4, 2, 48 e 20 e voltar (regressão de produção: arrastar para a etapa 48) e que nenhuma requisição sai da origem nem chama /api/v1/.
    # origem: cf36c81 feat(documentacao): player interativo com busca e acesso demo sem credenciais
    Dado o player dentro de um iframe com sandbox
    Quando a pessoa entra sem credenciais e salta entre etapas, nos dois sentidos
    Então chega a cada etapa pausada e nenhuma requisição vai à API nem a outra origem

  Cenário: Navegação direta por capítulo no modo livre, sem recarregar nem tocar áudio
    # prova: tests/steps/e2e/frontend/sites-gerados/demonstracoes/prumo-qa/demonstracao-prumo-qa-direta.spec.ts :: navegação direta da demonstração: capítulos em modo livre e fala da etapa escolhida
    # por quê: no modo livre cada capítulo (projetos, ide, agentes, conversas, documentos, testes, agenda, métricas, logs, suporte, ajuda…) abre sem fala e com a aba marcada em "aria-current=page", sem navegação do iframe (contador igual a zero). Saltos concorrentes: só vale o último pedido. No modo narrado a fala é a da etapa escolhida ("Agentes reúne o Orchestrator...", "Projetos centraliza...", "Tickets centraliza..."), pausar e retomar funcionam, e voltar ao modo livre limpa a fala. Nada aponta para o portal externo antigo (prumo-qa-docs.onrender.com).
    # origem: a5896ac feat(documentacao): navegacao direta e player compacto sem portal externo (ajustado em 866492f perf(demonstracao): navegacao sem recarga e nova voz Cadu)
    Dado o player no modo livre
    Quando a pessoa vai direto a cada capítulo e depois ao modo narrado
    Então a tela certa aparece sem recarregar, a fala bate com a etapa e o modo livre silencia

  # ---------------------------------------------------------------------------
  # 2. Roteiro e narração
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-DEM-003
  Cenário: A documentação nativa é salva, publicada, pesquisável e navegável em 26 páginas
    # prova: tests/steps/e2e/frontend/sites-gerados/demonstracoes/prumo-qa/documentacao-prumo-qa.spec.ts :: documentacao nativa do Prumo QA: salva, publica, busca e navega em 26 paginas
    # por quê: é um único teste de 225 linhas que verifica, em ordem: 26 páginas (21 de documentação); salvar e publicar pela API; a página inicial (título, imagem carregada, altura do cabeçalho até 75 px, sem rolagem lateral, céu em canvas); a página Suporte (grade, formulário, mensagem de erro, campos preservados, uma coluna no celular); o palco de passos visuais (5 passos, tela ativa, versão inline no celular); a página de downloads (versão v2.23.8, 3 sistemas, 5 variantes, hash de 64 caracteres, link do instalador por sistema, aviso de instalador bloqueado com link "Como instalar", uma e três colunas conforme a largura); busca; menu do manual sem rolagem interna; âncora do sumário; tema claro; demonstração incorporada (iframe com sandbox e referrerpolicy no-referrer, linha do tempo com máximo 4, voz ligável, volume 0,65 e velocidade 1,25 persistem, só 1 pedido de áudio, pausar/retomar mantém a posição). Não aparece nenhum link para o portal antigo.
    # origem: a25120a feat(documentacao): portal nativo Prumo QA com manual e busca (última alteração 3d51503 feat(download): aviso de instalador bloqueado traz o link para o passo a passo)
    Dado uma conta descartável com o documento da documentação salvo por PUT e publicado
    Quando a pessoa navega por início, suporte, downloads, busca, instalação e demonstração incorporada em várias larguras
    Então cada página se comporta como descrito e nenhuma sobra horizontal passa de 1 px
