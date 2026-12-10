# language: pt
@executavel @e2e @frontend @aut @FEAT-AUT-08 @autenticacao
Funcionalidade: Barra de baixo do editor
  # Identificador: FEAT-AUT-08
  # Módulo: plataforma/autenticacao
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: ter os atalhos à mão sem poluir a edição
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/autenticacao/
  Como pessoa que edita o próprio site
  Quero uma barra enxuta, com a situação do site em bolinha, Compartilhar e Minha conta como ícones
  Para ter os atalhos à mão sem poluir a edição

  @CT-AUT-041
  Cenário: A barra não escreve a situação, usa ícones e confere com o que o servidor gravou
    Dado que a pessoa usa uma tela de 1440 por 900 pixels
    E que existe uma conta verificada
    Quando ela abre o editor com a sessão dessa conta
    Então a barra não mostra bolinha nem escreve a situação, que só existe para leitor de tela e vale "Rascunho"
    E a barra não tem "Visitar", e Compartilhar e Minha conta são só ícones com nome para leitor de tela
    E a caixa "Publicar em exemplos de sites" aparece marcada e o botão Meus sites está visível
    Quando ela escolhe o modelo "Cardápio" e clica em Publicar
    Então a barra informa que as alterações foram salvas e publicadas e a situação passa a "Publicado"
    E a lista Meus sites mostra a bolinha verde e o "Visitar" que saiu da barra
    E o servidor confirma o site publicado, sem alterações fora do ar
    Quando ela clica em Minha conta na barra
    Então o painel Minha conta aparece

  @CT-AUT-042
  Cenário: No celular a barra cabe na tela, sem rolagem horizontal
    Dado que a pessoa usa uma tela de 390 por 844 pixels
    E que existe uma conta verificada
    Quando ela abre o editor com a sessão dessa conta
    Então a página não rola na horizontal
    E a evidência da barra no celular é registrada

  @CT-AUT-043
  Cenário: Esc fecha os painéis flutuantes Minha conta e Meus sites
    Dado que a pessoa usa uma tela de 1440 por 900 pixels
    E que existe uma conta verificada
    Quando ela abre o editor com a sessão dessa conta
    E ela abre Minha conta na barra
    Então o painel Minha conta aparece
    Quando ela aperta Esc
    Então o painel Minha conta fecha
    Quando ela abre Meus sites na barra
    Então o painel Meus sites aparece
    Quando ela aperta Esc
    Então o painel Meus sites fecha

  # ===== HISTÓRICO MIGRADO DA DOCUMENTAÇÃO ANTERIOR =====
  # Cenários que a documentação descrevia antes de este teste virar feature executável:
  # A tela de Entrar/Criar conta cabe em oito tamanhos de tela
  #   por quê: a barra de baixo do editor foi enxugada (só ícones, sem escrever Rascunho/Publicado, sem "Visitar"); depois de publicar, a bolinha verde e o "Visitar" de Meus sites têm que bater com o que o servidor gravou.
  #   origem: 6b7659f feat(design): sistema de design único, barra da conta enxuta e editor/Comercial mais leves; 3320f0f fix: Esc fecha painéis flutuantes
  # A barra da conta mostra a situação real do site sem escrever texto
  #   por quê: a barra não pode estourar a largura do celular e os painéis flutuantes precisam fechar com Esc (acessibilidade por teclado).
  #   origem: 3320f0f fix: Esc fecha painéis flutuantes, 4xx do cliente deixa de virar INTERNAL_ERROR e Swagger de eventos diz a verdade
