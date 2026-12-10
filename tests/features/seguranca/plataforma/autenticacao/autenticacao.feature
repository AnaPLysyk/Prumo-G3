# language: pt
@documentacao @seguranca @integrada @aut @FEAT-AUT-02
Funcionalidade: Entrar, manter a sessão e proteger a conta
  # Identificador: FEAT-AUT-02
  # Módulo: plataforma/autenticacao
  # Tipo de teste: seguranca · Camada: integrada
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

  @unitario @backend @CT-AUT-009
  Cenário: A migração dos limites só cria tabelas e índices
    Quando o arquivo 006-limites-persistentes.sql é lido
    Então não há comandos destrutivos e há CREATE TABLE/INDEX IF NOT EXISTS para as duas tabelas

  # ---------------- Papel, status e controle de acesso ----------------

  # prova: tests/steps/seguranca/plataforma/autenticacao/seguranca-adversarial.test.mjs :: controle de acesso comercial: planos (e campanha, cupons, comunicacoes, pagamentos, auditoria — 6 testes gerados por um laço)
  # por quê: as 6 telas do Comercial devem responder 401 sem login, 403 para conta comum (ambas com cache-control "no-store") e 200 só para a administradora.
  # origem: ac75f22 fix(seguranca): valida papel e status da conta e adiciona gate no CI

  @unitario @backend @CT-AUT-010
  Cenário: As rotas do Comercial exigem login e papel de administradora
    Quando a rota é chamada sem token, com token de conta comum e com token de administradora
    Então a resposta é 401, 403 e 200, e as negativas não podem ficar em cache

  # prova: tests/steps/seguranca/plataforma/autenticacao/seguranca-adversarial.test.mjs :: papel atual no banco prevalece sobre sessao anterior
  # prova: tests/steps/seguranca/plataforma/autenticacao/seguranca-adversarial.test.mjs :: conta bloqueada perde acesso mesmo antes da limpeza de sessoes
  # prova: tests/steps/seguranca/plataforma/autenticacao/seguranca-adversarial.test.mjs :: administracao rebaixada perde acesso mesmo antes da limpeza de sessoes
  # por quê: o token traz o papel de quando foi emitido; se o banco mudou (promovida, bloqueada, rebaixada), o servidor tem que confiar no banco, e não no token antigo.
  # origem: ac75f22 fix(seguranca): valida papel e status da conta e adiciona gate no CI
