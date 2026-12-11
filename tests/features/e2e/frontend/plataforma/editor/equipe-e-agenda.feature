# language: pt
@documentacao @e2e @frontend @eqa @FEAT-EQA-01
Funcionalidade: Equipe e agenda são a mesma lista de pessoas
  # Identificador: FEAT-EQA-01
  # Módulo: plataforma/editor
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: trocar nome e foto de uma pessoa da equipe vale na agenda do site e na gestão do Desempenho
  # Cenários: 2 (identificados como CT-EQA-001 e CT-EQA-002; cada um lista em "# prova:" o teste que o executa)
  Como dona do site
  Quero clicar numa pessoa da equipe e trocar a foto e o nome dela
  Para que a agenda e o Desempenho mostrem a mesma pessoa, sem repetir o cadastro

  @e2e @frontend @CT-EQA-001
  Cenário: Nome e foto editados no painel da equipe chegam à agenda do site com o mesmo id
    # prova: tests/steps/e2e/frontend/plataforma/editor/equipe-e-agenda.spec.ts :: editar nome e foto de uma pessoa da equipe muda a agenda do mesmo site e fica gravado com id estável
    # por quê: o agendamento é guardado pelo id da pessoa; trocar o nome não pode trocar a pessoa nem perder a agenda dela
    # origem: pedido do cliente: o modal da equipe abre a agenda configurada e a foto e o nome precisam ser editáveis
    Dado o site da Gunzel aberto no editor
    Quando a dona clica numa pessoa da equipe, envia uma foto e troca o nome
    Então a prévia mostra o nome e a foto novos
    E o rascunho guarda o nome novo na equipe e nos profissionais da agenda, com o mesmo id e a foto na biblioteca

  @e2e @frontend @CT-EQA-002
  Cenário: A aba Profissionais do Desempenho mostra o nome e a foto vindos do editor
    # prova: tests/steps/e2e/frontend/plataforma/editor/equipe-e-agenda.spec.ts :: no Desempenho a aba Profissionais mostra o nome e a foto que a pessoa recebeu no editor
    # por quê: a gestão da agenda da pessoa precisa mostrar quem ela é hoje, não o cadastro antigo
    # origem: pedido do cliente: isso tem que refletir lá em Desempenho
    Dado um site publicado com o protótipo incorporado e uma pessoa renomeada com foto
    Quando a dona abre as abas Profissionais e Agenda do Desempenho
    Então o nome e a foto novos aparecem nas duas telas
