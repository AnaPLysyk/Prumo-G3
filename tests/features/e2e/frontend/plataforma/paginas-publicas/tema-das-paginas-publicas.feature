# language: pt
@executavel @e2e @frontend @pag @FEAT-PAG-04 @paginas-publicas @visual
Funcionalidade: Tema das páginas públicas
  # Identificador: FEAT-PAG-04
  # Módulo: plataforma/paginas-publicas
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que o visual seja o mesmo entre login, documentação, planos, termos e privacidade
  # Execução: playwright-bdd (npm run test:e2e:features); os passos estão em tests/steps/e2e/frontend/plataforma/paginas-publicas/
  Como pessoa que prefere o tema escuro ou claro
  Quero que as páginas públicas respeitem o tema escolhido e usem os tokens do sistema de design
  Para que o visual seja o mesmo entre login, documentação, planos, termos e privacidade

  @CT-PAG-020
  Cenário: O tema escolhido é preservado entre a tela inicial e as páginas públicas
    Dado que o tema escuro está guardado no navegador
    Quando ela abre "Como funciona" pelo rodapé da tela inicial
    Então a página pública está no tema "escuro"
    Quando ela ativa o tema claro
    Então a página pública está no tema "claro"
    Quando ela ativa o tema escuro
    E ela entra pelo link "Entrar" da página pública
    Então a tela inicial está no tema "escuro"

  @CT-PAG-021
  Esquema do Cenário: A página <rota> usa os tokens no tema <tema> com <largura>px de largura
    Dado que o tema <tema> está guardado no navegador
    E que a pessoa usa uma tela de <largura> por 800 pixels
    Quando ela abre a página "/<rota>"
    Então a página pública está no tema "<tema>"
    E o título, o link de início e a navegação atual aparecem
    E o fundo e o raio dos botões vêm dos tokens e o conteúdo cabe na largura
    E a evidência da página pública é registrada

    Exemplos:
      | tema   | largura | rota         |
      | claro  | 1440    | documentacao |
      | claro  | 1440    | planos       |
      | claro  | 1440    | termos       |
      | claro  | 1440    | privacidade  |
      | claro  | 768     | documentacao |
      | claro  | 768     | planos       |
      | claro  | 768     | termos       |
      | claro  | 768     | privacidade  |
      | claro  | 390     | documentacao |
      | claro  | 390     | planos       |
      | claro  | 390     | termos       |
      | claro  | 390     | privacidade  |
      | escuro | 1440    | documentacao |
      | escuro | 1440    | planos       |
      | escuro | 1440    | termos       |
      | escuro | 1440    | privacidade  |
      | escuro | 768     | documentacao |
      | escuro | 768     | planos       |
      | escuro | 768     | termos       |
      | escuro | 768     | privacidade  |
      | escuro | 390     | documentacao |
      | escuro | 390     | planos       |
      | escuro | 390     | termos       |
      | escuro | 390     | privacidade  |
