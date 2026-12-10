# language: pt
@executavel @api @integrada @aut @FEAT-AUT-05 @autenticacao
Funcionalidade: Cadastro de conta com verificação de e-mail
  # Identificador: FEAT-AUT-05
  # Módulo: plataforma/autenticacao
  # Tipo de teste: api · Camada: integrada
  # Objetivo: receber uma sessão que realmente abre a minha conta
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/api/plataforma/autenticacao/
  Como pessoa nova na plataforma
  Quero criar minha conta confirmando o e-mail por código
  Para receber uma sessão que realmente abre a minha conta

  # Origem: antes vivia dentro do helper do spec de sessão de 2 horas, que só conferia a resposta do POST.
  # Aqui a conta é reconsultada por GET: o cadastro precisa ter escrito de verdade.
  @CT-AUT-036
  Cenário: O token devolvido na verificação abre a conta recém-criada
    Dado que uma pessoa pediu cadastro com o nome "Dona da Sessão"
    Quando ela confirma o código de e-mail recebido
    Então a API devolve um token de acesso
    E a consulta da conta com esse token devolve o nome "Dona da Sessão", o e-mail do cadastro e o papel "usuario"
