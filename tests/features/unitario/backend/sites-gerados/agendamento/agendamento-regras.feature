# language: pt
@documentacao @unitario @backend @age @FEAT-AGE-07
Funcionalidade: Regras da agenda (reserva, confirmação, cancelamento, privacidade e persistência)
  # Identificador: FEAT-AGE-07
  # Módulo: sites-gerados/agendamento
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: não ter dois clientes no mesmo horário, não vazar telefone nem link de atendimento, e não perder dados
  # Cenários: 18 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @backend @CT-AGE-017 @CT-AGE-018
  Cenário: Uma solicitação gera avisos mas não confirma sozinha
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: solicitação gera avisos para cliente e profissional, sem confirmar
    # por quê: garantir que o estado inicial é "solicitado" e que cliente e profissional recebem o aviso "agendado"
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva nova de 2 horas à frente
    Quando a reserva é criada
    Então o estado é "solicitado"
    E existem 2 avisos "agendado" (um por pessoa)

  @unitario @backend @CT-AGE-019
  Cenário: Duas reservas não ocupam o mesmo horário do mesmo profissional
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: reserva sobreposta bloqueada, adjacente e profissional distinto permitidos
    # por quê: regra central da agenda. Sobreposição dá CONFLITO; horário colado, outro profissional e outro site são permitidos
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva existente do profissional p1 no site s1
    Quando outra reserva começa 5 minutos depois dentro do mesmo intervalo
    Então o erro é CONFLITO
    Mas uma reserva que começa quando a outra termina é aceita
    E o mesmo horário com outro profissional ou em outro site é aceito

  @unitario @backend @CT-AGE-020
  Cenário: Só o profissional ou o gestor confirma, e a confirmação agenda os lembretes
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: cliente não confirma atendimento; profissional confirma e programa 3 lembretes por pessoa
    # por quê: impedir que o cliente se autoconfirme; lembretes têm hora própria e chaves únicas (sem envio duplicado)
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva "solicitada" com lembretes de 60, 30 e 15 minutos
    Quando o cliente tenta confirmar
    Então o erro é TRANSICAO
    Quando o profissional confirma
    Então o estado é "confirmado" e há 6 lembretes (3 por pessoa) com chaves todas diferentes
    E um lembrete só é válido a partir da sua hora e deixa de valer quando o atendimento começa

  @unitario @backend @CT-AGE-021
  Cenário: Cancelar por qualquer participante encerra avisos e libera o horário
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: cancelamento por qualquer participante encerra avisos e libera a vaga
    # por quê: evitar lembrete de atendimento cancelado e vaga presa
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva confirmada
    Quando o cliente ou o profissional cancela
    Então o estado é "cancelado" e só existem 2 avisos de "cancelado"
    E o lembrete antigo deixa de ser válido
    E o horário volta a aceitar nova reserva
    E mensagens novas são recusadas com ENCERRADA

  @unitario @backend @CT-AGE-022
  Cenário: Atraso e mensagem vão para o outro participante
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: aviso de atraso e conversa são dirigidos ao outro participante
    # por quê: o aviso de atraso do cliente deve chegar ao profissional (e a resposta ao cliente), nunca a quem enviou
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva confirmada
    Quando o cliente avisa 10 minutos de atraso e o profissional responde
    Então o aviso de atraso vai só ao profissional e a mensagem só ao cliente
    E atraso negativo (ATRASO) e mensagem em branco (MENSAGEM) são recusados

  @unitario @backend @CT-AGE-023
  Cenário: Reagendar invalida o lembrete antigo e exige nova confirmação
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: reagendamento invalida lembrete antigo, nova confirmação programa o novo horário
    # por quê: sem isso o cliente receberia lembrete do horário velho
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva confirmada com lembrete programado
    Quando o cliente reagenda para 1 hora depois
    Então volta para "solicitado" e o lembrete antigo vira inválido
    E confirmada de novo, o lembrete usa a nova hora
    E reagendar para um horário ocupado dá OCUPADO

  @unitario @backend @CT-AGE-024
  Cenário: Comando repetido ou antigo é rejeitado (controle otimista)
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: controle otimista rejeita comandos repetidos e antigos
    # por quê: dois navegadores agindo sobre a mesma reserva não podem se sobrescrever; vale o número de revisão
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva já confirmada (revisão 2)
    Quando chega um comando com revisão 1
    Então o erro é REVISAO

  @unitario @backend @CT-AGE-025
  Cenário: Quem não aceitou WhatsApp não recebe aviso
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: consentimento ausente bloqueia aviso ao destinatário
    # por quê: consentimento (LGPD/regras do WhatsApp). Só o profissional recebe quando o cliente não aceitou
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado um cliente que não aceita WhatsApp
    Quando a reserva é criada e confirmada
    Então todos os avisos têm como destinatário apenas o profissional

  @unitario @backend @CT-AGE-026
  Cenário: Concluir o atendimento encerra a conversa; cliente não conclui
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: conclusão encerra conversa e impede lembrete; cliente não pode concluir
    # por quê: ciclo de vida completo (confirmado -> em atendimento -> concluído) com permissões por papel
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado um atendimento iniciado pelo profissional
    Quando o cliente tenta concluir
    Então o erro é TRANSICAO
    Quando o profissional conclui
    Então o estado é "concluido", mensagens dão ENCERRADA e nenhum lembrete é mais válido

  Cenário: Horário no passado ou duração inválida não entra na agenda
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/fluxo-agendamento.test.mjs :: horário passado e duração inválida não entram na agenda
    # por quê: barrar dado absurdo antes de gravar
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Quando a reserva começa 1 ms no passado, ou termina quando começa
    Então o erro é INVALIDA

  # ---------------------------------------------------------------- Serviço com repositório (concorrência e rollback)

  @unitario @backend @CT-AGE-027 @CT-AGE-028
  Cenário: Dois clientes disputando o mesmo horário: um ganha e o outro é rejeitado
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/agenda-persistente.test.mjs :: duas solicitações concorrentes: uma reserva e uma rejeição, sem avisos órfãos
    # por quê: o risco real de uma agenda é a condição de corrida. Prova que sobra 1 reserva, 2 avisos, 1 evento (nada órfão) e que o outro profissional continua livre
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado duas instâncias do serviço compartilhando o mesmo repositório
    Quando ambas solicitam o mesmo horário ao mesmo tempo
    Então uma dá certo e uma é rejeitada
    E o horário do profissional p1 fica indisponível e o do p2 continua disponível

  @unitario @backend @CT-AGE-029
  Cenário: Cancelar libera a vaga e a conversa funciona entre instâncias
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/agenda-persistente.test.mjs :: comunicação compartilhada entre instâncias e cancelamento libera a vaga
    # por quê: simula dois servidores (Render com mais de uma instância). Atraso e mensagem não podem duplicar lembretes; cancelar cancela os lembretes pendentes
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado uma reserva confirmada (4 lembretes) vista por duas instâncias
    Quando o cliente avisa atraso e o profissional responde por outra instância
    Então o cliente lê a resposta do profissional e a quantidade de lembretes não muda
    Quando o profissional cancela
    Então todos os lembretes ficam "cancelado", mensagens dão ENCERRADA e o horário volta a ficar livre para nova reserva

  @unitario @backend @CT-AGE-030
  Cenário: Autorização presa ao site, à reserva e ao profissional; preço e duração não vêm do visitante
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/agenda-persistente.test.mjs :: autorização é vinculada a reserva, profissional e site; preço/duração não são confiados ao visitante
    # por quê: isolamento multicliente. Token de um site não abre reserva de outro; outro profissional não lê; horário fora da grade é HORARIO_INVALIDO; o fim vem da configuração do serviço
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado uma reserva do site s1 com token do cliente
    Quando o token é usado no site s2, ou o profissional p2 tenta ler, ou o cliente tenta confirmar
    Então os erros são NAO_ENCONTRADO, NAO_ENCONTRADO e TRANSICAO
    E um início fora da grade dá HORARIO_INVALIDO
    E o fim gravado é início + 30 min do serviço, não um valor enviado pelo cliente

  @unitario @backend @CT-AGE-031
  Cenário: Uma transação que falha não deixa rastro
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/agenda-persistente.test.mjs :: transação falha sem alterar dados ou histórico
    # por quê: reagendar para horário ocupado (OCUPADO) não pode deixar meia alteração nem evento no histórico
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Quando um reagendamento falha por horário ocupado
    Então o conteúdo do repositório é idêntico ao de antes

  @unitario @backend @CT-AGE-032
  Cenário: O link privado do cliente usa token aleatório e só guarda o hash
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/acesso-conversa-agendamento.test.mjs :: link usa token aleatório e guarda somente hash
    # por quê: se o banco vazar, os links de atendimento não podem ser reconstruídos. O token vai no fragmento (#atendimento=), que não é enviado em logs de servidor
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Quando dois acessos são emitidos para a mesma reserva
    Então os tokens são diferentes e o hash guardado difere do token
    E o link tem a forma "...#atendimento=<token>", sem query string

  Cenário: O acesso não vale para outro site, outra reserva, token errado, expirado ou revogado
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/acesso-conversa-agendamento.test.mjs :: acesso não permite troca de site, reserva, token ou acesso expirado
    # por quê: cada condição de recusa é uma forma de vazamento de conversa. Link com http (não https) também é recusado (LINK_INVALIDO)
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado um acesso emitido para s1/r1
    Então validar com s2, com r2, com token cortado, no instante do fim ou com revogado=true devolve falso

  # ---------------------------------------------------------------- API HTTP e gestão

  @unitario @integracao @backend @CT-AGE-033 @CT-AGE-034
  Cenário: Pela API HTTP: clientes concorrentes, atendimento, acesso restrito e encerramento
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/api-agenda-real.test.mjs :: HTTP: clientes concorrentes, atendimento, acesso restrito e encerramento
    # por quê: o contrato real das rotas (400 telefone inválido, 201/409 na disputa, 404 sem token ou em outro site, 403 cliente confirmando, 409 após cancelar, cache-control no-store). É o teste mais completo da API de agenda
    # origem: 9de048f feat(agenda): persistencia transacional, API experimental e fila de avisos
    Dado a API de agenda registrada com um gestor fictício do site s1
    Quando dois clientes pedem o mesmo horário
    Então as respostas são 201 e 409 e telefone inválido dá 400
    E sem token ou em outro site a leitura dá 404, e o cliente confirmando dá 403
    E o gestor confirma (200), cliente avisa atraso, gestor manda mensagem e a leitura vem com "no-store"
    E após cancelar o horário volta a ficar livre, mensagens do cliente dão 409 e os lembretes ficam cancelados

  Cenário: Números privados ficam só com o dono e nunca vão para o cliente
    # prova: tests/steps/unitario/backend/sites-gerados/agendamento/gestao-agenda.test.mjs :: gestão mantém números privados, autoriza apenas dono, e rejeita telefone incompleto
    # por quê: telefone do profissional e do cliente são dados pessoais. A leitura do cliente e a lista do gestor não podem conter token nem telefone; desligar o WhatsApp do profissional cancela os avisos dele
    # origem: 8b4428d feat(agenda): painel privado de gestao e E2E cliente gestor
    Dado um gestor autorizado e outro site sem permissão
    Quando se tenta ler a gestão sem login, em site alheio, ou salvar com telefone incompleto ou profissional desconhecido
    Então as respostas são 404, 404, 400 e 400
    E ao salvar corretamente os números são normalizados (55 + DDD) e lembretes duplicados são removidos
    E a resposta ao cliente não contém telefone do profissional, do cliente nem "configPrivada"
    E ao desligar o WhatsApp do profissional os avisos dele ficam "cancelado"

  # ---------------------------------------------------------------- PostgreSQL real

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - agenda-persistente "comunicação compartilhada... cancelamento libera a vaga" e fluxo-agendamento "cancelamento por qualquer participante":
  #     parte do assert é igual (estado cancelado, lembretes cancelados, vaga livre), mas em camadas diferentes (função pura x serviço
  #     com repositório). Manter os dois; o de fluxo cobre papéis, o de serviço cobre persistência.
  #   - api-agenda-real (HTTP) repete a disputa 201/409 que agenda-persistente já prova no serviço. Manter: aqui a prova é o código HTTP.
  #   - agenda-neon-piloto repete a disputa/fila que encaixe-postgres-ci também prova em PostgreSQL. Manter o do CI (automático, descartável)
  #     como prova oficial; o do Neon é homologação manual do banco real.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - Os testes de HTTP usam telefone de variável de ambiente (QA_CELULAR_VALIDO/INVALIDO) com padrão fixo: não são aleatórios, mas o texto do 400 não é conferido, só o status.
  #   - agenda-neon-piloto só roda com variáveis de ambiente; nunca roda no CI normal (por desenho). Sem elas falha em assert.ok, não é "pulado".
  # c) LACUNAS
  #   - Nenhum teste cobre fuso horário/horário de verão na grade (hoje o Brasil não tem horário de verão, mas a regra usa -03:00 fixo no navegador).
  #   - Não há teste de rate limit ou de tamanho máximo do texto da mensagem na rota.
  #   - Não há teste de reagendar pela API HTTP (só pelo serviço e pela função pura).
  #   - Rotas de agenda não estão em docs/gerados/openapi.yaml por serem piloto (decisão do AGENTS.md), logo não há auditoria de contrato para elas.

