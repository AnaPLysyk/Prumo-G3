window.PRUMO_DEMO_SOB_DEMANDA = {"highlight":"vendor/highlight-11.12.0.min.js","echarts":"vendor/echarts-6.1.0.min.js"};
// A casca mínima da Demonstração: o que o aplicativo real espera encontrar e que a demonstração não tem.
// Entra depois do código real das telas. As notificações ficam vazias; as telas que não foram gravadas avisam. A conta NÃO é simulada aqui: a entrada é a real
// (cadastro e login), respondendo com a gravação, e esta casca só acrescenta o aviso de que tudo é simulado.
window.iniciarNotificacoes = () => {};
for (const aba of ['inicio', 'projetos', 'ide', 'agentes', 'conversas', 'documentos', 'tickets', 'agenda', 'evidencias', 'metricas', 'logs', 'suporte', 'ajuda']) {
  if (typeof abas[aba] !== 'function') abas[aba] = async (el) => el.replaceChildren(DS.estadoTela('vazio', 'Esta tela não faz parte da demonstração', 'Ela existe no aplicativo. Aqui você vê Testes e Runs.'));
}

// O editor da IDE (Monaco, numa janela própria) não vai para a demonstração: no lugar fica um visualizador somente leitura com a numeração de linhas e as cores de
// sintaxe da própria IDE (o realce é o highlight.js, carregado quando a IDE abre), com a mesma interface que a IDE real usa
// (criar → quadro, abrir, ativar, fechar, texto, limpo, pedirTexto, decoracoes, lados, comando, opcoes).
const linguagemDe = (caminho) => ({ ts: 'typescript', tsx: 'typescript', js: 'javascript', mjs: 'javascript', cjs: 'javascript', json: 'json', md: 'markdown', feature: 'gherkin', css: 'css', html: 'xml', yml: 'yaml', yaml: 'yaml' })[String(caminho || '').split('.').pop()] || null;
window.PrumoEditorDeCodigo = {
  criar(aoEvento) {
    const quadro = document.createElement('div'); quadro.className = 'ds-wb-editor-quadro demo-editor';
    const lista = document.createElement('ol'); lista.className = 'ds-ide-linhas'; lista.tabIndex = 0; quadro.append(lista);
    const textos = new Map(), caminhos = new Map(); let atual = null;
    const desenhar = () => {
      const texto = textos.get(atual) ?? '', lingua = linguagemDe(caminhos.get(atual)), colorir = window.hljs && lingua && window.hljs.getLanguage(lingua);
      lista.replaceChildren(...texto.split(String.fromCharCode(10)).map((linha) => {
        const li = document.createElement('li'), codigo = document.createElement('code');
        if (colorir) codigo.innerHTML = window.hljs.highlight(linha, { language: lingua, ignoreIllegals: true }).value; else codigo.textContent = linha;
        if (!linha) codigo.textContent = ' '; li.append(codigo); return li;
      }));
    };
    const mostrar = (id) => { atual = id; desenhar(); };
    void carregar('highlight').then(() => { if (atual !== null) desenhar(); });
    setTimeout(() => aoEvento({ prumoEditor: 1, t: 'pronto' }), 0);
    return {
      quadro, abrir: (id, caminho, texto) => { textos.set(id, texto ?? ''); caminhos.set(id, caminho); mostrar(id); }, ativar: (id) => mostrar(id), fechar: (id) => { textos.delete(id); caminhos.delete(id); if (atual === id) { atual = null; lista.replaceChildren(); } },
      texto: (id, texto) => { textos.set(id, texto); if (atual === id) desenhar(); }, limpo: () => {}, pedirTexto: async (id) => textos.get(id) ?? '', decoracoes: () => {}, lados: () => {}, comando: () => {}, opcoes: () => {}
    };
  }
};

// O terminal da IDE também não vai (abriria um processo): o terminal simulado e o Navegador (simulado) vêm de site/scripts/ide-simulada.js, que entra logo depois desta casca.

// A entrada (cadastro e login) é a tela real do aplicativo, mas aqui a conta, o código e a senha são simulados: nenhum serviço de autenticação é chamado, nenhum
// e-mail sai e nenhuma senha é guardada. O aviso fica à vista em toda tela da entrada, acima do formulário.
const avisarSimulacao = () => {
  const entrada = document.getElementById('entrada');
  if (!entrada || entrada.querySelector('.demo-simulado')) return;
  const alvo = entrada.querySelector('h1, h2'); if (!alvo) return;
  const aviso = document.createElement('p'); aviso.className = 'demo-simulado'; aviso.setAttribute('role', 'note');
  aviso.textContent = 'Demonstração: clique em Entrar sem preencher os campos, ou use dados fictícios. Nenhuma conta real é acessada; não informe senhas pessoais.';
  alvo.before(aviso);
};
new MutationObserver(avisarSimulacao).observe(document.body, { childList: true, subtree: true }); avisarSimulacao();

// Os gráficos (echarts) e o realce de código (highlight) só carregam quando a tela que os usa abre: a carga inicial fica menor e nada deixa de funcionar.
const sobDemanda = window.PRUMO_DEMO_SOB_DEMANDA || {}, promessas = {};
const carregar = (nome) => (promessas[nome] ||= new Promise((ok, falha) => {
  if (!sobDemanda[nome] || window[nome === 'echarts' ? 'echarts' : 'hljs']) return ok();
  const s = document.createElement('script'); s.src = sobDemanda[nome]; s.onload = ok; s.onerror = falha; document.head.append(s);
}));
if (typeof abas.metricas === 'function') { const original = abas.metricas; abas.metricas = async (el) => { await carregar('echarts'); return original(el); }; }
for (const aba of ['documentos', 'ajuda', 'ide']) if (typeof abas[aba] === 'function') { const original = abas[aba]; abas[aba] = async (el) => { void carregar('highlight'); return original(el); }; }
// O painel Qualidade (botão do menu sem data-aba) também desenha gráficos: carrega antes de abrir e repete o clique.
document.addEventListener('click', async (ev) => {
  const botao = ev.target.closest?.('#nav button:not([data-aba])');
  if (!botao || window.echarts || !sobDemanda.echarts) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  try { await carregar('echarts'); } catch { return; }
  botao.click();
}, true);

// Dica de rolagem do menu lateral: quando a lista passa da altura da janela, um degradê com uma seta suave aparece no pé dela e some no fim. Só aparece na demonstração.
const dicaDeRolagem = () => {
  const nav = document.getElementById('nav'), lateral = document.getElementById('lateral');
  if (!nav || !lateral || lateral.querySelector('.demo-rolar')) return !!lateral?.querySelector('.demo-rolar');
  const dica = document.createElement('button'); dica.type = 'button'; dica.className = 'demo-rolar'; dica.setAttribute('aria-label', 'Rolar o menu para ver mais telas');
  dica.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>';
  lateral.append(dica);
  const atualizar = () => {
    const sobra = nav.scrollHeight - nav.clientHeight - nav.scrollTop;
    dica.style.top = (nav.offsetTop + nav.clientHeight - 54) + 'px'; dica.style.left = nav.offsetLeft + 'px'; dica.style.width = nav.clientWidth + 'px';
    dica.dataset.visivel = String(sobra > 6);
  };
  dica.addEventListener('click', () => nav.scrollBy({ top: Math.max(120, nav.clientHeight * 0.7), behavior: 'smooth' }));
  nav.addEventListener('scroll', atualizar, { passive: true }); addEventListener('resize', atualizar);
  if (typeof ResizeObserver === 'function') new ResizeObserver(atualizar).observe(nav);
  atualizar(); return true;
};
if (!dicaDeRolagem()) { const espera = new MutationObserver(() => { if (dicaDeRolagem()) espera.disconnect(); }); espera.observe(document.body, { childList: true, subtree: true }); }

// A IDE da Demonstração por dentro, tudo simulado: um terminal que aceita dois comandos de exemplo (nada executa de verdade, nenhum processo, nenhuma rede)
// e o "Navegador (simulado)", uma página fictícia de portfólio com um feed (quase uma rede social) desenhada aqui mesmo, sem quadro nem endereço de fora.
// Serve para mostrar o fluxo: abrir o terminal, subir um sistema, rodar um teste com navegador e ver o teste agir na página.
// Entra junto da casca (site/demo/app-real.mjs). O terminal tem a mesma interface do terminal real da IDE (criar → quadro, escrever, prompt, executando, limpar, boasVindas, foco).
(() => {
  const no = (tag, atributos = {}, ...filhos) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
    el.append(...filhos); return el;
  };
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

  // ---- o Navegador (simulado): um painel flutuante sobre a IDE, com uma página fictícia que funciona de verdade (curtir e enviar contato) ----
  const navegador = (() => {
    let painel = null, robo = null, estadoDoContato = null, campoNome = null, campoMensagem = null;
    const curtidas = [];
    function post(autor, texto, inicial) {
      const botao = no('button', { type: 'button', class: 'demo-nav-curtir', 'data-demo-curtir': '', 'aria-pressed': 'false' }, 'Curtir · ' + inicial);
      let total = inicial; const pintar = (ligado) => { botao.setAttribute('aria-pressed', String(ligado)); botao.textContent = (ligado ? 'Curtido · ' : 'Curtir · ') + (total + (ligado ? 1 : 0)); };
      botao.addEventListener('click', () => pintar(botao.getAttribute('aria-pressed') !== 'true'));
      curtidas.push(pintar);
      return no('article', { class: 'demo-nav-post' }, no('strong', {}, autor), no('p', {}, texto), botao);
    }
    function montar() {
      campoNome = no('input', { class: 'demo-nav-campo', 'data-demo-nome': '', 'aria-label': 'Seu nome', placeholder: 'Seu nome' });
      campoMensagem = no('input', { class: 'demo-nav-campo', 'data-demo-mensagem': '', 'aria-label': 'Mensagem', placeholder: 'Escreva uma mensagem' });
      estadoDoContato = no('p', { class: 'demo-nav-estado', role: 'status' });
      const enviar = no('button', { type: 'button', class: 'demo-nav-enviar', 'data-demo-enviar': '' }, 'Enviar');
      enviar.addEventListener('click', () => { estadoDoContato.textContent = campoNome.value && campoMensagem.value ? 'Mensagem enviada. Obrigada, ' + campoNome.value + '!' : 'Preencha o nome e a mensagem.'; });
      robo = no('p', { class: 'demo-nav-robo', hidden: '' }, 'Playwright · teste em execução');
      const fechar = no('button', { type: 'button', class: 'ds-fechar demo-nav-fechar', 'aria-label': 'Fechar' }, '×');
      fechar.addEventListener('click', () => { painel.hidden = true; });
      const pagina = no('div', { class: 'demo-nav-pagina' }, robo,
        no('h2', {}, 'Mira Sol'), no('p', { class: 'demo-nav-sub' }, 'Designer de interfaces · portfólio e mural de ideias (exemplo)'),
        no('h3', {}, 'Projetos'),
        no('ul', { class: 'demo-nav-projetos' }, no('li', {}, 'Aplicativo de receitas'), no('li', {}, 'Painel de uma loja de bairro'), no('li', {}, 'Identidade de uma cafeteria')),
        no('h3', {}, 'Feed'),
        post('Teo Lima', 'Terminei o protótipo da tela inicial. Aceito sugestões!', 4),
        post('Lia Prado', 'Hoje o mural ficou lindo com as cores novas.', 7),
        no('h3', {}, 'Contato'), campoNome, campoMensagem, enviar, estadoDoContato);
      painel = no('aside', { class: 'demo-navegador', 'aria-label': 'Navegador (simulado)', hidden: '' },
        no('header', { class: 'demo-nav-barra' }, no('strong', {}, 'Navegador (simulado)'), no('span', { class: 'demo-nav-url' }, 'localhost:5173'), fechar), pagina);
      document.body.append(painel);
    }
    return {
      abrir() { if (!painel) montar(); painel.hidden = false; },
      fechar() { if (painel) painel.hidden = true; },
      testando(ligado) { if (!painel) montar(); robo.hidden = !ligado; if (ligado) { curtidas.forEach((p) => p(false)); campoNome.value = ''; campoMensagem.value = ''; estadoDoContato.textContent = ''; } },
      curtir() { if (!painel) montar(); curtidas[0](true); },
      enviarContato() { if (!painel) montar(); campoNome.value = 'Ana'; campoMensagem.value = 'Adorei o portfólio!'; painel.querySelector('[data-demo-enviar]').click(); }
    };
  })();

  // ---- o terminal simulado: uma saída que rola, uma linha para digitar e dois comandos de exemplo ----
  window.PrumoTerminalDaIde = {
    criar() {
      const quadro = no('div', { class: 'ds-wb-terminal-quadro demo-terminal' });
      const saida = no('pre', { class: 'demo-terminal-texto', role: 'log', 'aria-live': 'polite', tabindex: '0' });
      const entrada = no('input', { id: 'demo-terminal-comando', class: 'demo-terminal-entrada', type: 'text', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Comando do terminal (simulado)', placeholder: 'npm run dev' });
      const executar = no('button', { id: 'demo-terminal-executar', type: 'button', class: 'demo-terminal-executar' }, 'Executar');
      quadro.append(saida, no('div', { class: 'demo-terminal-linha' }, no('span', { class: 'demo-terminal-prompt', 'aria-hidden': 'true' }, 'projeto>'), entrada, executar));
      const escrever = (texto) => { saida.textContent += texto; saida.scrollTop = saida.scrollHeight; };
      const linhas = async (lista, atraso = 600) => { for (const l of lista) { escrever(l + '\n'); await esperar(atraso); } };
      let rodando = false;
      const AVISO = '[simulação] Este terminal é de demonstração: nenhum comando roda de verdade.';
      const comandos = {
        'npm run dev': async () => {
          await linhas([AVISO, '', '> portfolio-exemplo dev', '> servidor-de-exemplo --porta 5173', '', 'Sistema de exemplo pronto em localhost:5173 (simulado).'], 350);
          navegador.abrir();
        },
        'npx playwright test': async () => {
          navegador.abrir(); navegador.testando(true);
          await linhas([AVISO, '', 'Running 3 tests using 1 worker', ''], 500);
          await linhas(['  ✓  1 portfolio.spec.ts:4 › mostra o nome e os projetos (412ms)'], 900);
          navegador.curtir(); await linhas(['  ✓  2 portfolio.spec.ts:11 › curte um post do feed (287ms)'], 1000);
          navegador.enviarContato(); await linhas(['  ✓  3 portfolio.spec.ts:19 › envia uma mensagem de contato (503ms)', '', '  3 passed (2.9s)', ''], 700);
          navegador.testando(false);
        }
      };
      async function rodar() {
        const comando = entrada.value.trim().replace(/\s+/g, ' '); if (!comando || rodando) return;
        entrada.value = ''; escrever('projeto> ' + comando + '\n');
        if (comando === 'clear') { saida.textContent = ''; return; }
        const acao = comandos[comando.toLowerCase()];
        if (!acao) { escrever('Na demonstração só rodam os comandos de exemplo: npm run dev e npx playwright test.\n'); return; }
        rodando = true; try { await acao(); } finally { rodando = false; }
      }
      executar.addEventListener('click', () => { void rodar(); });
      entrada.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); void rodar(); } });
      escrever('Terminal de demonstração (simulado). Experimente: npm run dev e npx playwright test.\n');
      return { quadro, escrever, prompt: () => {}, executando: () => {}, limpar: () => { saida.textContent = ''; }, boasVindas: () => {}, foco: () => {} };
    }
  };
})();
