# language: pt
@executavel @e2e @frontend @aut @FEAT-AUT-11 @autenticacao @piloto-http
Funcionalidade: Sessão em cookie HttpOnly
  # Identificador: FEAT-AUT-11
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que um script malicioso não roube o meu acesso
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/autenticacao/
  Como pessoa que usa o editor
  Quero que minha sessão fique num cookie que o JavaScript da página não consegue ler
  Para que um script malicioso não roube o meu acesso

  @CT-AUT-050
  Cenário: O transporte HTTP protege a sessão do JavaScript do navegador
    Dado que o ambiente de teste é local e descartável
    Quando uma conta nova é criada e verificada pedindo sessão em cookie
    Então a API entrega a sessão sem token no corpo e o cookie não aparece para o JavaScript
    E a consulta da conta só funciona com o modo de sessão em cookie
    E o cookie é HttpOnly, SameSite Strict e vale para o site todo
    Quando outra aba encerra essa sessão pela API
    Então a sessão deixa de valer e o cookie some do navegador

  @CT-AUT-051
  Cenário: Entrar pela interface abre o editor e o assistente e encerra as outras abas
    Dado que o build local usa o piloto de sessão HttpOnly
    E que existe uma conta verificada para o piloto HTTP
    Quando a pessoa entra pela tela de acesso com essa conta
    Então o editor abre
    E o navegador guarda só uma referência "http:" da sessão, sem token
    Quando ela abre o Assistente
    Então a chamada ao assistente usa o cookie e não envia cabeçalho Authorization
    Quando ela abre uma segunda aba, que também entra no editor, e clica em Sair
    Então as duas abas voltam ao login
    E o cookie de sessão é apagado do navegador

  @CT-AUT-052
  Cenário: Entrar por código de e-mail pela interface
    Dado que o build local usa o piloto de sessão HttpOnly
    E que existe uma conta verificada para o piloto HTTP
    Quando a pessoa pede para entrar com o código recebido por e-mail
    Então o editor abre
    E o navegador guarda só uma referência "http:" da sessão, sem token

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # No modo cookie a sessão é HttpOnly e o JSON não traz o token
  #   por quê: garantir pela tela que, no piloto cookie, o navegador guarda só uma referência (não o JWT), chamadas usam o cabeçalho de cookie e sair numa aba derruba as outras.
  #   origem: 9c03fcd feat(security): prepara sessao HttpOnly com piloto de interface; 982f32e test(e2e): espera o layout assentar antes de medir geometria e a revogacao do cookie antes de le-lo
  # Pela tela, o piloto cookie não guarda JWT e "Sair" encerra todas as abas
  #   por quê: com 10, 30 e 50 chamadas simultâneas, uma conta nunca recebe os dados da outra e revogar uma sessão não derruba a outra.
  #   origem: cda11ab fix(security): conclui CSP do assistente e amplia testes de sessao e carga
