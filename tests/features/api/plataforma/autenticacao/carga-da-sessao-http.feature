# language: pt
@executavel @api @integrada @aut @FEAT-AUT-06 @autenticacao @piloto-http
Funcionalidade: Carga autenticada com sessão em cookie
  # Identificador: FEAT-AUT-06
  # Módulo: plataforma/autenticacao
  # Tipo de teste: api · Camada: integrada
  # Objetivo: garantir que a revogação de uma sessão não atinge a outra
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/api/plataforma/autenticacao/
  Como responsável pela plataforma
  Quero que duas contas usando a API ao mesmo tempo continuem isoladas
  Para garantir que a revogação de uma sessão não atinge a outra

  @CT-AUT-037
  Cenário: Duas contas sob carga mantêm isolamento e revogação
    Dado que o ambiente de teste é local e descartável
    E que duas contas verificadas têm sessão em cookie
    Quando as duas contas consultam a própria conta em 10, 30 e 50 chamadas simultâneas
    Então cada resposta é 200, traz o e-mail da conta certa e não pode ser guardada em cache
    Quando a primeira conta encerra a sessão
    Então a primeira conta recebe 401 e a segunda continua recebendo 200
