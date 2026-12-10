# language: pt
@documentacao @e2e @frontend @inc @FEAT-INC-01
Funcionalidade: Protótipo incorporado no site
  # Identificador: FEAT-INC-01
  # Módulo: sites-gerados/componentes/incorporar
  # Tipo de teste: e2e · Camada: frontend
  # Objetivo: abrir, dentro de um site da conta, uma página entregue pelo próprio serviço (o protótipo do primeiro cliente)
  # Cenários: 1 (identificados como CT-INC-NNN; cada um lista em "# prova:" o teste que o executa)
  Como cliente comercial em demonstração
  Quero abrir o protótipo dentro do meu site
  Para avaliar, publicar e testar antes de levar cada parte para os componentes do sistema

  @e2e @frontend @CT-INC-001
  Cenário: Site com o protótipo incorporado publica e roda como visitante
    # prova: tests/steps/e2e/frontend/sites-gerados/componentes/incorporar/prototipo-incorporado.spec.ts :: site com o protótipo incorporado: publica, abre como visitante e o protótipo roda dentro da página
    # por quê: garante que o componente "Protótipo incorporado" só aceita páginas do próprio serviço em /prototipos/ (um endereço de fora não aparece), ocupa a largura toda e o protótipo carrega de verdade dentro da página pública
    # origem: pedido do cliente: o protótipo precisa estar dentro da conta para servir de referência ao que será portado
    Dado uma conta nova que publicou um site com o protótipo incorporado e um endereço de fora
    Quando o visitante abre a página pública
    Então vê o protótipo v36 dentro de um quadro com mais de 900 px de largura
    E o endereço de fora não gera nenhum quadro
