# language: pt
@documentacao @unitario @frontend @age @FEAT-AGE-09
Funcionalidade: Encaixe e chamada aberta (fila de espera por vaga)
  # Identificador: FEAT-AGE-09
  # Módulo: sites-gerados/componentes/agendamento
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: ser atendido mais cedo sem furar a vez de quem chegou antes
  # Cenários: 3 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @frontend @CT-AGE-047 @CT-AGE-048
  Cenário: Na fila demonstrativa, cancelamento oferece ao primeiro, respeitando profissional e prazo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/agendamento/encaixe.test.mjs :: encaixe: oferta por cancelamento respeita prioridade, profissional e prazo
    # por quê: a agenda demonstrativa (sem API) usa a mesma regra: ordem de chegada, só o profissional certo, cancelamento anterior à entrada na fila não conta, recusa passa ao próximo
    # origem: cec860f feat(agenda): fila de encaixes demonstrativa
    Dado clientes a e b esperando o profissional leo (a chegou antes) e c esperando rafa
    Quando uma reserva de leo às 10:30 é cancelada depois da entrada na fila
    Então a recebe oferta de 10:30, b e c continuam aguardando
    Mas um cancelamento anterior à entrada na fila não gera oferta
    E se a recusa, b recebe a oferta

  @unitario @frontend @CT-AGE-049
  Cenário: Aceitar revalida conflito e prazo; horários impossíveis nunca são ofertados
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/agendamento/encaixe.test.mjs :: encaixe: aceite revalida conflitos e expiração; mantém protocolo
    # por quê: oferta aceita depois de 5 min, ou em horário que já foi ocupado, não pode virar reserva; espera passada do limite (1 h) expira
    # origem: cec860f feat(agenda): fila de encaixes demonstrativa
    Dado uma oferta de 10:30
    Quando existe agendamento no mesmo horário
    Então a reserva do encaixe não é criada
    E sem conflito a reserva sai "confirmado" com o mesmo id (protocolo)
    E após 5 min a oferta expira, e após 1 h um pedido sem oferta também expira
    E horário ocupado, no passado ou fora da grade (11:30) não é ofertado

  Cenário: Não oferece fora do expediente nem atravessando o fechamento
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/agendamento/encaixe.test.mjs :: encaixe: não oferece fora do expediente ou atravessando fechamento
    # por quê: domingo (fechado) e 18:45 (serviço terminaria depois das 19:00) não podem receber encaixe
    # origem: cec860f feat(agenda): fila de encaixes demonstrativa
    Quando alguém entra na fila no domingo ou às 18:45
    Então nenhum horário é ofertado
