# language: pt
@documentacao @unitario @frontend @adm @FEAT-ADM-03
Funcionalidade: Administrar contas, sites e administradoras
  # Identificador: FEAT-ADM-03
  # Módulo: plataforma/administracao
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: manter a plataforma segura sem apagar o que é das pessoas e sem esconder quem fez cada ajuste
  # Cenários: 2 (identificados como CT-ADM-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento administracao.feature por tipo de teste e camada
  Como administradora do Prumo G3
  Quero achar, bloquear, remover e dar papel às contas e suspender sites
  Para manter a plataforma segura sem apagar o que é das pessoas e sem esconder quem fez cada ajuste

  # O que este módulo faz
  #   Central administrativa: lista e ficha de usuários, bloquear/desbloquear, remoção lógica (90 dias), revogar sessões,
  #   trocar o plano de uma conta, suspender/reativar um site, marcar/desmarcar administradoras e histórico de quem fez cada ação.
  #   Também cobre como o que a administração decide no Comercial chega à pessoa comum (avisos, mensagens neutras).
  # Onde está o código:
  #   backend/plataforma/administracao/ (controlador-usuarios, servico-administracao)
  #   frontend/plataforma/administracao/ (central, abas, desempenho/GraficosDeDesempenho.tsx)
  #   regras de planos e pagamentos em backend/plataforma/assinaturas/ (ver assinaturas.feature)
  # Testes cobertos neste arquivo: 31 (22 unitários de back/front + 9 e2e)

  Contexto:
    Dado uma API em memória, a administradora principal "admin@teste.local" logada e o Pix da plataforma configurado

  # ---------------- Quem pode entrar na administração ----------------

  # prova: tests/steps/unitario/backend/plataforma/administracao/administracao-de-contas.test.mjs :: dado um usuário comum, quando chama a administração, então não passa (interface ou API direta)
  # por quê: a administração é a parte mais poderosa da API; uma conta comum nunca pode listar, bloquear, remover, trocar plano nem suspender site, e uma chamada sem login deve ser 401.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @e2e @frontend @CT-ADM-024 @unitario @CT-ADM-025
  Cenário: A central administrativa mantém o layout compacto
    Quando a central abre em notebook, em janela baixa e em celular
    Então filtros e linhas respeitam as alturas máximas, as colunas ficam alinhadas e não há rolagem lateral
    E o inventário abre só o componente escolhido e a leitura da documentação volta ao topo ao trocar de capítulo
    E o link "Visitar site público" aparece só para o site publicado

  # prova: tests/steps/unitario/frontend/plataforma/administracao/graficos-de-desempenho.test.mjs :: horarios do grafico respeitam turno noturno e faixas parciais
  # prova: tests/steps/unitario/frontend/plataforma/administracao/graficos-de-desempenho.test.mjs :: periodo de trinta dias preenche lacunas com zero e preserva totais reais
  # por quê: o gráfico de acessos por hora tem que cruzar a meia-noite (22h às 02h) e o de 30 dias não pode inventar nem perder acessos ao preencher dias vazios com zero.
  # origem: 8a6cb18 fix(desempenho): refina indicadores e graficos responsivos

  Cenário: Os gráficos de desempenho montam as séries certas
    Dado acessos de 23h, 0h e 1h e um dia com 8 acessos
    Quando a série do turno 22:30 a 02:15 é montada
    Então saem 22h (0), 23h (3), 00h (1), 01h (4) e 02h (0), e sem faixa saem 24 horas
    Quando a série de 30 dias termina em 2026-12-05
    Então tem 30 pontos, começa em 06/11 com zero, termina em 05/12 com 8 e a soma é 8

  @unitario @frontend @CT-ADM-026
  Cenário: A tela de qualidade dos testes filtra a árvore e realça o código sem perder texto
    # prova: tests/steps/unitario/frontend/plataforma/administracao/qualidade-dos-testes.test.mjs :: filtros de tipo, camada, módulo, status e tag combinam entre si
    # prova: tests/steps/unitario/frontend/plataforma/administracao/qualidade-dos-testes.test.mjs :: a busca ignora acento e caixa, acha id, título e passo, e cabeçalho mostra todos os cenários
    # prova: tests/steps/unitario/frontend/plataforma/administracao/qualidade-dos-testes.test.mjs :: a árvore é podada: só ficam nós com funcionalidade visível e só os cenários que passaram
    # prova: tests/steps/unitario/frontend/plataforma/administracao/qualidade-dos-testes.test.mjs :: realce de TypeScript marca palavra reservada, texto, número e comentários de linha e de bloco
    # por quê: a administradora precisa achar um cenário por status, tag ou palavra em segundos; o realce de código só pode pintar, nunca alterar o texto do teste.
    # origem: documentação automática dos testes (npm run docs:testes)
    Dado funcionalidades de tipos, camadas e módulos diferentes com cenários aprovados, falhos e não executados
    Quando a administradora filtra por tipo, camada, módulo, status, tag ou busca
    Então só ficam as funcionalidades e os cenários que passam em todos os filtros
    E o código de teste é realçado com o mesmo texto do arquivo
