# language: pt
@documentacao @unitario @frontend @age @FEAT-AGE-10
Funcionalidade: Agenda demonstrativa no site publicado (barbearia)
  # Identificador: FEAT-AGE-10
  # Módulo: sites-gerados/componentes/agendamento
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: ver a agenda funcionando antes de o estabelecimento ligar a agenda real
  # Cenários: 2 (identificados como CT-AGE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @frontend @CT-AGE-050 @CT-AGE-051
  Cenário: A grade respeita duração, dias úteis, passado e fechamento
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/agendamento/agendamento.test.mjs :: agenda: duração, dias úteis, passado e horário de encerramento
    # por quê: segunda-feira tem horários de 09:00 até 18:00 (serviço combo de 60 min termina às 19:00); domingo, dia passado e data inexistente (30/02) não têm horários
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado a agenda padrão e "agora" sábado 05/12/2026
    Quando se pedem horários de segunda 07/12 para o serviço "combo"
    Então o primeiro é 09:00 e o último 18:00
    E domingo, o dia anterior e a data inválida 2026-02-30 devolvem lista vazia

  Cenário: Conflito considera duração e profissional; cancelado libera; link do WhatsApp só com número
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/agendamento/agendamento.test.mjs :: agenda: conflitos por duração, profissional e cancelamento
    # por quê: um serviço de 60 min às 09:30 bloqueia 09:30 e 10:00 do mesmo profissional, mas não de outro; reserva cancelada não bloqueia. A mensagem traz a data formatada e o link wa.me só existe quando há número configurado
    # origem: 58ddd1c feat(agenda): nucleo do atendimento e auditoria multicliente
    Dado uma reserva confirmada de 60 min às 09:30 com leo
    Então leo não tem 09:30 nem 10:00, tem 10:30, e rafa tem 09:30
    E se a reserva estiver cancelada, 09:30 volta a ficar disponível
    E a mensagem contém "07/12/2026"
    E o link do WhatsApp é indefinido sem número e começa com https://wa.me/5511999990001?text= com número

  # ---------------------------------------------------------------- Navegador

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - nenhuma redundância real. encaixe-barbearia.spec.ts (outro arquivo .feature: agendamento-encaixe) usa a mesma base de página mas afirma outra coisa.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - barbearia-demo-agenda "agenda demonstrativa: ... e configurar": o título promete "configurar" mas nenhum passo configura a agenda.
  #   - O mesmo teste tira 3 capturas de tela e não compara com nada (evidência, não prova). O que prova é só a geometria medida.
  #   - Dois dos três testes do arquivo (perspectiva 3D e cinema imersivo) são de efeitos visuais, não de agenda. Ficam na pasta de agendamento só por terem
  #     usado o site da barbearia. O melhor lugar seria tests/e2e/frontend/sites-gerados/componentes/efeitos-visuais/ (não movido aqui por regra da tarefa).
  #   - auditoria-agenda-multicliente usa test.fail: um "teste verde" que na verdade confirma um defeito. É correto como lembrete, mas conta como verde no relatório.
  #   - Os 3 e2e usam dia "amanhã, pulando domingo" e esperam 09:00 disponível; depende da configuração dos dias do modelo.
  # c) LACUNAS
  #   - Nenhum teste e2e do componente AgendaDemo no editor (tela "Conteúdo" para configurar serviços, profissionais e dias).
  #   - Não há teste de que o visitante da agenda REAL (não demonstrativa) usa a API: só o piloto local (agendamento-whatsapp-e-webhook.feature) cobre isso.
  #   - Não há teste de acessibilidade (rótulos, foco por teclado) da agenda.

