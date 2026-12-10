# language: pt
@documentacao @e2e @frontend @efe @FEAT-EFE-01
Funcionalidade: Efeitos visuais do site (partículas, fragmentos metálicos, cena 3D, passarela, líquido, avatar)
  # Identificador: FEAT-EFE-01
  # Módulo: sites-gerados/componentes/efeitos-visuais
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: que o site pareça vivo sem virar um risco (arquivo malicioso, página lenta, texto bloqueado)
  # Cenários: 15 (identificados como CT-EFE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @e2e @frontend @CT-EFE-001 @CT-EFE-002
  Cenário: Ativar partículas em Aparência desenha um canvas decorativo que não bloqueia clique
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.spec.ts :: dado um site sem fragmentos, quando a pessoa ativa em Aparência, então a prévia desenha o campo
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.spec.ts :: dado fragmentos ativos, quando a pessoa clica no título, então o clique chega ao texto
    # por quê: o canvas só existe depois de ativado; tem pointer-events none e aria-hidden; algum pixel é realmente pintado; e clicar no título continua funcionando. A asserção do clique é fraca: confere só que o título continua visível.
    # origem: 0e65f04 feat(editor): fragmentos metálicos animados com repulsão magnética no fundo do site e das seções
    Dado um site G3 simples no editor, sem fragmentos
    Quando a pessoa marca "Ativar partículas e fragmentos"
    Então surge um canvas com aria-hidden e pointer-events none e algum pixel opaco
    E o clique no título atinge o texto

  @e2e @frontend @CT-EFE-003
  Cenário: A marca animada se forma e reage ao cursor
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.spec.ts :: dado um logotipo, a marca animada se forma, reage ao cursor e volta ao repouso
    # por quê: o título promete reação ao cursor, mas o teste só confere "data-animada=1", o botão "Reconstruir marca", um canvas com algum alfa >0 e salva capturas (marca-repulsao.png, marca-repouso.png) sem compará-las. Não há asserção de que os pedaços se afastaram nem de que voltaram.
    # origem: 0e65f04 feat(editor): fragmentos metálicos animados com repulsão magnética no fundo do site e das seções
    Dado um site publicado com uma marca animada feita de um logotipo desenhado na hora
    Quando o cursor se aproxima do centro e depois se afasta
    Então a marca existe e as capturas de tela são gravadas para conferência manual

  @e2e @frontend @CT-EFE-004
  Cenário: Cursor e reação das partículas persistem no documento e voltam depois da prévia
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.spec.ts :: cursor e reações visuais persistem no documento e na prévia
    # por quê: escolher "Mira" e "Diamante" muda data-cursor (mira usa cursor crosshair); as reações Atrair, Orbitar e Esticar ficam marcadas; ao ir para a prévia da publicação e voltar, "Esticar" continua marcado. (Cobre cursor, que é parente das partículas.)
    # origem: 24e3878 feat(editor): organiza aparencia e adiciona cursores e interacoes visuais
    Dado o editor com um site de teste
    Quando a pessoa escolhe cursor e reações e alterna prévia e edição
    Então data-cursor e o botão de reação escolhido são mantidos

  @e2e @frontend @CT-EFE-005
  Cenário: Rastro e cursor elástico são decorativos e respeitam movimento reduzido
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/fragmentos-metalicos.spec.ts :: rastro e cursor elástico são decorativos e respeitam movimento reduzido
    # por quê: acessibilidade: com "prefers-reduced-motion" o efeito some do DOM (0 elementos). Também exige 7 pontos no rastro, 1 no elástico, pointer-events none e transform "translate3d" depois de um movimento do mouse.
    # origem: 24e3878 feat(editor): organiza aparencia e adiciona cursores e interacoes visuais
    Dado o editor com cursor "Rastro"
    Quando o ponteiro se move e depois o movimento reduzido é ligado
    Então o efeito desaparece

  @e2e @frontend @CT-EFE-006
  Cenário: A imagem importada vira a partícula (o canvas desenha a cor dela)
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: a imagem importada é a partícula: o canvas desenha a cor dela
    # por quê: prova o caminho inteiro. O metal padrão é verde-água; um PNG vermelho gerado em memória só deixa pixels vermelhos no canvas se foi a imagem que foi desenhada (mais de 300 pixels). A amostra tem src "data:image/png" e o controle de rotação aparece.
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas
    Dado o editor com a forma "Imagem" escolhida
    Quando a pessoa importa um PNG vermelho
    Então o canvas passa a ter pixels vermelhos

  @e2e @frontend @CT-EFE-007
  Cenário: Imagem grande é reduzida mantendo a proporção
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: imagem grande é reduzida e mantém a proporção antes de entrar no site
    # por quê: evita guardar uma foto de vários MB no documento; exige largura até 256 px, proporção 3:1 mantida (2,8 a 3,2) e menos de 650 mil caracteres.
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas
    Dado uma imagem 3:1 muito larga
    Quando é importada
    Então a amostra tem até 256 px e continua 3:1

  @e2e @frontend @CT-EFE-008
  Cenário: SVG com script e arquivos inválidos são recusados e nada muda no site
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: svg com script é recusado e nada muda no site
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: arquivo corrompido ou grande demais é recusado antes de entrar no site
    # por quê: é o lado da tela do portão do SVG: aparece o alerta "código ou referência externa", "não foi possível ler" (arquivo corrompido), "grande demais" (4 MB checado antes de decodificar) e "PNG, WebP, JPEG ou SVG" (formato inválido); a amostra não aparece. Um SVG só de desenho é aceito e convertido em PNG (o site nunca guarda SVG).
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas
    Dado o campo "Importar imagem de partícula"
    Quando recebe SVG com script, arquivo corrompido, 4 MB ou formato inválido
    Então mostra o alerta correspondente e não cria amostra

  @e2e @frontend @CT-EFE-009
  Cenário: A partícula vai no documento ao salvar o rascunho, e funciona também no celular
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: a partícula vai no documento quando a pessoa salva o rascunho
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: no celular a partícula importada também desenha
    # por quê: intercepta o PUT do rascunho e exige forma "imagem", imagem "data:image/png", rotação 80 e ativo; no celular o canvas desenha a cor (mais de 60 pixels).
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas
    Dado uma partícula importada com rotação 80%
    Quando a pessoa salva o rascunho e quando se usa a tela de celular
    Então o corpo do PUT leva a partícula e o canvas continua desenhando

  @e2e @frontend @CT-EFE-010
  Cenário: O catálogo ampliado filtra, mistura formas e guarda a escolha
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: catálogo ampliado filtra formas, mistura categorias e guarda a configuração
    # por quê: 46 botões de forma, filtro por categoria "Natureza" e busca "folha" leva a 1; misturar folha, pizza e triângulo é gravado como ['folha','pizza','triangulo'] no rascunho.
    # origem: 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote
    Dado o painel de partículas com o catálogo completo
    Quando a pessoa filtra e mistura três formas
    Então o rascunho salvo traz as três, na ordem escolhida

  @e2e @frontend @CT-EFE-011
  Cenário: Imagem do projeto vira pequenos recortes decorativos
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: imagem incorporada ao projeto pode virar pequenos recortes decorativos
    # por quê: opção "recorte da imagem": a imagem já usada no site vira partículas pequenas (pixels vermelhos presentes) e grava recorteImagem=true com forma "imagem".
    # origem: 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote
    Dado um site com uma imagem incorporada
    Quando a pessoa usa a imagem como partícula recortada
    Então o canvas desenha os recortes e o rascunho guarda recorteImagem

  Cenário: Enquadramento da foto (zoom, foco e giro) é guardado e aparece na prévia pública
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/particula-importada.spec.ts :: enquadramento da foto preserva o arquivo e aparece também na prévia pública
    # por quê: este teste está no arquivo de partículas por história de commit, mas prova o recurso de enquadrar uma foto: object-position "25% 50%", giro de 90 graus, zoomImagem 160 gravados e a imagem original intacta. (Fora do assunto "partícula": ver revisão.)
    # origem: 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote
    Dado um componente de imagem
    Quando a pessoa ajusta encaixe, giro, zoom e foco
    Então o documento guarda os ajustes e a prévia pública os aplica

  # ---------------------------------------------------------------------------
  # 4. Cena 3D
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-EFE-012 @CT-EFE-013
  Cenário: Passarela nativa com GLB animado: editor, publicação, movimento, celular e telemetria
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/passarela-3d.spec.ts :: passarela nativa: editor, GLB animado, publicação, movimento, mobile e telemetria
    # por quê: prova o fluxo todo com um GLB gerado em memória (sem CDN): inserir "Cena 3D", escolher "passarela", carregar 1 e 2 modelos animados, salvar (a API devolve o primeiro modelo escolhido) e publicar, abrir o site público, ver o canvas mudar entre duas capturas (se mexe), pausar/retomar o desfile, a telemetria "cena_interacao" chegar a /me/desempenho, 390 px sem rolagem lateral e, com movimento reduzido, sem botão de desfile. Usa Chromium próprio com SwiftShader. Pula fora do localhost.
    # origem: 59bed85 feat(g3): consolida passarela 3d, cache publico e testes
    Dado uma conta descartável com um site em branco e um GLB falso servido pelo navegador
    Quando a pessoa insere a cena 3D, escolhe passarela e usa o acervo, e depois publica
    Então o site público anima os dois modelos, responde ao botão de pausa e registra a interação

  @e2e @frontend @CT-EFE-014
  Cenário: Vitrine de vídeo: importação, chroma key, texto atrás, publicação, celular, IA e dupla editorial
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/passarela-video.spec.ts :: vitrine de video: importacao, chroma key, publicacao e mobile
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/passarela-video-fixture.webm :: (arquivo de apoio, não é teste) WebM mínimo usado como fixture de importação
    # por quê: importa um WebM mínimo, recorta fundo verde e confere nos pixels que o canto está transparente e o centro opaco ([0,255]) tanto no editor quanto no público em 390 px; texto "atrás" visível; movimento reduzido sem botão de vídeo; troca para recorte "ia" e espera "data-segmentacao-ia=pronta"; adiciona ponto de produto com link e segundo modelo grande (acima de 512 KiB) e confere que o público mostra 2 vídeos e o link do produto. É um teste único de quase 90 linhas: uma falha esconde as demais.
    # origem: 81a4590 feat(editor): entrega estudio imersivo de video e IA
    Dado uma conta descartável e o vídeo de teste de 1 s
    Quando a pessoa importa, recorta, publica e depois adiciona IA, ponto e segundo vídeo
    Então o público reproduz o recorte e mostra os dois vídeos e o link

  Cenário: Vídeo humano real: a máscara de IA preserva a pessoa e remove o fundo (só com arquivo licenciado local)
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/passarela-humana.spec.ts :: video humano real: recorte local, IA e publicacao
    # por quê: o vídeo de fixture não tem pessoa, então não prova a qualidade da IA. Este teste mede a máscara de um vídeo humano real (mais de 1,5% de pixels opacos e mais de 15% transparentes) no editor e no público (390 px). Pula sempre que PRUMO_QA_VIDEO_REAL não existe, que é o caso de qualquer máquina sem o arquivo licenciado: não protege a suíte normal.
    # origem: 81a4590 feat(editor): entrega estudio imersivo de video e IA
    Dado um vídeo licenciado indicado por PRUMO_QA_VIDEO_REAL
    Quando a pessoa usa recorte "ia" e publica
    Então a máscara tem opacos e transparentes nas faixas esperadas, no editor e no público

  # ---------------------------------------------------------------------------
  # 6. Líquido da cascata
  # ---------------------------------------------------------------------------

  @e2e @frontend @CT-EFE-015
  Esquema do Cenário: Site comum não baixa o motor 3D; o avatar 3D só carrega seus scripts quando é usado
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/performance-avatar.spec.ts :: site comum nao baixa motor de avatares
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/efeitos-visuais/performance-avatar.spec.ts :: avatar 3D carrega scripts somente quando necessario
    # por quê: three.js e robos-3d-prumo.js são pesados. Intercepta /api/v1/sites/ana com um site em branco: sem avatar, nenhuma requisição desses arquivos; com avatar 3D, exatamente dois scripts diferentes são pedidos e window.PrumoRobos existe. Protege o carregamento de quem nunca usa avatar.
    # origem: cf05465 perf(publico): otimiza cache HTML e carregamento dos avatares
    Dado o site da Ana simulado com <avatar>
    Quando um visitante abre o site
    Então os scripts 3D são pedidos: <scripts>

    Exemplos:
      | avatar | scripts |
      | nenhum | 0 |
      | 3D | 2 |
