# language: pt
@documentacao @unitario @backend @val @FEAT-VAL-03
Funcionalidade: Validação da própria suíte (inventário de testes, contratos de corpo e servidor de apoio)
  # Identificador: FEAT-VAL-03
  # Módulo: compartilhado/validacao
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que "teste verde" signifique que a ferramenta foi realmente exercitada, e não que o teste não afirma nada
  # Cenários: 12 (identificados como CT-VAL-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento validacao.feature por tipo de teste e camada
  Como mantenedora do projeto
  Quero que a suíte seja medida e fiscalizada por auditores que reprovam quando o defeito volta
  Para que "teste verde" signifique que a ferramenta foi realmente exercitada, e não que o teste não afirma nada

  # O que este módulo faz
  # Três instrumentos protegem a qualidade dos testes:
  #   1. o INVENTÁRIO DE TESTES (backend/compartilhado/validacao/inventario-testes.ts + auditoria-de-testes.ts) lê todos
  #      os arquivos de teste, conta casos e asserções, descobre quais rotas do Swagger cada teste cita e aponta lacunas
  #      (rota sem teste, escrita sem releitura, teste sem asserção, .only esquecido, rota citada que não existe);
  #   2. os CONTRATOS DE CORPO conferem que o corpo 2xx que cada rota devolve tem as mesmas chaves e espécies que o
  #      Swagger promete (falta, sobra e tipo), porque o serializador do Fastify apaga em silêncio o campo que o schema não declara;
  #   3. o SERVIDOR DE TESTE (tests/config/servidor-teste.ts) é a API em memória que os e2e do Playwright usam.
  # Arquivos de apoio ficam em tests/compartilhado/ de propósito: o inventário varre tests/unitario, tests/e2e e tests/carga
  # contando arquivos de teste, e um arquivo sem test() entraria na contagem como se fosse cenário.
  #
  # Onde está o código: backend/compartilhado/validacao/ (inventario-testes.ts, auditoria-de-testes.ts, auditoria-de-operacoes.ts,
  # inventario-api.ts, inventario-banco.ts, fumaca-api.ts), docs/gerados/inventario-testes.json (linha de base), docs/gerados/openapi.yaml,
  # backend/compartilhado/documentos/ (schemas e documento OpenAPI). Comandos: npm run test:inventario, test:inventario:check.

  # ---------------------------------------------------------------------------
  # 1. Servidor de teste (apoio)
  # ---------------------------------------------------------------------------

  @unitario @backend @CT-VAL-004 @CT-VAL-005
  Cenário: O mapa de rotas lê os métodos do Swagger e deriva os espaços de nome dele
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: mapaDeRotas lê os métodos de verdade (objeto de operação não tem .length)
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: contexto deriva os espaços de nome do Swagger, não de lista manual
    # por quê: bug real prevenido: testar "operação.length" deixava o mapa vazio e o inventário dizia "0 escritas sem teste" em verde. O teste exige que "parameters" não conte como método HTTP e que os prefixos (auth, me, sites, admin) venham do documento, não de uma lista escrita à mão.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado um Swagger mínimo sintético
    Quando o mapa de rotas é construído
    Então cada caminho tem seus métodos e só eles

  @unitario @backend @CT-VAL-006
  Cenário: Rota citada que o Swagger não registra é falha dura; rota morta de propósito, piloto e base de URL não
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: rota que o Swagger não registra mais é falha dura
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: rota morta de propósito (404 esperado) não é defeito, e fica contada
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: rota de piloto só é aceita com o marcador de montagem no mesmo arquivo
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: base de concatenação e caminho de página não são rotas quebradas
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: rota estática vence a paramétrica (senão a cobertura parece maior do que é)
    # por quê: é a checagem que o AGENTS.md exige depois de renomear rota ("cada chamada casa com uma operação do Swagger"). O auditor acusa citação para rota que não existe, mas não acusa as que o teste espera ver com 404, as do piloto (só se o arquivo monta o piloto) nem partes de caminho. E a rota estática vence a paramétrica na resolução, para a cobertura não parecer maior do que é.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado arquivos sintéticos que citam rotas existentes, inexistentes, mortas de propósito e de piloto
    Quando o auditor classifica cada citação
    Então só a rota inexistente vira falha

  @unitario @backend @CT-VAL-007
  Cenário: Casos, asserções, .only e skip são contados corretamente
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: casos contam declarações e não ciclos de vida
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: caso sem asserção é falha dura
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: .only na suíte é falha dura e skip é lacuna medida
    # por quê: beforeEach, afterEach, describe e step não são casos; skip e only são. Um teste que só chama a API sem afirmar nada reprova o inventário; ".only" reduz a suíte em silêncio e reprova; "skip" é só informado.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado fontes sintéticas de teste
    Quando são medidas
    Então a contagem de casos é 4 no exemplo, e teste sem asserção e .only viram falha

  @unitario @backend @CT-VAL-008
  Cenário: "Escrita sem teste" e "escrita sem releitura" são lacunas distintas, e só chamada HTTP de verdade conta
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: escrita sem teste e escrita sem reconsulta saem como lacunas separadas
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: método posicional do Playwright conta como método chamado
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: inject sem method é GET de verdade e conta como reconsulta
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: método dentro de regex ou comentário não é chamada HTTP
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: escrita em rota que o próprio arquivo registra não é escrita no sistema
    # por quê: o objetivo do projeto é testar comportamento. Uma escrita (PUT/POST/DELETE) sem teste é uma lacuna; uma escrita que o teste nunca relê é outra, mais fraca. Um GET sem "method" do Fastify conta como releitura; uma palavra "POST" em regex ou comentário não é chamada; escrever numa rota que o próprio teste inventou não é escrita no sistema. (T-015 corrigiu o medidor que inflava a fila.)
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado fontes sintéticas com chamadas reais e iscas
    Quando o inventário é montado
    Então só as chamadas reais entram, e as lacunas saem separadas

  @unitario @backend @CT-VAL-009
  Cenário: A duplicidade, a classificação e a normalização são mensuráveis
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: duplicidade aparece quando a mesma rota é citada por muitos arquivos
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: classificar distingue a natureza sem consultar lista manual
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: normalizar unifica query, âncora, barra final e buracos de template
    # por quê: o inventário diz quantos arquivos citam cada rota (para achar redundância) e classifica cada arquivo (apoio, sonda, carga, playwright, postgres-ci, piloto-local, piloto-neon, unit-http, unit-unidade) por regras, não por lista manual; normaliza "?x=1", "/" final e "${variável}" para a mesma rota.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado nomes de arquivo, caminhos de rota e citações repetidas
    Quando são classificados e normalizados
    Então saem as classes e rotas esperadas

  @unitario @backend @CT-VAL-010
  Cenário: A comparação com a linha de base aponta o campo que mudou
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: compararComBaseline aponta o campo divergente em vez de dizer só "mudou"
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: baseline commitado tem corpo: contagens positivas e nenhum problema aberto
    # por quê: "npm run test:inventario:check" compara o inventário de agora com docs/gerados/inventario-testes.json; a diferença precisa dizer "medido.casos: 99 -> N" e qual hash mudou. E a baseline não pode ser fotografia de defeito: exige 150 ou mais arquivos, 80 ou mais rotas citadas e zero problemas abertos. Esta asserção prende o piso 150/80: se a suíte encolher abaixo dele o teste reprova (intencional).
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado uma linha de base adulterada em três campos
    Quando é comparada com a atual
    Então as três diferenças aparecem nomeadas

  @unitario @backend @CT-VAL-011
  Cenário: A isenção de fixture e a leitura por regiões de texto não escondem defeito real
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: isenção de fixture só protege quem importa o próprio auditor
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: regioesDeTexto separa código de comentário, string e isca em template
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: a isenção é da região de texto, não do arquivo do auditor
    # por quê: o arquivo que testa o auditor contém iscas de propósito (".only", rotas falsas); só ele pode ter essa isenção, e a isenção vale só para o texto-isca, nunca para o código verdadeiro do mesmo arquivo. Sem esta regra, um ".only" legítimo seria lido como texto e o portão fecharia verde.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado um arquivo que importa o auditor e contém iscas
    Quando o auditor o lê
    Então as iscas são ignoradas e o resto do arquivo é fiscalizado

  Esquema do Cenário: As formas de citar uma rota são resolvidas e a rota inexistente é acusada
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: literal com rota inexistente é acusado; rota real passa
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: template string com buraco: rota inexistente é acusada, real passa
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: concatenação de literais é juntada antes de checar
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: regex de interceptação Playwright: rota inexistente é acusada, real passa
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: globo Playwright: rota inexistente é acusada, real passa
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: função compartilhada de HTTP: o literal passado como argumento é visto
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: o que não dá para resolver é inconclusivo e não derruba a suíte
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: regex com query opcional (\?.*)?$ é traduzida, não vira inconclusiva
    # prova: tests/steps/unitario/backend/compartilhado/validacao/inventario-testes.test.mjs :: rota citada só dentro de page.route é mock e não conta como cobertura do endpoint
    # por quê: é o que viabiliza a regra do AGENTS.md "renomear rota não é busca e substituição": um literal de cliente que não contém a palavra antiga vira 404 silencioso (foi o caso de "/me/endereco"). Cada forma de citar (literal, template com ${}, concatenação, regex e glob de page.route, função de HTTP) recebe uma rota inexistente (deve ser acusada) e uma existente (deve passar); o que o auditor não sabe resolver vira "inconclusivo" e não reprova. E uma rota só citada dentro de page.route (mock do navegador) não conta como cobertura do endpoint.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado uma citação em forma <forma>
    Quando a rota não existe no Swagger
    Então ela é acusada, e a rota existente passa

    Exemplos:
      | forma |
      | literal |
      | template string |
      | concatenação |
      | regex de page.route |
      | glob de page.route |
      | função de HTTP compartilhada |

  # ---------------------------------------------------------------------------
  # 3. Cobertura auditada: escritas que o inventário mediu sem teste
  # ---------------------------------------------------------------------------

  @unitario @backend @CT-VAL-012 @CT-VAL-013
  Cenário: Trocar o endereço do site tem corpo fechado, recusas com código próprio e releitura
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: trocar o endereço devolve o site da dona com o alias e a leitura confirma a troca
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: endereço publicado exige confirmação e o alias continua abrindo o mesmo site
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: a troca de endereço recusa com código próprio: 401, 400, 409 e 404
    # por quê: o inventário (T-013) mediu "PUT /api/v1/me/sites/endereco" como escrita sem teste. O caso era pior que parecia: outro arquivo chamava a rota dentro de um template interpolado e o auditor resolvia a citação para "/me/sites/{endereco}"; nenhuma asserção protegia a troca de endereço. Agora há o corpo 200 fechado (chave por chave), o alias do endereço antigo que continua abrindo o mesmo site, confirmação para site publicado, sem sessão (401), palavra reservada (400), endereço de outra conta (409) e site alheio (404), e a releitura pelo rascunho, a lista da conta e a URL pública. Prova também que chave extra no corpo é descartada pelo ajv e não consegue trocar a dona da escrita.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado duas contas e um site publicado
    Quando a dona troca o endereço, com e sem confirmação, e outros tentam trocar
    Então os códigos de erro são os próprios e as leituras confirmam a troca

  @unitario @backend @CT-VAL-014
  Cenário: Cancelar a assinatura devolve a assinatura atualizada sem derrubar o site
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: cancelar a assinatura devolve a assinatura atualizada e não derruba o site
    # por quê: "POST /api/v1/me/assinatura/cancelar" era escrita sem teste. Cobre 404 SEM_ASSINATURA_PARA_CANCELAR antes de qualquer escrita, 401 sem sessão, corpo com 15 chaves obrigatórias, releitura da assinatura e do acesso, e que cancelar de novo não reabre nada.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado uma conta com assinatura ativa
    Quando ela cancela
    Então a assinatura volta cancelada, o site continua no ar até o fim do período e repetir devolve 404

  @unitario @backend @CT-VAL-015
  Cenário: A rota do Google redireciona com state de uso único e responde 503 quando desligada
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: GET da rota Google redireciona com state de uso único e o state leva à sessão
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: Google desligado no ambiente: 503 com código, sem redirecionar
    # por quê: "GET /api/v1/auth/google" era leitura sem teste. O "state" do redirecionamento funciona de verdade (callback, ticket, sessão), não vale duas vezes e a checagem de "Google desligado" é por aplicativo (uma instância própria), não global.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado a rota de entrada com Google ligada e outra instância com Google desligado
    Quando se pede o redirecionamento e se reutiliza o state
    Então o primeiro funciona uma vez e o desligado responde 503

  Cenário: O aviso da conta é nulo para a administradora e quando o local está desligado
    # prova: tests/steps/unitario/backend/compartilhado/validacao/cobertura-auditada.test.mjs :: aviso da conta: null para administradora e null quando o local está desligado
    # por quê: campanha ligada só no banner de planos não pode aparecer na conta; a administradora nunca recebe o aviso porque configura a campanha pela rota administrativa.
    # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade
    Dado uma campanha ligada só no banner de planos
    Quando a conta e a administradora pedem o aviso
    Então ambas recebem nulo

  # ---------------------------------------------------------------------------
  # 4. Contratos de corpo: o que a API devolve é o que o Swagger promete
  # ---------------------------------------------------------------------------

  # ---------------------------------------------------------------------------
  # 5. Documentação automática dos testes (Qualidade dos testes)
  # ---------------------------------------------------------------------------

  @unitario @backend @CT-VAL-016
  Cenário: A documentação dos testes nasce dos arquivos reais e não inventa resultado
    # prova: tests/steps/unitario/backend/compartilhado/validacao/documentacao-de-testes.test.mjs :: o parser lê cabeçalho, história, tags, contexto, passos, provas e revisão de qualidade
    # prova: tests/steps/unitario/backend/compartilhado/validacao/documentacao-de-testes.test.mjs :: a montagem liga requisito, cenário, código e resultado, e aponta o que não bate
    # prova: tests/steps/unitario/backend/compartilhado/validacao/documentacao-de-testes.test.mjs :: sem arquivo de resultado nada é inventado: tudo fica não executado
    # prova: tests/steps/unitario/backend/compartilhado/validacao/documentacao-de-testes.test.mjs :: resultados reais: junit do node:test e json do Playwright viram status e evidências
    # por quê: a tela de qualidade só vale se refletir o que existe: feature sem teste, prova para arquivo que sumiu e cenário sem resultado precisam aparecer, e "não executado" nunca pode virar "aprovado" por omissão.
    # origem: documentação automática dos testes (npm run docs:testes)
    Dado features, arquivos de teste, um relatório junit e um relatório json do Playwright
    Quando a documentação é montada
    Então cada cenário aponta para o código que o prova e para o último resultado real
    E provas sem arquivo, testes sem feature, cenários sem identificador e testes desativados são listados
    E sem relatório de resultado todos os cenários ficam "não executado"
