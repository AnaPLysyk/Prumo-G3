# language: pt
@documentacao @e2e @frontend @ges @FEAT-GES-01
Funcionalidade: Gestão do negócio em abas por módulo no Desempenho
  # Identificador: FEAT-GES-01
  # Módulo: plataforma/administracao/desempenho
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: a gestão da barbearia fica no Desempenho, uma aba por módulo ligado em Conteúdo, e o site público mostra só o site
  # Cenários: 2 (identificados como CT-GES-001 e CT-GES-002; lista em "# prova:" o teste que o executa)
  Como dono do site
  Quero ver agenda, mensagens, fidelidade e demais áreas cada uma no seu módulo
  Para gerir o negócio de acordo com o que eu liguei no site

  @e2e @frontend @CT-GES-001
  Cenário: As abas de gestão seguem os módulos ligados
    # prova: tests/steps/e2e/frontend/plataforma/administracao/desempenho-gestao-por-modulo.spec.ts :: abas de gestão seguem os módulos ligados e cada uma abre só a sua tela, sem barra do protótipo
    # por quê: evita a aba única amontoada; garante que módulo desligado não gera aba, que cada aba abre só a sua tela sem menu nem barra do protótipo e que ligar o módulo faz a aba aparecer
    # origem: pedido do cliente: cada componente escolhido em Conteúdo tem o seu módulo no Desempenho
    Dado um site publicado com o protótipo incorporado e o módulo de fidelidade desligado
    Quando o dono abre o Desempenho
    Então existe uma navegação "Gestão do negócio" com Agenda, Mensagens, Profissionais, Clientes, Cupons, Campanhas, Comunicados e Configurações
    E não existe a aba Fidelidade nem uma aba "Gestão" única
    E a aba Agenda abre só a agenda, sem menu lateral nem barra do protótipo e sem filtros de visitantes
    E na edição do site o anúncio de entrada não toca
    E a aba Anúncio permite mudar a duração e salvar só no rascunho, sem alterar o site publicado
    E ao ligar a fidelidade em Conteúdo a aba Fidelidade aparece

  @e2e @frontend @CT-GES-002
  Cenário: Avaliações é um módulo próprio, com aba de gestão separada
    # prova: tests/steps/e2e/frontend/plataforma/administracao/desempenho-gestao-por-modulo.spec.ts :: módulo Avaliações desligado some do Desempenho e do site; ligado, a aba Avaliações abre só a gestão delas
    # por quê: a gestão das avaliações (publicar, ocultar, responder) precisa de lugar e controle próprios, separados do resto
    # origem: pedido do cliente: avaliação tem que aparecer em Desempenho, com gestão separada
    Dado um site publicado com o protótipo incorporado e o módulo Avaliações desligado
    Quando o dono abre o Desempenho
    Então existe a aba Agenda e não existe a aba Avaliações

