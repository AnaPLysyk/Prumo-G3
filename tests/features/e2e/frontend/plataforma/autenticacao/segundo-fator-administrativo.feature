# language: pt
@executavel @e2e @frontend @aut @FEAT-AUT-10 @autenticacao @piloto-mfa
Funcionalidade: Segundo fator da administradora
  # Identificador: FEAT-AUT-10
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que a central administrativa só abra depois da segunda verificação e sem token legível pelo JavaScript
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/autenticacao/
  Como administradora da plataforma
  Quero confirmar meu acesso com um código do autenticador ou de recuperação
  Para que a central administrativa só abra depois da segunda verificação e sem token legível pelo JavaScript

  @CT-AUT-048
  Cenário: O segundo fator protege a central e não grava token no navegador
    Dado que o piloto local de segundo fator com sessão HttpOnly está ligado
    Quando a administradora informa e-mail e senha na tela de acesso
    Então a tela pede a verificação em dois fatores
    E o editor não aparece
    E o navegador não guarda token de sessão nem cookie de sessão
    Quando ela confirma com um código do autenticador errado
    Então a tela avisa "Código inválido"
    Quando ela confirma com o código atual do autenticador
    Então o editor abre
    E o token não fica em sessionStorage e o cookie de sessão é HttpOnly
    Quando ela abre o painel Administrador
    Então a região Administrador está visível

  @CT-AUT-049
  Cenário: O código de recuperação serve uma única vez
    Dado que o piloto local de segundo fator com sessão HttpOnly está ligado
    Quando a administradora entra com o código de recuperação
    Então o editor abre
    E o token não fica em sessionStorage e o cookie de sessão é HttpOnly
    Quando ela clica em Minha conta e depois em Sair
    Então o botão Entrar volta a aparecer
    Quando a administradora entra com o código de recuperação
    Então a tela avisa "Código inválido"
    E o editor não aparece
