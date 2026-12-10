# language: pt
@documentacao @e2e @frontend @age @FEAT-AGE-04
Funcionalidade: Encaixe e chamada aberta (fila de espera por vaga)
  # Identificador: FEAT-AGE-04
  # Módulo: sites-gerados/componentes/agendamento
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: ser atendido mais cedo sem furar a vez de quem chegou antes
  # Cenários: 1 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @frontend @CT-AGE-006
  Cenário: A fila demonstrativa recebe oferta quando outra reserva é cancelada
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/agendamento/encaixe-barbearia.spec.ts :: fila demonstrativa recebe oferta quando outra reserva é cancelada
    # por quê: prova no navegador (sem backend, API do site simulada com page.route) que o fluxo demonstrativo funciona inteiro: entrar na fila, cancelar a reserva anterior, aceitar, recarregar e ver o histórico ("Vaga liberada por cancelamento", "Cliente aceitou a oferta")
    # origem: cec860f feat(agenda): fila de encaixes demonstrativa
    Dado o site de barbearia demonstrativo com relógio fixo e a API do site interceptada
    Quando o visitante agenda 10:30, entra na fila e cancela a própria reserva
    Então a fila mostra "Vaga disponível", aceitar mostra "Atendimento confirmado"
    E depois de recarregar continua confirmado, com histórico visível
