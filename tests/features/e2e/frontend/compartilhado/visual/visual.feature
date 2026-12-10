# language: pt
@documentacao @e2e @frontend @vis @FEAT-VIS-01
Funcionalidade: Sistema de design único (tokens de cor e forma)
  # Identificador: FEAT-VIS-01
  # Módulo: compartilhado/visual
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que mudar um token em um lugar mude as telas juntas, em tema escuro e claro
  # Cenários: 1 (identificados como CT-VIS-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento visual.feature por tipo de teste e camada
  Como mantenedora do visual da plataforma
  Quero que cores e formas do editor e da central Comercial venham de um único arquivo de tokens
  Para que mudar um token em um lugar mude as telas juntas, em tema escuro e claro

  # O que este módulo faz
  # frontend/compartilhado/visual/sistema-de-design.css define as variáveis "--ds-*" (acento, linha, azul, verde...).
  # O editor (".site-editor") e a central Comercial (".comercial") derivam as próprias variáveis ("--acento", "--ok",
  # "--c-usuarios") delas. O teste troca um token em tempo de execução, no :root, como uma edição do arquivo faria,
  # e confere que as duas telas seguem. Não valida a aparência (cores aprovadas pela Ana), só a ligação entre tokens e telas.
  #
  # Onde está o código: frontend/compartilhado/visual/sistema-de-design.css, frontend/plataforma/editor/estilos/,
  # frontend/plataforma/administracao/ (central Comercial).

  Contexto:
    Dado a API de teste em memória com a administradora fictícia "admin-e2e@teste.local"

  @e2e @frontend @CT-VIS-001
  Cenário: Um token do sistema de design muda o editor e o Comercial ao mesmo tempo
    # prova: tests/steps/e2e/frontend/compartilhado/visual/sistema-de-design.spec.ts :: um token do sistema de design muda o editor e o Comercial ao mesmo tempo
    # por quê: decisão registrada no commit 6b7659f (sistema de design único, barra da conta enxuta, editor/Comercial mais leves): cores e formas não podem mais ser copiadas em cada tela. O teste (1) cria conta, entra no editor no tema escuro e relê "GET /auth/me" (prova de que o cadastro gravou); (2) confere que "--acento" do editor é o azul da marca "#6ea8ff" e igual a "--ds-acento"; (3) troca "--ds-acento" para magenta e exige que o editor siga; (4) troca para o tema claro e exige "--acento" = "#1f56b8" e igual a "--ds-azul"; (5) entra como administradora, abre o Comercial e exige que "--acento" e "--ok" sejam os do sistema; (6) troca "--ds-acento" e "--ds-verde" e exige que a aba Usuários ("--c-usuarios") e o estado "ok" acompanhem.
    # origem: 6b7659f feat(design): sistema de design único, barra da conta enxuta e editor/Comercial mais leves
    Dado uma conta nova no editor escuro
    Quando o token "--ds-acento" é trocado em tempo de execução, depois o tema claro é ligado, depois a administradora abre o Comercial
    Então editor e Comercial passam a usar o novo valor e o tema claro traz a paleta clara

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - nenhuma identificada (é o único teste do sistema de design).
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - É um teste único com três fases (editor escuro, editor claro, Comercial); se a primeira falhar as outras não são avaliadas.
  #   - Mede só os tokens "--acento", "--linha", "--ok" e "--c-usuarios": dezenas de outras variáveis do CSS podem estar com valor
  #     copiado e o teste não perceberia.
  #   - Prende os valores literais "#6ea8ff" e "#1f56b8": se a marca mudar de propósito, o teste reprova sem defeito.
  #   - O cadastro e a releitura de "/auth/me" no meio do teste não têm relação com o sistema de design (apenas montam a conta).
  # c) LACUNAS
  #   - Os tokens do sistema de design não são conferidos no site publicado nem nas páginas públicas (Planos, Termos, Privacidade).
  #   - Nenhum teste visual comparativo (captura x baseline) protege a aparência aprovada, embora o AGENTS.md trate o visual como baseline.
  #   - Sem teste de contraste mínimo (WCAG) entre os pares texto/fundo dos tokens, nos dois temas.

