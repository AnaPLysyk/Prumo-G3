# language: pt
@documentacao @unitario @backend @age @FEAT-AGE-06
Funcionalidade: Encaixe e chamada aberta (fila de espera por vaga)
  # Identificador: FEAT-AGE-06
  # Módulo: sites-gerados/agendamento
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: ser atendido mais cedo sem furar a vez de quem chegou antes
  # Cenários: 6 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento agendamento-encaixe.feature por tipo de teste e camada
  Como cliente que quer ser atendido logo
  Quero entrar numa fila e receber a vaga quando alguém cancelar, ou chamar qualquer barbeiro livre
  Para ser atendido mais cedo sem furar a vez de quem chegou antes

  # O que este módulo faz
  #   "Encaixe": o cliente entra na fila ("aguardando_encaixe"). Quando um horário é liberado, o primeiro da fila
  #   recebe a oferta ("encaixe_ofertado") por tempo limitado; aceita (confirmado), recusa ou deixa expirar.
  #   "Chamada aberta": o cliente pede atendimento a qualquer profissional ("*"); os livres veem a chamada, o primeiro
  #   que aceita ganha e a chamada some dos outros painéis.
  #
  # Onde está o código:
  #   backend/sites-gerados/agendamento/ (servico.ts solicitarEncaixe/agir, fila.ts, gestao.ts listarProfissional)
  #   frontend/sites-gerados/componentes/agendamento/encaixe.ts (simulação demonstrativa no navegador)
  #
  # História: encaixe transacional nasceu em e976e18 (2026-12-05); depois vieram reoferta automática (dfbb36e)
  # e chamada aberta com prioridade (1ef5161). A versão demonstrativa do navegador (cec860f) usa a mesma ideia.

  # ---------------------------------------------------------------- Backend: regras

  @unitario @backend @CT-AGE-011 @CT-AGE-012
  Cenário: Cancelamento oferece a vaga ao primeiro da fila; aceite confirma e fica auditado
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/encaixe-persistente.test.mjs :: fila persistente: cancelamento oferta por chegada, aceite bloqueia e audita
    # por quê: prioridade por ordem de chegada (A antes de B), horário ofertado fica bloqueado para terceiros, permissões por papel e histórico completo (encaixe_solicitado -> encaixe_ofertado -> confirmado) com aviso ao cliente
    # origem: e976e18 feat(agenda): encaixes transacionais e filas privadas no piloto
    Dado uma reserva existente e dois clientes A e B na fila (A chegou 1 s antes)
    Quando outro site ou outro profissional tenta ler a reserva de A
    Então o erro é NAO_ENCONTRADO
    E o cliente não pode oferecer encaixe a si mesmo (TRANSICAO)
    Quando o gestor cancela a reserva existente
    Então A passa a "encaixe_ofertado" no horário liberado e B continua "aguardando_encaixe"
    E o horário aparece indisponível para novas reservas
    E o profissional não aceita no lugar do cliente (TRANSICAO)
    Quando A aceita
    Então A fica "confirmado" com eventos [encaixe_solicitado, encaixe_ofertado, confirmado] e existe aviso de oferta ao cliente

  @unitario @integracao @backend @CT-AGE-013
  Cenário: Oferta manual, expiração e recusa
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/encaixe-persistente.test.mjs :: fila: oferta manual, expiração, recusa e disponibilidade
    # por quê: o profissional pode oferecer manualmente; oferta vencida vira "expirado" e não dá mais para aceitar; recusa vira "recusado". Também evita pedido duplicado do mesmo cliente (CONFLITO)
    # origem: e976e18 feat(agenda): encaixes transacionais e filas privadas no piloto
    Dado um cliente na fila, sem reserva a encaixar
    Quando o mesmo telefone entra de novo na fila
    Então o erro é CONFLITO
    Quando o profissional oferece e o prazo passa
    Então a consulta mostra "expirado" e aceitar dá TRANSICAO
    E uma recusa do profissional leva a "recusado"

  @unitario @backend @CT-AGE-014
  Cenário: Pela API HTTP o encaixe exige credencial e separa sites e profissionais
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/encaixe-persistente.test.mjs :: HTTP: fluxo de encaixe exige credencial e separa sites e profissionais
    # por quê: garantir os códigos HTTP do fluxo: 201 ao entrar na fila, 404 sem token ou em outro site, 403 se o cliente tenta oferecer, 200 se o gestor oferece, e o cliente aceita com seu token
    # origem: e976e18 feat(agenda): encaixes transacionais e filas privadas no piloto
    Quando o cliente entra na fila pela rota /encaixes
    Então o token abre a reserva dele, mas sem token ou em outro site a resposta é 404
    E "oferecer_encaixe" com token de cliente dá 403 e com credencial de gestor dá 200
    E o cliente aceita e a reserva fica "confirmado"

  @unitario @backend @CT-AGE-015
  Cenário: Oferta vencida passa ao próximo cliente sem duplicar eventos
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/encaixe-persistente.test.mjs :: oferta vencida passa ao próximo cliente em transação, sem duplicar eventos
    # por quê: quando A deixa vencer, B recebe a vaga uma única vez, mesmo com duas leituras simultâneas; a vaga liberada é consumida e os avisos de A ficam cancelados
    # origem: dfbb36e feat(agenda): reoferta automatica e gate PostgreSQL isolado
    Dado A com oferta vencida e B esperando
    Quando o worker da fila roda e duas consultas chegam juntas
    Então A está "expirado" e B "encaixe_ofertado" no mesmo horário
    E existe exatamente 1 evento "encaixe_ofertado" de B e nenhuma vaga liberada sobrando
    E os avisos de oferta de A estão cancelados

  @unitario @backend @CT-AGE-016
  Cenário: Chamada aberta: livres primeiro, ocupados depois, preço fixado e aceite único
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/encaixe-persistente.test.mjs :: chamada aberta: livres primeiro, ocupados depois, preço fixado e aceite único
    # por quê: barbeiro em atendimento não deve ser chamado agora, só depois que termina (30 s de fase). A chamada mostra preço e serviço, mas não o telefone do cliente. Dois barbeiros aceitando juntos: só um ganha
    # origem: 1ef5161 feat(agenda): chamada aberta com prioridade e aceite unico
    Dado p1 e p3 livres e p2 atendendo agora
    Quando um cliente faz uma chamada aberta
    Então p1 e p3 veem a chamada e p2 não
    E a chamada mostra preço (R$ 50,00) e nome do serviço, sem telefone
    E p2 não consegue oferecer antes da hora (NAO_ENCONTRADO) mas passa a ver a chamada 30 s depois, com início após o fim do atendimento atual
    Quando p1 e p3 aceitam ao mesmo tempo
    Então só um ganha, a chamada some de todos os painéis e o cliente aceita e fica com o profissional vencedor

  Cenário: Dispensar uma chamada não encerra o pedido e libera a próxima fase
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/encaixe-persistente.test.mjs :: chamada aberta: dispensa individual não encerra pedido e libera próxima fase
    # por quê: p1 dispensar só tira a chamada do painel dele; p2 ainda a vê; o pedido continua "aguardando_encaixe"; oferecer em outro site é NAO_ENCONTRADO
    # origem: 1ef5161 feat(agenda): chamada aberta com prioridade e aceite unico
    Dado uma chamada aberta feita por um cliente
    Quando p1 recusa
    Então p1 não a vê mais, p2 a vê e a reserva continua "aguardando_encaixe"
    E oferecer a partir de outro site dá NAO_ENCONTRADO
    E p2 oferecendo faz a reserva ficar com o profissional p2

  # ---------------------------------------------------------------- PostgreSQL de CI

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - encaixe-persistente (serviço) x encaixe-postgres-ci (PostgreSQL) x encaixe-piloto-local (navegador): repetem o caminho
  #     cancelar -> ofertar -> aceitar, cada um em uma camada diferente (memória, banco real, tela). Não são redundância pura;
  #     manter os três. O que sobra é o "oferta vencida passa ao próximo", que existe em memória e no CI com asserts quase iguais:
  #     manter os dois (o do CI é o único que prova a concorrência no banco).
  #   - encaixe.test.mjs (frontend) duplica conceitualmente a regra do backend, porque a agenda demonstrativa tem código próprio
  #     (encaixe.ts). Enquanto houver duas implementações é preciso manter os dois; o ideal é a demonstração reaproveitar o backend.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - chamada-piloto-local e encaixe-piloto-local são scripts .mjs que não usam o runner do Playwright: sem relatório, sem retry
  #     e sem trace. Funcionam no CI, mas falham sem mensagem amigável.
  #   - Esperas de 15 s (timeout) em polling de painel: se o CI estiver lento a falha seria "intermitente"; hoje não há mecanismo para isso além do timeout.
  #   - O texto "Situação: encaixe_ofertado" aparece com o identificador técnico na tela do profissional (chamada-piloto-local): o teste afirma o texto cru, o que fixa um detalhe de apresentação.
  # c) LACUNAS
  #   - Não há teste de oferta expirando sozinha na tela do cliente (só por consulta/worker).
  #   - Não há teste de recusa da chamada pelo cliente depois de ofertada.
  #   - Não há teste de lembrete/aviso de encaixe indo pelo WhatsApp (só o evento é conferido).

