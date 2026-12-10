# language: pt
@documentacao @carga @integrada @pub @FEAT-PUB-01
Funcionalidade: Publicar e servir o site de cada conta
  # Identificador: FEAT-PUB-01
  # Módulo: sites-gerados/publicacao
  # Tipo de teste: carga · Camada: integrada
  # Objetivo: que os visitantes sempre vejam uma versão válida, rápida e sem código malicioso
  # Cenários: 1 (identificados como CT-PUB-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento publicacao.feature por tipo de teste e camada
  Como dona de um site no Prumo G3
  Quero salvar, trocar o endereço e publicar meu site com segurança
  Para que os visitantes sempre vejam uma versão válida, rápida e sem código malicioso

  # O que este módulo faz
  #   Guarda o rascunho do site, publica, controla o endereço público (/p/<endereço> e /<endereço>),
  #   guarda endereços antigos como alias, limpa o HTML/estilo que vem do editor (XSS) e entrega o site ao visitante.
  # Onde está o código:
  #   backend/sites-gerados/publicacao/ (controlador-usuario, servico-usuario, endereco-publico, sanitizar-estado-visual, resumo-de-site)
  #   backend/compartilhado/banco/repositorio-plataforma.ts (persistência em memória usada pelos testes)
  # Testes cobertos neste arquivo: 26 (11 endereços + 4 fluxos do portfólio + 3 publicação atômica + 7 sanitização + 1 carga)

  Contexto:
    Dado uma API em memória com o repositório de teste e código de confirmação fixo "123456"

  # ---------------- Endereço público ----------------

  @carga @backend @CT-PUB-001
  Cenário: Leitura pública aguenta muitos visitantes ao mesmo tempo
    # prova: tests/steps/carga/sites-gerados/publicacao/leitura-publica.mjs
    # por quê: quem visita sites publicados é a parte mais usada; mede latência (p95 <= 400 ms) e erros (<= 1%) com 10, 50 e 150 conexões simultâneas.
    # origem: d5078ba perf: cache e ETag na leitura pública, cabeçalhos de cache dos arquivos e teste de carga ampliado (revisado em 50b0e57 e bea8cc5)
    Dado a API local (ou BASE_URL de homologação) com o site da Ana e dois sites grandes (MVP Açaí e G3) publicados
    Quando visitantes leem /api/v1/sites/<x>, /p/<x>, /exemplos, health e os arquivos JS e CSS do site
    Então p95 fica abaixo do limite, a taxa de erro abaixo do limite e o tipo de conteúdo (JSON, HTML, JS, CSS) está correto
