# language: pt
@documentacao @e2e @backend @age @FEAT-AGE-01
Funcionalidade: Encaixe e chamada aberta (fila de espera por vaga)
  # Identificador: FEAT-AGE-01
  # Módulo: sites-gerados/agendamento
  # Tipo de teste: e2e · Camada: backend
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

  @e2e @backend @CT-AGE-001
  Cenário: Concorrência de encaixe em PostgreSQL descartável do GitHub Actions
    # prova: tests/steps/e2e/backend/sites-gerados/agendamento/encaixe-postgres-ci.mjs
    # por quê: provar com banco de verdade (migração 041-agenda-persistente.sql aplicada) que a disputa de horário, a expiração da oferta, o aceite único e a chamada aberta com dois profissionais têm um só vencedor e um só evento. Só roda com CI=true e banco 127.0.0.1/agenda_ci
    # origem: dfbb36e feat(agenda): reoferta automatica e gate PostgreSQL isolado (ampliado em 1ef5161 com a chamada aberta)
    Dado um PostgreSQL local descartável com a migração da agenda aplicada
    Quando dois serviços (dois pools) pedem o mesmo horário ao mesmo tempo
    Então só um é aceito
    E dois clientes entram na fila e, ao cancelar a reserva, o primeiro recebe a oferta
    E vencida a oferta, o segundo recebe a vaga uma vez só, mesmo com leituras simultâneas
    E dois aceites simultâneos do segundo cliente resultam em um único "confirmado" e um único evento "encaixe_ofertado"
    E numa chamada aberta, dois profissionais oferecendo juntos produzem um só vencedor e um só evento

  # ---------------------------------------------------------------- Navegador (piloto local, com API real em memória)

  @e2e @integracao @frontend @CT-AGE-002 @CT-AGE-003
  Cenário: Encaixe ponta a ponta: cliente e gestor em navegadores isolados
    # prova: tests/steps/e2e/backend/sites-gerados/agendamento/encaixe-piloto-local.mjs
    # por quê: confirma que a tela do cliente (celular) e a do gestor (desktop) concordam com a API: cancelamento -> oferta -> aceite -> recarga mantém confirmado; segundo da fila recebe oferta manual e recusa; o gestor vê no Histórico; sem credencial a gestão dá 404
    # origem: 1ef5161 feat(agenda): chamada aberta com prioridade e aceite unico (criado) e 664ebb1 test(agenda): homologa encaixes e inclui pilotos no CI
    Dado um site de barbearia publicado e um relógio de teste fixo (07/12/2026 10:00)
    E uma reserva anterior feita pela API
    Quando dois clientes entram na fila em navegadores diferentes
    Então o gestor vê os dois "aguardando_encaixe" no painel Fila de espera
    Quando a reserva anterior é cancelada pela API
    Então o primeiro cliente vê "Vaga disponível", aceita e vê "confirmado" mesmo depois de recarregar
    E o histórico mostra "encaixe_ofertado"
    Quando o gestor oferece o encaixe ao segundo e ele recusa
    Então o gestor vê o cliente como "recusado" no Histórico
    E a rota de gestão sem credencial devolve 404

  Cenário: Chamada em dois barbeiros: primeiro aceite ganha e a chamada some do outro
    # prova: tests/steps/e2e/backend/sites-gerados/agendamento/chamada-piloto-local.mjs
    # por quê: valida a regra de "chamada aberta" no navegador real: o cliente pede "Quero atendimento agora" com Profissional "*"; os dois barbeiros veem "Aceitar chamada" com o valor formatado em R$; quando um aceita, o botão do outro desaparece; o cliente aceita a vaga e a reserva vai para o barbeiro que aceitou
    # origem: 1ef5161 feat(agenda): chamada aberta com prioridade e aceite unico
    Dado um gestor e dois barbeiros com contas do Prumo vinculadas por e-mail
    Quando o cliente faz uma chamada aberta
    Então o cliente vê "Buscando barbeiros disponíveis" e os dois barbeiros veem "Aceitar chamada" com o preço do serviço
    Quando o barbeiro A aceita
    Então o painel do barbeiro B perde o botão "Aceitar chamada"
    E o cliente vê "Vaga disponível" com o nome do barbeiro A, aceita e vê "confirmado" (inclusive após recarregar)
    E a gestão mostra exatamente 1 reserva, com o profissional A

  # ---------------------------------------------------------------- Frontend: simulação demonstrativa
