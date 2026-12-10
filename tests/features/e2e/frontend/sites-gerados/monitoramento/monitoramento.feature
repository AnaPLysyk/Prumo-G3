# language: pt
@documentacao @e2e @frontend @mon @FEAT-MON-01
Funcionalidade: Medir o que acontece no site publicado (Desempenho)
  # Identificador: FEAT-MON-01
  # Módulo: sites-gerados/monitoramento
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: tomar decisões com números verdadeiros, sem que visitantes falsos ou terceiros distorçam ou vejam os dados
  # Cenários: 10 (identificados como CT-MON-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento monitoramento.feature por tipo de teste e camada
  Como dona de um site publicado
  Quero ver visitantes, interações, pedidos e contatos reais do meu site
  Para tomar decisões com números verdadeiros, sem que visitantes falsos ou terceiros distorçam ou vejam os dados

  # O que este módulo faz
  #   Recebe eventos do site publicado (POST /api/v1/sites/{endereco}/eventos), valida contra o que o site tem de fato,
  #   deduplica, limita abuso e resume em /api/v1/me/desempenho (dona) e /api/v1/admin/desempenho (administradora, sem detalhes de pedido).
  #   Também exporta CSV e mostra o painel "Desempenho" no editor.
  # Onde está o código:
  #   backend/sites-gerados/monitoramento/ (contrato-monitoramento, desempenho-periodo, desempenho-pedido, desempenho-tipos, desempenho-exportacao)
  #   frontend/sites-gerados/monitoramento/ (desempenho-publico.ts, quadro enviado pelo site publicado)
  #   frontend/plataforma/editor (painel Desempenho)
  # Testes cobertos neste arquivo: 80 (3 resumos de site, 8 regras de período/pedido/CSV, 4 contrato de componentes, 55 de API integrada incluindo 40 tipos e 10 modelos, 10 de navegador)

  Contexto:
    Dado uma API em memória com contas descartáveis, e-mail simulado e publicação sem assinatura

  # ---------------- Regras de período, resumo e pedido (funções puras) ----------------

  @e2e @frontend @CT-MON-001
  Cenário: Acesso local, CSP e carregamento da IA sob demanda
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-acesso.spec.ts :: acesso local, CSP e carregamento da IA somente quando necessário
    # por quê: protege contra scripts inline (CSP), e garante que o editor não baixa o quadro do Assistente nem o chunk Comercial antes de precisar (desempenho de entrada).
    # origem: a424805 test(e2e): torna esperas de carregamento e abertura do Swagger deterministicas (origem do arquivo em bea8cc5)
    Dado uma conta cadastrada e reconsultada por /auth/me
    Quando a pessoa abre 9 páginas, entra e espera 3,5 s
    Então todas respondem com CSP (object-src none, script-src self...), script inline não executa e o quadro do Assistente só aparece ao clicar em Assistente

  @e2e @frontend @CT-MON-002
  Cenário: Swagger funciona sob CSP bloqueante
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-acesso.spec.ts :: Swagger funciona sob CSP bloqueante
    # por quê: a documentação /docs precisa abrir mesmo com a política de segurança restrita; o contrato descreve "Salvar rascunho" com revisaoEsperada.
    # origem: c2733d3 fix(docs): Swagger explica cada operacao com o arquivo responsavel e alinha a integracao com a dev
    Então /docs/ responde 200, mostra o título da API, filtra "/api/v1/me/sites/rascunho", abre a operação e script inline não executa

  @e2e @frontend @integracao @CT-MON-003
  Cenário: Eventos reais de ponta a ponta e painel
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-site.spec.ts :: desempenho registra eventos reais, deduplica e isola os proprietarios
    # por quê: percorre o caminho completo da dona: eventos via API e do site no navegador (acesso, clique, WhatsApp, pagehide), painel com gráficos, CSV, turnos e responsividade.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts (base em fcf3955 e 8a6cb18)
    Então evento antes de publicar dá 404 e depois 204, duplicado conta uma vez, permanência de 31000 ms e pedido inexistente dão 400, outra conta recebe 404
    E o painel mostra 2 visitantes, gráficos por hora e por dia, detalhes do pedido e CSV (200 text/csv, 404 outra conta, 401 sem login)
    E nenhum scroll horizontal em 1440, 1024, 768 e 390 px

  @e2e @frontend @CT-MON-004
  Cenário: A administração vê a plataforma sem detalhes de pedidos de terceiros
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-site.spec.ts :: administracao consulta a plataforma sem detalhes de pedidos de terceiros
    # por quê: privacidade comercial; a administradora vê visitantes mas não registros de pedidos.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então dona comum recebe 403 na rota admin; a administradora vê o site, 1 visitante, sem aba de pedidos e a API admin devolve registros vazios

  @e2e @frontend @integracao @CT-MON-005
  Cenário: Site de serviços registra o contato WhatsApp e exporta referência
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-site.spec.ts :: site de servicos registra contato WhatsApp e permite exportar referencia sem simular telefone
    # por quê: valida no navegador a referência opaca, o painel "WhatsApp" e a exportação de contatos.
    # origem: fcf3955 feat(desempenho): registra pedidos e contatos por site e turno
    Então o clique abre wa.me com "Referencia Prumo: <id>", o contato aparece na API e no painel e o CSV de contatos baixa; outra conta 404 e sem login 401

  @e2e @frontend @CT-MON-006
  Cenário: Painel sem acessos mostra estado vazio sem gráficos fictícios
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-site.spec.ts :: painel sem acessos exibe estado vazio sem graficos ficticios
    # por quê: não mostrar números ou gráficos inventados para sites sem visita.
    # origem: 8a6cb18 fix(desempenho): refina indicadores e graficos responsivos (reaproveitado em 7951fe5)
    Então 0 visitantes, mensagem "Nenhuma atividade no período", sem gráficos e sem rolagem horizontal de 1440 a 360 px

  @e2e @frontend @integracao @CT-MON-007
  Cenário: Monitoramento universal em site em branco
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-site.spec.ts :: monitoramento universal em site branco respeita acoes, paginas e publicacao
    # por quê: só componentes realmente publicados e visíveis são monitorados; ao republicar sem eles, as medições desaparecem do painel.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então a lista monitorada é faq, formulário, imagem, missão e vídeo (não título nem exemplo), ação inválida e componente oculto dão 400
    E no site público abrir FAQ, exibir imagem, concluir missão e play do vídeo aparecem nas medições
    E ao republicar só com o título, monitorados e medições ficam vazios e a aba Componentes some
    # Obs.: o play do vídeo é simulado com dispatchEvent; a reprodução real está no teste de navegador abaixo.

  @e2e @frontend @CT-MON-008
  Cenário: Botão comum com destino WhatsApp entra no canal correto
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/desempenho-site.spec.ts :: botao comum com destino WhatsApp entra no canal correto sem duplicar cliques
    # por quê: o botão sem link usa o WhatsApp do site e deve contar como contato, não como interação.
    # origem: 7951fe5 feat(desempenho): monitora componentes publicados e visitantes com ECharts
    Então contatosWhatsapp é 1, interações 0 e a medição é whatsapp_link

  @e2e @frontend @CT-MON-009
  Cenário: Vídeo nativo reproduz de verdade
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/monitoramento-navegador.spec.ts :: video nativo reproduz de verdade e registra inicio, conclusao e tempo
    # por quê: prova que o player real do navegador dispara início, conclusão e tempo; um vídeo webm é gerado no próprio teste (sem CDN).
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então exibição 1, reprodução 1, conclusão 1 e tempo maior que 500 ms

  @e2e @frontend @CT-MON-010
  Cenário: Carrossel, FAQ e editor
    # prova: tests/steps/e2e/frontend/sites-gerados/monitoramento/monitoramento-navegador.spec.ts :: carrossel registra rolagem, FAQ registra somente abertura e editor nao emite telemetria
    # por quê: rolar o carrossel conta navegação; abrir e fechar o FAQ conta só a abertura; o editor do dono não pode gerar telemetria.
    # origem: f278631 test(desempenho): amplia cobertura integrada e isola limites de telemetria
    Então exibição 1, navegação maior que 0, faq_abertura 1, nenhum POST /eventos no editor e interações iguais, sem rolagem horizontal em 390, 768 e 1366 px
