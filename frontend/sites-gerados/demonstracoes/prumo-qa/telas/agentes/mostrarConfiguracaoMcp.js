'use strict';
/** Conectar a IA da pessoa ao Prumo por MCP (Claude Code, Codex, GitHub Copilot e Gemini CLI): escolher, instalar, autenticar, conectar, testar, reparar, desconectar e usar. */

/** Nome e instalação de cada IA que conversa com o Prumo pelo MCP. Também usado em Agentes e em Projetos. */
const IAS_DO_MCP = {
  claude: { nome: 'Claude Code', pacote: '@anthropic-ai/claude-code', cli: 'claude', login: 'claude', destinoPadrao: '~/.claude.json' },
  codex: { nome: 'Codex', pacote: '@openai/codex', cli: 'codex', login: 'codex login', destinoPadrao: '~/.codex/config.toml' },
  copilot: { nome: 'GitHub Copilot', pacote: '@github/copilot', cli: 'copilot', login: 'copilot', destinoPadrao: '~/.copilot/mcp-config.json' },
  gemini: { nome: 'Gemini CLI', pacote: '@google/gemini-cli', cli: 'gemini', login: 'gemini', destinoPadrao: '~/.gemini/settings.json', aviso: 'Com conta pessoal do Google, o Gemini CLI pode recusar o login; nesse caso, defina a variável GEMINI_API_KEY antes de abrir. Se ele listar o Prumo como desativado, a pasta do projeto ainda não é confiável para ele: rode "gemini trust" nessa pasta. Alguns planos do Google migraram do Gemini CLI para o Antigravity CLI, que o Prumo ainda não conecta.' }
};
const ORDEM_DAS_IAS = ['claude', 'codex', 'copilot', 'gemini'];
const PEDIDOS_DE_EXEMPLO = ['Use o Prumo e leia o contexto deste projeto.', 'Pergunte ao Orchestrator do Prumo como está a regressão.', 'Proponha no Prumo casos de teste para o requisito de login.'];
const PERMISSOES_PADRAO_MCP = {
  readOnly: [
    { tool: 'contexto_projeto', description: 'Consultar manifesto, suítes, ambiente e resumo do projeto.' },
    { tool: 'consultar_repositorio', description: 'Consultar casos e suítes locais do repositório de testes.' },
    { tool: 'revisar_cobertura', description: 'Revisar cobertura local entre requisitos, casos e execuções.' },
    { tool: 'consultar_evidencias', description: 'Ler evidências locais de execuções do projeto.' },
    { tool: 'consultar_servico', description: 'Ler ao vivo o Jira, o Qase ou o GitHub vinculado (somente leitura; credencial protegida no app; sujeito à política do projeto).' },
    { tool: 'listar_politicas', description: 'Consultar políticas ativas e capacidades permitidas no projeto.' },
    { tool: 'perguntar_ao_orquestrador', description: 'Consultar orientação local das especializações de QA.' }
  ],
  requiresApproval: [
    { tool: 'executar_validacao', description: 'Executar suíte configurada do projeto (exige política permitida ou aprovação humana).' },
    { tool: 'propor_caso', description: 'Criar proposta local de caso de teste para revisão humana.' },
    { tool: 'propor_bug', description: 'Criar proposta local de bug para revisão humana antes de publicar.' },
    { tool: 'propor_aprendizado', description: 'Sugerir rascunho de conhecimento sujeito à aprovação humana.' },
    { tool: 'registrar_comunicacao', description: 'Registrar mensagem pública no canal do projeto conforme permissão da conta.' }
  ],
  note: 'O MCP nunca publica diretamente em Jira, Qase ou GitHub sem aprovação humana na janela nativa do Prumo, e as 7 ferramentas internas do chat permanecem estritamente somente leitura.'
};
let iaEscolhidaNoMcp = null;
let gradienteDaIa = 0;

function anexarFilhos(no, ...itens) {
  const limpos = itens.flat().filter((f) => f != null && f !== false);
  if (typeof no?.append === 'function') no.append(...limpos);
  else if (Array.isArray(no?.filhos)) no.filhos.push(...limpos);
  return no;
}

function substituirFilhos(no, ...itens) {
  const limpos = itens.flat().filter((f) => f != null && f !== false);
  if (typeof no?.replaceChildren === 'function') no.replaceChildren(...limpos);
  else if (no && typeof no === 'object') no.filhos = limpos;
  return no;
}

function instrucoesPadraoPorSo(cliente, comandoConexao) {
  const info = IAS_DO_MCP[cliente] || IAS_DO_MCP.claude;
  const cmd = comandoConexao || `${info.cli} mcp add prumo-<projeto> ...`;
  return {
    requirements: [
      'Node.js 20+ e npm disponíveis no terminal da máquina.',
      `CLI oficial instalado (${info.pacote}).`,
      `Sessão autenticada no próprio cliente (${info.login}).`,
      'Prumo QA aberto e com sessão autenticada para autorizar consultas.'
    ],
    windows: {
      install: `npm.cmd install -g ${info.pacote}`,
      authenticate: `${info.cli}.cmd`,
      connect: cmd
    },
    macos: {
      install: `npm install -g ${info.pacote}`,
      authenticate: info.login,
      connect: cmd
    },
    linux: {
      install: `npm install -g ${info.pacote}`,
      authenticate: info.login,
      connect: cmd
    }
  };
}

/** Marca de cada IA desenhada em SVG (sem imagens externas). */
function iconeDaIa(cliente, classe = 'v36a-cliente-icone') {
  const caixa = h('span', { class: classe + ' ' + cliente, 'aria-hidden': 'true' });
  if (typeof document === 'undefined' || typeof document?.createElementNS !== 'function') return caixa;
  const ns = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, ...filhos) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); anexarFilhos(e, ...filhos); return e; };
  let marca;
  if (cliente === 'claude') marca = s('svg', { viewBox: '0 0 64 64' }, ...Array.from({ length: 12 }, (_, i) => s('path', { d: 'M32 32 L' + (32 + Math.cos(i * Math.PI / 6) * (i % 2 ? 19 : 26)).toFixed(1) + ' ' + (32 + Math.sin(i * Math.PI / 6) * (i % 2 ? 19 : 26)).toFixed(1), stroke: '#d97757', 'stroke-width': 6.5, 'stroke-linecap': 'round' })));
  else if (cliente === 'copilot') marca = s('svg', { viewBox: '0 0 64 64', fill: 'none', stroke: 'currentColor', 'stroke-width': 3.6, 'stroke-linejoin': 'round' },
    s('path', { d: 'M12 34c0-11 8-18 20-18s20 7 20 18v9c0 6-9 11-20 11s-20-5-20-11z' }), s('rect', { x: 17, y: 25, width: 13, height: 11, rx: 5 }), s('rect', { x: 34, y: 25, width: 13, height: 11, rx: 5 }), s('path', { d: 'M27 45h0M37 45h0', 'stroke-width': 4.5, 'stroke-linecap': 'round' }));
  else if (cliente === 'gemini') {
    const id = 'ia-gemini-' + (++gradienteDaIa);
    marca = s('svg', { viewBox: '0 0 64 64' }, s('defs', {}, s('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, s('stop', { offset: '0', 'stop-color': '#4f8df5' }), s('stop', { offset: '.55', 'stop-color': '#9168c0' }), s('stop', { offset: '1', 'stop-color': '#d6645d' }))),
      s('path', { d: 'M32 5c1.6 14.4 12.6 25.4 27 27-14.4 1.6-25.4 12.6-27 27-1.6-14.4-12.6-25.4-27-27C19.4 30.4 30.4 19.4 32 5z', fill: 'url(#' + id + ')' }));
  } else marca = s('svg', { viewBox: '0 0 64 64' }, ...Array.from({ length: 6 }, (_, i) => s('rect', { x: 26, y: 9, width: 12, height: 30, rx: 6, fill: 'none', stroke: 'currentColor', 'stroke-width': 3.4, transform: 'rotate(' + i * 60 + ' 32 32)' })));
  anexarFilhos(caixa, marca); return caixa;
}

function usoObservadoEhRecente(c) {
  if (!c?.lastObserved) return false;
  if (c.recentUse === false) return false;
  if (c.recentUse === true) return true;
  const ts = Date.parse(c.lastObserved.at);
  return Number.isFinite(ts) && Date.now() - ts <= 15 * 60 * 1000;
}

/** Situação verdadeira da IA em linguagem simples: [classe do ponto, texto]. */
function situacaoDaIa(c) {
  if (c.configuration?.outdated || c.configuration?.code === 'CONFIGURATION_OUTDATED') return ['erro', 'Atualização necessária'];
  if (c.configuration?.incompatible || c.configuration?.code === 'CONFIGURATION_INCOMPATIBLE') return ['erro', 'Configuração incompatível'];
  if (c.state === 'ERRO') return ['erro', 'Precisa de atenção'];
  if (c.state === 'UTILIZADO') {
    const testada = c.protocolCurrent && c.lastProtocol?.state === 'VALIDADO';
    if (testada && usoObservadoEhRecente(c)) return ['ok', 'Conectada e em uso'];
    if (testada) return ['ok', 'Conectada'];
    return ['pronta', usoObservadoEhRecente(c) ? 'Configurada · uso observado, falta testar' : 'Configurada · falta testar'];
  }
  if (c.state === 'VALIDADO' && c.configuration?.found) return ['ok', 'Conectada'];
  if (c.state === 'CONFIGURADO' || c.configuration?.found) return ['pronta', 'Configurada · falta testar'];
  if (!c.installed) return ['off', 'Não instalada'];
  if (c.authState === 'NAO_AUTENTICADA') return ['pronta', 'Instalada · falta autenticar'];
  return ['pronta', 'Pronta para conectar'];
}

async function mostrarGuiaChatGPT(el, t, avisarFn, raiz, aoMudar) {
  const destinos = [
    ['tunnels', 'Abrir túneis da OpenAI Platform', 'Crie ou escolha o túnel do workspace correto.', 'Abrir túneis'],
    ['keys', 'Abrir chaves da OpenAI Platform', 'Crie uma Chave de API com Tunnels Read + Use.', 'Abrir chaves'],
    ['download', 'Baixar o cliente oficial', 'Baixe o tunnel-client para o seu sistema.', 'Baixar cliente'],
    ['connectors', 'Abrir conectores do ChatGPT', 'Adicione o túnel ao ChatGPT quando ele estiver pronto.', 'Abrir conectores'],
    ['guide', 'Ler o guia oficial', 'Consulte detalhes e limitações da OpenAI.', 'Ler guia']
  ];
  let status = { configured: false, binarySelected: false, binaryName: null, tunnelId: null, running: false, healthy: false, ready: false, message: 'Selecione o tunnel-client oficial para continuar.' };
  const apiDisponivel = typeof api !== 'undefined' && typeof api.chatgptTunelEstado === 'function' && typeof chamar === 'function';
  if (apiDisponivel) {
    const inicial = await chamar(() => api.chatgptTunelEstado());
    if (inicial) status = inicial;
    aoMudar?.(status);
  }
  const secao = h('section', { class: 'ia-mcp-chatgpt', 'data-secao': 'chatgpt', 'aria-labelledby': 'ia-mcp-chatgpt-titulo' });
  anexarFilhos(secao,
    h('div', { class: 'ia-mcp-chatgpt-cabecalho' },
      h('div', {},
        h('h2', { id: 'ia-mcp-chatgpt-titulo' }, t('ChatGPT no navegador')),
        h('p', {}, t('Conecte pelo Secure MCP Tunnel para consultar este projeto com segurança.'))),
      h('span', { class: 'ia-mcp-chatgpt-selo' }, t('Conexão privada'))));

  if (apiDisponivel) {
    const estadoRotulo = h('strong', { class: 'ia-mcp-chatgpt-estado-rotulo' });
    const estadoTexto = h('p', { class: 'ia-mcp-chatgpt-estado', role: 'status', 'aria-live': 'polite' });
    const nomeBinario = h('span', { class: 'ia-mcp-chatgpt-binario' }, status.binaryName || t('Nenhum cliente selecionado'));
    const idTunel = h('input', { type: 'text', id: 'chatgpt-tunel-id', placeholder: 'tunnel_…', autocomplete: 'off', spellcheck: 'false', value: status.tunnelId || '', 'aria-label': t('Tunnel ID') });
    const chave = h('input', { type: 'password', id: 'chatgpt-runtime-key', placeholder: t('Chave de API'), autocomplete: 'new-password', 'aria-label': t('Chave de API') });
    const selecionar = h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'chatgpt-tunel-selecionar', onclick: async () => {
      const r = await chamar(() => api.chatgptTunelSelecionarBinario());
      if (r?.selected) avisarFn(t('Cliente selecionado: {nome}', { nome: r.binaryName }));
      else if (r?.canceled) avisarFn(t('Seleção cancelada.'));
      await atualizarEstado();
    } }, t('Selecionar tunnel-client'));
    const salvar = h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'chatgpt-tunel-salvar', onclick: async () => {
      const tunnelId = String(idTunel.value || '').trim();
      const apiKey = String(chave.value || '');
      if (!tunnelId || !apiKey.trim()) { avisarFn(t('Informe o tunnel_id e a Chave de API.'), true); return; }
      salvar.disabled = true;
      const r = await chamar(() => api.chatgptTunelConfigurar(tunnelId, apiKey));
      chave.value = '';
      if (r?.configured) avisarFn(t('Configuração salva com segurança.'));
      else if (r?.canceled) avisarFn(t('Configuração cancelada.'));
      await atualizarEstado();
    } }, t('Salvar configuração'));
    const permitirAcoes = h('input', { type: 'checkbox', id: 'chatgpt-tunel-ide-supervisionada', checked: false, 'aria-label': t('Permitir ações supervisionadas') });
    const iniciar = h('button', { type: 'button', class: 'v36a-primario', id: 'chatgpt-tunel-iniciar', disabled: !raiz || !status.configured || status.running, onclick: async () => {
      iniciar.disabled = true;
      try {
        const r = await chamar(() => api.chatgptTunelIniciar(raiz, permitirAcoes.checked ? 'ide' : 'leitura'));
        if (r?.ready) avisarFn(t('Túnel ativo. Confirme as ferramentas no ChatGPT.'));
        else if (r?.started) avisarFn(t('Túnel iniciado; aguardando confirmação de prontidão.'));
      } finally { await atualizarEstado(); }
    } }, t('Iniciar túnel'));
    const parar = h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'chatgpt-tunel-parar', hidden: !status.running, onclick: async () => {
      const r = await chamar(() => api.chatgptTunelParar());
      if (r?.stopped) avisarFn(t('Túnel desconectado.'));
      await atualizarEstado();
    } }, t('Parar túnel'));
    const limpar = h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'chatgpt-tunel-limpar', onclick: async () => {
      const r = await chamar(() => api.chatgptTunelLimpar());
      if (r?.removed) { idTunel.value = ''; chave.value = ''; avisarFn(t('Configuração removida.')); }
      await atualizarEstado();
    } }, t('Remover configuração'));
    const verificar = h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'chatgpt-tunel-verificar', onclick: async () => {
      verificar.disabled = true;
      try { await atualizarEstado(); }
      finally { verificar.disabled = false; }
    } }, t('Verificar estado'));
    const conectar = h('button', { type: 'button', class: 'v36a-primario ia-mcp-chatgpt-conectar', id: 'chatgpt-tunel-conectar', onclick: async () => {
    if (!status.configured) {
      configuracaoAvancada.open = true;
      (status.binarySelected ? idTunel : selecionar).focus?.();
      return;
    }
    iniciar.click();
    } }, t('Conectar'));
    const testar = h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'chatgpt-tunel-testar', onclick: async () => {
    verificar.click();
    } }, t('Testar conexão'));
    const autorizacao = h('div', { class: 'ia-mcp-chatgpt-autorizacao' });
    const configuracaoAvancada = h('details', { class: 'ia-mcp-manual ia-mcp-chatgpt-avancado', 'data-secao': 'chatgpt-configuracao-avancada' },
    h('summary', {}, t('Configuração avançada')));
    const formulario = h('div', { class: 'ia-mcp-chatgpt-config', 'data-secao': 'chatgpt-tunel-config' },
    h('div', { class: 'ia-mcp-chatgpt-status' }, estadoRotulo, estadoTexto),
    h('div', { class: 'ia-mcp-chatgpt-binario-linha' }, h('span', {}, t('Cliente oficial')), nomeBinario, selecionar),
    h('div', { class: 'ia-mcp-chatgpt-campos' },
      h('label', { class: 'ia-mcp-chatgpt-campo' }, h('span', {}, t('Tunnel ID')), idTunel),
        h('label', { class: 'ia-mcp-chatgpt-campo' }, h('span', {}, t('Chave de API')), chave)),
      h('div', { class: 'ia-mcp-chatgpt-acoes' }, salvar, iniciar, parar, verificar, limpar),
      h('p', { class: 'ia-mcp-chatgpt-nota' }, t('A chave é criptografada pelo armazenamento seguro do sistema operacional e nunca é exibida novamente. O Prumo inicia o tunnel-client em segundo plano; pare a conexão quando não quiser mais permitir o acesso.')));
    anexarFilhos(configuracaoAvancada, formulario);
    anexarFilhos(secao,
      h('div', { class: 'ia-mcp-chatgpt-principal' },
        h('div', { class: 'ia-mcp-chatgpt-status' }, h('span', { class: 'ia-mcp-chatgpt-status-label' }, t('Estado')), estadoRotulo, estadoTexto),
        h('label', { class: 'ia-mcp-chatgpt-permissao' }, permitirAcoes,
          h('span', {}, t('Permitir ações supervisionadas (somente homologação; cada edição precisa de aprovação).'))),
        h('div', { class: 'ia-mcp-chatgpt-acoes' }, conectar, testar, parar)),
      autorizacao,
      configuracaoAvancada);

    async function atualizarEstado() {
      const novo = await chamar(() => api.chatgptTunelEstado());
      if (novo) status = novo;
      const erro = !status.configured && status.message && /inválida|indisponível|parou|não ficou pronto/i.test(status.message);
      const rotulo = status.ready ? 'Aguardando autorização'
        : status.running ? 'Preparando'
        : erro ? 'Precisa de atenção'
        : status.configured ? 'Configurado, não conectado'
        : 'Não configurado';
      estadoRotulo.textContent = t(rotulo);
      estadoTexto.textContent = t(status.ready
        ? (status.modo === 'ide' ? 'Túnel pronto para ações supervisionadas. O cliente MCP ainda precisa se conectar e autorizar cada operação.' : 'Túnel ativo e pronto. Confirme a descoberta das ferramentas no ChatGPT.')
        : status.running ? 'Iniciando a conexão segura…' : status.message);
      estadoRotulo.className = 'ia-mcp-chatgpt-estado-rotulo ' + (status.ready ? 'ok' : erro ? 'erro' : '');
      nomeBinario.textContent = status.binaryName || t('Nenhum cliente selecionado');
      if (!String(idTunel.value || '').trim() && status.tunnelId) idTunel.value = status.tunnelId;
      iniciar.disabled = !raiz || !status.configured || status.running;
      parar.hidden = !status.running;
      conectar.textContent = t(status.running ? 'Preparando…' : 'Conectar');
      conectar.disabled = status.running;
      permitirAcoes.disabled = status.running;
      if (status.running && status.modo) permitirAcoes.checked = status.modo === 'ide';
      testar.hidden = !status.configured;
      autorizacao.replaceChildren?.();
      if (status.ready) {
        anexarFilhos(autorizacao,
          h('p', { class: 'ia-mcp-chatgpt-nota' }, t('No ChatGPT, autorize este túnel e faça uma consulta. O estado só vira Conectado depois da comunicação real.')),
          h('button', { type: 'button', class: 'ia-mcp-secundario', 'data-chatgpt-destino': 'connectors', onclick: () => abrirPagina('connectors') }, t('Abrir ChatGPT')));
      }
      salvar.disabled = !String(idTunel.value || '').trim() || !String(chave.value || '').trim() || !status.binarySelected || status.running;
      selecionar.disabled = status.running;
      aoMudar?.(status);
    }
    idTunel.addEventListener?.('input', atualizarBotoes);
    chave.addEventListener?.('input', atualizarBotoes);
    atualizarBotoes();
    function atualizarBotoes() {
      salvar.disabled = !String(idTunel.value || '').trim() || !String(chave.value || '').trim() || !status.binarySelected || status.running;
    }

    async function abrirPagina(destino) {
      const resultado = await chamar(() => api.chatgptAbrirPagina(destino));
      if (resultado?.opened) avisarFn(t('Página oficial aberta no navegador.'));
      else if (resultado?.opened === false) avisarFn(t('Abertura cancelada.'));
    }
  } else {
    anexarFilhos(secao, h('p', { class: 'ia-mcp-chatgpt-nota' }, t('A configuração assistida exige uma versão atualizada do Prumo QA.')));
  }

  const passos = h('details', { class: 'ia-mcp-manual ia-mcp-chatgpt-passos', 'aria-label': t('Ajuda para conectar o ChatGPT') },
    h('summary', {}, t('Precisa de ajuda?')));
  for (const [indice, [destino, titulo, descricao, rotulo]] of destinos.entries()) {
    const botao = h('button', {
      type: 'button',
      class: 'ia-mcp-secundario ia-mcp-chatgpt-acao',
      'data-chatgpt-destino': destino,
      onclick: async () => {
        if (typeof api === 'undefined' || typeof api.chatgptAbrirPagina !== 'function' || typeof chamar !== 'function') {
          avisarFn(t('Esta ação precisa de uma versão atualizada do Prumo.'), true);
          return;
        }
        const resultado = await chamar(() => api.chatgptAbrirPagina(destino));
        if (resultado?.opened) avisarFn(t('Página oficial aberta no navegador.'));
        else if (resultado?.opened === false) avisarFn(t('Abertura cancelada.'));
      }
    }, t(rotulo));
    anexarFilhos(passos, h('div', { class: 'ia-mcp-passo', 'data-chatgpt-passo': destino },
      h('strong', {}, t(titulo)),
      h('p', {}, t(descricao)),
      botao));
  }
  anexarFilhos(secao, passos,
    h('p', { class: 'ia-mcp-chatgpt-nota' },
      t('A disponibilidade do túnel depende da sua conta e workspace do ChatGPT. O Prumo não cria o túnel na OpenAI Platform nem publica um plugin público.')));
  anexarFilhos(el, secao);
}

async function mostrarConfiguracaoMcp(el, opcoes = {}) {
  const t = typeof tr === 'function' ? tr : (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v?.[k] ?? '');
  const infoDs = typeof DS !== 'undefined' && typeof DS?.info === 'function' ? (txt, op) => DS.info(txt, op) : (txt) => h('p', { class: 'ia-mcp-dica' }, Array.isArray(txt) ? txt.join(' ') : String(txt));
  const seloFn = typeof selo === 'function' ? selo : (s) => h('span', { class: 'selo' }, String(s || ''));
  const horaFn = typeof hora === 'function' ? hora : (x) => String(x || '');
  const msFn = typeof ms === 'function' ? ms : (n) => `${n} ms`;
  const avisarFn = typeof avisar === 'function' ? avisar : () => {};
  const nav = typeof navigator !== 'undefined' && navigator ? navigator : { platform: 'Win32' };

  anexarFilhos(el, h('h1', {}, 'Conectar sua IA ao Prumo'));
  const raiz = estado?.root || null;
  if (!raiz && typeof semProjeto === 'function') anexarFilhos(el, semProjeto());

  let lista = null;
  let falhaConexoes = false;
  if (raiz && typeof chamar === 'function' && typeof api?.conexoes === 'function') {
    lista = await chamar(() => api.conexoes(raiz));
    falhaConexoes = !lista;
  } else if (!raiz && opcoes.consultarSemProjeto && typeof chamar === 'function' && typeof api?.conexoes === 'function') {
    lista = await chamar(() => api.conexoes(null));
  }
  const conexaoVazia = (id) => ({
    client: id,
    state: 'NAO_CONFIGURADO',
    installed: false,
    authenticated: false,
    authState: 'NAO_INSTALADA',
    authLabel: 'Instale o CLI oficial para autenticar neste computador.',
    automatic: false,
    requiresProject: true,
    destination: IAS_DO_MCP[id].destinoPadrao,
    command: `${IAS_DO_MCP[id].cli} mcp add prumo-<projeto> ...`,
    configuration: { found: false, matches: 0, code: 'NOT_CONFIGURED' },
    osInstructions: instrucoesPadraoPorSo(id),
    permissionsSummary: PERMISSOES_PADRAO_MCP,
    toolsUsed: [],
    problems: 0,
    notice: 'Selecione um projeto para conectar, testar, reparar ou desconectar esta IA.',
    lastProtocol: null,
    lastObserved: null
  });
  // Falha de consulta não pode apagar a tela: cada IA ausente usa o estado vazio conhecido.
  const porId = new Map((Array.isArray(lista) ? lista : []).map((c) => [c.client, c]));
  const ias = ORDEM_DAS_IAS.map((id) => porId.get(id) || conexaoVazia(id));
  iaEscolhidaNoMcp = opcoes.ia || (ias.some((c) => c.client === iaEscolhidaNoMcp) ? iaEscolhidaNoMcp : null) || (ias.find((c) => (c.state === 'UTILIZADO' && usoObservadoEhRecente(c)) || c.state === 'VALIDADO' || c.state === 'CONFIGURADO') || ias.find((c) => c.installed) || ias[0]).client;
  const plat = String(nav.platform || '');
  const windows = /Win/i.test(plat);
  const macos = /Mac/i.test(plat);
  const soAtual = windows ? 'windows' : macos ? 'macos' : 'linux';
  const copiar = (texto) => nav.clipboard?.writeText ? nav.clipboard.writeText(texto).then(() => avisarFn(t('Copiado.')), () => avisarFn(t('Não foi possível copiar.'), true)) : Promise.resolve();
  const comando = (texto, rotulo = 'Copiar comando') => h('div', { class: 'ia-mcp-comando' }, h('code', { 'data-i18n-ignore': '' }, texto), h('button', { type: 'button', class: 'ia-mcp-copiar', 'aria-label': t(rotulo), onclick: () => copiar(texto) }, t('Copiar')));
  // A conexão simples da IA é diferente das integrações técnicas por MCP.
  // Uma IA ausente da lista não pode apagar o estado de sessão devolvido pelas demais.
  let ponteLocal = (Array.isArray(lista) ? lista.find((c) => c.mcpLocal)?.mcpLocal : null) || null;
  const estadoPonte = ponteLocal;
  const avisoPonte = estadoPonte ? h('div', { class: 'ia-mcp-dica', 'data-secao': 'estado-ponte-local', 'aria-live': 'polite' }) : null;
  const atualizarPonte = estadoPonte ? h('button', { type: 'button', class: 'ia-mcp-secundario', id: 'ia-mcp-atualizar-ponte', onclick: () => recarregar() }, t('Atualizar estado')) : null;
  let estadoTunel = null;
  const guiaChatGpt = h('details', { class: 'ia-mcp-manual', 'data-secao': 'chatgpt-navegador' },
    h('summary', {}, t('Usar o Prumo no ChatGPT (navegador)')),
    h('p', { class: 'ia-mcp-dica' }, t('No ChatGPT, conecte o plugin privado do Prumo quando estiver disponível para sua conta: o aplicativo não instala plugins automaticamente. Peça listar_politicas para comprovar a conexão. Ao sair do Prumo, a sessão MCP é revogada; ao entrar novamente, a credencial local é renovada.')));
  // Dois caminhos reais, lado a lado: a chave local (o Prumo chama o provedor) e o túnel privado (a IA chama o Prumo).
  // A chave é transmitida somente ao processo principal via IPC e nunca volta à página.
  const provedoresDeApi = [
    { id: 'openai', nome: 'ChatGPT / OpenAI', curto: 'ChatGPT', empresa: 'OpenAI', icone: 'openai', pagina: 'https://platform.openai.com/api-keys' },
    { id: 'anthropic', nome: 'Claude / Anthropic', curto: 'Claude', empresa: 'Anthropic', icone: 'claude', pagina: 'https://platform.claude.com/settings/keys' },
    { id: 'gemini', nome: 'Google Gemini', curto: 'Gemini', empresa: 'Google', icone: 'gemini', pagina: 'https://aistudio.google.com/api-keys' }
  ];
  let provedorApiEscolhido = 'openai';
  let editandoChave = false; // chave salva: o campo só abre depois de "Editar chave"
  let conexoesApi = [];
  const selecionarApi = h('div', { class: 'ia-mcp-ias', 'data-secao': 'ia-api-provedores', role: 'group', 'aria-label': t('Escolher provedor da API') });
  const formularioApi = h('div', { class: 'ia-mcp-guia', 'data-secao': 'ia-api-formulario' });
  const estadoApi = h('p', { class: 'ia-mcp-resultado', 'aria-live': 'polite', 'data-secao': 'ia-api-resultado' });
  const areaModelo = h('div', { class: 'ia-mcp-guia', 'data-secao': 'ia-api-modelo' });
  const areaConsumo = h('div', { class: 'ia-mcp-guia', 'data-secao': 'ia-api-consumo', 'aria-live': 'polite' });
  const painelApi = h('section', { class: 'ia-mcp-simples', 'data-secao': 'ia-api-simples', 'aria-label': t('Escolha o provedor e conecte a chave') },
    selecionarApi, formularioApi, estadoApi,
    h('details', { class: 'ia-mcp-manual ia-mcp-chave', 'data-secao': 'ia-api-detalhes' },
      h('summary', {}, t('Modelo e consumo das chamadas')), areaModelo, areaConsumo));
  const statusRemoto = h('p', { class: 'ia-mcp-modo-status', 'data-secao': 'status-remoto', 'aria-live': 'polite' });
  const opcoesAvancadas = h('details', { class: 'ia-mcp-manual ia-mcp-tunel', id: 'ia-mcp-tunel-detalhes', 'data-secao': 'mcp-avancado' },
    h('summary', {}, t('Conexões técnicas avançadas')));
  const abrirTunel = h('button', { type: 'button', class: 'v36a-primario ia-mcp-acao', id: 'ia-mcp-abrir-tunel',
    'aria-expanded': 'false', 'aria-controls': 'ia-mcp-tunel-detalhes',
    onclick: () => {
      opcoesAvancadas.open = true;
      abrirTunel.setAttribute?.('aria-expanded', 'true');
      const reduzir = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      opcoesAvancadas.scrollIntoView?.({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
      opcoesAvancadas.querySelector?.('summary')?.focus?.({ preventScroll: true });
    } },
    t('Configurar túnel do ChatGPT'));
  opcoesAvancadas.addEventListener?.('toggle', () => abrirTunel.setAttribute?.('aria-expanded', String(!!opcoesAvancadas.open)));
  const painelLocal = h('article', { class: 'ia-mcp-modo', 'data-modo': 'local' },
    h('div', { class: 'ia-mcp-modo-cabecalho' },
      h('h2', {}, t('Usar uma IA no Prumo')), infoDs('Cole a chave do provedor para conversar aqui no Prumo. O teste verifica se o provedor aceita a chave consultando a lista de modelos. Para confirmar uma resposta, envie uma mensagem no chat. O uso conta na sua conta do provedor. Para usar a IA no chat, autorize o provedor em Ajustes do assistente.')),
    painelApi);
  const painelRemoto = h('article', { class: 'ia-mcp-modo', 'data-modo': 'remoto', hidden: true },
    h('div', { class: 'ia-mcp-modo-cabecalho' },
      h('span', { class: 'ia-mcp-modo-selo' }, t('Fora deste computador')),
      h('h2', {}, t('A IA usa o Prumo')),
      infoDs('O ChatGPT no navegador consulta este Prumo por um túnel privado, com o Prumo aberto, sessão ativa e um projeto vinculado.')),
    statusRemoto,
    h('div', { class: 'ia-mcp-remoto-acoes' }, abrirTunel, infoDs(['Nenhuma porta do roteador é aberta. Só o tunnel-client oficial, iniciado por você, alcança este Prumo.', 'O ChatGPT só consulta, sem escrever: contexto_projeto, listar_politicas, consultar_evidencias e consultar_servico.'], { rotulo: 'Sobre a segurança do túnel' })));
  const mapa = h('section', { class: 'ia-mcp-mapa', 'data-secao': 'ia-mcp-mapa', 'aria-label': t('Conexão principal da IA') }, painelLocal, painelRemoto);

  let consumoApi = null;
  const modelosPorProvedor = {};

  async function carregarApis() {
    if (typeof api?.iaApiEstado !== 'function') {
      estadoApi.textContent = t('Conexão por API indisponível nesta versão. Atualize o Prumo.');
      return;
    }
    const resultado = await chamar(() => api.iaApiEstado());
    if (!resultado) {
      conexoesApi = provedoresDeApi.map((p) => ({ id: p.id, configurada: false }));
      estadoApi.textContent = t('Não foi possível consultar as chaves agora. Confira o cofre do sistema e tente de novo.');
      desenharApis();
      return;
    }
    conexoesApi = resultado;
    if (typeof api?.iaApiConsumo === 'function') {
      try { consumoApi = await chamar(() => api.iaApiConsumo()); } catch { consumoApi = null; }
    }
    desenharApis();
    desenharConsumo();
  }

  /** Só mostra o que o provedor devolveu; sem lista, explica em vez de preencher modelos inventados. */
  async function carregarModelos(provedor) {
    if (typeof api?.iaApiModelos !== 'function') return;
    try {
      const r = await chamar(() => api.iaApiModelos(provedor));
      if (!r) { estadoApi.textContent = t('Não foi possível listar os modelos agora. A conexão e o modelo atual continuam valendo.'); return; }
      modelosPorProvedor[provedor] = Array.isArray(r.modelos) ? r.modelos : [];
      if (!modelosPorProvedor[provedor].length) estadoApi.textContent = t('O provedor não devolveu modelos para esta chave.');
    } catch {
      estadoApi.textContent = t('Não foi possível listar os modelos agora. A conexão e o modelo atual continuam valendo.');
    }
    desenharApis();
  }

  function desenharConsumo() {
    if (!consumoApi) { substituirFilhos(areaConsumo); return; }
    const totais = consumoApi.totais || {};
    const ultimo = (consumoApi.itens || [])[0];
    const lista = (mapa) => Object.entries(mapa || {}).filter(([, v]) => v?.chamadas)
      .map(([nome, v]) => `${nome}: ${v.chamadas}`).join(' · ');
    const porProvedor = lista(totais.porProvedor);
    const porModelo = lista(totais.porModelo);
    substituirFilhos(areaConsumo,
      h('strong', {}, t('Consumo das chamadas por API')),
      h('p', { class: 'ia-mcp-dica' }, consumoApi.aviso
        ? t('O registro de consumo está corrompido; nenhuma chamada é usada como prova de custo ou de uso.')
        : !totais.chamadas
          ? t('Nenhuma chamada por API registrada neste perfil do Prumo.')
          : t('{n} chamada(s) registrada(s): {ok} concluída(s) e {falhas} com falha. O Prumo mostra o uso informado pelo provedor; não estima preço nem cota.', { n: totais.chamadas, ok: totais.ok || 0, falhas: totais.falhas || 0 })),
      porProvedor ? h('p', { class: 'ia-mcp-dica' }, h('span', {}, t('Por provedor:')), ' ', h('code', { 'data-i18n-ignore': '' }, porProvedor)) : null,
      porModelo ? h('p', { class: 'ia-mcp-dica' }, h('span', {}, t('Por modelo:')), ' ', h('code', { 'data-i18n-ignore': '' }, porModelo)) : null,
      ultimo ? h('p', { class: 'ia-mcp-dica', 'data-i18n-ignore': '' }, t('Última chamada: {modelo} · {resultado} · {duracao} · {quando}', { modelo: ultimo.modelo, resultado: ultimo.resultado, duracao: msFn(ultimo.duracaoMs), quando: horaFn(ultimo.em) })) : null);
  }

  function desenharApis() {
    substituirFilhos(selecionarApi, ...provedoresDeApi.map(p => {
      const conexaoDoProvedor = conexoesApi.find(x => x.id === p.id);
      const configurado = !!conexaoDoProvedor?.configurada;
      const cofreIndisponivel = configurado && conexaoDoProvedor?.protegida === false;
      const situacao = cofreIndisponivel ? t('Chave salva · cofre indisponível') : configurado ? t('Chave salva') : t('Não conectada');
      return h('button', { type: 'button', class: 'ia-mcp-ia', 'data-provedor-api': p.id, 'data-estado': configurado && !cofreIndisponivel ? 'ok' : 'off',
        title: p.nome + ' — ' + situacao, 'aria-label': p.nome + ' — ' + situacao,
        'aria-pressed': String(provedorApiEscolhido === p.id),
        onclick: () => {
          if (provedorApiEscolhido !== p.id) { provedorApiEscolhido = p.id; editandoChave = false; estadoApi.textContent = ''; }
          desenharApis();
          selecionarApi.querySelector?.(`[data-provedor-api="${p.id}"]`)?.focus?.();
        } },
        iconeDaIa(p.icone, 'ia-mcp-icone'),
        h('span', { class: 'ia-mcp-ia-nome' }, p.curto),
        h('span', { class: 'ia-mcp-ia-estado' }, h('i', { class: configurado && !cofreIndisponivel ? 'ok' : 'off', 'aria-hidden': 'true' }), situacao));
    }));
    const atual = provedoresDeApi.find(p => p.id === provedorApiEscolhido);
    const conexaoAtual = conexoesApi.find(x => x.id === provedorApiEscolhido);
    const salva = !!conexaoAtual?.configurada;
    const cofreIndisponivel = salva && conexaoAtual?.protegida === false;
    const fechado = salva && !editandoChave; // salva e sem edição: mostra a máscara e o botão Editar, nunca o segredo
    const campo = h('input', { type: 'password', id: 'ia-api-chave', autocomplete: 'new-password', spellcheck: false, 'aria-invalid': 'false', hidden: fechado,
      placeholder: salva ? t('Cole a nova chave para substituir a salva') : t('Cole sua chave de API') });
    const botaoLigar = h('button', { type: 'button', class: 'v36a-primario ia-mcp-acao', id: 'ia-api-conectar',
      onclick: async () => {
        const chave = String(campo.value || '').trim();
        if (!chave) { estadoApi.textContent = t('Cole a chave antes de conectar.'); campo.setAttribute?.('aria-invalid', 'true'); campo.focus?.(); return; }
        campo.setAttribute?.('aria-invalid', 'false');
        botaoLigar.disabled = true;
        estadoApi.textContent = t('Validando a chave com o provedor…');
        try {
          const r = await chamar(() => api.iaApiConectar(provedorApiEscolhido, chave));
          estadoApi.textContent = r?.validada ? t('Chave válida. API respondeu e conexão foi salva no cofre.') : t('Não foi possível validar. Confira a chave e a conta.');
          if (r?.validada) { campo.value = ''; editandoChave = false; await carregarApis(); el.querySelector?.('#ia-api-testar')?.focus?.(); }
        } finally { botaoLigar.disabled = false; }
      } }, salva ? t('Salvar alteração') : t('Conectar e testar'));
    botaoLigar.hidden = fechado;
    const botaoTestar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-testar', disabled: !salva,
      onclick: async () => {
        botaoTestar.disabled = true; estadoApi.textContent = t('Verificando acesso à API…');
        try {
          const r = await chamar(() => api.iaApiTestar(provedorApiEscolhido));
          estadoApi.textContent = r?.validada ? t('API respondeu. Chave válida no momento do teste.') : t('Não foi possível validar a conexão.');
        } finally { botaoTestar.disabled = false; }
      } }, t('Testar novamente'));
    const botaoRemover = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-remover', disabled: !salva,
      onclick: async () => {
        botaoRemover.disabled = true;
        try {
          const r = await chamar(() => api.iaApiDesconectar(provedorApiEscolhido));
          if (r?.configurada === false) { estadoApi.textContent = t('Chave removida deste perfil do Prumo.'); editandoChave = false; await carregarApis(); }
        } finally { botaoRemover.disabled = false; }
      } }, t('Desconectar'));
    const obterChave = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-obterchave', onclick: async () => {
      if (typeof api?.iaApiObterChave === 'function') await chamar(() => api.iaApiObterChave(provedorApiEscolhido));
    } }, t('Abrir chaves da {empresa}', { empresa: atual.empresa }));
    const botaoEditar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-editar', onclick: () => { editandoChave = true; desenharApis(); formularioApi.querySelector?.('#ia-api-chave')?.focus?.(); } }, t('Editar chave'));
    const botaoCancelar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-cancelar', onclick: () => { campo.value = ''; editandoChave = false; desenharApis(); formularioApi.querySelector?.('#ia-api-editar')?.focus?.(); } }, t('Cancelar'));
    substituirFilhos(formularioApi,
      h('div', { class: 'ia-mcp-acoes-linha' }, h('label', { for: 'ia-api-chave' }, t('Chave de API · {ia}', { ia: atual.nome })), obterChave),
      fechado ? h('div', { class: 'ia-api-salva', 'data-secao': 'ia-api-salva' },
        h('div', { class: 'ia-api-salva-info' }, h('span', { class: 'ia-api-mascara', 'aria-hidden': 'true' }, '••••••••••••••••'), h('small', {}, t('Chave salva neste computador'))),
        h('div', { class: 'ia-mcp-acoes-linha' }, botaoEditar, botaoTestar, botaoRemover)) : null,
      campo,
      !fechado ? h('div', { class: 'ia-mcp-acoes-linha' }, botaoLigar, salva && editandoChave ? botaoCancelar : null, botaoTestar, botaoRemover) : null,
      cofreIndisponivel ? h('p', { class: 'ia-mcp-resultado erro', 'data-cofre': 'indisponivel' }, t('O cofre do sistema não está disponível agora. A chave salva continua registrada, mas não pode ser usada até o cofre voltar.')) : null,
    );
    desenharModelo(conexoesApi.find(x => x.id === provedorApiEscolhido), salva);
  }

  /** Modelo por provedor: a lista vem do provedor; a escolha vale para o chat e o padrão continua visível. */
  function desenharModelo(conexao, salva) {
    if (typeof api?.iaApiModelos !== 'function') { substituirFilhos(areaModelo); return; }
    const provedor = provedorApiEscolhido;
    const modelos = modelosPorProvedor[provedor] || [];
    const preferido = conexao?.modeloPreferido || '';
    const padrao = conexao?.modeloPadrao || '';
    const emUso = conexao?.modeloEfetivo || padrao;
    const opcoes = [h('option', { value: '' }, t('Padrão do Prumo: {modelo}', { modelo: padrao || t('não informado') }))];
    if (preferido && !modelos.includes(preferido)) opcoes.push(h('option', { value: preferido, selected: true }, preferido));
    for (const modelo of modelos) opcoes.push(h('option', { value: modelo, selected: modelo === preferido }, modelo));
    const seletor = h('select', { id: 'ia-api-modelo-escolha', disabled: !salva }, ...opcoes);
    const carregar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-modelos-carregar', disabled: !salva,
      onclick: () => carregarModelos(provedor) }, t('Ver modelos disponíveis'));
    const salvarModelo = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-api-modelo-salvar', disabled: !salva,
      onclick: async () => {
        try {
          const r = await chamar(() => api.iaApiModelo(provedor, String(seletor.value || '').trim() || null));
          estadoApi.textContent = r?.modeloEfetivo ? t('Modelo em uso: {modelo}.', { modelo: r.modeloEfetivo }) : t('Preferência de modelo atualizada.');
          await carregarApis();
        } catch { estadoApi.textContent = t('Não foi possível salvar o modelo.'); }
      } }, t('Usar este modelo'));
    substituirFilhos(areaModelo,
      h('strong', {}, t('Modelo usado pelas chamadas')),
      h('p', { class: 'ia-mcp-dica' }, t('Em uso agora: {modelo}. A lista vem do provedor; o Prumo não inventa modelos nem preços.', { modelo: emUso || t('padrão') })),
      h('div', { class: 'ia-mcp-acoes-linha' }, h('label', { for: 'ia-api-modelo-escolha' }, t('Escolher modelo')), seletor, carregar, salvarModelo),
      h('p', { class: 'ia-mcp-dica' }, t('Uma variável VARIAVEL_DO_PRUMO, VARIAVEL_DO_PRUMO ou VARIAVEL_DO_PRUMO, quando definida, vence esta escolha.')));
  }

  const escolha = h('div', { class: 'ia-mcp-ias', 'data-secao': 'ia-cli-provedores', role: 'group', 'aria-label': t('Escolha sua IA') });
  const guia = h('div', { class: 'ia-mcp-guia', 'data-secao': 'ia-cli-guia', 'aria-live': 'polite' });
  const secaoCli = h('section', { class: 'ia-mcp-cli', 'data-secao': 'ia-cli-local' },
    escolha, guia);
  anexarFilhos(opcoesAvancadas, avisoPonte, guiaChatGpt);
  await mostrarGuiaChatGPT(opcoesAvancadas, t, avisarFn, raiz, (estado) => { estadoTunel = estado; atualizarStatusRemoto(); });
  const conexoesTecnicas = h('div', { hidden: true, 'data-secao': 'mcp-conexoes-tecnicas-ocultas' }, opcoesAvancadas);
  const painelExterno = h('article', { class: 'ia-mcp-modo', 'data-modo': 'externo' },
    h('div', { class: 'ia-mcp-modo-cabecalho' },
      h('h2', {}, t('Usar o Prumo em outra IA')),
      infoDs('Você faz o pedido no assistente externo. Ele pode consultar este projeto no Prumo e solicitar ações conforme as permissões. Use o login do próprio assistente.')),
    secaoCli);
  mapa.append(painelExterno);
  anexarFilhos(el, mapa, conexoesTecnicas);
  await carregarApis();
  if (falhaConexoes) estadoApi.textContent = t('Não foi possível ler as conexões deste projeto agora. Feche e abra esta tela para tentar de novo.');

  let cartoes = [];
  function desenhar() {
    if (avisoPonte) {
      const estadoAtual = ponteLocal;
      const mensagens = {
        PRONTA: 'Ponte local pronta. Isso não confirma que o ChatGPT ou o túnel estejam conectados.',
        AGUARDANDO_LOGIN: 'Entre na sua conta no Prumo para habilitar a ponte MCP.',
        INDISPONIVEL: 'Ponte MCP indisponível. Reinicie o aplicativo e tente novamente.'
      };
      avisoPonte.setAttribute('data-estado', estadoAtual || 'INDISPONIVEL');
      substituirFilhos(avisoPonte, h('strong', {}, t('Conexão MCP do Prumo: ')), t(mensagens[estadoAtual] || mensagens.INDISPONIVEL), atualizarPonte);
    }
    cartoes = ias.map((c) => {
      const [ponto, textoEstado] = situacaoDaIa(c);
      return h('button', { type: 'button', class: 'ia-mcp-ia', 'data-ia': c.client, 'data-linha-ia': c.client, 'data-estilo-provedor': '', 'aria-pressed': String(c.client === iaEscolhidaNoMcp), onclick: () => selecionarIa(c.client) },
        iconeDaIa(c.client, 'ia-mcp-icone'),
        h('span', { class: 'ia-mcp-ia-nome', 'data-i18n-ignore': '' }, IAS_DO_MCP[c.client].nome),
        h('span', { class: 'ia-mcp-ia-estado' }, h('i', { class: ponto }), t(textoEstado)));
    });
    substituirFilhos(escolha, ...cartoes);
    const selecionada = ias.find((c) => c.client === iaEscolhidaNoMcp) || ias[0];
    substituirFilhos(guia, ...passos(selecionada));
    atualizarStatusRemoto();
  }

  // Trocar de cartão atualiza o guia sem remontar os botões: o foco do teclado permanece no cartão escolhido.
  function selecionarIa(id) {
    if (id === iaEscolhidaNoMcp) return;
    iaEscolhidaNoMcp = id;
    ias.forEach((c, i) => cartoes[i]?.setAttribute?.('aria-pressed', String(c.client === id)));
    substituirFilhos(guia, ...passos(ias.find((c) => c.client === id) || ias[0]));
  }

  // Texto e atributo do painel remoto saem da mesma precedência: sessão, ponte e, por último, o túnel.
  function atualizarStatusRemoto() {
    const ponte = ponteLocal;
    const tunel = estadoTunel;
    const remoto = ponte === 'AGUARDANDO_LOGIN' ? ['aviso', 'Entre na sua conta no Prumo para habilitar a ponte MCP.']
      : ponte === 'INDISPONIVEL' ? ['erro', 'Ponte MCP indisponível. Reinicie o aplicativo e tente novamente.']
      : tunel?.ready ? ['ok', 'Túnel ativo. Confirme a descoberta das ferramentas no ChatGPT.']
      : tunel?.running ? ['aviso', 'Túnel iniciado; aguardando confirmação de prontidão.']
      : tunel?.configured ? ['aviso', 'Túnel configurado. Inicie o túnel para conectar o ChatGPT.']
      : ['off', 'Configure o túnel para liberar o acesso do ChatGPT.'];
    statusRemoto.setAttribute?.('data-estado', ponte === 'AGUARDANDO_LOGIN' || ponte === 'INDISPONIVEL' ? ponte
      : tunel?.ready ? 'ATIVO' : tunel?.running ? 'INICIANDO' : tunel?.configured ? 'CONFIGURADO' : ponte || 'DESCONHECIDO');
    substituirFilhos(statusRemoto, h('i', { class: remoto[0], 'aria-hidden': 'true' }), t(remoto[1]));
  }

  // Quatro passos, sempre na mesma ordem; o primeiro que falta fica em destaque.
  function passos(c) {
    const ia = IAS_DO_MCP[c.client];
    const conectada = !!c.configuration?.found;
    const precisaReparo = !!(c.configuration?.outdated || c.configuration?.incompatible || c.configuration?.needsRepair || c.configuration?.code === 'CONFIGURATION_OUTDATED' || c.configuration?.code === 'CONFIGURATION_INCOMPATIBLE' || c.configuration?.code === 'CONNECTION_INSPECTION_FAILED' || c.configuration?.code === 'MCP_NODE_RUNTIME_REQUIRED');
    const testado = c.protocolCurrent && c.lastProtocol ? c.lastProtocol.state : (c.state === 'VALIDADO' ? 'VALIDADO' : null);
    const emUsoRecente = usoObservadoEhRecente(c);
    const feitos = [!!c.installed && c.authState !== 'NAO_AUTENTICADA', conectada && !precisaReparo, testado === 'VALIDADO', emUsoRecente];
    const atual = feitos.indexOf(false);
    const passo = (i, titulo, ...conteudo) => h('li', { class: 'ia-mcp-passo' + (feitos[i] ? ' feito' : '') + (i === atual ? ' atual' : ''), 'data-passo': String(i + 1) },
      h('span', { class: 'ia-mcp-num', 'aria-hidden': 'true' }, feitos[i] ? '✓' : String(i + 1)), h('div', { class: 'ia-mcp-passo-corpo' }, h('strong', {}, t(titulo)), ...conteudo));

    const instrucoesSo = c.osInstructions || instrucoesPadraoPorSo(c.client, c.command);
    const blocoSo = h('div', { class: 'ia-mcp-so-lista', 'data-so-atual': soAtual },
      ...[['windows', 'Windows', instrucoesSo.windows], ['macos', 'macOS', instrucoesSo.macos], ['linux', 'Linux', instrucoesSo.linux]].map(([idSo, nomeSo, dadosSo]) =>
        dadosSo ? h('div', { class: 'ia-mcp-so-item' + (idSo === soAtual ? ' atual' : ''), 'data-so': idSo },
          h('strong', {}, nomeSo + (idSo === soAtual ? ' (' + t('este sistema') + ')' : '')),
          h('span', { class: 'ia-mcp-dica' }, t('Instalar: '), h('code', { 'data-i18n-ignore': '' }, dadosSo.install), ' · ', t('Autenticar: '), h('code', { 'data-i18n-ignore': '' }, dadosSo.authenticate))) : null));

    const requisitos = h('div', { class: 'ia-mcp-requisitos', 'data-secao': 'requisitos-maquina' },
      h('p', { class: 'ia-mcp-dica' }, t('O que precisa estar instalado nesta máquina:')),
      h('ul', { class: 'ia-mcp-lista-requisitos' }, ...(instrucoesSo.requirements || []).map((req) => h('li', {}, t(req)))),
      blocoSo);

    const rotuloAuth = c.authLabel || { AUTENTICADA: 'Autenticada', NAO_AUTENTICADA: 'Não autenticada', NAO_COMPROVADA: 'Não comprovada', NAO_INSTALADA: 'Não instalada' }[c.authState] || 'Não verificada';
    const estadoAuth = c.authLabel ? h('p', { class: 'ia-mcp-dica', 'data-auth-state': c.authState || '' }, t(rotuloAuth)) : null;
    const instalar = c.installed
      ? [h('p', {}, t('Encontrado neste computador.')), estadoAuth, h('details', { class: 'ia-mcp-manual' }, h('summary', {}, t('Requisitos e instruções para Windows, macOS e Linux')), requisitos)]
      : [h('p', {}, t('Rode no terminal e entre na sua conta:')), comando((windows ? 'npm.cmd' : 'npm') + ' install -g ' + ia.pacote), h('p', { class: 'ia-mcp-dica' }, t('Depois abra com {cli} e faça login.', { cli: ia.cli + (windows ? '.cmd' : '') })), estadoAuth, requisitos];
    if (ia.aviso) instalar.push(infoDs(ia.aviso, { rotulo: 'Sobre o login do Gemini' }));

    const botaoConectar = h('button', { type: 'button', class: 'v36a-primario ia-mcp-acao', id: 'ia-mcp-conectar', disabled: !raiz, onclick: async () => {
      if (!raiz) { avisarFn(t('Selecione um projeto antes de conectar.'), true); return; }
      botaoConectar.disabled = true;
      const r = await chamar(() => api.conectar(raiz, c.client));
      if (r) avisarFn(r.configured ? t('Pronto! Feche e abra o {nome} de novo.', { nome: ia.nome }) : r.reason, !r.configured);
      if (r?.configured) await recarregar(); else botaoConectar.disabled = false;
    } }, t('Conectar ao Prumo'));

    const botaoReparar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-mcp-reparar', disabled: !raiz, onclick: async () => {
      if (!raiz) { avisarFn(t('Selecione um projeto antes de reparar a conexão.'), true); return; }
      botaoReparar.disabled = true;
      const acionar = typeof api.repararIntegracao === 'function' ? () => api.repararIntegracao(raiz, c.client) : () => api.conectar(raiz, c.client, 'reparar');
      const r = await chamar(acionar);
      if (r) avisarFn(r.configured ? t('Conexão do {nome} reparada com sucesso.', { nome: ia.nome }) : (r.reason || t('Não foi possível reparar a conexão.')), !r.configured);
      if (r?.configured) await recarregar(); else botaoReparar.disabled = false;
    } }, t('Reparar conexão'));

    const botaoDesconectar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-mcp-desconectar', disabled: !raiz, onclick: async () => {
      if (!raiz) { avisarFn(t('Selecione um projeto antes de desconectar.'), true); return; }
      botaoDesconectar.disabled = true;
      const acionar = typeof api.desconectarIntegracao === 'function' ? () => api.desconectarIntegracao(raiz, c.client) : () => api.conectar(raiz, c.client, 'desconectar');
      const r = await chamar(acionar);
      if (r) avisarFn(r.removed ? t('{nome} desconectado deste projeto.', { nome: ia.nome }) : (r.reason || t('Desconexão cancelada.')), !r.removed);
      if (r?.removed) await recarregar(); else botaoDesconectar.disabled = false;
    } }, t('Desconectar'));

    const motivoReparo = c.configuration?.reason
      ? h('p', { class: 'ia-mcp-resultado erro' }, t(c.configuration.reason))
      : precisaReparo ? h('p', { class: 'ia-mcp-resultado erro' }, t('A configuração atual precisa de reparo ou atualização.')) : null;

    const conectar = !raiz
      ? [h('p', { class: 'ia-mcp-dica' }, t('Selecione um projeto para conectar, reparar ou desconectar esta IA.')), c.command ? h('details', { class: 'ia-mcp-manual' }, h('summary', {}, t('Prefiro copiar o comando')), comando(c.command)) : null]
      : precisaReparo
        ? [motivoReparo, h('div', { class: 'ia-mcp-acoes-linha' }, botaoReparar, botaoDesconectar), c.command ? h('details', { class: 'ia-mcp-manual' }, h('summary', {}, t('Prefiro copiar o comando')), comando(c.command)) : null]
        : conectada
          ? [h('p', {}, t('O Prumo já está configurado no {nome}.', { nome: ia.nome })),
              testado === 'VALIDADO' ? null : h('p', { class: 'ia-mcp-dica' }, t('Configuração gravada. Execute "Testar conexão" abaixo para comprovar o funcionamento.')),
              h('p', { class: 'ia-mcp-dica' }, t('Se ele estava aberto, feche e abra de novo.')),
              h('div', { class: 'ia-mcp-acoes-linha' }, botaoReparar, botaoDesconectar)]
          : !c.installed
            ? [h('p', { class: 'ia-mcp-dica' }, t('Instale primeiro.'))]
            : c.automatic
              ? [botaoConectar, h('details', { class: 'ia-mcp-manual' }, h('summary', {}, t('Prefiro copiar o comando')), comando(c.command))]
              : [h('p', {}, t('Rode no terminal:')), comando(c.command)];

    const resultado = h('p', { class: 'ia-mcp-resultado' + (testado === 'VALIDADO' ? ' ok' : testado === 'ERRO' ? ' erro' : '') },
      testado === 'VALIDADO' && c.lastProtocol ? t(conectada ? 'Funcionando · {quando}' : 'O Prumo respondeu ao teste. Falta conectar o assistente. · {quando}', { quando: horaFn(c.lastProtocol.at) }) : testado === 'ERRO' ? t('Não respondeu. Deixe o Prumo aberto e com você conectado.') : t('Confere se o Prumo responde.'));
    const botaoTestar = h('button', { type: 'button', class: 'ia-mcp-secundario ia-mcp-acao', id: 'ia-mcp-testar', disabled: !raiz, onclick: async () => {
      if (!raiz) { avisarFn(t('Selecione um projeto antes de testar a conexão.'), true); return; }
      botaoTestar.disabled = true; resultado.textContent = t('Testando…');
      const x = await chamar(() => api.testarIntegracao(raiz, c.client));
      if (x) { Object.assign(c, x); desenhar(); } else botaoTestar.disabled = false;
    } }, t('Testar conexão'));

    const textoUltimoUso = c.lastObserved
      ? (emUsoRecente
          ? t('Última chamada: {quando} · {ferramenta}', { quando: horaFn(c.lastObserved.at), ferramenta: c.lastObserved.tool })
          : t('Último registro anterior: {quando} · {ferramenta} (sem sessão ativa recente)', { quando: horaFn(c.lastObserved.at), ferramenta: c.lastObserved.tool }))
      : t('Ainda sem chamadas do {nome}.', { nome: ia.nome });

    const usar = [h('p', {}, t('Abra o {nome} e peça, por exemplo:', { nome: ia.nome })),
      h('div', { class: 'ia-mcp-pedidos' }, PEDIDOS_DE_EXEMPLO.map((p) => h('button', { type: 'button', class: 'ia-mcp-pedido', title: t('Copiar'), onclick: () => copiar(t(p)) }, t(p)))),
      h('p', { class: 'ia-mcp-dica' }, textoUltimoUso)];

    // Grade completa de permissões vira detalhe: a tela mostra só o essencial de cara, sem textão fixo.
    const perm = c.permissionsSummary || PERMISSOES_PADRAO_MCP;
    const secaoPermissoes = h('details', { class: 'ia-mcp-manual ia-mcp-permissoes', 'data-secao': 'permissoes-mcp', 'aria-label': t('O que a integração permite consultar e o que exige aprovação') },
      h('summary', {}, t('O que esta integração pode fazer')),
      h('div', { class: 'ia-mcp-permissoes-grade' },
        h('div', { class: 'ia-mcp-permissoes-coluna', 'data-escopo': 'consulta' },
          h('strong', {}, t('Consulta permitida (somente leitura)')),
          h('ul', {}, ...(perm.readOnly || []).map((item) => h('li', {}, h('code', { 'data-i18n-ignore': '' }, item.tool), ' — ', t(item.description))))),
        h('div', { class: 'ia-mcp-permissoes-coluna', 'data-escopo': 'aprovacao' },
          h('strong', {}, t('Ações que exigem aprovação ou política do projeto')),
          h('ul', {}, ...(perm.requiresApproval || []).map((item) => h('li', {}, h('code', { 'data-i18n-ignore': '' }, item.tool), ' — ', t(item.description)))))),
      h('p', { class: 'ia-mcp-dica' }, t(perm.note || PERMISSOES_PADRAO_MCP.note)));

    // O Copilot não usa chave de API de modelo: a autenticação é a conta GitHub.
    const avisoContaGithub = c.client === 'copilot'
      ? h('p', { class: 'ia-mcp-dica' }, t('O GitHub Copilot usa autenticação pela conta GitHub; não há chave de API para este cliente.'))
      : null;

    return [
      avisoContaGithub,
      h('ol', { class: 'ia-mcp-passos', 'aria-label': t('Passos para conectar o {nome}', { nome: ia.nome }) },
        passo(1, 'Conectar', ...conectar), passo(2, 'Testar', botaoTestar, resultado)),
      h('details', { class: 'ia-mcp-manual' }, h('summary', {}, t('Instruções de instalação e uso')),
        h('ol', { class: 'ia-mcp-passos' }, passo(0, 'Instalar', ...instalar), passo(3, 'Usar', ...usar))),
      secaoPermissoes,
      h('details', { class: 'ia-mcp-tecnico' }, h('summary', {}, t('Detalhes técnicos')),
        h('dl', {},
          h('dt', {}, t('Estado')), h('dd', {}, seloFn(c.state)),
          h('dt', {}, t('Autenticação do cliente')), h('dd', {}, t(rotuloAuth)),
          h('dt', {}, t('Arquivo de configuração')), h('dd', {}, h('code', { 'data-i18n-ignore': '' }, c.destination)),
          h('dt', {}, t('Comando de conexão')), h('dd', {}, comando(c.command || '')),
          h('dt', {}, t('Último teste (SDK)')), h('dd', {}, c.lastProtocol ? `${horaFn(c.lastProtocol.at)} · ${t({ VALIDADO: 'Validado', ERRO: 'Erro' }[c.lastProtocol.state] || c.lastProtocol.state || 'Não verificado')} · ${msFn(c.lastProtocol.durationMs)}${c.protocolCurrent ? '' : ' · ' + t('escopo anterior')}` : t('não executado')),
          c.lastProtocol?.evidencias === 'NAO_AUTORIZADA' ? h('dt', {}, t('Evidências')) : null, c.lastProtocol?.evidencias === 'NAO_AUTORIZADA' ? h('dd', {}, t('não liberadas neste projeto; a conexão está válida')) : null,
          h('dt', {}, t('Ferramentas já usadas')), h('dd', {}, c.toolsUsed?.join(', ') || t('nenhuma')),
          c.problems ? h('dt', {}, t('Registros inválidos')) : null, c.problems ? h('dd', {}, String(c.problems)) : null),
        h('p', { class: 'suave' }, c.notice))];
  }

  async function recarregar() {
    if (!raiz || typeof api?.conexoes !== 'function') return;
    const novas = await chamar(() => api.conexoes(raiz)); if (!novas) return;
    for (const c of ias) Object.assign(c, novas.find((x) => x.client === c.client) || {});
    ponteLocal = novas.find((x) => x.mcpLocal)?.mcpLocal || null;
    desenhar();
  }
  desenhar();
}
