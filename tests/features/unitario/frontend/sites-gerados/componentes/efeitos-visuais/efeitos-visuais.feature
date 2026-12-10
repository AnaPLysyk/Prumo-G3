# language: pt
@documentacao @unitario @frontend @efe @FEAT-EFE-03
Funcionalidade: Efeitos visuais do site (partículas, fragmentos metálicos, cena 3D, passarela, líquido, avatar)
  # Identificador: FEAT-EFE-03
  # Módulo: sites-gerados/componentes/efeitos-visuais
  # Tipo de teste: unitario · Camada: frontend
  # Objetivo: que o site pareça vivo sem virar um risco (arquivo malicioso, página lenta, texto bloqueado)
  # Cenários: 11 (identificados como CT-EFE-NNN; cada um lista em "# prova:" o teste que o executa)
  # Origem desta feature: dividida do documento efeitos-visuais.feature por tipo de teste e camada
  Como dona de um site e como visitante dele
  Quero ligar efeitos de movimento e 3D no site sem que quebrem a segurança, o desempenho nem a leitura do conteúdo
  Para que o site pareça vivo sem virar um risco (arquivo malicioso, página lenta, texto bloqueado)

  # O que este módulo faz
  # Reúne tudo o que é efeito visual desenhado em canvas/WebGL: campo de partículas e fragmentos metálicos que reagem
  # ao cursor, partículas importadas por imagem (PNG/WebP/JPEG/SVG), cursores e rastros, marca animada, cena 3D e
  # passarela (modelo GLB, vídeo com recorte verde/azul/IA, dupla editorial), contorno do líquido da cascata
  # e carregamento sob demanda do avatar 3D do assistente. Quase tudo aqui tem duas camadas de defesa:
  #   - uma função "normalizar" que corrige valores fora do limite e descarta endereços perigosos (frontend);
  #   - o schema da API, que recusa (400) o que a normalização aceitaria só por tolerância.
  # E a prova no navegador de que o efeito aparece, não bloqueia clique e vai para o site publicado.
  #
  # Onde está o código: frontend/compartilhado/recursos-3d/ (fragmentos-metalicos.ts, cena-3d.ts, passarela-3d.ts,
  # catalogo-de-particulas.ts), frontend/sites-gerados/componentes/efeitos-visuais/ (movimento-continuo-do-site.ts,
  # passarela, orbita), frontend/plataforma/editor/ferramentas/importar-particula.ts e
  # frontend/plataforma/editor/componentes-do-site/ (painéis), backend/compartilhado/documentos/schemas.ts (schema de fragmentos).
  #
  # Execução: os unitários rodam sem navegador. Os e2e de passarela (3d/vídeo/humana) só rodam em localhost (criam conta
  # descartável) e usam o Chromium com SwiftShader (WebGL por software). passarela-humana só roda se a variável
  # PRUMO_QA_VIDEO_REAL apontar para um vídeo licenciado local: na suíte normal ela é sempre pulada.

  Contexto:
    Dado a API de teste em memória e o código de confirmação fixo "123456"

  # ---------------------------------------------------------------------------
  # 1. Fragmentos metálicos e partículas: normalização de configuração
  # ---------------------------------------------------------------------------

  @unitario @frontend @CT-EFE-017 @CT-EFE-018
  Cenário: Site sem configuração tem fragmentos desligados, e valores absurdos são corrigidos
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: dado um site sem configuração, os fragmentos ficam desligados
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: dado valores fora do limite, a configuração é corrigida
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: o tamanho máximo nunca fica menor que o mínimo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: proteger conteúdo vem ligado por padrão
    # por quê: o efeito é opt-in (site antigo não ganha partículas) e um documento salvo com quantidade 9999 ou cor "url(x)" não pode travar o navegador do visitante: quantidade vai a 200, raio mínimo 40, força mínima 0, cor inválida volta ao padrão e comportamento desconhecido vira "repulsão". "Proteger conteúdo" (não prender cliques nem texto) liga sozinho.
    # origem: 0e65f04 feat(editor): fragmentos metálicos animados com repulsão magnética no fundo do site e das seções
    Dado a função normalizarFragmentos
    Quando recebe nada, valores fora do limite ou tamanhos invertidos
    Então devolve configuração desligada ou corrigida dentro dos limites

  @unitario @frontend @CT-EFE-019
  Cenário: O medidor de quadros reduz a animação só quando o aparelho realmente não acompanha
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: dado um aparelho que acompanha (16 ms por quadro), a animação nunca é reduzida
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: dado um quadro lento isolado, a animação não é reduzida
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: dado um aparelho que só entrega 3 quadros por segundo, a animação sobe de nível até parar
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: dado um aparelho médio (60 ms por quadro), a animação reduz mas continua rodando
    # por quê: quatro cenários de relógio simulado: 16 ms fica no nível 0; um quadro lento isolado não conta; 3 quadros/s sobe os níveis 1, 2 e 3 (parada); 60 ms fica no nível 1. Protege celulares fracos sem punir um soluço.
    # origem: 0e65f04 feat(editor): fragmentos metálicos animados com repulsão magnética no fundo do site e das seções
    Dado um medidor de quadros alimentado com tempos simulados
    Quando os quadros são rápidos, lentos isolados ou sempre lentos
    Então o nível de redução sobe só no caso persistente

  @unitario @frontend @CT-EFE-020
  Cenário: Forma, distribuição, rotação e reação do cursor só aceitam valores conhecidos
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: formas e distribuição opcionais preservam o formato original e rejeitam valores desconhecidos
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: a rotação tem padrão e não passa do intervalo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: catálogo ampliado aceita todas as formas e limita misturas válidas
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: novas reações do cursor são preservadas na normalização
    # por quê: site salvo antes das formas continua "metal"; forma inválida volta a "metal"; rotação limitada a 0-100; as 46 formas do catálogo são aceitas; mistura de formas remove duplicata e inexistente e limita a 12; as cinco reações (repulsão, atração, esticar, orbitar, nenhum) são preservadas. Prende o número exato 46.
    # origem: 24e3878 feat(editor): organiza aparencia e adiciona cursores e interacoes visuais
    Dado a função normalizarFragmentos
    Quando recebe formas, distribuições, rotações e comportamentos
    Então preserva o válido e substitui o inválido pelo padrão

  Cenário: A partícula de imagem só viaja como "data:" de imagem e dentro do tamanho
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: a partícula só viaja como data: de imagem, nunca endereço externo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: a partícula grande demais é descartada em vez de estourar o documento
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.test.mjs :: a escolha "imagem" continua escolhida mesmo antes de importar o arquivo
    # por quê: URL externa seria rastreador no site de terceiros; "javascript:" e "data:application/javascript" seriam execução; PNG acima de ~700 mil caracteres estoura o documento. A forma "imagem" é preservada mesmo sem arquivo (a interface não pode desmarcar a escolha).
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas
    Dado uma configuração com forma "imagem"
    Quando a imagem é externa, script, grande demais, ausente ou inválida
    Então a imagem é descartada e a forma continua "imagem"

  # ---------------------------------------------------------------------------
  # 2. Importação de partícula: segurança do SVG e do arquivo
  # ---------------------------------------------------------------------------

  @unitario @frontend @CT-EFE-021 @CT-EFE-022
  Esquema do Cenário: O portão do SVG recusa código, referência externa e entidades, e aceita desenho puro
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.test.mjs :: svg de desenho puro é aceito
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.test.mjs :: svg com <tipo> é recusado
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.test.mjs :: arquivo que não é svg cai como desenho inválido
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.test.mjs :: a referência interna (#id) continua permitida
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.test.mjs :: o editor oferece png, webp, svg e jpeg
    # por quê: um SVG é texto que o navegador executa. O teste lista 14 casos recusados (script, script com espaço, onload, onclick em filho, href externo, xlink externo, imagem embutida, foreignObject, iframe, doctype, entity, @import, url externo no CSS, "javascript:") com a mensagem "código ou referência externa". Um desenho puro e uma referência interna "url(#g)" passam. Protege a página de quem visita o site.
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas
    Dado a função bloqueioDoSvg
    Quando recebe <tipo>
    Então devolve a mensagem de recusa (ou nulo para desenho puro)

    Exemplos:
      | tipo |
      | script |
      | evento onload |
      | href externo |
      | foreignObject |
      | doctype com entity |
      | css com url externo |

  Cenário: A cena 3D tem padrão válido, limites de recurso e objetos que herdam da cena
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/cena-3d.test.mjs :: cena 3D possui padrão válido e limites de recursos
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/cena-3d.test.mjs :: objetos 3D herdam a cena e preservam apenas sobrescritas válidas
    # por quê: forma desconhecida vira cubo, cor "javascript:" vira o verde padrão, quantidade 100 vira 5, distância infinita vira 6; cada forma do catálogo é aceita; o componente novo é um tipo conhecido e não é "exemplo". Um objeto 3D herda forma e cor da cena e só guarda o que sobrescreve com valor válido (posição limitada a 4, escala mínima 0,2, no máximo 5 objetos).
    # origem: 00f7b5d feat(editor): estudio 3d e gamificacao com desafios (ampliado em 8fe9c49 feat(editor): amplia camadas editaveis e corrige paginas publicas)
    Dado a função normalizarCena3D
    Quando recebe forma, cor, quantidade e objetos inválidos
    Então devolve os padrões e os limites de recurso

  # ---------------------------------------------------------------------------
  # 5. Passarela 3D / vídeo / humana
  # ---------------------------------------------------------------------------

  @unitario @frontend @CT-EFE-023 @CT-EFE-024
  Cenário: A passarela limita modelos, endereços e arquivos GLB
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: passarela preserva configuração de movimento e limita modelos e dimensões
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: endereços GLB não permitem protocolos perigosos, rede privada explícita ou credenciais
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: GLB aceita estrutura autocontida e rejeita dados externos, tamanho e complexidade
    # por quê: o visitante baixa um modelo 3D escolhido pela dona. Máximo de 3 modelos, velocidade até 160, altura mínima 320, fundo inválido volta ao padrão; recusa javascript:, data:, //, http:, credenciais na URL, IP e localhost, porta fora do padrão; um GLB só vale se for autocontido (sem URI externa de textura ou buffer, até 500 mil vértices, até 2000 nós, tamanho dentro de LIMITE_GLB, cabeçalho de tamanho fiel).
    # origem: 59bed85 feat(g3): consolida passarela 3d, cache publico e testes
    Dado as funções normalizarPassarela, urlModelo3D e validarGlb
    Quando recebem endereços e arquivos perigosos ou grandes
    Então recusam ou limitam, e aceitam o arquivo autocontido

  @unitario @frontend @CT-EFE-025
  Cenário: O vídeo da passarela só aceita arquivo HTTPS público ou arquivo local com assinatura válida
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: video preserva trecho, recorte, escala e posicao na configuracao compartilhada
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: video aceita apenas arquivos HTTPS publicos e limita configuracao
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: importacao local limita tamanho e verifica assinatura do recipiente
    # por quê: protege contra vídeo de rede privada, blob:, data de tipo errado e arquivo disfarçado (webm declarado como mp4, bytes aleatórios, "text/html"). Trecho com fim antes do início é corrigido (fim = início + 0,1), tempo máximo 600, escala até 200 e posição limitada a ±50.
    # origem: 81a4590 feat(editor): entrega estudio imersivo de video e IA
    Dado as funções normalizarVideoPassarela, urlVideoPassarela e videoLocalValido
    Quando recebem endereços e arquivos de vídeo
    Então só passam os válidos e os limites são aplicados

  @unitario @frontend @CT-EFE-026
  Cenário: Recorte de fundo, refinamentos, camadas de texto e qualidade preservam só valores suportados
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: chroma key verde e azul preserva roupas e elimina fundo dominante
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: controles de refinamento sao limitados e preservados
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: profundidade e limitada e preservada ao normalizar
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: composicao preserva camadas de texto e limita sombra
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: modo IA preserva recorte e parametros sem alterar modos existentes
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: qualidade, enquadramento e tela cheia preservam somente valores suportados
    # por quê: o único teste que mexe em pixels: um pixel verde ou azul de fundo fica transparente (alfa 0) e uma roupa vermelha opaca e um cinza semitransparente não são tocados. Os demais fixam limites (intensidade 100, suavidade 0, profundidade 0-100, sombra 0-100) e a lista de valores aceitos (camada do texto "frente"/"atras", recorte "ia" ou "nenhum", qualidade "alta").
    # origem: 81a4590 feat(editor): entrega estudio imersivo de video e IA
    Dado a função recortarCorVideo e normalizarVideoPassarela
    Quando recebem pixels e valores fora dos limites
    Então apagam só o fundo e corrigem os campos

  @unitario @frontend @CT-EFE-027
  Cenário: Dupla editorial, pontos de produto e composição lateral têm limites e opções seguras
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: dupla editorial mantem videos independentes e pontos seguros
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: intro cinematografica preserva somente flags booleanas e a revelacao depende da entrada unica
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.test.mjs :: composição lateral é optativa e preservada na configuração
    # por quê: dois vídeos independentes; ponto de produto com link "javascript:" perde o link e posição vai ao intervalo 5-95; no máximo 6 pontos; flags só valem se forem booleanas verdadeiras (a string "true" é ignorada); "revelar marca no fim" só vale junto de "reproduzir uma vez".
    # origem: 6824d2f fix(vitrine): grade responsiva e composicao cinematografica lateral (base em 81a4590)
    Dado a função normalizarPassarela
    Quando recebe dois vídeos, pontos de produto e flags cinematográficas
    Então preserva só os valores seguros e o resultado é opcional

  Cenário: O contorno do líquido é medido linha a linha e ignora pontos soltos
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/contorno-do-liquido.test.mjs :: dado uma foto com líquido, mede as bordas esquerda e direita de cada linha
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/contorno-do-liquido.test.mjs :: dado uma foto sem líquido abaixo da linha pedida, devolve nulo
    # prova: tests/steps/unitario/frontend/sites-gerados/componentes/efeitos-visuais/contorno-do-liquido.test.mjs :: dado um degrau de largura, a média de 5 linhas suaviza a borda sem passar dos valores medidos
    # por quê: a cascata do modelo Açaí desce pelo contorno do copo; o contorno vem de pixels da foto. Foto sintética 600x400: a linha 150 mede [250,350]; a linha 250 mede [270,330] mesmo com um pontinho solto em x=10; sem líquido abaixo da linha 320 devolve nulo; no degrau a média de 5 linhas fica entre os dois valores.
    # origem: f9b6161 feat(editor): legenda, botão do cabeçalho, rodapé, nome curto do menu, faixa no pé da seção e medição do contorno da cascata
    Dado uma foto sintética com líquido
    Quando se mede o contorno
    Então as bordas por linha são as esperadas e pontos soltos não contam

  # (A cascata no navegador é provada em sites-gerados/modelos.feature, no teste "configured cascade uses the same renderer...".)

  # ---------------------------------------------------------------------------
  # 7. Avatar 3D do assistente: carga sob demanda
  # ---------------------------------------------------------------------------

  # ===== REVISÃO DE QUALIDADE =====
  # a) REDUNDÂNCIAS
  #   - Rejeição de imagem externa/"javascript:" e limite de 700 mil caracteres aparece em três lugares:
  #     fragmentos-metalicos.test.mjs (normalizador frontend, descarta), contrato-particulas.test.mjs (schema da API, responde 400)
  #     e particula-importada.spec.ts (tela, mensagem). Camadas diferentes, comportamento diferente (descartar x recusar x avisar):
  #     manter as três, mas o e2e de "svg com script" repete 1 dos 14 casos do unitário (só interessa a mensagem na tela).
  #   - passarela-video.spec.ts e passarela-humana.spec.ts percorrem o mesmo caminho (importar vídeo, recorte "ia",
  #     salvar, publicar, ver "data-segmentacao-ia=pronta" no público). Manter passarela-video (roda sempre) e deixar
  #     passarela-humana como medição opcional da máscara, que é o que só ela afirma; hoje ela nunca roda na suíte normal.
  #   - "catálogo ampliado filtra formas" (e2e) e "catálogo ampliado aceita todas as formas" (unitário) e o laço das 46 formas
  #     do contrato afirmam o mesmo número 46 em três camadas. Manter só o unitário de normalização como dono do número.
  # b) TESTES FRACOS OU ALEATÓRIOS
  #   - "a marca animada se forma, reage ao cursor e volta ao repouso": o nome promete o que a asserção não confere
  #     (compara só existência; capturas sem comparação; esperas de 3,5 s e 2,5 s). Falta afirmar que a impressão do canvas
  #     muda com o cursor perto e volta ao valor de repouso depois.
  #   - "o clique chega ao texto" só confere que o título continua visível; falta checar que o clique focou/selecionou o texto.
  #   - passarela-3d.spec.ts compara dois screenshots esperando diferença depois de 800 ms: pode reprovar em máquina lenta e é
  #     verde se qualquer pixel mudar (inclusive ruído).
  #   - passarela-video.spec.ts e passarela-3d.spec.ts pulam fora de localhost; passarela-humana pula sempre sem variável.
  #   - Blocos "cursor e reações" e "rastro" estão em fragmentos-metalicos.spec.ts mas testam cursor; "enquadramento da foto"
  #     está em particula-importada.spec.ts mas testa foto. Nome de arquivo mente sobre o assunto; mover quando for conveniente.
  #   - contorno-do-liquido.test.mjs terceiro teste só afirma intervalo, não o valor suavizado exato.
  # c) LACUNAS
  #   - Nenhum teste prova a medição real de FPS/redução do medidor num navegador (só o medidor com tempo simulado).
  #   - Sem teste visual de "fragmentos fogem do cursor": não existe asserção sobre a posição dos pedaços.
  #   - Orbita (sites-gerados/componentes/efeitos-visuais/orbita) e efeitos "fluido imersivo" só aparecem em testes de outros módulos.
  #   - Sem teste do avatar 3D em si (animação, falas); só do carregamento.
  #   - Sem teste de carga/desempenho com muitas partículas em celular real (só em desktop com WebGL por software).
  #   - Cena 3D: não há e2e que insira uma cena de formas simples (cubo, anel) e confira o canvas; só a passarela é exercida no navegador.

