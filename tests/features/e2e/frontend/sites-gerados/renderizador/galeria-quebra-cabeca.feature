# language: pt
@documentacao @e2e @frontend @gqc @FEAT-GQC-01
Funcionalidade: Galeria em formato quebra-cabeça
  # Identificador: FEAT-GQC-01
  # Módulo: sites-gerados/renderizador
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: qualquer site usa o efeito do mosaico com as próprias imagens (logo, clientes, fotos)
  # Cenários: 1 (identificado como CT-GQC-001; lista em "# prova:" o teste que o executa)
  Como dona de um site
  Quero escolher o efeito quebra-cabeça na galeria e enviar as minhas imagens
  Para ter na capa o mosaico animado sem depender de um site pronto

  @e2e @frontend @CT-GQC-001
  Cenário: O mosaico troca fotos de lugar no site publicado e fica parado no editor
    # prova: tests/steps/e2e/frontend/sites-gerados/renderizador/galeria-quebra-cabeca.spec.ts :: galeria em formato quebra-cabeça: imagens enviadas pela dona, mosaico no site publicado e fotos que trocam de lugar
    # por quê: o efeito antes só existia dentro de um protótipo; agora é um formato da Galeria, editável como qualquer foto
    # origem: pedido do cliente: outro usuário poderia selecionar esse efeito e colocar as imagens dele
    Dado uma galeria com seis imagens enviadas e o formato quebra-cabeça
    Quando um visitante abre o site publicado
    Então vê o mosaico e, em poucos segundos, as fotos trocam de lugar sem que nenhuma se perca
    E no editor o mosaico fica parado e cada foto tem o botão de trocar
