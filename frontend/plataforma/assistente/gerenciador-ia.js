/* ===== v163 — gerenciador de IA e editor visual expandido ===== */
(() => {
  if (window.__portfolioAssistantManagerV163) return;
  window.__portfolioAssistantManagerV163 = true;

  const $ = (id) => document.getElementById(id);
  const manager = $('assistantManagerV163');
  if (!manager) return;

  const overlay = $('aiFlowOverlayV163');
  const board = $('aiFlowBoardV163');
  const svg = $('aiFlowLinesV163');
  const canvas = $('aiFlowCanvasV163');
  const blockTypes = ['pergunta', 'resposta', 'condicao', 'ligacao'];
  const blockLabels = {pergunta:'Pergunta', resposta:'Resposta', condicao:'Condição', ligacao:'Ligação'};
  const svgNs = 'http://www.w3.org/2000/svg';
  const avatarPadrao = '/portfolio-social.png';
  const testRecent = {blockId:'', flowId:''};

  let revision = 1;
  let publicadoEm = '';
  let draft = emptyDraft();
  let loaded = false;
  let loading = null;
  let activeFlowId = '';
  let selectedBlockId = '';
  let pendingConnection = null;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let dirty = false;
  let writeQueue = Promise.resolve();
  let idCounter = 0;
  let suppressClickUntil = 0;
  let previousBodyOverflow = '';
  let testBusy = false;

  function emptyDraft() {
    return {identity:{}, contexts:[], flows:[], testCases:[], enabled:true, usePortfolioKnowledge:true};
  }

  function uid(prefix) {
    idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
  }

  function token() {
    return sessionStorage.getItem('portfolio_session_ref') || sessionStorage.getItem('portfolio_access_token');
  }

  function lines(value) {
    if (Array.isArray(value)) return value.map(item => String(item || '').trim()).filter(Boolean);
    return String(value || '').split('\n').map(item => item.trim()).filter(Boolean);
  }

  function finiteNumber(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function normalizeBlock(block, index) {
    const source = block && typeof block === 'object' ? block : {};
    const rawType = String(source.type || '').toLowerCase();
    const type = blockTypes.includes(rawType) ? rawType : 'resposta';
    return {
      ...source,
      id: String(source.id || uid('bloco')),
      type,
      title: String(source.title || blockLabels[type]),
      content: String(source.content || ''),
      x: finiteNumber(source.x, 70 + index * 34),
      y: finiteNumber(source.y, 90 + index * 30),
      questions: lines(source.questions),
      minMatch: finiteNumber(source.minMatch, 70),
    };
  }

  function normalizeFlow(flow, index) {
    const source = flow && typeof flow === 'object' ? flow : {};
    const blocks = (Array.isArray(source.blocks) ? source.blocks : []).map(normalizeBlock);
    const blockIds = new Set(blocks.map(block => block.id));
    const connections = (Array.isArray(source.connections) ? source.connections : []).map(connection => {
      const item = connection && typeof connection === 'object' ? connection : {};
      const condition = String(item.condition || '').toLowerCase();
      const normalized = {
        ...item,
        id: String(item.id || uid('conexao')),
        from: String(item.from || ''),
        to: String(item.to || ''),
      };
      if (condition === 'sim' || condition === 'nao') normalized.condition = condition;
      else delete normalized.condition;
      if (!blockIds.has(normalized.from) || !blockIds.has(normalized.to)) return normalized;
      const from = blocks.find(block => block.id === normalized.from);
      if (from?.type !== 'condicao') delete normalized.condition;
      return normalized;
    });
    return {
      ...source,
      id: String(source.id || uid('fluxo')),
      name: String(source.name || `Fluxo ${index + 1}`),
      enabled: source.enabled !== false,
      blocks,
      connections,
    };
  }

  function normalizeDraft(value) {
    const source = value?.rascunho || value || {};
    return {
      identity: source.identity && typeof source.identity === 'object' ? source.identity : {},
      contexts: Array.isArray(source.contexts) ? source.contexts : [],
      flows: (Array.isArray(source.flows) ? source.flows : []).map(normalizeFlow),
      testCases: Array.isArray(source.testCases) ? source.testCases : [],
      enabled: source.enabled !== false,
      usePortfolioKnowledge: source.usePortfolioKnowledge !== false,
    };
  }

  async function apiRequest(path, options = {}) {
    const auth = token();
    if (!auth) throw new Error('Sessão expirada. Entre novamente no editor.');
    const response = await fetch(window.__portfolioApiEndpoint(path), {
      method: options.method || 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {'Content-Type':'application/json', ...window.__portfolioAuthHeaders(auth)},
      ...(options.body ? {body:JSON.stringify(options.body)} : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || 'Não foi possível concluir a operação.');
    return result;
  }

  function applyRevision(result) {
    if (result?.conteudo) window.__portfolioCurrent = result;
    const next = Number(result?.revisao);
    if (Number.isFinite(next)) revision = next;
    else revision += 1;
    if (result?.publicadoEm !== undefined) publicadoEm = result.publicadoEm || '';
    // Dentro do editor novo (iframe), avisa a página-mãe: sem isso o editor acusaria conflito de revisão ao voltar para Conteúdo.
    if (result?.conteudo && Number.isFinite(next) && window.parent !== window) {
      window.parent.postMessage({tipo:'assistente-salvo', revisao:next, conteudo:result.conteudo, alteracoesNaoPublicadas:result.alteracoesNaoPublicadas}, window.location.origin);
    }
  }

  function assistantPayload() {
    return {
      revisaoEsperada: revision,
      identidade: draft.identity,
      conhecimentos: draft.contexts,
      fluxos: draft.flows,
      testes: draft.testCases,
      enabled: draft.enabled,
      usePortfolioKnowledge: draft.usePortfolioKnowledge,
    };
  }

  function showStatus(message, isError = true) {
    const target = !overlay?.hidden ? $('aiEditorStatusV163') : $('aiManagerStatusV163');
    if (!target) return;
    target.textContent = message || '';
    target.dataset.state = isError ? 'error' : 'success';
    // Aviso em balão: some sozinho (sucesso em 4 s, erro em 8 s) e só o último aviso conta.
    window.clearTimeout(target._temporizadorDoAviso);
    if (message) target._temporizadorDoAviso = window.setTimeout(() => { target.textContent = ''; }, isError ? 8000 : 4000);
  }

  async function ensureLoaded() {
    if (loaded) return;
    if (loading) return loading;
    loading = (async () => {
      if (!token()) {
        loaded = true;
        renderManager();
        showStatus('Entre no editor para carregar e salvar os fluxos.');
        return;
      }
      try {
        const result = await apiRequest('/me/assistant');
        draft = normalizeDraft(result);
        applyRevision(result);
        publicadoEm = result.publicadoEm || '';
        loaded = true;
        renderManager();
        showStatus(publicadoEm ? `Publicado em ${new Date(publicadoEm).toLocaleString('pt-BR')}.` : 'Rascunho carregado. Ainda não publicado.', false);
      } catch (error) {
        showStatus(error.message);
        throw error;
      } finally {
        loading = null;
      }
    })();
    return loading;
  }

  function validateFlows() {
    const errors = [];
    const flowIds = new Set();
    const flowsById = new Map(draft.flows.map(flow => [flow.id, flow]));
    const graph = new Map();
    const blockOwners = new Set();
    const connectionIds = new Set();

    draft.flows.forEach((flow, flowIndex) => {
      const flowName = flow.name || `Fluxo ${flowIndex + 1}`;
      if (!flow.id || flowIds.has(flow.id)) errors.push(`O fluxo "${flowName}" precisa de um ID único.`);
      flowIds.add(flow.id);

      const blocks = new Map();
      flow.blocks.forEach(block => {
        const label = block.title || blockLabels[block.type] || 'Bloco';
        if (!block.id || blockOwners.has(block.id)) errors.push(`O bloco "${label}" precisa de um ID único.`);
        blockOwners.add(block.id);
        blocks.set(block.id, block);
        graph.set(block.id, []);
        if (!blockTypes.includes(block.type)) errors.push(`O bloco "${label}" usa um tipo não suportado.`);
        if (!Number.isFinite(block.x) || !Number.isFinite(block.y)) errors.push(`O bloco "${label}" precisa de uma posição válida.`);
        if (!Number.isFinite(block.minMatch) || block.minMatch < 0 || block.minMatch > 100) {
          errors.push(`A correspondência mínima de "${label}" deve ficar entre 0 e 100%.`);
        }
        if (block.type === 'ligacao') {
          const target = String(block.targetFlowId || '').trim();
          if (!target) errors.push(`A ligação "${label}" precisa selecionar um fluxo destino.`);
          else if (!draft.flows.some(item => item.id === target)) errors.push(`A ligação "${label}" aponta para um fluxo inexistente.`);
        }
      });

      const outgoing = new Map();
      const incoming = new Map();
      flow.connections.forEach(connection => {
        if (!connection.id || connectionIds.has(connection.id)) errors.push(`A conexão de "${flowName}" precisa de um ID único.`);
        connectionIds.add(connection.id);
        const from = blocks.get(connection.from);
        const to = blocks.get(connection.to);
        if (!from || !to) {
          errors.push(`A conexão ${connection.id || 'sem ID'} de "${flowName}" aponta para um bloco inexistente.`);
          return;
        }
        if (connection.from === connection.to) errors.push(`O bloco "${from.title}" não pode se conectar a si mesmo.`);
        if (from.type === 'condicao') {
          if (connection.condition !== 'sim' && connection.condition !== 'nao') {
            errors.push(`A conexão de "${from.title}" precisa identificar o ramo Sim ou Não.`);
          }
        } else if (connection.condition) {
          errors.push(`Somente condições podem usar os ramos Sim e Não: "${from.title}".`);
        }
        if (!outgoing.has(from.id)) outgoing.set(from.id, []);
        outgoing.get(from.id).push(connection);
        graph.get(from.id)?.push(connection.to);
        if (!incoming.has(to.id)) incoming.set(to.id, []);
        incoming.get(to.id).push(connection);
      });

      flow.blocks.forEach(block => {
        const connections = outgoing.get(block.id) || [];
        if (block.type === 'condicao') {
          const branches = new Set(connections.map(item => item.condition));
          if (connections.length > 2 || branches.size !== connections.length) {
            errors.push(`A condição "${block.title}" só pode ter uma conexão Sim e uma Não.`);
          }
          if (flow.enabled && (!branches.has('sim') || !branches.has('nao'))) {
            errors.push(`A condição ativa "${block.title}" precisa das conexões Sim e Não.`);
          }
        } else if (connections.length > 1) {
          errors.push(`O bloco "${block.title}" só pode ter uma conexão de saída.`);
        }
      });
    });

    draft.flows.forEach(flow => {
      flow.blocks.forEach(block => {
        if (block.type !== 'ligacao') return;
        const target = flowsById.get(block.targetFlowId);
        const entry = target?.blocks.find(item => item.type === 'pergunta') || target?.blocks[0];
        if (entry) graph.get(block.id)?.push(entry.id);
      });
    });

    const visiting = new Set();
    const visited = new Set();
    const hasCycle = (id) => {
      if (visiting.has(id)) return true;
      if (visited.has(id)) return false;
      visiting.add(id);
      if ((graph.get(id) || []).some(hasCycle)) return true;
      visiting.delete(id);
      visited.add(id);
      return false;
    };
    if ([...graph.keys()].some(hasCycle)) {
      errors.push('O conjunto de fluxos contém um ciclo de conexões ou ligações.');
    }
    return [...new Set(errors)];
  }

  function assertValid() {
    const errors = validateFlows();
    if (errors.length) throw new Error(`Revise o fluxo antes de salvar:\n${errors.join('\n')}`);
  }

  function renderValidation() {
    const target = $('aiEditorValidationV163');
    if (!target) return;
    const errors = validateFlows();
    target.textContent = errors.length ? errors.join('\n') : 'Estrutura válida.';
    target.dataset.estado = errors.length ? 'erro' : 'ok';
  }

  function queuePersist(validate = false, successMessage = 'Rascunho salvo. Visitantes ainda veem a versão publicada.') {
    const task = writeQueue.catch(() => {}).then(async () => {
      if (validate) assertValid();
      showStatus('Salvando rascunho...', false);
      const result = await apiRequest('/me/assistant', {method:'PUT', body:assistantPayload()});
      applyRevision(result);
      dirty = false;
      renderManager();
      showStatus(successMessage, false);
      return result;
    });
    writeQueue = task.catch(() => {});
    void task.catch(error => showStatus(error.message));
    return task;
  }

  function saveDraftNow(message) {
    return queuePersist(true, message);
  }

  function publishDraft() {
    const task = writeQueue.catch(() => {}).then(async () => {
      assertValid();
      showStatus('Salvando e publicando...', false);
      const saved = await apiRequest('/me/assistant', {method:'PUT', body:assistantPayload()});
      applyRevision(saved);
      const result = await apiRequest('/me/assistant/publish', {
        method:'POST', body:{revisaoEsperada:revision},
      });
      applyRevision(result);
      dirty = false;
      renderManager();
      showStatus('Assistente publicado para os visitantes.', false);
      notifyPublicAssistant();
      return result;
    });
    writeQueue = task.catch(() => {});
    void task.catch(error => showStatus(error.message));
    return task;
  }

  function renderManager() {
    const enabled = $('aiEnabledV163');
    // "Ativada" vale só quando o assistente está ligado E aparece no site (identity.visible).
    if (enabled) enabled.checked = draft.enabled && draft.identity?.visible !== false;
    if (enabled) {
      // Ícone de ligar/desligar ao lado de Publicar: a dica diz o estado e o que o clique faz.
      const dica = enabled.checked ? 'Assistente ativado em todo o portfólio. Clique para desativar.' : 'Assistente desativado. Clique para ativar em todo o portfólio.';
      enabled.setAttribute('aria-label', 'Assistente no portfólio'); // nome fixo: o estado vem do próprio interruptor
      $('aiEnabledLabelV163')?.setAttribute('title', dica);
    }
    renderIdentity();
    renderFlows();
  }

  // Aparência do assistente: ícone (imagem, GIF ou vídeo), nome, personalidade, boas-vindas e posição.
  const MAX_ICON_BYTES = 2 * 1024 * 1024;

  function indiceDoRobo3d(url) {
    const resultado = /^prumo-3d:(\d+)$/.exec(String(url || ''));
    return resultado ? Number(resultado[1]) : null;
  }

  function montarRobo3d(host, indice, areaOlhar = host) {
    if (!host || host.dataset.roboPronto === 'true') return true;
    const criado = window.PrumoRobos?.criar?.(host, indice, 'lista', areaOlhar);
    if (!criado) return false;
    host.dataset.roboPronto = 'true';
    return true;
  }

  function renderRobosDaGaleria() {
    document.querySelectorAll('[data-robo-3d]').forEach(host => {
      montarRobo3d(host, Number(host.dataset.robo3d || 0), host.closest('button') || host);
    });
  }

  // Carrossel de personagens: um slide grande por opção da galeria. As miniaturas continuam sendo a lista de verdade
  // (escolher = clicar na miniatura); o carrossel só mostra cada personagem em movimento.
  let carrosselIndice = 0;
  let carrosselMontado = false;
  let carrosselUrlSincronizada = '';
  // Pausa enquanto o mouse OU o foco estiverem no bloco (são controlados separados: o botão "Usar" desabilitado perde o foco
  // mas o mouse continua em cima).
  let carrosselComMouse = false;
  let carrosselComFoco = false;

  const opcoesDaGaleria = () => [...document.querySelectorAll('.ai-avatar-options-v163 [data-avatar-url]')];

  function mostrarSlideDoCarrossel(indice) {
    const opcoes = opcoesDaGaleria();
    const trilho = $('aiCarrosselTrilhoV163');
    if (!trilho || !opcoes.length) return;
    carrosselIndice = (indice + opcoes.length) % opcoes.length;
    trilho.style.transform = `translateX(-${carrosselIndice * 100}%)`;
    [...trilho.children].forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== carrosselIndice)));
    const opcao = opcoes[carrosselIndice];
    const nome = opcao.querySelector('small')?.textContent || '';
    const emUso = opcao.getAttribute('aria-pressed') === 'true';
    // Na tela só aparece "5 de 13"; o nome fica no atributo (para os testes) e no rótulo do botão (para leitores de tela).
    const posicao = $('aiCarrosselNomeV163');
    posicao.textContent = `${carrosselIndice + 1} de ${opcoes.length}`;
    posicao.dataset.personagem = nome;
    const usar = $('aiCarrosselUsarV163');
    usar.textContent = emUso ? 'Em uso' : 'Usar este personagem';
    usar.disabled = emUso;
    usar.setAttribute('aria-label', emUso ? `${nome} já é o personagem em uso` : `Usar ${nome}`);
  }

  function montarCarrossel() {
    const trilho = $('aiCarrosselTrilhoV163');
    const opcoes = opcoesDaGaleria();
    if (carrosselMontado || !trilho || !opcoes.length) return;
    carrosselMontado = true;
    opcoes.forEach(opcao => {
      const slide = document.createElement('div');
      slide.className = 'ai-carrossel-slide-v163';
      const figura = document.createElement('span');
      figura.className = 'ai-carrossel-figura-v163';
      const url = opcao.dataset.avatarUrl;
      const indice3d = indiceDoRobo3d(url);
      // Robô 3D no modo "perfil": desenho em ritmo cheio e olhar que segue o mouse dentro do slide.
      if (indice3d === null || !window.PrumoRobos?.criar?.(figura, indice3d, 'perfil', slide)) renderAvatar(figura, url, slide);
      slide.appendChild(figura);
      trilho.appendChild(slide);
    });
    $('aiCarrosselAnteriorV163').addEventListener('click', () => mostrarSlideDoCarrossel(carrosselIndice - 1));
    $('aiCarrosselProximoV163').addEventListener('click', () => mostrarSlideDoCarrossel(carrosselIndice + 1));
    $('aiCarrosselUsarV163').addEventListener('click', () => opcoesDaGaleria()[carrosselIndice]?.click());
    // Pausa com o mouse ou o foco em qualquer parte do bloco (slide, setas e botão "Usar"), para o slide não trocar na hora do clique.
    const carrossel = trilho.closest('.ai-avatar-group-v163') || trilho.closest('.ai-carrossel-v163');
    carrossel.addEventListener('pointerenter', () => { carrosselComMouse = true; });
    carrossel.addEventListener('pointerleave', () => { carrosselComMouse = false; });
    carrossel.addEventListener('focusin', () => { carrosselComFoco = true; });
    carrossel.addEventListener('focusout', event => { carrosselComFoco = carrossel.contains(event.relatedTarget); });
    // Passa sozinho a cada 4 s, só enquanto está na tela e a pessoa não está com o mouse ou o foco nele.
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      window.setInterval(() => {
        if (!carrosselComMouse && !carrosselComFoco && !document.hidden && carrossel.offsetParent) mostrarSlideDoCarrossel(carrosselIndice + 1);
      }, 4000);
    }
  }

  // Ao escolher um personagem (ou abrir a tela), o carrossel vai até ele; outras edições não mexem no slide.
  function sincronizarCarrossel(url) {
    montarCarrossel();
    if (!carrosselMontado) return;
    if (url !== carrosselUrlSincronizada) {
      carrosselUrlSincronizada = url;
      const indice = opcoesDaGaleria().findIndex(opcao => opcao.dataset.avatarUrl === url);
      if (indice >= 0) carrosselIndice = indice;
    }
    mostrarSlideDoCarrossel(carrosselIndice);
  }

  function renderAvatar(host, url, areaOlhar = host) {
    if (!host) return;
    host.replaceChildren();
    const indice3d = indiceDoRobo3d(url);
    if (indice3d !== null) {
      const robo = document.createElement('span');
      robo.className = 'ai-robo-3d-v163';
      host.appendChild(robo);
      if (!montarRobo3d(robo, indice3d, areaOlhar)) {
        const fallback = document.createElement('img'); fallback.src = avatarPadrao; fallback.alt = '';
        host.replaceChildren(fallback);
      }
      return;
    }
    if (url === 'prumo-orbita') {
      const orbita = document.createElement('span'); orbita.className = 'prumo-orbita-v163';
      const imagem = document.createElement('img'); imagem.src = '/sites-gerados/componentes/assistente-do-site/prumo-orquestrador.png'; imagem.alt = '';
      const orbitas = window.PrumoOrbitas?.criar?.();
      if (orbitas) orbita.appendChild(document.importNode(orbitas, true));
      orbita.appendChild(imagem); host.appendChild(orbita); return;
    }
    const isVideo = /^data:video\//.test(url) || /\.(mp4|webm)(\?|$)/i.test(url);
    const media = document.createElement(isVideo ? 'video' : 'img');
    media.src = url;
    if (isVideo) Object.assign(media, {muted:true, loop:true, autoplay:true, playsInline:true});
    else media.alt = '';
    host.appendChild(media);
  }

  function renderIdentity() {
    const identity = draft.identity || {};
    const set = (id, value) => { const node = $(id); if (node && document.activeElement !== node) node.value = value; };
    set('aiNameV163', identity.name || '');
    set('aiWelcomeV163', identity.welcomeMessage || '');
    const preview = $('aiIconPreviewV163');
    if (!preview) return;
    const url = identity.avatarUrl || avatarPadrao;
    preview.classList.toggle('is-3d', indiceDoRobo3d(url) !== null);
    renderAvatar(preview, url, preview);
    renderRobosDaGaleria();
    document.querySelectorAll('[data-avatar-url]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.avatarUrl === url));
    });
    sincronizarCarrossel(url);
  }

  function changeIdentity(changes, message) {
    draft.identity = {
      name:'Assistente do portfólio', avatarUrl:'', welcomeMessage:'Olá! Como posso ajudar?', tone:'profissional',
      suggestions:[], unknownMessage:'Não encontrei essa informação.', visible:true,
      ...draft.identity, ...changes,
    };
    dirty = true;
    renderManager();
    void queuePersist(false, message).catch(() => {});
  }

  function readIconFile(file) {
    if (!file) return;
    if (file.size > MAX_ICON_BYTES) { showStatus('O ícone precisa ter até 2 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => changeIdentity({avatarUrl:String(reader.result)}, 'Ícone do assistente salvo.');
    reader.onerror = () => showStatus('Não foi possível ler o arquivo do ícone.');
    reader.readAsDataURL(file);
  }

  async function gerarConversasDoPortfolio() {
    await ensureLoaded();
    if (dirty) await saveDraftNow('Rascunho salvo antes de criar as conversas.');
    showStatus('Criando conversas com os dados do portfólio...', false);
    const result = await apiRequest('/me/assistant/gerar-fluxos', {
      method:'POST', body:{revisaoEsperada:revision},
    });
    draft = normalizeDraft(result);
    applyRevision(result);
    renderManager();
    const quantidade = Number(result.adicionados || 0);
    showStatus(
      quantidade
        ? `${quantidade} nova${quantidade === 1 ? '' : 's'} conversa${quantidade === 1 ? '' : 's'} criada${quantidade === 1 ? '' : 's'}. Revise e publique.`
        : 'As conversas do portfólio já estão atualizadas.',
      false,
    );
  }

  let paginaFluxos = 0;
  let capacidadeFluxos = 8;
  function atualizarCapacidadeFluxos() {
    const list = $('aiFlowListV163');
    if (!list || list.clientHeight <= 0) return;
    const capacidade = Math.max(1, Math.floor(list.clientHeight / 36));
    if (capacidade === capacidadeFluxos) return;
    const primeiraLinha = paginaFluxos * capacidadeFluxos;
    capacidadeFluxos = capacidade;
    paginaFluxos = Math.floor(primeiraLinha / capacidadeFluxos);
    renderFlows();
  }

  function renderFlows() {
    const list = $('aiFlowListV163');
    if (!list) return;
    list.replaceChildren();
    const query = String($('aiFlowSearchV163')?.value || '').trim().toLocaleLowerCase('pt-BR');
    const flows = draft.flows.filter(flow => !query || String(flow.name || '').toLocaleLowerCase('pt-BR').includes(query));
    const paginas = Math.max(1, Math.ceil(flows.length / capacidadeFluxos));
    paginaFluxos = Math.max(0, Math.min(paginaFluxos, paginas - 1));
    const inicio = paginaFluxos * capacidadeFluxos;
    const fim = Math.min(inicio + capacidadeFluxos, flows.length);
    $('aiFlowRangeV163').textContent = flows.length ? `${inicio + 1}–${fim} de ${flows.length}` : '0 fluxos';
    $('aiFlowPageV163').textContent = `${paginaFluxos + 1}/${paginas}`;
    $('aiFlowPrevV163').disabled = paginaFluxos === 0;
    $('aiFlowNextV163').disabled = paginaFluxos >= paginas - 1;
    if (!flows.length) {
      const empty = document.createElement('div');
      empty.className = 'ai-empty-v163';
      if (query) {
        empty.textContent = 'Nenhum fluxo encontrado para esta pesquisa.';
      } else {
        const texto = document.createElement('p');
        texto.textContent = 'Nenhum fluxo criado. Gere as conversas a partir dos dados do seu portfólio ou monte um fluxo do zero.';
        const gerar = document.createElement('button');
        gerar.type = 'button';
        gerar.className = 'ai-primary-v163';
        gerar.textContent = 'Gerar conversas';
        gerar.addEventListener('click', () => gerarConversasDoPortfolio().catch(error => showStatus(error.message)));
        const novo = document.createElement('button');
        novo.type = 'button';
        novo.className = 'ai-secondary-v163';
        novo.textContent = 'Começar do zero';
        novo.addEventListener('click', () => $('aiNewFlowV163')?.click());
        empty.append(texto, gerar, novo);
      }
      list.appendChild(empty);
      return;
    }

    flows.slice(inicio, fim).forEach((flow, posicao) => {
      const row = document.createElement('div');
      row.className = 'ai-flow-row-v163';
      row.classList.toggle('is-inativo', !flow.enabled);
      row.setAttribute('role', 'listitem');

      const main = document.createElement('button');
      main.type = 'button';
      main.className = 'ai-flow-main-v163';
      main.dataset.action = 'open';
      main.dataset.flowId = flow.id;
      main.setAttribute('aria-label', `Abrir fluxo ${flow.name}`);
      const title = document.createElement('strong');
      title.textContent = flow.name;
      main.title = flow.name;
      const detail = document.createElement('span');
      detail.className = 'ai-flow-count-v163';
      detail.textContent = String(flow.blocks.length);
      detail.setAttribute('aria-label', `${flow.blocks.length} blocos`);
      main.append(title);

      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.className = 'ai-flow-toggle-v163';
      toggle.dataset.action = 'toggle';
      toggle.dataset.flowId = flow.id;
      toggle.checked = flow.enabled;
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-label', `Ativar fluxo ${flow.name}`);

      const actions = document.createElement('div');
      actions.className = 'ai-flow-actions-v163';
      const rename = document.createElement('button');
      rename.type = 'button';
      rename.className = 'ai-icon-button-v163';
      rename.dataset.action = 'rename';
      rename.dataset.flowId = flow.id;
      rename.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      rename.title = 'Renomear';
      rename.setAttribute('aria-label', `Renomear fluxo ${flow.name}`);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'ai-icon-button-v163';
      remove.dataset.action = 'delete';
      remove.dataset.flowId = flow.id;
      remove.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';
      remove.title = 'Excluir';
      remove.setAttribute('aria-label', `Excluir fluxo ${flow.name}`);
      actions.append(rename, remove);
      // Número da linha: deixa a lista com cara de lista (1, 2, 3...).
      const numero = document.createElement('span');
      numero.className = 'ai-flow-numero-v163';
      numero.setAttribute('aria-hidden', 'true');
      numero.textContent = String(inicio + posicao + 1);
      row.append(numero, main, detail, toggle, actions);
      list.appendChild(row);
    });

  }

  async function createFlow() {
    await ensureLoaded();
    const question = {
      id:uid('bloco'), type:'pergunta', title:'Pergunta inicial', content:'',
      questions:[], minMatch:70, x:80, y:130,
    };
    const answer = {
      id:uid('bloco'), type:'resposta', title:'Resposta inicial', content:'',
      questions:[], minMatch:70, x:390, y:130,
    };
    const flow = {
      id:uid('fluxo'), name:'Novo fluxo', enabled:true,
      blocks:[question, answer],
      connections:[{id:uid('conexao'), from:question.id, to:answer.id}],
    };
    draft.flows.push(flow);
    dirty = true;
    openFlow(flow.id);
    renderManager();
    void queuePersist(false, 'Novo fluxo salvo.').catch(() => {});
  }

  function currentFlow() {
    return draft.flows.find(flow => flow.id === activeFlowId) || null;
  }

  function currentBlock() {
    return currentFlow()?.blocks.find(block => block.id === selectedBlockId) || null;
  }

  function openFlow(id) {
    const flow = draft.flows.find(item => item.id === id);
    if (!flow || !overlay) return;
    activeFlowId = id;
    selectedBlockId = flow.blocks[0]?.id || '';
    pendingConnection = null;
    testRecent.blockId = '';
    testRecent.flowId = '';
    zoom = 1;
    panX = 0;
    panY = 0;
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    overlay.hidden = false;
    abrirInspetor(false);
    alternarMenuDeBlocos(false);
    avisarEditorDeFluxo(true);
    $('aiFlowNameV163').value = flow.name;
    syncFlowState();
    $('aiTestResultV163').hidden = true;
    $('aiTestResultsV163').replaceChildren();
    $('aiTestSummaryV163').textContent = '';
    renderFlow();
    requestAnimationFrame(() => {
      centerFlow();
      $('aiFlowNameV163')?.focus();
    });
  }

  function closeFlow() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    abrirInspetor(false);
    alternarMenuDeBlocos(false);
    avisarEditorDeFluxo(false);
    document.body.style.overflow = previousBodyOverflow;
    pendingConnection = null;
    activeFlowId = '';
    selectedBlockId = '';
    canvas?.classList.remove('is-connecting');
    renderFlows();
  }

  function syncFlowState() {
    const flow = currentFlow();
    const button = $('aiFlowEnabledV163');
    if (!flow || !button) return;
    button.classList.toggle('is-active', flow.enabled);
    button.setAttribute('aria-checked', String(flow.enabled));
    button.textContent = flow.enabled ? 'Ativo' : 'Inativo';
  }

  function createNode(block) {
    const node = document.createElement('div');
    node.className = 'ai-flow-node-v163';
    node.dataset.blockId = block.id;
    node.dataset.blockType = block.type;
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `${blockLabels[block.type]}: ${block.title}`);
    node.style.left = `${block.x}px`;
    node.style.top = `${block.y}px`;
    node.classList.toggle('is-selected', block.id === selectedBlockId);
    node.classList.toggle('is-connect-source', block.id === pendingConnection?.from);

    const body = document.createElement('div');
    body.className = 'ai-node-body-v163';
    const type = document.createElement('small');
    type.textContent = blockLabels[block.type];
    const title = document.createElement('strong');
    title.textContent = block.title;
    const preview = document.createElement('em');
    preview.textContent = block.type === 'condicao'
      ? (block.content || 'Defina a expressão Sim')
      : (block.questions?.[0] || block.content || 'Sem conteúdo cadastrado');
    body.append(type, title, preview);
    node.appendChild(body);

    const input = document.createElement('button');
    input.type = 'button';
    input.className = 'ai-node-port-v163 is-input';
    input.dataset.inputBlockId = block.id;
    input.setAttribute('aria-label', `Conectar ao bloco ${block.title}`);
    input.addEventListener('pointerdown', event => event.stopPropagation());
    input.addEventListener('click', event => {
      event.stopPropagation();
      if (pendingConnection) completeConnection(block.id);
      else selectBlock(block.id);
    });
    node.appendChild(input);

    if (block.type === 'condicao') {
      ['sim', 'nao'].forEach(condition => {
        const port = document.createElement('button');
        port.type = 'button';
        port.className = 'ai-node-port-v163 is-output';
        port.dataset.outputBlockId = block.id;
        port.dataset.portCondition = condition;
        port.setAttribute('aria-label', `Conectar ramo ${condition === 'sim' ? 'Sim' : 'Não'} de ${block.title}`);
        port.addEventListener('pointerdown', event => event.stopPropagation());
        port.addEventListener('click', event => {
          event.stopPropagation();
          startConnection(block.id, condition);
        });
        node.appendChild(port);
      });
    } else {
      const port = document.createElement('button');
      port.type = 'button';
      port.className = 'ai-node-port-v163 is-output';
      port.dataset.outputBlockId = block.id;
      port.setAttribute('aria-label', `Conectar saída de ${block.title}`);
      port.addEventListener('pointerdown', event => event.stopPropagation());
      port.addEventListener('click', event => {
        event.stopPropagation();
        startConnection(block.id);
      });
      node.appendChild(port);
    }

    node.addEventListener('pointerdown', event => startDrag(event, block, node));
    node.addEventListener('click', event => {
      event.stopPropagation();
      if (Date.now() < suppressClickUntil) return;
      if (pendingConnection) completeConnection(block.id);
      else selectBlock(block.id, {abrirEdicao:true});
    });
    node.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (pendingConnection) completeConnection(block.id);
      else selectBlock(block.id, {abrirEdicao:true});
    });
    return node;
  }

  function renderFlow() {
    const flow = currentFlow();
    if (!flow || !board || !svg) return;
    board.replaceChildren();
    svg.replaceChildren();
    flow.blocks.forEach(block => board.appendChild(createNode(block)));
    $('aiCanvasHintV163').hidden = flow.blocks.length > 0;
    drawLines();
    applyBoardTransform();
    renderInspector();
    renderValidation();
  }

  function refreshNode(id) {
    const block = currentFlow()?.blocks.find(item => item.id === id);
    const node = [...board.children].find(item => item.dataset.blockId === id);
    if (!block || !node) return;
    node.classList.toggle('is-selected', block.id === selectedBlockId);
    node.classList.toggle('is-connect-source', block.id === pendingConnection?.from);
    node.setAttribute('aria-label', `${blockLabels[block.type]}: ${block.title}`);
    node.querySelector('strong').textContent = block.title;
    node.querySelector('em').textContent = block.type === 'condicao'
      ? (block.content || 'Defina a expressão Sim')
      : (block.questions?.[0] || block.content || 'Sem conteúdo cadastrado');
  }

  function drawLines() {
    const flow = currentFlow();
    if (!flow || !svg) return;
    svg.replaceChildren();
    flow.connections.forEach(connection => {
      const from = flow.blocks.find(block => block.id === connection.from);
      const to = flow.blocks.find(block => block.id === connection.to);
      if (!from || !to) return;
      const startY = from.y + (connection.condition === 'sim' ? 29.5 : connection.condition === 'nao' ? 55.5 : 37.5);
      const endY = to.y + 37.5;
      const startX = from.x + 168;
      const endX = to.x;
      const bend = Math.max(55, Math.abs(endX - startX) * .45);
      const path = document.createElementNS(svgNs, 'path');
      path.setAttribute('d', `M ${startX} ${startY} C ${startX + bend} ${startY}, ${endX - bend} ${endY}, ${endX} ${endY}`);
      path.setAttribute('class', `ai-flow-line-v163${connection.condition ? ' is-condition' : ''}`);
      path.dataset.connectionId = connection.id;
      path.addEventListener('click', event => {
        event.stopPropagation();
        disconnectConnection(connection.id);
      });
      svg.appendChild(path);
      if (connection.condition) {
        const label = document.createElementNS(svgNs, 'text');
        label.setAttribute('class', 'ai-flow-line-label-v163');
        label.setAttribute('x', String((startX + endX) / 2));
        label.setAttribute('y', String((startY + endY) / 2 - 7));
        label.textContent = connection.condition === 'sim' ? 'SIM' : 'NÃO';
        svg.appendChild(label);
      }
    });
  }

  function applyBoardTransform() {
    const transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
    if (board) board.style.transform = transform;
    if (svg) svg.style.transform = transform;
    $('aiZoomValueV163').textContent = `${Math.round(zoom * 100)}%`;
  }

  function selectBlock(id, opcoes = {}) {
    if (!currentFlow()?.blocks.some(block => block.id === id)) return;
    selectedBlockId = id;
    pendingConnection = null;
    canvas?.classList.remove('is-connecting');
    [...board.children].forEach(node => node.classList.toggle('is-selected', node.dataset.blockId === id));
    renderInspector();
    // Só quem clica no bloco (ou cria um) abre a edição; abrir o fluxo ou conectar blocos não abre.
    if (opcoes.abrirEdicao) abrirInspetor(true);
  }

  function startConnection(fromId, condition) {
    const flow = currentFlow();
    const from = flow?.blocks.find(block => block.id === fromId);
    if (!from) return;
    if (from.type !== 'condicao' && condition) {
      showStatus('Somente condições podem usar os ramos Sim e Não.');
      return;
    }
    pendingConnection = {from:fromId, condition:condition || ''};
    selectedBlockId = fromId;
    canvas?.classList.add('is-connecting');
    [...board.children].forEach(node => node.classList.toggle('is-connect-source', node.dataset.blockId === fromId));
    showStatus('Clique na porta de entrada do bloco destino para concluir a conexão.', false);
    renderInspector();
  }

  function completeConnection(toId) {
    if (!pendingConnection) return;
    const fromId = pendingConnection.from;
    const condition = pendingConnection.condition;
    pendingConnection = null;
    canvas?.classList.remove('is-connecting');
    connectBlocks(fromId, toId, condition);
  }

  function connectBlocks(fromId, toId, condition = '') {
    const flow = currentFlow();
    const from = flow?.blocks.find(block => block.id === fromId);
    const to = flow?.blocks.find(block => block.id === toId);
    if (!flow || !from || !to) return false;
    if (fromId === toId) {
      showStatus('Um bloco não pode se conectar a si mesmo.');
      return false;
    }
    if (from.type !== 'condicao') flow.connections = flow.connections.filter(item => item.from !== fromId);
    else if (condition) flow.connections = flow.connections.filter(item => !(item.from === fromId && item.condition === condition));
    const connection = {id:uid('conexao'), from:fromId, to:toId};
    if (from.type === 'condicao') connection.condition = condition;
    flow.connections.push(connection);
    selectedBlockId = fromId;
    dirty = true;
    showStatus('', false);
    renderFlow();
    return true;
  }

  function disconnectConnection(id) {
    const flow = currentFlow();
    if (!flow) return;
    flow.connections = flow.connections.filter(connection => connection.id !== id);
    dirty = true;
    renderFlow();
  }

  function setSelectedConnection(value, condition = '') {
    const flow = currentFlow();
    const block = currentBlock();
    if (!flow || !block) return;
    if (!value) {
      flow.connections = flow.connections.filter(connection => !(connection.from === block.id && (block.type === 'condicao' ? connection.condition === condition : true)));
      dirty = true;
      renderFlow();
      return;
    }
    connectBlocks(block.id, value, condition);
  }

  function startDrag(event, block, node) {
    if (event.button !== 0 || event.target.closest?.('.ai-node-port-v163')) return;
    event.preventDefault();
    event.stopPropagation();
    if (!pendingConnection) selectBlock(block.id);
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = block.x;
    const originY = block.y;
    let moved = false;
    const move = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) < 3 && !moved) return;
      moved = true;
      block.x = Math.round(originX + dx / zoom);
      block.y = Math.round(originY + dy / zoom);
      node.style.left = `${block.x}px`;
      node.style.top = `${block.y}px`;
      dirty = true;
      drawLines();
    };
    const end = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      if (moved) suppressClickUntil = Date.now() + 180;
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
  }

  function fillSelect(select, options, value) {
    if (!select) return;
    select.replaceChildren();
    options.forEach(option => {
      const node = document.createElement('option');
      node.value = option.value;
      node.textContent = option.label;
      select.appendChild(node);
    });
    select.value = options.some(option => option.value === value) ? value : (options[0]?.value || '');
  }

  function blockOptions(selectedId) {
    const flow = currentFlow();
    return [
      {value:'', label:'Nenhuma conexão'},
      ...(flow?.blocks || []).filter(block => block.id !== selectedId).map(block => ({value:block.id, label:block.title})),
    ];
  }

  // ---- Edição do bloco em passos (modal): um assunto por vez, com "Pular" quando o passo está vazio ----
  const NOMES_DOS_PASSOS = {
    titulo:'Dê um nome ao bloco',
    perguntas:'Quando este bloco responde?',
    resposta:'O que o assistente diz?',
    conexao:'E depois, para onde vai?',
  };
  let passoAtual = 0;
  const inspetor = () => $('aiFlowInspectorV163');

  function passosDoBloco() {
    const nomes = [];
    $('aiInspectorFieldsV163')?.querySelectorAll(':scope > [data-passo]').forEach(elemento => {
      if (!elemento.hidden && !nomes.includes(elemento.dataset.passo)) nomes.push(elemento.dataset.passo);
    });
    return nomes;
  }

  function passoVazio(nome) {
    const bloco = currentBlock();
    if (!bloco) return false;
    if (nome === 'perguntas') return !(bloco.questions || []).length;
    if (nome === 'resposta') return bloco.type === 'ligacao' ? !bloco.targetFlowId : !(bloco.content || '').trim();
    if (nome === 'conexao') return !currentFlow().connections.some(conexao => conexao.from === bloco.id);
    return false;
  }

  function focarNoPasso() {
    $('aiInspectorFieldsV163')?.querySelector(':scope > [data-passo].is-passo-atual input:not([type="range"]), :scope > [data-passo].is-passo-atual textarea, :scope > [data-passo].is-passo-atual select')?.focus();
  }

  function atualizarPassos() {
    const campos = $('aiInspectorFieldsV163');
    const bloco = currentBlock();
    if (!campos || !bloco) return;
    const passos = passosDoBloco();
    passoAtual = Math.max(0, Math.min(passoAtual, passos.length - 1));
    const atual = passos[passoAtual];
    campos.querySelectorAll(':scope > [data-passo]').forEach(elemento => elemento.classList.toggle('is-passo-atual', elemento.dataset.passo === atual));
    const tipo = $('aiPassoTipoV163');
    tipo.textContent = blockLabels[bloco.type];
    tipo.dataset.blockType = bloco.type;
    campos.dataset.blockType = bloco.type;
    campos.dataset.passoAtual = atual;
    $('aiPassoTituloV163').textContent = NOMES_DOS_PASSOS[atual] || '';
    $('aiPassoContagemV163').textContent = `Passo ${passoAtual + 1} de ${passos.length}`;
    $('aiPassoVoltarV163').hidden = passoAtual === 0;
    const ultimo = passoAtual === passos.length - 1;
    const avancar = $('aiPassoAvancarV163');
    const pular = !ultimo && passoVazio(atual);
    avancar.textContent = ultimo ? 'Concluir' : pular ? 'Pular' : 'Próximo';
    avancar.classList.toggle('ai-primary-v163', !pular);
    avancar.classList.toggle('ai-secondary-v163', pular);
  }

  function abrirInspetor(abrir) {
    const caixa = inspetor();
    if (!caixa) return;
    const vaiAbrir = abrir && Boolean(currentBlock());
    caixa.hidden = !vaiAbrir;
    if (vaiAbrir) {
      passoAtual = 0;
      atualizarPassos();
      requestAnimationFrame(focarNoPasso);
    }
  }

  function avancarPasso() {
    if (passoAtual >= passosDoBloco().length - 1) {
      abrirInspetor(false);
      showStatus('Bloco pronto. Use "Salvar" para guardar o fluxo.', false);
      return;
    }
    passoAtual += 1;
    atualizarPassos();
    focarNoPasso();
  }

  function voltarPasso() {
    passoAtual = Math.max(0, passoAtual - 1);
    atualizarPassos();
    focarNoPasso();
  }

  // Menu "Adicionar bloco": a paleta aparece como lista de escolha sobre o canvas.
  function alternarMenuDeBlocos(abrir) {
    const menu = $('aiFlowPaletteV163');
    const botao = $('aiAddBlockMenuV163');
    if (!menu || !botao) return;
    const mostrar = abrir ?? menu.hidden;
    menu.hidden = !mostrar;
    botao.setAttribute('aria-expanded', String(mostrar));
  }

  // Avisa o editor (a página de fora) para o quadro do Assistente ocupar a tela inteira enquanto um fluxo está aberto.
  function avisarEditorDeFluxo(aberto) {
    try { window.parent?.postMessage({tipo:'editor-de-fluxo', aberto}, window.location.origin); } catch { /* sem página de fora */ }
  }

  function renderInspector() {
    const block = currentBlock();
    const fields = $('aiInspectorFieldsV163');
    const empty = $('aiInspectorEmptyV163');
    if (!fields || !empty) return;
    fields.hidden = !block;
    empty.hidden = Boolean(block);
    if (!block) return;

    $('aiBlockTitleV163').value = block.title;
    $('aiBlockQuestionsV163').value = (block.questions || []).join('\n');
    $('aiBlockContentV163').value = block.content || '';
    $('aiBlockContentLabelV163').textContent = block.type === 'condicao' ? 'Expressão Sim' : 'Resposta cadastrada';
    $('aiBlockContentV163').closest('label').hidden = block.type === 'ligacao';
    $('aiBlockMinMatchV163').value = String(block.minMatch);
    $('aiBlockMinMatchValueV163').textContent = `${block.minMatch}%`;

    const targetField = $('aiBlockTargetFlowFieldV163');
    targetField.hidden = block.type !== 'ligacao';
    if (block.type === 'ligacao') {
      fillSelect($('aiBlockTargetFlowV163'), [
        {value:'', label:'Selecione um fluxo'},
        ...draft.flows.filter(flow => flow.id !== activeFlowId).map(flow => ({value:flow.id, label:flow.name})),
      ], block.targetFlowId || '');
    }

    const outgoing = currentFlow().connections.filter(connection => connection.from === block.id);
    const nextField = $('aiBlockNextFieldV163');
    const conditionFields = $('aiBlockConditionFieldsV163');
    nextField.hidden = block.type === 'condicao';
    conditionFields.hidden = block.type !== 'condicao';
    if (block.type !== 'condicao') {
      fillSelect($('aiBlockNextV163'), blockOptions(block.id), outgoing[0]?.to || '');
    } else {
      const options = blockOptions(block.id);
      fillSelect($('aiBlockNextSimV163'), options, outgoing.find(item => item.condition === 'sim')?.to || '');
      fillSelect($('aiBlockNextNaoV163'), options, outgoing.find(item => item.condition === 'nao')?.to || '');
    }

    const list = $('aiBlockConnectionsV163');
    list.replaceChildren();
    if (!outgoing.length) {
      const none = document.createElement('span');
      none.textContent = 'Nenhuma conexão de saída.';
      list.appendChild(none);
    }
    outgoing.forEach(connection => {
      const target = currentFlow().blocks.find(item => item.id === connection.to);
      const row = document.createElement('div');
      row.className = 'ai-connection-row-v163';
      const label = document.createElement('span');
      label.textContent = `→ ${target?.title || 'Bloco inexistente'}${connection.condition ? ` (${connection.condition === 'sim' ? 'Sim' : 'Não'})` : ''}`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Desconectar ${label.textContent}`);
      remove.addEventListener('click', () => disconnectConnection(connection.id));
      row.append(label, remove);
      list.appendChild(row);
    });
    atualizarPassos();
  }

  function abrirJanela({ titulo, texto = '', rotulo = '', valor = '', botao = 'OK', perigo = false }) {
    return new Promise(resolve => {
      const janela = document.createElement('dialog');
      janela.className = 'ai-janela-v163';
      janela.innerHTML = `
        <form>
          <header class="ai-janela-cabecalho-v163">
            <span class="ai-janela-icone-v163${perigo ? ' is-perigo' : ''}" aria-hidden="true">${perigo ? '!' : '✎'}</span>
            <h4></h4>
          </header>
          ${texto ? '<p class="ai-janela-texto-v163"></p>' : ''}
          ${rotulo ? '<label><span></span><input type="text" maxlength="160" autocomplete="off" required></label><small class="ai-janela-erro-v163" role="alert"></small>' : ''}
          <footer class="ai-janela-acoes-v163">
            <button type="button" class="ai-secondary-v163" data-cancelar>Cancelar</button>
            <button type="submit" class="ai-primary-v163 ai-janela-confirmar-v163${perigo ? ' is-perigo' : ''}"></button>
          </footer>
        </form>`;
      const idTitulo = `aiJanelaTitulo${Date.now()}`;
      const tituloDaJanela = janela.querySelector('h4');
      tituloDaJanela.id = idTitulo;
      tituloDaJanela.textContent = titulo;
      janela.setAttribute('aria-labelledby', idTitulo);
      if (texto) janela.querySelector('.ai-janela-texto-v163').textContent = texto;
      if (rotulo) janela.querySelector('label span').textContent = rotulo;
      janela.querySelector('.ai-janela-confirmar-v163').textContent = botao;
      const entrada = janela.querySelector('input');
      if (entrada) entrada.value = valor;
      let resultado = null;
      janela.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const valorDigitado = entrada?.value.trim();
        if (entrada && !valorDigitado) {
          entrada.setAttribute('aria-invalid', 'true');
          janela.querySelector('.ai-janela-erro-v163').textContent = 'Informe um título para continuar.';
          entrada.focus();
          return;
        }
        resultado = entrada ? valorDigitado : true;
        janela.close();
      });
      entrada?.addEventListener('input', () => {
        entrada.removeAttribute('aria-invalid');
        janela.querySelector('.ai-janela-erro-v163').textContent = '';
      });
      janela.querySelector('[data-cancelar]').addEventListener('click', () => janela.close());
      janela.addEventListener('close', () => { janela.remove(); resolve(resultado); });
      document.body.appendChild(janela);
      janela.showModal();
      entrada?.select();
    });
  }

  function createBlock(type, x, y) {
    const flow = currentFlow();
    if (!flow || !blockTypes.includes(type)) return;
    const index = flow.blocks.length;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      let slot = index;
      do {
        x = 70 + (slot % 2) * 250;
        y = 80 + Math.floor(slot / 2) * 120;
        slot += 1;
      } while (flow.blocks.some(block => Math.abs(block.x - x) < 190 && Math.abs(block.y - y) < 100));
    }
    const block = {
      id:uid('bloco'), type, title:blockLabels[type], content:'', questions:[], minMatch:70,
      x:Math.round(x), y:Math.round(y),
    };
    flow.blocks.push(block);
    selectedBlockId = block.id;
    pendingConnection = null;
    canvas?.classList.remove('is-connecting');
    dirty = true;
    renderFlow();
    // Bloco novo já abre a edição passo a passo (título, perguntas, resposta, conexão).
    abrirInspetor(true);
  }

  function deleteSelectedBlock() {
    const flow = currentFlow();
    const block = currentBlock();
    if (!flow || !block) return;
    flow.blocks = flow.blocks.filter(item => item.id !== block.id);
    flow.connections = flow.connections.filter(connection => connection.from !== block.id && connection.to !== block.id);
    selectedBlockId = flow.blocks[0]?.id || '';
    pendingConnection = null;
    dirty = true;
    abrirInspetor(false);
    renderFlow();
  }

  function setZoom(value) {
    zoom = Math.max(.4, Math.min(1.8, value));
    applyBoardTransform();
  }

  function centerFlow() {
    const flow = currentFlow();
    if (!flow || !canvas) return;
    if (!flow.blocks.length) {
      zoom = 1;
      panX = 0;
      panY = 0;
      applyBoardTransform();
      return;
    }
    zoom = 1;
    const minX = Math.min(...flow.blocks.map(block => block.x));
    const minY = Math.min(...flow.blocks.map(block => block.y));
    const maxX = Math.max(...flow.blocks.map(block => block.x + 168));
    const maxY = Math.max(...flow.blocks.map(block => block.y + 76));
    panX = (canvas.clientWidth - (maxX - minX)) / 2 - minX;
    panY = (canvas.clientHeight - (maxY - minY)) / 2 - minY;
    applyBoardTransform();
  }

  function organizeFlow() {
    const flow = currentFlow();
    if (!flow) return;
    const indegree = new Map(flow.blocks.map(block => [block.id, 0]));
    const depth = new Map(flow.blocks.map(block => [block.id, 0]));
    const outgoing = new Map();
    flow.connections.forEach(connection => {
      if (!indegree.has(connection.to) || !indegree.has(connection.from)) return;
      indegree.set(connection.to, indegree.get(connection.to) + 1);
      if (!outgoing.has(connection.from)) outgoing.set(connection.from, []);
      outgoing.get(connection.from).push(connection.to);
    });
    const queue = flow.blocks.filter(block => indegree.get(block.id) === 0).map(block => block.id);
    while (queue.length) {
      const id = queue.shift();
      (outgoing.get(id) || []).forEach(to => {
        depth.set(to, Math.max(depth.get(to) || 0, (depth.get(id) || 0) + 1));
        indegree.set(to, indegree.get(to) - 1);
        if (indegree.get(to) === 0) queue.push(to);
      });
    }
    const columns = new Map();
    flow.blocks.forEach(block => {
      const level = depth.get(block.id) || 0;
      if (!columns.has(level)) columns.set(level, []);
      columns.get(level).push(block);
    });
    columns.forEach(blocks => blocks.forEach((block, index) => {
      block.x = 70 + (depth.get(block.id) || 0) * 250;
      block.y = 80 + index * 120;
    }));
    dirty = true;
    renderFlow();
    centerFlow();
  }

  function formatPath(value) {
    if (!Array.isArray(value)) return String(value || 'Sem fluxo');
    return value.map(item => {
      if (typeof item === 'string') return item;
      return item?.title || item?.name || item?.blockId || item?.id || 'Bloco';
    }).join(' → ') || 'Sem fluxo';
  }

  function setTestBusy(value) {
    testBusy = value;
    $('aiTestAskV163').disabled = value;
    $('aiRunTestsV163').disabled = value;
    $('aiTestAskV163').textContent = value ? 'Testando...' : 'Testar';
  }

  async function testMessage(event) {
    event.preventDefault();
    if (testBusy) return;
    const question = $('aiTestQuestionV163').value.trim();
    if (!question) {
      showStatus('Digite uma pergunta para testar.');
      return;
    }
    setTestBusy(true);
    try {
      await ensureLoaded();
      await saveDraftNow('Rascunho salvo automaticamente para o teste.');
      showStatus('Testando conversa...', false);
      const result = await apiRequest('/me/assistant/lab/message', {
        method:'POST',
        body:{
          message:question,
          recentBlockId:testRecent.blockId || undefined,
          flowId:testRecent.flowId || activeFlowId || undefined,
        },
      });
      testRecent.blockId = result.blockId || result.recentBlockId || testRecent.blockId;
      testRecent.flowId = result.flowId || testRecent.flowId;
      $('aiTestResultQuestionV163').textContent = question;
      $('aiTestResultIntentV163').textContent = result.intent || 'Não identificada';
      $('aiTestResultContextV163').textContent = result.contextId || result.context?.title || 'Nenhum';
      $('aiTestResultPathV163').textContent = formatPath(result.path);
      $('aiTestResultScoreV163').textContent = Number.isFinite(result.matchScore) ? `${result.matchScore}%` : 'Sem pontuação';
      $('aiTestResultReplyV163').textContent = result.reply || 'Sem resposta retornada.';
      $('aiTestResultFallbackV163').textContent = result.fallbackReason || 'Não utilizada';
      $('aiTestResultV163').hidden = false;
      showStatus('Teste concluído.', false);
    } catch (error) {
      showStatus(error.message);
    } finally {
      setTestBusy(false);
    }
  }

  async function runTests() {
    if (testBusy) return;
    setTestBusy(true);
    try {
      await ensureLoaded();
      await saveDraftNow('Rascunho salvo automaticamente para os cenários.');
      showStatus('Executando cenários...', false);
      const result = await apiRequest('/me/assistant/lab/tests', {method:'POST', body:{}});
      const items = Array.isArray(result.resultados) ? result.resultados
        : Array.isArray(result.results) ? result.results
          : Array.isArray(result.tests) ? result.tests : [];
      const list = $('aiTestResultsV163');
      list.replaceChildren();
      let passed = 0;
      items.forEach(item => {
        const status = String(item.status || '').toUpperCase();
        const ok = Boolean(item.passou ?? item.pass ?? item.passed ?? status === 'PASS');
        if (ok) passed += 1;
        const row = document.createElement('div');
        row.className = 'ai-test-result-row-v163';
        const question = document.createElement('span');
        question.textContent = item.question || item.pergunta || 'Cenário sem título';
        const badge = document.createElement('b');
        badge.textContent = ok ? 'PASS' : 'FAIL';
        badge.classList.toggle('is-fail', !ok);
        row.append(question, badge);
        list.appendChild(row);
      });
      $('aiTestSummaryV163').textContent = `${passed} PASS · ${items.length - passed} FAIL`;
      showStatus('Cenários concluídos.', false);
    } catch (error) {
      showStatus(error.message);
    } finally {
      setTestBusy(false);
    }
  }

  function notifyPublicAssistant() {
    window.dispatchEvent(new CustomEvent('portfolio:assistant-state'));
  }

  function bindEvents() {
    $('aiNewFlowV163')?.addEventListener('click', () => createFlow().catch(error => showStatus(error.message)));
    $('aiFlowSearchV163')?.addEventListener('input', () => { paginaFluxos = 0; renderFlows(); });
    $('aiFlowPrevV163')?.addEventListener('click', () => { paginaFluxos--; renderFlows(); });
    $('aiFlowNextV163')?.addEventListener('click', () => { paginaFluxos++; renderFlows(); });
    const listaFluxos = $('aiFlowListV163');
    if (listaFluxos && window.ResizeObserver) new ResizeObserver(atualizarCapacidadeFluxos).observe(listaFluxos);
    $('aiPublishManagerV163')?.addEventListener('click', () => { publishDraft().catch(() => {}); });
    $('aiIconFileV163')?.addEventListener('change', event => { readIconFile(event.target.files?.[0]); event.target.value = ''; });
    document.querySelectorAll('[data-avatar-url]').forEach(button => {
      button.addEventListener('click', () => changeIdentity(
        {avatarUrl:button.dataset.avatarUrl},
        'Aparência do assistente atualizada.',
      ));
    });
    $('aiNameV163')?.addEventListener('change', event => changeIdentity({name:event.target.value.trim()}, 'Nome salvo.'));
    $('aiWelcomeV163')?.addEventListener('change', event => changeIdentity({welcomeMessage:event.target.value.trim()}, 'Boas-vindas salvas.'));
    $('aiEnabledV163')?.addEventListener('change', event => {
      draft.enabled = event.target.checked;
      changeIdentity({visible:event.target.checked}, event.target.checked ? 'Assistente ativado.' : 'Assistente desativado.');
    });

    $('aiFlowListV163')?.addEventListener('click', async event => {
      const button = event.target.closest?.('[data-action]');
      if (!button || button.dataset.action === 'toggle') return;
      try {
        await ensureLoaded();
        const flow = draft.flows.find(item => item.id === button.dataset.flowId);
        if (!flow) return;
        if (button.dataset.action === 'open') openFlow(flow.id);
        if (button.dataset.action === 'rename') {
          const name = await abrirJanela({ titulo: 'Renomear fluxo', rotulo: 'Título do fluxo', valor: flow.name, botao: 'Salvar' });
          if (name === null) return;
          flow.name = name;
          dirty = true;
          renderFlows();
          void queuePersist(false, 'Título do fluxo salvo.').catch(() => {});
        }
        if (button.dataset.action === 'delete') {
          const confirmou = await abrirJanela({ titulo: 'Excluir fluxo', texto: `O fluxo "${flow.name}" será apagado. Essa ação não pode ser desfeita.`, botao: 'Excluir', perigo: true });
          if (confirmou === null) return;
          draft.flows = draft.flows.filter(item => item.id !== flow.id);
          dirty = true;
          renderFlows();
          void queuePersist(false, 'Fluxo excluído.').catch(() => {});
        }
      } catch (error) {
        showStatus(error.message);
      }
    });

    $('aiFlowListV163')?.addEventListener('change', async event => {
      const toggle = event.target.closest?.('[data-action="toggle"]');
      if (!toggle) return;
      try {
        await ensureLoaded();
        const flow = draft.flows.find(item => item.id === toggle.dataset.flowId);
        if (!flow) return;
        flow.enabled = toggle.checked;
        dirty = true;
        renderFlows();
        void queuePersist(false, 'Estado do fluxo salvo.').catch(() => {});
      } catch (error) {
        toggle.checked = !toggle.checked;
        showStatus(error.message);
      }
    });

    document.querySelectorAll('[data-editor-tab="ai"]').forEach(button => {
      button.addEventListener('click', () => ensureLoaded().catch(() => {}));
    });
    $('editorContextOpenV82')?.addEventListener('click', () => {
      document.querySelector('[data-editor-tab="ai"]')?.click();
    });

    $('aiFlowBackV163')?.addEventListener('click', closeFlow);
    $('aiFlowNameV163')?.addEventListener('input', event => {
      const flow = currentFlow();
      if (!flow) return;
      flow.name = event.target.value;
      dirty = true;
    });
    $('aiFlowEnabledV163')?.addEventListener('click', () => {
      const flow = currentFlow();
      if (!flow) return;
      flow.enabled = !flow.enabled;
      dirty = true;
      syncFlowState();
      void queuePersist(false, 'Estado do fluxo salvo.').catch(() => {});
    });
    $('aiFlowSaveV163')?.addEventListener('click', () => {
      saveDraftNow().catch(() => {});
    });
    $('aiFlowPublishV163')?.addEventListener('click', () => {
      publishDraft().catch(() => {});
    });
    $('aiFlowTestV163')?.addEventListener('click', () => {
      const panel = $('aiFlowTestPanelV163');
      panel.hidden = !panel.hidden;
      $('aiFlowTestV163').setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) requestAnimationFrame(() => $('aiTestQuestionV163')?.focus());
    });

    $('aiBlockTitleV163')?.addEventListener('input', event => {
      const block = currentBlock();
      if (!block) return;
      block.title = event.target.value;
      dirty = true;
      refreshNode(block.id);
      renderValidation();
    });
    $('aiBlockQuestionsV163')?.addEventListener('input', event => {
      const block = currentBlock();
      if (!block) return;
      block.questions = lines(event.target.value);
      dirty = true;
      refreshNode(block.id);
    });
    $('aiBlockContentV163')?.addEventListener('input', event => {
      const block = currentBlock();
      if (!block) return;
      block.content = event.target.value;
      dirty = true;
      refreshNode(block.id);
    });
    $('aiBlockMinMatchV163')?.addEventListener('input', event => {
      const block = currentBlock();
      if (!block) return;
      block.minMatch = Number(event.target.value);
      $('aiBlockMinMatchValueV163').textContent = `${block.minMatch}%`;
      dirty = true;
      renderValidation();
    });
    $('aiBlockTargetFlowV163')?.addEventListener('change', event => {
      const block = currentBlock();
      if (!block) return;
      block.targetFlowId = event.target.value || undefined;
      dirty = true;
      renderValidation();
    });
    $('aiBlockNextV163')?.addEventListener('change', event => setSelectedConnection(event.target.value));
    $('aiBlockNextSimV163')?.addEventListener('change', event => setSelectedConnection(event.target.value, 'sim'));
    $('aiBlockNextNaoV163')?.addEventListener('change', event => setSelectedConnection(event.target.value, 'nao'));
    $('aiDeleteBlockV163')?.addEventListener('click', deleteSelectedBlock);
    $('aiPassoAvancarV163')?.addEventListener('click', avancarPasso);
    $('aiPassoVoltarV163')?.addEventListener('click', voltarPasso);
    $('aiPassoFecharV163')?.addEventListener('click', () => abrirInspetor(false));
    // Clicar fora do cartão (no fundo) fecha; Enter num campo de uma linha avança o passo.
    inspetor()?.addEventListener('click', event => { if (event.target === inspetor()) abrirInspetor(false); });
    $('aiInspectorFieldsV163')?.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches?.('input[type="text"]')) { event.preventDefault(); avancarPasso(); }
    });
    // O texto do botão (Pular / Próximo) acompanha o que a pessoa digita.
    $('aiInspectorFieldsV163')?.addEventListener('input', () => atualizarPassos());
    $('aiInspectorFieldsV163')?.addEventListener('change', () => atualizarPassos());
    $('aiAddBlockMenuV163')?.addEventListener('click', event => { event.stopPropagation(); alternarMenuDeBlocos(); });
    document.querySelectorAll('#aiFlowPaletteV163 [data-block-type]').forEach(item => item.addEventListener('click', () => alternarMenuDeBlocos(false)));
    document.addEventListener('pointerdown', event => {
      const menu = $('aiFlowPaletteV163');
      if (menu && !menu.hidden && !menu.contains(event.target) && !$('aiAddBlockMenuV163')?.contains(event.target)) alternarMenuDeBlocos(false);
    });

    document.querySelectorAll('.ai-flow-palette-v163 [data-block-type]').forEach(button => {
      button.addEventListener('click', () => createBlock(button.dataset.blockType));
      button.addEventListener('dragstart', event => {
        event.dataTransfer.setData('text/plain', button.dataset.blockType);
        event.dataTransfer.effectAllowed = 'copy';
      });
    });
    canvas?.addEventListener('dragover', event => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    });
    canvas?.addEventListener('drop', event => {
      event.preventDefault();
      const type = event.dataTransfer.getData('text/plain');
      if (!blockTypes.includes(type)) return;
      const rect = canvas.getBoundingClientRect();
      createBlock(type, (event.clientX - rect.left - panX) / zoom - 84, (event.clientY - rect.top - panY) / zoom - 38);
    });
    canvas?.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target !== canvas) return;
      event.preventDefault();
      const startX = event.clientX;
      const startY = event.clientY;
      const originX = panX;
      const originY = panY;
      canvas.classList.add('is-panning');
      const move = moveEvent => {
        panX = originX + moveEvent.clientX - startX;
        panY = originY + moveEvent.clientY - startY;
        applyBoardTransform();
      };
      const end = () => {
        canvas.classList.remove('is-panning');
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', end);
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', end);
    });
    canvas?.addEventListener('wheel', event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom(zoom - event.deltaY * .0015);
    }, {passive:false});

    $('aiZoomOutV163')?.addEventListener('click', () => setZoom(zoom - .1));
    $('aiZoomInV163')?.addEventListener('click', () => setZoom(zoom + .1));
    $('aiCenterFlowV163')?.addEventListener('click', centerFlow);
    $('aiOrganizeFlowV163')?.addEventListener('click', organizeFlow);
    $('aiTestFormV163')?.addEventListener('submit', testMessage);
    $('aiRunTestsV163')?.addEventListener('click', runTests);

    document.addEventListener('keydown', event => {
      if (overlay?.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        // Esc fecha primeiro o que estiver por cima: edição do bloco, depois o menu de blocos, depois o fluxo.
        if (!inspetor()?.hidden) abrirInspetor(false);
        else if (!$('aiFlowPaletteV163')?.hidden) alternarMenuDeBlocos(false);
        else closeFlow();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')]
        .filter(node => !node.hidden && node.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  const previousApply = window.__portfolioApplyServerState;
  window.__portfolioApplyServerState = function(state) {
    previousApply?.call(this, state);
    window.setTimeout(notifyPublicAssistant, 0);
  };

  bindEvents();
  renderManager();
  window.setTimeout(notifyPublicAssistant, 600);
})();
