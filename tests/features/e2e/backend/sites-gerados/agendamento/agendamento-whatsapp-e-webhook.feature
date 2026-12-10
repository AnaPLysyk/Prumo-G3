# language: pt
@documentacao @e2e @backend @age @FEAT-AGE-03
Funcionalidade: Avisos de WhatsApp da agenda e recibos de entrega (webhook)
  # Identificador: FEAT-AGE-03
  # Módulo: sites-gerados/agendamento
  # Tipo de teste: e2e · Camada: backend
  # Objetivo: não gastar mensagem à toa, não incomodar pessoas erradas e saber se a mensagem foi entregue
  # Cenários: 1 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @integracao @frontend @CT-AGE-005
  Cenário: Cliente, gestor e profissional conversam pela agenda e o recibo de entrega aparece no painel
    # prova: tests/steps/e2e/backend/sites-gerados/agendamento/agenda-piloto-local.mjs
    # por quê: é o teste de aceitação do piloto. Liga a API real (memória) com worker de notificações simulado e três navegadores: gestor configura números privados; profissional abre a "agenda profissional" por e-mail da conta; cliente reserva; profissional confirma e o cliente vê sem recarregar; o 2º cliente pega o mesmo horário e recebe "acabou de ser reservado"; link de notificação abre a reserva; atraso, mensagem e cancelamento aparecem nos três painéis; o recibo "delivered" assinado aparece como "Entregue" no painel do gestor
    # origem: cbb5516 feat(agenda): piloto integrado e E2E em dois navegadores (ampliado por 8b4428d, bb1d2de e 3895f31)
    Dado um estabelecimento com agenda real, WhatsApp simulado e só dois números permitidos
    Quando o gestor salva o número comercial e o celular do profissional (normalizados com 55)
    E o profissional abre "Minha agenda profissional" pelo endereço do estabelecimento
    Então a gestão desse endereço continua dando 404 para o profissional (não é dono)
    Quando o cliente 1 solicita com celular inválido
    Então vê "Confira o nome e o telefone celular"
    Quando corrige e solicita
    Então vê "Situação: solicitado" e o profissional vê o pedido
    Quando o profissional confirma
    Então o cliente 1 vê "confirmado" sem precisar recarregar
    E o cliente 2, no mesmo horário, vê "acabou de ser reservado" e o botão 09:00 desabilitado
    E o aviso "confirmado_cliente" é enviado e o link dele abre a reserva no outro navegador
    Quando o cliente avisa atraso e o profissional responde
    Então o histórico mostra "10 min" e a resposta nos três painéis
    Quando o profissional cancela
    Então o cliente vê "cancelado" e perde o botão de enviar mensagem
    E saem avisos de cancelado para cliente e profissional, todos para números autorizados
    E um recibo "delivered" assinado com o segredo do webhook faz o painel mostrar "Entregue"
