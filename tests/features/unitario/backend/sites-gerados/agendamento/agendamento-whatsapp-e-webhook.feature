# language: pt
@documentacao @unitario @backend @age @FEAT-AGE-08
Funcionalidade: Avisos de WhatsApp da agenda e recibos de entrega (webhook)
  # Identificador: FEAT-AGE-08
  # Módulo: sites-gerados/agendamento
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: não gastar mensagem à toa, não incomodar pessoas erradas e saber se a mensagem foi entregue
  # Cenários: 12 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento agendamento-whatsapp-e-webhook.feature por tipo de teste e camada
  Como dona do estabelecimento
  Quero que cliente e profissional recebam os avisos certos, uma única vez, só para números autorizados
  Para não gastar mensagem à toa, não incomodar pessoas erradas e saber se a mensagem foi entregue

  # O que este módulo faz
  #   Cada mudança na reserva cria "avisos". Uma fila (FilaAgenda) entrega cada aviso a um único worker.
  #   O ProcessadorAgenda converte o aviso em template do WhatsApp (Meta Graph API) e envia pelo adaptador.
  #   O webhook recebe o recibo de entrega (sent, delivered, read, failed) com assinatura HMAC.
  #
  # Onde está o código:
  #   backend/sites-gerados/agendamento/ (fila.ts, processador.ts, whatsapp.ts, webhook.ts, telefone.ts, acesso-conversa.ts)
  #
  # História: o adaptador nasceu com o núcleo (58ddd1c), a fila em 9de048f, o processador e o piloto de
  # notificações em bb1d2de e o webhook de entrega junto com a homologação PostgreSQL em 3895f31.
  # Nada aqui chama a Meta de verdade: o transporte é sempre substituído por uma função de teste.

  # ---------------------------------------------------------------- Adaptador

  @unitario @backend @CT-AGE-035 @CT-AGE-036
  Cenário: O adaptador envia o template e o link dinâmico, mas aceitar não é entregar
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/whatsapp-agendamento.test.mjs :: adaptador envia template e link dinâmico, mas aceitação não significa entrega
    # por quê: confere a URL exata da Graph API (v27.0), o cabeçalho Bearer e o parâmetro do botão com o token. O resultado é só "aceito" com o id do provedor: a entrega real vem depois, pelo webhook
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma configuração com versão, telefoneId e token fictícios
    Quando o adaptador envia um template com parâmetro e sufixo de link
    Então a requisição vai para https://graph.facebook.com/v27.0/<telefoneId>/messages com "Bearer <token>"
    E o resultado é { estado: "aceito", idProvedor: "wamid.teste" }

  Cenário: Configuração inválida não chama a Meta e erros nunca viram sucesso
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/whatsapp-agendamento.test.mjs :: config inválida não dispara requisição; erros e timeout não viram sucesso
    # por quê: token vazio é "bloqueado" sem requisição; 400/401 são "falha"; 429/503 e erro de rede são "incerto" (podem ter sido entregues, não reenviar); resposta sem id também é "incerto"
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado um token vazio
    Então o envio é "bloqueado" e nenhuma requisição é feita
    Quando a Meta responde 400, 401, 429 ou 503, ou a rede falha, ou a resposta não traz id
    Então os estados são falha, falha, incerto, incerto, incerto e incerto

  # ---------------------------------------------------------------- Fila de avisos

  @unitario @backend @CT-AGE-037 @CT-AGE-038
  Cenário: Workers concorrentes pegam avisos diferentes e não repetem envio aceito
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fila-agenda.test.mjs :: workers concorrentes reservam avisos distintos e não repetem envio aceito
    # por quê: com duas instâncias do servidor, a mesma mensagem não pode sair duas vezes. Cada tentativa tem identificador; resultado com tentativa errada ou repetido é recusado
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado 2 avisos pendentes
    Quando 3 workers pedem um aviso ao mesmo tempo
    Então 2 recebem avisos diferentes e 1 recebe nada
    E registrar resultado com tentativa inválida devolve falso
    E registrar o resultado correto devolve verdadeiro e registrar de novo devolve falso
    E o id do provedor fica gravado no aviso

  @unitario @backend @CT-AGE-039
  Cenário: Lembretes só saem na hora e mensagens não os duplicam
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fila-agenda.test.mjs :: lembretes não são enviados antes da hora nem duplicados por mensagens
    # por quê: lembrete cedo demais ou repetido é irritante e custa dinheiro. A conversa entre cliente e profissional gera avisos próprios sem reabrir os lembretes
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado uma reserva confirmada e avisos iniciais já enviados
    Então nenhum aviso novo está pendente antes da hora
    Quando o cliente manda uma mensagem
    Então ela sai como aviso de "mensagem" com o texto
    Quando chega 1 hora antes do atendimento
    Então saem exatamente 2 lembretes de 60 min (um por pessoa) e depois nada mais

  @unitario @backend @CT-AGE-040
  Cenário: Cancelamento interrompe lembretes e só entrega o aviso de encerramento
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fila-agenda.test.mjs :: cancelamento interrompe lembretes e entrega apenas aviso de encerramento
    # por quê: não lembrar alguém de um atendimento cancelado
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado uma reserva confirmada com lembretes pendentes
    Quando ela é cancelada e o tempo chega a 15 min antes do horário
    Então só existem 2 entregas e todas são do evento "cancelado"

  Cenário: Worker que morreu no meio do envio não reenvia mensagem de resultado incerto
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fila-agenda.test.mjs :: worker interrompido não reenvia mensagem de resultado incerto
    # por quê: se o worker caiu depois de chamar a Meta mas antes de gravar o resultado, a mensagem pode já ter saído. Preferimos "incerto" (não reenviar) a mandar duas vezes
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado um aviso reservado por um worker que nunca registra o resultado
    Quando passam 61 segundos
    Então o aviso fica "incerto" e não volta para a fila

  # ---------------------------------------------------------------- Processador

  @unitario @backend @CT-AGE-041 @CT-AGE-042
  Cenário: O processador usa modelos distintos e o link do cliente funciona
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/processador-agenda.test.mjs :: processador envia modelos distintos, link de cliente funciona e original permanece válido
    # por quê: template "agendado_cliente" x "agendado_profissional"; só o cliente recebe botão com link (id.token); o token do link abre o atendimento mas não é gravado em texto no banco
    # origem: bb1d2de feat(agenda): acesso profissional, sincronizacao e notificacoes piloto
    Dado uma reserva solicitada e os dois destinatários na lista permitida
    Quando o processador roda
    Então saem 2 mensagens, com os modelos "agendado_cliente" e "agendado_profissional"
    E só a mensagem do cliente tem botão com link, cujo id é o da reserva
    E o token do link consulta a reserva, e o token original do cliente continua válido
    E o token do link não aparece no banco e rodar de novo não envia nada

  @unitario @backend @CT-AGE-043
  Cenário: Lembretes respeitam horário e cancelamento; ninguém fora da lista autorizada recebe
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/processador-agenda.test.mjs :: lembrete respeita horário e cancelamento; nenhum envio fora da lista autorizada
    # por quê: duas travas em um só cenário (hora do lembrete e lista de destinatários permitidos no ambiente de piloto)
    # origem: bb1d2de feat(agenda): acesso profissional, sincronizacao e notificacoes piloto
    Dado uma reserva confirmada e processada
    Então processar de novo não envia nada
    Quando chega 1 hora antes
    Então saem 2 lembretes
    Quando a reserva é cancelada
    Então 15 min antes nenhum lembrete a mais sai e todos os envios foram para números autorizados

  @unitario @backend @CT-AGE-044
  Cenário: Trocar o telefone do profissional não vaza o atendimento anterior
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/processador-agenda.test.mjs :: troca de telefone ou destinatário fora da lista impede vazamento de atendimento anterior
    # por quê: se o gestor troca o número do profissional, os avisos pendentes dele são cancelados e o novo número (fora da lista) não recebe aviso antigo
    # origem: bb1d2de feat(agenda): acesso profissional, sincronizacao e notificacoes piloto
    Dado avisos pendentes para o número antigo do profissional
    Quando o gestor troca o número e o processador roda
    Então só o cliente recebe e os avisos do profissional ficam "cancelado"

  Cenário: Destinatário não autorizado é bloqueado sem chamar o transporte
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/processador-agenda.test.mjs :: destinatário não autorizado é bloqueado sem chamar transporte
    # por quê: lista de permitidos vazia = nada sai; os avisos ficam "bloqueado" (proteção do ambiente de piloto contra mandar mensagem a cliente real)
    # origem: bb1d2de feat(agenda): acesso profissional, sincronizacao e notificacoes piloto
    Dado uma lista de destinatários permitidos vazia
    Quando o processador roda
    Então nenhum envio é feito e todos os avisos ficam "bloqueado"

  # ---------------------------------------------------------------- Webhook de recibos

  @unitario @integracao @backend @CT-AGE-045 @CT-AGE-046
  Cenário: O webhook valida assinatura, remetente, id e ordem dos recibos
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/webhook-agenda.test.mjs :: webhook HTTP valida assinatura original, remetente, id e ordem dos recibos
    # por quê: o webhook é público; só pode aceitar o que a Meta assinou (HMAC SHA-256 sobre o corpo cru). Também não pode vazar entre sites, aceitar outro telefoneId ou outro id de mensagem, nem retroceder o status (read -> sent)
    # origem: 3895f31 feat(agenda): webhook de entrega e homologacao PostgreSQL
    Dado um aviso "aceito" no site A (e um igual no site B) e o webhook registrado
    Então o desafio de verificação devolve o "challenge" com o token certo e 403 com o errado
    E assinatura de outro corpo dá 401 e nada muda
    E telefoneId ou id de mensagem desconhecidos dão 200 mas nada muda
    E sent -> delivered -> read avançam o status e voltar (read, sent, delivered, failed) não altera nada
    E o site B não é tocado e a situação do aviso continua "aceito"

  Cenário: Falha de entrega fica distinta de aceitação e é superada por entrega confirmada
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/webhook-agenda.test.mjs :: falha de entrega permanece distinta de aceitação e pode ser superada por entrega confirmada
    # por quê: a ordem de recibos da Meta pode chegar embaralhada; "failed" não vira "sent" depois, mas "delivered" prevalece
    # origem: 3895f31 feat(agenda): webhook de entrega e homologacao PostgreSQL
    Quando chegam failed, sent e delivered nessa ordem
    Então o status guardado é failed, failed e delivered

  # ---------------------------------------------------------------- Ponta a ponta com navegador

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - fila-agenda "lembretes... não duplicados" e processador-agenda "lembrete respeita horário" testam a mesma regra de hora
  #     em duas camadas (fila e processador). Manter ambos: um prova a seleção, o outro o envio efetivo.
  #   - webhook-agenda: o segundo teste repete parte da regra de ordem do primeiro; é pequeno e prova um caso específico (failed -> delivered).
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - whatsapp-agendamento não verifica timeout real (só erro lançado); o nome do teste promete "timeout".
  #   - agenda-piloto-local depende de relógio real (Date.now) e de loop de dias da semana; falha rara se o fuso do CI mudar o dia útil.
  #   - agenda-piloto-local é um único roteiro de ~60 passos: quando falha, o motivo fica escondido no meio. Seria mais claro quebrá-lo em
  #     3 roteiros (reserva e conflito; conversa; recibo de entrega), sem mudar a cobertura.
  # c) LACUNAS
  #   - Não há teste de retry/backoff quando a Meta devolve falha temporária (429): hoje vira "incerto" e não tenta de novo.
  #   - Não há teste do webhook com mensagem recebida do cliente (só recibos de status).
  #   - Não há teste de limite de mensagens por número/dia.

