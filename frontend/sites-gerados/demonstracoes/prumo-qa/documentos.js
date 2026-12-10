'use strict';
window.PrumoMarkdownDoProjeto = (() => {
  const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  /** Âncora estável e única na página: "Como publicar" vira "como-publicar"; repetição ganha sufixo. */
  function ancoraDe(texto, usadas) {
    const base = semAcento(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'topico';
    let id = base, n = 2;
    while (usadas.has(id)) id = base + '-' + (n++);
    usadas.add(id); return id;
  }

  // Conteúdo do projeto é dado: HTML cru fica desligado, links não navegam (o endereço aparece no title) e imagens não são carregadas.
  const md = window.markdownit({ html: false, linkify: false, typographer: false, breaks: false });
  const esc = md.utils.escapeHtml;
  md.renderer.rules.link_open = (tokens, i) => `<span class="doc-link" title="${esc(tokens[i].attrGet('href') || '')}">`;
  md.renderer.rules.link_close = () => '</span>';
  md.renderer.rules.image = (tokens, i) => `<span class="doc-imagem" title="${esc(tokens[i].attrGet('src') || '')}">${esc(tokens[i].content || 'imagem')}</span>`;
  md.renderer.rules.table_open = () => '<div class="doc-tabela-caixa"><table class="doc-tabela">\n';
  md.renderer.rules.table_close = () => '</table></div>\n';

  // ---------- código colorido, com cópia ----------
  const htmlDoCodigo = (lingua, texto) => {
    const colorido = window.hljs && lingua && window.hljs.getLanguage(lingua) ? window.hljs.highlight(texto, { language: lingua, ignoreIllegals: true }).value : esc(texto);
    return `<div class="doc-codigo"><div class="doc-codigo-barra"><span class="doc-codigo-lingua" data-i18n-ignore>${esc(lingua || 'texto')}</span><button type="button" class="doc-codigo-copiar"></button></div><pre><code class="hljs">${colorido}</code></pre></div>`;
  };
  function ativarCopiar(raiz) {
    raiz.querySelectorAll('.doc-codigo-copiar').forEach((botao) => {
      if (botao.dataset.pronto) return;
      botao.dataset.pronto = '1';
      botao.textContent = tr('Copiar');
      botao.addEventListener('click', async () => {
        const texto = botao.closest('.doc-codigo').querySelector('code').textContent;
        try { await navigator.clipboard.writeText(texto); botao.textContent = tr('Copiado'); } catch { botao.textContent = tr('Não copiou'); }
        setTimeout(() => { botao.textContent = tr('Copiar'); }, 1400);
      });
    });
  }
  const nodoDeCodigo = (lingua, texto) => { const t = document.createElement('template'); t.innerHTML = htmlDoCodigo(lingua, texto); return t.content.firstElementChild; };

  // ---------- referência de API (estilo Swagger) ----------
  // ```api
  // GET /projetos/{id}/documentos
  // Resumo em uma ou mais linhas.
  // parametros:
  // - id | path | texto | sim | Identificador do projeto
  // corpo:
  // { "titulo": "..." }
  // respostas:
  // - 200 | Lista de documentos
  // exemplo:
  // { "ok": true }
  const METODOS = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)\s*$/i;
  const SECOES_API = { parametros: 'parametros', parameters: 'parametros', corpo: 'corpo', body: 'corpo', respostas: 'respostas', responses: 'respostas', exemplo: 'exemplo', example: 'exemplo' };
  function lerOperacao(linhas) {
    const topo = METODOS.exec((linhas[0] || '').trim());
    if (!topo) return null;
    const op = { metodo: topo[1].toUpperCase(), caminho: topo[2], resumo: [], parametros: [], respostas: [], corpo: [], exemplo: [] };
    let atual = 'resumo';
    for (const bruta of linhas.slice(1)) {
      const marca = /^([A-Za-zçã]+):\s*$/.exec(bruta.trim());
      if (marca && SECOES_API[marca[1].toLowerCase()]) { atual = SECOES_API[marca[1].toLowerCase()]; continue; }
      if (atual === 'corpo' || atual === 'exemplo') { op[atual].push(bruta); continue; }
      if (!bruta.trim()) continue;
      if (atual === 'resumo') { op.resumo.push(bruta.trim()); continue; }
      op[atual].push(bruta.replace(/^\s*[-*]\s*/, '').split('|').map((c) => c.trim()));
    }
    return op;
  }
  const corDoStatus = (s) => (/^2/.test(s) ? 'ok' : /^3/.test(s) ? 'info' : /^4/.test(s) ? 'aviso' : /^5/.test(s) ? 'falha' : 'neutro');
  const caminhoComDestaque = (caminho) => caminho.split(/(\{[^}]+\})/).map((p) => (p.startsWith('{') ? h('span', { class: 'doc-api-param' }, p) : p));
  const textoEmLinha = (s) => { const t = document.createElement('template'); t.innerHTML = md.renderInline(s); return [...t.content.childNodes]; };
  function blocoDeApi(op) {
    const secao = (titulo, ...filhos) => h('section', { class: 'doc-api-secao' }, h('h4', {}, tr(titulo)), ...filhos);
    const partes = [];
    if (op.parametros.length) {
      partes.push(secao('Parâmetros', h('div', { class: 'doc-tabela-caixa' }, h('table', { class: 'doc-tabela' },
        h('thead', {}, h('tr', {}, ...['Nome', 'Em', 'Tipo', 'Obrigatório', 'Descrição'].map((c) => h('th', {}, tr(c))))),
        h('tbody', {}, ...op.parametros.map((p) => h('tr', {},
          h('td', {}, h('code', {}, p[0] || '—')), h('td', {}, p[1] || '—'), h('td', {}, p[2] || '—'),
          h('td', {}, /^(sim|yes|true|obrigat)/i.test(p[3] || '') ? h('span', { class: 'doc-api-obrig' }, tr('obrigatório')) : h('span', { class: 'suave' }, tr('opcional'))),
          h('td', {}, ...textoEmLinha(p.slice(4).join(' | ') || '—')))))))));
    }
    if (op.corpo.length) partes.push(secao('Corpo da requisição', nodoDeCodigo('json', op.corpo.join('\n'))));
    if (op.respostas.length) {
      partes.push(secao('Respostas', h('ul', { class: 'doc-api-respostas' }, ...op.respostas.map((r) => h('li', {},
        h('span', { class: 'doc-api-status ' + corDoStatus(r[0] || '') }, r[0] || '—'), h('span', {}, ...textoEmLinha(r.slice(1).join(' | ') || '')))))));
    }
    if (op.exemplo.length) partes.push(secao('Exemplo', nodoDeCodigo('json', op.exemplo.join('\n'))));
    const cabeca = h('summary', { class: 'doc-api-cabeca' },
      h('span', { class: 'doc-api-metodo', 'data-i18n-ignore': '' }, op.metodo),
      h('code', { class: 'doc-api-caminho', 'data-i18n-ignore': '' }, ...caminhoComDestaque(op.caminho)),
      op.resumo.length ? h('span', { class: 'doc-api-resumo' }, ...textoEmLinha(op.resumo[0])) : null);
    const noApi = h('details', { class: 'doc-api m-' + op.metodo.toLowerCase(), open: '' }, cabeca,
      h('div', { class: 'doc-api-corpo' }, ...op.resumo.slice(1).map((l) => h('p', {}, ...textoEmLinha(l))), ...partes));
    ativarCopiar(noApi);
    return noApi;
  }

  // ---------- passos extras do markdown-it: âncoras nos títulos e avisos "> [!NOTA] …" ----------
  const TIPOS_DE_AVISO = { NOTA: ['nota', 'Nota'], NOTE: ['nota', 'Nota'], DICA: ['dica', 'Dica'], TIP: ['dica', 'Dica'], AVISO: ['aviso', 'Atenção'], WARNING: ['aviso', 'Atenção'], PERIGO: ['perigo', 'Perigo'], DANGER: ['perigo', 'Perigo'] };
  let titulos = []; let operacoes = [];
  md.renderer.rules.fence = (tokens, i) => {
    const t = tokens[i]; const lingua = (t.info || '').trim().split(/\s+/)[0].toLowerCase();
    if (lingua === 'api') { const op = lerOperacao(t.content.split(/\r?\n/)); if (op) { operacoes.push(op); return `<div data-api="${operacoes.length - 1}"></div>\n`; } }
    return htmlDoCodigo(lingua, t.content.replace(/\n$/, '')) + '\n';
  };
  md.core.ruler.push('prumo_documentos', (estadoDoNucleo) => {
    const t = estadoDoNucleo.tokens; const usadas = new Set();
    for (let i = 0; i < t.length; i++) {
      if (t[i].type === 'heading_open') {
        const texto = (t[i + 1].children || []).filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('');
        const id = ancoraDe(texto, usadas);
        t[i].attrSet('id', id); t[i].attrJoin('class', 'doc-titulo');
        titulos.push({ id, texto: texto.trim(), nivel: Number(t[i].tag.slice(1)) });
      }
      if (t[i].type === 'blockquote_open' && t[i + 1] && t[i + 1].type === 'paragraph_open' && t[i + 2] && t[i + 2].type === 'inline') {
        const marca = /^\[!([A-Za-z]+)\]\s*/.exec(t[i + 2].content);
        const tipo = marca && TIPOS_DE_AVISO[marca[1].toUpperCase()];
        if (!tipo) continue;
        t[i + 2].content = t[i + 2].content.slice(marca[0].length);
        const primeiro = t[i + 2].children && t[i + 2].children[0];
        if (primeiro && primeiro.type === 'text') primeiro.content = primeiro.content.replace(/^\[!([A-Za-z]+)\]\s*/, '');
        t[i].tag = 'aside'; t[i].attrJoin('class', 'doc-aviso-bloco ' + tipo[0]); t[i].attrSet('data-titulo', tr(tipo[1]));
        for (let j = i + 1; j < t.length; j++) if (t[j].type === 'blockquote_close' && t[j].level === t[i].level) { t[j].tag = 'aside'; break; }
      }
    }
  });

  /** Markdown do projeto → { nos, titulos }: nós prontos para anexar e a lista de títulos para o índice da página. */
  function renderizar(corpo) {
    titulos = []; operacoes = [];
    const modelo = document.createElement('template');
    modelo.innerHTML = md.render(String(corpo || ''));
    modelo.content.querySelectorAll('[data-api]').forEach((lugar) => lugar.replaceWith(blocoDeApi(operacoes[Number(lugar.getAttribute('data-api'))])));
    ativarCopiar(modelo.content);
    return { nos: [...modelo.content.childNodes], titulos };
  }
  return { renderizar, ancoraDe };
})();
'use strict';
window.PrumoDocFormatos = (() => {
  const uid = () => Math.random().toString(36).slice(2, 10);
  const Md = () => window.PrumoMarkdownDoProjeto;

  /** Catálogo na ordem do menu "Nova página". Os nomes passam por tr() na hora de montar, para seguir o idioma da janela. */
  const catalogo = () => [
    { id: 'doc', icone: '▤', nome: tr('Página livre'), desc: tr('Escreva e componha blocos') },
    { id: 'markdown', icone: '#', nome: tr('Markdown'), desc: tr('Texto em Markdown com prévia ao vivo') },
    { id: 'api', icone: '⌘', nome: tr('Referência de API'), desc: tr('Endpoints, parâmetros e respostas') },
    { id: 'flow', icone: '⌁', nome: tr('Fluxograma'), desc: tr('Etapas, decisões e conexões') },
    { id: 'slides', icone: '▣', nome: tr('Apresentação'), desc: tr('Slides e elementos posicionáveis') },
    { id: 'report', icone: '▥', nome: tr('Relatório'), desc: tr('Indicadores, dados e análise') },
    { id: 'alert', icone: '♧', nome: tr('Comunicado / alerta'), desc: tr('Severidade, impacto e orientações') },
    { id: 'sheet', icone: '▦', nome: tr('Tabela / planilha'), desc: tr('Células e exportação CSV') },
    { id: 'guide', icone: '☷', nome: tr('Guia passo a passo'), desc: tr('Procedimentos e instruções') },
    { id: 'benefit', icone: '◇', nome: tr('Funcionalidade / benefício'), desc: tr('Visão para os usuários') },
    { id: 'checklist', icone: '☑', nome: tr('Checklist'), desc: tr('Atividades e acompanhamento') },
    { id: 'adr', icone: '⌬', nome: tr('Decisão técnica'), desc: tr('Contexto, escolha e consequências') },
    { id: 'note', icone: '✎', nome: tr('Nota rápida'), desc: tr('Blocos livres, sem estrutura fixa') }
  ];
  const formato = (id) => catalogo().find((f) => f.id === id) || catalogo()[0];

  /** Conteúdo inicial de cada formato (as chaves são as do contrato do backend). */
  const vazio = (tipo) => ({
    doc: { blocos: [] }, note: { blocos: [] }, markdown: {},
    api: { autenticacao: 'Bearer', base: '', rotas: [] }, flow: { nos: [], ligacoes: [] }, slides: { slides: [{ id: uid(), elementos: [] }] },
    report: { periodo: '', situacao: 'Em elaboração', indicadores: [], analise: '', riscos: '', proximos: '' },
    alert: { severidade: 'Informativo', publico: '', impacto: '', acao: '', detalhes: '', linha: [] },
    sheet: { colunas: ['A', 'B', 'C'], linhas: [['', '', ''], ['', '', '']] },
    guide: { publico: '', preRequisitos: '', passos: [] },
    benefit: { publico: '', problema: '', valor: '', como: '', restricoes: '', perguntas: [] },
    checklist: { itens: [] }, adr: { situacao: 'Proposta', contexto: '', decisao: '', alternativas: [], consequencias: '' }
  }[tipo] || { blocos: [] });

  const modeloMarkdown = '# Título da página\n\nEscreva aqui.\n';

  // ---------- controles simples ----------
  const rotulado = (texto, controle, classe) => h('div', { class: 'doc-forma-campo' + (classe ? ' ' + classe : '') }, h('label', {}, texto), controle);
  // Campo de texto é área que cresce com o que se escreve: com `<input>` de uma linha o texto passava
  // do quadro e a pessoa editava sem ver o começo — a edição tinha de bater com a leitura.
  const entrada = (valor, aoMudar, { linhas, aviso, maximo } = {}) => {
    const minLines = Number(linhas) > 1 ? Number(linhas) : 1;
    const c = h('textarea', { class: 'doc-campo', rows: String(minLines), ...(maximo ? { maxlength: String(maximo) } : {}), placeholder: aviso || '' });
    c.value = valor ?? '';
    if (minLines > 1) c.style.minHeight = minLines + 'lh';
    c.addEventListener('input', () => aoMudar(c.value));
    return c;
  };
  const seletor = (opcoes, valor, aoMudar) => {
    const c = h('select', { class: 'doc-campo' }, ...opcoes.map(([v, r]) => h('option', { value: v }, r)));
    c.value = valor; if (c.value !== valor && opcoes.length) { c.value = opcoes[0][0]; }
    c.addEventListener('change', () => aoMudar(c.value));
    return c;
  };
  const mover = (lista, i, d) => { const j = i + d; if (j >= 0 && j < lista.length) [lista[i], lista[j]] = [lista[j], lista[i]]; };
  const botaoIcone = (texto, titulo, fn) => h('button', { type: 'button', class: 'doc-mini', title: titulo, 'aria-label': titulo, onclick: fn, 'data-i18n-ignore': '' }, texto);

  /** Lista editável de itens: cada coluna é um controle; o botão no fim acrescenta um item. */
  function listaEditavel(itens, colunas, novo, rotuloAdicionar, mudou) {
    const caixa = h('div', { class: 'doc-lista' });
    const pintar = () => {
      caixa.textContent = '';
      itens.forEach((item, i) => {
        const celulas = colunas.map((col) => {
          let c;
          if (col.tipo === 'marca') { c = h('input', { type: 'checkbox', class: 'doc-marca', 'aria-label': col.rotulo }); c.checked = !!item[col.chave]; c.addEventListener('change', () => { item[col.chave] = c.checked; mudou(); }); }
          else if (col.tipo === 'select') c = seletor(col.opcoes, item[col.chave], (v) => { item[col.chave] = v; mudou(); });
          else c = entrada(item[col.chave], (v) => { item[col.chave] = v; mudou(); }, { linhas: col.tipo === 'area' ? 2 : 1, aviso: col.rotulo });
          const celula = h('div', { class: 'doc-lista-celula' }, c);
          if (col.largura) celula.style.flex = '0 0 ' + col.largura; // a política de segurança bloqueia o atributo style: só a API de estilos do DOM vale
          return celula;
        });
        caixa.append(h('div', { class: 'doc-lista-linha' }, ...celulas, h('div', { class: 'doc-lista-acoes' },
          botaoIcone('↑', tr('Mover para cima'), () => { mover(itens, i, -1); mudou(); pintar(); }), botaoIcone('↓', tr('Mover para baixo'), () => { mover(itens, i, 1); mudou(); pintar(); }),
          botaoIcone('×', tr('Remover'), () => { itens.splice(i, 1); mudou(); pintar(); }))));
      });
      if (!itens.length) caixa.append(h('p', { class: 'doc-aviso' }, tr('Nada aqui ainda.')));
      caixa.append(h('div', { class: 'doc-lista-rodape' }, DS.acao(rotuloAdicionar, () => { itens.push(novo()); mudou(); pintar(); }, { compacto: true, icone: 'mais' })));
    };
    pintar();
    return caixa;
  }

  // ---------- formulários declarativos (relatório, comunicado, guia, benefício, checklist, decisão) ----------
  const esquemas = {
    report: () => [
      { chave: 'periodo', rotulo: tr('Período'), meia: true }, { chave: 'situacao', rotulo: tr('Situação'), meia: true, opcoes: [['Em elaboração', tr('Em elaboração')], ['Em acompanhamento', tr('Em acompanhamento')], ['Concluído', tr('Concluído')], ['Requer atenção', tr('Requer atenção')]] },
      { lista: 'indicadores', rotulo: tr('Indicadores'), adicionar: tr('Indicador'), novo: () => ({ id: uid(), nome: '', valor: '0', meta: '100', unidade: '%' }), colunas: [{ chave: 'nome', rotulo: tr('Indicador') }, { chave: 'valor', rotulo: tr('Valor'), largura: '90px' }, { chave: 'meta', rotulo: tr('Meta'), largura: '90px' }, { chave: 'unidade', rotulo: tr('Unidade'), largura: '90px' }] },
      { chave: 'analise', rotulo: tr('Análise dos resultados'), area: 5 }, { chave: 'riscos', rotulo: tr('Riscos'), area: 3 }, { chave: 'proximos', rotulo: tr('Próximas ações'), area: 3 }],
    alert: () => [
      { chave: 'severidade', rotulo: tr('Severidade'), meia: true, opcoes: [['Informativo', tr('Informativo')], ['Atenção', tr('Atenção')], ['Crítico', tr('Crítico')], ['Resolvido', tr('Resolvido')]] }, { chave: 'publico', rotulo: tr('Público-alvo'), meia: true, aviso: tr('Quem receberá a comunicação') },
      { chave: 'detalhes', rotulo: tr('Descrição da mudança'), area: 3 }, { chave: 'impacto', rotulo: tr('Impacto esperado'), area: 3 }, { chave: 'acao', rotulo: tr('Ação necessária'), area: 3 },
      { lista: 'linha', rotulo: tr('Linha do tempo'), adicionar: tr('Registrar atualização'), novo: () => ({ id: uid(), texto: '' }), colunas: [{ chave: 'texto', rotulo: tr('Atualização, horário e situação') }] }],
    guide: () => [
      { chave: 'publico', rotulo: tr('Público-alvo') }, { chave: 'preRequisitos', rotulo: tr('Pré-requisitos'), area: 2 },
      { lista: 'passos', rotulo: tr('Etapas do procedimento'), adicionar: tr('Adicionar etapa'), novo: () => ({ id: uid(), titulo: tr('Nova etapa'), descricao: '' }), colunas: [{ chave: 'titulo', rotulo: tr('Nome da etapa'), largura: '34%' }, { chave: 'descricao', rotulo: tr('Descreva o que fazer'), tipo: 'area' }] }],
    benefit: () => [
      { chave: 'publico', rotulo: tr('Para quem é'), area: 2 }, { chave: 'problema', rotulo: tr('Problema que resolve'), area: 2 }, { chave: 'valor', rotulo: tr('Benefício esperado'), area: 2 }, { chave: 'como', rotulo: tr('Como utilizar'), area: 3 }, { chave: 'restricoes', rotulo: tr('Limitações e observações'), area: 2 },
      { lista: 'perguntas', rotulo: tr('Perguntas frequentes'), adicionar: tr('Pergunta'), novo: () => ({ id: uid(), pergunta: '', resposta: '' }), colunas: [{ chave: 'pergunta', rotulo: tr('Pergunta'), largura: '38%' }, { chave: 'resposta', rotulo: tr('Resposta'), tipo: 'area' }] }],
    checklist: () => [
      { lista: 'itens', rotulo: tr('Atividades'), adicionar: tr('Item'), novo: () => ({ id: uid(), texto: '', feito: false }), colunas: [{ chave: 'feito', rotulo: tr('Concluído'), tipo: 'marca', largura: '28px' }, { chave: 'texto', rotulo: tr('Descreva a tarefa') }] }],
    adr: () => [
      { chave: 'situacao', rotulo: tr('Estado da decisão'), opcoes: [['Proposta', tr('Proposta')], ['Aceita', tr('Aceita')], ['Substituída', tr('Substituída')], ['Rejeitada', tr('Rejeitada')]] },
      { chave: 'contexto', rotulo: tr('Contexto / problema'), area: 4 }, { chave: 'decisao', rotulo: tr('Decisão tomada'), area: 4 },
      { lista: 'alternativas', rotulo: tr('Alternativas consideradas'), adicionar: tr('Alternativa'), novo: () => ({ id: uid(), texto: '' }), colunas: [{ chave: 'texto', rotulo: tr('Alternativa e análise'), tipo: 'area' }] },
      { chave: 'consequencias', rotulo: tr('Consequências'), area: 3 }]
  };

  function formulario(tipo, c, mudou) {
    const caixa = h('div', { class: 'doc-forma' });
    for (const def of esquemas[tipo]()) {
      if (def.lista) { c[def.lista] ||= []; caixa.append(h('div', { class: 'doc-forma-lista' }, h('h3', { class: 'doc-sub' }, def.rotulo), listaEditavel(c[def.lista], def.colunas, def.novo, def.adicionar, mudou))); continue; }
      const controle = def.opcoes ? seletor(def.opcoes, c[def.chave], (v) => { c[def.chave] = v; mudou(); }) : entrada(c[def.chave], (v) => { c[def.chave] = v; mudou(); }, { linhas: def.area, aviso: def.aviso });
      caixa.append(rotulado(def.rotulo, controle, def.meia ? 'meia' : ''));
    }
    return caixa;
  }

  // ---------- blocos (página livre e nota rápida) ----------
  const TIPOS_DE_BLOCO = () => [['text', tr('＋ Texto')], ['heading', tr('Título')], ['subheading', tr('Subtítulo')], ['list', tr('• Lista')], ['code', tr('Código')], ['json', 'JSON'], ['xml', 'XML'], ['html', 'HTML'], ['quote', tr('Citação')], ['callout', tr('Destaque')], ['image', tr('Imagem')], ['divider', tr('Separador')]];
  const LIMITE_IMAGEM = 500 * 1024;
  const IMAGEM_OK = /^data:image\/(?:png|jpeg|webp|gif);base64,/;
  /** Línguas do bloco de código (canvas 243): rótulo e valor gravado são os mesmos, porque são identificadores técnicos. */
  const LINGUAGENS_DE_CODIGO = ['text', 'json', 'xml', 'html', 'javascript', 'typescript', 'bash', 'sql'];
  const BLOCO_CODIGO = ['code', 'json', 'xml', 'html'];

  /** Copia pelo Clipboard API e, quando ele recusa (janela sem foco ou fora de contexto seguro), por um textarea temporário. */
  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); avisar(tr('Copiado.')); return; } catch { /* cai no plano B abaixo, como no protótipo */ }
    try {
      const area = document.createElement('textarea');
      area.value = String(texto ?? '');
      document.body.append(area);
      area.select();
      let copiou = false;
      try { copiou = document.execCommand('copy') === true; } finally { area.remove(); }
      if (!copiou) throw new Error('execCommand recusou a cópia');
      avisar(tr('Copiado.'));
    } catch { avisar(tr('Selecione e copie o trecho.'), true); }
  }

  function lerImagem(arquivo, aoLer) {
    if (!arquivo || !/^image\/(png|jpeg|webp|gif)$/.test(arquivo.type)) { avisar(tr('Use PNG, JPEG, GIF ou WebP.'), true); return; }
    if (arquivo.size > LIMITE_IMAGEM) { avisar(tr('A imagem passa de 500 KB.'), true); return; }
    const leitor = new FileReader();
    leitor.onload = () => aoLer(String(leitor.result));
    leitor.readAsDataURL(arquivo);
  }

  function editorDeBlocos(c, mudou) {
    c.blocos ||= [];
    const caixa = h('div', { class: 'doc-blocos' });
    const pintar = () => {
      caixa.textContent = '';
      c.blocos.forEach((b, i) => {
        let corpo;
        const rotuloTipo = h('span', { class: 'doc-bloco-tipo', 'data-i18n-ignore': '' }, b.tipo);
        if (b.tipo === 'divider') corpo = h('hr', { class: 'doc-blocos-div' });
        else if (b.tipo === 'image') {
          const arq = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true });
          arq.onchange = () => lerImagem(arq.files[0], (url) => { b.texto = url; mudou(); pintar(); });
          corpo = h('div', { class: 'doc-blocos-imagem' }, DS.acao(tr('Escolher imagem'), () => arq.click(), { compacto: true, icone: 'clipe' }), arq,
            h('span', { class: 'doc-aviso' }, tr('Ou cole com Ctrl+V na página. PNG, JPEG, GIF ou WebP até 500 KB.')),
            IMAGEM_OK.test(b.texto || '') ? h('img', { class: 'doc-imagem-bloco', src: b.texto, alt: tr('Imagem anexada') }) : null);
        } else {
          const codigo = BLOCO_CODIGO.includes(b.tipo);
          const area = h('textarea', { class: 'doc-campo doc-bloco-texto tipo-' + b.tipo + (codigo ? ' codigo doc-codigo-area' : ''), rows: '2', spellcheck: codigo ? 'false' : 'true', placeholder: b.tipo === 'heading' ? tr('Título') : codigo ? tr('Cole ou escreva seu código aqui...') : tr('Escreva aqui...') });
          area.value = b.texto || '';
          // Sem teto de altura: o bloco cresce até caber o texto inteiro, como fica na leitura.
          const ajustar = () => { area.style.height = 'auto'; area.style.height = area.scrollHeight + 2 + 'px'; };
          area.addEventListener('input', () => { b.texto = area.value; ajustar(); mudou(); });
          setTimeout(ajustar, 0);
          // a faixa do protótipo (canvas 243): a língua à esquerda e o botão Copiar à direita, com a área embaixo
          corpo = codigo ? h('div', { class: 'doc-codigo' },
            h('div', { class: 'doc-codigo-cab' },
              b.tipo === 'code'
                ? seletor(LINGUAGENS_DE_CODIGO.map((l) => [l, l]), b.linguagem || 'text', (v) => { b.linguagem = v; mudou(); })
                : h('span', { class: 'doc-codigo-idioma', 'data-i18n-ignore': '' }, b.tipo),
              h('button', { type: 'button', class: 'doc-mini doc-codigo-copiar', onclick: () => copiar(b.texto || '') }, tr('Copiar'))),
            area) : area;
        }
        caixa.append(h('div', { class: 'doc-bloco' }, rotuloTipo, corpo,
          h('div', { class: 'doc-bloco-acoes' }, botaoIcone('↑', tr('Mover para cima'), () => { mover(c.blocos, i, -1); mudou(); pintar(); }), botaoIcone('↓', tr('Mover para baixo'), () => { mover(c.blocos, i, 1); mudou(); pintar(); }), botaoIcone('×', tr('Remover'), () => { c.blocos.splice(i, 1); mudou(); pintar(); }))));
      });
      if (!c.blocos.length) caixa.append(h('p', { class: 'doc-aviso' }, tr('Página em branco. Acrescente blocos abaixo.')));
      caixa.append(h('div', { class: 'doc-insere', role: 'toolbar', 'aria-label': tr('Acrescentar bloco') }, ...TIPOS_DE_BLOCO().map(([tipo, rotulo]) =>
        h('button', { type: 'button', class: 'doc-insere-botao', onclick: () => { c.blocos.push({ id: uid(), tipo, texto: '', ...(tipo === 'code' ? { linguagem: 'text' } : {}) }); mudou(); pintar(); caixa.querySelectorAll('textarea').forEach((x, k, todos) => { if (k === todos.length - 1) x.focus(); }); } }, rotulo))));
    };
    pintar();
    caixa.addEventListener('paste', (e) => {
      const arq = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/'));
      if (!arq) return;
      e.preventDefault();
      lerImagem(arq.getAsFile(), (url) => { c.blocos.push({ id: uid(), tipo: 'image', texto: url }); mudou(); pintar(); });
    });
    return caixa;
  }

  function lerBlocos(c) {
    const nos = [];
    for (const b of c.blocos || []) {
      const t = String(b.texto || '');
      if (b.tipo === 'divider') nos.push(h('hr'));
      else if (b.tipo === 'image') { if (IMAGEM_OK.test(t)) nos.push(h('img', { class: 'doc-imagem-bloco', src: t, alt: tr('Imagem anexada') })); }
      else if (BLOCO_CODIGO.includes(b.tipo)) nos.push(...Md().renderizar('```' + (b.tipo === 'code' ? (b.linguagem || 'text') : b.tipo) + '\n' + t.replace(/```/g, '`` `') + '\n```').nos);
      else if (!t.trim()) continue;
      else if (b.tipo === 'heading') nos.push(h('h2', {}, t));
      else if (b.tipo === 'subheading') nos.push(h('h3', {}, t));
      else if (b.tipo === 'list') nos.push(h('ul', {}, ...t.split('\n').filter(Boolean).map((l) => h('li', {}, l))));
      else if (b.tipo === 'quote') nos.push(h('blockquote', {}, h('p', {}, t)));
      else if (b.tipo === 'callout') nos.push(h('aside', { class: 'doc-aviso-bloco nota', 'data-titulo': tr('Nota') }, h('p', {}, t)));
      else nos.push(h('p', { class: 'doc-pre' }, t));
    }
    return nos;
  }

  // ---------- Markdown com prévia ----------
  function editorMarkdown(edicao, mudou) {
    const c = h('textarea', { class: 'doc-texto', spellcheck: 'false', placeholder: tr('Escreva em Markdown. Os títulos viram o índice da página.'), 'aria-label': tr('Texto em Markdown') });
    c.value = edicao.corpo || '';
    const previa = h('article', { class: 'doc-artigo doc-previa', 'aria-label': tr('Prévia') });
    let espera = null;
    const pintarPrevia = () => {
      previa.textContent = '';
      if (!c.value.trim()) { previa.append(h('p', { class: 'suave' }, tr('A prévia aparece aqui enquanto você escreve.'))); return; }
      previa.append(...Md().renderizar(c.value).nos);
    };
    c.addEventListener('input', () => { edicao.corpo = c.value; mudou(); clearTimeout(espera); espera = setTimeout(pintarPrevia, 160); });
    const inserir = (antes, depois = '', exemplo = '') => { const ini = c.selectionStart, fim = c.selectionEnd; c.setRangeText(antes + (c.value.slice(ini, fim) || exemplo) + depois, ini, fim, 'select'); edicao.corpo = c.value; mudou(); c.focus(); pintarPrevia(); };
    const botoes = [
      [tr('Título'), 'H2', () => inserir('\n## ', '\n', 'Título da seção')], [tr('Negrito'), 'B', () => inserir('**', '**', 'texto')],
      [tr('Código'), '</>', () => inserir('\n```\n', '\n```\n', 'código')], [tr('Lista'), '•', () => inserir('\n- ', '', 'item')],
      [tr('Tabela'), '▦', () => inserir('\n| Coluna | Coluna |\n| --- | --- |\n| ', ' | |\n', 'valor')], [tr('Aviso'), '!', () => inserir('\n> [!NOTA] ', '\n', 'Texto do aviso')],
      [tr('Operação de API'), 'API', () => inserir('\n```api\nGET /caminho\nO que esta operação faz.\nparametros:\n- id | path | texto | sim | Identificador\nrespostas:\n- 200 | Sucesso\n', '```\n', '')]
    ];
    const barra = h('div', { class: 'doc-formato', role: 'toolbar', 'aria-label': tr('Formatação') }, ...botoes.map(([rotulo, sigla, fn]) => h('button', { type: 'button', class: 'doc-formato-botao', title: rotulo, 'aria-label': rotulo, onclick: fn, 'data-i18n-ignore': '' }, sigla)));
    pintarPrevia();
    return h('div', {}, barra, h('div', { class: 'doc-editor-duplo' }, c, previa));
  }

  // ---------- tabela / planilha ----------
  const aspas = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lerCsv = (texto) => texto.replace(/^﻿/, '').split(/\r?\n/).filter((x) => x.length).map((linha) => {
    const saida = []; let valor = '', entre = false;
    for (let i = 0; i < linha.length; i++) {
      const ch = linha[i];
      if (ch === '"') { if (entre && linha[i + 1] === '"') { valor += '"'; i++; } else entre = !entre; }
      else if (ch === ',' && !entre) { saida.push(valor); valor = ''; } else valor += ch;
    }
    saida.push(valor); return saida;
  });
  function baixar(nome, texto, tipo) {
    const url = URL.createObjectURL(new Blob([texto], { type: tipo + ';charset=utf-8' }));
    const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  /** O CSV do protótipo (canvas 357): BOM no início, toda célula entre aspas com aspas internas duplicadas e linhas em CRLF. */
  function paraCsv(colunas, linhas) {
    return '\uFEFF' + [colunas || [], ...(linhas || [])].map((l) => (l || []).map(aspas).join(',')).join('\r\n');
  }
  function editorDePlanilha(c, mudou) {
    c.colunas ||= ['A']; c.linhas ||= [];
    const caixa = h('div', { class: 'doc-planilha' });
    const pintar = () => {
      caixa.textContent = '';
      const arq = h('input', { type: 'file', accept: '.csv,text/csv', hidden: true });
      arq.onchange = async () => {
        const f = arq.files[0]; if (!f) return;
        const linhas = lerCsv(await f.text()).slice(0, 400); if (!linhas.length) return;
        c.colunas = linhas.shift().slice(0, 30); c.linhas = linhas.map((l) => c.colunas.map((_, i) => l[i] || '')); mudou(); pintar();
      };
      const barra = h('div', { class: 'doc-acoes' },
        DS.acao(tr('Linha'), () => { c.linhas.push(c.colunas.map(() => '')); mudou(); pintar(); }, { compacto: true, icone: 'mais' }),
        DS.acao(tr('Coluna'), () => { c.colunas.push(tr('Coluna') + ' ' + (c.colunas.length + 1)); c.linhas.forEach((l) => l.push('')); mudou(); pintar(); }, { compacto: true, icone: 'mais' }),
        DS.acao(tr('Importar CSV'), () => arq.click(), { compacto: true }), arq,
        DS.acao(tr('Exportar CSV'), () => baixar('planilha-prumo.csv', paraCsv(c.colunas, c.linhas), 'text/csv'), { compacto: true }));
      const cab = h('tr', {}, h('th', {}, '#'), ...c.colunas.map((nome, i) => h('th', {}, h('div', { class: 'doc-planilha-cab' }, entrada(nome, (v) => { c.colunas[i] = v; mudou(); }, { linhas: 1 }), botaoIcone('×', tr('Remover coluna'), () => { if (c.colunas.length < 2) return; c.colunas.splice(i, 1); c.linhas.forEach((l) => l.splice(i, 1)); mudou(); pintar(); })))), h('th', {}));
      const corpo = c.linhas.map((l, r) => h('tr', {}, h('td', { class: 'suave' }, String(r + 1)), ...c.colunas.map((_, i) => h('td', {}, entrada(l[i], (v) => { l[i] = v; mudou(); }, { linhas: 1 }))), h('td', {}, botaoIcone('×', tr('Remover linha'), () => { c.linhas.splice(r, 1); mudou(); pintar(); }))));
      caixa.append(barra, h('div', { class: 'doc-tabela-caixa' }, h('table', { class: 'doc-tabela doc-planilha-tabela' }, h('thead', {}, cab), h('tbody', {}, ...corpo))));
    };
    pintar();
    return caixa;
  }

  /** O editor de cada formato; `mudou()` marca a edição como alterada. */
  function editar(edicao, mudou) {
    const c = edicao.conteudo;
    switch (edicao.tipo) {
      case 'doc': case 'note': return editorDeBlocos(c, mudou);
      case 'markdown': return editorMarkdown(edicao, mudou);
      case 'api': return window.PrumoDocApi.montar(c, { editavel: true, aoMudar: mudou, titulo: edicao.titulo, versao: edicao.versao });
      case 'sheet': return editorDePlanilha(c, mudou);
      case 'flow': return window.PrumoDocFluxo.montar(c, { editavel: true, aoMudar: mudou, titulo: edicao.titulo });
      case 'slides': return window.PrumoDocSlides.montar(c, { editavel: true, aoMudar: mudou });
      default: return formulario(edicao.tipo, c, mudou);
    }
  }

  /** Leitura do relatório: o indicador do protótipo (canvas 322), não a tabela plana do Markdown. */
  function leituraDeRelatorio(c) {
    if (!c || !Array.isArray(c.indicadores)) return null;
    const linha = (i) => {
      const unidade = String(i.unidade ?? '');
      const preenchimento = h('i');
      preenchimento.style.width = porcentagemDaMeta(i.valor, i.meta) + '%'; // só a API de estilos do DOM: o atributo style é bloqueado pela CSP
      return h('div', { class: 'doc-metrica' },
        h('strong', {}, texto(i.nome)),
        h('span', { class: 'doc-metrica-valor' }, texto(i.valor) + unidade),
        h('span', { class: 'doc-metrica-meta' }, tr('Meta') + ': ' + texto(i.meta) + unidade),
        h('span', { class: 'doc-medidor', 'aria-hidden': 'true' }, preenchimento));
    };
    return h('article', { class: 'doc-artigo doc-relatorio' },
      h('p', { class: 'doc-relatorio-periodo suave' }, tr('Período') + ': ' + texto(c.periodo) + ' · ' + tr('Situação') + ': ' + texto(c.situacao)),
      h('h3', { class: 'doc-sub' }, tr('Indicadores')),
      c.indicadores.length ? h('div', { class: 'doc-metricas' }, ...c.indicadores.map((i) => linha(i || {}))) : h('p', { class: 'doc-aviso' }, tr('Nada aqui ainda.')),
      ...blocoDeTexto(tr('Análise dos resultados'), c.analise), ...blocoDeTexto(tr('Riscos'), c.riscos), ...blocoDeTexto(tr('Próximas ações'), c.proximos));
  }

  /** Leitura do comunicado: a faixa com a cor da severidade (canvas 323) em vez do `> [!AVISO]` único do Markdown. */
  function leituraDeComunicado(c) {
    if (!c || typeof c.severidade !== 'string' || !c.severidade.trim()) return null;
    const passos = Array.isArray(c.linha) && c.linha.length
      ? [h('h3', { class: 'doc-sub' }, tr('Linha do tempo')), h('ol', { class: 'doc-comunicado-linha' }, ...c.linha.map((x) => h('li', {}, texto((x || {}).texto))))]
      : null;
    return h('article', { class: 'doc-artigo doc-comunicado' },
      h('div', { class: 'doc-comunicado-faixa ' + classeDaSeveridade(c.severidade) },
        h('strong', {}, texto(c.severidade)),
        h('span', {}, tr('Público-alvo') + ': ' + texto(c.publico))),
      ...blocoDeTexto(tr('Descrição da mudança'), c.detalhes), ...blocoDeTexto(tr('Impacto esperado'), c.impacto), ...blocoDeTexto(tr('Ação necessária'), c.acao),
      passos);
  }

  /** Leitura da planilha: a tabela montada sobre `colunas`/`linhas`, para o cabeçalho sobreviver, com a barra de exportação. */
  function leituraDePlanilha(c) {
    if (!c || !Array.isArray(c.colunas) || !c.colunas.length || !Array.isArray(c.linhas)) return null;
    const cabecalho = h('tr', {}, h('th', { scope: 'col' }, '#'), ...c.colunas.map((nome) => h('th', { scope: 'col' }, texto(nome))));
    const linhas = c.linhas.map((l, r) => h('tr', {}, h('td', { class: 'suave' }, String(r + 1)), ...c.colunas.map((_, i) => h('td', {}, texto((l || [])[i])))));
    const tabela = h('table', { class: 'doc-tabela doc-planilha-leitura-tabela' }, h('thead', {}, cabecalho), h('tbody', {}, ...linhas));
    return h('div', { class: 'doc-planilha-leitura' },
      h('div', { class: 'doc-acoes' }, DS.acao(tr('Exportar CSV'), () => baixar('planilha-prumo.csv', paraCsv(c.colunas, c.linhas), 'text/csv'), { compacto: true })),
      h('div', { class: 'doc-tabela-caixa' }, tabela),
      h('p', { class: 'doc-nota' }, tr('A edição e a importação de CSV ficam no modo de edição; arquivos XLSX exigem uma integração posterior.')));
  }

  /** Texto de leitura: célula vazia vira traço e nada é interpretado como HTML. */
  const texto = (v) => String(v ?? '').trim() || '—';
  /** Um campo longo do conteúdo, com o mesmo rótulo do formulário; vazio não imprime título. */
  const blocoDeTexto = (rotulo, valor) => {
    const t = String(valor ?? '').trim();
    return t ? [h('h3', { class: 'doc-sub' }, rotulo), h('p', { class: 'doc-pre' }, t)] : [];
  };

  /** Percentual da barra do indicador: clamp(0..100, 100*valor/meta). Meta ausente, zero ou não numérica vale 0: nada é inventado. */
  function porcentagemDaMeta(valor, meta) {
    const v = Number(String(valor ?? '').trim().replace(',', '.'));
    const m = Number(String(meta ?? '').trim().replace(',', '.'));
    if (!Number.isFinite(v) || !Number.isFinite(m) || m <= 0) return 0;
    return Math.max(0, Math.min(100, (100 * v) / m));
  }

  /** A cor da faixa do comunicado segue a severidade gravada: Crítico é falha, Resolvido é ok, o resto é aviso. */
  const classeDaSeveridade = (s) => (s === 'Crítico' ? 'critico' : s === 'Resolvido' ? 'resolvido' : 'aviso');

  /** Leitura: devolve os nós da página. Formatos visuais usam a própria tela; o resto lê o Markdown derivado do conteúdo. */
  function ler(doc) {
    const c = doc.conteudo || {};
    if (doc.tipo === 'api') return [window.PrumoDocApi.montar(c, { editavel: false, titulo: doc.titulo, versao: doc.versao })];
    if (doc.tipo === 'flow') return [window.PrumoDocFluxo.montar(c, { editavel: false, titulo: doc.titulo })];
    if (doc.tipo === 'slides') return [window.PrumoDocSlides.montar(c, { editavel: false })];
    if (doc.tipo === 'doc' || doc.tipo === 'note') return [h('article', { class: 'doc-artigo' }, ...lerBlocos(c))];
    if (doc.tipo === 'checklist') return [h('ul', { class: 'doc-checklist' }, ...(c.itens || []).map((x) => h('li', { class: x.feito ? 'feito' : '' }, h('span', { class: 'doc-check', 'aria-hidden': 'true' }, x.feito ? '☑' : '☐'), h('span', {}, x.texto || '—'))))];
    // relatório, comunicado e planilha saem do conteúdo estruturado; sem ele (página antiga ou tipo markdown) o Markdown derivado continua valendo
    if (doc.tipo === 'report') { const pronto = leituraDeRelatorio(c); if (pronto) return [pronto]; }
    if (doc.tipo === 'alert') { const pronto = leituraDeComunicado(c); if (pronto) return [pronto]; }
    if (doc.tipo === 'sheet') { const pronto = leituraDePlanilha(c); if (pronto) return [pronto]; }
    return [markdownDaPagina(doc)];
  }

  /** O corpo em Markdown derivado pelo backend, sem repetir o título e o resumo que já estão no cabeçalho da página. */
  function markdownDaPagina(doc) {
    const r = Md().renderizar(doc.corpo || '');
    const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const primeiro = r.nos[0];
    // o título e o resumo já estão no cabeçalho da página: não se repetem no texto
    if (primeiro && primeiro.tagName === 'H1' && semAcento(primeiro.textContent) === semAcento(doc.titulo)) r.nos.shift();
    if (doc.resumo && r.nos[0] && r.nos[0].tagName === 'P' && semAcento(r.nos[0].textContent) === semAcento(doc.resumo)) r.nos.shift();
    return h('article', { class: 'doc-artigo' }, ...r.nos);
  }

  return { catalogo, formato, vazio, modeloMarkdown, editar, ler, uid, baixar, paraCsv, porcentagemDaMeta, classeDaSeveridade, controles: { entrada, seletor, listaEditavel, rotulado } };
})();
'use strict';
window.PrumoDocApi = (() => {
  const METODOS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'];
  const aspas = (t) => String(t).replace(/'/g, "'\\''");

  /** Copia pelo Clipboard API e, quando ele recusa (janela sem foco ou fora de contexto seguro), por um textarea temporário. */
  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); avisar(tr('Copiado.')); return; } catch { /* cai no plano B abaixo, como no protótipo */ }
    try {
      const area = document.createElement('textarea');
      area.value = String(texto ?? '');
      document.body.append(area);
      area.select();
      let copiou = false;
      try { copiou = document.execCommand('copy') === true; } finally { area.remove(); }
      if (!copiou) throw new Error('execCommand recusou a cópia');
      avisar(tr('Copiado.'));
    } catch { avisar(tr('Selecione e copie o trecho.'), true); }
  }
  const urlDa = (c, r) => (c.base || 'https://api.exemplo.com') + (r.caminho || '/');
  const mover = (lista, i, d) => { const j = i + d; if (j >= 0 && j < lista.length) [lista[i], lista[j]] = [lista[j], lista[i]]; };

  /** cURL do protótipo (canvas 428): aspas simples viram '\'' e o corpo só entra quando não é GET nem está vazio. */
  function paraCurl(c, r) {
    const corpo = String(r.requisicao || '');
    return `curl -X ${r.metodo} '${aspas(urlDa(c, r))}' -H 'Content-Type: application/json'` + (r.metodo !== 'GET' && corpo && corpo !== '{}' ? ` --data '${aspas(corpo)}'` : '');
  }

  /** Formatador de JSON: entrada válida sai indentada em dois espaços; inválida volta com o texto original, intocado. */
  function formatarJson(texto) {
    const original = String(texto ?? '');
    try { return { texto: JSON.stringify(JSON.parse(original), null, 2), valido: true }; } catch { return { texto: original, valido: false }; }
  }

  /** Contrato OpenAPI 3.0 das rotas; `info.version` é a versão da página, como no protótipo: `String(versao || 1)`. */
  function paraOpenAPI(c, titulo, versao) {
    const exemplo = (t) => { try { return JSON.parse(t); } catch { return t; } };
    const caminhos = {};
    for (const r of (c && c.rotas) || []) {
      const caminho = r.caminho || '/';
      caminhos[caminho] ||= {};
      caminhos[caminho][String(r.metodo || 'GET').toLowerCase()] = {
        summary: r.descricao || '',
        parameters: (r.parametros || []).map((p) => ({ name: p.nome || 'parametro', in: 'query', required: /^(s|y)/i.test(String(p.obrigatorio || '')), schema: { type: p.tipo || 'string' }, description: p.descricao || '' })),
        responses: { 200: { description: tr('Exemplo de resposta'), content: { 'application/json': { example: exemplo(r.resposta) } } } }
      };
    }
    return { openapi: '3.0.3', info: { title: titulo || 'API do projeto', version: String(versao || 1) }, servers: (c && c.base) ? [{ url: c.base }] : [], paths: caminhos };
  }

  /** Baixa o contrato em openapi.json. */
  function exportarOpenApi(c, titulo, versao) {
    window.PrumoDocFormatos.baixar('openapi.json', JSON.stringify(paraOpenAPI(c, titulo, versao), null, 2), 'application/json');
  }

  function montar(c, { editavel, aoMudar, titulo, versao } = {}) {
    const { entrada, seletor, rotulado } = window.PrumoDocFormatos.controles;
    const uid = window.PrumoDocFormatos.uid;
    c.rotas ||= [];
    const mudou = () => { if (aoMudar) aoMudar(); };
    const s = { ativa: c.rotas[0]?.id || null, aba: 'parametros' };
    const raiz = h('div', { class: 'api-shell' + (editavel ? '' : ' leitura') });

    const botaoTexto = (rotulo, fn, titulo2) => h('button', { type: 'button', class: 'api-copiar', title: titulo2 || rotulo, onclick: fn }, rotulo);
    const cabecalhoDoPainel = (rotulo, ...acoes) => h('div', { class: 'api-painel-cab' }, h('span', {}, rotulo), ...acoes);
    const bloco = (texto) => h('pre', { class: 'api-bloco' }, h('code', { 'data-i18n-ignore': '' }, texto));
    const botaoMini = (simbolo, titulo, fn) => h('button', { type: 'button', class: 'doc-mini', title: titulo, 'aria-label': titulo, onclick: fn, 'data-i18n-ignore': '' }, simbolo);

    /** Colunas da tabela técnica (canvas 268): Campo / Tipo / Req. / Descrição. */
    const colunasTecnicas = [
      { chave: 'nome', rotulo: tr('Campo'), classe: 'api-col-campo' },
      { chave: 'tipo', rotulo: tr('Tipo'), classe: 'api-col-tipo' },
      { chave: 'obrigatorio', rotulo: tr('Req.'), titulo: tr('Obrigatório'), aviso: tr('Sim / Não'), classe: 'api-col-req' },
      { chave: 'descricao', rotulo: tr('Descrição'), classe: 'api-col-descricao' }
    ];

    /** Parâmetros e headers lidos como tabela com cabeçalho; na edição cada célula é um campo e a linha ganha mover e remover. */
    function tabelaTecnica(rota, chave) {
      const itens = rota[chave] ||= [];
      if (!editavel && !itens.length) return h('p', { class: 'doc-aviso' }, tr('Nada aqui ainda.'));
      const caixa = h('div', {});
      const linha = (item, i) => h('tr', {},
        ...colunasTecnicas.map((col) => {
          const td = h('td', {});
          if (!editavel) { td.append(item[col.chave] || '—'); return td; }
          const campo = entrada(item[col.chave], (v) => { item[col.chave] = v; mudou(); }, { aviso: col.aviso });
          campo.setAttribute('aria-label', col.titulo || col.rotulo);
          td.append(campo);
          return td;
        }),
        ...(editavel ? [h('td', { class: 'api-col-acoes' },
          botaoMini('↑', tr('Mover para cima'), () => { mover(itens, i, -1); mudou(); pintar(); }),
          botaoMini('↓', tr('Mover para baixo'), () => { mover(itens, i, 1); mudou(); pintar(); }),
          botaoMini('×', tr('Remover'), () => { itens.splice(i, 1); mudou(); pintar(); }))] : []));
      const pintar = () => {
        caixa.textContent = '';
        caixa.append(h('div', { class: 'doc-tabela-caixa' }, h('table', { class: 'doc-tabela api-tabela-tecnica' },
          h('thead', {}, h('tr', {}, ...colunasTecnicas.map((col) => h('th', { class: col.classe, scope: 'col' }, col.rotulo)), ...(editavel ? [h('th', { class: 'api-col-acoes', scope: 'col' })] : []))),
          h('tbody', {}, ...itens.map(linha)))));
        if (editavel) caixa.append(h('div', { class: 'api-tabela-rodape' },
          DS.acao(tr('Campo'), () => { itens.push({ id: uid(), nome: '', tipo: 'string', obrigatorio: 'Não', descricao: '' }); mudou(); pintar(); }, { compacto: true, icone: 'mais' })));
      };
      pintar();
      return caixa;
    }

    function painelTecnico(rota) {
      if (s.aba === 'parametros' || s.aba === 'cabecalhos') return tabelaTecnica(rota, s.aba);
      if (!editavel) return bloco(rota[s.aba] || '{}');
      const area = entrada(rota[s.aba], (v) => { rota[s.aba] = v; mudou(); }, { area: true, linhas: 10 });
      area.classList.add('codigo'); area.spellcheck = false;
      return h('div', {}, cabecalhoDoPainel(s.aba === 'requisicao' ? tr('Corpo / JSON') : tr('Resposta'),
        botaoTexto(tr('Formatar JSON'), () => {
          const formatado = formatarJson(area.value);
          if (!formatado.valido) { avisar(tr('JSON inválido; nada foi alterado.'), true); return; }
          if (area.value !== formatado.texto) { area.value = formatado.texto; rota[s.aba] = formatado.texto; mudou(); }
          avisar(tr('JSON formatado.'));
        })), area);
    }

    function previa(rota) {
      return h('aside', { class: 'api-previa', 'aria-label': tr('Requisição') },
        cabecalhoDoPainel(tr('Requisição'), botaoTexto(tr('Copiar cURL'), () => copiar(paraCurl(c, rota)))),
        bloco(`${rota.metodo} ${urlDa(c, rota)}\nAuthorization: ${c.autenticacao || '—'}`),
        cabecalhoDoPainel(tr('Exemplo de resposta'), botaoTexto(tr('Copiar'), () => copiar(rota.resposta || '{}'))), bloco(rota.resposta || '{}'),
        cabecalhoDoPainel(tr('Corpo da requisição'), botaoTexto(tr('Copiar'), () => copiar(rota.requisicao || '{}'))), bloco(rota.requisicao || '{}'));
    }

    function pintar() {
      raiz.textContent = '';
      if (!c.rotas.some((r) => r.id === s.ativa)) s.ativa = c.rotas[0]?.id || null;
      const rota = c.rotas.find((r) => r.id === s.ativa);
      const atualizarPrevia = () => { if (rota) raiz.querySelector('.api-previa')?.replaceWith(previa(rota)); };
      const lateral = h('nav', { class: 'api-rotas', 'aria-label': tr('Endpoints') },
        h('div', { class: 'api-rotas-cab' }, h('span', {}, tr('Endpoints') + ' ' + c.rotas.length),
          editavel ? h('button', { type: 'button', class: 'doc-mini', title: tr('Endpoint'), 'aria-label': tr('Endpoint'), onclick: () => { const r = { id: uid(), metodo: 'GET', caminho: '/', descricao: '', parametros: [], cabecalhos: [], requisicao: '{}', resposta: '{}' }; c.rotas.push(r); s.ativa = r.id; s.aba = 'parametros'; mudou(); pintar(); } }, '＋') : null),
        ...c.rotas.map((r) => h('button', { type: 'button', class: 'api-rota' + (r.id === s.ativa ? ' ativo' : ''), title: r.descricao || null, onclick: () => { s.ativa = r.id; pintar(); } },
          h('span', { class: 'doc-api-metodo m-' + r.metodo.toLowerCase(), 'data-i18n-ignore': '' }, r.metodo), h('code', { 'data-i18n-ignore': '' }, r.caminho || '/'))),
        c.rotas.length ? null : h('p', { class: 'doc-aviso' }, tr('Nenhuma rota')));

      const exportar = botaoTexto('↓ OpenAPI', () => exportarOpenApi(c, titulo, versao), tr('Exportar contrato OpenAPI 3.0'));
      const acesso = editavel
        ? h('div', { class: 'api-acesso' }, rotulado(tr('URL base'), entrada(c.base, (v) => { c.base = v; mudou(); atualizarPrevia(); }, { aviso: 'https://api.exemplo.com/v1' })), rotulado(tr('Autenticação'), entrada(c.autenticacao, (v) => { c.autenticacao = v; mudou(); atualizarPrevia(); }, { aviso: 'Bearer / OAuth 2.0' })), exportar)
        : h('div', { class: 'api-acesso leitura' }, h('code', { 'data-i18n-ignore': '' }, c.base || tr('URL base não definida')), h('span', {}, '·'), h('span', {}, c.autenticacao || tr('Sem autenticação')), exportar);

      const detalhe = h('div', { class: 'api-detalhe' }, acesso);
      if (!rota) detalhe.append(h('p', { class: 'doc-aviso' }, tr('Adicione um endpoint para construir o contrato.')));
      else {
        if (editavel) {
          const caminho = entrada(rota.caminho, (v) => { rota.caminho = v; const item = lateral.querySelector('.api-rota.ativo code'); if (item) item.textContent = v || '/'; mudou(); atualizarPrevia(); }, { aviso: '/v1/recurso/{id}' });
          caminho.classList.add('mono'); caminho.setAttribute('aria-label', tr('Rota'));
          const descricao = entrada(rota.descricao, (v) => { rota.descricao = v; mudou(); }, { aviso: tr('Finalidade e contrato desta rota') });
          descricao.setAttribute('aria-label', tr('Descrição'));
          detalhe.append(h('div', { class: 'doc-api-linha' }, rotulado(tr('Método'), seletor(METODOS.map((m) => [m, m]), rota.metodo, (v) => { rota.metodo = v; mudou(); pintar(); })), rotulado(tr('Rota'), caminho)), rotulado(tr('Descrição'), descricao));
        } else detalhe.append(h('div', { class: 'api-titulo' }, h('span', { class: 'doc-api-metodo m-' + rota.metodo.toLowerCase(), 'data-i18n-ignore': '' }, rota.metodo), h('strong', { 'data-i18n-ignore': '' }, rota.caminho || '/')), rota.descricao ? h('p', { class: 'suave' }, rota.descricao) : null);
        const abas = [['parametros', tr('Parâmetros')], ['cabecalhos', tr('Headers')], ['requisicao', tr('Corpo / JSON')], ['resposta', tr('Resposta')]];
        detalhe.append(h('div', { class: 'doc-api-abas', role: 'tablist' }, ...abas.map(([id, rot]) => h('button', { type: 'button', role: 'tab', class: s.aba === id ? 'on' : '', onclick: () => { s.aba = id; pintar(); } }, rot))),
          h('div', { class: 'api-conteudo' }, h('div', { class: 'api-principal' }, painelTecnico(rota)), previa(rota)),
          editavel ? DS.acao(tr('Excluir endpoint'), () => { c.rotas.splice(c.rotas.indexOf(rota), 1); mudou(); pintar(); }, { compacto: true, classe: 'perigo' }) : null);
      }
      raiz.append(lateral, detalhe);
    }
    pintar();
    return raiz;
  }
  return { montar, paraOpenAPI, paraCurl, formatarJson };
})();
'use strict';
window.PrumoDocFluxo = (() => {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const AREA = { l: 3200, a: 2200 };
  // o tamanho do modelo vale quando não há tela para medir (exportação pura, teste); na tela vale o tamanho real
  const dimBase = (n) => (n.tipo === 'decision' ? { l: 200, a: 104 } : { l: 172, a: 69 });
  /** Caixa do nó: a medida na tela quando ela existe, a do modelo quando não. Seta e enquadramento seguem a caixa real. */
  const dim = (n, medir) => (medir && medir(n)) || dimBase(n);
  /** Texto do nó quebrado na largura da caixa, como a tela faz: sem isso o arquivo exportado sai com o nome cortado. */
  function quebrarLinhas(texto, larguraUtil, corpo) {
    const limite = Math.max(1, Math.floor(larguraUtil / (corpo * 0.5)));
    const linhas = [];
    let linha = '';
    for (const palavra of String(texto ?? '').split(/\s+/).filter(Boolean)) {
      let resto = palavra;
      while (resto.length > limite) {
        if (linha) { linhas.push(linha); linha = ''; }
        linhas.push(resto.slice(0, limite));
        resto = resto.slice(limite);
      }
      if (!linha) linha = resto;
      else if ((linha + ' ' + resto).length <= limite) linha += ' ' + resto;
      else { linhas.push(linha); linha = resto; }
    }
    if (linha) linhas.push(linha);
    return linhas;
  }
  const formas = () => [['step', '▭', tr('Processo')], ['decision', '◇', tr('Decisão')], ['terminal', '⬭', tr('Início / fim')], ['input', '▱', tr('Entrada / saída')], ['database', '▤', tr('Base de dados')], ['process', '▣', tr('Subprocesso')], ['document', '▥', tr('Documento')], ['note', '▧', tr('Nota')], ['delay', '◖', tr('Espera')]];
  const nomes = () => ({ step: tr('Etapa'), decision: tr('Condição?'), terminal: tr('Início / fim'), input: tr('Entrada / saída'), database: tr('Base de dados'), note: tr('Anotação'), process: tr('Subprocesso'), document: tr('Documento'), delay: tr('Espera') });
  const svg = (tag, attrs = {}) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

  /** Caminho de uma ligação entre as bordas de dois nós. */
  function caminho(a, b, traco, medir) {
    const da = dim(a, medir), db = dim(b, medir), ax = a.x + da.l / 2, ay = a.y + da.a / 2, bx = b.x + db.l / 2, by = b.y + db.a / 2;
    const dx = bx - ax, dy = by - ay, horizontal = Math.abs(dx) > Math.abs(dy) * 0.83;
    const x1 = horizontal ? (dx > 0 ? a.x + da.l : a.x) : ax, y1 = horizontal ? ay : (dy > 0 ? a.y + da.a : a.y);
    const x2 = horizontal ? (dx > 0 ? b.x : b.x + db.l) : bx, y2 = horizontal ? by : (dy > 0 ? b.y : b.y + db.a);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const d = traco === 'straight' ? `M${x1},${y1} L${x2},${y2}`
      : traco === 'step' ? (horizontal ? `M${x1},${y1} L${mx},${y1} L${mx},${y2} L${x2},${y2}` : `M${x1},${y1} L${x1},${my} L${x2},${my} L${x2},${y2}`)
        : (horizontal ? `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` : `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`);
    return { d, mx, my };
  }

  const SETA = 'flow-seta';
  // o painel de propriedades é onde se escreve o nome e a descrição da etapa: abaixo de 300 px a pessoa edita um campo de dois caracteres
  const INSP = { min: 300, max: 560, padrao: 380 };
  // o enquadramento tem piso legível: abaixo de 70 % o texto do nó vira poeira e ninguém edita nada — para ver o todo, a roda afasta
  const AJUSTE = { min: 0.7, max: 1.45, esq: 85, sup: 70, dir: 90, inf: 80, folgaL: 80, folgaA: 70, vazio: { x: 150, y: 100, z: 1 } };
  const ZOOM = { min: 0.25, max: 2.25 };

  const escapar = (v) => String(v === undefined || v === null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /** Nome do arquivo exportado a partir do título da página: sem acento, sem espaço, sem pontuação. */
  function nomeDoArquivo(titulo, extensao, padrao = 'fluxo') {
    const base = String(titulo || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
    return (base || padrao) + '.' + extensao;
  }

  /** Câmera que enquadra o conteúdo; pura porque o tamanho real da área só existe depois de a tela entrar no documento. */
  function enquadrarConteudo(nos, largura = 900, altura = 500, medir) {
    if (!nos || !nos.length) return { ...AJUSTE.vazio };
    const esq = Math.min(...nos.map((n) => n.x)) - AJUSTE.esq, sup = Math.min(...nos.map((n) => n.y)) - AJUSTE.sup;
    const dir = Math.max(...nos.map((n) => n.x + dim(n, medir).l)) + AJUSTE.dir, inf = Math.max(...nos.map((n) => n.y + dim(n, medir).a)) + AJUSTE.inf;
    const l = dir - esq, a = inf - sup;
    const z = Math.max(AJUSTE.min, Math.min(AJUSTE.max, Math.min((largura - AJUSTE.folgaL) / l, (altura - AJUSTE.folgaA) / a)));
    return { z, x: (largura - l * z) / 2 - esq * z, y: (altura - a * z) / 2 - sup * z };
  }

  /** Zoom com teto e piso girando em torno de um ponto; devolve a câmera nova sem mexer em nada. */
  function aplicarZoom(cam, novo, cx, cy) {
    const z = Math.max(ZOOM.min, Math.min(ZOOM.max, novo)), r = z / cam.z;
    return { z, x: cx - (cx - cam.x) * r, y: cy - (cy - cam.y) * r };
  }

  /** Intercâmbio com ferramentas externas: chaves fixas em inglês; os campos internos traduzem para lá. */
  function intercambioDoConteudo(c) {
    return {
      version: 1,
      nodes: (c.nos || []).map((n) => ({ id: n.id, type: n.tipo, x: Number(n.x) || 0, y: Number(n.y) || 0, text: n.texto || '', detail: n.detalhe || '' })),
      edges: (c.ligacoes || []).map((l) => ({ id: l.id, from: l.de, to: l.para, label: l.rotulo || '', route: l.traco || 'curve' }))
    };
  }

  /** SVG autônomo: estilo embutido, fundo branco, rótulos nas ligações e viewBox pelas bordas do desenho. Não lê o DOM — recebe o tamanho medido quando a tela existe. */
  function svgDoFluxo(c, medir) {
    // o conteúdo chega como registro livre e um arquivo editado fora do Prumo pode trazer coordenada que não é número: nada daqui vai cru para o atributo
    const nos = (c.nos || []).map((n) => ({ ...n, x: Number(n.x) || 0, y: Number(n.y) || 0 })), ligacoes = c.ligacoes || [];
    const esq = Math.max(0, Math.min(...nos.map((n) => n.x), 0) - 30), sup = Math.max(0, Math.min(...nos.map((n) => n.y), 0) - 30);
    const dir = Math.max(...nos.map((n) => n.x + dim(n, medir).l + 18), 900), inf = Math.max(...nos.map((n) => n.y + dim(n, medir).a + 56), 580);
    const largura = dir - esq + 40, altura = inf - sup + 40;
    const estilo = '<style>.flow-edge{fill:none;stroke:#83a1b3;stroke-width:2;marker-end:url(#' + SETA + ')}.flow-edge-label{font:12px Arial;fill:#4d6d80}</style>';
    const fundo = `<rect x="${esq}" y="${sup}" width="${largura}" height="${altura}" fill="white"/>`;
    const ponta = `<defs><marker id="${SETA}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="#7294aa" stroke-width="1.7"/></marker></defs>`;
    const arestas = ligacoes.map((lig) => {
      const a = nos.find((n) => n.id === lig.de), b = nos.find((n) => n.id === lig.para); if (!a || !b) return '';
      const { d, mx, my } = caminho(a, b, lig.traco, medir);
      return `<g class="flow-edge-group"><path d="${d}" class="flow-edge"/>` + (lig.rotulo ? `<text class="flow-edge-label" x="${mx}" y="${my - 10}" text-anchor="middle">${escapar(lig.rotulo)}</text>` : '') + '</g>';
    }).join('');
    const caixas = nos.map((n) => {
      const { l, a } = dim(n, medir), cx = n.x + l / 2, util = Math.max(24, l - 24);
      const nome = quebrarLinhas(n.texto || 'Etapa', util, 12), nota = quebrarLinhas(n.detalhe || '', util, 10);
      let y = n.y + a / 2 - (nome.length * 15 + (nota.length ? 3 + nota.length * 13 : 0)) / 2 + 10;
      const verso = (linhas, tamanho, cor, entre) => linhas.map((t) => {
        const linha = `<text x="${cx}" y="${Math.round(y)}" text-anchor="middle" font-family="Arial" font-size="${tamanho}" fill="${cor}">${escapar(t)}</text>`;
        y += entre; return linha;
      }).join('');
      return `<g><rect x="${n.x}" y="${n.y}" width="${l}" height="${a}" rx="7" fill="#fff" stroke="#90acbb"/>${verso(nome, 12, '#263243', 15)}${verso(nota, 10, '#5b7186', 13)}</g>`;
    }).join('');
    return `<svg xmlns="${SVGNS}" viewBox="${esq} ${sup} ${largura} ${altura}" width="${largura}" height="${altura}">${estilo}${fundo}${ponta}${arestas}${caixas}</svg>`;
  }

  function montar(c, { editavel, aoMudar, titulo }) {
    c.nos ||= []; c.ligacoes ||= [];
    const uid = window.PrumoDocFormatos.uid;
    const s = { camera: { x: 150, y: 100, z: 1 }, selecionado: null, ligacaoSel: null, conectando: null, origem: null, painel: false, ferramenta: 'select', tracoPadrao: 'curve', desfazer: [], refazer: [] };
    const mudou = () => { if (aoMudar) aoMudar(); };
    const raiz = h('div', { class: 'flow-shell' + (editavel ? '' : ' leitura') });
    const area = h('div', { class: 'flow-workspace', tabindex: '0', 'aria-label': tr('Área do fluxograma') });
    const plano = h('div', { class: 'flow-surface' });
    const linhas = svg('svg', { class: 'flow-lines', viewBox: `0 0 ${AREA.l} ${AREA.a}` });
    plano.append(linhas);
    const topo = h('div', { class: 'flow-topline' });
    const hud = h('div', { class: 'flow-hud' });
    const zoomRotulo = h('button', { type: 'button', class: 'flow-zoom', title: tr('Ajustar ao conteúdo'), 'data-i18n-ignore': '' });
    let painel = null;
    // a caixa que o nó realmente ocupa: é ela que as setas procuram, não o tamanho do modelo
    const medidas = new Map();
    const medir = (n) => medidas.get(n.id);

    const guardar = () => { s.desfazer.push(JSON.stringify(c)); if (s.desfazer.length > 35) s.desfazer.shift(); s.refazer = []; };
    const restaurar = (de, para) => { if (!de.length) return; para.push(JSON.stringify(c)); const antigo = JSON.parse(de.pop()); c.nos = antigo.nos; c.ligacoes = antigo.ligacoes; s.selecionado = null; s.ligacaoSel = null; mudou(); tudo(); };

    function camera() {
      plano.style.transform = `translate(${s.camera.x}px,${s.camera.y}px) scale(${s.camera.z})`;
      area.style.backgroundSize = `${20 * s.camera.z}px ${20 * s.camera.z}px`; area.style.backgroundPosition = `${s.camera.x}px ${s.camera.y}px`;
      zoomRotulo.textContent = Math.round(s.camera.z * 100) + '%';
    }
    function enquadrar() { s.camera = enquadrarConteudo(c.nos, area.clientWidth || 900, area.clientHeight || 500, medir); camera(); }
    function zoom(novo, cx = (area.clientWidth || 800) / 2, cy = (area.clientHeight || 400) / 2) {
      s.camera = aplicarZoom(s.camera, novo, cx, cy); camera();
    }

    function desenharLinhas() {
      linhas.textContent = '';
      const defs = svg('defs'), ponta = svg('marker', { id: SETA, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' });
      ponta.append(svg('path', { d: 'M0,0 L10,5 L0,10', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7' })); defs.append(ponta); linhas.append(defs);
      for (const l of c.ligacoes) {
        const a = c.nos.find((n) => n.id === l.de), b = c.nos.find((n) => n.id === l.para); if (!a || !b) continue;
        const { d, mx, my } = caminho(a, b, l.traco, medir);
        const g = svg('g', { class: 'flow-edge-group' + (s.ligacaoSel === l.id ? ' selected' : ''), 'data-ligacao': l.id });
        g.append(svg('path', { d, class: 'flow-edge', 'marker-end': `url(#${SETA})` }));
        if (editavel) g.append(svg('path', { d, class: 'flow-edge-hit' }));
        if (l.rotulo) { const t = svg('text', { class: 'flow-edge-label', x: mx, y: my - 10, 'text-anchor': 'middle' }); t.textContent = l.rotulo; g.append(t); }
        linhas.append(g);
      }
    }
    function desenharNos() {
      plano.querySelectorAll('.flow-node').forEach((n) => n.remove());
      for (const n of c.nos) {
        const b = h('button', { type: 'button', class: `flow-node ${n.tipo}` + (s.selecionado === n.id ? ' selected' : '') + (s.origem === n.id ? ' origem' : ''), 'data-no': n.id, title: editavel ? tr('Arraste para mover; clique para selecionar') : null },
          h('strong', {}, n.texto || tr('Nova etapa')), n.detalhe ? h('small', {}, n.detalhe) : null);
        b.style.left = n.x + 'px'; b.style.top = n.y + 'px'; // atributo style é bloqueado pela política de segurança; a API de estilos do DOM não é
        plano.append(b);
      }
      // a caixa real muda com o que se escreve: medir aqui para a próxima linha e o enquadramento usarem o tamanho certo
      for (const b of plano.querySelectorAll('.flow-node')) {
        if (!b.offsetWidth) continue;
        medidas.set(b.dataset.no, { l: b.offsetWidth, a: b.offsetHeight });
      }
    }
    function desenharTopo() {
      topo.textContent = '';
      topo.append(h('div', { class: 'flow-breadcrumb' }, h('b', {}, tr('{n} etapas', { n: c.nos.length })), h('span', {}, '· ' + tr('{n} conexões', { n: c.ligacoes.length }))));
      const acoes = h('div', { class: 'flow-top-actions' });
      if (editavel) {
        const rotuloTraco = { curve: tr('Curva'), step: tr('Ortogonal'), straight: tr('Reto') }[s.tracoPadrao];
        acoes.append(
          h('button', { type: 'button', class: 'flow-btn' + (s.conectando ? ' on' : ''), onclick: alternarConexao, title: tr('Escolher origem e destino') }, '⌁ ' + tr('Conectar')),
          h('button', { type: 'button', class: 'flow-btn', onclick: () => { s.tracoPadrao = s.tracoPadrao === 'curve' ? 'step' : s.tracoPadrao === 'step' ? 'straight' : 'curve'; desenharTopo(); }, title: tr('Traçado das novas ligações') }, '⌁ ' + rotuloTraco),
          h('button', { type: 'button', class: 'flow-btn', disabled: !s.desfazer.length, onclick: () => restaurar(s.desfazer, s.refazer), title: tr('Desfazer'), 'aria-label': tr('Desfazer') }, '↶'),
          h('button', { type: 'button', class: 'flow-btn', disabled: !s.refazer.length, onclick: () => restaurar(s.refazer, s.desfazer), title: tr('Refazer'), 'aria-label': tr('Refazer') }, '↷'));
      }
      acoes.append(h('button', { type: 'button', class: 'flow-btn', onclick: exportarSvg, title: tr('Exportar o desenho como SVG') }, '↓ SVG'),
        h('button', { type: 'button', class: 'flow-btn', onclick: () => window.PrumoDocFormatos.baixar(nomeDoArquivo(titulo, 'json'), JSON.stringify(intercambioDoConteudo(c), null, 2), 'application/json'), title: tr('Exportar dados JSON') }, '↓ JSON'));
      topo.append(acoes);
    }
    // o SVG exportado sai do modelo de conteúdo, não do DOM vivo: o arquivo precisa abrir sozinho, com estilo e fundo
    function exportarSvg() { window.PrumoDocFormatos.baixar(nomeDoArquivo(titulo, 'svg'), svgDoFluxo(c, medir), 'image/svg+xml'); }

    // ----- propriedades da etapa ou da ligação selecionada -----
    // a largura do painel é escolha do usuário, não do documento: vive em estado e sobrevive ao re-render da tela
    const larguraDoPainel = () => Math.max(INSP.min, Math.min(INSP.max, Math.round(estado.docInspLargura || INSP.padrao)));
    // relê o tamanho real dos nós depois de uma edição: a caixa muda com o que se escreve e as setas precisam saber
    const remedir = () => { for (const b of plano.querySelectorAll('.flow-node')) if (b.offsetWidth) medidas.set(b.dataset.no, { l: b.offsetWidth, a: b.offsetHeight }); };
    function alcaDoPainel() {
      const alca = h('div', { class: 'inspector-grab', role: 'separator', 'aria-label': tr('Ajustar a largura do painel'), title: tr('Arraste para ajustar a largura') });
      alca.addEventListener('pointerdown', (e) => {
        e.preventDefault(); alca.setPointerCapture?.(e.pointerId); alca.classList.add('movendo');
        const caixa = alca.closest('.flow-inspector-float'), inicio = e.clientX, largura = larguraDoPainel();
        const mover = (ev) => { estado.docInspLargura = Math.max(INSP.min, Math.min(INSP.max, Math.round(largura - (ev.clientX - inicio)))); caixa?.style.setProperty('--flow-inspector-width', estado.docInspLargura + 'px'); };
        const soltar = () => { alca.classList.remove('movendo'); alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); };
        alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar);
      });
      return alca;
    }
    function desenharPainel() {
      painel?.remove(); painel = null;
      if (!editavel || !s.painel) return;
      const n = c.nos.find((x) => x.id === s.selecionado), l = c.ligacoes.find((x) => x.id === s.ligacaoSel);
      if (!n && !l) return;
      const campo = (rotulo, ctl) => h('div', { class: 'doc-forma-campo' }, h('label', {}, rotulo), ctl);
      const texto = (obj, chave, max, aoDigitar) => { const i = h('textarea', { class: 'doc-campo', rows: '1', maxlength: String(max) }); i.value = obj[chave] || ''; i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.preventDefault(); }); i.addEventListener('input', () => { obj[chave] = i.value; mudou(); aoDigitar?.(); }); return i; };
      const corpo = [];
      if (n) {
        const area2 = h('textarea', { class: 'doc-campo', rows: '2', maxlength: '240' }); area2.value = n.detalhe || ''; area2.addEventListener('input', () => { n.detalhe = area2.value; mudou(); remedir(); desenharLinhas(); });
        const forma = h('select', { class: 'doc-campo' }, ...formas().map(([v, , r]) => h('option', { value: v }, r))); forma.value = n.tipo; forma.addEventListener('change', () => { guardar(); n.tipo = forma.value; mudou(); tudo(); });
        corpo.push(campo(tr('Nome'), texto(n, 'texto', 120, () => { const e = plano.querySelector(`[data-no="${n.id}"] strong`); if (e) e.textContent = n.texto; remedir(); desenharLinhas(); })), campo(tr('Descrição'), area2), campo(tr('Forma'), forma),
          h('div', { class: 'flow-inspector-actions' }, h('button', { type: 'button', class: 'flow-btn', onclick: () => { guardar(); const copia = { ...n, id: uid(), x: Math.min(3000, n.x + 30), y: Math.min(2100, n.y + 90) }; c.nos.push(copia); s.selecionado = copia.id; mudou(); tudo(); } }, '⧉ ' + tr('Duplicar')),
            h('button', { type: 'button', class: 'flow-btn perigo', onclick: () => { guardar(); c.nos = c.nos.filter((x) => x.id !== n.id); c.ligacoes = c.ligacoes.filter((x) => x.de !== n.id && x.para !== n.id); s.selecionado = null; s.painel = false; mudou(); tudo(); } }, '× ' + tr('Remover'))));
      } else {
        const traco = h('select', { class: 'doc-campo' }, ...[['curve', tr('Curva')], ['step', tr('Ortogonal')], ['straight', tr('Reto')]].map(([v, r]) => h('option', { value: v }, r))); traco.value = l.traco || 'curve'; traco.addEventListener('change', () => { l.traco = traco.value; mudou(); desenharLinhas(); });
        corpo.push(campo(tr('Rótulo'), texto(l, 'rotulo', 60, desenharLinhas)), campo(tr('Traçado'), traco),
          h('div', { class: 'flow-inspector-actions' }, h('button', { type: 'button', class: 'flow-btn perigo', onclick: () => { guardar(); c.ligacoes = c.ligacoes.filter((x) => x.id !== l.id); s.ligacaoSel = null; s.painel = false; mudou(); tudo(); } }, '× ' + tr('Excluir ligação'))));
      }
      painel = h('section', { class: 'flow-inspector-float' }, alcaDoPainel(), h('h3', {}, h('span', {}, n ? tr('Etapa') : tr('Conexão')), h('button', { type: 'button', class: 'doc-mini', 'aria-label': tr('Fechar propriedades'), onclick: () => { s.painel = false; desenharPainel(); } }, '×')), ...corpo);
      painel.style.setProperty('--flow-inspector-width', larguraDoPainel() + 'px'); // o atributo style é bloqueado pela política de segurança; a API de estilos do DOM não é
      area.append(painel);
    }

    function paleta() {
      if (!editavel) return null;
      const adicionar = (tipo) => {
        guardar(); const i = c.nos.length;
        const x = Math.max(18, Math.round(((area.clientWidth || 800) * 0.5 - s.camera.x) / s.camera.z / 10) * 10 - 80), y = Math.max(18, Math.round(((area.clientHeight || 400) * 0.45 - s.camera.y) / s.camera.z / 10) * 10 + (i % 3) * 20);
        const n = { id: uid(), tipo, x: Math.min(3000, x), y: Math.min(2100, y), texto: nomes()[tipo] || tr('Etapa'), detalhe: '' };
        c.nos.push(n); s.selecionado = n.id; s.ligacaoSel = null; s.painel = true; mudou(); tudo();
      };
      const ferramenta = (id, icone, rotulo) => h('button', { type: 'button', class: 'flow-tool' + (s.ferramenta === id ? ' active' : ''), 'data-ferramenta': id, title: rotulo, 'aria-label': rotulo, onclick: () => escolherFerramenta(id), 'data-i18n-ignore': '' }, icone);
      return h('div', { class: 'flow-palette', 'aria-label': tr('Formas do fluxograma') }, ferramenta('select', '⌖', tr('Selecionar (V)')), ferramenta('pan', '✥', tr('Mover o quadro (H)')), h('div', { class: 'flow-divider' }),
        ...formas().map(([k, icone, rotulo]) => h('button', { type: 'button', class: 'flow-tool', title: tr('Adicionar: {forma}', { forma: rotulo }), 'aria-label': tr('Adicionar: {forma}', { forma: rotulo }), onclick: () => adicionar(k), 'data-i18n-ignore': '' }, icone)),
        h('div', { class: 'flow-divider' }), h('button', { type: 'button', class: 'flow-tool' + (s.conectando ? ' active' : ''), title: tr('Escolher origem e destino'), 'aria-label': tr('Conectar'), onclick: alternarConexao, 'data-i18n-ignore': '' }, '⌁'));
    }

    function escolherFerramenta(id) { s.ferramenta = id; s.conectando = null; s.origem = null; tudo(); }
    function alternarConexao() { s.conectando = s.conectando ? null : 'origem'; s.origem = null; s.selecionado = null; s.ferramenta = 'select'; tudo(); }
    // a paleta é redesenhada junto, para o destaque da ferramenta ativa acompanhar o estado
    function redesenharPaleta() { const nova = paleta(); const antiga = area.querySelector('.flow-palette'); if (nova && antiga) antiga.replaceWith(nova); }
    function tudo() { desenharTopo(); desenharNos(); desenharLinhas(); desenharPainel(); redesenharPaleta(); camera(); }

    // ----- interação -----
    let arrasto = null;
    area.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.flow-palette,.flow-hud,.flow-inspector-float')) return;
      const no = e.target.closest('[data-no]'), lig = e.target.closest('[data-ligacao]');
      if (no && editavel && !s.conectando && s.ferramenta !== 'pan') {
        const n = c.nos.find((x) => x.id === no.dataset.no); if (!n) return;
        guardar(); s.selecionado = n.id; s.ligacaoSel = null; s.painel = true;
        arrasto = { tipo: 'no', n, ox: e.clientX, oy: e.clientY, sx: n.x, sy: n.y, mexeu: false }; area.setPointerCapture?.(e.pointerId); e.preventDefault(); desenharNos(); desenharPainel(); return;
      }
      if (lig && editavel && s.ferramenta !== 'pan') return;
      if (no && s.ferramenta !== 'pan') return;
      arrasto = { tipo: 'pan', ox: e.clientX, oy: e.clientY, sx: s.camera.x, sy: s.camera.y }; area.setPointerCapture?.(e.pointerId); e.preventDefault();
    });
    area.addEventListener('pointermove', (e) => {
      if (!arrasto) return;
      if (arrasto.tipo === 'pan') { s.camera.x = arrasto.sx + e.clientX - arrasto.ox; s.camera.y = arrasto.sy + e.clientY - arrasto.oy; camera(); return; }
      const n = arrasto.n;
      n.x = Math.max(0, Math.min(3000, Math.round((arrasto.sx + (e.clientX - arrasto.ox) / s.camera.z) / 10) * 10)); n.y = Math.max(0, Math.min(2100, Math.round((arrasto.sy + (e.clientY - arrasto.oy) / s.camera.z) / 10) * 10));
      arrasto.mexeu = true; const el = plano.querySelector(`[data-no="${n.id}"]`); if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; } desenharLinhas();
    });
    area.addEventListener('pointerup', () => { if (arrasto?.tipo === 'no') { if (!arrasto.mexeu) s.desfazer.pop(); else mudou(); } arrasto = null; });
    area.addEventListener('click', (e) => {
      if (!editavel) return;
      const lig = e.target.closest('[data-ligacao]'), no = e.target.closest('[data-no]');
      if (lig) { s.ligacaoSel = lig.dataset.ligacao; s.selecionado = null; s.painel = true; desenharLinhas(); desenharNos(); desenharPainel(); return; }
      if (no && s.conectando) {
        const id = no.dataset.no;
        if (s.conectando === 'origem') { s.conectando = 'destino'; s.origem = id; desenharNos(); avisar(tr('Selecione a etapa de destino.')); }
        else if (id !== s.origem) {
          guardar(); const de = c.nos.find((n) => n.id === s.origem);
          if (!c.ligacoes.some((l) => l.de === s.origem && l.para === id)) c.ligacoes.push({ id: uid(), de: s.origem, para: id, rotulo: de?.tipo === 'decision' ? tr('Sim') : '', traco: s.tracoPadrao });
          s.conectando = null; s.origem = null; mudou(); tudo(); avisar(tr('Etapas conectadas.'));
        }
      }
    });
    // a roda não zooma sobre a paleta nem sobre o painel: ali ela serve para rolar as listas, como no protótipo
    area.addEventListener('wheel', (e) => { if (e.target.closest('.flow-palette,.flow-inspector-float')) return; e.preventDefault(); const r = area.getBoundingClientRect(); zoom(s.camera.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    area.addEventListener('keydown', (e) => {
      if (!editavel || e.target.closest('input,textarea,select')) return;
      if (e.key === 'Delete') {
        if (s.ligacaoSel) { guardar(); c.ligacoes = c.ligacoes.filter((l) => l.id !== s.ligacaoSel); s.ligacaoSel = null; mudou(); tudo(); }
        else if (s.selecionado) { guardar(); c.nos = c.nos.filter((n) => n.id !== s.selecionado); c.ligacoes = c.ligacoes.filter((l) => l.de !== s.selecionado && l.para !== s.selecionado); s.selecionado = null; mudou(); tudo(); }
      }
      if (e.key === 'Escape') { s.conectando = null; s.origem = null; tudo(); }
      if (e.key.toLowerCase() === 'v') escolherFerramenta('select');
      if (e.key.toLowerCase() === 'h') escolherFerramenta('pan');
    });

    hud.append(h('button', { type: 'button', onclick: () => zoom(s.camera.z / 1.18), title: tr('Diminuir zoom'), 'aria-label': tr('Diminuir zoom') }, '−'), zoomRotulo,
      h('button', { type: 'button', onclick: () => zoom(s.camera.z * 1.18), title: tr('Aumentar zoom'), 'aria-label': tr('Aumentar zoom') }, '＋'), h('button', { type: 'button', onclick: enquadrar, title: tr('Enquadrar tudo'), 'aria-label': tr('Enquadrar tudo') }, '⊡'));
    zoomRotulo.addEventListener('click', enquadrar);
    area.append(plano, paleta(), hud, h('div', { class: 'flow-dica' }, editavel ? tr('Arraste para navegar · roda para zoom · clique nas conexões para editar') : tr('Roda para zoom · arraste para navegar')));
    raiz.append(topo, area);
    tudo();
    // o enquadramento depende do tamanho real, que só existe depois de a tela entrar no documento
    let tentativas = 0;
    const esperar = () => { if (raiz.isConnected && area.clientWidth) { remedir(); enquadrar(); } else if (tentativas++ < 60) requestAnimationFrame(esperar); };
    requestAnimationFrame(esperar);
    return raiz;
  }
  // as funções abaixo não tocam no DOM: são a parte do desenho que dá para conferir em teste
  return { montar, nomeDoArquivo, svgDoFluxo, intercambioDoConteudo, enquadrarConteudo, aplicarZoom, quebrarLinhas };
})();
'use strict';
window.PrumoDocSlides = (() => {
  const L = 800, A = 450;

  function montar(c, { editavel, aoMudar }) {
    c.slides ||= []; if (!c.slides.length) c.slides.push({ id: window.PrumoDocFormatos.uid(), elementos: [] });
    const uid = window.PrumoDocFormatos.uid;
    const s = { ativo: 0 };
    const mudou = () => { if (aoMudar) aoMudar(); };
    const raiz = h('div', { class: 'doc-slides' + (editavel ? '' : ' leitura') });

    const elemento = (el, sl, { arrastavel }) => {
      const texto = h('div', { class: 'content', ...(arrastavel ? { contenteditable: 'true', spellcheck: 'true' } : {}) }, el.texto || '');
      if (arrastavel) texto.addEventListener('input', () => { el.texto = texto.textContent; mudou(); });
      const no = h('div', { class: `slide-element kind-${el.tipo}` + (arrastavel ? ' editable' : ''), 'data-elemento': el.id }, texto);
      Object.assign(no.style, { left: el.x + 'px', top: el.y + 'px', width: el.l + 'px', minHeight: el.a + 'px' }); // style como atributo é bloqueado pela política de segurança
      if (arrastavel) {
        const alca = h('span', { class: 'slide-grab', title: tr('Arrastar elemento') }, '⠿ ' + tr('mover'));
        alca.addEventListener('pointerdown', (e) => {
          e.preventDefault(); alca.setPointerCapture?.(e.pointerId);
          const o = { x: e.clientX, y: e.clientY, sx: el.x, sy: el.y }, fator = no.closest('.slide-stage').getBoundingClientRect().width / L;
          const mover = (ev) => { el.x = Math.max(0, Math.min(790, Math.round(o.sx + (ev.clientX - o.x) / fator))); el.y = Math.max(0, Math.min(420, Math.round(o.sy + (ev.clientY - o.y) / fator))); no.style.left = el.x + 'px'; no.style.top = el.y + 'px'; mudou(); };
          const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); };
          alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar);
        });
        no.append(alca);
      }
      return no;
    };
    const palco = (sl, opcoes) => h('div', { class: 'slide-stage' }, ...sl.elementos.map((el) => elemento(el, sl, opcoes)));

    function apresentar() {
      let i = s.ativo;
      const fundo = h('div', { class: 'doc-apresentando', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Apresentação') });
      const pintar = () => {
        fundo.textContent = '';
        fundo.append(h('div', { class: 'doc-apresentando-palco' }, palco(c.slides[i], { arrastavel: false })),
          h('div', { class: 'doc-apresentando-barra' }, h('button', { type: 'button', class: 'doc-mini', onclick: () => { i = Math.max(0, i - 1); pintar(); }, 'aria-label': tr('Slide anterior') }, '‹'), h('span', {}, `${i + 1} / ${c.slides.length}`),
            h('button', { type: 'button', class: 'doc-mini', onclick: () => { i = Math.min(c.slides.length - 1, i + 1); pintar(); }, 'aria-label': tr('Próximo slide') }, '›'), h('button', { type: 'button', class: 'doc-mini', onclick: fechar }, tr('Sair'))));
      };
      const teclas = (e) => { if (e.key === 'Escape') fechar(); else if (e.key === 'ArrowRight' || e.key === ' ') { i = Math.min(c.slides.length - 1, i + 1); pintar(); } else if (e.key === 'ArrowLeft') { i = Math.max(0, i - 1); pintar(); } };
      const fechar = () => { document.removeEventListener('keydown', teclas); fundo.remove(); };
      document.addEventListener('keydown', teclas); pintar(); document.body.append(fundo);
    }

    function pintar() {
      raiz.textContent = '';
      if (s.ativo >= c.slides.length) s.ativo = Math.max(0, c.slides.length - 1);
      const sl = c.slides[s.ativo];
      const barra = h('div', { class: 'doc-acoes' }, h('b', { class: 'doc-sub' }, tr('{n} slide(s)', { n: c.slides.length })), DS.acao(tr('Apresentar'), apresentar, { compacto: true }));
      if (editavel) barra.append(
        DS.acao(tr('Novo slide'), () => { c.slides.push({ id: uid(), elementos: [] }); s.ativo = c.slides.length - 1; mudou(); pintar(); }, { compacto: true, icone: 'mais' }),
        DS.acao(tr('Duplicar slide'), () => { const copia = JSON.parse(JSON.stringify(sl)); copia.id = uid(); copia.elementos.forEach((e) => { e.id = uid(); }); c.slides.splice(s.ativo + 1, 0, copia); s.ativo++; mudou(); pintar(); }, { compacto: true }),
        DS.acao(tr('Remover slide'), () => { if (c.slides.length > 1) c.slides.splice(s.ativo, 1); else c.slides[0] = { id: uid(), elementos: [] }; s.ativo = Math.max(0, s.ativo - 1); mudou(); pintar(); }, { compacto: true, classe: 'perigo' }));
      const tiras = h('div', { class: 'filmstrip' }, ...c.slides.map((x, k) => h('button', { type: 'button', class: 'slide-thumb' + (k === s.ativo ? ' ativo' : ''), onclick: () => { s.ativo = k; pintar(); } },
        h('b', {}, String(k + 1).padStart(2, '0')), h('span', {}, (x.elementos.find((e) => e.tipo === 'title')?.texto || tr('Slide vazio')).slice(0, 32)))));
      const miolo = h('div', { class: 'slide-editor' }, tiras, h('div', { class: 'slide-work' }, palco(sl, { arrastavel: editavel })));
      const ctrl = h('div', { class: 'slide-controller' }, h('button', { type: 'button', class: 'doc-mini', onclick: () => { s.ativo = Math.max(0, s.ativo - 1); pintar(); }, 'aria-label': tr('Slide anterior') }, '‹'), h('span', {}, `${s.ativo + 1} / ${c.slides.length}`), h('button', { type: 'button', class: 'doc-mini', onclick: () => { s.ativo = Math.min(c.slides.length - 1, s.ativo + 1); pintar(); }, 'aria-label': tr('Próximo slide') }, '›'));
      if (editavel) for (const [tipo, rotulo, inicial] of [['title', tr('Título'), tr('Título')], ['text', tr('Texto'), tr('Novo texto')], ['caption', tr('Legenda'), tr('Legenda')]]) {
        ctrl.append(DS.acao(rotulo, () => { sl.elementos.push({ id: uid(), tipo, texto: inicial, x: 80 + (sl.elementos.length % 3) * 16, y: 100 + sl.elementos.length * 55, l: tipo === 'title' ? 610 : 580, a: tipo === 'title' ? 60 : 50 }); mudou(); pintar(); }, { compacto: true, icone: 'mais' }));
      }
      raiz.append(barra, miolo, ctrl);
    }
    pintar();
    return raiz;
  }
  return { montar };
})();

  abas.documentos = async (el) => {
    el.classList.add('doc-tela');
    const root = estado.root;
    if (!root) {
      el.append(h('div', { class: 'doc-vazio' }, h('h1', {}, tr('Documentos')),
        h('p', { class: 'suave' }, tr('Escolha um projeto para ver e escrever a documentação dele.'))));
      return;
    }
    const dados = await chamar(() => api.documentosListar(root));
    if (!dados) { el.append(h('p', { class: 'suave' }, tr('Não foi possível ler os documentos deste projeto.'))); return; }
    const F = window.PrumoDocFormatos;
    const recarregar = () => mostrar('documentos');
    const dataCurta = (iso) => new Date(iso).toLocaleDateString('pt-BR');
    const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const listaSegura = (x) => (Array.isArray(x) ? x : []);

    // Rascunho igual ao publicado não é uma página nova: sem isso a árvore mostraria a mesma página duas vezes.
    const rascunhosAbertos = dados.rascunhos.filter((r) => !r.igualAoPublicado);
    const todos = [...dados.publicados.map((r) => ({ ...r, pilha: 'publicado' })), ...rascunhosAbertos.map((r) => ({ ...r, pilha: 'rascunho' }))];
    const canais = listaSegura(dados.canais);
    const escopo = canais.some((c) => c.id === estado.docEscopo) ? estado.docEscopo : 'meus';
    const visiveis = escopo === 'meus' ? todos : todos.filter((r) => r.pilha === 'publicado' && listaSegura(r.canais).includes(escopo));
    const porId = new Map(todos.map((r) => [r.id, r]));
    const idsVisiveis = new Set(visiveis.map((r) => r.id));
    // como no protótipo, a tela abre numa página (a primeira publicada); a Visão geral continua no topo da árvore
    if (!estado.docAberto && !estado.docEdit && !estado.docJaAbriu && visiveis.length) estado.docAberto = (visiveis.find((r) => r.pilha === 'publicado') || visiveis[0]).id;
    estado.docJaAbriu = true;
    const editando = !!estado.docEdit;
    const alvo = estado.docAberto && porId.get(estado.docAberto);
    const nomeDoEscopo = escopo === 'meus' ? tr('Meus documentos') : (canais.find((c) => c.id === escopo)?.nome || '—');
    const tiposPorId = new Map(F.catalogo().map((f) => [f.id, f]));
    const icone = (tipo) => (tiposPorId.get(tipo) || tiposPorId.get('doc')).icone;
    const rotuloVisibilidade = (v) => (v === 'PRIVADO' ? tr('Privado') : v === 'CONVITE' ? tr('Por convite') : tr('Projeto'));
    const membrosDoCanal = (c) => listaSegura(c.membros).length;
    // o anúncio no canal de conversa é a única saída entre pessoas: página fechada (privada ou de convite) não anuncia (regra espelhada do backend)
    const podeAnunciar = (r) => (r.visibilidade ?? 'PROJETO') === 'PROJETO' && (() => {
      const cs = listaSegura(r.canais).map((id) => canais.find((c) => c.id === id)).filter(Boolean);
      return !cs.length || !cs.every((c) => ['PRIVADO', 'CONVITE'].includes(c.visibilidade));
    })();
    // O convidado é escolhido pelo diretório da instalação (mesma busca do chat privado): a tela nunca lista contas por conta própria.
    const seletorDeConvidados = (iniciais) => {
      const escolhidos = new Set(iniciais || []);
      const busca = h('input', { type: 'search', class: 'doc-campo', maxlength: '80', placeholder: tr('Nome, login ou e-mail'), 'aria-label': tr('Buscar pessoas da instalação') });
      const resultados = h('div', { class: 'doc-convidados-lista' });
      const chips = h('div', { class: 'ds-chips' });
      const caixa = h('div', { class: 'doc-convidados' }, busca, resultados, chips);
      const pintar = () => {
        chips.replaceChildren(...[...escolhidos].map((id) => h('button', {
          type: 'button', class: 'ds-chip', title: tr('Tirar deste canal'), onclick: () => { escolhidos.delete(id); pintar(); }
        }, (nomes.get(id) || id.slice(0, 8)) + ' ×')));
        caixa.dataset.total = String(escolhidos.size);
      };
      const nomes = new Map();
      // lista aberta pelo gerente do canal: os ids precisam de nome — o diretório da instalação é consultado uma vez
      if (escolhidos.size) chamar(() => api.chatUsuarios('')).then((pessoas) => { (pessoas || []).forEach((p) => nomes.set(p.id, p.nome || p.login)); pintar(); });
      let atras = 0;
      busca.oninput = () => {
        clearTimeout(atras);
        atras = setTimeout(async () => {
          const termo = busca.value.trim();
          if (!termo) { resultados.replaceChildren(); return; }
          const pessoas = (await chamar(() => api.chatUsuarios(termo))) || [];
          resultados.replaceChildren(...pessoas.map((p) => h('button', {
            type: 'button', class: 'doc-convidado-opcao', onclick: () => { nomes.set(p.id, p.nome || p.login); escolhidos.add(p.id); busca.value = ''; resultados.replaceChildren(); pintar(); }
          }, h('strong', {}, p.nome || p.login), h('small', {}, p.login || p.email || ''))));
          if (!pessoas.length) resultados.replaceChildren(h('p', { class: 'suave' }, tr('Ninguém encontrado — ou esta conta não pode consultar o diretório.')));
        }, 260);
      };
      pintar();
      return { elemento: caixa, ids: () => [...escolhidos] };
    };
    // As telas do aplicativo e o sinal por página vêm da listagem: esta tela só mostra, nunca decide (a decisão é da tela Contextos).
    const telasDoMenu = listaSegura(dados.telasDoMenu);
    const rotuloDaTela = (id) => tr(telasDoMenu.find((t) => t.id === id)?.rotulo || id);
    const foraDaIa = new Set(listaSegura(dados.foraDoMcp));

    // o formato aberto (em leitura ou edição) decide o espaço: fluxograma ocupa a janela inteira; API, apresentação e tabela usam a largura toda
    const tipoAberto = editando ? estado.docEdit.tipo : alvo?.tipo;
    const caixa = h('div', { class: 'doc-corpo' + (estado.docNavFechada ? ' sem-arvore' : '') + (tipoAberto === 'flow' ? ' modo-fluxo' : '') });
    if (estado.docLargura) caixa.style.setProperty('--doc-nav', estado.docLargura + 'px');
    const arvore = h('aside', { class: 'doc-arvore', 'aria-label': tr('Páginas da documentação') });
    const principal = h('div', { class: 'doc-principal' });
    const topo = h('div', { class: 'doc-topbar' });
    const leitura = h('section', { class: 'doc-leitura' + (['flow', 'slides', 'api', 'sheet'].includes(tipoAberto) ? ' larga' : '') });
    principal.append(topo, leitura);
    caixa.append(arvore, principal);

    // ---------- sair da edição sem perder trabalho ----------
    const comConfirmacaoDeDescarte = (seguir) => {
      if (!estado.docEdit?.sujo) { seguir(); return; }
      DS.modal(tr('Alterações não salvas'), [h('p', {}, tr('Esta página tem alterações que ainda não foram salvas. Descartar e continuar?')),
        DS.rodape(DS.acao(tr('Continuar editando'), () => DS.fecharModal(), {}), DS.acao(tr('Descartar'), () => { DS.fecharModal(); estado.docEdit = null; seguir(); }, { primaria: true }))], { tamanho: 'sm' });
    };
    const abrirPagina = (id) => comConfirmacaoDeDescarte(() => { estado.docAberto = id; estado.docEdit = null; recarregar(); });
    const abrirInicio = () => comConfirmacaoDeDescarte(() => { estado.docAberto = null; estado.docEdit = null; recarregar(); });

    const trilha = (...partes) => h('nav', { class: 'doc-trilha', 'aria-label': tr('Onde você está') },
      ...partes.flatMap((p, i) => [i ? h('span', { class: 'doc-trilha-sep', 'aria-hidden': 'true' }, '›') : null, p.fn ? h('button', { type: 'button', class: 'doc-trilha-link', onclick: p.fn }, p.texto) : h('span', { class: 'doc-trilha-atual' }, p.texto)]));
    const indicador = h('span', { class: 'doc-indicador', role: 'status' });
    // ícone + rótulo: em janela estreita o rótulo some e o ícone fica (o title continua explicando)
    const botaoTexto = (rotulo, fn, titulo, extra) => {
      const partes = /^(\S)\s(.+)$/.exec(rotulo);
      return h('button', { type: 'button', class: 'doc-barra-botao' + (extra ? ' ' + extra : ''), title: titulo || rotulo, 'aria-label': partes ? partes[2] : rotulo, onclick: fn },
        ...(partes ? [h('span', { class: 'bt-ic', 'aria-hidden': 'true', 'data-i18n-ignore': '' }, partes[1]), h('span', { class: 'bt-tx' }, partes[2])] : [rotulo]));
    };

    // ---------- criar página: escolha do formato ----------
    const novaPagina = (tipo, secao, paiId, tela) => comConfirmacaoDeDescarte(() => {
      const pai = paiId ? porId.get(paiId) : null;
      estado.docEdit = { id: null, tipo, titulo: '', resumo: '', secao: pai?.secao || secao || dados.secoes[0] || 'Guia', paiId: paiId || null, visibilidade: 'PROJETO', tela: tela || null, corpo: tipo === 'markdown' ? F.modeloMarkdown : '', conteudo: F.vazio(tipo), sujo: false, nova: true };
      estado.docAberto = null; recarregar();
    });
    const menuDeFormatos = (secao, paiId, tela) => {
      fecharMenus();
      const menu = h('div', { class: 'doc-menu-tipos', role: 'menu', 'data-menu': '1' }, h('div', { class: 'doc-menu-dica' }, tr('Adicionar uma página em branco')),
        ...F.catalogo().map((f) => h('button', { type: 'button', role: 'menuitem', class: 'doc-tipo', onclick: () => { fecharMenus(); novaPagina(f.id, secao, paiId, tela); } },
          h('span', { class: 'doc-tipo-icone', 'aria-hidden': 'true' }, f.icone), h('span', {}, h('strong', {}, f.nome), h('small', {}, f.desc)))));
      arvore.append(menu);
      menu.querySelector('button')?.focus();
    };
    const fecharMenus = () => caixa.querySelectorAll('[data-menu]').forEach((m) => m.remove());

    // ---------- operações de estrutura ----------
    const organizar = async (dadosDaAcao, nota) => {
      const r = await chamar(() => api.documentosOrganizar(root, dadosDaAcao));
      if (!r || r.canceled) return null;
      if (nota) estado.docNota = nota;
      if (dadosDaAcao.acao === 'duplicar' && r.documento) estado.docAberto = r.documento.id;
      recarregar(); return r;
    };
    const moverPara = (id, secao, paiId) => organizar({ acao: 'mover', id, secao, paiId }, tr('Estrutura reorganizada.'));

    // ---------- escopo ----------
    const abrirNovoCanal = () => {
      fecharMenus();
      const nome = h('input', { class: 'doc-campo', type: 'text', maxlength: '80', placeholder: tr('Ex.: Guias para clientes'), 'aria-label': tr('Nome do canal') });
      const vis = h('select', { class: 'doc-campo', 'aria-label': tr('Visibilidade') }, h('option', { value: 'PROJETO' }, tr('Pessoas do projeto')), h('option', { value: 'CONVITE' }, tr('Por convite (só quem for adicionado)')), h('option', { value: 'PRIVADO' }, tr('Privado (só quem publica)')));
      const desc = h('textarea', { class: 'doc-campo', rows: '3', maxlength: '240', placeholder: tr('Finalidade do canal') });
      const convidados = seletorDeConvidados([]);
      const linhaConvidados = h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Convidados do canal')), convidados.elemento);
      const mostrarConvidados = () => { linhaConvidados.hidden = vis.value !== 'CONVITE'; };
      vis.addEventListener('change', mostrarConvidados); mostrarConvidados();
      DS.modal(tr('Novo canal de documentação'), [
        h('p', { class: 'suave' }, tr('Canais agrupam o que é publicado. O Prumo não hospeda páginas na internet: um canal é do projeto, por convite ou privado.')),
        h('div', { class: 'doc-forma' }, h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Nome do canal')), nome), h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Visibilidade')), vis), linhaConvidados, h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Descrição')), desc)),
        DS.rodape(DS.acao(tr('Cancelar'), () => DS.fecharModal(), {}), DS.acao(tr('Criar canal'), async () => {
          if (!nome.value.trim()) { nome.focus(); return; }
          const r = await chamar(() => api.documentosOrganizar(root, { acao: 'criarCanal', nome: nome.value.trim(), visibilidade: vis.value, descricao: desc.value.trim(), ...(vis.value === 'CONVITE' ? { membros: convidados.ids() } : {}) }));
          if (!r) return;
          DS.fecharModal(); estado.docEscopo = r.canal.id; estado.docNota = tr('Canal criado. Publique páginas nele pelo botão Publicar.'); recarregar();
        }, { primaria: true }))], { tamanho: 'sm' });
    };
    const abrirConvidados = (canal) => {
      fecharMenus();
      const convidados = seletorDeConvidados(canal.membros || []);
      DS.modal(tr('Convidados de {c}', { c: canal.nome }), [
        h('p', { class: 'suave' }, tr('Quem está nesta lista lê as páginas publicadas no canal; quem não está não vê a página nem no projeto, nem no agente.')),
        convidados.elemento,
        DS.rodape(DS.acao(tr('Cancelar'), () => DS.fecharModal(), {}), DS.acao(tr('Salvar convidados'), async () => {
          const r = await chamar(() => api.documentosOrganizar(root, { acao: 'convidar', canal: canal.id, membros: convidados.ids() }));
          if (!r) return;
          DS.fecharModal(); estado.docNota = tr('Convidados do canal atualizados.'); recarregar();
        }, { primaria: true }))], { tamanho: 'sm' });
    };
    const abrirEscopos = (ancora) => {
      const aberto = caixa.querySelector('.doc-escopos'); fecharMenus(); if (aberto) return;
      const item = (id, nome, tipo) => h('button', { type: 'button', role: 'menuitem', class: 'doc-escopo' + (id === escopo ? ' ativo' : ''), onclick: () => comConfirmacaoDeDescarte(() => { estado.docEscopo = id; estado.docAberto = null; estado.docEdit = null; recarregar(); }) }, h('span', {}, nome), h('small', {}, tipo));
      arvore.append(h('div', { class: 'doc-escopos doc-menu-tipos', role: 'menu', 'data-menu': '1' }, h('div', { class: 'doc-menu-dica' }, tr('Seus espaços')), item('meus', tr('Meus documentos'), tr('Pessoal')),
        ...canais.flatMap((c) => c.visibilidade === 'CONVITE'
          ? [item(c.id, c.nome, `${tr('Por convite')} · ${membrosDoCanal(c)}`), h('button', { type: 'button', role: 'menuitem', class: 'doc-escopo doc-escopo-gestao', onclick: () => abrirConvidados(c) }, h('span', {}, tr('Adicionar ou tirar convidados')), h('small', {}, String(membrosDoCanal(c))))]
          : [item(c.id, c.nome, rotuloVisibilidade(c.visibilidade))]),
        h('button', { type: 'button', role: 'menuitem', class: 'doc-escopo', onclick: abrirNovoCanal }, '＋ ', tr('Criar canal'))));
    };

    // ---------- árvore por seção ----------
    const campoBusca = h('input', { type: 'search', class: 'doc-busca', placeholder: tr('Buscar páginas e seções...'), 'aria-label': tr('Buscar páginas e seções'), value: estado.docBusca || '' });
    const secoesFechadas = new Set(estado.docFechadas || []);
    const paisFechados = new Set(estado.docPaisFechados || []);
    const abrirOrganizarPagina = (r) => {
      const descendentes = new Set([r.id]); let mudou = true;
      while (mudou) { mudou = false; for (const x of todos) if (x.paiId && descendentes.has(x.paiId) && !descendentes.has(x.id)) { descendentes.add(x.id); mudou = true; } }
      const secao = h('select', { class: 'doc-campo' }, ...dados.secoes.map((s) => h('option', { value: s }, s)));
      secao.value = r.secao;
      const mae = h('select', { class: 'doc-campo' }, h('option', { value: '' }, tr('Nenhuma (página principal da seção)')), ...todos.filter((x) => !descendentes.has(x.id)).map((x) => h('option', { value: x.id }, x.titulo)));
      mae.value = r.paiId && porId.has(r.paiId) ? r.paiId : '';
      DS.modal(tr('Organizar página'), [
        h('h3', {}, r.titulo), h('p', { class: 'suave' }, tr('{formato} · crie subpáginas ou reorganize sua documentação.', { formato: F.formato(r.tipo).nome })),
        h('div', { class: 'doc-forma' }, h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Seção')), secao), h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Página-mãe')), mae)),
        DS.rodape(DS.acao(tr('Excluir'), async () => { DS.fecharModal(); if (estado.docAberto === r.id) estado.docAberto = null; await organizar({ acao: 'excluir', id: r.id }, tr('Página excluída.')); }, { classe: 'perigo' }),
          DS.acao(tr('Duplicar'), async () => { DS.fecharModal(); await organizar({ acao: 'duplicar', id: r.id }); }, {}),
          DS.acao(tr('Subpágina'), () => { DS.fecharModal(); menuDeFormatos(r.secao, r.id); }, {}),
          DS.acao(tr('Mover'), async () => { DS.fecharModal(); await moverPara(r.id, secao.value, mae.value || null); }, { primaria: true }))], { tamanho: 'sm' });
    };
    const abrirOrganizarSecao = (nome) => {
      const campo = h('input', { class: 'doc-campo', type: 'text', maxlength: '60', 'aria-label': tr('Nome da seção') }); campo.value = nome;
      DS.modal(tr('Organizar seção'), [h('div', { class: 'doc-forma' }, h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Nome da seção')), campo)),
        h('p', { class: 'suave' }, tr('A seção organiza as páginas, mas não determina o conteúdo delas. Excluir a seção não apaga as páginas.')),
        DS.rodape(DS.acao(tr('Excluir seção'), async () => { DS.fecharModal(); await organizar({ acao: 'excluirSecao', nome }, tr('Seção removida. Páginas preservadas.')); }, { classe: 'perigo' }),
          DS.acao(tr('Salvar nome'), async () => { if (!campo.value.trim()) return; DS.fecharModal(); if (campo.value.trim() !== nome) await organizar({ acao: 'renomearSecao', de: nome, para: campo.value.trim() }, tr('Seção renomeada.')); }, { primaria: true }))], { tamanho: 'sm' });
    };
    const linhaDePagina = (r, nivel, trecho) => {
      const filhos = nivel < 8 ? visiveis.filter((x) => x.paiId === r.id) : [];
      const fechada = paisFechados.has(r.id);
      const linha = h('div', { class: 'doc-item-linha' + (estado.docAberto === r.id && !editando ? ' ativo' : ''), draggable: 'true', 'data-pagina': r.id },
        h('button', { type: 'button', class: 'doc-expande' + (filhos.length ? '' : ' vazio'), 'aria-label': tr('Expandir subpáginas'), 'aria-expanded': String(!fechada), onclick: (e) => { e.stopPropagation(); if (fechada) paisFechados.delete(r.id); else paisFechados.add(r.id); estado.docPaisFechados = [...paisFechados]; pintarArvore(); } }, fechada ? '▸' : '▾'),
        h('button', { type: 'button', class: 'doc-item', title: r.titulo + ' · ' + F.formato(r.tipo).nome + (r.pilha === 'rascunho' ? ' · ' + tr('Rascunho') : ''), onclick: () => abrirPagina(r.id) },
          h('span', { class: 'doc-item-icone', 'aria-hidden': 'true' }, icone(r.tipo)),
          h('span', { class: 'doc-item-corpo' }, h('span', { class: 'doc-item-titulo' }, r.titulo), trecho ? h('span', { class: 'doc-item-meta' }, r.secao + (r.excerto ? ' · ' + String(r.excerto).slice(0, 90) : '')) : null),
          r.pilha === 'rascunho' ? h('span', { class: 'doc-item-ponto', title: tr('Rascunho') }) : null),
        h('button', { type: 'button', class: 'doc-mini doc-mais-pagina', title: tr('Opções da página'), 'aria-label': tr('Opções da página'), onclick: (e) => { e.stopPropagation(); abrirOrganizarPagina(r); } }, '⋯'));
      linha.style.setProperty('--nivel', String(nivel));
      linha.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', r.id); e.dataTransfer.effectAllowed = 'move'; });
      linha.addEventListener('dragover', (e) => { e.preventDefault(); linha.classList.add('alvo'); });
      linha.addEventListener('dragleave', () => linha.classList.remove('alvo'));
      linha.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); linha.classList.remove('alvo'); const id = e.dataTransfer.getData('text/plain'); if (id && id !== r.id) moverPara(id, r.secao, r.id); });
      return [linha, ...(fechada ? [] : filhos.flatMap((f) => linhaDePagina(f, nivel + 1, false)))];
    };
    const pintarArvore = () => {
      arvore.textContent = '';
      const q = semAcento(campoBusca.value || '').trim();
      const cabecalhoDoEscopo = h('div', { class: 'doc-arvore-cab' }, h('span', { class: 'doc-rotulo-mini' }, tr('Espaço de documentação')),
        h('button', { type: 'button', class: 'doc-escopo-botao', title: tr('Escolher espaço de documentação'), 'aria-haspopup': 'menu', onclick: abrirEscopos }, h('span', {}, nomeDoEscopo), '⌄'));
      arvore.append(
        cabecalhoDoEscopo,
        h('div', { class: 'doc-arvore-topo' }, campoBusca),
        h('div', { class: 'doc-estrutura' }, h('span', {}, tr('Estrutura')),
          h('button', { type: 'button', class: 'doc-mini', title: tr('Nova seção'), 'aria-label': tr('Nova seção'), onclick: abrirNovaSecao }, '⊞'),
          h('button', { type: 'button', class: 'doc-mini', title: tr('Nova página'), 'aria-label': tr('Nova página'), onclick: () => menuDeFormatos(null, null) }, '＋')),
        h('button', { type: 'button', class: 'doc-item doc-inicio' + (!estado.docAberto && !editando ? ' ativo' : ''), onclick: abrirInicio }, h('span', { class: 'doc-item-corpo' }, h('span', { class: 'doc-item-titulo' }, tr('Visão geral')))));
      if (q) {
        const achados = visiveis.filter((r) => semAcento(r.titulo).includes(q) || semAcento(r.secao).includes(q) || semAcento(r.excerto).includes(q) || semAcento(F.formato(r.tipo).nome).includes(q));
        arvore.append(h('p', { class: 'doc-aviso' }, achados.length ? tr('{n} resultado(s)', { n: achados.length }) : tr('Nada com esse texto.')), ...achados.flatMap((r) => linhaDePagina({ ...r, paiId: null }, 0, true).slice(0, 1)));
        return;
      }
      const nomes = [...new Set([...(escopo === 'meus' ? dados.secoes : []), ...visiveis.map((r) => r.secao)])];
      for (const nome of nomes) {
        const raizes = visiveis.filter((r) => r.secao === nome && (!r.paiId || !idsVisiveis.has(r.paiId)));
        const fechada = secoesFechadas.has(nome) && !raizes.some((r) => r.id === estado.docAberto);
        const cab = h('div', { class: 'doc-secao-linha', 'data-secao': nome },
          h('button', { type: 'button', class: 'doc-expande', 'aria-expanded': String(!fechada), 'aria-label': tr('Recolher seção'), onclick: () => { if (fechada) secoesFechadas.delete(nome); else secoesFechadas.add(nome); estado.docFechadas = [...secoesFechadas]; pintarArvore(); } }, fechada ? '▸' : '▾'),
          h('span', { class: 'doc-grupo-nome' }, nome), h('span', { class: 'doc-grupo-conta' }, String(visiveis.filter((r) => r.secao === nome).length)),
          h('button', { type: 'button', class: 'doc-mini', title: tr('Nova página nesta seção'), 'aria-label': tr('Nova página nesta seção'), onclick: () => menuDeFormatos(nome, null) }, '＋'),
          h('button', { type: 'button', class: 'doc-mini', title: tr('Editar seção'), 'aria-label': tr('Editar seção'), onclick: () => abrirOrganizarSecao(nome) }, '⋯'));
        cab.addEventListener('dragover', (e) => { e.preventDefault(); cab.classList.add('alvo'); });
        cab.addEventListener('dragleave', () => cab.classList.remove('alvo'));
        cab.addEventListener('drop', (e) => { e.preventDefault(); cab.classList.remove('alvo'); const id = e.dataTransfer.getData('text/plain'); if (id) moverPara(id, nome, null); });
        arvore.append(cab);
        if (!fechada) arvore.append(...(raizes.length ? raizes.flatMap((r) => linhaDePagina(r, 0, false)) : [h('p', { class: 'doc-aviso doc-secao-vazia' }, tr('Nenhuma página'))]));
      }
      if (!nomes.length) arvore.append(h('p', { class: 'doc-aviso' }, escopo === 'meus' ? tr('Crie uma seção ou sua primeira página.') : tr('Nada publicado neste canal ainda.')));
      if (dados.ilegiveis) arvore.append(h('p', { class: 'doc-aviso' }, dados.ilegiveis + ' ' + tr('arquivo(s) ilegíveis ficaram de fora.')));
    };
    function abrirNovaSecao() {
      const campo = h('input', { class: 'doc-campo', type: 'text', maxlength: '60', placeholder: tr('Nome da seção'), 'aria-label': tr('Nome da seção') });
      const criar = async () => { const nome = campo.value.trim(); if (!nome) { campo.focus(); return; } DS.fecharModal(); await organizar({ acao: 'criarSecao', nome }, tr('Seção criada. Adicione páginas quando quiser.')); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') criar(); });
      DS.modal(tr('Nova seção'), [h('div', { class: 'doc-forma' }, h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Nome da seção')), campo)), DS.rodape(DS.acao(tr('Cancelar'), () => DS.fecharModal(), {}), DS.acao(tr('Criar seção'), criar, { primaria: true }))], { tamanho: 'sm' });
      setTimeout(() => campo.focus(), 0);
    }
    campoBusca.oninput = () => { estado.docBusca = campoBusca.value; pintarArvore(); campoBusca.focus(); };

    // resize da árvore
    const alca = h('div', { class: 'doc-alca', role: 'separator', 'aria-label': tr('Ajustar largura da navegação'), title: tr('Arraste para ajustar a largura') });
    alca.addEventListener('pointerdown', (e) => {
      e.preventDefault(); alca.setPointerCapture?.(e.pointerId); alca.classList.add('movendo');
      const mover = (ev) => { const larg = Math.max(180, Math.min(440, ev.clientX - caixa.getBoundingClientRect().left)); estado.docLargura = Math.round(larg); caixa.style.setProperty('--doc-nav', estado.docLargura + 'px'); };
      const soltar = () => { alca.classList.remove('movendo'); alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); };
      alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar);
    });
    caixa.append(alca);

    // ---------- barra de ações da página ----------
    const montarTopo = (partes, acoes) => topo.append(h('div', { class: 'doc-topo-esq' }, h('button', { type: 'button', class: 'doc-mini', title: tr('Mostrar ou recolher a navegação'), 'aria-label': tr('Mostrar ou recolher a navegação'), onclick: () => { estado.docNavFechada = !estado.docNavFechada; caixa.classList.toggle('sem-arvore', estado.docNavFechada); } }, '☰'), trilha(...partes)),
      h('div', { class: 'doc-topo-dir' }, indicador, acoes || null));

    const salvarEdicao = async ({ silencioso } = {}) => {
      const e = estado.docEdit;
      if (!e) return null;
      if (!e.titulo.trim()) { avisar(tr('Defina o título antes de salvar.'), true); document.querySelector('#doc-titulo')?.focus(); return null; }
      const pacote = { titulo: e.titulo.trim(), resumo: e.resumo.trim(), secao: e.secao.trim() || 'Guia', visibilidade: e.visibilidade, paiId: e.paiId || null, tela: e.tela || null, ...(e.nova ? { tipo: e.tipo } : {}), ...(e.tipo === 'markdown' ? { corpo: e.corpo } : { conteudo: e.conteudo }) };
      const r = await chamar(() => api.documentosSalvar(root, e.id || null, pacote));
      if (!r) return null;
      estado.docEdit = null; estado.docAberto = r.documento.id;
      if (!silencioso) { estado.docNota = tr('Alterações salvas como rascunho. Publique quando estiver pronto.'); recarregar(); }
      return r.documento;
    };

    // ---------- janelas: publicar, compartilhar, histórico ----------
    const abrirPublicar = async (r) => {
      let id = r?.id;
      if (estado.docEdit) { const salvo = await salvarEdicao({ silencioso: true }); if (!salvo) return; id = salvo.id; }
      if (!id) return;
      const titulo = (porId.get(id) || r || estado.docEdit || {}).titulo;
      const alvoCanal = h('select', { class: 'doc-campo', id: 'doc-publicar-canal', 'aria-label': tr('Canal de destino') }, h('option', { value: '' }, tr('Todo o projeto (sem canal específico)')), ...canais.map((c) => h('option', { value: c.id }, c.nome + ' · ' + rotuloVisibilidade(c.visibilidade))));
      if (escopo !== 'meus') alvoCanal.value = escopo;
      const descricao = h('p', { class: 'suave' });
      const descrever = () => {
        const c = canais.find((x) => x.id === alvoCanal.value);
        if (!c) { descricao.textContent = tr('A página fica na documentação de todo o projeto.'); return; }
        const nota = c.visibilidade === 'PRIVADO' ? tr('Canal privado: a página fica só com você e não vai à IA.')
          : c.visibilidade === 'CONVITE' ? tr('Canal por convite: só quem está na lista de {n} lê a página — ela não vai à IA nem ao canal de conversa.', { n: String(membrosDoCanal(c)) })
          : '';
        descricao.textContent = (c.descricao || tr('Sem descrição')) + (nota ? ' · ' + nota : '');
      };
      alvoCanal.onchange = descrever; descrever();
      DS.modal(tr('Publicar documentação'), [h('p', {}, tr('Escolha o canal do projeto que receberá a versão publicada de "{titulo}".', { titulo })),
        h('div', { class: 'doc-forma' }, h('div', { class: 'doc-forma-campo' }, h('label', { for: 'doc-publicar-canal' }, tr('Canal de destino')), alvoCanal), descricao),
        h('p', { class: 'doc-aviso' }, tr('A visibilidade é a do canal. Pedirei sua confirmação antes de publicar.')),
        DS.rodape(DS.acao(tr('Voltar'), () => { DS.fecharModal(); recarregar(); }, {}), DS.acao(tr('Publicar no canal'), async () => {
          const x = await chamar(() => api.documentosPublicar(root, id, alvoCanal.value || undefined));
          DS.fecharModal();
          estado.docAberto = id; estado.docNota = x && !x.canceled ? tr('Publicado na documentação do projeto.') : tr('Publicação cancelada.'); recarregar();
        }, { primaria: true }))], { tamanho: 'sm' });
    };
    const abrirCompartilhar = (r, completo) => {
      const url = 'prumo://documentos/' + r.id;
      const nomesDosCanais = listaSegura(completo?.canais).map((id) => canais.find((c) => c.id === id)?.nome).filter(Boolean);
      DS.modal(tr('Compartilhar'), [
        h('p', { class: 'suave' }, tr('Cada canal define seu próprio público. Você também pode criar sua cópia e editar sem alterar a origem.')),
        h('div', { class: 'doc-forma-campo' }, h('label', {}, tr('Referência da página')), h('code', { class: 'doc-referencia', 'data-i18n-ignore': '' }, url), DS.acao(tr('Copiar referência'), async () => { try { await navigator.clipboard.writeText(url); avisar(tr('Referência copiada.')); } catch { avisar(tr('Copie o endereço exibido.'), true); } }, { compacto: true })),
        h('h3', { class: 'doc-sub' }, tr('Publicações')),
        r.pilha === 'publicado' || nomesDosCanais.length ? h('p', {}, nomesDosCanais.length ? nomesDosCanais.join(', ') : tr('Publicada na documentação de todo o projeto.')) : h('p', { class: 'suave' }, tr('Ainda não publicada. O compartilhamento entre pessoas depende de publicação.')),
        DS.rodape(
          DS.acao(tr('Publicar no canal'), async () => { const x = await chamar(() => api.documentosCanal(root, r.id)); DS.fecharModal(); estado.docNota = x && !x.canceled ? tr('Anúncio publicado no canal do projeto.') : tr('Nada foi publicado no canal: cancelado ou falhou.'); recarregar(); }, { desabilitado: r.pilha !== 'publicado' || !podeAnunciar(r), titulo: podeAnunciar(r) ? tr('Avisa o canal de conversa do projeto que a página está na documentação') : tr('Página de canal privado ou por convite: o anúncio é só para o projeto aberto.') }),
          DS.acao(tr('Exportar para o repositório'), async () => { const x = await chamar(() => api.documentosExportar(root)); DS.fecharModal(); const n = listaSegura(x && x.arquivos).length; estado.docNota = x && !x.canceled ? tr('{n} arquivo(s) escritos em {destino}.', { n, destino: String(x.destino || '—') }) : tr('Nada foi exportado: cancelado ou falhou.'); recarregar(); }, {}),
          DS.acao(tr('Criar minha cópia'), async () => { DS.fecharModal(); await organizar({ acao: 'duplicar', id: r.id }, tr('Cópia independente criada. A versão original foi preservada.')); }, { primaria: true }))], { tamanho: 'sm' });
    };
    const abrirHistorico = async (r) => {
      const h0 = await chamar(() => api.documentosHistorico(root, r.id));
      if (!h0) return;
      const itens = h0.revisoes.map((rv) => h('div', { class: 'doc-historico-item' }, h('div', {}, h('b', {}, 'v' + rv.versao), ' · ', rv.tipo), h('div', { class: 'suave' }, rv.autor + ' · ' + new Date(rv.em).toLocaleString('pt-BR')),
        rv.podeCopiar ? DS.acao(tr('Criar cópia desta versão'), async () => { DS.fecharModal(); await organizar({ acao: 'duplicar', id: r.id, versao: rv.versao }, tr('Cópia criada a partir da versão escolhida.')); }, { compacto: true }) : null));
      DS.modal(tr('Histórico de alterações'), [h('p', { class: 'suave' }, tr('Revisões desta página (as dez mais recentes). A cópia nasce como rascunho novo; a página atual não muda.')), ...(itens.length ? itens : [h('p', { class: 'suave' }, tr('Esta página ainda não tem revisões.'))]), DS.rodape(DS.acao(tr('Fechar'), () => DS.fecharModal(), {}))], { tamanho: 'sm' });
    };

    // ---------- anexos e links ----------
    const MIMES_ANEXO = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'image/png', 'image/jpeg'];
    const ROTULO_MIME = { 'application/pdf': 'PDF', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel', 'image/png': 'PNG', 'image/jpeg': 'JPEG' };
    const LIMITE_ANEXO = 900 * 1024;
    const MAX_ANEXO = 3;
    const emKB = (n) => Math.max(1, Math.round((Number(n) || 0) / 1024)) + ' KB';
    const paraBase64 = (blob) => new Promise((resolver, rejeitar) => { const leitor = new FileReader(); leitor.onload = () => resolver(String(leitor.result).split(',')[1] || ''); leitor.onerror = () => rejeitar(leitor.error); leitor.readAsDataURL(blob); });
    const urlValida = (u) => { try { const x = new URL(String(u).trim()); return x.protocol === 'http:' || x.protocol === 'https:'; } catch { return false; } };
    const linhaDeAnexo = (a) => h('div', { class: 'doc-linha' }, h('span', { class: 'doc-linha-nome' }, String(a && a.nome || '—')), h('span', { class: 'doc-linha-meta' }, emKB(a && a.tamanho), ' · ', ROTULO_MIME[String(a && a.mime || '')] || String(a && a.mime || '—')));
    const linhaDeLink = (l) => h('div', { class: 'doc-linha' }, h('span', { class: 'doc-linha-nome' }, String(l && l.rotulo || '—')), h('span', { class: 'doc-linha-url' }, String(l && l.url || '—')));
    const painelAnexos = (id, doc) => {
      const anexos = listaSegura(doc && doc.anexos); const links = listaSegura(doc && doc.links);
      const msg = h('p', { class: 'doc-anexo-msg', role: 'status' });
      const entrada = h('input', { type: 'file', class: 'doc-arquivo-entrada', accept: MIMES_ANEXO.join(','), multiple: true, hidden: true });
      const rotulo = h('input', { class: 'doc-campo doc-link-rotulo', type: 'text', maxlength: '80', placeholder: tr('Rótulo do link'), 'aria-label': tr('Rótulo do link') });
      const endereco = h('input', { class: 'doc-campo doc-link-endereco', type: 'text', maxlength: '500', placeholder: tr('Endereço (https://…)'), 'aria-label': tr('Endereço (https://…)') });
      entrada.onchange = async () => {
        const escolhidos = [...(entrada.files || [])]; entrada.value = '';
        if (!escolhidos.length) return;
        if (escolhidos.some((f) => f.size > LIMITE_ANEXO)) { msg.textContent = tr('Passam de 900 KB: nada foi anexado.'); return; }
        if (escolhidos.some((f) => !MIMES_ANEXO.includes(f.type))) { msg.textContent = tr('Tipo não permitido: use PDF, Word, Excel, PNG ou JPEG.'); return; }
        const cortados = escolhidos.length > MAX_ANEXO ? tr('São no máximo 3 anexos por vez; os demais ficaram de fora.') : '';
        msg.textContent = tr('Lendo os arquivos…');
        const novos = [];
        for (const f of escolhidos.slice(0, MAX_ANEXO)) { try { novos.push({ nome: String(f.name || '—').slice(0, 120), mime: f.type, tamanho: f.size, dados: await paraBase64(f) }); } catch { msg.textContent = tr('Não foi possível ler os arquivos.'); return; } }
        const r = await chamar(() => api.documentosAnexar(root, id, { anexos: novos }));
        if (!r || !r.documento) { msg.textContent = tr('Não foi possível anexar os arquivos.'); return; }
        estado.docNota = tr('Anexos enviados para o documento.') + (cortados ? ' ' + cortados : ''); recarregar();
      };
      const adicionarLink = async () => {
        const nome = rotulo.value.trim(); const url = endereco.value.trim();
        if (!nome || !url) { msg.textContent = tr('Informe o rótulo e o endereço do link.'); return; }
        if (!urlValida(url)) { msg.textContent = tr('Endereço inválido: use http ou https.'); return; }
        const r = await chamar(() => api.documentosAnexar(root, id, { links: [{ rotulo: nome.slice(0, 80), url: url.slice(0, 500) }] }));
        if (!r || !r.documento) { msg.textContent = tr('Não foi possível adicionar o link.'); return; }
        estado.docNota = tr('Link adicionado ao documento.'); recarregar();
      };
      return h('details', { class: 'doc-anexos', open: anexos.length || links.length ? '' : false },
        h('summary', { class: 'doc-anexos-titulo' }, tr('Anexos e links'), h('span', { class: 'doc-grupo-conta' }, String(anexos.length + links.length)), DS.info(tr('O agente lê o texto do documento e a lista de links; ele não abre os arquivos anexados.'), { rotulo: tr('Sobre os anexos') })),
        anexos.length ? h('div', {}, ...anexos.map(linhaDeAnexo)) : null, links.length ? h('div', {}, ...links.map(linhaDeLink)) : null,
        !anexos.length && !links.length ? h('p', { class: 'doc-anexo-vazio' }, tr('Nenhum anexo nem link.')) : null,
        h('div', { class: 'doc-link-forma' }, DS.acao(tr('Anexar arquivos'), () => entrada.click(), { icone: 'clipe', compacto: true }), entrada, rotulo, endereco, DS.acao(tr('Adicionar link'), adicionarLink, { compacto: true })), msg);
    };

    // ---------- visão geral ----------
    const mostrarInicio = () => {
      montarTopo([{ texto: nomeDoEscopo }]);
      const publicadas = visiveis.filter((r) => r.pilha === 'publicado');
      const porSecao = new Map();
      for (const r of visiveis) { if (!porSecao.has(r.secao)) porSecao.set(r.secao, []); porSecao.get(r.secao).push(r); }
      const recentes = [...visiveis].sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm))).slice(0, 6);
      leitura.append(h('div', { class: 'doc-hero' }, h('h1', {}, tr('Documentação do projeto')),
        h('p', { class: 'doc-hero-texto' }, tr('Guias, requisitos, referência de API, fluxos e decisões num só lugar. O que for publicado vale para o projeto, e a IA lê se você liberar.')),
        h('div', { class: 'doc-hero-numeros' }, h('span', {}, h('strong', {}, String(publicadas.length)), ' ', tr('publicadas')), h('span', {}, h('strong', {}, String(rascunhosAbertos.length)), ' ', tr('rascunhos seus')), h('span', {}, h('strong', {}, String(porSecao.size)), ' ', tr('seções'))),
        h('div', { class: 'doc-acoes' }, DS.acao(tr('Nova página'), () => menuDeFormatos(null, null), { primaria: true, icone: 'mais' }))));
      if (!visiveis.length) { leitura.append(h('div', { class: 'doc-vazio' }, h('h2', {}, tr('Comece a documentação deste projeto')), h('p', { class: 'suave' }, tr('Escolha um formato, escreva um rascunho e publique quando estiver pronto.')))); return; }
      leitura.append(h('h2', { class: 'doc-sub' }, tr('Seções')), h('div', { class: 'doc-secoes' }, ...[...porSecao.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([nome, itens]) => h('div', { class: 'doc-secao' },
        h('h3', {}, nome, h('span', { class: 'doc-grupo-conta' }, String(itens.length))),
        h('ul', {}, ...itens.slice(0, 5).map((r) => h('li', {}, h('button', { type: 'button', class: 'doc-link-lista', onclick: () => abrirPagina(r.id) }, icone(r.tipo) + ' ' + r.titulo)))),
        itens.length > 5 ? h('p', { class: 'suave' }, tr('e mais {n}', { n: itens.length - 5 })) : null))));
      leitura.append(h('h2', { class: 'doc-sub' }, tr('Atualizados recentemente')), h('ul', { class: 'doc-recentes' }, ...recentes.map((r) => h('li', {}, h('button', { type: 'button', class: 'doc-link-lista', onclick: () => abrirPagina(r.id) }, r.titulo), h('span', { class: 'doc-recente-meta' }, r.pilha === 'rascunho' ? tr('rascunho') : r.secao, ' · ', r.autor, ' · ', dataCurta(r.atualizadoEm))))));
      // Cobertura de um relance: cada tela do aplicativo, o que documenta e se a página vai ou não à IA. Só leitura: a decisão é de Agentes › Contextos.
      const porTela = new Map();
      for (const r of listaSegura(dados.publicados)) {
        if (!r.tela) continue;
        if (!porTela.has(r.tela)) porTela.set(r.tela, []);
        porTela.get(r.tela).push(r);
      }
      leitura.append(h('h2', { class: 'doc-sub' }, tr('Documentação por tela')),
        h('div', { class: 'doc-cobertura' }, ...telasDoMenu.map((tela) => {
          const paginas = porTela.get(tela.id) || [];
          return h('div', { class: 'doc-cobertura-linha', 'data-tela': tela.id },
            h('span', { class: 'doc-cobertura-tela' }, tr(tela.rotulo)),
            paginas.length
              ? h('span', { class: 'doc-cobertura-paginas' }, ...paginas.map((p) => h('span', { class: 'doc-cobertura-pagina' },
                h('button', { type: 'button', class: 'doc-link-lista', onclick: () => abrirPagina(p.id) }, p.titulo),
                DS.chip(foraDaIa.has(p.id) ? tr('não vai à IA') : tr('vai à IA'), foraDaIa.has(p.id) ? 'aviso' : 'ok'))))
              : h('button', { type: 'button', class: 'doc-cobertura-vazia doc-link-lista', title: tr('Criar a documentação desta tela'), onclick: () => menuDeFormatos(null, null, tela.id) }, tr('sem documentação'), ' ＋'));
        })),
        h('p', { class: 'doc-cobertura-dica suave' }, tr('O que cada página vai à IA se muda em Agentes › Contextos.')));
    };

    // ---------- edição ----------
    const abrirEditor = () => {
      const e = estado.docEdit;
      const sujar = () => { e.sujo = true; indicador.textContent = tr('Alterações não salvas'); };
      indicador.textContent = e.sujo ? tr('Alterações não salvas') : tr('Modo de edição');
      const acoes = h('div', { class: 'doc-barra-acoes' },
        botaoTexto('✕ ' + tr('Cancelar'), () => comConfirmacaoDeDescarte(() => { estado.docEdit = null; if (e.nova) estado.docAberto = null; recarregar(); }), tr('Cancelar edição'), 'cancelar'),
        botaoTexto('✓ ' + tr('Salvar'), () => salvarEdicao(), tr('Salvar alterações'), 'salvar'),
        botaoTexto('↥ ' + tr('Publicar'), () => abrirPublicar(e.id ? porId.get(e.id) : null), tr('Publicar em um canal do projeto'), 'publicar'));
      montarTopo([{ texto: nomeDoEscopo, fn: abrirInicio }, { texto: e.secao }, { texto: F.formato(e.tipo).nome }], acoes);
      const titulo = h('textarea', { class: 'doc-campo doc-campo-titulo', id: 'doc-titulo', rows: '1', maxlength: '160', placeholder: tr('Título da página...'), 'aria-label': tr('Título da página') }); titulo.value = e.titulo;
      // Título continua sendo uma linha só: sem Enter no meio, mas o quadro cresce para mostrar o título inteiro enquanto se escreve.
      titulo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.preventDefault(); });
      titulo.addEventListener('input', () => { e.titulo = titulo.value; sujar(); });
      const resumo = h('textarea', { class: 'doc-campo doc-resumo', rows: '2', maxlength: '400', placeholder: tr('Escreva uma breve descrição (opcional)...'), 'aria-label': tr('Descrição da página') }); resumo.value = e.resumo;
      resumo.addEventListener('input', () => { e.resumo = resumo.value; sujar(); });
      const secao = h('input', { class: 'doc-campo doc-campo-secao', type: 'text', maxlength: '60', list: 'doc-secoes', placeholder: tr('Seção'), 'aria-label': tr('Seção') }); secao.value = e.secao;
      secao.addEventListener('input', () => { e.secao = secao.value; sujar(); });
      const lista = h('datalist', { id: 'doc-secoes' }, ...(dados.secoes.length ? dados.secoes : ['Guia', 'Requisitos', 'API', 'Decisões', 'Operação']).map((x) => h('option', { value: x })));
      const vis = h('select', { class: 'doc-campo', id: 'doc-visibilidade', 'aria-label': tr('Visibilidade') }, h('option', { value: 'PROJETO' }, tr('Todo o projeto')), h('option', { value: 'PRIVADO' }, tr('Só eu (rascunho privado)'))); vis.value = e.visibilidade;
      vis.addEventListener('change', () => { e.visibilidade = vis.value; sujar(); });
      // Qualquer página pode documentar uma tela do aplicativo, em qualquer formato: a escolha fica no topo, junto de Seção e Visibilidade.
      const telas = h('select', { class: 'doc-campo', id: 'doc-editor-tela', 'aria-label': tr('Tela') }, h('option', { value: '' }, tr('Nenhuma tela')),
        ...telasDoMenu.map((tela) => h('option', { value: tela.id }, tr(tela.rotulo))));
      telas.value = e.tela ?? '';
      telas.addEventListener('change', () => { e.tela = telas.value || null; sujar(); });
      leitura.append(h('div', { class: 'doc-editor-topo' }, titulo, secao, lista,
        h('label', { class: 'doc-rotulo-vis', for: 'doc-editor-tela' }, tr('Tela'), telas),
        h('label', { class: 'doc-rotulo-vis', for: 'doc-visibilidade' }, tr('Visibilidade'), vis)), resumo, h('div', { class: 'doc-editor-corpo' }, F.editar(e, sujar)));
      if (e.nova) setTimeout(() => titulo.focus(), 0);
    };

    // ---------- leitura ----------
    const ler = async (r) => {
      let rodape = null;
      const cheio = await chamar(() => api.documentosObter(root, r.id));
      if (!cheio) { montarTopo([{ texto: nomeDoEscopo, fn: abrirInicio }]); leitura.append(h('p', { class: 'doc-erro' }, tr('Não foi possível abrir este documento.'))); return; }
      const d = cheio.documento;
      const editar = async () => {
        const base = await chamar(() => api.documentosObter(root, r.id)); if (!base) return;
        const x = base.documento;
        estado.docEdit = { id: r.id, tipo: x.tipo, titulo: x.titulo, resumo: x.resumo || '', secao: x.secao, paiId: x.paiId || null, visibilidade: x.visibilidade === 'PRIVADO' ? 'PRIVADO' : 'PROJETO', tela: x.tela ?? null, corpo: x.corpo, versao: x.versao, conteudo: JSON.parse(JSON.stringify(x.conteudo || F.vazio(x.tipo))), sujo: false, nova: false };
        recarregar();
      };
      indicador.textContent = r.pilha === 'rascunho' ? tr('Rascunho') : tr('Versão publicada');
      const acoes = h('div', { class: 'doc-barra-acoes' },
        botaoTexto('◷ ' + tr('Histórico'), () => abrirHistorico(r), tr('Histórico de edições')),
        botaoTexto('⧉ ' + tr('Duplicar'), () => organizar({ acao: 'duplicar', id: r.id }, tr('Cópia independente criada. A versão original foi preservada.')), tr('Fazer minha própria cópia')),
        botaoTexto('↗ ' + tr('Compartilhar'), () => abrirCompartilhar(r, d), tr('Compartilhar')),
        botaoTexto('✎ ' + tr('Editar'), editar, tr('Editar esta página'), 'editar'),
        botaoTexto('↥ ' + tr('Publicar'), () => abrirPublicar(r), tr('Publicar em um canal do projeto'), 'publicar'));
      montarTopo([{ texto: nomeDoEscopo, fn: abrirInicio }, { texto: r.secao }, { texto: F.formato(r.tipo).nome }], acoes);
      const meta = h('div', { class: 'doc-meta' }, DS.chip(r.pilha === 'publicado' ? tr('Publicado') : tr('Rascunho'), r.pilha === 'publicado' ? 'ok' : 'aviso'),
        d.visibilidade === 'PRIVADO' ? DS.chip(tr('Só você'), 'aviso') : null, h('span', { class: 'suave' }, F.formato(r.tipo).nome),
        // o rótulo da tela documentada aparece como texto, do mesmo jeito que o nome do formato
        d.tela ? h('span', { class: 'suave' }, tr('Tela: {t}', { t: rotuloDaTela(d.tela) })) : null, h('span', { class: 'suave' }, 'v' + (d.versao || 1)),
        h('span', { class: 'suave' }, d.autor), h('span', { class: 'suave' }, tr('Atualizado em {data}', { data: dataCurta(d.atualizadoEm) })));
      const cab = h('div', { class: 'doc-topo' }, h('h1', {}, d.titulo), d.resumo ? h('p', { class: 'doc-resumo-leitura' }, d.resumo) : null, meta);
      if (r.adulterado) cab.append(h('p', { class: 'doc-alerta' }, tr('O arquivo mudou fora do Prumo: o conteúdo não confere com a última gravação.')));
      if (r.alertaDeInstrucao) cab.append(h('p', { class: 'doc-alerta' }, tr('O texto tem trecho que parece instrução para a IA. Ele é lido como dado, não como ordem.')));
      leitura.append(cab, h('div', { class: 'doc-conteudo' }, ...F.ler(d)));
      rodape = h('footer', { class: 'doc-rodape' }, h('span', {}, F.formato(r.tipo).nome + ' · ' + nomeDoEscopo), h('span', {}, d.autor + ' · ' + tr('Atualizado em {data}', { data: dataCurta(d.atualizadoEm) })));
      // anterior / próxima entre as páginas publicadas visíveis
      const ordem = visiveis.filter((x) => x.pilha === 'publicado').sort((a, b) => a.secao.localeCompare(b.secao) || a.titulo.localeCompare(b.titulo));
      const pos = ordem.findIndex((x) => x.id === r.id);
      if (pos >= 0 && ordem.length > 1) {
        const vizinho = (x, sentido) => x ? h('button', { type: 'button', class: 'doc-pager-item ' + sentido, onclick: () => abrirPagina(x.id) }, h('span', { class: 'doc-pager-rotulo' }, sentido === 'ant' ? tr('Anterior') : tr('Próxima')), h('span', { class: 'doc-pager-titulo' }, x.titulo)) : h('span', {});
        leitura.append(h('nav', { class: 'doc-pager', 'aria-label': tr('Navegar entre páginas') }, vizinho(ordem[pos - 1], 'ant'), vizinho(ordem[pos + 1], 'prox')));
      }
      leitura.append(painelAnexos(r.id, d), rodape);
    };

    // ---------- montar ----------
    el.append(caixa);
    pintarArvore();
    if (estado.docNota) { el.prepend(h('p', { class: 'doc-nota', role: 'status' }, estado.docNota)); estado.docNota = null; }
    // o <body> do app também tem data-menu: só vale o menu desta tela
    caixa.addEventListener('click', (e) => { if (!e.target.closest('.doc-menu-tipos, .doc-escopo-botao')) fecharMenus(); }, true);
    // Ctrl+S é o gesto de quem escreve: salva sem tirar a mão do texto
    caixa.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (estado.docEdit) salvarEdicao(); else avisar(tr('Tudo salvo.'));
    });
    if (estado.docEdit) abrirEditor();
    else if (alvo) await ler(alvo);
    else { estado.docAberto = null; mostrarInicio(); }
  };
