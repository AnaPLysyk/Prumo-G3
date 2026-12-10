# language: pt
@documentacao @integracao @integrada @mid @FEAT-MID-01
Funcionalidade: Biblioteca de mídia da conta (fotos e vídeos no banco)
  # Identificador: FEAT-MID-01
  # Módulo: sites-gerados/midia
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: guardar fotos e vídeos dos sites no banco, servi-los no site publicado e deixar a dona trocar, editar e excluir
  # Cenários: 10 (identificados como CT-MID-NNN; cada um lista em "# prova:" o teste que o executa)
  Como dona de um site
  Quero enviar, trocar e editar as fotos e os vídeos do meu site
  Para que tudo fique no banco, apareça no site publicado e eu mude quando precisar

  # O que este módulo faz
  # Cada foto ou vídeo vira uma linha na tabela midias_do_site (migração 044) e é servido em /api/v1/midias/{id}.
  # O envio confere o conteúdo do arquivo, evita duplicata na mesma conta e respeita limites por arquivo e por conta.
  # A troca mantém o id: o site já publicado passa a mostrar o novo arquivo sem republicar.
  #
  # Onde está o código: backend/sites-gerados/midia/ (identificar-midia.ts, servico-midia.ts, controlador-midia.ts)
  # e backend/compartilhado/banco/{postgres,em-memoria}/midias.ts.

  Contexto:
    Dado o app Fastify em memória com duas contas de teste

  @integracao @integrada @CT-MID-001
  Cenário: Foto enviada fica no banco e o visitante a vê pelo endereço público
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: foto enviada fica no banco e qualquer visitante a vê pelo endereço público
    # por quê: a foto precisa estar no banco e aparecer no site publicado sem login, com ETag para não baixar de novo; a resposta não pode expor o resumo do arquivo nem o dono
    # origem: pedido do cliente: fotos e dados do site guardados no banco e editáveis no painel
    Dado uma conta logada e uma foto JPG
    Quando a foto é enviada e depois aberta pelo endereço público sem login
    Então a mídia é gravada com nome, tamanho e medidas, o arquivo volta idêntico e o segundo acesso com ETag responde 304

  @integracao @integrada @CT-MID-002
  Cenário: O mesmo arquivo na mesma conta não é guardado duas vezes
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: o mesmo arquivo na mesma conta não é guardado duas vezes
    # por quê: o banco gratuito é pequeno: reenviar a mesma foto devolve a que já existe em vez de duplicar
    # origem: proteção do espaço do banco
    Dado uma foto já enviada
    Quando a mesma foto é enviada de novo
    Então a resposta é 200 com repetida verdadeira, o mesmo id e a lista continua com um só item

  @integracao @integrada @CT-MID-003
  Cenário: Arquivo que não é foto nem vídeo é recusado
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: arquivo que não é foto nem vídeo é recusado mesmo declarado como imagem
    # por quê: o servidor lê o conteúdo e ignora o tipo declarado; SVG com script, script de shell e arquivo vazio nunca viram mídia
    # origem: segurança: nada executável é servido a partir do endereço público
    Dado um SVG com script, um texto de shell e quatro bytes vazios declarados como image/png
    Quando cada um é enviado
    Então todos recebem 400 MIDIA_INVALIDA

  @integracao @integrada @CT-MID-004
  Cenário: Foto acima de 15 MB é recusada
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: foto acima de 15 MB é recusada com 413
    # por quê: limite por arquivo impede que uma foto enorme ocupe o banco e a memória do servidor
    # origem: proteção do servidor e do banco
    Dado uma foto de 15 MB mais um cabeçalho JPG
    Quando ela é enviada
    Então a resposta é 413 MIDIA_GRANDE_DEMAIS

  @integracao @integrada @CT-MID-005
  Cenário: Vídeo MP4 traz duração, tamanho e toca em partes
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: vídeo MP4 traz duração e tamanho do quadro e toca em partes (Range), como o iPhone exige
    # por quê: o iPhone e o Safari só tocam vídeo se o servidor responder ao cabeçalho Range; a duração e o quadro vêm do próprio arquivo
    # origem: pedido do cliente: vídeos visíveis ao clique, em qualidade boa
    Dado um vídeo MP4 enviado
    Quando ele é pedido inteiro, do início, dos últimos bytes, do meio até o fim, além do fim e com Range inválido
    Então as respostas são 206 com Content-Range correto, 416 fora do arquivo e a duração e o quadro foram lidos do MP4

  @integracao @integrada @CT-MID-006
  Cenário: Reconhecimento de WebP, WebM, GIF e das medidas
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: reconhece WebP, WebM e as medidas de cada formato pelo conteúdo
    # por quê: cada formato precisa ser identificado e medido sem depender do navegador
    # origem: base do envio de mídia
    Dado arquivos WebP, PNG, WebM, GIF e um texto qualquer
    Quando o conteúdo é identificado
    Então formato, categoria e medidas saem certos e o texto não é reconhecido

  @integracao @integrada @CT-MID-007
  Cenário: Trocar o arquivo mantém o endereço
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: trocar o arquivo mantém o endereço, e só dentro da mesma categoria
    # por quê: a pessoa troca a foto no painel e todo lugar do site que a usa passa a mostrar a nova, sem republicar; foto não vira vídeo
    # origem: pedido do cliente: conseguir trocar e editar fotos e vídeos conforme a necessidade
    Dado uma foto WebP já na biblioteca
    Quando ela é trocada por um PNG e depois por um vídeo
    Então o id e o nome continuam, o endereço público serve o PNG e o vídeo é recusado com MIDIA_CATEGORIA_DIFERENTE

  @integracao @integrada @CT-MID-008
  Cenário: Cada conta só mexe nas próprias mídias
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: cada conta só enxerga e mexe nas próprias mídias
    # por quê: uma conta não pode listar, renomear, trocar nem excluir mídia de outra; o endereço público continua mostrando a mídia no site da dona
    # origem: isolamento entre contas
    Dado um vídeo WebM da dona e uma segunda conta logada
    Quando a segunda conta tenta listar, renomear, trocar e excluir
    Então a lista não mostra o vídeo, as demais ações dão 404 e a mídia da dona segue no ar

  @integracao @integrada @CT-MID-009
  Cenário: Sem login nada da biblioteca é alterado
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: sem login não envia, não lista, não troca nem exclui
    # por quê: as rotas da conta exigem sessão; só a exibição pública é aberta
    # origem: segurança das rotas /me
    Dado chamadas sem token
    Quando envio, lista, troca e exclusão são tentados
    Então todas respondem 401 e o id inexistente na rota pública dá 404

  @integracao @integrada @CT-MID-010
  Cenário: Renomear, descrever e excluir
    # prova: tests/steps/integracao/sites-gerados/midia/biblioteca-de-midia.test.mjs :: renomear limpa o texto, descrição serve de texto alternativo, e excluir tira do ar
    # por quê: nome e descrição editáveis no painel, sem HTML nem texto vazio; excluir remove o arquivo do banco
    # origem: pedido do cliente: editar fotos e vídeos no painel
    Dado uma foto na biblioteca
    Quando nome e descrição são editados, o nome é esvaziado e depois a foto é excluída
    Então o texto sai limpo, nome vazio dá 400, a exclusão responde 204 e o endereço público passa a 404
