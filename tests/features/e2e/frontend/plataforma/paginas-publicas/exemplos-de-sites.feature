# language: pt
@executavel @e2e @frontend @pag @FEAT-PAG-02 @paginas-publicas @exemplos
Funcionalidade: Galeria de exemplos de sites
  # Identificador: FEAT-PAG-02
  # Módulo: plataforma/paginas-publicas
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: entender o que o Prumo entrega antes de criar o meu
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/paginas-publicas/
  Como visitante curiosa ou dona de um dos sites de exemplo
  Quero ver os nove sites demonstrativos e abrir cada um no editor
  Para entender o que o Prumo entrega antes de criar o meu

  Contexto:
    Dado que os nove sites de exemplo foram semeados pela API real

  @CT-PAG-011
  Cenário: A semeadura é idempotente
    Quando os exemplos são semeados outra vez
    Então os mesmos nove endereços voltam
    E a lista pública de exemplos tem cada endereço uma única vez

  @CT-PAG-012
  Cenário: A galeria mostra os nove cartões
    Quando a visitante abre a galeria de exemplos
    Então há um cartão para cada um dos nove sites

  @CT-PAG-013
  Esquema do Cenário: Cada site público abre sem erro nem rolagem horizontal em <largura>px
    Dado que a pessoa usa uma tela de <largura> por 900 pixels
    Quando a visitante abre cada site de exemplo pelo endereço público
    Então cada site aparece como demonstrativo, sem texto proibido, sem rolagem horizontal e sem erros no console

    Exemplos:
      | largura |
      | 1440    |
      | 390     |

  @CT-PAG-014
  Cenário: Os nove sites têm identidades visuais todas distintas
    Quando a API devolve o documento de cada site de exemplo
    Então dois sites quaisquer diferem em pelo menos 6 campos de design
    E as nove assinaturas de design são diferentes
    E as nove aparências desenhadas na tela são diferentes

  @CT-PAG-015
  Cenário: Cada exemplo abre no editor da dona e pode ser editado
    Quando a dona de cada exemplo entra com a própria conta
    Então o editor mostra o site pelo nome e a lista de seções com a estrutura do exemplo

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # As páginas institucionais seguem o sistema de design e o tema escolhido
  #   por quê: o script que cria os nove sites de exemplo pode rodar de novo (em homologação, por exemplo) sem duplicar nada: os mesmos endereços são atualizados e cada um aparece uma só vez na lista pública.
  #   origem: 739715c feat(exemplos): script que semeia 9 sites de exemplo usando o motor do editor
  # Semear os exemplos duas vezes não duplica sites
  #   por quê: a página /exemplos precisa mostrar um cartão ligado ao endereço de cada exemplo.
  #   origem: 739715c feat(exemplos): script que semeia 9 sites de exemplo usando o motor do editor; 32b8c79 feat(publicacao): links publicos curtos sem prefixo p
  # A galeria mostra um cartão para cada exemplo
  #   por quê: um exemplo quebrado é a pior propaganda do produto: cada site tem que abrir, mostrar texto "demonstrativo", não ter erro de console, não rolar para o lado e, principalmente, não conter dados reais (nomes da dona, da empresa ou de empregadores anteriores).
  #   origem: 739715c feat(exemplos): script que semeia 9 sites de exemplo usando o motor do editor
  # Cada exemplo abre limpo, sem rolagem lateral e sem dados reais
  #   por quê: os exemplos servem para mostrar a variedade do editor; se dois forem parecidos a galeria perde o sentido. Dois sites quaisquer precisam diferir em pelo menos 6 de 15 campos de design e as nove combinações têm que ser únicas, também na tela renderizada. O número 6 é uma escolha do teste, não uma regra de produto.
  #   origem: 739715c feat(exemplos): script que semeia 9 sites de exemplo usando o motor do editor
  # Os nove exemplos são visualmente diferentes entre si
  #   por quê: quem escolhe um exemplo deve poder entrar na conta dele e ver o editor com a mesma estrutura de seções.
  #   origem: 739715c feat(exemplos): script que semeia 9 sites de exemplo usando o motor do editor
