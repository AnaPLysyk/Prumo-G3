# language: pt
@documentacao @unitario @frontend @aut @FEAT-AUT-04
Funcionalidade: Entrar, manter a sessão e proteger a conta
  # Identificador: FEAT-AUT-04
  # Módulo: plataforma/autenticacao
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que só eu acesse meus dados e ninguém descubra se um e-mail tem conta
  # Cenários: 2 (identificados como CT-AUT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento autenticacao.feature por tipo de teste e camada
  Como pessoa que usa o Prumo G3 (conta comum ou administradora)
  Quero criar a conta, entrar, recuperar a senha e sair com segurança
  Para que só eu acesse meus dados e ninguém descubra se um e-mail tem conta

  # O que este módulo faz
  #   Cadastro com código por e-mail, login por senha, por código e por Google, troca e recuperação de senha,
  #   sessões (lista, revogação, logout), sessão HttpOnly opcional, segundo fator (TOTP) obrigatório para administradora,
  #   limites de tentativas e de envio de e-mail, edição e exclusão da própria conta.
  # Onde está o código:
  #   backend/plataforma/autenticacao/ (controlador, servico-autenticacao, servico-email, servico-google, sessao-http, mfa-admin)
  #   frontend/plataforma/autenticacao/ (tela inicial, Entrar/Criar conta, barra da conta, sessão)
  # Testes cobertos neste arquivo: 79 (54 unitários de back/front + 25 e2e, sendo 8 deles o mesmo teste repetido por tamanho de tela)
  # Atenção: o servidor de teste usa e-mail falso e código fixo "123456"; nenhum e-mail real sai nestes testes.

  Contexto:
    Dado uma API em memória com o repositório de teste, e-mail simulado e código de confirmação "123456"

  # ---------------- Cadastro, login e códigos ----------------

  # prova: tests/steps/unitario/backend/plataforma/autenticacao/auth-flows.test.mjs :: cadastro aguarda confirmação, não revela conta existente e consome o código uma única vez
  # por quê: quem tenta se cadastrar com e-mail alheio não pode descobrir que a conta existe; a conta só nasce depois do código e o código vale uma vez.
  # origem: e8911aa feat: implement complete Prumo authentication

  @unitario @e2e @backend @frontend @CT-AUT-034
  Cenário: O código de recuperação vale uma única vez
    Dado dois códigos de recuperação cadastrados (só o hash fica guardado)
    Quando o mesmo código é enviado duas vezes ao mesmo tempo
    Então uma resposta é 200 e a outra 401, e um desafio inventado devolve 401
    E o primeiro código não funciona num novo desafio mas o segundo funciona
    E trocar ou remover o segredo do autenticador invalida a sessão aberta
    E pela tela o primeiro uso entra e o segundo uso do mesmo código mostra "Código inválido"

  # ---------------- Teste fora de lugar ----------------

  # prova: tests/steps/unitario/frontend/plataforma/autenticacao/editor-auth.test.mjs :: public prototype: IA manager, expanded flow editor and scripts compile
  # prova: tests/steps/unitario/frontend/plataforma/autenticacao/editor-auth.test.mjs :: public chat localizes its interface with the page language
  # prova: tests/steps/unitario/frontend/plataforma/autenticacao/editor-auth.test.mjs :: flow validation rejects cycles created by links between flows
  # por quê: o nome diz "autenticação", mas quase tudo é do Assistente do site (gerenciador de fluxos e chat público). As partes de autenticação são poucas: login sem senha fixa no código (sem "dev123", "ADMIN_PASSWORD"), campo e-mail e botão Criar conta no protótipo, e exatamente 5 chamadas a __portfolioAuthenticateEditor.
  # origem: a9306fe fix: move editor credential check to server and remove third-party project references; 0091320 feat(assistente): fluxos visuais, motor determinístico e plataforma multiusuário

  @unitario @frontend @CT-AUT-035
  Cenário: O código do protótipo não guarda senha e os scripts do assistente continuam válidos
    Quando o texto do protótipo e dos scripts é lido do disco
    Então não existe senha ou login escritos no código e todos os scripts compilam
    E a validação de fluxos recusa ciclo entre fluxos, o chat troca o texto entre inglês e português conforme o idioma da página e o endereço do portfólio é resolvido na ordem esperada
