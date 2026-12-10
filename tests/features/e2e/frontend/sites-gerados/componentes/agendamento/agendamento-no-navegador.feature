# language: pt
@documentacao @e2e @frontend @age @FEAT-AGE-05
Funcionalidade: Agenda demonstrativa no site publicado (barbearia)
  # Identificador: FEAT-AGE-05
  # Módulo: sites-gerados/componentes/agendamento
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: ver a agenda funcionando antes de o estabelecimento ligar a agenda real
  # Cenários: 5 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento agendamento-no-navegador.feature por tipo de teste e camada
  Como visitante de um site de barbearia gerado pelo Prumo
  Quero escolher serviço, dia e horário, pedir e acompanhar meu agendamento
  Para ver a agenda funcionando antes de o estabelecimento ligar a agenda real

  # O que este módulo faz
  #   Existe a agenda DEMONSTRATIVA (sem backend, guarda no localStorage do navegador, visível no modelo "Barbearia demo")
  #   e a agenda REAL (API /api/v1/agenda, só em piloto; ver os outros arquivos agendamento-*.feature).
  #   Este arquivo cobre a demonstrativa e o que o modelo de barbearia mostra na tela.
  #
  # Onde está o código:
  #   frontend/sites-gerados/componentes/agendamento/ (agendamento.ts = regras; AgendaDemo.tsx = tela; encaixe.ts)
  #   frontend/sites-gerados/modelos/modelo-barbearia-demo.ts (o site de exemplo)
  #
  # História: a agenda demonstrativa veio com o modelo de barbearia (b067798, 2026-12-05). O teste de
  # "auditoria multicliente" (58ddd1c) foi escrito de propósito para EXPOR que a demo guarda no navegador
  # e por isso dois visitantes veem horários diferentes. Isso motivou o piloto com API real.

  # ---------------------------------------------------------------- Regras da grade

  @e2e @frontend @CT-AGE-007 @CT-AGE-008
  Cenário: Publicar a barbearia, solicitar, confirmar, reagendar, cancelar e conferir a tela
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/agendamento/barbearia-demo-agenda.spec.ts :: agenda demonstrativa: publicar, solicitar, confirmar, cancelar e configurar
    # por quê: percorre a jornada completa do visitante com a conta de teste real (cadastro, publicar o modelo, abrir /p/<endereco>): solicitar, aviso "Nenhuma mensagem foi enviada" na simulação do WhatsApp, painel da barbearia confirma, reagendar libera 09:00 e bloqueia 11:00, recarregar mantém "Aguardando confirmação", cancelar libera 11:00. No final confere o site: sem rolagem horizontal no celular, topo menor que 125 px, marca "BARBEARIA DEMO / ESTABELECIMENTO FICTÍCIO" e nenhuma imagem/vídeo (descaracteriza exemplo)
    # origem: b067798 fix(demo): descaracteriza exemplo de barbearia (e várias correções posteriores, como 79778f7 fix(ci): usa calendario de Sao Paulo nos testes de agenda)
    Dado uma conta nova que publicou o modelo de barbearia
    Quando o visitante escolhe "Corte + barba", um dia útil, 09:00, informa o nome e solicita
    Então vê "Solicitação registrada" e a simulação de WhatsApp avisa que nenhuma mensagem foi enviada
    Quando abre o painel demonstrativo e confirma
    Então vê "Horário confirmado"
    Quando reagenda para 11:00
    Então vê "Reagendamento registrado", 09:00 volta a ficar livre e 11:00 fica bloqueado
    E depois de recarregar, a tela ainda mostra "Seu agendamento · Aguardando confirmação"
    Quando cancela
    Então 11:00 volta a ficar disponível
    E no celular não há rolagem horizontal e o topo tem menos de 125 px
    E o site mostra a marca fictícia e não carrega imagem nem vídeo

  Cenário: Dois navegadores deveriam ver a mesma disponibilidade (defeito conhecido)
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/agendamento/auditoria-agenda-multicliente.spec.ts :: auditoria: detectar disponibilidade divergente em dois navegadores isolados
    # por quê: documenta o requisito real da agenda: se o cliente A reserva 09:00, o cliente B tem que ver 09:00 desabilitado. A demonstração guarda em localStorage e por isso isso NÃO acontece. O teste usa test.fail(true): ele "passa" enquanto o defeito existir e VAI FALHAR (aviso) no dia em que a demo passar a compartilhar reservas, lembrando de remover o test.fail
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente (ajustado em 79778f7 e bea8cc5)
    Dado dois navegadores isolados abrindo o mesmo site publicado
    Quando o primeiro solicita 09:00
    Então o segundo deveria ver 09:00 desabilitado
    Mas hoje o horário continua habilitado (falha esperada, marcada com test.fail)

  # ---------------------------------------------------------------- Testes que estão neste arquivo mas são de efeitos visuais

  @e2e @frontend @CT-AGE-009 @CT-AGE-010
  Cenário: Perspectiva 3D por rolagem persiste, anima e respeita movimento reduzido
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/agendamento/barbearia-demo-agenda.spec.ts :: perspectiva 3D: persiste, acompanha rolagem e respeita movimento reduzido
    # por quê: garante que a animação "perspectiva" configurada nos produtos da barbearia chega até a API pública, anima de verdade (transform muda ao rolar), não estoura a largura no celular e vira "sem movimento" com prefers-reduced-motion. NÃO é sobre agenda: usa a barbearia só como site de exemplo
    # origem: 848ed90 feat(movimento): perspectiva 3D por rolagem editavel
    Dado a barbearia com os 4 cartões de serviço usando a animação "perspectiva"
    Quando o site é salvo e publicado
    Então a API pública devolve a animação configurada
    E o último cartão anima ao rolar (transform muda e opacidade passa de 0,95)
    E no celular não há rolagem horizontal
    E com movimento reduzido o cartão fica opaco e sem transform

  Cenário: Composição "cinema imersivo" tem camadas, navega e é responsiva
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/agendamento/barbearia-demo-agenda.spec.ts :: cinema imersivo: camadas independentes, navegação e responsividade
    # por quê: garante a disposição "cinema" (imagem e legenda animam separado, altura dos cartões até 820 px, quatro larguras sem rolagem horizontal, movimento reduzido desliga a animação, link do cartão leva à agenda). NÃO é sobre agenda; só o último passo (link abre a agenda) usa o componente
    # origem: 34e646a feat(design): composicao cinema imersivo com planos de rolagem
    Dado a barbearia na disposição "cinema" com imagem e preço em cada cartão
    Então a imagem anima como "cinema-lente" e a legenda como "cinema-legenda"
    E ao rolar, a imagem muda de transform e a legenda fica opaca
    E em 1366, 1024, 768 e 390 px não há rolagem horizontal
    E com movimento reduzido a animação da imagem é "none"
    E clicar no link de um cartão mostra a agenda demonstrativa

  @e2e @frontend @CT-AGE-052
  Cenário: Site do Gunzel Barber publicado: agendar com WhatsApp fictício, confirmar, reagendar e cancelar
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/agendamento/jornada-gunzel.spec.ts :: site do Gunzel publicado: visitante agenda, WhatsApp fictício, painel da barbearia confirma, reagenda e cancela
    # por quê: confere, com conta nova e página pública real, que o modelo do primeiro cliente (serviços, endereço, "Seguir" do Instagram e agenda com os 23 serviços) funciona de ponta a ponta antes de ligar o WhatsApp de verdade; a mensagem só é montada na tela, com link de envio manual
    # origem: jornada pedida pelo cliente para validar o sistema antes da integração do WhatsApp
    Dado uma conta nova que publicou o site do Gunzel Barber
    Quando o visitante agenda um serviço, informa o nome e solicita
    Então vê a mensagem de WhatsApp fictícia com link de envio manual e nada é enviado
    E o painel da barbearia confirma, reagenda e o visitante cancela, liberando o horário
    E em 390 px a página não rola na horizontal
