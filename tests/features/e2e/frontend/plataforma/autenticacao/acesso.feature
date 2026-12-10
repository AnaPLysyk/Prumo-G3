# language: pt
@executavel @e2e @frontend @aut @FEAT-AUT-07 @autenticacao
Funcionalidade: Tela de acesso
  # Identificador: FEAT-AUT-07
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: não ficar presa em um login que não responde ou que me deixa sem aviso
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/autenticacao/
  Como pessoa que chega à plataforma
  Quero entrar ou criar conta em qualquer tamanho de tela e entender o que deu errado
  Para não ficar presa em um login que não responde ou que me deixa sem aviso

  @CT-AUT-038
  Cenário: Login lento termina com aviso e permite nova tentativa
    Dado que a tela de acesso foi aberta com o relógio controlado
    E que o servidor de login não responde
    Quando a pessoa tenta entrar com o e-mail "qa-timeout@teste.local" e a senha padrão
    E passam 46 segundos
    Então a tela avisa "O servidor demorou para responder"
    Quando o servidor de login passa a responder "Credenciais invalidas" com status 401
    E a pessoa clica em Entrar de novo
    Então a tela avisa "Credenciais invalidas"
    E nenhuma sessão é guardada no navegador

  @CT-AUT-039
  Cenário: Erro de digitação no domínio é apontado sem enviar credenciais
    Dado que a tela de acesso está aberta
    E que as chamadas de login são monitoradas
    Quando a pessoa tenta entrar com o e-mail "qa@gmil.com" e a senha padrão
    Então a tela avisa "@gmail.com"
    E nenhuma credencial foi enviada ao servidor

  @CT-AUT-040
  Esquema do Cenário: Tela de acesso adaptada em <largura>x<altura>
    Dado que a pessoa usa uma tela de <largura> por <altura> pixels com movimento reduzido
    Quando a tela de acesso é aberta
    Então o campo de e-mail cabe na largura e aparece na primeira tela
    E os campos e botões têm altura de toque suficiente em telas de até 900 pixels
    E não há rolagem horizontal e a senha e o botão Entrar ficam totalmente visíveis
    E dá para alternar entre Entrar e Criar conta e trocar o tema sem perder o campo de e-mail

    Exemplos:
      | largura | altura |
      | 320     | 568    |
      | 360     | 800    |
      | 390     | 844    |
      | 844     | 390    |
      | 768     | 1024   |
      | 1024    | 768    |
      | 1440    | 900    |
      | 1920    | 1080   |

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # A sessão dura 2 horas e só "Sair" ou o vencimento pedem login
  #   por quê: servidor dormindo (Render) não pode deixar a pessoa olhando uma tela parada; e o erro de digitação "gmil.com" deve ser pego antes de enviar.
  #   origem: 2a72de2 fix(auth): limita espera e permite recuperar login; 06fdfc0 fix(login): espera o servidor acordar (45 s) antes de acusar demora
  # A tela de login avisa sobre demora do servidor e sobre domínio de e-mail digitado errado
  #   por quê: a tela de entrada tem que caber e ser tocável em celular, tablet e desktop (campos dentro da tela, alvo mínimo de toque, sem rolagem lateral).
  #   origem: 3bdac78 fix(ui): melhora responsividade e valida toque e rotacao
