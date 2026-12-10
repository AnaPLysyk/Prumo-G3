# language: pt
@documentacao @unitario @frontend @edt @FEAT-EDT-10
# Parte 1 de 5 do editor no navegador: salvar, publicar, continuidade e fidelidade.
# Outras partes: editor-no-navegador-canvas, -biblioteca, -site-builder e -assistente-e-ia.
# Regras de unidade do editor ficam em editor-regras*.feature (outro agente).

Funcionalidade: O editor salva, publica e não perde o trabalho da pessoa
  # Identificador: FEAT-EDT-10
  # Módulo: plataforma/editor
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que o visitante veja só o que eu publiquei, que o site público seja igual à prévia
  # Cenários: 1 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento editor-no-navegador.feature por tipo de teste e camada
  Como dona de uma conta comum do Prumo G3
  Quero editar meu site, salvar o rascunho e publicar quando eu decidir
  Para que o visitante veja só o que eu publiquei, que o site público seja igual à prévia
  e que uma queda de rede ou de servidor nunca apague o que eu escrevi

  # O que este módulo faz
  #   O editor é a tela onde a pessoa monta o site (painel lateral + canvas).
  #   Esta parte cobre o ciclo de vida do documento: rascunho x publicado, endereço,
  #   troca de sites, estabilidade quando a API falha e fidelidade da prévia.
  # Onde está o código: frontend/plataforma/editor/ (EditorDeSite.tsx e paineis/),
  #   frontend/sites-gerados/renderizador/ e backend/sites-gerados/publicacao/

  # História: o editor nasceu em 02/12/2026 (8de35a1, "criador de sites genérico com modelos,
  # prévia interativa e opções de design"). Na mesma semana vieram a central administrativa com
  # estabilidade (22ee735), a troca de sites (19882be) e a fidelidade da prévia (6dc70e5).
  # Em 08/12 a rodada "auditor de rotas" (bea8cc5) renomeou rotas para /me/sites/... e
  # reorganizou os testes. Em 09/12 (b8966e8) os sites completos prontos saíram da aba Conteúdo;
  # por isso existe o ajudante modelo-no-editor.ts, que grava o modelo no rascunho pela API.

  Contexto:
    Dado que o servidor de teste está no ar com repositório em memória
    E o código de confirmação de e-mail do ambiente de teste é 123456

  # prova: tests/steps/e2e/frontend/plataforma/editor/modelo-no-editor.ts :: (ajudante, não é teste)
  # por quê: depois que o editor deixou de oferecer sites completos, os testes de modelo (G3,
  #   Açaí) precisam colocar o modelo no rascunho como uma conta faria ao salvar. O ajudante
  #   lê a revisão atual, faz PUT em /api/v1/me/sites/rascunho e recarrega o editor.
  # origem: b8966e8 refactor(editor): remove os sites completos prontos da aba Conteúdo

  @unitario @frontend @CT-EDT-082
  Cenário: A árvore de elementos aninhados se comporta de forma previsível
    Dado uma seção "cartão > [título, colunas > [texto-a, texto-b]], botão"
    Quando se busca, altera, remove, insere, move e duplica elementos
    Então o original nunca é mutado, irmãos intocados mantêm o mesmo objeto, pai sem filhos perde o campo "filhos"
    E um elemento não entra em si mesmo nem passa de 3 níveis, e a cópia recebe ids novos em todos os filhos
