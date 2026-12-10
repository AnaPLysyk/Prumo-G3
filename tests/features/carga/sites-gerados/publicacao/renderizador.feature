# language: pt
@documentacao @carga @integrada @pub @FEAT-PUB-02
Funcionalidade: Site publicado desenhado pelo renderizador
  # Identificador: FEAT-PUB-02
  # Módulo: sites-gerados/publicacao
  # Tipo de teste: carga · Camada: integrada
  # Objetivo: que o que a pessoa publica seja exatamente o que o público recebe
  # Cenários: 1 (identificados como CT-PUB-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento renderizador.feature por tipo de teste e camada
  Como visitante de um site criado no Prumo G3 (e como dona do site que o edita)
  Quero ver o site publicado igual ao que foi desenhado no editor, rápido, sem vazar para o lado e sem dado de outra conta
  Para que o que a pessoa publica seja exatamente o que o público recebe

  # O que este módulo faz
  # O renderizador é o único desenhista do site: a prévia do editor, o site público (/p/<endereco> e /<endereco>)
  # e o portfólio da Ana usam o mesmo componente. Aqui estão os testes que provam o que o VISITANTE enxerga:
  # geometria, largura/rolagem, qualidade básica (h1, alt, nome acessível), metadados para buscadores,
  # leitura pública sem downloads repetidos, página neutra de site suspenso e desempenho sob carga.
  #
  # Onde está o código: frontend/sites-gerados/renderizador/ (RenderizadorDeSite.tsx), frontend/plataforma/autenticacao/sessao.ts
  # (existência e leitura pública), frontend/compartilhado/chamadas-ao-servidor/ponte-api.js (carregamento no quadro),
  # frontend/compartilhado/App.tsx (PortfolioPublico), backend/sites-gerados/publicacao/ (rota pública).
  #
  # Marcas de execução: os e2e abaixo sobem a API de teste em memória pelo tests/config/servidor-teste.ts
  # (ver compartilhado/validacao.feature). Vários pulam quando BASE_URL aponta para um ambiente remoto,
  # porque cadastram contas com o código de e-mail fixo 123456.

  Contexto:
    Dado que a API de teste roda em memória com o código de confirmação fixo "123456"

  # ---------------------------------------------------------------------------
  # 1. Quem é o dono do que aparece: portfólio da Ana x site de conta comum
  # ---------------------------------------------------------------------------

  @carga @backend @CT-PUB-002
  Cenário: A leitura pública aguenta 10, 50 e 150 visitantes simultâneos
    # prova: tests/steps/carga/sites-gerados/publicacao/leitura-publica.mjs :: (script, sem nome de teste: cenários por rota)
    # por quê: quem visita é a parte mais usada. Mede API de site, lista de exemplos, /p/ana, /exemplos, health, os dois sites grandes (Açaí e G3 com imagens embutidas) e os arquivos JS/CSS do site, e reprova se p95 > 400 ms ou erros > 1% (limites configuráveis). Também confere tipo MIME (JSON/HTML/JS/CSS).
    # origem: 95839b6 test(carga): teste de carga da leitura pública e limite de cadastros configurável (cache/ETag em d5078ba)
    Dado a API local (ou BASE_URL) com os sites grandes publicados
    Quando cada rota recebe tráfego em 10, 50 e 150 conexões por 8 s
    Então p95 fica abaixo de 400 ms e a taxa de erro abaixo de 1%
    # Observação: não é executado por "npm test"; roda por "npm run test:carga" e usa o build em dist/.
