# language: pt
@documentacao @integracao @integrada @asd @FEAT-ASD-02
Funcionalidade: Assistente do site que responde com o que a dona cadastrou
  # Identificador: FEAT-ASD-02
  # Módulo: sites-gerados/assistente-do-site
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: não receber informação inventada (preço, horário, endereço) e ser levado ao WhatsApp quando o assistente não sabe
  # Cenários: 7 (identificados como CT-ASD-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @integracao @backend @CT-ASD-004
  Cenário: Os fluxos do açaí são válidos e abrangentes
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: os fluxos do açaí são válidos e formam uma lista ampla de assuntos
    # por quê: fluxos inválidos quebram a publicação; precisa haver pelo menos 18 assuntos e pelo menos um com decisão (Condição). Também confere a formatação do telefone.
    # origem: 04bbb0d feat(assistente): fluxos de pré-atendimento da MVP Açaí e comando para publicá-los no site
    Então validarFluxosAssistente devolve lista vazia de erros, há ao menos 18 fluxos, um tem bloco "condicao" e os telefones saem como (51) 98936-8842 e (51) 9405-3059

  @unitario @integracao @backend @CT-ASD-005
  Cenário: Cumprimento mostra o pré-atendimento
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: cumprimento mostra o pré-atendimento com as opções do que o assistente sabe
    # por quê: quem só diz "Oi" precisa ver o que pode perguntar.
    # origem: 04bbb0d feat(assistente): fluxos de pré-atendimento da MVP Açaí e comando para publicá-los no site
    Quando o cliente diz "Oi, bom dia"
    Então a intenção é saudação e a resposta cita copo, combos, complementos, entrega e pedir

  @unitario @integracao @backend @CT-ASD-006
  Esquema do Cenário: Cada pergunta do cliente é respondida com os dados do cardápio
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: responde "<pergunta>" com os dados do cardápio
    # por quê: 30 perguntas cobrem preços, tamanhos, complementos, combos, sorvete, entrega, retirada, pedido, WhatsApp, horário, endereço, pix, atendente, problema, recomendações e economia. Cada uma precisa vir sem fallback e conter os trechos esperados (valores em reais, ml, nomes).
    # origem: 77eb8c5 feat(assistente): fluxos comerciais e amigáveis da MVP Açaí com ícone de açaí; aba Assistente usa a altura toda
    Quando o cliente pergunta <pergunta>
    Então a resposta não cai em fallback e contém os valores esperados do cardápio
    Exemplos:
      | pergunta |
      | Quanto custa o açaí? |
      | Quais os tamanhos? |
      | Quanto custa o grande? |
      | Quais são os complementos? |
      | Tem nutella? |
      | Quais os combos? |
      | Quanto custa o combo casal? |
      | A entrega é grátis? |
      | Como faço um pedido? |
      | Qual é o horário de funcionamento? |
      | Aceita pix? |
      | Quero falar com um atendente |
      | Qual tamanho é melhor para duas pessoas? |
      | Me sugere um copo montado |
      | Como economizar? |
      | (mais 15 perguntas no mesmo formato, na lista "casos" do arquivo) |

  @unitario @integracao @backend @CT-ASD-007
  Cenário: Assunto de fora não é inventado
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: assunto de fora não é inventado: o assistente diz que não sabe e passa o WhatsApp
    # por quê: regra de ouro do assistente: pizza, capital da França e "asdfgh" têm fallbackReason e a resposta leva o telefone.
    # origem: 04bbb0d feat(assistente): fluxos de pré-atendimento da MVP Açaí e comando para publicá-los no site
    Quando o cliente pergunta algo fora do cardápio
    Então há fallbackReason e a resposta traz (51) 98936-8842

  @unitario @integracao @backend @CT-ASD-008
  Esquema do Cenário: Conversas completas entre cliente e assistente
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: conversa: <nome>
    # por quê: percorrer jornadas reais (indeciso que escolhe combo, quem monta o copo, quem tem problema e pergunta fora do assunto). Cada mensagem é respondida de forma independente (o motor não guarda histórico), então prova a sequência de respostas e não memória de contexto.
    # origem: 77eb8c5 feat(assistente): fluxos comerciais e amigáveis da MVP Açaí com ícone de açaí; aba Assistente usa a altura toda
    Quando o cliente fala as mensagens da conversa em ordem
    Então cada resposta contém os trechos esperados
    Exemplos:
      | nome |
      | cliente indeciso que acaba escolhendo um combo |
      | cliente que quer incrementar o copo |
      | cliente com problema e pedido fora do assunto |

  @unitario @integracao @backend @CT-ASD-009
  Cenário: Todo valor em reais que o assistente fala existe no cardápio
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: todos os valores em reais ditos pelo assistente batem com o cardápio
    # por quê: o preço errado é o pior erro de um assistente comercial; compara cada "R$ x" dos fluxos com os preços de DADOS_DA_MVP_ACAI (e uma única soma permitida, Médio + Nutella).
    # origem: 77eb8c5 feat(assistente): fluxos comerciais e amigáveis da MVP Açaí com ícone de açaí; aba Assistente usa a altura toda
    Então nenhum valor falado fica fora do conjunto de preços do cardápio

  @unitario @integracao @backend @CT-ASD-010
  Cenário: O assistente não afirma o que o cardápio não diz
    # prova: tests/steps/integracao/sites-gerados/assistente-do-site/assistente-do-acai.test.mjs :: o assistente não afirma o que o cardápio não diz
    # por quê: bloqueia promessas como "mais vendido", "vegano", "sem lactose", "aberto até".
    # origem: 77eb8c5 feat(assistente): fluxos comerciais e amigáveis da MVP Açaí com ícone de açaí; aba Assistente usa a altura toda
    Então o texto dos fluxos não contém essas seis invenções

  # ---------------- Navegador: do editor ao site público ----------------

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - As conversas (3) repetem perguntas que já estão na lista de 30 casos (mesmas frases, mesmos trechos), e o motor não tem estado entre mensagens; manter os 30 casos e reduzir as conversas a uma só, ou usá-las para provar memória de contexto se isso passar a existir.
#   - assistente-do-acai.spec.ts repete 8 perguntas já cobertas na integração; manter o e2e só para o que a integração não prova (ícone de açaí, abrir a janela, quebras de linha) e remover as repetições de conteúdo, ou reduzir a 2 perguntas.
#   - O "valor em reais ditos" (todos os valores batem) cobre parte do que os 30 casos já afirmam; manter, porque é a única que varre os fluxos inteiros.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - "responde X com os dados do cardápio" usa contém() sem ordem nem contexto: "Tem granola?" só exige a palavra Granola.
#   - assistente-funcional.spec.ts tem um teste gigante com 8 etapas; se uma falha, as seguintes não rodam e a causa fica difícil de achar. Usa waitForTimeout(400) fixo no teste de posição (contraria a regra de AGENTS.md de esperar condição, não tempo) e usa seletores de IDs legados (#aiEnabledV163, #aiBlockContentV163).
#   - A posição do ícone é verificada com margens grossas (60%/40%) e só confere a região; screenshots não são comparados.
#   - Fallback "não encontrei/tenho/sei" aceita três frases diferentes; não prova qual mensagem a dona configurou.
# c) LACUNAS
#   - Sem teste do motor sozinho (empate de fluxos, pontuação mínima minMatch, conexões com condição, normalização de acentos).
#   - Sem teste do limite de mensagens do assistente (existe no backend: ver commit 5cffb8e) neste módulo.
#   - Sem teste de assistente com conhecimento do portfólio ligado (usePortfolioKnowledge verdadeiro) além do contexto de contato em modelos-e-exemplos.
#   - Sem teste de acessibilidade do quadro (teclado, foco) nem de celular.
#   - Migração legada (migracao-legada.ts) só é exercitada de passagem.

