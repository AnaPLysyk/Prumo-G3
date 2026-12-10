# language: pt
@documentacao @e2e @frontend @adm @FEAT-ADM-01
Funcionalidade: Administrar contas, sites e administradoras
  # Identificador: FEAT-ADM-01
  # Módulo: plataforma/administracao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: manter a plataforma segura sem apagar o que é das pessoas e sem esconder quem fez cada ajuste
  # Cenários: 4 (identificados como CT-ADM-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @backend @CT-ADM-001
  Cenário: O assistente do site público limita perguntas por visitante
    Quando um visitante faz 5 perguntas em um minuto com limite de 3
    Então as respostas são 200, 200, 200, 429, 429 com o código MUITAS_PERGUNTAS
    E outro visitante continua sendo atendido

  # ---------------- Telas da central ----------------

  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: planos mostram quantos usuários têm, sites listam o proprietário e infraestrutura não finge saúde
  # por quê: a central não pode "fingir" saúde: o que não foi verificado (backups, último deploy, entrega real de e-mails) aparece como "Não verificado"; o que a aplicação sabe aparece "Funcionando". Também confere cartões de plano e a edição da infraestrutura declarada.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade; 197b58b fix(comercial): simplifica inventario e navegacao da infraestrutura

  @e2e @frontend @CT-ADM-002 @CT-ADM-003
  Cenário: A infraestrutura mostra "Não verificado" quando não há prova
    Quando a administradora abre a aba de infraestrutura
    Então aplicação e prontidão aparecem "Funcionando" e backups, último deploy e entrega de e-mails aparecem "Não verificado"
    E o inventário declarado pode ser atualizado e a mensagem de registro no histórico aparece

  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: pagamentos compactos e configuração separada de Pix e Asaas
  # por quê: a modalidade de pagamento ativa é só "manual"; o Asaas aparece como "implementação pendente" com o botão desabilitado, e a configuração do Pix fica separada da lista de pagamentos.
  # origem: b14c7ba feat(comercial): compacta pagamentos e prepara modalidade Asaas

  @e2e @frontend @CT-ADM-004
  Cenário: Pix e Asaas são configurados em telas separadas e o Asaas não ativa
    Quando a administradora abre a configuração dos pagamentos
    Então a lista e a configuração não aparecem juntas, o botão "Ativar automático" está desabilitado e a API devolve modalidade "manual" e Asaas não integrado
    E o filtro digitado na lista é preservado

  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: histórico organiza ações, filtra e expande detalhes sem expor valores protegidos
  # por quê: o histórico mostra o que mudou sem expor valores protegidos ("Valor protegido" em vez do segredo) e permite filtrar.
  # origem: b3dd555 fix(comercial): organiza historico e melhora leitura da documentacao com zoom

  Cenário: O histórico filtra e esconde valores protegidos
    Quando a administradora filtra o histórico e expande um registro com valor secreto
    Então aparece "3 registros encontrados" e depois 1 com o filtro
    E o texto "valor-secreto-qa" nunca aparece, só "Valor protegido"

  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: sites administrativos mantêm colunas alinhadas e filtros compactos
  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: inventário compacto abre somente o componente selecionado e preserva os campos
  # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: documentação ocupa a altura útil em notebook e reinicia a leitura ao trocar de capítulo
  # por quê: telas administrativas que ganharam ajustes de espaçamento ao longo do tempo (altura útil da documentação com zoom, colunas, filtros compactos). Os testes medem tamanhos em pixels para o ajuste não regredir; não provam regra de negócio.
  # origem: 58008cd fix(infra): aproveita altura util da documentacao e restaura rolagem; 197b58b fix(comercial): simplifica inventario e navegacao da infraestrutura; 2e4b5ac feat(comercial): central administrativa mais leve, em lista e com botões pequenos

  @e2e @frontend @CT-ADM-027
  Cenário: A administradora navega pela qualidade dos testes
    # prova: tests/steps/e2e/frontend/plataforma/administracao/central-administrativa.spec.ts :: a administradora navega pela qualidade dos testes: árvore, filtros, código com linhas e rastreabilidade
    # por quê: a documentação dos testes só ajuda se abrir pela central, filtrar a árvore, mostrar o código com linhas numeradas e ligar o cenário ao código e ao resultado, sem estourar a largura no celular.
    # origem: documentação automática dos testes (npm run docs:testes)
    Dado a administradora na central, seção Infraestrutura
    Quando ela abre "Qualidade dos testes", filtra por tipo, busca por FEAT-PUB-03 e abre a funcionalidade
    Então vê o código Gherkin com numeração de linhas e realce, a rastreabilidade com os cenários e os detalhes
    E no celular a central não ganha rolagem lateral
