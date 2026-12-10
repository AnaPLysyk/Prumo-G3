# language: pt
@documentacao @unitario @frontend @dem @FEAT-DEM-02
Funcionalidade: Demonstração interativa e documentação do Prumo QA
  # Identificador: FEAT-DEM-02
  # Módulo: sites-gerados/demonstracoes/prumo-qa
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que a apresentação seja segura de publicar e confiável de usar
  # Cenários: 4 (identificados como CT-DEM-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento prumo-qa.feature por tipo de teste e camada
  Como visitante que quer conhecer o Prumo QA (e como dona do produto que o apresenta)
  Quero um player de demonstração e um manual que funcionem sem login real, sem dados reais e sem sair do site
  Para que a apresentação seja segura de publicar e confiável de usar

  # O que este módulo faz
  # O Prumo QA tem uma demonstração gravada (player em iframe isolado, com 219 falas narradas e 16 capítulos) e um
  # portal de documentação nativo (26 páginas, busca, downloads, player incorporado). A demonstração não pode
  # carregar dado real nem falar com nenhuma rede; o player precisa navegar por etapa sem recarregar a página;
  # a narração precisa ter áudio para toda fala; e o manual precisa ser legível em várias larguras.
  #
  # Onde está o código: frontend/sites-gerados/demonstracoes/prumo-qa/ (index.html, jogador.js, ponte.js, midia/narracao-cadu/),
  # frontend/sites-gerados/componentes/documentacao/ (portal de documentação) e rotas de servidor que entregam a página
  # com Content-Security-Policy "connect-src 'none'" e sandbox.

  Contexto:
    Dado a página da demonstração servida pela API de teste em "/sites-gerados/demonstracoes/prumo-qa/index.html"

  # ---------------------------------------------------------------------------
  # 1. Segurança da demonstração pública
  # ---------------------------------------------------------------------------

  @unitario @frontend @CT-DEM-004 @CT-DEM-005
  Cenário: A demonstração não carrega dado real nem interno
    # prova: tests/steps/unitario/frontend/sites-gerados/demonstracoes/prumo-qa/demonstracao-sem-dados-reais.test.mjs :: a demonstração do Prumo QA não carrega dado real nem interno
    # por quê: a pasta é pública. O teste varre todos os arquivos de texto (exceto vendor) atrás de caminho de máquina, URL de banco com senha, chave privada, token de provedor (sk-, ghp_, AKIA), e-mail de provedor comum e CPF, e acusa arquivo e trecho.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade (arquivo nasce nesse commit)
    Dado todos os arquivos de texto de frontend/sites-gerados/demonstracoes/prumo-qa
    Quando são comparados com seis padrões proibidos
    Então a lista de achados é vazia

  @unitario @frontend @CT-DEM-006
  Cenário: A gravação só usa e-mails e endereços fictícios
    # prova: tests/steps/unitario/frontend/sites-gerados/demonstracoes/prumo-qa/demonstracao-sem-dados-reais.test.mjs :: a gravação da demonstração só usa e-mails e endereços fictícios
    # por quê: todo e-mail em ponte.js tem de terminar em ".test" ou ".invalid" e toda URL em ".invalid". Complementa o teste anterior com uma regra positiva (só fictício), não só proibições.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado o arquivo ponte.js
    Então todo e-mail e toda URL achados são de domínios fictícios

  @unitario @frontend @CT-DEM-007
  Cenário: O roteiro tem 219 falas independentes em 16 capítulos, com legenda igual ao texto
    # prova: tests/steps/unitario/frontend/sites-gerados/demonstracoes/prumo-qa/narracao-demonstracao.test.mjs :: roteiro de produto: 219 falas independentes, 16 capitulos e legendas sincronizadas
    # por quê: lê o roteiro embutido em jogador.js e exige 219 falas distintas, 16 capítulos, legenda igual ao texto, no mínimo 35 caracteres por fala e nenhuma frase que o produto proibiu (autoapresentação da criadora, "obrigada por ficar", "agora o meu agente"). Prende 219 e 16: mudar o roteiro de propósito exige mudar o teste.
    # origem: 6e6c2d3 feat(documentacao): reescreve as 219 falas da demonstracao do produto
    Dado o roteiro e os capítulos extraídos de jogador.js
    Quando cada fala é verificada
    Então todas são únicas, longas, sem frases proibidas, e há 16 capítulos

  Cenário: Toda fala tem um áudio MP3 cujo nome é o hash do texto atual
    # prova: tests/steps/unitario/frontend/sites-gerados/demonstracoes/prumo-qa/narracao-demonstracao.test.mjs :: todas as falas possuem audio MP3 neural local com hash do texto atualizado
    # por quê: o nome do arquivo é um hash FNV do texto; se alguém reescrever uma fala e não regerar o áudio, o arquivo não existe e a leitura falha. Confere 219 arquivos .mp3 na pasta, cada um com mais de 1000 bytes e cabeçalho MP3 válido (ID3 ou sincronismo de quadro). Não confere se a voz fala o texto certo, só que o áudio é daquele texto.
    # origem: 866492f perf(demonstracao): navegacao sem recarga e nova voz Cadu
    Dado a pasta midia/narracao-cadu
    Quando se calcula o hash de cada fala
    Então existe um MP3 válido para cada uma

  # ---------------------------------------------------------------------------
  # 3. Portal de documentação nativo do Prumo QA
  # ---------------------------------------------------------------------------

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - demonstracao-prumo-qa-real.spec.ts e demonstracao-prumo-qa-direta.spec.ts repetem a montagem (host com iframe sandbox,
  #     mensagem postMessage "ir-direto", checagem do CSP "connect-src 'none'") e as duas afirmam "nenhuma navegação do iframe".
  #     Manter as duas porque afirmam coisas diferentes (login opcional e busca bidirecional x capítulos no modo livre e fala),
  #     mas a montagem poderia viver num helper de teste.
  #   - O CSP "connect-src 'none'" é conferido em dois e2e; basta um (o "real", que também confere "sandbox").
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - documentacao-prumo-qa.spec.ts é um único teste monolítico: a primeira falha oculta todas as seguintes, e o nome
  #     promete "salva, publica, busca e navega" mas o que mais pesa são medidas de layout (alturas, colunas, razões de largura).
  #   - A versão "v2.23.8" e os 26/21 páginas estão fixas no teste: se o número de versão mudar de propósito, reprova sem defeito.
  #   - O teste "direta" imprime TEMPO no console mas não afirma tempo nenhum (o título fala em "perf").
  #   - narração: o teste só confere cabeçalho do MP3 (ID3 ou sincronismo), não a duração nem se a voz é do texto.
  # c) LACUNAS
  #   - Nenhum teste prova a legenda aparecendo sincronizada com o áudio em tempo de execução.
  #   - Sem teste de acessibilidade do player (foco por teclado, rótulos dos botões do player).
  #   - Sem teste de falha: o que o visitante vê se o áudio de uma fala não carrega.
  #   - Sem teste de que a página fora do iframe (index.html aberto direto) bloqueia navegação para fora (apenas o CSP é conferido).

