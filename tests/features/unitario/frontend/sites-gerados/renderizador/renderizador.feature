# language: pt
@documentacao @unitario @frontend @ren @FEAT-REN-02
Funcionalidade: Site publicado desenhado pelo renderizador
  # Identificador: FEAT-REN-02
  # Módulo: sites-gerados/renderizador
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que o que a pessoa publica seja exatamente o que o público recebe
  # Cenários: 8 (identificados como CT-REN-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @unitario @frontend @CT-REN-027 @CT-REN-028
  Cenário: O portfólio profissional desenha estrutura e cinco acabamentos pelo documento, não pelo id
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/portfolio-profissional-publicado.test.mjs :: o portfólio publicado desenha a estrutura e os cinco acabamentos pelo documento, não pelo id
    # por quê: renderiza o site em HTML estático (react-dom/server) e confere data-estrutura e os cinco data-apresentacao. Evita voltar a depender de ids "g3-..." fixos no código.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o site do modelo "Portfólio profissional"
    Quando o renderizador gera o HTML publicado
    Então aparecem abertura, competências, projetos, trajetória e contato como acabamentos

  @unitario @frontend @CT-REN-029
  Cenário: Os links da abertura são links reais no site publicado e viram blocos digitáveis na edição
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/portfolio-profissional-publicado.test.mjs :: os links da abertura são links reais no site publicado, dentro do recipiente
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/portfolio-profissional-publicado.test.mjs :: na edição os mesmos links viram blocos digitáveis, sem navegar
    # por quê: antes o hero tinha texto decorativo sem href; o teste exige GitHub, LinkedIn, mapa e mailto como <a href> reais e, no modo edição, que não naveguem.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o HTML publicado e o HTML do modo edição
    Quando se procuram os links da abertura
    Então no publicado têm href real e na edição não têm href e são selecionáveis

  @unitario @frontend @CT-REN-030
  Cenário: A trajetória mostra empresa e local mesmo sem imagem, e o fundo estrelado usa as cores do documento
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/portfolio-profissional-publicado.test.mjs :: a trajetória mostra empresa/local mesmo sem imagem
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/portfolio-profissional-publicado.test.mjs :: o fundo estrelado pinta o céu com as cores do documento
    # por quê: campos editáveis precisam aparecer no site, senão o portfólio aprovado não se reproduz. A segunda asserção prende strings literais de CSS (degradê e color-mix), ou seja, é frágil a qualquer ajuste de cor.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o HTML publicado do portfólio profissional
    Quando se procuram os subtítulos da trajetória e o fundo estrelado
    Então os três subtítulos e a classe do subtítulo estão presentes
    E o degradê claro do documento está no fundo e o céu escuro fixo "#070a1c" não voltou

  @unitario @frontend @CT-REN-031
  Cenário: Existência por HEAD e leitura pública revalidável por ETag
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/carga-publica-sem-repeticao.test.mjs :: consulta de existência usa HEAD e não baixa o conteúdo
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/carga-publica-sem-repeticao.test.mjs :: leitura do site publicado permite revalidação por ETag (sem no-store)
    # por quê: medido ao vivo, abrir /p/acai-da-thais baixava 319 kB só para saber se existia e depois baixava tudo de novo com no-store. O teste extrai as funções reais de sessao.ts e confere método HEAD e ausência de cache "no-store".
    # origem: 2db8c80 perf: abertura de site publicado sem downloads repetidos — existência por HEAD, leitura pública revalidável e busca compartilhada
    Dado as funções "portfolioPublicadoExiste" e "buscarPortfolioPublicado" com um fetch falso
    Quando são chamadas para "ana"
    Então a existência usa HEAD e a leitura não força no-store

  @unitario @frontend @CT-REN-032
  Cenário: Duas leituras públicas simultâneas compartilham uma busca, e a leitura seguinte volta ao servidor
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/carga-publica-sem-repeticao.test.mjs :: duas leituras públicas simultâneas compartilham uma única busca
    # por quê: em /p/ana eram três GETs do mesmo conteúdo (auto-load do protótipo e quadro React). Executa o loader real de ponte-api.js; exige 1 pedido, estado aplicado uma vez e, depois de encerrada, nova leitura reabre o servidor (não serve cache velho).
    # origem: 2db8c80 perf: abertura de site publicado sem downloads repetidos — existência por HEAD, leitura pública revalidável e busca compartilhada
    Dado dois pedidos de leitura pública pendentes
    Quando o servidor responde
    Então só um fetch acontece e o estado do servidor é aplicado uma vez

  Cenário: A leitura autenticada do editor nunca vem de cache e usa o token certo
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/carga-publica-sem-repeticao.test.mjs :: leitura autenticada do editor continua no-store e com token
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/carga-publica-sem-repeticao.test.mjs :: leitura autenticada via cookie preserva no-store e não envia Bearer
    # por quê: o conserto de cache público não pode atingir o rascunho. Cobre dois ramos de autenticação: Bearer e sessão por cookie (X-Prumo-Session / Session-Id).
    # origem: cda11ab fix(security): conclui CSP do assistente e amplia testes de sessao e carga (arquivo nasce em 2db8c80)
    Dado o carregamento autenticado do editor
    Quando a sessão é por token ou por cookie
    Então a rota é "/me/sites/rascunho" com cache "no-store" e o cabeçalho de sessão correto

  # ---------------------------------------------------------------------------
  # 6. Site suspenso
  # ---------------------------------------------------------------------------

  @unitario @frontend @CT-REN-033 @CT-REN-034
  Cenário: HEAD 403 SITE_SUSPENSO vira "suspenso", e 404/200 continuam como antes
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/site-suspenso-pagina-neutra.test.mjs :: HEAD 403 (SITE_SUSPENSO) devolve suspenso, não nao-existe
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/site-suspenso-pagina-neutra.test.mjs :: HEAD 404 continua nao-existe e HEAD 200 continua existe
    # por quê: antes do conserto o 403 virava "não encontrado" e a mensagem neutra era inalcançável.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado a consulta de existência com respostas falsas 403, 404 e 200
    Então devolve "suspenso", "nao-existe" e "existe" respectivamente

  Cenário: A página de site suspenso é neutra e não menciona dinheiro nem conta
    # prova: tests/steps/unitario/frontend/sites-gerados/renderizador/site-suspenso-pagina-neutra.test.mjs :: PortfolioPublico monta a página neutra para suspenso, sem dados financeiros
    # por quê: o visitante de um site com trial vencido não pode saber de plano, Pix ou e-mail da dona. É um teste de texto-fonte de App.tsx (lê o arquivo e procura strings), não de renderização: pega a regressão de conteúdo, não a de comportamento.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado o código de PortfolioPublico
    Então existe a mensagem "Este site está temporariamente indisponível."
    E o ramo suspenso não contém "R$", "Pix", "assinatura", "plano" nem "e-mail"

  # ---------------------------------------------------------------------------
  # 7. Carga
  # ---------------------------------------------------------------------------
