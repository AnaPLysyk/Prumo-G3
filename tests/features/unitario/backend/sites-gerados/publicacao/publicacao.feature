# language: pt
@documentacao @unitario @backend @pub @FEAT-PUB-03
Funcionalidade: Publicar e servir o site de cada conta
  # Identificador: FEAT-PUB-03
  # Módulo: sites-gerados/publicacao
  # Tipo de teste: unitario · Camada: backend
  # Objetivo: que os visitantes sempre vejam uma versão válida, rápida e sem código malicioso
  # Cenários: 25 (identificados como CT-PUB-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento publicacao.feature por tipo de teste e camada
  Como dona de um site no Prumo G3
  Quero salvar, trocar o endereço e publicar meu site com segurança
  Para que os visitantes sempre vejam uma versão válida, rápida e sem código malicioso

  # O que este módulo faz
  #   Guarda o rascunho do site, publica, controla o endereço público (/p/<endereço> e /<endereço>),
  #   guarda endereços antigos como alias, limpa o HTML/estilo que vem do editor (XSS) e entrega o site ao visitante.
  # Onde está o código:
  #   backend/sites-gerados/publicacao/ (controlador-usuario, servico-usuario, endereco-publico, sanitizar-estado-visual, resumo-de-site)
  #   backend/compartilhado/banco/repositorio-plataforma.ts (persistência em memória usada pelos testes)
  # Testes cobertos neste arquivo: 26 (11 endereços + 4 fluxos do portfólio + 3 publicação atômica + 7 sanitização + 1 carga)

  Contexto:
    Dado uma API em memória com o repositório de teste e código de confirmação fixo "123456"

  # ---------------- Endereço público ----------------

  @unitario @backend @CT-PUB-003
  Cenário: A consulta de disponibilidade normaliza e valida o endereço desejado
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: disponibilidade normaliza o texto e valida tamanho, formato e palavras reservadas
    # por quê: o endereço vira URL pública; texto livre da usuária precisa virar slug seguro antes de qualquer gravação.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade (arquivo depois reorganizado em bea8cc5)
    Quando a dona consulta "Meu Portfólio! 2026"
    Então a API devolve "meu-portfolio-2026" como disponível, sem problema
    E "ana" (reservada) e "ab" (curta demais) voltam indisponíveis com explicação
    E um texto de 70 caracteres é cortado em no máximo 60
    E o endereço atual do próprio site conta como disponível

  @unitario @backend @CT-PUB-004
  Cenário: Endereço inválido ou reservado é recusado na troca
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: slug inválido ou reservado na troca devolve 400 com explicação
    # por quê: a consulta de disponibilidade é só aviso; a troca de verdade também precisa recusar "admin" e "!!!" com 400 ENDERECO_INVALIDO.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando a dona tenta trocar o endereço para "admin" e depois para "!!!"
    Então as duas trocas respondem 400 com o código ENDERECO_INVALIDO

  @unitario @backend @CT-PUB-005
  Cenário: Antes da primeira publicação a troca de endereço é livre
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: antes da primeira publicação a troca é livre e não mexe no conteúdo nem no id interno
    # por quê: trocar o endereço não pode alterar conteúdo, revisão nem o id interno, senão o salvamento do editor entra em conflito.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado um site ainda não publicado
    Quando a dona troca o endereço para "Site da Livre!"
    Então o endereço vira "site-da-livre", o id e a revisão continuam iguais e o conteúdo é idêntico
    E o endereço antigo fica registrado como alias

  @unitario @backend @CT-PUB-006
  Cenário: Site publicado só troca de endereço com confirmação explícita
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: site publicado exige confirmação explícita para trocar o endereço
    # por quê: trocar o endereço de um site no ar quebra links já divulgados; a API obriga a confirmar.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado um site publicado
    Quando a dona troca o endereço sem confirmar
    Então a resposta é 400 CONFIRMACAO_NECESSARIA e nada muda
    Quando ela repete com confirmacao verdadeira
    Então o endereço muda e o site continua publicado

  @unitario @backend @integracao @CT-PUB-007
  Cenário: O endereço antigo continua abrindo o site em todas as superfícies
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: endereço antigo continua abrindo o site: API, página HTML, contato, assistente e galeria
    # por quê: link antigo divulgado não pode virar 404 em nenhuma porta (API, HTML, contato, assistente); e a galeria não pode listar o site duas vezes.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando um visitante usa o endereço antigo
    Então GET /api/v1/sites/<antigo> devolve 200 com o endereço canônico e o mesmo conteúdo
    E /p/<antigo> responde 301 para /p/<atual>
    E o contato responde 202 e o assistente responde com o mesmo status do endereço atual (nunca 404)
    E a galeria /api/v1/exemplos lista só o endereço atual

  @unitario @backend @CT-PUB-008
  Cenário: Outra conta não pode se apropriar de um alias
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: alias não pode ser apropriado por outra conta
    # por quê: se o alias ficasse livre, qualquer pessoa sequestraria links antigos de outra.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando outra conta consulta e tenta trocar para o alias
    Então a disponibilidade é falsa e a troca responde 409 ENDERECO_EM_USO

  @unitario @backend @CT-PUB-009
  Cenário: A dona pode voltar ao próprio alias
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: o próprio alias é reutilizável: voltar ao endereço antigo absorve o alias
    # por quê: sem isso a dona ficaria presa a um endereço novo; o alias absorvido não pode duplicar.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando a dona volta ao endereço antigo
    Então o endereço antigo vira o atual e deixa de estar na lista de aliases
    E o endereço que ela deixou vira alias e redireciona 301

  @unitario @backend @CT-PUB-010
  Cenário: Duas contas disputando o mesmo endereço ao mesmo tempo
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: trocas simultâneas para o mesmo endereço: uma vence, a outra recebe 409
    # por quê: condição de corrida; sem a regra de unicidade atômica as duas poderiam ficar com o mesmo endereço.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando duas contas pedem "endereco-disputado" em paralelo
    Então uma recebe 200 e a outra 409 ENDERECO_EM_USO

  @unitario @backend @CT-PUB-011
  Cenário: Site de outra conta é tratado como inexistente
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: site de outra conta é tratado como inexistente na troca de endereço
    # por quê: isolamento multiusuário; 404 (e não 403) evita revelar que o site existe.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando uma conta tenta trocar o endereço do site de outra
    Então a resposta é 404 e o site alheio fica intacto

  @unitario @backend @CT-PUB-012
  Cenário: Excluir o site libera o endereço e os aliases
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: excluir o site libera o endereço atual e os aliases para outras contas
    # por quê: endereço de site apagado não pode ficar reservado para sempre.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Dado um segundo site criado, renomeado e depois excluído
    Então outra conta vê o endereço atual e o alias como disponíveis

  @unitario @backend @CT-PUB-013
  Cenário: Link curto e link legado servem o mesmo site
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/enderecos.test.mjs :: link curto e legado servem o mesmo site, com canonical curto e rotas protegidas
    # por quê: a mudança de /p/<endereço> para /<endereço> não pode quebrar links antigos nem expor páginas inexistentes sem noindex.
    # origem: 32b8c79 feat(publicacao): links publicos curtos sem prefixo p
    Quando o visitante abre "/<endereço>" e "/p/<endereço>"
    Então o corpo é igual nos dois e o canonical aponta para o link curto
    E o rascunho sem login responde 401 e rota de API inexistente responde 404
    E página inexistente traz noindex e alias redireciona 301 para o link curto

  # ---------------- Gravação segura ----------------

  @unitario @backend @CT-PUB-014
  Cenário: Publicação que falha preserva a última versão válida no ar
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/publicacao-atomica.test.mjs :: uma publicação que falha preserva a última versão válida no ar
    # por quê: o visitante nunca pode ver site quebrado por conflito de revisão, conteúdo inválido ou queda do banco.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade (reorganizado em bea8cc5)
    Dado a versão 1 publicada
    Quando a gravação chega com revisão velha, com conteúdo fora do contrato ou com o repositório lançando erro
    Então as respostas são 409, 400 e 500 e o site publicado e o rascunho continuam na versão 1
    E repetida sem falha a mesma publicação coloca a versão 2 no ar

  @unitario @backend @CT-PUB-015
  Cenário: Gravação repetida simultânea não corrompe
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/publicacao-atomica.test.mjs :: repetir a mesma gravação não duplica nem corrompe: a segunda recebe conflito e o conteúdo é o mesmo
    # por quê: duas abas ou clique duplo não podem subir a revisão duas vezes.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando a mesma gravação é enviada duas vezes em paralelo
    Então uma responde 200, a outra 409, e a revisão sobe só uma vez

  @unitario @backend @CT-PUB-016
  Cenário: Reiniciar a API não perde sessão, rascunho nem publicação
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/publicacao-atomica.test.mjs :: reiniciar a API não perde sessão, rascunho nem publicação (outro processo, mesmo banco)
    # por quê: o Render reinicia o serviço a cada deploy; o estado precisa estar no repositório e não na memória do processo.
    # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade
    Quando uma segunda instância da API sobe sobre o mesmo repositório
    Então o token antigo ainda lê o rascunho e o site continua publicado
    # Obs.: com repositório em memória compartilhado isto prova o desenho (estado fora do processo), não o PostgreSQL real.

  # ---------------- Sanitização (XSS armazenado) ----------------

  @unitario @backend @CT-PUB-017
  Cenário: HTML malicioso perde tags, atributos e protocolos executáveis
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: HTML malicioso perde tags, atributos e protocolos executáveis
    # por quê: o estado do editor é HTML livre mostrado a visitantes; 21 vetores de ataque (script, onerror, javascript:, entidades, tags aninhadas) não podem sobreviver.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Quando cada um de 21 ataques passa por sanitizarHtml
    Então não sobra tag perigosa, on*=, link javascript/data/vbscript, id nem url()

  @unitario @backend @CT-PUB-018
  Cenário: Texto formatado legítimo continua funcionando
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: texto formatado de verdade continua funcionando
    # por quê: impede que a sanitização fique tão agressiva que estrague o texto das usuárias; links ganham rel noopener.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Quando passa um parágrafo com negrito, link https e quebra de linha
    Então p.class, strong, a (com rel="noopener noreferrer") e br permanecem

  @unitario @backend @CT-PUB-019
  Cenário: Só os ids dos campos de contato do editor são mantidos
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: só os ids dos campos de contato do editor são mantidos
    # por quê: ids livres permitiriam sobrescrever elementos da página (ex.: portfolioLock); só a lista branca do editor passa.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Então "portfolioWhatsappTextV90" é mantido e "portfolioLock" e "editorStudio" perdem o id

  @unitario @backend @CT-PUB-020
  Cenário: Sinais de menor e maior viram texto
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: texto solto com sinais de menor e maior vira texto, não tag
    # por quê: "1 < 2" digitado por alguém não pode ser lido como início de tag.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Então "1 < 2 e 3 > 2" vira "1 &lt; 2 e 3 &gt; 2"

  @unitario @backend @CT-PUB-021
  Cenário: Estilo mantém o que o editor usa e remove o que sobrepõe a página
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: estilo mantém o que o editor usa e remove o que sobrepõe a página ou carrega recurso externo
    # por quê: um estilo com position:fixed ou url() externo poderia cobrir a página ou rastrear visitantes.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Então font-size, color e variáveis do editor passam; position fixed, z-index, background-image url, expression() e javascript: são removidos

  @unitario @backend @CT-PUB-022
  Cenário: O estado inteiro do editor é limpo campo a campo
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: estado do editor: campos, links e foto são limpos e o resto é preservado
    # por quê: garante que a limpeza é aplicada em campos, links e foto, sem apagar o restante do estado.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Então html e estilo dos campos são limpos, links e foto javascript: viram vazio, e tipo, accent e aparência ficam iguais

  @unitario @backend @CT-PUB-023
  Cenário: Sem estado visual devolve o mesmo valor
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/sanitizar-estado-visual.test.mjs :: sem estado visual, devolve o mesmo valor
    # por quê: protege contra erro em sites novos que ainda não têm estado visual.
    # origem: 93bd464 fix(seguranca): sanitiza o estado visual do site ao salvar e ao ler (XSS armazenado)
    Então sanitizarEstadoVisual(undefined) devolve undefined

  # ---------------- Conversas geradas do portfólio (código do assistente testado aqui) ----------------

  @unitario @backend @CT-PUB-024
  Cenário: Conversas novas do assistente saem dos dados reais do portfólio
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/fluxos-do-portfolio.test.mjs :: as conversas novas saem dos dados reais do portfólio
    # por quê: o assistente do portfólio não pode inventar; cada resposta vem do perfil, experiência e localização.
    # origem: 1be0ff9 feat(assistente): galeria de fotos com Sannsa padrão, mais conversas do portfólio e rótulos "IA" viram "Assistente"
    Quando criarFluxosDoPortfolio recebe um portfólio completo
    Então existem sobre, empresa atual, tecnologias e localização com os textos do portfólio

  @unitario @backend @CT-PUB-025
  Cenário: Tecnologias juntam competências e projetos públicos sem repetir nem vazar projeto privado
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/fluxos-do-portfolio.test.mjs :: tecnologias junta as etiquetas das competências com a stack dos projetos públicos, sem repetir e sem vazar projeto privado
    # por quê: projeto marcado como privado não pode aparecer na resposta pública.
    # origem: 1be0ff9 feat(assistente): galeria de fotos com Sannsa padrão, mais conversas do portfólio e rótulos "IA" viram "Assistente"
    Então a resposta traz Playwright, TypeScript, Postman e Electron, uma vez cada, e não traz Python

  @unitario @backend @CT-PUB-026
  Cenário: Assunto sem dado não gera conversa
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/fluxos-do-portfolio.test.mjs :: assunto sem dado no portfólio não gera conversa
    # por quê: um fluxo vazio faria o assistente responder em branco.
    # origem: 1be0ff9 feat(assistente): galeria de fotos com Sannsa padrão, mais conversas do portfólio e rótulos "IA" viram "Assistente"
    Quando empresa, localização, sobre, tecnologias e experiência estão vazios
    Então esses quatro fluxos não são criados e o fluxo de perfil continua

  @unitario @backend @CT-PUB-027
  Cenário: Criar conversas preserva o que a pessoa já escreveu
    # prova: tests/steps/unitario/backend/sites-gerados/publicacao/fluxos-do-portfolio.test.mjs :: criar conversas preserva os fluxos já escritos e não repete os ids
    # por quê: gerar conversas não pode apagar nem duplicar fluxo editado pela dona.
    # origem: 1be0ff9 feat(assistente): galeria de fotos com Sannsa padrão, mais conversas do portfólio e rótulos "IA" viram "Assistente"
    Dado um fluxo "fluxo-sobre" escrito pela dona
    Quando adicionarFluxosDoPortfolio roda
    Então o fluxo dela permanece o mesmo objeto, sem ids repetidos, e entram conversas novas

  # ---------------- Carga ----------------

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - enderecos.test.mjs (alias) e enderecos.test.mjs (link curto) repetem a checagem do 301 do alias, mas em rotas diferentes (/p/ e /); manter as duas.
#   - Nenhuma redundância real entre arquivos.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - publicacao-atomica "reiniciar a API": usa repositório em memória; não prova nada sobre PostgreSQL/Neon.
#   - sanitizar-estado-visual: só checa ausência de padrões (regex); não confere que o texto útil dos ataques sobrevive.
#   - leitura-publica.mjs: confere status, tipo de conteúdo e tempo, não o corpo; só roda local com build prévio e depende da máquina (p95 varia).
#   - fluxos-do-portfolio.test.mjs está na pasta de publicação mas testa backend/sites-gerados/assistente-do-site/fluxos-do-portfolio.ts; deveria morar no módulo assistente-do-site.
# c) LACUNAS
#   - Não há teste de despublicar (/me/sites/despublicar) neste módulo (só aparece em platform.test.mjs e periodo-gratuito.test.mjs).
#   - ETag/cache da leitura pública só é medido na carga, sem asserção de 304.
#   - Sanitização "ao ler" site já salvo antes da correção não é testada, só a função.
#   - Metadados da página (title, description, og) só são conferidos em outros módulos.

