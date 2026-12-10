# language: pt
@documentacao @integracao @integrada @efe @FEAT-EFE-02
Funcionalidade: Efeitos visuais do site (partículas, fragmentos metálicos, cena 3D, passarela, líquido, avatar)
  # Identificador: FEAT-EFE-02
  # Módulo: sites-gerados/componentes/efeitos-visuais
  # Tipo de teste: integracao · Camada: integrada
  # Objetivo: que o site pareça vivo sem virar um risco (arquivo malicioso, página lenta, texto bloqueado)
  # Cenários: 1 (identificados como CT-EFE-NNN; cada um lista em "# prova:" o teste que o executa)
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

  @integracao @backend @CT-EFE-016
  Cenário: O schema da API recusa partícula externa, tamanho excessivo e formas inválidas, nos dois escopos
    # prova: tests/steps/integracao/sites-gerados/componentes/efeitos-visuais/contrato-particulas.test.mjs :: contrato site: preserva configuração de imagem válida
    # prova: tests/steps/integracao/sites-gerados/componentes/efeitos-visuais/contrato-particulas.test.mjs :: contrato secao: rejeita URL externa e data de documento
    # prova: tests/steps/integracao/sites-gerados/componentes/efeitos-visuais/contrato-particulas.test.mjs :: contrato site: rejeita tamanho excessivo e rotação inválida
    # prova: tests/steps/integracao/sites-gerados/componentes/efeitos-visuais/contrato-particulas.test.mjs :: contrato site: aceita todas as formas e rejeita mistura inválida
    # por quê: a normalização do frontend é só cortesia: quem chama a API direto pode mandar qualquer coisa. Usa o schema real do Fastify para "aparencia.fragmentos" (site todo) e "estilo.fragmentos" (seção): devolve 200 igual ao enviado para PNG válido, aceita fragmentos antigos, recusa com 400 URL https, "data:text/html", "javascript:", SVG embutido, PNG com conteúdo HTML, imagem de mais de 700 mil caracteres, rotação -1 e 101, mistura com repetição ou com mais de 12 formas, e aceita as 46 formas uma a uma. São 10 testes gerados por dois laços (site e seção).
    # origem: 2e196b5 feat(editor): particulas personalizadas importadas (ampliado em 85dec14 feat(editor): amplia particulas e adiciona alinhamento em lote)
    Dado o schema registrado em "PortfolioDocument" montado numa rota de teste
    Quando recebe configurações válidas e inválidas, para site e para seção
    Então responde 200 com o corpo igual ou 400

  # ---------------------------------------------------------------------------
  # 3. Fragmentos, partículas e cursor no navegador
  # ---------------------------------------------------------------------------
