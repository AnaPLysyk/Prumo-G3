(() => {
  if (window.__portfolioConversationalChatV173) return;
  window.__portfolioConversationalChatV173 = true;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const form = $('#chatForm');
  const input = $('#chatInput');
  const messages = $('#chatMessages');
  const chat = $('#agentChat');
  const stage = $('.agent-stage');

  function portfolioAddress() {
    const own = new URLSearchParams(window.location.search).get('portfolio')
      || window.location.pathname.match(/^\/p\/([^/]+)/)?.[1];
    if (own) return own;
    try {
      const embedded = new URLSearchParams(window.parent.location.search).get('portfolio');
      if (embedded) return embedded;
    } catch {}
    return 'ana';
  }

  const historyKey = `ana-portfolio-brain-history-v1:${encodeURIComponent(portfolioAddress())}`;
  const chatCopy = {
    pt: {
      unavailable: 'O assistente está temporariamente indisponível.',
      assistant: 'Assistente virtual',
      subtitle: 'Assistente virtual · respostas baseadas neste portfólio',
      idleHint: 'Clique para conversar.',
      welcome: 'Olá! Sou o assistente virtual deste portfólio. Como posso ajudar?',
      typing: 'Assistente virtual está digitando',
      open: 'Abrir assistente virtual',
      chatRegion: 'Chat do assistente virtual',
      close: 'Fechar chat',
      question: 'Pergunta para o assistente virtual',
      placeholder: 'Escreva sua pergunta...',
      send: 'Enviar',
      suggestionAbout: 'Quem é você?',
      suggestionExperience: 'Trajetória',
      suggestionAutomation: 'Automação',
      suggestionProjects: 'Projetos',
    },
    en: {
      unavailable: 'The virtual assistant is temporarily unavailable.',
      assistant: 'Virtual assistant',
      subtitle: 'Virtual assistant · answers based on this portfolio',
      idleHint: 'Click to chat.',
      welcome: 'Hi! I am this portfolio’s virtual assistant. How can I help?',
      typing: 'The virtual assistant is typing',
      open: 'Open virtual assistant',
      chatRegion: 'Virtual assistant chat',
      close: 'Close chat',
      question: 'Question for the virtual assistant',
      placeholder: 'Type your question...',
      send: 'Send',
      suggestionAbout: 'Who are you?',
      suggestionExperience: 'Experience',
      suggestionAutomation: 'Automation',
      suggestionProjects: 'Projects',
    },
    es: {
      unavailable: 'El asistente virtual no está disponible temporalmente.',
      assistant: 'Asistente virtual',
      subtitle: 'Asistente virtual · respuestas basadas en este portafólio',
      idleHint: 'Haz clic para conversar.',
      welcome: '¡Hola! Soy el asistente virtual de este portafólio. ¿Cómo puedo ayudarte?',
      typing: 'El asistente virtual está escribiendo',
      open: 'Abrir asistente virtual',
      chatRegion: 'Chat del asistente virtual',
      close: 'Cerrar chat',
      question: 'Pregunta para el asistente virtual',
      placeholder: 'Escribe tu pregunta...',
      send: 'Enviar',
      suggestionAbout: '¿Quién eres?',
      suggestionExperience: 'Trayectoria',
      suggestionAutomation: 'Automatización',
      suggestionProjects: 'Proyectos',
    },
  };

  function chatLanguage() {
    const lang = String(document.documentElement.lang || '').toLowerCase();
    return lang.startsWith('en') ? 'en' : lang.startsWith('es') ? 'es' : 'pt';
  }

  function chatText() {
    return chatCopy[chatLanguage()];
  }

  const unavailable = () => chatText().unavailable;

  if (!form || !input || !messages) return;

  let busy = false;
  let welcomeNode = null;
  const recent = {blockId: ''};

  const api = (path) => {
    if (typeof window.__portfolioApiEndpoint === 'function') return window.__portfolioApiEndpoint(path);
    const local = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
    const apiOrigin = local && window.location.port === '5173' ? 'http://127.0.0.1:3333' : '';
    return `${apiOrigin}/api/v1${path}`;
  };

  function scrollBottom() {
    messages.scrollTo({top: messages.scrollHeight, behavior: 'smooth'});
  }

  function saveHistory() {
    try {
      const items = $$('.msg', messages)
        .filter((node) => !node.classList.contains('typing-v173'))
        .slice(-24)
        .map((node) => ({who: node.classList.contains('user') ? 'user' : 'bot', text: node.textContent || ''}));
      localStorage.setItem(historyKey, JSON.stringify(items));
    } catch {}
  }

  function addMessage(text, who = 'bot', persist = true) {
    const node = document.createElement('div');
    node.className = `msg ${who}`;
    node.textContent = String(text || '').trim();
    messages.appendChild(node);
    if (persist) saveHistory();
    scrollBottom();
    return node;
  }

  function restoreHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey) || '[]');
      if (Array.isArray(saved) && saved.length) {
        saved.forEach((item) => addMessage(item.text, item.who, false));
        return;
      }
    } catch {}
    showWelcome();
  }

  function showWelcome() {
    if (messages.querySelector('.msg')) return;
    const identity = publishedIdentity();
    welcomeNode = addMessage(identity.welcomeMessage || chatText().welcome, 'bot', false);
    saveHistory();
  }

  function showTyping() {
    const node = document.createElement('div');
    node.className = 'msg bot typing-v173';
    node.setAttribute('role', 'status');
    node.setAttribute('aria-label', chatText().typing);
    for (let index = 0; index < 3; index += 1) {
      const dot = document.createElement('span');
      dot.className = 'typing-dot-v164';
      node.appendChild(dot);
    }
    messages.appendChild(node);
    messages.setAttribute('aria-busy', 'true');
    scrollBottom();
    return node;
  }

  function setBusy(value) {
    busy = value;
    input.disabled = value;
    const submit = $('button[type="submit"]', form);
    if (submit) submit.disabled = value;
    messages.setAttribute('aria-busy', String(value));
  }

  function publishedConfig() {
    const assistant = window.__portfolioCurrent?.conteudo?.assistant;
    return assistant?.published || assistant || {};
  }

  function assistantDisabled() {
    const assistant = window.__portfolioCurrent?.conteudo?.assistant;
    const config = publishedConfig();
    return assistant?.enabled === false || config.enabled === false || config.identity?.visible === false;
  }

  function publishedIdentity() {
    return publishedConfig().identity || {};
  }

  function applyChatLanguage() {
    const text = chatText();
    const identity = publishedIdentity();
    const opener = $('#agentButton');
    const close = $('#chatClose');
    const submit = $('button[type="submit"]', form);
    if (opener) opener.setAttribute('aria-label', text.open);
    if (chat) chat.setAttribute('aria-label', text.chatRegion);
    if (close) close.setAttribute('aria-label', text.close);
    if (submit) submit.setAttribute('aria-label', text.send);
    input.setAttribute('aria-label', text.question);
    input.placeholder = text.placeholder;

    const title = $('.chat-head strong');
    const subtitle = $('.chat-head span');
    const idleTitle = $('.brain-idle strong');
    const idleHint = $('#agentHint');
    if (title) title.textContent = identity.name || text.assistant;
    if (subtitle) subtitle.textContent = text.subtitle;
    if (idleTitle) idleTitle.textContent = text.assistant;
    if (idleHint) idleHint.textContent = text.idleHint;

    if (welcomeNode?.isConnected && !messages.querySelector('.msg.user')) {
      welcomeNode.textContent = identity.welcomeMessage || text.welcome;
      saveHistory();
    }

    const defaultSuggestions = {
      sobre: text.suggestionAbout,
      experiencia: text.suggestionExperience,
      automacao: text.suggestionAutomation,
      projetos: text.suggestionProjects,
    };
    $$('.chat-suggestions [data-prompt]').forEach((button) => {
      if (button.dataset.prompt !== 'published' && defaultSuggestions[button.dataset.prompt]) {
        button.textContent = defaultSuggestions[button.dataset.prompt];
      }
    });
  }

  function applyPublicAssistant() {
    const config = publishedConfig();
    const identity = config.identity || {};
    const disabled = assistantDisabled();

    if (stage) {
      stage.hidden = disabled;
      stage.style.display = disabled ? 'none' : '';
    }
    const opener = $('#agentButton');
    if (opener) opener.disabled = disabled;
    if (disabled) closeChat();

    if (identity.avatarUrl) {
      const image = $('#agentButton img');
      const robo3d = /^prumo-3d:(\d+)$/.exec(identity.avatarUrl);
      if (identity.avatarUrl === 'prumo-orbita' && opener) {
        image?.setAttribute('hidden', '');
        opener.classList.remove('is-robo-3d');
        opener.querySelector('.assistente-robo-3d')?.remove();
        let orbita = opener.querySelector('.assistente-prumo-orbita');
        if (!orbita) {
          orbita = document.createElement('span'); orbita.className = 'assistente-prumo-orbita';
          const figura = document.createElement('img'); figura.src = '/sites-gerados/componentes/assistente-do-site/prumo-orquestrador.png'; figura.alt = '';
          const orbitas = window.PrumoOrbitas?.criar?.();
          if (orbitas) orbita.appendChild(document.importNode(orbitas, true));
          orbita.appendChild(figura); opener.appendChild(orbita);
        }
      } else if (robo3d && opener) {
        image?.setAttribute('hidden', '');
        opener.classList.add('is-robo-3d');
        opener.querySelector('.assistente-prumo-orbita')?.remove();
        let host = opener.querySelector('.assistente-robo-3d');
        if (!host) {
          host = document.createElement('span');
          host.className = 'assistente-robo-3d';
          opener.appendChild(host);
          window.PrumoRobos?.criar?.(host, Number(robo3d[1]), 'lista', opener);
        }
      } else {
        opener?.classList.remove('is-robo-3d');
        opener?.querySelector('.assistente-robo-3d,.assistente-prumo-orbita')?.remove();
        image?.removeAttribute('hidden');
        if (image) image.src = identity.avatarUrl;
      }
    }

    if (Array.isArray(identity.suggestions)) {
      const container = $('.chat-suggestions');
      if (container) {
        container.replaceChildren();
        identity.suggestions.slice(0, 6).forEach((suggestion) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.prompt = 'published';
          button.textContent = String(suggestion);
          container.appendChild(button);
        });
      }
    }
    applyChatLanguage();
  }

  function openChat() {
    if (assistantDisabled() || stage?.hidden) return;
    if (chat?.classList.contains('open')) return;
    stage?.classList.add('quantum-opening');
    window.setTimeout(() => {
      chat?.classList.add('open');
      stage?.classList.add('chat-active');
      stage?.classList.remove('quantum-opening');
      window.setTimeout(() => input.focus(), 90);
    }, 170);
  }

  function closeChat() {
    chat?.classList.remove('open');
    stage?.classList.remove('chat-active', 'quantum-opening');
  }

  async function sendMessage(raw) {
    const message = String(raw || '').trim();
    if (!message || busy) return;
    if (!message || busy || assistantDisabled()) return;

    openChat();
    addMessage(message, 'user');
    input.value = '';
    setBusy(true);
    const typing = showTyping();

    try {
      const response = await fetch(api(`/sites/${encodeURIComponent(portfolioAddress())}/assistant/messages`), {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message,
          recentBlockId: recent.blockId || undefined,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.reply) throw new Error(result.message || unavailable());
      recent.blockId = result.blockId || result.recentBlockId || recent.blockId;
      typing.remove();
      addMessage(result.reply, 'bot');
    } catch {
      typing.remove();
      addMessage(unavailable(), 'bot');
    } finally {
      setBusy(false);
      input.focus();
    }
  }

  document.addEventListener('submit', (event) => {
    if (event.target.id !== 'chatForm') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sendMessage(event.target.querySelector('#chatInput')?.value);
  }, true);

  document.addEventListener('click', (event) => {
    const opener = event.target.closest?.('#agentButton,#agentHint');
    if (opener) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openChat();
      return;
    }
    const button = event.target.closest?.('[data-prompt]');
    if (button && event.target.closest?.('#agentChat')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      sendMessage(button.textContent);
    }
  }, true);

  $('#chatClose')?.addEventListener('click', closeChat);

  document.addEventListener('click', (event) => {
    if (!chat?.classList.contains('open')) return;
    if (chat.contains(event.target) || event.target.closest?.('#agentButton,#agentHint')) return;
    closeChat();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeChat();
  });

  window.addEventListener('portfolio:assistant-state', applyPublicAssistant);
  window.__portfolioAssistantChat = {send: sendMessage, apply: applyPublicAssistant};
  input.maxLength = 1000;
  applyPublicAssistant();
  restoreHistory();
  closeChat();

  let observedLanguage = document.documentElement.lang;
  new MutationObserver(() => {
    if (document.documentElement.lang === observedLanguage) return;
    observedLanguage = document.documentElement.lang;
    applyChatLanguage();
  }).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
})();
