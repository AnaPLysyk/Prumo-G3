# language: pt
@documentacao @e2e @frontend @mid @FEAT-MID-03
Funcionalidade: Fotos e vídeos enviados direto no painel de edição
  # Identificador: FEAT-MID-03
  # Módulo: plataforma/editor/midia
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: trocar foto e vídeo no próprio campo do componente, guardando no banco sem reduzir a qualidade, e abrir ampliados ao clique no site publicado
  # Cenários: 2 (identificados como CT-MID-014 e CT-MID-015; cada um lista em "# prova:" o teste que o executa)
  Como dono de um site
  Quero enviar fotos e vídeos no painel de edição do componente
  Para que o site publicado mostre mídia grande, nítida e que abre ao clique

  @e2e @frontend @CT-MID-014
  Cenário: Envio direto no campo da galeria e abertura ampliada no site publicado
    # prova: tests/steps/e2e/frontend/plataforma/editor/biblioteca-de-midia.spec.ts :: envia foto e vídeo direto no campo da galeria e, no site publicado, abrem ampliados ao clique
    # por quê: garante que não há janela de biblioteca à parte, que as mídias ficam no banco com o tamanho lido pelo servidor e que foto e vídeo abrem ampliados ao clique
    # origem: pedido do cliente: o painel de edição já é o lugar de trocar fotos, sem modal
    Dado uma conta nova com um elemento Galeria no site
    Quando a pessoa envia duas fotos e um vídeo no campo de imagens
    Então os três itens aparecem na galeria e as mídias ficam guardadas no banco
    E no site publicado a foto abre ampliada e o vídeo abre e toca ao clique

  @e2e @frontend @CT-MID-015
  Cenário: Site nativo da Gunzel com fotos e reels do banco
    # prova: tests/steps/e2e/frontend/plataforma/editor/biblioteca-de-midia.spec.ts :: site nativo da Gunzel: fotos e reels do banco abrem ao clique e os botões levam ao WhatsApp e ao mapa
    # por quê: confirma que o modelo nativo usa as mídias do banco, que equipe, cortes e reels aparecem e abrem, e que WhatsApp e mapa levam ao destino real da barbearia
    # origem: pedido do cliente: testar imagens, vídeos, botões de WhatsApp e endereço
    Dado uma conta com as fotos e os reels da Gunzel guardados no banco e o site nativo publicado
    Quando o visitante abre a página pública
    Então a equipe mostra as fotos, os cortes e os reels abrem ampliados e o vídeo toca
    E o botão de WhatsApp leva ao número da barbearia e o endereço leva ao mapa
