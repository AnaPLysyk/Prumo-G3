# language: pt
@documentacao @e2e @frontend @edt @FEAT-EDT-05
# Parte 1 de 5 do editor no navegador: salvar, publicar, continuidade e fidelidade.
# Outras partes: editor-no-navegador-canvas, -biblioteca, -site-builder e -assistente-e-ia.
# Regras de unidade do editor ficam em editor-regras*.feature (outro agente).

Funcionalidade: O editor salva, publica e não perde o trabalho da pessoa
  # Identificador: FEAT-EDT-05
  # Módulo: plataforma/editor
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que o visitante veja só o que eu publiquei, que o site público seja igual à prévia
  # Cenários: 14 (identificados como CT-EDT-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @frontend @ajudante @CT-EDT-044 @CT-EDT-045
  Cenário: Ajudante que aplica um modelo no rascunho pela API
    Dado um editor aberto numa conta nova
    Quando o ajudante grava o documento do modelo no rascunho com a revisão esperada
    E recarrega a página
    Então o editor reabre mostrando o modelo
    # Se a gravação falhar, o ajudante lança erro com o status HTTP: a falha é explícita.

  # prova: tests/steps/e2e/frontend/plataforma/editor/rascunho-e-publicacao.spec.ts :: editar → salvar (visitante não vê) → publicar (visitante vê) → editar → republicar na mesma URL
  # por quê: regra central do produto. Rascunho e versão publicada são independentes: salvar
  #   não muda o site no ar; publicar muda, sempre na mesma URL. Sem isso o visitante veria
  #   texto pela metade.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-046
  Cenário: Salvar não publica e republicar mantém a mesma URL
    Dado uma conta criada pela tela de cadastro
    E o modelo "Cardápio" escolhido e a marca escrita como "Versão 1"
    Quando a pessoa clica em "Salvar rascunho"
    Então o cabeçalho diz "ainda não publicado" e o botão Compartilhar avisa "Ainda não publicado"
    E um visitante anônimo em /<endereço> vê "Portfólio não encontrado"
    Quando a pessoa clica em "Publicar"
    Então o visitante passa a ver "Versão 1" dentro do site público
    Quando a pessoa escreve "Versão 2" e salva só o rascunho
    Então o editor mostra "alterações não publicadas" e o visitante continua vendo "Versão 1"
    E ao recarregar o editor a dona ainda vê "Versão 2"
    Quando a pessoa publica de novo
    Então o botão Publicar fica desabilitado e o visitante vê "Versão 2" na mesma URL

  # prova: tests/steps/e2e/frontend/plataforma/editor/rascunho-e-publicacao.spec.ts :: publicar sem conteúdo próprio avisa que a página pública fica vazia, e texto longo avisa que foi reduzido
  # por quê: o texto de exemplo não editado não vai para o site público (ver site-builder);
  #   a pessoa precisa ser avisada em vez de publicar uma página em branco, e de que o limite
  #   de 160 caracteres cortou o texto, em vez de perder o excedente em silêncio.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-047
  Cenário: Avisos de página vazia e de texto longo
    Dado uma conta nova com o modelo "Cardápio" sem nenhum texto editado
    Quando a pessoa publica
    Então aparece o aviso "a página pública aparece vazia"
    Quando a pessoa escreve 400 caracteres no título
    Então aparece o aviso "aceita até 160 caracteres"

  # prova: tests/steps/e2e/frontend/plataforma/editor/rascunho-e-publicacao.spec.ts :: depois de editar uma linha de exemplo do catálogo, as outras linhas continuam preenchíveis
  # por quê: bug de usabilidade. Ao editar uma linha de exemplo, as outras sumiam e a pessoa
  #   não conseguia preencher o catálogo. Agora viram campos vazios e editáveis.
  # origem: 8de35a1 feat(editor): criador de sites genérico com modelos, prévia interativa e opções de design

  @e2e @frontend @CT-EDT-048
  Cenário: Editar uma linha de exemplo não apaga as outras linhas
    Dado o modelo "Software" com um catálogo de 3 linhas de exemplo
    Quando a pessoa escreve "Escolha um modelo" na primeira linha
    Então continuam existindo 3 linhas
    E a segunda linha aceita "Personalize na página"

  # prova: tests/steps/e2e/frontend/plataforma/editor/estabilidade-do-editor.spec.ts :: rede cai ao salvar: nada se perde, a pessoa continua conectada e o rascunho é salvo sozinho quando a conexão volta
  # prova: tests/steps/e2e/frontend/plataforma/editor/estabilidade-do-editor.spec.ts :: recarregar com a API ainda fora devolve a edição; outra conta nunca vê esse rascunho
  # por quê: perda de trabalho é o pior defeito de um editor. A queda é simulada no navegador
  #   (page.route aborta o PUT), sem derrubar serviço real. Prova: cópia local no localStorage,
  #   sessão mantida, reconexão automática, recuperação após recarregar e isolamento por conta
  #   (a chave leva o id do usuário).
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @e2e @frontend @CT-EDT-049
  Cenário: Queda de rede ao salvar guarda uma cópia local e recupera depois
    Dado uma conta com o editor aberto e o PUT do rascunho bloqueado
    Quando a pessoa clica em "Salvar rascunho"
    Então o estado de salvamento vira "falha" com o aviso "temporariamente indisponível" e o botão "Tentar de novo"
    E existe uma cópia "prumo-rascunho:" no localStorage e o token de sessão continua guardado
    Quando a conexão volta
    Então em até 20 s aparece "Conexão restabelecida", o estado vira "salvo" e a cópia local é apagada
    Dado uma falha de gravação seguida de recarga da página
    Então o editor mostra "Recuperamos alterações que não tinham sido salvas" e o servidor continua na revisão 1
    E uma segunda conta no mesmo navegador não vê esse aviso

  # prova: tests/steps/e2e/frontend/plataforma/editor/estabilidade-do-editor.spec.ts :: API fora ao abrir o site: aviso de indisponibilidade, sem desconectar, e volta ao reconectar
  # prova: tests/steps/e2e/frontend/plataforma/editor/estabilidade-do-editor.spec.ts :: erro 503 da API também não desconecta; só resposta de sessão inválida volta para o login
  # por quê: antes, qualquer erro ao abrir o site derrubava a pessoa para o login. Só 401 deve
  #   encerrar a sessão; rede caída e 503 mostram "Serviço temporariamente indisponível".
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @e2e @frontend @CT-EDT-050
  Cenário: Servidor fora do ar não desconecta; só sessão inválida vai ao login
    Dado uma conta logada com a rota do rascunho abortada
    Quando a página é recarregada
    Então aparece "Serviço temporariamente indisponível" com "Tentando reconectar automaticamente"
    E o token continua no sessionStorage
    Quando a rota volta e a pessoa clica em "Tentar agora"
    Então o editor abre
    Dado a rota respondendo 503
    Então o token também é mantido
    Quando a rota passa a responder 401
    E a pessoa clica em "Tentar agora"
    Então a tela de login ("Entrar") aparece

  # prova: tests/steps/e2e/frontend/plataforma/editor/estabilidade-do-editor.spec.ts :: conflito de revisão: a pessoa escolhe manter a própria versão e só então o servidor muda
  # prova: tests/steps/e2e/frontend/plataforma/editor/estabilidade-do-editor.spec.ts :: conflito de revisão: escolher a versão do servidor descarta a edição local por vontade da pessoa
  # por quê: duas telas/aparelhos editando o mesmo site. O servidor recusa a revisão antiga; a
  #   interface nunca sobrescreve sozinha, pergunta. Prova as duas saídas: "Manter a minha
  #   versão" sobe a revisão em 1; "Usar a versão do servidor" descarta a edição local.
  # origem: 22ee735 feat(admin): central administrativa, bloqueio/remoção auditados, estabilidade e continuidade

  @e2e @frontend @CT-EDT-051
  Cenário: Conflito de revisão entre dois aparelhos
    Dado uma edição local pendente e outro aparelho que salvou o mesmo site antes
    Quando a pessoa tenta salvar
    Então aparece "Este site foi salvo em outro lugar" e o servidor mantém "Salvo em outro aparelho"
    Quando a pessoa escolhe "Manter a minha versão"
    Então a revisão do servidor sobe em 1 e o nome salvo deixa de ser o do outro aparelho
    Quando a pessoa escolhe "Usar a versão do servidor"
    Então a edição local é descartada, a cópia local some e a revisão do servidor não muda

  # prova: tests/steps/e2e/frontend/plataforma/editor/endereco-do-site.spec.ts :: a tela de endereço consulta disponibilidade pela rota do contrato
  # por quê: a renomeação de rotas (/me/endereco virou /me/sites/endereco) deixou dois literais
  #   mortos em sessao.ts; nenhum e2e cobria a tela e a suíte ficou verde com a funcionalidade
  #   quebrada (404). O teste prova que o cliente chama a rota certa, sem mock.
  # origem: bea8cc5 test: auditor de rotas, auditoria das operacoes e matriz de rastreabilidade

  @e2e @frontend @CT-EDT-052
  Cenário: A tela de endereço consulta a disponibilidade pela rota do contrato
    Dado a administradora de teste logada no editor
    Quando ela abre "Alterar endereço" e digita um endereço novo
    Então o navegador faz GET em /endereco/disponibilidade e recebe 200
    E o corpo da resposta tem o campo "disponivel"

  # prova: tests/steps/e2e/frontend/plataforma/editor/endereco-do-site.spec.ts :: com alterações não salvas, o endereço disponível pode ser usado e o rascunho é salvo junto
  # por quê: com alterações não salvas o botão "Usar" ficava desabilitado mesmo com "Endereço disponível." na tela, e a pessoa não entendia
  #   o motivo. Agora "Usar" salva o rascunho e depois troca o endereço (o editor reabre no endereço novo). O teste cria uma conta, escreve
  #   no site, digita um endereço livre, confere que "Usar" está habilitado e que, depois da troca e de recarregar, o texto escrito continua lá.
  # origem: defeito relatado na rodada de homologação

  @e2e @frontend @CT-EDT-133
  Cenário: Com alterações não salvas, o endereço disponível pode ser usado e o rascunho é salvo junto
    Dado uma conta nova com o site alterado e ainda não salvo
    Quando ela digita um endereço disponível e clica em Usar
    Então o endereço do site muda
    E o texto escrito antes da troca continua no rascunho depois de recarregar

  # prova: tests/steps/e2e/frontend/plataforma/editor/troca-de-sites.spec.ts :: trocar entre dois sites mantém preferências independentes e não faz o painel oscilar
  # prova: tests/steps/e2e/frontend/plataforma/editor/selecao-em-lote.spec.ts :: preferências da interface não são herdadas por outro site
  # por quê: cada site guarda as próprias preferências (aba, dispositivo). Ao trocar, o novo
  #   site começa no padrão e o antigo é restaurado ao voltar; durante a troca o painel e a
  #   barra da conta não podem piscar (medido quadro a quadro com requestAnimationFrame).
  # origem: 19882be feat(editor): importação de imagens mais profissional e troca de sites sem perder a aba

  @e2e @frontend @CT-EDT-053
  Cenário: Preferências do editor pertencem a cada site
    Dado uma conta com dois sites em rascunho (confirmado por GET /me/sites)
    E o primeiro site em "Aparência" no modo "Celular"
    Quando a pessoa abre "Meus sites" e edita o segundo
    Então durante a troca o painel lateral nunca some, não muda de largura e a barra da conta não se mexe
    E o segundo site abre em "Computador" com a busca do editor visível
    Quando a pessoa volta ao primeiro
    Então "Aparência" e "Celular" voltam como estavam
    # Variante rápida (selecao-em-lote, com API mockada):
    # a chave localStorage "prumo-editor-preferencias:projeto-a" guarda "celular";
    # abrir "projeto-b" mostra "Computador" e "Colar seleção" desabilitado (a área de transferência também não é herdada).

  # prova: tests/steps/e2e/frontend/plataforma/editor/textos-do-cabecalho-e-rodape.spec.ts :: os textos escritos nos painéis aparecem no site publicado
  # prova: tests/steps/e2e/frontend/plataforma/editor/textos-do-cabecalho-e-rodape.spec.ts :: sem preencher, o site não mostra legenda, botão, faixa nem textos do rodapé
  # por quê: cada campo de cabeçalho/rodapé (legenda, botão, nome curto no menu, faixa da seção,
  #   textos do rodapé) deve chegar ao site publicado, e quando está vazio não pode deixar
  #   elemento órfão. O teste grava pela API (PUT + publicado) e lê o resultado no iframe público.
  # origem: f9b6161 feat(editor): legenda, botão do cabeçalho, rodapé, nome curto do menu, faixa no pé da seção...

  @e2e @frontend @CT-EDT-054
  Cenário: Textos do cabeçalho e do rodapé chegam ao site publicado e, vazios, não aparecem
    Dado um site publicado com legenda "Feito à mão", botão "Fale conosco", rodapé e nome curto "Sobre"
    Quando um visitante abre /p/<endereço>
    Então a legenda, o botão com seu link, a faixa "Faixa de teste" e os dois textos do rodapé aparecem
    E o nome curto "Sobre" vale no menu do cabeçalho e no do rodapé, com href "#sobre"
    Dado o mesmo site sem esses textos
    Então legenda, botão, barra inferior e texto do rodapé existem 0 vezes
    E o menu mostra o nome longo "Sobre a nossa história"

  # prova: tests/steps/e2e/frontend/plataforma/editor/fidelidade-previa-publicacao.spec.ts :: prévia da publicação e site publicado são iguais — modelo N (10 modelos)
  # prova: tests/steps/e2e/frontend/plataforma/editor/fidelidade-previa-publicacao.spec.ts :: prévia da publicação e site publicado são iguais — G3 Institucional
  # prova: tests/steps/e2e/frontend/plataforma/editor/fidelidade-previa-publicacao.spec.ts :: construcao do zero pela interface: portfolio, cardapio, institucional
  # por quê: bug de 02/12: em tela pequena a prévia usava a largura da janela e não a do site,
  #   então o que a pessoa via não era o que o visitante via. O teste fotografa estrutura, texto
  #   e 22 estilos computados em 4 telas (1440, 1280, 768, 390) e compara linha a linha. A
  #   variante "construção do zero" monta o site só pela interface e exige a mesma igualdade.
  # origem: 6dc70e5 fix(editor): prévia da publicação com a largura real do site em telas pequenas + teste de fidelidade

  @e2e @frontend @CT-EDT-055
  Cenário: A prévia da publicação é igual ao site publicado em quatro tamanhos de tela
    Dado um site publicado com todos os textos preenchidos e "reduzir movimento" ligado nos dois contextos
    Quando o teste compara os elementos da prévia com os do iframe público em 1440, 1280, 768 e 390 px
    Então não há divergência de tag, classes, texto próprio ou estilos computados
    # Os três modelos "do zero" (portfólio, cardápio, institucional) são montados pelos botões
    # de inserção e conferidos com polling de até 10 s.
    # Só a variante "construção do zero" é pulada quando BASE_URL aponta para um ambiente remoto.

  # prova: tests/steps/e2e/frontend/plataforma/editor/emulador-responsivo.spec.ts :: emulador seleciona viewport real e mantém a resolução entre edição e publicação
  # por quê: o emulador de dispositivos (Android compacto, iPhone 15 Pro Max, iPad Air, Notebook
  #   HD) precisa dar ao site a janela real (innerWidth/innerHeight e media query) e manter essa
  #   resolução na prévia da publicação; o resultado final tem que bater com a página pública
  #   naquele mesmo tamanho.
  # origem: a65feba feat(editor): emulador responsivo com perfis de dispositivos

  @e2e @frontend @CT-EDT-056
  Cenário: O emulador responsivo usa a resolução real do dispositivo escolhido
    Dado o modelo G3 Institucional aplicado numa conta nova
    Quando a pessoa escolhe cada perfil de dispositivo
    Então o iframe da prévia tem exatamente a largura e a altura do perfil e a media query (max-width 600px) acompanha
    E a prévia da publicação mantém essa resolução e remove a classe de edição
    Quando a pessoa edita um texto no celular, volta a "Ajustar à área" e publica
    Então o texto aparece e as medidas de topo, seções e componentes da prévia igualam as do site público

  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: G3 publicado: abertura em duas linhas, fechamento numa e filete da vitrine visível
  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: G3 publicado no celular: abertura em duas linhas e nada fora da tela
  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: Açaí publicado: rodapé em grade com links à direita e filete próprio
  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: Açaí publicado no celular: respiro de 90px e links em coluna à direita
  # por quê: o frontend aprovado é baseline protegida (AGENTS.md). Estas medidas (linhas do
  #   título, tamanho 11 da marca, rodapé em grade, 90px de respiro) só passam com os ajustes
  #   ancorados nos modelos; sem eles o título abre numa linha e o rodapé vira flex.
  # origem: c5bf345 feat(exemplos): acabamento do G3 em Arial, marca e Tecnologia como o protótipo

  @e2e @frontend @CT-EDT-057
  Cenário: Os protótipos aprovados G3 e Açaí da Thaís mantêm a aparência medida
    Dado a API pública respondendo com o modelo "G3 institucional" em /site-generico.html
    Quando a página abre em 1440 px
    Então a abertura tem duas linhas, o fechamento uma, a vitrine tem filete "inset" e o rodapé de créditos está oculto
    Quando a página abre em 390 px
    Então a abertura tem duas linhas e não existe rolagem horizontal
    Dado o modelo "Açaí da Thaís"
    Então o rodapé é uma grade, os links ficam na margem direita (±4 px) e, no celular, o rodapé tem 90 px abaixo e links em coluna

  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: G3 com identificadores próprios mede igual ao modelo em 1440px / 390px
  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: Açaí com identificadores próprios mede igual ao modelo e a marca do cabeçalho vem do nome do site
  # por quê: regra do AGENTS.md: a identidade de uma seção vem de chaves do documento e nunca
  #   de um título ou id fixo. Se renomear os ids de 5 seções muda a medida, o visual estava
  #   preso a um id mágico e a conta de outra pessoa não teria o mesmo acabamento.
  # origem: c5bf345 feat(exemplos): acabamento do G3 em Arial, marca e Tecnologia como o protótipo

  Cenário: O visual não depende dos identificadores do modelo
    Dado o mesmo site com ids trocados (a1, b2, c3, d4, e5; inicio-da-loja, titulo-da-loja, menu-da-loja)
    Quando as medidas de topo, marca, rodapé, seções e títulos são lidas
    Então elas são idênticas às do modelo original, inclusive os rótulos "01 / A EMPRESA" e "03 / TECNOLOGIA"

  # prova: tests/steps/e2e/frontend/plataforma/editor/prototipos-aprovados.spec.ts :: conta nova monta G3 e Açaí da Thaís do zero e os dois aparecem na galeria de exemplos
  # por quê: ponta a ponta de publicação com dois sites na mesma conta: aplica modelo, publica,
  #   cria "+ Novo site", aplica o segundo, publica, e confere /exemplos e as páginas /p/<endereço>
  #   sem erros de JavaScript.
  # origem: c5bf345 feat(exemplos): acabamento do G3 em Arial, marca e Tecnologia como o protótipo

# ===== REVISÃO DE QUALIDADE =====
# a) REDUNDÂNCIAS
#   - troca-de-sites.spec.ts x selecao-em-lote.spec.ts ("preferências da interface não são
#     herdadas por outro site"): os dois provam que as preferências são por site. Manter o de
#     troca-de-sites (servidor real, mede a oscilação e a restauração ao voltar). O de
#     selecao-em-lote é barato e traz a chave do localStorage e "Colar seleção" desabilitado:
#     pode ficar, mas não conta como cobertura separada.
#   - estabilidade-do-editor.spec.ts "API fora ao abrir" x "erro 503": o mesmo fluxo com falha
#     diferente. O segundo só acrescenta o caso 401 -> login; poderia ser o único.
#   - fidelidade-previa-publicacao.spec.ts roda o mesmo código 10 vezes (um por botão de modelo)
#     e uma 11ª vez para o G3. A mecânica é idêntica; o valor está em trocar o conteúdo.
#     Se o tempo apertar, reduzir para 3 modelos representativos + G3.
#   - emulador-responsivo.spec.ts e fidelidade (G3) comparam prévia x publicado. Complementares
#     (um por perfil de dispositivo, outro por 4 larguras), não redundantes de verdade.
# b) TESTES FRACOS OU ALEATÓRIOS
#   - endereco-do-site.spec.ts: só confere status 200 e a existência do campo "disponivel".
#     Não afirma disponível x ocupado x inválido, nem que "Salvar endereço" muda a URL pública.
#     Também usa a conta admin-e2e fixa e cria o waitForResponse DEPOIS do fill (risco de
#     perder a resposta se a consulta for rápida).
#   - fidelidade-previa-publicacao.spec.ts e troca-de-sites.spec.ts usam waitForTimeout (400 e
#     600 ms): dependem de tempo, não de condição.
#   - modelo-no-editor.ts: ajudante usado por 5 specs; se quebrar, quebra tudo em cascata, e ele
#     lê o endereço do texto da tela ("/p/...") com expressão regular.
#   - prototipos-aprovados.spec.ts mocka /api/v1/sites/** : prova o renderizador com o modelo,
#     não a publicação real (a publicação real é coberta pelo último cenário).
# c) LACUNAS
#   - O editor no navegador não exercita "Despublicar", "Excluir site" nem o interruptor "Em
#     exemplos" (só pela API, em platform.test.mjs).
#   - Não há teste de navegador para publicar bloqueado por falta de assinatura/período gratuito
#     (elementos-aninhados liga "publicacaoSemAssinatura"). Cobertura só no backend.
#   - Mudar o endereço (de fato salvar) e o endereço ocupado/reservado não são testados na tela.
#   - Autosave periódico além da reconexão (os 5 s) e perda de sessão no meio de uma edição.

