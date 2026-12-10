// A IDE usa o Monaco Editor (o mesmo do VS Code) numa workbench completa: explorador de arquivos, busca, controle de código-fonte,
// terminal, abas, painel inferior e atalhos. Os pipelines CI/CD (.github/workflows) também são editados aqui.
'use strict';
(() => {
  const F = window.PrumoFluxos; if (!F) return;
  const { vinc } = F;
  const G = window.PrumoGuiaCiCd; if (!G) return; // guia do CI/CD, compartilhado com Projetos › Conexões (frontend/projetos/guia-do-ci-cd.js)
  const { botaoComoFunciona, guiaDaIde, guiaDoCanalPublico } = G;
  const NOMES_NIVEL = { unitario: 'Unitário', integracao: 'Integração/API', funcional: 'Funcional (E2E)', regressao: 'Regressão', smoke: 'Smoke', desempenho: 'Desempenho', acessibilidade: 'Acessibilidade', indefinido: 'Não classificado' };
  const chipNivel = (t) => h('span', { class: 'tipo t-' + t }, tr(NOMES_NIVEL[t] || t));
  const chipTag = (t) => h('span', { class: 'ds-chip ds-tag' }, '@' + t);

  const ABAS = () => [['codigo', 'Código'], ['pipelines', 'Pipelines CI/CD']];

  /** Salvar pede a confirmação nativa do Windows e só grava se o arquivo não mudou fora do Prumo; o fim de linha original é preservado pelo backend. */
  const lerArquivoLocal = async (leitor, e, arquivo) => { const r = await leitor(e.id, arquivo); return r.ok ? { ok: true, ...r.data } : { ok: false, erro: r.error }; };
  /** Arquivo do GitHub: sempre somente leitura, mas com o realce do editor. */
  const lerArquivoDoGithub = (e) => async (arquivo) => {
    const res = await api.servicoConsultar(e.id, 'github', 'arquivos', {}, arquivo); if (!res.ok) return { ok: false, erro: res.error };
    const f = res.data.dados; return f?.conteudo == null ? { ok: true, vazio: f?.conteudoOmitido || 'Conteúdo indisponível' } : { ok: true, conteudo: f.conteudo, editavel: false, destacar: true, hash: null, linhas: f.conteudo.split(/\r?\n/).length };
  };
  /** Versão do package.json do projeto, lido na pasta vinculada quando há, senão no GitHub; vazia quando não se sabe. */
  async function versaoDoPackage(e) {
    try { const r = e.pastaLocal ? await lerArquivoLocal(api.ideArquivo, e, 'package.json') : await lerArquivoDoGithub(e)('package.json'); return String(JSON.parse(String(r?.conteudo || '{}')).version || ''); } catch { return ''; }
  }
  /** Entradas declaradas no workflow da aba aberta; vazias quando não há documento lido. */
  const entradasDoAberto = (aba) => (aba?.doc ? window.PrumoIde.resumoDoWorkflow(aba.doc.getValue()).entradas : []);
  /** Testes que o catálogo do código informa por arquivo (o mesmo catálogo da tela de Testes; nada é inventado). */
  async function catalogoDoCodigo(e) { const mem = memoriaDaTela('ide', e.id); mem.catalogo ||= await api.testesCatalogo(e.id).then((r) => (r.ok ? r.data : { erro: r.error })); return mem.catalogo.catalogo?.features || null; }
  const catalogoParaIde = (e) => ({
    testesDoArquivo: async (arquivo) => { const features = await catalogoDoCodigo(e); if (!features) return null; return (features.find((f) => f.arquivo === arquivo)?.testes || []).map((t) => ({ linha: t.linha, titulo: t.titulo, chips: [chipNivel(t.tipo), ...t.tags.map(chipTag), ...(t.qase || []).map((q) => h('span', { class: 'ds-chip' }, 'Qase ' + q))] })); },
    arquivosDeTeste: async () => (await catalogoDoCodigo(e))?.map((f) => ({ arquivo: f.arquivo, total: f.testes.length })) || null
  });
  const blocosDoPipeline = (p) => [h('div', { class: 'ds-bloco' }, h('h3', { class: 'ds-h' }, tr('Pipeline')), h('p', { class: 'ds-texto' }, h('strong', {}, p.nome || p.arquivo)), p.arquivo ? h('p', { class: 'ds-sub' }, p.arquivo) : null),
    DS.bloco('Quando roda', p.eventos.length ? h('div', { class: 'ds-chips' }, p.eventos.map((x) => DS.chip(x))) : h('p', { class: 'suave' }, tr('Eventos não identificados no arquivo.'))),
    DS.bloco('Jobs', p.jobs.length ? h('ol', { class: 'ds-lista' }, p.jobs.map((j) => h('li', {}, j))) : h('p', { class: 'suave' }, tr('Nenhum job identificado.')))];

  /**
   * Executar e acompanhar o workflow aberto. Mostra o repositório e o commit de cada execução; disparar e cancelar passam pela
   * confirmação nativa do Prumo (nunca pela página) e só existem com a escrita do GitHub habilitada no projeto.
   */
  function blocoExecucoesDoWorkflow(e, arquivo, entradas = []) {
    const nomeDoArquivo = String(arquivo || '').split('/').pop();
    const lista = h('div', { id: 'pipe-execucoes' }, DS.carregando('Lendo execuções…'));
    const repositorio = h('p', { class: 'ds-sub', id: 'pipe-execucoes-repo' }, '');
    const concl = (w) => (w.estado !== 'completed' ? (w.estado || '—') : (w.conclusao === 'success' ? 'PASS' : w.conclusao === 'failure' ? 'FAIL' : (w.conclusao || '—')));
    async function carregar() {
      const r = await api.servicoConsultar(e.id, 'github', 'workflows', { limite: 8 });
      if (!r.ok) { lista.replaceChildren(h('p', { class: 'suave' }, tr('Não foi possível ler as execuções. Confira a conexão do GitHub em Projetos › Conexões.'))); return; }
      repositorio.textContent = (/\/repos\/([^/]+\/[^/]+)\//.exec(r.data.endpoint || '') || [])[1] || '';
      const runs = Array.isArray(r.data.dados) ? r.data.dados : [];
      lista.replaceChildren(...(runs.length ? runs.map((w) => h('div', { class: 'ds-texto', 'data-execucao': String(w.id) },
        h('strong', {}, '#' + (w.numero ?? w.id)), ' ', w.nome || '', ' · ', w.branch || '', ' · ', h('code', {}, String(w.commit || '').slice(0, 7)), ' · ', concl(w), ' ',
        w.url ? h('a', { href: w.url, target: '_blank', rel: 'noopener noreferrer' }, tr('abrir')) : null, ' ',
        w.estado !== 'completed' ? DS.acao('Cancelar', async () => { const x = await executarOperacao(e, 'github.cancelar_execucao', { execucao: w.id }); if (x) void carregar(); }, { compacto: true }) : null)) : [h('p', { class: 'suave' }, tr('Nenhuma execução.'))]));
    }
    function executar() {
      const ref = h('input', { id: 'pipe-exec-ref', maxlength: 100, value: 'main' });
      // Workflow sem entradas declaradas continua com a lista livre; com entradas, um campo por entrada.
      const livres = entradas.length ? null : h('textarea', { id: 'pipe-exec-entradas', rows: 6, maxlength: 2000, placeholder: 'codigo_sha=...\nversao=2.23.2\npublicar=false' });
      const campos = entradas.map((x) => {
        const c = { entrada: x, digitado: false, controle: x.tipo === 'boolean' ? h('input', { type: 'checkbox', id: 'pipe-exec-' + x.nome })
          : h('input', { type: 'text', id: 'pipe-exec-' + x.nome, maxlength: 200, value: x.padrao, required: x.obrigatorio }) };
        c.controle.addEventListener('input', () => { c.digitado = true; });
        return c;
      });
      const emBranco = (c) => c.controle.isConnected && !c.digitado && !c.controle.value.trim();
      /** Só entra o que o app sabe do próprio projeto (a versão do package.json); campo tocado nunca é reescrito. Commit é sempre da pessoa: o app não sabe de qual repositório é o input. */
      async function sugerir() {
        const v = campos.find((c) => c.entrada.nome === 'versao');
        if (v && emBranco(v)) { const versao = await versaoDoPackage(e); if (versao && emBranco(v)) v.controle.value = versao; }
      }
      DS.modal('Executar ' + nomeDoArquivo, [h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() },
        DS.campo('Branch', ref, { inteiro: true, ajuda: 'O workflow precisa aceitar execução manual (workflow_dispatch).' }),
        ...(livres ? [DS.campo('Entradas (uma por linha, nome=valor)', livres, { inteiro: true, ajuda: 'Nada é publicado por aqui: publicar é decisão do próprio workflow, com as travas dele.' })]
          : campos.map((c) => DS.campo(c.entrada.nome, c.controle, { inteiro: true, ajuda: [c.entrada.descricao, c.entrada.obrigatorio ? tr('obrigatório') : ''].filter(Boolean).join(' · ') })))),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Executar…', async () => {
        const dados = {}; const faltam = [];
        if (livres) {
          for (const linha of livres.value.split('\n').map((l) => l.trim()).filter(Boolean)) { const i = linha.indexOf('='); if (i < 1) { avisar(tr('Cada entrada precisa ser nome=valor.'), true); return; } dados[linha.slice(0, i).trim()] = linha.slice(i + 1).trim(); }
        } else for (const c of campos) {
          const valor = c.entrada.tipo === 'boolean' ? String(c.controle.checked) : c.controle.value.trim();
          if (!valor && c.entrada.obrigatorio) { faltam.push(c.entrada.nome); continue; }
          if (valor) dados[c.entrada.nome] = valor;
        }
        if (faltam.length) { avisar(tr('Falta preencher as entradas obrigatórias: {n}', { n: faltam.join(', ') }), true); return; }
        const x = await executarOperacao(e, 'github.disparar_workflow', { arquivo: nomeDoArquivo, ref: ref.value.trim(), entradas: dados, pedido: crypto.randomUUID() });
        if (!x) return;
        if (x.estado === 'CONFIRMADA') { DS.fecharModal(); void carregar(); return; }
        avisar(tr('O GitHub não confirmou o disparo de {a}: {m}', { a: nomeDoArquivo, m: [x.estado, x.erro].filter(Boolean).join(' · ') }), true);
      }, { id: 'pipe-exec-enviar', primaria: true }))], { tamanho: 'md' });
      if (campos.length) void sugerir();
      ref.focus();
    }
    void carregar();
    // Ações antes da lista: o painel inferior tem altura fixa e rola, então botões no fim ficariam escondidos atrás das execuções.
    return DS.bloco('Execuções', repositorio, h('div', { class: 'ds-cab-acoes' }, DS.acao('Executar…', executar, { id: 'pipe-executar', compacto: true }), DS.acao('Atualizar', () => void carregar(), { compacto: true })), lista);
  }

  /** CI/CD remoto: lista somente workflows do GitHub, nunca todos os arquivos do projeto. */
  async function pipelinesDoGithub(e, mem, corpo) {
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide-pipelines-github', rotuloArvore: tr('Workflows do GitHub'), recursos: {}, detalhesAoAbrir: true, guia: guiaDaIde(e),
      faixa: (aba) => (aba?.arquivo && /(^|\/)homologar-e-publicar\.ya?ml$/.test(aba.arquivo) && vinc(e, 'github')?.recurso?.chave ? guiaDoCanalPublico(vinc(e, 'github').recurso.chave, { e }) : null), lerArquivo: lerArquivoDoGithub(e),
      aoAtivar: (arquivo) => { mem.pipe = { arquivo }; },
      barra: [botaoComoFunciona(e), e.pastaLocal ? DS.acao('Pipelines locais', () => { mem.pipeFonte = 'local'; void mostrar('ide'); }, { compacto: true }) : DS.acao('Trazer para editar', () => window.PrumoCodigo?.origem(e), { primaria: true, compacto: true })],
      lateral: (aba) => [DS.bloco('GitHub', h('p', { class: 'ds-texto' }, 'Versão remota — somente leitura. Para editar, trabalhe no clone local; publicar exige envio ao GitHub.')), ...(aba?.doc ? blocosDoPipeline(window.PrumoIde.resumoDoWorkflow(aba.doc.getValue())) : []), aba?.arquivo && /\.ya?ml$/i.test(aba.arquivo) ? blocoExecucoesDoWorkflow(e, aba.arquivo, entradasDoAberto(aba)) : null],
      vazio: { titulo: 'Selecione um workflow', descricao: 'Os arquivos publicados no GitHub aparecem à esquerda.' } });
    wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, 'GitHub · .github/workflows'), DS.carregando('Lendo workflows…'));
    const r = await api.servicoConsultar(e.id, 'github', 'arquivos', {}, '.github/workflows');
    if (!r.ok) { wb.definirArvore(DS.estadoTela('vazio', 'Sem workflows publicados', 'A pasta .github/workflows não existe ou não está acessível no repositório vinculado.', [], { compacto: true })); return; }
    const arquivos = (Array.isArray(r.data.dados) ? r.data.dados : []).filter((x) => x.tipo === 'file' && /\.ya?ml$/i.test(x.nome));
    if (!arquivos.length) { wb.definirArvore(DS.estadoTela('vazio', 'Nenhum pipeline publicado no GitHub.', null, [], { compacto: true })); return; }
    wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, 'GitHub · .github/workflows'), ...arquivos.map((x) => wb.botaoArquivo(x.caminho, x.nome)));
    await wb.abrir(arquivos[0].caminho);
  }

  const MODELO_PIPELINE = (nome) => `name: ${nome}\non:\n  push:\n    branches: [main]\n  pull_request:\njobs:\n  testes:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci\n      - run: npm test\n`;

  async function telaPipelines(e, mem, corpo) {
    const vg = vinc(e, 'github');
    if (vg && (mem.pipeFonte === 'github' || !e.pastaLocal)) return pipelinesDoGithub(e, mem, corpo);
    if (!e.pastaLocal) {
      corpo.append(DS.estadoTela('vazio', 'Vincule a pasta do repositório', 'Os pipelines (.github/workflows) são lidos e editados na pasta do repositório vinculada ao projeto. Vincule a pasta em Projetos.', [...(vg ? [DS.acao('Trazer o repositório do GitHub', () => window.PrumoCodigo?.origem(e), { id: 'ide-trazer', primaria: true })] : []), DS.acao('Abrir Projetos', () => mostrar('projetos'))], { id: 'pipe-sem-pasta', compacto: true }));
      if (vg || e.vinculos.length) { const legado = h('div', { id: 'pipe-github' }); corpo.append(legado); await montarAutomacoes(legado); semTitulo(legado); }
      return;
    }
    const dados = await chamar(() => api.testesPipelines(e.id)); if (!dados) return;
    const execucoes = vg ? DS.acao('Execuções no GitHub', () => { const alvo = h('div', { id: 'pipe-github' }); DS.modal('Execuções no GitHub Actions', alvo, { tamanho: 'lg' }); montarAutomacoes(alvo).then(() => semTitulo(alvo)); }, { id: 'pipe-github-abrir', compacto: true }) : null;
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide-pipelines', rotuloArvore: tr('Pipelines do repositório'), recursos: { git: true }, guia: guiaDaIde(e), ...catalogoParaIde(e),
      lerArquivo: (arquivo) => lerArquivoLocal(api.testesArquivo, e, arquivo), gravar: (arquivo, texto, hash) => api.testesGravar(e.id, arquivo, texto, hash),
      aoAtivar: (arquivo) => { mem.pipe = { arquivo }; },
      aoSalvar: async () => { const d = await chamar(() => api.testesPipelines(e.id)); if (d) dados.pipelines = d.pipelines; },
      barra: [botaoComoFunciona(e), vg ? DS.acao('Enviar ao GitHub', () => { if (wb.temAlteracoes()) { avisar(tr('Salve os arquivos antes de enviar ao GitHub.'), true); return; } window.PrumoCodigo?.publicar(e); }, { id: 'pipe-enviar', compacto: true }) : null, vg ? DS.acao('Ver no GitHub', () => { mem.pipeFonte = 'github'; void mostrar('ide'); }, { compacto: true }) : null, DS.acao('Novo pipeline', () => novoPipeline(), { id: 'pipe-novo', compacto: true, icone: 'mais' }), DS.acao('Executor das automações', () => abrirExecutor(e), { id: 'pipe-executor', compacto: true })], executarExtra: [execucoes],
      lateral: (aba) => { const p = aba && dados.pipelines.find((x) => x.arquivo === aba.arquivo); return [...(p ? blocosDoPipeline(p) : []), DS.info('Salvar altera só o arquivo deste computador. O pipeline passa a valer no GitHub depois que você enviar o repositório.')]; },
      vazio: dados.pipelines.length ? undefined : { titulo: 'Nenhum pipeline neste repositório', descricao: 'Não há arquivos em .github/workflows. Use "Novo pipeline" para criar o primeiro.' } });
    wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, tr('{n} pipeline(s)', { n: dados.pipelines.length })), ...dados.pipelines.map((p) => wb.botaoArquivo(p.arquivo, p.nome, p.arquivo.replace('.github/workflows/', ''))));
    function novoPipeline() {
      const nome = h('input', { id: 'pipe-novo-nome', maxlength: 60, placeholder: 'ci.yml' }); const titulo = h('input', { id: 'pipe-novo-titulo', maxlength: 80, value: 'CI' });
      DS.modal('Novo pipeline', [h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Nome do arquivo em .github/workflows', nome, { inteiro: true, ajuda: 'Termina em .yml ou .yaml, sem subpastas.' }), DS.campo('Nome do pipeline', titulo, { inteiro: true })),
        DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Criar…', async () => {
          const n = nome.value.trim(); if (!n) { avisar(tr('Informe o nome do arquivo.'), true); return; }
          const arquivo = '.github/workflows/' + n; const r = await chamar(() => api.testesGravar(e.id, arquivo, MODELO_PIPELINE(titulo.value.trim() || 'CI'), null)); if (!r || r.canceled) return;
          DS.fecharModal(); mem.pipe = { arquivo: r.arquivo }; void mostrar('ide');
        }, { id: 'pipe-novo-criar', primaria: true }))], { tamanho: 'md' });
      nome.focus();
    }
    const alvo = mem.pipe?.arquivo && dados.pipelines.some((x) => x.arquivo === mem.pipe.arquivo) ? mem.pipe.arquivo : dados.pipelines[0]?.arquivo; if (alvo) await wb.abrir(alvo);
  }

  async function telaCodigo(e, mem, corpo) {
    const vg = vinc(e, 'github');
    if (!e.pastaLocal && !vg) {
      corpo.append(DS.estadoTela('vazio', 'Nenhum repositório vinculado', 'Vincule uma pasta local ou um repositório GitHub em Projetos para explorar e editar o código.', [DS.acao('Criar projeto do zero', () => window.PrumoCodigo?.criar(e), { primaria: true }), DS.acao('Usar pasta existente', () => window.PrumoCodigo?.origem(e)), DS.acao('Abrir Projetos', () => mostrar('projetos'))]));
      return;
    }
    if (!e.pastaLocal) return codigoGithub(e, vg, corpo);
    const resposta = await api.ideArvore(e.id, '', { limite: 200, offset: 0 });
    if (!resposta.ok) { corpo.append(DS.estadoTela('erro', 'Não foi possível abrir o repositório', resposta.error)); return; }
    const dados = resposta.data;
    const envioEstado = h('span', { class: 'ds-sub', id: 'ide-envio-estado', role: 'status', 'aria-live': 'polite' });
    async function atualizarPublicacao() {
      const r = await api.idePublicacao(e.id);
      if (!envioEstado.isConnected) return;
      const envio = window.PrumoCodigo?.descreverEnvio?.(r);
      if (!envio) { envioEstado.textContent = r.ok ? '' : tr('Não foi possível consultar os envios.') + ' ' + r.error; envioEstado.title = envioEstado.textContent; return; }
      envioEstado.textContent = envio.texto; envioEstado.title = envio.detalhe || envio.texto;
    }
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide', rotuloArvore: tr('Pastas e arquivos do repositório'), recursos: { buscar: true, git: true }, guia: guiaDaIde(e), ...catalogoParaIde(e),
      lerArquivo: (arquivo) => lerArquivoLocal(api.ideArquivo, e, arquivo), gravar: (arquivo, texto, hash) => api.ideGravar(e.id, arquivo, texto, hash),
      aoSalvar: atualizarPublicacao,
      aoAtivar: (arquivo, linha) => { mem.ide = { arquivo, linha }; }, recarregarArvore: atualizarArvore,
      carregarArvore: async (caminho, offset = 0) => { const r = await api.ideArvore(e.id, caminho, { limite: 200, offset }); return r.ok ? r.data : { arvore: [] }; },
      estadoDoEnvio: envioEstado,
      acoesDoProjeto: [[tr('Código do projeto'), () => { if (wb.temAlteracoes()) { avisar(tr('Salve os arquivos antes de trocar a origem do código.'), true); return; } window.PrumoCodigo?.origem(e); }], [tr('Publicar no GitHub'), () => { if (wb.temAlteracoes()) { avisar(tr('Salve os arquivos antes de enviar ao GitHub.'), true); return; } window.PrumoCodigo?.publicar(e); }]],
      criarArquivo: (rel) => api.ideGravar(e.id, rel, '', null),
      terminal: { pasta: e.pastaLocal, executar: (comando) => api.ideComandoExecutar(e.id, comando), saida: (id, desde) => api.ideComandoSaida(id, desde), parar: (id) => api.ideComandoParar(id) } });
    function desenharArvore() {
      wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, dados.pasta + ' — ' + dados.quantidade + ' itens'),
        dados.proximoOffset == null ? null : DS.acao('Carregar mais itens', async () => {
          const r = await api.ideArvore(e.id, '', { limite: 200, offset: dados.proximoOffset });
          if (!r.ok) { avisar(r.error, true); return; }
          dados.arvore.push(...r.data.arvore); dados.proximoOffset = r.data.proximoOffset; desenharArvore();
        }, { compacto: true }), ...wb.arvore(dados.arvore));
      wb.filtrar();
    }
    async function atualizarArvore() {
      const r = await api.ideArvore(e.id, '', { limite: 200, offset: 0 });
      if (r.ok) { dados.arvore = r.data.arvore; dados.quantidade = r.data.quantidade; dados.proximoOffset = r.data.proximoOffset; desenharArvore(); }
    }
    desenharArvore(); void atualizarPublicacao();
    if (mem.ide?.arquivo) await wb.abrir(mem.ide.arquivo, mem.ide.linha);
  }

  async function codigoGithub(e, vg, corpo) {
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide', rotuloArvore: tr('Arquivos do repositório'), recursos: {}, guia: guiaDaIde(e), lerArquivo: lerArquivoDoGithub(e),
      acaoPrincipal: { titulo: 'Repositório do GitHub em leitura', descricao: 'Você pode navegar e abrir os arquivos. Para editar, criar testes e usar o terminal, traga uma cópia para este computador.', rotulo: tr('Trazer o repositório do GitHub'), fn: () => window.PrumoCodigo?.origem(e) } });
    async function listar(caminho, destino) {
      destino.replaceChildren(DS.carregando()); const r = await api.servicoConsultar(e.id, 'github', 'arquivos', {}, caminho || '');
      if (!r.ok) { destino.replaceChildren(DS.estadoTela('erro', 'Não foi possível ler o repositório', r.error, [], { compacto: true })); return; }
      const itens = Array.isArray(r.data.dados) ? r.data.dados : []; destino.replaceChildren(...itens.sort((a, b) => (a.tipo === b.tipo ? a.nome.localeCompare(b.nome) : a.tipo === 'dir' ? -1 : 1)).map((x) => {
        if (x.tipo === 'dir') { const det = h('details', { class: 'ds-ide-pasta', 'data-pasta': x.caminho }, h('summary', {}, DS.icone('pasta'), h('span', {}, x.nome))); const filhos = h('div'); det.append(filhos); det.addEventListener('toggle', () => { if (det.open && !filhos.childNodes.length) void listar(x.caminho, filhos); }); return det; }
        return wb.botaoArquivo(x.caminho, x.nome);
      }));
    }
    await listar('', wb.arvoreEl);
  }

  /** Abre um arquivo específico na IDE, usado por outras telas para navegar direto ao código. */
  function abrirNoCodigo(e, arquivo, linha) {
    DS.fecharModal();
    const mem = memoriaDaTela('ide', e.id);
    mem.ide = { arquivo, linha };
    (estado.sub ||= {}).ide = 'codigo';
    void mostrar('ide');
  }

  abas.ide = async (el) => {
    const e = estado.espaco;
    const itens = ABAS();
    let sub = estado.sub?.ide || 'codigo';
    if (!itens.some(([k]) => k === sub)) sub = 'codigo';
    if (!e) {
      el.append(DS.cabecalho({ titulo: 'IDE' }), barraSub('ide', itens, sub, 'sub-conteudo'), h('div', { id: 'sub-conteudo', role: 'tabpanel', tabindex: '0', 'aria-label': tr('Seção de IDE') }, DS.estadoTela('vazio', 'Nenhum projeto selecionado', 'Selecione ou crie um projeto para continuar.', [DS.acao('Ir para Projetos', () => mostrar('projetos'))])));
      return;
    }
    const mem = memoriaDaTela('ide', e.id);
    el.append(barraSub('ide', itens, sub, 'sub-conteudo'));
    const corpo = h('div', { id: 'sub-conteudo', class: 'ds-ide-cheio', role: 'tabpanel', tabindex: '0', 'aria-label': tr('Seção de IDE') });
    el.append(corpo);
    if (sub === 'pipelines') await telaPipelines(e, mem, corpo);
    else await telaCodigo(e, mem, corpo);
  };

  window.PrumoIDE = Object.freeze({ abrirNoCodigo });
})();
