# language: pt
@documentacao @e2e @frontend @pag @FEAT-PAG-01
Funcionalidade: Páginas públicas e galeria de exemplos
  # Identificador: FEAT-PAG-01
  # Módulo: plataforma/paginas-publicas
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: decidir se crio uma conta sem precisar entrar antes
  # Cenários: 1 (identificados como CT-PAG-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento paginas-publicas.feature por tipo de teste e camada
  Como visitante que ainda não tem conta
  Quero ler como o Prumo funciona, ver os planos, os termos, a política de privacidade e exemplos de sites
  Para decidir se crio uma conta sem precisar entrar antes

  # O que este módulo faz
  #   Páginas institucionais abertas (Como funciona/documentação, Planos, Termos, Privacidade), ligadas ao rodapé da tela inicial,
  #   com os mesmos temas claro/escuro do resto do produto; e a galeria "Exemplos de sites" com os nove sites de demonstração.
  # Onde está o código:
  #   frontend/plataforma/paginas-publicas/ (PaginasPublicas.tsx, ExemplosDeSites.tsx, institucional.css)
  #   GET /api/v1/planos em backend/plataforma/assinaturas/ ; lista e semente dos exemplos em backend/sites-gerados/modelos-e-exemplos/
  # Testes cobertos neste arquivo: 11 (todos e2e de navegador; não há teste unitário nesta pasta)
  # Atenção: os testes da galeria semeiam nove contas de exemplo pela API real do servidor de teste.

  Contexto:
    Dado o servidor de teste no ar e a pessoa visitante sem login

  # prova: tests/e2e/frontend/plataforma/paginas-publicas/paginas-publicas.spec.ts :: links publicos e rolagem 1280 e 390 (2 testes gerados por um laço de tamanhos de tela)
  # por quê: as quatro páginas abertas precisam abrir pelos links do rodapé, caber na tela sem rolar para o lado e deixar a pessoa chegar ao rodapé da página com a tecla End. A espera do layout (webfont) foi corrigida no mecanismo, não relaxando a exigência (resíduo de no máximo 2px).
  # origem: e2e5f03 feat(institucional): páginas públicas de Planos, Termos de uso e Política de privacidade, com GET /api/v1/planos; 982f32e test(e2e): espera o layout assentar antes de medir geometria


  @e2e @frontend @CT-PAG-010
  Cenário: Cada exemplo abre no editor com o nome e as seções esperados
    Dado cada conta de exemplo com a senha de demonstração
    Quando a pessoa entra pela tela
    Então o editor abre com o site renderizado contendo o nome do exemplo
    E a lista de seções do editor tem o mesmo número de seções do documento do exemplo


  # ===== REVISÃO DE QUALIDADE =====
  #
  # a) REDUNDÂNCIAS
  #  - tests/e2e/frontend/plataforma/paginas-publicas/paginas-publicas.spec.ts :: "termos e privacidade abrem sem login..." está contido em
  #    "links publicos e rolagem" (que já abre /termos e /privacidade pelo rodapé) e em "paginas institucionais usam tokens..." (que abre as quatro
  #    rotas e confere o título). Manter, mas só se o teste de "links publicos" não passar a conferir o título; senão fundir.
  #  - "paginas institucionais usam tokens" e "links publicos e rolagem" percorrem as mesmas quatro páginas e conferem rolagem horizontal
  #    nas duas. A checagem de largura pode ficar só em um deles.
  #
  # b) TESTES FRACOS OU ALEATÓRIOS
  #  - "a página de planos mostra só planos pagos disponíveis" compara a página com o resultado da própria API e o filtro é conferido na resposta
  #    dessa API; se a API devolvesse o plano gratuito junto, a página também o mostraria e o teste só falharia pela condição valorCentavos > 0.
  #    Faltaria afirmar valores e nomes concretos ("Site no ar", R$ 19,90) e a ausência do gratuito e do profissional.
  #  - "termos e privacidade abrem sem login" só confere o título da página. Não prova que o conteúdo jurídico está lá.
  #  - "os nove sites têm identidades visuais todas distintas": o limite de 6 campos diferentes é arbitrário. Serve como alarme de similaridade,
  #    não como regra do produto.
  #  - "paginas institucionais usam tokens" tira 24 capturas de tela em test-results/institucional/ mas não as compara com nada: são evidência, não
  #    asserção. Afirma "cor do fundo igual ao token" e "raio igual ao token", o que é útil, mas é detalhe de CSS.
  #  - Todos os testes de exemplos dependem de semear nove contas pela API real e rodam em série (180 s); se a semeadura falha, os cinco falham juntos.
  #
  # c) LACUNAS
  #  - Não há teste unitário de PaginasPublicas.tsx nem de ExemplosDeSites.tsx; só navegador.
  #  - Não há teste de que um site publicado pela caixa "Publicar em exemplos de sites" aparece na galeria, nem de que desmarcar a caixa o tira
  #    (só se verifica o caso do site suspenso, em administracao e assinaturas).
  #  - Não há teste de GET /api/v1/exemplos com paginação, ordem ou limite, nem do cartão (nome, descrição, imagem) de um exemplo da pessoa real.
  #  - O conteúdo de Termos e Privacidade (aceite, versão, data) não é testado.
  #  - Não há teste de acessibilidade das páginas públicas (foco, contraste, navegação por teclado) além da tecla End.
  #  - Não há teste de que a página /exemplos continua abrindo sem exemplos publicados (lista vazia).


