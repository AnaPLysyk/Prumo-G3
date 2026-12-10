# language: pt
@documentacao @unitario @frontend @mid @FEAT-MID-02
Funcionalidade: Endereço das fotos e vídeos da biblioteca
  # Identificador: FEAT-MID-02
  # Módulo: sites-gerados/midia
  # Tipo de teste: unitário · Camada: frontend
  # Objetivo: guardar no site só uma referência curta da mídia da conta e descobrir se é foto ou vídeo
  # Cenários: 3 (identificados como CT-MID-NNN; cada um lista em "# prova:" o teste que o executa)
  Como cliente comercial em demonstração
  Quero que as fotos e vídeos do site fiquem no banco e sejam trocados sem mexer no site
  Para trocar o arquivo em um lugar só e o site inteiro mostrar o novo

  @unitario @frontend @CT-MID-011
  Cenário: Referência de foto e de vídeo da biblioteca
    # prova: tests/steps/unitario/frontend/sites-gerados/midia/endereco-de-midia.test.mjs :: a referência de foto e de vídeo da biblioteca é curta, sem origem, e volta ao mesmo id
    # por quê: o documento do site precisa funcionar em qualquer ambiente, então guarda só /api/v1/midias/<id> e a marca de vídeo
    # origem: pedido do cliente: fotos e vídeos guardados no banco e trocáveis pelo painel
    Dado uma mídia da biblioteca
    Quando a referência é montada
    Então foto e vídeo têm endereço curto e o id volta igual

  @unitario @frontend @CT-MID-012
  Cenário: Só mídia da biblioteca ganha a origem da API
    # prova: tests/steps/unitario/frontend/sites-gerados/midia/endereco-de-midia.test.mjs :: só endereços da biblioteca ganham a origem da API; o resto fica como está
    # por quê: impede que endereço de terceiros ou forjado seja tratado como mídia da conta
    # origem: segurança do renderizador
    Dado endereços da biblioteca, de fora, forjados e data URI
    Quando a origem da API é aplicada
    Então só os da biblioteca mudam

  @unitario @frontend @CT-MID-013
  Cenário: Reconhece vídeo
    # prova: tests/steps/unitario/frontend/sites-gerados/midia/endereco-de-midia.test.mjs :: reconhece vídeo por marca da biblioteca, extensão ou data URI
    # por quê: o site desenha vídeo e foto de formas diferentes (play, ampliação)
    # origem: pedido do cliente: todos os vídeos visíveis ao clique
    Dado endereços de vídeo e de foto
    Quando o tipo é descoberto
    Então vídeo é reconhecido pela marca, extensão ou data URI
