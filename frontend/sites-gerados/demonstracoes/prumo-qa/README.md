# Aplicativo demonstrativo público do Prumo QA

Snapshot dos 86 arquivos já publicados em https://prumo-qa-docs.onrender.com/demo-app/ em 05/12/2026. Somente o aplicativo demonstrativo, com a gravação e a ponte fictícias, foi importado; nenhum repositório, banco ou ambiente real do Prumo QA é usado.

Adaptações G3: protocolo de reprodução, busca por etapas e capítulos, velocidade, sinal de prontidão e login simulado opcional. O HTML original mantém a CSP restritiva, reforçada pelo servidor G3 com `sandbox allow-scripts allow-forms`, sem `allow-same-origin`, `connect-src 'none'` e `form-action 'none'`. Não adicionar chamadas reais de autenticação, permissões de hardware ou armazenamento compartilhado.

Os arquivos de terceiros e créditos originais são preservados. A demonstração no G3 usa 219 falas próprias em português brasileiro, organizadas em 16 capítulos. Cada fala tem legenda idêntica e gravação neural local em MP3, gerada com Piper e a voz Cadu (pt-BR). O player carrega somente o áudio da etapa atual e pode utilizar as vozes em português do navegador. As gravações anteriores não são usadas pelo novo roteiro.

Para regenerar as falas, utilize frontend/sites-gerados/demonstracoes/prumo-qa/gerar-narracao-demo.py com Python, piper-tts e lameenc, fornecendo a raiz do G3 e o modelo pt_BR-cadu-medium.onnx (com o JSON de configuração ao lado). Modelo: https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/pt/pt_BR/cadu/medium — dataset CC0 conforme MODEL_CARD. Rode node --test tests/steps/unitario/frontend/sites-gerados/demonstracoes/prumo-qa/narracao-demonstracao.test.mjs. Cada MP3 é identificado pelo hash FNV-1a do texto atualizado. Não há dependência de serviço externo durante a demonstração.
