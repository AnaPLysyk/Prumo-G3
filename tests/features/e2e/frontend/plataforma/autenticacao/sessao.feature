# language: pt
@executavel @e2e @frontend @aut @FEAT-AUT-12 @autenticacao
Funcionalidade: Sessão de 2 horas
  # Identificador: FEAT-AUT-12
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: não digitar a senha toda hora e, ao mesmo tempo, não deixar uma sessão vencida aberta
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/autenticacao/
  Como pessoa que usa o editor
  Quero continuar logada ao abrir outra aba e só voltar ao login ao clicar em Sair ou depois de 2 horas
  Para não digitar a senha toda hora e, ao mesmo tempo, não deixar uma sessão vencida aberta

  @CT-AUT-053
  Cenário: Sem clicar em Sair, uma aba nova continua logada; clicar em Sair pede login de novo
    Dado que existe uma conta verificada
    E que a pessoa entrou pela tela de acesso na aba "primeira"
    Quando ela abre a aba "segunda" no endereço inicial
    Então a aba "segunda" mostra o editor
    Quando ela clica em Minha conta e depois em Sair na aba "segunda"
    Então a aba "segunda" não mostra o editor
    E a aba "primeira" volta a pedir login
    E a aba "primeira" não guarda token de sessão
    Quando ela abre a aba "terceira" no endereço inicial
    Então a aba "terceira" não mostra o editor
    E a aba "terceira" pede login

  @CT-AUT-054
  Cenário: Passadas as 2 horas, a sessão guardada é descartada e pede login
    Dado que existe uma conta verificada
    E que o navegador guarda a sessão dessa conta com o token vencido
    Quando ela abre a aba "segunda" no endereço inicial
    Então a aba "segunda" não mostra o editor
    E a sessão guardada no navegador foi descartada

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # Chamadas simultâneas de duas contas não se misturam
  #   por quê: a decisão de produto é que fechar a aba não desloga; só "Sair" ou o vencimento de 2 horas pedem login de novo.
  #   origem: a0bf40a feat(sessao): sessão de 2 horas que sobrevive a fechar a aba; só Sair ou o vencimento pedem login de novo
