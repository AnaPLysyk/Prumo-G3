# language: pt
@documentacao @e2e @backend @age @FEAT-AGE-02
Funcionalidade: Regras da agenda (reserva, confirmação, cancelamento, privacidade e persistência)
  # Identificador: FEAT-AGE-02
  # Módulo: sites-gerados/agendamento
  # Tipo de teste: e2e · Camada: backend
  # Objetivo: não ter dois clientes no mesmo horário, não vazar telefone nem link de atendimento, e não perder dados
  # Cenários: 1 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento agendamento-regras.feature por tipo de teste e camada
  Como dona de um estabelecimento (ex.: barbearia) com agenda no site gerado pelo Prumo
  Quero que cada horário seja reservado uma única vez e que só quem deve mexer na reserva consiga mexer
  Para não ter dois clientes no mesmo horário, não vazar telefone nem link de atendimento, e não perder dados

  # O que este módulo faz
  #   A agenda recebe solicitações de horário, deixa o profissional confirmar, gera avisos de WhatsApp
  #   (agendado, confirmado, lembrete, cancelado, atraso, mensagem) e guarda tudo no banco com transação.
  #   Este arquivo cobre as REGRAS. Fila de encaixe, WhatsApp/webhook e navegador estão em
  #   agendamento-encaixe.feature, agendamento-whatsapp-e-webhook.feature e agendamento-no-navegador.feature.
  #
  # Onde está o código:
  #   backend/sites-gerados/agendamento/  (fluxo.ts = regras puras; servico.ts = serviço; repositorio.ts = memória/PostgreSQL;
  #   gestao.ts = configuração privada; acesso-conversa.ts = token do cliente; controlador.ts = rotas /api/v1/agenda/...)
  #   frontend/sites-gerados/componentes/agendamento/agendamento.ts (agenda demonstrativa no navegador)
  #
  # História: todo o módulo nasceu em 2026-12-05 (commits feat(agenda)) como "piloto": as rotas só existem
  # quando buildApp({ agendaPiloto: true }). Por isso não aparecem em docs/gerados/openapi.yaml (ver AGENTS.md).
  # Os testes foram escritos junto com cada camada: núcleo -> persistência -> painel -> notificações -> encaixe.

  # ---------------------------------------------------------------- Regras puras do atendimento

  @e2e @backend @CT-AGE-004
  Cenário: A mesma disputa e a fila funcionam em PostgreSQL real (Neon, manual)
    # prova: tests/steps/e2e/backend/sites-gerados/agendamento/agenda-neon-piloto.mjs
    # por quê: a memória nunca prova transação de verdade. Roda só com banco Neon isolado informado por QA_AGENDA_DATABASE_URL: disputa de horário por dois pools, fila de avisos concorrente, rollback e cancelamento persistido
    # origem: 3895f31 feat(agenda): webhook de entrega e homologacao PostgreSQL
    Dado o site de teste isolado no Neon (endereço qa-agenda-neon-isolado-b, despublicado)
    Quando dois serviços com conexões diferentes pedem o mesmo horário
    Então só um consegue, a segunda conexão enxerga a reserva e o token do cliente consulta o atendimento
    E 3 workers disputando a fila reservam 2 avisos diferentes
    E uma transação que lança erro é desfeita (estado igual ao anterior)
    E o gestor cancela e o estado fica "cancelado" no banco
