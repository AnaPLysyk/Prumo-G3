# language: pt
@documentacao @unitario @backend @mon @FEAT-MON-03
Funcionalidade: Medir o que acontece no site publicado (Desempenho)
  # Identificador: FEAT-MON-03
  # Módulo: sites-gerados/monitoramento
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: tomar decisões com números verdadeiros, sem que visitantes falsos ou terceiros distorçam ou vejam os dados
  # Cenários: 3 (identificados como CT-MON-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @backend @CT-MON-030
  Cenário: Resumo do site conserva nome e estado de publicação
    # prova: tests/steps/unitario/backend/sites-gerados/monitoramento/desempenho-resumos.test.mjs :: resumo conserva nome e estado de publicacao, inclusive documentos legados
    # por quê: a lista "Meus sites" mostra nome e "alterações não publicadas" sem ler o documento inteiro; precisa tratar documentos legados e HTML sujo.
    # origem: 3602752 perf(acesso): reduz consultas de sites e carrega editor sob demanda
    Então o nome vem de website.nome, do estado legado ou do perfil, e alteracoesNaoPublicadas compara conteúdo, estado e HTML sanitizado

  @unitario @backend @CT-MON-031
  Cenário: Consulta em lote do motivo de suspensão
    # prova: tests/steps/unitario/backend/sites-gerados/monitoramento/desempenho-resumos.test.mjs :: consulta em lote preserva precedencia e le dados da conta apenas uma vez
    # por quê: a lista de sites não pode repetir consultas da conta para cada site (desempenho); precedência: site suspenso, conta suspensa, bloqueada, assinatura vencida; administradora nunca é suspensa.
    # origem: 3602752 perf(acesso): reduz consultas de sites e carrega editor sob demanda
    Então as leituras de usuário, conta, assinatura, cortesias e período gratuito acontecem uma vez para 5 sites

  @unitario @backend @CT-MON-032
  Cenário: A lista de sites usa o resumo e não vaza id interno
    # prova: tests/steps/unitario/backend/sites-gerados/monitoramento/desempenho-resumos.test.mjs :: listagem usa resumo, nao le documentos completos e nao entrega id interno
    # por quê: garante que a listagem não carrega documentos pesados e não devolve o id interno nem a justificativa privada.
    # origem: 3602752 perf(acesso): reduz consultas de sites e carrega editor sob demanda
    Então a consulta pesada listarPortfoliosDoUsuario nunca é chamada, id fica indefinido e o motivo vira "Suspenso pela administração"

  # ---------------- Navegador (e2e) ----------------
