# language: pt
@documentacao @e2e @frontend @asd @FEAT-ASD-01
Funcionalidade: Assistente do site que responde com o que a dona cadastrou
  # Identificador: FEAT-ASD-01
  # Módulo: sites-gerados/componentes/assistente-do-site
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: não receber informação inventada (preço, horário, endereço) e ser levado ao WhatsApp quando o assistente não sabe
  # Cenários: 3 (identificados como CT-ASD-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento assistente-do-site.feature por tipo de teste e camada
  Como visitante de um site publicado (e como dona que configura o assistente)
  Quero perguntar e receber respostas corretas, só do que está cadastrado
  Para não receber informação inventada (preço, horário, endereço) e ser levado ao WhatsApp quando o assistente não sabe

  # O que este módulo faz
  #   O motor lê as perguntas, acha o fluxo de conversa publicado e responde só com ele; sem fluxo, assume que não sabe e passa o contato.
  #   A dona liga/desliga, cria fluxos, salva rascunho e publica (/api/v1/me/assistant...), e o visitante conversa em
  #   POST /api/v1/sites/{endereco}/assistant/messages.
  # Onde está o código:
  #   backend/sites-gerados/assistente-do-site/ (motor-de-respostas, servico-assistente, migracao-legada, controlador, fluxos-do-portfolio)
  #   backend/sites-gerados/modelos-e-exemplos/assistente-do-acai.ts (fluxos prontos da MVP Açaí)
  #   frontend/sites-gerados/componentes/assistente-do-site/ (ícone e janela no site) e frontend/plataforma/assistente/ (configuração)
  # Testes cobertos neste arquivo: 41 (38 de integração do açaí + 3 e2e). Os 4 testes de fluxos-do-portfolio.test.mjs ficam em publicacao.feature, porque o arquivo mora na pasta de publicação.

  Contexto:
    Dado o portfólio em branco com o assistente do açaí publicado (identidade, 18 ou mais fluxos, conhecimento do portfólio desligado)

  # ---------------- Integração do motor com os fluxos do açaí ----------------

  @e2e @frontend @integracao @CT-ASD-001
  Cenário: O cliente conversa com o assistente da loja e as respostas batem com o cardápio
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/assistente-do-site/assistente-do-acai.spec.ts :: o cliente conversa com o assistente da loja e as respostas batem com o cardápio
    # por quê: prova a cadeia real: publicar o site e o assistente pela API, visitante sem login abre /p/<endereço>, vê o ícone de açaí, abre, pergunta e vê a resposta no quadro, com listas em linhas separadas (white-space pre-line).
    # origem: 07182c9 test(assistente): cliente conversa com o assistente da MVP Açaí no site público e as respostas batem com o cardápio
    Dado um site e um assistente publicados em conta nova
    Quando o visitante pergunta preço, combos, melhor tamanho, nutella, copo montado, entrega, atendente e pizza
    Então o ícone usa avatar-acai.svg, a saudação aparece e cada resposta traz os trechos do cardápio ou o telefone da loja

  @e2e @frontend @integracao @CT-ASD-002
  Cenário: Ligar, criar fluxo, publicar, rascunho que não vaza e desligar
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/assistente-do-site/assistente-funcional.spec.ts :: ligar, criar fluxo pela tela, publicar e responder de forma coerente; rascunho não vaza; desligar tira do ar
    # por quê: é o teste funcional principal da dona. Antes de publicar o visitante não vê o ícone; liga, cria um fluxo pela tela, salva e continua sem ícone; publica e a resposta aparece; edita e só salva (o visitante ainda vê a versão antiga); republica (nova resposta); desativa o fluxo (ícone some e API não responde o assunto); desliga o assistente (ícone some e a API responde "desativado").
    # origem: 9e91091 test(assistente): verificação funcional completa (ligar/desligar, criar fluxo, rascunho x publicado, posição); fix: planos sem sobreposição e ícone de cima abaixo do cabeçalho
    Dado uma conta nova com site publicado e o assistente desligado
    Então rascunho nunca vaza ao visitante e só o que foi publicado responde, e pergunta fora do que foi criado cai em "não encontrei/tenho/sei" sem citar o horário

  @e2e @frontend @CT-ASD-003
  Cenário: Posição do ícone no site público
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/assistente-do-site/assistente-funcional.spec.ts :: a posição do ícone no site público respeita o canto ou o ponto escolhido
    # por quê: cada posição escolhida na configuração (4 cantos e ponto livre 50%/50%) precisa aparecer no lugar certo para o visitante; mede o centro do ícone contra a janela de 1280x800.
    # origem: 9e91091 test(assistente): verificação funcional completa (ligar/desligar, criar fluxo, rascunho x publicado, posição); fix: planos sem sobreposição e ícone de cima abaixo do cabeçalho
    Então o ícone fica nas regiões esperadas dos quatro cantos e no centro para o ponto livre
