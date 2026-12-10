# language: pt
@documentacao @integracao @integrada @ass @FEAT-ASS-02
Funcionalidade: Período gratuito, planos, Pix e assinatura
  # Identificador: FEAT-ASS-02
  # Módulo: plataforma/assinaturas
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que o site fique no ar enquanto o acesso é válido, saia do ar sem apagar nada quando vence e volte quando regulariza
  # Cenários: 6 (identificados como CT-ASS-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento assinaturas.feature por tipo de teste e camada
  Como dona de um site e como administradora do Prumo G3
  Quero testar grátis por 30 dias, contratar um plano pagando por Pix e ter o acesso liberado só quando o pagamento for conferido
  Para que o site fique no ar enquanto o acesso é válido, saia do ar sem apagar nada quando vence e volte quando regulariza

  # O que este módulo faz
  #   Período gratuito de 30 dias (nasce na primeira publicação e nunca reinicia), planos e preços, cobrança por Pix manual
  #   (QR e "copia e cola" no padrão BR Code), aviso de pagamento, confirmação ou recusa pela administradora, renovação,
  #   cortesia, suspensão manual, cupons, campanhas, régua de comunicação, permissões por plano (cardápio, WhatsApp, efeitos, IA).
  # Onde está o código:
  #   backend/plataforma/assinaturas/ (controlador-assinaturas, servico-assinaturas, br-code, comunicacoes-comerciais)
  #   frontend: painel "Minha conta > Minha assinatura" e o Comercial em frontend/plataforma/assinaturas/ e frontend/plataforma/administracao/
  # Testes cobertos neste arquivo: 69 (57 unitários/de integração + 12 e2e)
  # Atenção: os testes avançam o relógio do servidor (deslocamentoMs) em vez de esperar dias de verdade.

  Contexto:
    Dado uma API em memória, a administradora principal logada, o Pix configurado e um relógio do servidor que pode andar para frente

  # ---------------- Período gratuito ----------------

  # prova: tests/steps/unitario/backend/plataforma/assinaturas/periodo-gratuito.test.mjs :: trial nasce na primeira publicação: 30 dias, 1 site, datas do servidor
  # prova: tests/steps/unitario/backend/plataforma/assinaturas/assinaturas.test.mjs :: primeira publicação inaugura o trial de 30 dias; vencido, publicar recebe 402 sem perder conteúdo
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: trial nasce na publicação, link público funciona e a área da conta tem evidências claro/escuro/mobile
  # por quê: a regra de negócio central: o teste grátis só começa quando a pessoa publica, dura 30 dias contados pelo servidor, permite 1 site e depois dele exige assinatura (402 ASSINATURA_NECESSARIA) sem apagar o que ela escreveu.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @unitario @e2e @backend @frontend @CT-ASS-004
  Cenário: Suspender manualmente derruba o site mesmo com assinatura paga
    Dado uma conta com assinatura paga e site publicado
    Quando uma conta comum, ou uma administradora com justificativa de 2 letras, tenta suspender
    Então a API responde 403 e 400
    Quando a administradora suspende com justificativa válida
    Então o site público responde 403, a dona continua com o conteúdo e a assinatura mostra "suspenso"
    E suspender de novo responde 409 e reativar devolve o site ao ar; reativar de novo responde 409
    E a auditoria traz "conta_suspensa" e "conta_reativada" com as justificativas
    E na tela o visitante lê "Este site está temporariamente indisponível." sem "R$" nem "Pix", a dona mantém o rascunho e o endereço e depois da reativação o site volta

  # ---------------- Planos e preços ----------------

  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: vitrine semeia o plano atual de R$ 19,90 e mantém planos legados administráveis
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: contratação explícita de Sob medida e Sob medida + manutenção cobra o valor do plano escolhido
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: renovação sem planoId mantém o plano contratado, inclusive o legado fora da vitrine
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: plano indisponível ou inexistente não aceita nova contratação
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: trocar de plano com cobrança aberta responde 409 e a solicitação aberta é reutilizada
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: troca de plano pago nao altera contrato ou limite antes da confirmacao do Pix
  # por quê: os planos oferecidos hoje (Site no ar R$ 19,90, Sob medida R$ 49,90, Sob medida + manutenção R$ 99,90) e o plano legado fora da vitrine têm que continuar funcionando; contratar cobra o valor do plano escolhido; renovar sem dizer o plano mantém o plano do contrato; trocar de plano só vale depois do Pix confirmado.
  # origem: 22ee735 feat(admin): central administrativa...; 3089a19 feat(documentacao): publica guia e central tecnica editavel; eca0c22 feat(comercial): integra campanhas, cupons, combos e comunicacoes

  @integracao @backend @CT-ASS-005 @e2e @frontend @CT-ASS-006
  Cenário: A vitrine e a contratação seguem os planos configurados
    Quando a administradora lista os planos
    Então o gratuito custa 0, "Site no ar" 1990, "Sob medida" 4990 e "Sob medida + manutenção" 9990, e o "profissional" fica indisponível
    E a conta contratando "Sob medida" recebe uma cobrança de 4990 com "49.90" no QR, e a manutenção de 9990
    E renovar sem planoId cobra o valor do plano que a conta já tem (4990; e 2990 no legado)
    E um plano indisponível ou inventado devolve 400 PLANO_INDISPONIVEL
    E trocar de plano com cobrança aberta responde 409 SOLICITACAO_ABERTA e pedir de novo reutiliza a cobrança aberta
    E uma troca de plano paga não muda contrato nem limite até o Pix ser confirmado, e só então o plano, o valor e o limite de sites mudam

  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: editar o preço do plano não muda a assinatura existente; nova contratação usa o preço novo
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: aceite sem cupom recusa preco desatualizado e preserva cobranca aberta
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: checkout sem cupom: exige novo aceite quando o preco muda e respeita permissao de design
  # por quê: quem já assinou paga o preço que aceitou; só novas contratações pagam o novo preço, e a pessoa nunca é cobrada por um valor que não viu (409 PRECO_ALTERADO, novo aceite).
  # origem: eca0c22 feat(comercial): integra campanhas, cupons, combos e comunicacoes; b794924 fix(qa): protege aceite de preco e alinha oferta de design

  @integracao @e2e @backend @frontend @CT-ASS-007
  Cenário: Mudar o preço não altera contratos e exige novo aceite do valor
    Quando a administradora muda o preço do plano de R$ 19,90 para R$ 39,90
    Então a assinatura que já existe continua em 1990 e uma nova contratação cobra 3990, com o antes e o depois na auditoria
    Quando a cliente aceita o preço antigo depois da mudança
    Então a API responde 409 PRECO_ALTERADO e nenhuma cobrança é criada
    E ao aceitar o preço novo a cobrança nasce com esse valor e, se o preço mudar de novo, a cobrança já aberta é reaproveitada com o valor de quando foi criada
    E na tela o aceite é desmarcado, o botão Contratar fica desabilitado até o novo aceite e a oferta que mudou perde o texto de criação inicial

  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: admin configura criação inicial, limite de manutenção e serviços inclusos, com auditoria
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: validações dos novos campos recusam valores inválidos e protegem o Gratuito
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: conta comum não lista nem edita planos
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: beneficios comerciais: editar, validar, visualizar e publicar a oferta
  # por quê: a administradora configura valor de criação inicial (que não entra na mensalidade), limite de manutenções e a lista de serviços de cada plano; o gratuito não pode ter criação nem manutenção; conta comum não edita planos; e o que ela escreve aparece na vitrine.
  # origem: 22ee735 feat(admin): central administrativa...; eca0c22 feat(comercial): integra campanhas, cupons, combos e comunicacoes

  @integracao @backend @CT-ASS-008
  Cenário: A administradora edita o conteúdo do plano com validação e auditoria
    Quando ela define criação inicial de R$ 150,00, limite de manutenção 6 e três serviços para "designer"
    Então a oferta mostra a criação inicial, a mensalidade continua 4990 e a auditoria guarda o antes e o depois
    E valores inválidos (incluindo objeto no lugar de lista) respondem 400 e criação ou manutenção no plano gratuito responde 400 PLANO_INVALIDO
    E uma conta comum recebe 403 ao listar ou editar planos
    E na tela o botão Salvar só habilita com alteração, mostra "Plano salvo.", o novo benefício aparece na vitrine pública e a edição é desfeita no fim

  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: permissões de cardápio e WhatsApp bloqueiam publicação no servidor, sem perder rascunho ou publicação anterior
  # por quê: recursos pagos (cardápio, WhatsApp, efeitos como partículas) só podem ir ao ar se o plano os inclui; o servidor recusa (403 RECURSO_NAO_INCLUSO) mas guarda o rascunho e mantém a versão publicada antes.
  # origem: 7de8946 feat(planos): controla publicacao de cardapio e WhatsApp

  @integracao @backend @CT-ASS-009
  Cenário: Recursos fora do plano bloqueiam a publicação sem perder o trabalho
    Dado uma conta com plano "essencial" e um site publicado
    Quando a administradora desliga cardápio e WhatsApp do plano e a dona tenta publicar um site com cardápio
    Então a API responde 403 RECURSO_NAO_INCLUSO citando "cardápio", o rascunho é salvo, a revisão e a publicação anterior continuam e há alterações não publicadas
    E o mesmo vale para WhatsApp e para partículas
    E ao religar o recurso a publicação passa e a conta comum não consegue religar (403)
    E a auditoria tem o "plano_alterado" com os recursos desligados

  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: cota de IA é administrável, auditada e desativada por padrão
  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: API integrada exige assinatura e autorização de IA sem ativar o provedor
  # por quê: a geração de blocos por IA custa dinheiro: a cota por plano começa em 0, só administradora muda (limite máximo 100, nunca no gratuito) e, mesmo com cota, o provedor de IA fica desligado (503 IA_DESATIVADA) até autorização explícita.
  # origem: 27568b6 feat(ia): limita geracao por plano e persiste cotas de consumo

  Cenário: A cota de geração por IA é controlada pelo plano e começa desligada
    Quando a administradora define a cota 10 para "essencial"
    Então a cota é gravada e auditada, 101 e plano gratuito são recusados (400) e conta comum recebe 403
    E com cota 2 o acesso informa {disponivel: false, limite: 2, usadas: 0, restantes: 2} e a geração responde 503 IA_DESATIVADA
    E uma conta sem assinatura continua sem acesso (403)

  # ---------------- Cupons, campanha, régua ----------------

  # prova: tests/steps/integracao/plataforma/assinaturas/planos.test.mjs :: cupom: validade, cálculo no servidor, aceite do valor, concorrência e preço recorrente intacto
  # prova: tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts :: combo personalizado, vitrine e cupom: da administracao ao Pix
  # por quê: o desconto é calculado no servidor (nunca confiado ao navegador), só vale dentro da validade e uma vez por conta; o cliente tem de aceitar o valor final; o cupom vale na primeira cobrança e a mensalidade seguinte volta ao preço cheio.
  # origem: eca0c22 feat(comercial): integra campanhas, cupons, combos e comunicacoes
