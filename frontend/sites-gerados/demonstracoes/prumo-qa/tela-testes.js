'use strict';
// Layout inspirado nas partes do VS Code (barra de atividades, barra lateral, editor com abas, painel e barra de status). O editor é o Monaco, o mesmo do VS Code,
// numa página isolada (telas/editor-de-codigo); tudo que escreve (salvar, criar) continua nos canais do Prumo com confirmação nativa.
(() => {
  const TIPOS_DE_ARQUIVO = [[/\.(?:[cm]?[jt]sx?)$/i, 'script', 'codigo'], [/\.py$/i, 'python', 'codigo'], [/\.feature$/i, 'feature', 'livro'], [/\.(?:ya?ml|json|toml|ini)$/i, 'config', 'arquivo'],
    [/\.(?:md|txt)$/i, 'doc', 'livro'], [/\.(?:png|jpe?g|gif|svg|webp)$/i, 'imagem', 'imagem']];
  const tipoDoArquivo = (nome) => TIPOS_DE_ARQUIVO.find(([re]) => re.test(nome)) || [null, 'texto', 'arquivo'];
  const ARQUIVO_DE_DOCUMENTO = /\.(?:md|markdown)$/i;
  const recuo = (linha) => linha.length - linha.trimStart().length;

  /** Botão de arquivo do explorador, com ícone e cor por tipo. */
  function botaoDeArquivo(arquivo, nome, aoAbrir, detalhe, aoFixar) {
    const [, tipo, ic] = tipoDoArquivo(arquivo);
    return h('button', { type: 'button', class: 'ds-ide-arquivo', 'data-arquivo': arquivo, 'data-tipo': tipo, title: arquivo, onclick: () => aoAbrir(arquivo), ondblclick: () => aoFixar?.(arquivo) },
      DS.icone(ic), h('span', {}, nome), detalhe ? h('span', { class: 'ds-sub' }, detalhe) : null);
  }

  /** Entradas declaradas em on.workflow_dispatch.inputs, na ordem do arquivo; o GitHub recusa o disparo sem as obrigatórias. */
  function entradasDoWorkflow(linhas) {
    const achadas = []; let emOn = false, emDispatch = false, emEntradas = false, atual = null;
    for (const linha of linhas) {
      if (!linha.trim() || /^\s*#/.test(linha)) continue;
      const k = /^\s*"?([\w-]+)"?:\s*(.*)$/.exec(linha); const n = recuo(linha);
      if (n === 0) { emOn = !!k && /^on$/i.test(k[1]) && k[2] === ''; emDispatch = emEntradas = false; atual = null; continue; }
      if (!emOn || !k) continue;
      if (n === 2) { emDispatch = k[1] === 'workflow_dispatch'; emEntradas = false; atual = null; continue; }
      if (!emDispatch) continue;
      if (n === 4) { emEntradas = k[1] === 'inputs'; atual = null; continue; }
      if (!emEntradas) continue;
      if (n === 6) { atual = k[2] === '' ? { nome: k[1], descricao: '', obrigatorio: false, padrao: '', tipo: 'string' } : null; if (atual) achadas.push(atual); continue; }
      if (n !== 8 || !atual) continue;
      const valor = k[2].trim().replace(/^["'](.*)["']$/, '$1');
      if (k[1] === 'description') atual.descricao = valor;
      else if (k[1] === 'required') atual.obrigatorio = valor === 'true';
      else if (k[1] === 'type') atual.tipo = valor || 'string';
      else if (k[1] === 'default') atual.padrao = valor;
    }
    return achadas;
  }

  /** Resumo de um workflow lido do texto (usado quando o arquivo vem do GitHub, sem passar pelo backend). */
  function resumoDoWorkflow(texto) {
    const linhas = texto.split(/\r?\n/); const nome = /^name:\s*["']?(.+?)["']?\s*$/m.exec(texto)?.[1] || null;
    const noJobs = linhas.findIndex((l) => /^jobs:\s*$/.test(l));
    const jobs = noJobs < 0 ? [] : linhas.slice(noJobs + 1).filter((l) => /^ {2}[\w-]+:\s*$/.test(l)).map((l) => l.trim().slice(0, -1));
    const eventos = []; const inicio = linhas.findIndex((l) => /^["']?on["']?:/.test(l));
    if (inicio >= 0) { const em = linhas[inicio].replace(/^["']?on["']?:\s*/, '').replace(/[\[\]\s]/g, ''); if (em) eventos.push(...em.split(',')); else for (const l of linhas.slice(inicio + 1)) { if (/^\S/.test(l) && l.trim()) break; const m = /^ {2}([\w-]+):/.exec(l); if (m) eventos.push(m[1]); } }
    return { nome, eventos, jobs, entradas: entradasDoWorkflow(linhas) };
  }

  /** Lê um diff unificado de um arquivo e devolve os trechos da versão nova: linhas novas (add), alteradas (mod) e o ponto onde algo foi removido (del). */
  function trechosDoDiff(diff) {
    const itens = []; let nova = 0, dentro = false, removidas = 0, adicionadas = [];
    const fecharBloco = () => {
      if (adicionadas.length) itens.push({ de: adicionadas[0], ate: adicionadas.at(-1), tipo: removidas ? 'mod' : 'add' });
      else if (removidas) itens.push({ de: Math.max(1, nova), ate: Math.max(1, nova), tipo: 'del' });
      removidas = 0; adicionadas = [];
    };
    for (const l of String(diff || '').split('\n')) {
      const cab = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
      if (cab) { fecharBloco(); nova = Number(cab[1]); dentro = true; continue; }
      if (!dentro || l.startsWith('\\')) continue;
      if (l.startsWith('+')) adicionadas.push(nova++); else if (l.startsWith('-')) removidas++; else { fecharBloco(); nova++; }
    }
    fecharBloco(); return itens;
  }

  /** Verificação simples no navegador (não substitui o validador do GitHub Actions): JSON e estrutura básica de YAML. */
  function problemasDe(arquivo, texto) {
    const p = []; const linhas = texto.split(/\r?\n/);
    if (/\.json$/i.test(arquivo)) {
      try { JSON.parse(texto); } catch (x) { const m = /position (\d+)/.exec(x.message); p.push({ linha: m ? texto.slice(0, Number(m[1])).split('\n').length : 1, nivel: 'erro', texto: x.message }); }
      return p;
    }
    if (!/\.ya?ml$/i.test(arquivo)) return p;
    let bloco = -1;
    linhas.forEach((l, i) => {
      if (bloco >= 0 && (!l.trim() || recuo(l) > bloco)) return; bloco = -1;
      if (/^\s*\t/.test(l)) p.push({ linha: i + 1, nivel: 'erro', texto: tr('Tabulação no recuo: YAML só aceita espaços.') });
      if (/:\s*[|>][+-]?\s*$/.test(l)) { bloco = recuo(l); return; }
      const s = l.replace(/#.*$/, '').replace(/\$\{\{.*?\}\}/g, '').replace(/(["']).*?\1/g, '');
      const conta = (a, b) => s.split(a).length - s.split(b).length;
      if (conta('[', ']') !== 0 || conta('{', '}') !== 0) p.push({ linha: i + 1, nivel: 'aviso', texto: tr('Colchetes ou chaves sem par nesta linha.') });
    });
    if (!/\.github\/workflows\//.test(arquivo)) return p;
    if (!linhas.some((l) => /^["']?on["']?:/.test(l))) p.push({ linha: 1, nivel: 'erro', texto: tr('O workflow não tem "on:" (quando ele roda).') });
    const noJobs = linhas.findIndex((l) => /^jobs:/.test(l));
    if (noJobs < 0) { p.push({ linha: 1, nivel: 'erro', texto: tr('O workflow não tem "jobs:".') }); return p; }
    const cabecas = []; for (let i = noJobs + 1; i < linhas.length; i++) { if (/^\S/.test(linhas[i]) && linhas[i].trim()) break; if (/^ {2}[\w-]+:\s*$/.test(linhas[i])) cabecas.push(i); }
    if (!cabecas.length) p.push({ linha: noJobs + 1, nivel: 'erro', texto: tr('Nenhum job declarado em "jobs:".') });
    cabecas.forEach((inicio, k) => {
      const corpo = linhas.slice(inicio + 1, cabecas[k + 1] ?? linhas.length).join('\n'); const nome = linhas[inicio].trim().slice(0, -1);
      if (!/^ {4}(runs-on|uses):/m.test(corpo)) p.push({ linha: inicio + 1, nivel: 'erro', texto: tr('O job "{n}" não tem "runs-on".', { n: nome }) });
      if (!/^ {4}(steps|uses):/m.test(corpo)) p.push({ linha: inicio + 1, nivel: 'erro', texto: tr('O job "{n}" não tem "steps".', { n: nome }) });
    });
    return p;
  }

  /**
   * Monta o workbench dentro de `corpo`. `o`: e, id, rotuloArvore, recursos {buscar, git}, lerArquivo(arquivo) -> {ok, conteudo, editavel, hash, linhas, motivo, destacar, vazio} | {ok:false, erro},
   * gravar(arquivo, texto, hash), aoAtivar(arquivo, linha), aoSalvar(r, arquivo), lateral(aba|null) -> nós do painel à direita, barra (nós do explorador),
   * recarregarArvore(), testesDoArquivo(arquivo), arquivosDeTeste(), executarExtra (nós), detalhesAoAbrir (abre o painel Detalhes ao ativar um arquivo), faixa(aba|null) -> nós fixos no topo do editor, guia {rotulo, fn} (botão ? na barra de atividades), vazio {titulo, descricao}.
   */
  function montar(corpo, o) {
    const { e, id = 'ide', recursos = {} } = o; const abas = []; const saida = [];
    let ativa = null, ultimoEsc = 0, acordeK = false, cursor = null, buscarPorPedido = null, quebra = false, minimapa = true, fonte = 14, armado = false, visao = 'explorador', painelAba = o.lateral ? 'detalhes' : 'problemas', problemas = [], rModo = 'arquivo', rItens = [], rSel = 0;
    const registrar = (texto) => { saida.push(new Date().toLocaleTimeString('pt-BR') + '  ' + texto); if (painelAba === 'saida') desenharPainel(); };
    const nomeDe = (arquivo) => arquivo.split('/').pop();

    const caixa = h('div', { class: 'ds-ide ds-wb', id, 'data-lateral': window.innerWidth < 720 ? 'fechada' : 'aberta', 'data-painel': 'fechado' });
    const atividades = h('nav', { class: 'ds-wb-atividades', 'aria-label': tr('Barra de atividades') });
    const lateral = h('div', { class: 'ds-ide-arvore ds-wb-lateral' });
    const visoes = Object.fromEntries(['explorador', 'buscar', 'git', 'executar'].map((k) => [k, h('section', { class: 'ds-wb-visao', 'data-visao': k, hidden: k !== 'explorador' })]));
    const arvoreEl = h('nav', { class: 'ds-wb-arvore', 'aria-label': o.rotuloArvore });
    lateral.append(...Object.values(visoes));
    let detalhes = [];

    // ---------- Editor: abas, trilha, área e painel inferior ----------
    const listaAbas = h('div', { class: 'ds-wb-abas', role: 'tablist', 'aria-label': tr('Arquivos abertos') });
    const salvarBtn = DS.acao('Salvar', () => salvar(), { id: 'ide-salvar', primaria: true, compacto: true, titulo: 'Salvar neste computador (Ctrl+S)', desabilitado: true });
    salvarBtn.append(h('span', { class: 'ds-wb-save-onde' }, tr('neste computador')));
    const descartarBtn = DS.acao('Descartar', () => descartar(), { id: 'ide-descartar', compacto: true, desabilitado: true });
    const bloqueadoEl = h('span', { class: 'ds-chip', id: 'ide-bloqueado', hidden: true, 'data-tom': 'aviso', title: tr('O arquivo contém o que parece um segredo; o Prumo não o exibe para edição. Edite em outro editor.') }, tr('Edição bloqueada'));
    const trilha = h('nav', { class: 'ds-wb-trilha', 'aria-label': tr('Caminho do arquivo') });
    const area = h('div', { class: 'ds-wb-area' }); const vistaEl = h('div', { class: 'ds-wb-vista', hidden: true });
    const editorDeCodigo = window.PrumoEditorDeCodigo.criar((m) => aoEventoDoEditor(m)); area.append(editorDeCodigo.quadro, vistaEl);
    // Preferências do editor (quebra de linha, minimapa, tamanho da fonte) ficam neste computador, para quem passa horas aqui.
    try { const g = JSON.parse(localStorage.getItem('prumo.ide.editor') || '{}'); if (typeof g.quebra === 'boolean') quebra = g.quebra; if (typeof g.minimapa === 'boolean') minimapa = g.minimapa; if (Number.isFinite(g.fonte)) fonte = Math.max(10, Math.min(28, g.fonte)); } catch { /* sem armazenamento: usa o padrão */ }
    const guardarOpcoes = () => { try { localStorage.setItem('prumo.ide.editor', JSON.stringify({ quebra, minimapa, fonte })); } catch { /* sem armazenamento */ } };
    editorDeCodigo.opcoes({ quebra, minimapa, fonte });
    const btn = (rotulo, fn, texto, extra = {}) => h('button', { type: 'button', class: 'ds-wb-mini', 'aria-label': tr(rotulo), title: tr(rotulo), onclick: fn, ...extra }, texto);
    const documentoBtn = btn('Ver como documento', () => alternarDocumento(), DS.icone('livro'), { id: 'ide-documento', 'aria-pressed': 'false', hidden: true });
    const painelBaixo = h('section', { class: 'ds-wb-painel', 'aria-label': tr('Painel inferior') });
    const abasPainel = h('div', { class: 'ds-wb-painel-abas', role: 'tablist', 'aria-label': tr('Painel inferior') });
    const conteudoPainel = h('div', { class: 'ds-wb-painel-corpo', role: 'tabpanel' });
    const terminalDaIde = o.terminal ? window.PrumoTerminalDaIde.criar((m) => aoEventoDoTerminal(m)) : null;
    // Alça de altura do painel inferior (Detalhes, Problemas, Terminal...): arrastar com o mouse ou usar as setas; a altura fica lembrada neste computador.
    const ALTURA_MIN = 120, chaveAltura = 'prumo.ide.painel-altura';
    const limitarAltura = (px) => Math.round(Math.max(ALTURA_MIN, Math.min(px, window.innerHeight * 0.8)));
    function definirAltura(px, guardar) { const v = limitarAltura(px); caixa.style.setProperty('--wb-painel-h', v + 'px'); alca.setAttribute('aria-valuenow', String(v)); if (guardar) { try { localStorage.setItem(chaveAltura, String(v)); } catch { /* sem armazenamento: vale só nesta sessão */ } } return v; }
    const alca = h('div', { class: 'ds-wb-painel-alca', id: id + '-painel-alca', role: 'separator', tabindex: '0', 'aria-orientation': 'horizontal', 'aria-label': tr('Ajustar altura do painel inferior'), 'aria-valuemin': String(ALTURA_MIN), title: tr('Arraste para ajustar a altura; use as setas do teclado') });
    const alturaAtual = () => parseFloat(getComputedStyle(caixa).getPropertyValue('--wb-painel-h')) || (caixa.querySelector('.ds-wb-painel-corpo')?.offsetHeight ?? 180);
    alca.addEventListener('pointerdown', (ev) => { ev.preventDefault(); alca.setPointerCapture(ev.pointerId); const y0 = ev.clientY, h0 = alturaAtual(); alca.dataset.arrastando = 'sim';
      const mover = (m) => { definirAltura(h0 + (y0 - m.clientY), false); }; const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); delete alca.dataset.arrastando; definirAltura(alturaAtual(), true); };
      alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar); });
    alca.addEventListener('keydown', (ev) => { const passo = ev.shiftKey ? 80 : 20; if (ev.key === 'ArrowUp') { ev.preventDefault(); definirAltura(alturaAtual() + passo, true); } else if (ev.key === 'ArrowDown') { ev.preventDefault(); definirAltura(alturaAtual() - passo, true); } });
    alca.addEventListener('dblclick', () => { caixa.style.removeProperty('--wb-painel-h'); try { localStorage.removeItem(chaveAltura); } catch { /* idem */ } });
    { let guardada = null; try { guardada = Number(localStorage.getItem(chaveAltura)); } catch { /* idem */ } if (guardada) definirAltura(guardada, false); }
    painelBaixo.append(alca, h('div', { class: 'ds-wb-painel-cab' }, abasPainel, btn('Recolher ou expandir painel', alternarPainel, '⌄', { id: 'ide-painel-alternar', 'aria-expanded': 'false' })), conteudoPainel, ...(terminalDaIde ? [terminalDaIde.quadro] : []));
    const faixaEl = h('div', { class: 'ds-wb-faixa' }); // passo a passo fixo no topo do editor (o.faixa); some sozinha quando vazia
    const editor = h('section', { class: 'ds-ide-editor ds-wb-editor' }, h('div', { class: 'ds-wb-abas-barra' }, listaAbas, h('div', { class: 'ds-wb-abas-acoes' }, bloqueadoEl, documentoBtn, salvarBtn, descartarBtn)), trilha, faixaEl, area, painelBaixo);

    // ---------- Barra de status ----------
    const ramoTxt = h('span', {}, '—'); const ramoBtn = h('button', { type: 'button', class: 'ds-wb-status-item', title: tr('Controle de código-fonte'), onclick: () => trocarVisao('git') }, DS.icone('ramo'), ramoTxt);
    // Selo do Controle de código-fonte: quantos arquivos estão alterados, como o número no ícone do VS Code.
    const contagemGit = h('span', { class: 'ds-wb-ativ-contagem', id: id + '-git-contagem', 'aria-hidden': 'true', hidden: true });
    const pushTxt = h('span', {}, ''); const pushBtn = h('button', { type: 'button', class: 'ds-wb-status-item ds-wb-status-push', title: tr('Commits pendentes para o remoto'), hidden: true, onclick: () => trocarVisao('git') }, DS.icone('subir'), pushTxt);
    const problemasEl = h('button', { type: 'button', class: 'ds-wb-status-item ds-wb-status-problemas', id: 'ide-contagem-problemas', title: tr('Problemas'), hidden: true, onclick: () => escolherPainel('problemas') });
    const estadoEl = h('span', { id: 'ide-estado', class: 'ds-wb-status-item', role: 'status', 'aria-live': 'polite' });
    const posBtn = h('button', { type: 'button', class: 'ds-wb-status-item', title: 'Ctrl+G', onclick: () => abrirRapida('linha') }, '');
    const quebraBtn = h('button', { type: 'button', class: 'ds-wb-status-item', id: 'ide-quebra', title: tr('Quebra de linha automática'), 'aria-pressed': 'false', onclick: () => alternarQuebra() }, tr('Quebra de linha'));
    const linguagemEl = h('span', { class: 'ds-wb-status-item' }); const recuoEl = h('span', { class: 'ds-wb-status-item' }); const eolEl = h('span', { class: 'ds-wb-status-item' });
    if (o.estadoDoEnvio) o.estadoDoEnvio.classList.add('ds-wb-status-item');
    const status = h('footer', { class: 'ds-wb-status' }, ramoBtn, pushBtn, ...(o.estadoDoEnvio ? [o.estadoDoEnvio] : []), problemasEl, estadoEl, h('span', { class: 'ds-wb-espaco' }), posBtn, quebraBtn, recuoEl, h('span', { class: 'ds-wb-status-item' }, 'UTF-8'), eolEl, linguagemEl);

    function atualizarIndicadorPush(d) {
      const ahead = d.ahead || 0;
      const semRemoto = d.semRemoto;
      if (ahead > 0 || semRemoto) {
        pushBtn.hidden = false;
        pushTxt.textContent = ahead > 0 ? ' ' + ahead : ' ';
        pushBtn.title = ahead > 0 ? tr('{n} commits para subir ao remoto', { n: ahead }) : tr('Este ramo ainda não foi enviado ao GitHub');
      } else { pushBtn.hidden = true; pushTxt.textContent = ''; }
    }
    /** O número no ícone do Git acompanha o que o `git status` diz, sem precisar abrir a visão de código-fonte. */
    function atualizarContagemGit(d) {
      const botao = atividades.querySelector('[data-visao="git"]');
      const n = d?.disponivel ? (d.alteracoes?.length || 0) : 0;
      contagemGit.hidden = !n; contagemGit.textContent = n > 99 ? '99+' : String(n);
      const rotulo = n ? tr('Controle de código-fonte · {n} arquivo(s) alterado(s)', { n }) : tr('Controle de código-fonte');
      if (botao) { botao.title = rotulo; botao.setAttribute('aria-label', rotulo); botao.dataset.alteracoes = String(n); }
      ramoBtn.title = rotulo;
    }

    // ---------- Entrada rápida (Ctrl+P, Ctrl+Shift+P, Ctrl+G) e confirmação ----------
    const rIn = h('input', { type: 'text', 'aria-label': tr('Abrir arquivo ou comando'), role: 'combobox', 'aria-expanded': 'true', 'aria-controls': id + '-rapida-lista', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
    const rLista = h('ul', { id: id + '-rapida-lista', role: 'listbox', 'aria-label': tr('Resultados') });
    const rapida = h('div', { class: 'ds-wb-rapida', hidden: true, onmousedown: (ev) => { if (ev.target === rapida) fecharRapida(); } }, h('div', { class: 'ds-wb-rapida-caixa' }, rIn, rLista));
    const contexto = h('div', { class: 'ds-wb-contexto', role: 'menu', hidden: true });
    caixa.append(atividades, lateral, editor, status, rapida, contexto);
    corpo.append(caixa);

    // `aria-modal="true"` promete que o Tab não escapa do diálogo; sem isto, a promessa fica falsa.
    function elementosFocaveisDoDialogo(dlg) {
      return [...dlg.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled);
    }
    function aprisionarFoco(ev, dlg) {
      if (ev.key !== 'Tab') return;
      const itens = elementosFocaveisDoDialogo(dlg); if (!itens.length) return;
      const primeiro = itens[0], ultimo = itens[itens.length - 1];
      if (ev.shiftKey && document.activeElement === primeiro) { ev.preventDefault(); ultimo.focus(); }
      else if (!ev.shiftKey && document.activeElement === ultimo) { ev.preventDefault(); primeiro.focus(); }
    }
    function confirmar(titulo, texto, ok) {
      return new Promise((resolver) => {
        const fim = (v) => { dlg.remove(); resolver(v); };
        const cancelar = DS.acao('Cancelar', () => fim(false), { compacto: true });
        const dlg = h('div', { class: 'ds-wb-dialogo', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': titulo, onkeydown: (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); fim(false); } else aprisionarFoco(ev, dlg); } },
          h('strong', {}, titulo), h('p', {}, texto), h('div', { class: 'ds-wb-dialogo-acoes' }, cancelar, DS.acao(ok, () => fim(true), { primaria: true, compacto: true, id: 'ide-confirmar' })));
        caixa.append(dlg); cancelar.focus();
      });
    }
    const temAlteracoes = () => abas.some((a) => a.doc && !a.doc.isClean());
    const sair = async (fn) => { if (temAlteracoes() && !await confirmar(tr('Alterações não salvas'), tr('Há arquivos com alterações não salvas. Sair mesmo assim?'), tr('Sair sem salvar'))) return; fn(); };
    const irParaTestes = (sub) => sair(() => { (estado.sub ||= {}).testes = sub; void mostrar('testes'); });

    // ---------- Abas ----------
    function desenharAbas() {
      listaAbas.replaceChildren(...abas.map((a, i) => {
        const sujo = a.doc && !a.doc.isClean(); const sel = a === ativa;
        return h('div', { class: 'ds-wb-aba', 'data-ativa': String(sel), 'data-previa': String(!!a.previa), oncontextmenu: (ev) => { ev.preventDefault(); abrirMenuDeItens(a.titulo, itensDaAba(a), ev.clientX, ev.clientY, ev.currentTarget.querySelector('button'), a.chave); } },
          h('button', { type: 'button', role: 'tab', class: 'ds-wb-aba-titulo', id: id + '-aba-' + i, 'aria-selected': String(sel), tabindex: sel ? 0 : -1, title: a.chave, 'data-aba': a.chave,
            onclick: () => ativar(a), ondblclick: () => fixar(a), onauxclick: (ev) => { if (ev.button === 1) void fechar(a); },
            onkeydown: (ev) => { const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (!d) return; ev.preventDefault(); const v = abas[(i + d + abas.length) % abas.length]; ativar(v); listaAbas.querySelector('[aria-selected="true"]')?.focus(); } },
            DS.icone(a.vista && !a.doc ? 'filtro' : tipoDoArquivo(a.titulo)[2]), h('span', {}, a.titulo), sujo ? h('span', { class: 'ds-wb-ponto', role: 'img', 'aria-label': tr('Não salvo') }, '●') : null),
          h('button', { type: 'button', class: 'ds-wb-fechar', 'aria-label': tr('Fechar {n}', { n: a.titulo }), onclick: () => void fechar(a) }, '×'));
      }));
      marcarAtual();
    }
    function marcarAtual() {
      for (const b of arvoreEl.querySelectorAll('[data-arquivo]')) b.setAttribute('aria-current', String(b.dataset.arquivo === ativa?.arquivo));
    }
    function desenharTrilha() {
      const partes = ativa ? ativa.chave.replace(/^diff:/, '').split('/') : [];
      trilha.replaceChildren(...(ativa?.tipo === 'diff' ? [h('span', {}, tr('Diferenças')), '›'] : []), ...partes.flatMap((p, i) => [i ? h('span', { 'aria-hidden': 'true' }, '›') : null, i === partes.length - 1 ? h('strong', { 'aria-current': 'page' }, p) : h('span', {}, p)]));
      trilha.hidden = !ativa;
    }
    /** Tudo que o editor isolado conta: texto alterado, cursor, problemas do Monaco e atalhos que ele devolve. */
    function aoEventoDoEditor(m) {
      const aba = abas.find((a) => a.chave === m.id);
      if (m.t === 'alterou' && aba?.doc) {
        if (typeof m.texto === 'string') aba.doc.texto = m.texto; aba.doc.limpo = !m.sujo; if (m.sujo) aba.previa = false;
        if (aba === ativa) { armado = false; aba.msg = null; descartarBtn.lastChild.textContent = tr('Descartar'); atualizarStatus(); }
        desenharAbas();
      } else if (m.t === 'cursor' && aba === ativa) { cursor = m; atualizarStatus(); }
      else if (m.t === 'problemas' && aba) { aba.marcadores = m.lista; if (aba === ativa) { desenharPainel(); atualizarStatus(); } }
      else if (m.t === 'atalho') atalho(m.chave);
      else if (m.t === 'orquestrador') window.PrumoOrquestrador?.preparar(tr('Sobre {a}, linhas {l}: ', { a: ativa?.arquivo || '', l: m.linha === m.fim ? m.linha : m.linha + '-' + m.fim }) + (m.texto ? '«' + m.texto + '»' : ''));
      else if (m.t === 'erro') { avisar(tr('O editor de código não carregou.'), true); registrar(tr('Falha no editor: {e}', { e: m.texto })); }
    }
    function atalho(chave) {
      ({ Esc: escDoZen, zen: () => alternarZen(), s: () => salvar(), w: () => ativa && fechar(ativa), p: () => abrirRapida('arquivo'), 'S+p': () => abrirRapida('comando'), b: alternarLateral, j: () => alternarPainel(), '`': alternarTerminal,
        'S+f': () => recursos.buscar && trocarVisao('buscar'), 'S+g': () => recursos.git && trocarVisao('git') })[chave]?.();
    }
    const comandoDoEditor = (nome, extra) => { if (!ativa?.doc) { avisar(tr('Abra um arquivo de texto para usar este comando.'), true); return; } editorDeCodigo.comando(nome, extra); };
    const localizar = (comSubstituir) => comandoDoEditor(comSubstituir ? 'substituir' : 'localizar');
    /** Modo foco: só o editor, por cima da janela. Ctrl+K Z entra e sai; Esc duas vezes também sai. */
    function alternarZen(forcar) {
      const ligar = typeof forcar === 'boolean' ? forcar : caixa.dataset.zen !== 'sim';
      if (ligar) caixa.dataset.zen = 'sim'; else delete caixa.dataset.zen;
      if (ligar) avisar(tr('Modo foco ligado. Esc duas vezes ou Ctrl+K Z para sair.'));
      if (ativa?.doc) editorDeCodigo.comando('foco');
    }
    function escDoZen() { if (caixa.dataset.zen !== 'sim') return; if (Date.now() - ultimoEsc < 700) alternarZen(false); ultimoEsc = Date.now(); }
    const ATALHOS = [['Ctrl+P', 'Abrir arquivo (> comandos, : linha, @ símbolos)'], ['Ctrl+Shift+P', 'Comandos da IDE'], ['Ctrl+S', 'Salvar'], ['Ctrl+W', 'Fechar aba'], ['Ctrl+B', 'Barra lateral'], ['Ctrl+J', 'Painel inferior'], ['Ctrl+`', 'Terminal'],
      ['Ctrl+Shift+F', 'Buscar nos arquivos'], ['Ctrl+Shift+G', 'Controle de código-fonte'], ['Ctrl+Shift+V', 'Ver como documento'], ['Ctrl+K Z', 'Modo foco'], ['Ctrl+F / Ctrl+H', 'Localizar e substituir'], ['Ctrl+G', 'Ir para a linha'], ['Ctrl+Shift+O', 'Ir para símbolo'],
      ['F12', 'Ir para a definição'], ['Alt+F12', 'Espiar a definição'], ['F2', 'Renomear símbolo'], ['Shift+Alt+F', 'Formatar documento'], ['Ctrl+/', 'Comentar linha'], ['Ctrl+Espaço', 'Sugestões'], ['Alt+clique', 'Vários cursores'], ['F1', 'Paleta do editor']];
    function mostrarAtalhos() {
      DS.modal('Atalhos da IDE', [h('table', { class: 'ds-wb-atalhos' }, h('tbody', {}, ATALHOS.map(([k, d]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, tr(d))))))], { tamanho: 'md' });
    }
    function alternarQuebra() { quebra = !quebra; editorDeCodigo.opcoes({ quebra }); quebraBtn.setAttribute('aria-pressed', String(quebra)); guardarOpcoes(); }
    function alternarMinimapa() { minimapa = !minimapa; editorDeCodigo.opcoes({ minimapa }); guardarOpcoes(); }
    function mudarFonte(passo) { fonte = Math.max(10, Math.min(28, fonte + passo)); editorDeCodigo.opcoes({ fonte }); guardarOpcoes(); }
    function atualizarStatus() {
      const a = ativa; const sujo = !!a?.doc && !a.doc.isClean(); const c = a?.doc && cursor?.id === a.chave ? cursor : null;
      linguagemEl.textContent = c ? (c.linguagem === 'plaintext' ? tr('Texto simples') : c.rotulo) : '';
      posBtn.textContent = c ? tr('Ln {l}, Col {c}', { l: c.linha, c: c.coluna }) + (c.selecionados ? ' · ' + tr('{n} selecionado(s)', { n: c.selecionados }) : '') : '';
      recuoEl.textContent = c ? tr(c.espacos ? 'Espaços: {n}' : 'Tabulação: {n}', { n: c.tab }) : ''; eolEl.textContent = c ? c.eol : '';
      estadoEl.textContent = !a ? '' : a.tipo === 'diff' ? tr('Diferenças · somente leitura') : sujo ? tr('Alterações não salvas') : a.msg || (a.somenteLeitura ? tr('Somente leitura') : tr('Salvo neste computador'));
      estadoEl.dataset.sujo = String(sujo);
      salvarBtn.disabled = !a?.doc || a.somenteLeitura; descartarBtn.disabled = !a?.doc || a.somenteLeitura;
      salvarBtn.hidden = descartarBtn.hidden = !a?.doc; quebraBtn.hidden = !a?.doc; quebraBtn.setAttribute('aria-pressed', String(quebra));
      const comDocumento = !!a?.doc && ARQUIVO_DE_DOCUMENTO.test(a.arquivo); const rotuloDocumento = tr(a?.documento ? 'Ver código' : 'Ver como documento');
      documentoBtn.hidden = !comDocumento; documentoBtn.setAttribute('aria-pressed', String(!!a?.documento));
      documentoBtn.title = rotuloDocumento; documentoBtn.setAttribute('aria-label', rotuloDocumento);
      documentoBtn.replaceChildren(DS.icone(a?.documento ? 'codigo' : 'livro'));
      const marcas = a?.marcadores || []; const erros = marcas.filter((p) => p.nivel === 'erro').length; const avisos = marcas.length - erros;
      problemasEl.hidden = !a?.doc; problemasEl.textContent = '⊗ ' + erros + '  ⚠ ' + avisos; problemasEl.dataset.tom = erros ? 'falha' : avisos ? 'aviso' : 'ok';
      recuoEl.hidden = eolEl.hidden = !a?.doc; bloqueadoEl.hidden = !(a && !a.doc && a.tipo !== 'diff' && a.somenteLeitura && !a.vazio);
    }
    /** Tela de abertura da IDE: o que fazer primeiro, o retrato do projeto e os arquivos recentes. */
    const chaveRecentes = 'prumo.ide.recentes.' + (e.id || 'p');
    const lerRecentes = () => { try { return JSON.parse(localStorage.getItem(chaveRecentes) || '[]').filter((x) => typeof x === 'string').slice(0, 6); } catch { return []; } };
    const lembrar = (arquivo) => { try { localStorage.setItem(chaveRecentes, JSON.stringify([arquivo, ...lerRecentes().filter((x) => x !== arquivo)].slice(0, 6))); } catch { /* sem armazenamento */ } };
    const CORES_LINGUAGEM = ['var(--acento)', 'var(--ok)', 'var(--aviso)', '#c3a6ff', '#ff9f7a', '#6fd3e8'];
    function retratoDoRepositorio() {
      const arquivos = [...new Set([...arvoreEl.querySelectorAll('[data-arquivo]')].map((b) => b.dataset.arquivo))];
      const porTipo = new Map(); for (const a of arquivos) { const t = (/\.(\w+)$/.exec(a)?.[1] || 'outros').toLowerCase(); porTipo.set(t, (porTipo.get(t) || 0) + 1); }
      const topo = [...porTipo].sort((x, y) => y[1] - x[1]).slice(0, 5); const resto = arquivos.length - topo.reduce((n, [, q]) => n + q, 0);
      return { arquivos: arquivos.length, pastas: arvoreEl.querySelectorAll('details.ds-ide-pasta').length, tipos: resto > 0 ? [...topo, ['outros', resto]] : topo };
    }
    function boasVindas() {
      const secao = (texto) => h('h3', { class: 'ds-wb-bv-secao' }, tr(texto));
      const linha = (icone, texto, atalhoDe, fn) => h('button', { type: 'button', class: 'ds-wb-bv-linha', onclick: fn }, DS.icone(icone), h('span', {}, tr(texto)), atalhoDe ? h('kbd', {}, atalhoDe) : null);
      const r = retratoDoRepositorio(); const recentes = lerRecentes().filter((a) => arquivosDaArvore().includes(a) || !arquivosDaArvore().length);
      const comecar = [linha('arquivo', 'Abrir arquivo', 'Ctrl+P', () => abrirRapida('arquivo')), linha('play', 'Comandos', 'Ctrl+Shift+P', () => abrirRapida('comando')),
        recursos.buscar ? linha('busca', 'Buscar nos arquivos', 'Ctrl+Shift+F', () => trocarVisao('buscar')) : null, o.terminal ? linha('codigo', 'Terminal', 'Ctrl+`', alternarTerminal) : null,
        typeof o.criarArquivo === 'function' ? linha('mais', 'Novo arquivo', '', () => void novoNo(false, '')) : null, typeof o.criarArquivo === 'function' ? linha('pasta', 'Nova pasta', '', () => void novoNo(true, '')) : null,
        linha('livro', 'Atalhos do teclado', '', mostrarAtalhos), window.PrumoOrquestrador ? linha('mensagem', 'Pedir ajuda ao Orquestrador', '', () => window.PrumoOrquestrador.preparar('')) : null,
        o.testesDoArquivo ? linha('ok', 'Ver os testes do arquivo aberto', '', () => (ativa?.doc ? escolherPainel('testes') : avisar(tr('Abra um arquivo para ver os testes dele.'), true))) : null];
      const pintar = (no, q, i) => { no.style.background = CORES_LINGUAGEM[i % CORES_LINGUAGEM.length]; if (q) no.style.flex = String(q); return no; };
      const barra = h('div', { class: 'ds-wb-bv-barra', role: 'img', 'aria-label': tr('Arquivos por tipo') }, ...r.tipos.map(([t, q], i) => pintar(h('i', { title: (t === 'outros' ? tr('outros') : '.' + t) + ': ' + q }), q, i)));
      return h('div', { class: 'ds-wb-bv' },
        h('div', { class: 'ds-wb-bv-topo' }, h('img', { class: 'ds-wb-bv-marca', src: 'assets/prumo-icon.png', alt: '', width: 56, height: 56 }),
          h('div', {}, h('h2', {}, 'Prumo IDE'), h('p', { class: 'ds-wb-bv-sub' }, '// ' + (e.nome || tr('este projeto'))))),
        o.acaoPrincipal ? h('div', { class: 'ds-wb-bv-aviso', role: 'note' }, h('div', {}, h('strong', {}, tr(o.acaoPrincipal.titulo)), h('p', {}, tr(o.acaoPrincipal.descricao))), DS.acao(o.acaoPrincipal.rotulo, o.acaoPrincipal.fn, { primaria: true, compacto: true })) : null,
        h('div', { class: 'ds-wb-bv-colunas' },
          h('section', {}, secao('Começar'), h('div', { class: 'ds-wb-bv-lista' }, ...comecar)),
          h('section', {}, secao('Projeto'), h('div', { class: 'ds-wb-bv-cartao' },
              h('div', { class: 'ds-wb-bv-numeros' }, h('div', {}, h('b', {}, String(r.arquivos)), h('span', {}, tr('arquivos'))), h('div', {}, h('b', {}, String(r.pastas)), h('span', {}, tr('pastas'))), h('div', {}, h('b', {}, ramoTxt.textContent || '—'), h('span', {}, tr('ramo')))),
              r.arquivos ? barra : null, r.arquivos ? h('ul', { class: 'ds-wb-bv-legenda' }, ...r.tipos.map(([t, q], i) => h('li', {}, pintar(h('i'), 0, i), t === 'outros' ? tr('outros') : '.' + t, h('em', {}, String(q))))) : h('p', { class: 'ds-sub' }, tr('Carregando os arquivos…'))),
            secao('Recentes'), recentes.length ? h('div', { class: 'ds-wb-bv-lista' }, ...recentes.map((a) => h('button', { type: 'button', class: 'ds-wb-bv-linha', title: a, onclick: () => void abrir(a) }, DS.icone(tipoDoArquivo(a)[2]), h('span', {}, nomeDe(a)), h('small', {}, a.split('/').slice(0, -1).join('/'))))) : h('p', { class: 'ds-sub' }, tr('Os arquivos que você abrir aparecem aqui.')))));
    }
    const vazioDaIde = () => (o.vazio ? DS.estadoTela('vazio', o.vazio.titulo, o.vazio.descricao) : boasVindas());
    function mostrarVista(no) { editorDeCodigo.quadro.hidden = true; vistaEl.hidden = false; vistaEl.replaceChildren(no); }
    /** Markdown vira documento formatado na própria aba, com o mesmo renderizador da Ajuda (sem abrir outra janela). */
    const montarDocumento = (aba) => h('div', { class: 'ds-wb-documento' }, h('article', { class: 'ds-prosa' }, ...markdown(aba.doc.getValue(), false, { documento: true })));
    /** O ícone (livro/código) alterna a aba entre o Monaco e a leitura formatada; vale só para Markdown. */
    function alternarDocumento(aba = ativa) {
      if (!aba?.doc || !ARQUIVO_DE_DOCUMENTO.test(aba.arquivo)) { avisar(tr('O arquivo aberto não é um documento Markdown.'), true); return; }
      aba.documento = !aba.documento;
      if (aba.documento) aba.documentoEl = montarDocumento(aba);
      cursor = null; mostrarAba(aba); atualizarStatus();
    }
    function mostrarAba(aba, linha) {
      if (aba.tipo === 'diff') { mostrarLados(aba); return; }
      if (aba.doc) { if (aba.documento) { mostrarVista(aba.documentoEl); return; } vistaEl.hidden = true; editorDeCodigo.quadro.hidden = false; editorDeCodigo.ativar(aba.chave, linha); return; }
      mostrarVista(aba.vista);
      if (linha) { const li = aba.vista.querySelector?.('li[data-linha="' + linha + '"]'); li?.setAttribute('aria-current', 'true'); li?.scrollIntoView({ block: 'center' }); }
    }
    function ativar(aba, linha) {
      ativa = aba; cursor = null; armado = false; descartarBtn.lastChild.textContent = tr('Descartar');
      if (aba.tipo !== 'diff') o.aoAtivar?.(aba.arquivo, linha);
      mostrarAba(aba, linha); desenharAbas(); desenharTrilha(); atualizarStatus(); atualizarLateral(); void margemDoGit(aba);
      if (o.detalhesAoAbrir && o.lateral) escolherPainel('detalhes');
      else if (painelAba === 'testes' || painelAba === 'problemas') { problemas = []; desenharPainel(); }
    }
    /** Abrir o mesmo arquivo duas vezes ao mesmo tempo (duplo clique) devolve a mesma aba: sem isso a segunda abertura apagava o modelo da primeira no editor. */
    const abrindo = new Map();
    async function abrir(arquivo, linha, previa = false) {
      const existente = abas.find((a) => a.chave === arquivo); if (existente) { if (!previa) existente.previa = false; ativar(existente, linha); return existente; }
      if (abrindo.has(arquivo)) { const aba = await abrindo.get(arquivo); if (aba) { if (!previa) aba.previa = false; ativar(aba, linha); } return aba; }
      const trabalho = abrirNovo(arquivo, linha, previa); abrindo.set(arquivo, trabalho);
      try { return await trabalho; } finally { abrindo.delete(arquivo); }
    }
    async function abrirNovo(arquivo, linha, previa) {
      estadoEl.textContent = tr('Abrindo arquivo…');
      const r = await o.lerArquivo(arquivo);
      if (!r.ok) { mostrarVista(DS.estadoTela('erro', 'Arquivo indisponível', r.erro)); estadoEl.textContent = ''; registrar(tr('Falha ao abrir {a}: {e}', { a: arquivo, e: r.erro })); return null; }
      const aba = { chave: arquivo, arquivo, titulo: nomeDe(arquivo), hash: r.hash, linhas: r.linhas, somenteLeitura: r.editavel !== true, marcadores: [] };
      if (r.vazio) { aba.vazio = true; aba.vista = DS.estadoTela('vazio', r.vazio); }
      else if (r.editavel || r.destacar) {
        const texto = String(r.conteudo).replace(/\r\n/g, '\n');
        // Espelho do que está no editor: a janela guarda o texto e se há alteração; o Monaco avisa a cada mudança.
        aba.doc = { texto, limpo: true, isClean() { return this.limpo; }, getValue() { return this.texto; }, lineCount() { return this.texto.split('\n').length; } };
        editorDeCodigo.abrir(arquivo, arquivo, texto, aba.somenteLeitura);
      } else aba.vista = h('ol', { class: 'ds-ide-linhas' }, String(r.conteudo).split(/\r?\n/).map((txt, i) => h('li', { 'data-linha': i + 1 }, h('code', {}, txt || ' '))));
      if (previa) { const anterior = abas.find((x) => x.previa && !(x.doc && !x.doc.isClean())); if (anterior) removerAba(anterior); aba.previa = true; }
      abas.push(aba); lembrar(arquivo); registrar(tr('Aberto {a}', { a: arquivo })); ativar(aba, linha); return aba;
    }
    async function fechar(aba) {
      if (aba.doc && !aba.doc.isClean() && !await confirmar(tr('Fechar sem salvar?'), tr('{a} tem alterações não salvas.', { a: aba.titulo }), tr('Fechar sem salvar'))) return;
      const i = abas.indexOf(aba); abas.splice(i, 1); if (aba.doc || aba.tipo === 'diff') editorDeCodigo.fechar(aba.chave);
      if (ativa === aba) { ativa = null; if (abas.length) ativar(abas[Math.min(i, abas.length - 1)]); }
      if (!ativa) { mostrarVista(vazioDaIde()); desenharTrilha(); atualizarStatus(); atualizarLateral(); }
      desenharAbas();
    }
    /** Barrinhas na margem do editor: verde (novo), azul (alterado) e vermelho (removido), do diff contra o último commit. */
    async function margemDoGit(aba) {
      if (!recursos.git || !aba?.doc || typeof api.ideGitDiff !== 'function') return;
      const r = await api.ideGitDiff(e.id, aba.arquivo); if (!r?.ok) return;
      editorDeCodigo.decoracoes(aba.chave, trechosDoDiff(r.data.diff));
    }
    function fixar(arg) { const aba = typeof arg === 'string' ? abas.find((a) => a.chave === arg) : arg; if (aba?.previa) { aba.previa = false; desenharAbas(); } }
    function removerAba(aba) { const i = abas.indexOf(aba); if (i < 0) return; abas.splice(i, 1); if (aba.doc || aba.tipo === 'diff') editorDeCodigo.fechar(aba.chave); }
    function itensDaAba(aba) {
      return [[tr('Fechar'), () => void fechar(aba)], [tr('Fechar as outras'), async () => { for (const x of abas.filter((y) => y !== aba)) await fechar(x); }], [tr('Fechar todas'), async () => { for (const x of [...abas]) await fechar(x); }],
        aba.previa ? [tr('Fixar aba'), () => fixar(aba)] : null, [tr('Copiar caminho'), () => void copiar(aba.arquivo || aba.chave)]].filter(Boolean);
    }
    async function salvar(aba = ativa) {
      if (!aba?.doc || aba.somenteLeitura) return;
      if (aba.doc.isClean()) { estadoEl.textContent = tr('Nada a salvar'); return; }
      const texto = await editorDeCodigo.pedirTexto(aba.chave); if (texto === null) { avisar(tr('O editor não respondeu. Nada foi salvo.'), true); return; }
      const r = await chamar(() => o.gravar(aba.arquivo, texto, aba.hash)); if (!r || r.canceled) return;
      aba.hash = r.hash; aba.doc.texto = texto; aba.doc.limpo = true; editorDeCodigo.limpo(aba.chave);
      aba.msg = tr('Salvo neste computador · {n} linhas', { n: r.linhas }); avisar(tr('Salvo neste computador · {a}', { a: aba.arquivo })); registrar(tr('Salvo {a}', { a: aba.arquivo }));
      if (o.aoSalvar) await o.aoSalvar(r, aba.arquivo);
      desenharAbas(); atualizarStatus(); atualizarLateral(); void carregarRamo(); void margemDoGit(aba);
      if (visao === 'git') void desenharGit(true);
    }
    async function descartar() {
      if (!ativa?.doc) return; const aba = ativa;
      if (!aba.doc.isClean() && !armado) { armado = true; descartarBtn.lastChild.textContent = tr('Descartar alterações?'); return; }
      const r = await o.lerArquivo(aba.arquivo); if (!r.ok) { avisar(r.erro, true); return; }
      const texto = String(r.conteudo).replace(/\r\n/g, '\n'); editorDeCodigo.texto(aba.chave, texto);
      aba.doc.texto = texto; aba.doc.limpo = true; aba.hash = r.hash; aba.msg = null; armado = false;
      if (aba.documento) { aba.documentoEl = montarDocumento(aba); mostrarAba(aba); }
      descartarBtn.lastChild.textContent = tr('Descartar'); desenharAbas(); atualizarStatus(); void carregarRamo();
    }
    function atualizarLateral() { if (o.faixa) faixaEl.replaceChildren(...[].concat(o.faixa(ativa?.tipo === 'diff' ? null : ativa)).filter(Boolean)); if (!o.lateral) return; detalhes = [].concat(o.lateral(ativa?.tipo === 'diff' ? null : ativa)).filter(Boolean); if (painelAba === 'detalhes') desenharPainel(); }
    const irParaLinha = (n) => { if (ativa?.doc) editorDeCodigo.comando('irParaLinha', { linha: n }); else if (ativa) mostrarAba(ativa, n); };

    // ---------- Painel inferior ----------
    const todosProblemas = () => [...(ativa?.marcadores || []), ...problemas];
    const PAINEIS = () => [['problemas', tr('Problemas') + (todosProblemas().length ? ' (' + todosProblemas().length + ')' : '')], ['saida', tr('Saída')], ['testes', tr('Testes')], ...(o.terminal ? [['terminal', tr('Terminal')]] : []), ...(o.lateral ? [['detalhes', tr('Detalhes')]] : [])];
    function alternarPainel(forcar) { const abrirPainel = typeof forcar === 'boolean' ? forcar : caixa.dataset.painel !== 'aberto'; caixa.dataset.painel = abrirPainel ? 'aberto' : 'fechado'; document.getElementById('ide-painel-alternar')?.setAttribute('aria-expanded', String(abrirPainel)); if (abrirPainel) desenharPainel(); }
    function escolherPainel(k) { painelAba = k; alternarPainel(true); desenharPainel(); }
    function desenharPainel() {
      caixa.dataset.painelAba = painelAba;
      abasPainel.replaceChildren(...PAINEIS().map(([k, t]) => h('button', { type: 'button', role: 'tab', class: 'ds-wb-painel-aba', id: id + '-painel-' + k, 'data-painel-aba': k, 'aria-selected': String(k === painelAba), onclick: () => escolherPainel(k) }, t)));
      if (caixa.dataset.painel !== 'aberto') return;
      conteudoPainel.setAttribute('aria-labelledby', id + '-painel-' + painelAba);
      if (painelAba === 'terminal') { terminalDaIde?.foco(); return; }
      if (painelAba === 'problemas') desenharProblemas(); else if (painelAba === 'saida') conteudoPainel.replaceChildren(saida.length ? h('ol', { class: 'ds-wb-saida' }, saida.map((l) => h('li', {}, l))) : h('p', { class: 'suave' }, tr('Sem registros nesta sessão.'))); else if (painelAba === 'detalhes') conteudoPainel.replaceChildren(...(detalhes.length ? detalhes : [h('p', { class: 'suave' }, tr('Abra um arquivo para ver os detalhes.'))])); else void desenharTestesDoArquivo();
    }
    function desenharProblemas() {
      const tipo = ativa?.doc ? (/\.ya?ml$/i.test(ativa.arquivo) ? 'YAML' : /\.json$/i.test(ativa.arquivo) ? 'JSON' : null) : null;
      conteudoPainel.replaceChildren(h('div', { class: 'ds-wb-painel-barra' }, tipo ? DS.acao(tipo === 'YAML' ? 'Validar YAML' : 'Validar JSON', validar, { id: 'ide-validar', compacto: true, icone: 'ok' }) : null,
        DS.info('Verificação simples feita aqui, para erros comuns de estrutura. Ela não substitui o validador do GitHub Actions nem os testes.')),
      todosProblemas().length ? h('ul', { class: 'ds-wb-problemas' }, todosProblemas().map((p) => h('li', {}, h('button', { type: 'button', onclick: () => irParaLinha(p.linha) }, h('span', { class: 'ds-chip', 'data-tom': p.nivel === 'erro' ? 'falha' : 'aviso' }, tr(p.nivel === 'erro' ? 'Erro' : p.nivel === 'info' ? 'Info' : 'Aviso')), h('span', { class: 'ds-sub' }, tr('Ln {n}', { n: p.linha })), h('span', {}, p.texto)))))
        : h('p', { class: 'suave', id: 'ide-sem-problemas' }, ativa?.doc ? tr('Nenhum problema encontrado pelo editor.') + (tipo ? ' ' + tr('Use Validar para uma verificação a mais.') : '') : tr('Abra um arquivo para ver os problemas dele.')));
    }
    function validar() {
      if (!ativa?.doc) return; problemas = problemasDe(ativa.arquivo, ativa.doc.getValue()); desenharPainel();
      registrar(problemas.length ? tr('{n} problema(s) em {a}', { n: problemas.length, a: ativa.arquivo }) : tr('Nenhum problema encontrado em {a}', { a: ativa.arquivo }));
      if (!problemas.length) conteudoPainel.append(h('p', { class: 'ds-sub', id: 'ide-validado' }, tr('Nenhum problema encontrado.')));
    }
    async function desenharTestesDoArquivo() {
      const arquivo = ativa?.arquivo; conteudoPainel.replaceChildren(h('p', { class: 'suave' }, tr('Consultando o catálogo de testes…')));
      if (!o.testesDoArquivo) { conteudoPainel.replaceChildren(h('p', { class: 'suave' }, tr('O catálogo de testes não está disponível aqui.'))); return; }
      if (!arquivo) { conteudoPainel.replaceChildren(h('p', { class: 'suave' }, tr('Abra um arquivo para ver os testes que o catálogo encontrou nele.'))); return; }
      const t = await o.testesDoArquivo(arquivo); if (ativa?.arquivo !== arquivo || painelAba !== 'testes') return;
      conteudoPainel.replaceChildren(!t ? h('p', { class: 'suave' }, tr('O catálogo de testes não está disponível.')) : !t.length ? h('p', { class: 'suave' }, tr('O catálogo não encontrou testes neste arquivo.'))
        : h('ul', { class: 'ds-wb-problemas' }, t.map((x) => h('li', {}, h('button', { type: 'button', onclick: () => irParaLinha(x.linha) }, h('span', { class: 'ds-sub' }, tr('Ln {n}', { n: x.linha })), h('span', {}, x.titulo), h('span', { class: 'ds-chips' }, x.chips))))));
    }

    // ---------- Barra lateral: Explorador, Buscar, Código-fonte, Executar ----------
    const VISOES = () => [['explorador', 'pasta', tr('Explorador')], ...(recursos.buscar ? [['buscar', 'busca', tr('Buscar')]] : []), ...(recursos.git ? [['git', 'ramo', tr('Controle de código-fonte')]] : []), ['executar', 'play', tr('Executar e testes')]];
    // Como no VS Code, a lista de alterações acompanha o disco enquanto o Controle de código-fonte está aberto.
    let timerGit = null;
    function acompanharGit(ligado) {
      if (!ligado) { if (timerGit) { clearInterval(timerGit); timerGit = null; } return; }
      if (timerGit) return;
      timerGit = setInterval(() => {
        if (!caixa.isConnected) { clearInterval(timerGit); timerGit = null; return; }
        if (visao === 'git' && caixa.dataset.lateral === 'aberta') void desenharGit(true);
      }, 6000);
    }
    function trocarVisao(v) {
      visao = v; caixa.dataset.lateral = 'aberta';
      for (const [k, el] of Object.entries(visoes)) el.hidden = k !== v;
      for (const b of atividades.children) b.setAttribute('aria-pressed', String(b.dataset.visao === v));
      if (v === 'git') void desenharGit(); if (v === 'executar') void desenharExecutar(); if (v === 'buscar') visoes.buscar.querySelector('input')?.focus();
      acompanharGit(v === 'git');
    }
    function alternarLateral() { caixa.dataset.lateral = caixa.dataset.lateral === 'aberta' ? 'fechada' : 'aberta'; }
    atividades.append(...VISOES().map(([k, ic, rotulo]) => h('button', { type: 'button', class: 'ds-wb-ativ', 'data-visao': k, 'aria-pressed': String(k === visao), title: rotulo, 'aria-label': rotulo, onclick: () => { if (visao === k && caixa.dataset.lateral === 'aberta') alternarLateral(); else trocarVisao(k); } }, DS.icone(ic), k === 'git' ? contagemGit : null)));
    if (o.guia) atividades.append(h('button', { type: 'button', class: 'ds-wb-ativ ds-wb-ativ-guia', id: id + '-guia', title: tr(o.guia.rotulo), 'aria-label': tr(o.guia.rotulo), onclick: o.guia.fn }, h('span', { class: 'ds-wb-ativ-interrogacao', 'aria-hidden': 'true' }, '?')));
    if (window.PrumoOrquestrador) atividades.append(h('button', { type: 'button', class: 'ds-wb-ativ ds-wb-ativ-ia', id: 'ide-orquestrador', title: tr('Pedir ajuda ao Orquestrador'), 'aria-label': tr('Pedir ajuda ao Orquestrador'), onclick: () => window.PrumoOrquestrador.preparar(ativa ? tr('Sobre o arquivo {a}: ', { a: ativa.arquivo }) : '') }, DS.icone('mensagem')));
    const filtro = h('input', { type: 'search', class: 'ds-wb-filtro', placeholder: tr('Filtrar arquivos'), 'aria-label': tr('Filtrar arquivos'), id: 'ide-filtro' });
    function filtrar() {
      const q = filtro.value.trim().toLowerCase();
      for (const b of arvoreEl.querySelectorAll('[data-arquivo]')) b.hidden = !!q && !b.dataset.arquivo.toLowerCase().includes(q);
      for (const d of arvoreEl.querySelectorAll('details')) { const tem = !q || !!d.querySelector('[data-arquivo]:not([hidden])'); d.hidden = !tem; if (q && tem) d.open = true; }
    }
    filtro.addEventListener('input', filtrar);
    const abrirTodas = (v) => arvoreEl.querySelectorAll('details').forEach((d) => { d.open = v; });
    const recarregar = async () => { if (o.recarregarArvore) { await o.recarregarArvore(); filtrar(); registrar(tr('Árvore recarregada.')); } };
    const iconeBtn = (rotulo, fn, no, extra = {}) => h('button', { type: 'button', class: 'ds-wb-mini ds-wb-icone', 'aria-label': tr(rotulo), title: tr(rotulo), onclick: fn, ...extra }, no);
    const podeCriarAqui = typeof o.criarArquivo === 'function';
    const cabExplorador = h('div', { class: 'ds-wb-explorador-cab' }, h('strong', {}, tr('Explorador')),
      podeCriarAqui ? iconeBtn('Novo arquivo', () => void novoNo(false, ''), DS.icone('mais'), { id: 'ide-novo' }) : null, podeCriarAqui ? iconeBtn('Nova pasta', () => void novoNo(true, ''), DS.icone('pasta'), { id: 'ide-nova-pasta' }) : null,
      o.recarregarArvore ? iconeBtn('Atualizar', () => recarregar(), DS.icone('atualizar'), { id: 'ide-recarregar' }) : null,
      iconeBtn('Expandir todas as pastas', () => abrirTodas(true), '⊞', { id: 'ide-expandir' }), iconeBtn('Recolher todas as pastas', () => abrirTodas(false), '⊟', { id: 'ide-recolher' }),
      o.acoesDoProjeto?.length ? iconeBtn('Ações do projeto', (ev) => { const r = ev.currentTarget.getBoundingClientRect(); abrirMenuDeItens(tr('Projeto'), o.acoesDoProjeto, r.left, r.bottom + 4, ev.currentTarget); }, '⋯', { id: 'ide-acoes-projeto' }) : null);
    visoes.explorador.append(cabExplorador, ...(o.barra?.length ? [h('div', { class: 'ds-ide-barra ds-wb-barra' }, ...[].concat(o.barra))] : []), filtro, arvoreEl);

    // Pastas abertas sobrevivem a recarregar a árvore; na primeira vez, só o primeiro nível aparece aberto.
    const pastasAbertas = new Set(); let arvoreIniciada = false;
    function arvore(itens, prof = 0) {
      return itens.map((item) => {
        if (item.tipo !== 'pasta') return botaoDeArquivo(item.arquivo, item.nome, (a) => void abrir(a, undefined, true), undefined, (a) => void abrir(a));
        if (!arvoreIniciada && prof < 1) pastasAbertas.add(item.arquivo);
        const filhos = h('div', { class: 'ds-ide-filhos' });
        const det = h('details', { class: 'ds-ide-pasta', 'data-pasta': item.arquivo, open: pastasAbertas.has(item.arquivo) }, h('summary', {}, DS.icone('pasta'), h('span', {}, item.nome)), filhos);
        let carregando = false, proximoOffset = null, itensCarregados = [];
        const desenharMais = () => {
          filhos.querySelector('[data-carregar-mais]')?.remove();
          if (proximoOffset === null) return;
          filhos.append(h('button', { type: 'button', class: 'ds-link', 'data-carregar-mais': 'sim', onclick: () => void carregar(proximoOffset, true) }, tr('Carregar mais itens')));
        };
        const carregar = async (offset = 0, acrescentar = false) => {
          if ((!acrescentar && item.carregado !== false) || carregando || typeof o.carregarArvore !== 'function') return;
          carregando = true; if (!acrescentar) filhos.replaceChildren(DS.carregando('Lendo pasta…'));
          try {
            const resposta = await o.carregarArvore(item.arquivo, offset);
            const itensDaPasta = Array.isArray(resposta) ? resposta : (resposta?.arvore || []);
            proximoOffset = Array.isArray(resposta) ? null : (resposta?.proximoOffset ?? null);
            if (!acrescentar) { itensCarregados = []; filhos.replaceChildren(); }
            itensCarregados.push(...itensDaPasta); filhos.append(...arvore(itensDaPasta, prof + 1)); item.carregado = true; desenharMais(); filtrar();
          }
          finally { carregando = false; }
        };
        if (item.filhos) filhos.replaceChildren(...arvore(item.filhos, prof + 1));
        det.addEventListener('toggle', () => { if (det.open) { pastasAbertas.add(item.arquivo); void carregar(); } else pastasAbertas.delete(item.arquivo); });
        if (det.open) queueMicrotask(() => void carregar());
        return det;
      });
    }
    const definirArvore = (...nos) => { arvoreIniciada = true; arvoreEl.replaceChildren(...nos.flat().filter(Boolean)); marcarAtual(); if (!abas.length && !o.vazio) mostrarVista(boasVindas()); };

    // Buscar em arquivos (canal ide:buscar).
    function montarBusca() {
      const q = h('input', { type: 'search', id: 'ide-buscar-q', placeholder: tr('Buscar nos arquivos'), 'aria-label': tr('Buscar nos arquivos') });
      const opcoes = { diferenciarCaixa: false, regex: false }; const resultados = h('div', { class: 'ds-wb-resultados', 'aria-live': 'polite' });
      const alternar = (k, rotulo, texto) => { const b = btn(rotulo, () => { opcoes[k] = !opcoes[k]; b.setAttribute('aria-pressed', String(opcoes[k])); }, texto, { 'aria-pressed': 'false' }); return b; };
      async function buscar() {
        if (typeof api.ideBuscar !== 'function') { resultados.replaceChildren(h('p', { class: 'suave' }, tr('A busca em arquivos não está disponível nesta versão.'))); return; }
        if (!q.value.trim()) return; resultados.replaceChildren(DS.carregando('Buscando…'));
        const r = await api.ideBuscar(e.id, q.value, opcoes);
        if (!r.ok) { resultados.replaceChildren(DS.estadoTela('erro', 'A busca não foi concluída', r.error, [], { compacto: true })); return; }
        const grupos = new Map(); for (const x of r.data.resultados) { if (!grupos.has(x.arquivo)) grupos.set(x.arquivo, []); grupos.get(x.arquivo).push(x); }
        registrar(tr('Busca "{q}": {n} resultado(s) em {f} arquivo(s)', { q: q.value, n: r.data.resultados.length, f: grupos.size }));
        resultados.replaceChildren(!grupos.size ? h('p', { class: 'suave' }, tr('Nenhum resultado.')) : null, r.data.truncado ? h('p', { class: 'ds-sub' }, tr('Resultados limitados: refine a busca.')) : null,
          ...[...grupos].map(([arquivo, linhas]) => h('details', { class: 'ds-wb-grupo', open: true }, h('summary', {}, h('strong', {}, nomeDe(arquivo)), h('span', { class: 'ds-sub' }, arquivo), h('span', { class: 'ds-n' }, String(linhas.length))),
            ...linhas.map((x) => h('button', { type: 'button', class: 'ds-wb-resultado', onclick: () => void abrir(x.arquivo, x.linha) }, h('span', { class: 'ds-sub' }, String(x.linha)), h('span', {}, x.trecho))))));
      }
      q.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); void buscar(); } });
      buscarPorPedido = async (texto) => { trocarVisao('buscar'); q.value = texto; await buscar(); };
      visoes.buscar.append(h('p', { class: 'ds-doc-grupo' }, tr('Buscar')), h('div', { class: 'ds-wb-busca' }, q, alternar('diferenciarCaixa', 'Diferenciar maiúsculas', 'Aa'), alternar('regex', 'Expressão regular', '.*'), btn('Buscar', () => void buscar(), '↵')), resultados, blocoDeSubstituicao(q, opcoes));
    }

    // ---------- Substituir nos arquivos (ide:substituirprever → escolha por arquivo → ide:substituir) ----------
    // A prévia é a única fonte dos hashes: aplicar manda exatamente {arquivo, hash} que a pessoa viu. Nada é escrito sem a
    // confirmação nativa do Windows (que o backend desenha com o antes/depois das linhas) — a IDE nunca confirma por si.
    function blocoDeSubstituicao(q, opcoes) {
      const campo = h('input', { type: 'text', id: 'ide-buscar-substituto', placeholder: tr('Substituir por'), 'aria-label': tr('Substituir por'), spellcheck: 'false', autocomplete: 'off' });
      const painel = h('div', { class: 'ds-wb-substituicao-painel', 'aria-live': 'polite' });
      const preverBtn = DS.acao('Pré-visualizar substituição', () => void prever(), { compacto: true, id: 'ide-substituir-prever' });
      const aplicarBtn = DS.acao('Aplicar substituição', () => void aplicar(), { primaria: true, compacto: true, id: 'ide-substituir-aplicar', desabilitado: true });
      let previa = null; const escolhidos = new Set();
      const disponivel = () => typeof api.ideSubstituirPrever === 'function' && typeof api.ideSubstituir === 'function';
      const alternarBtn = btn('Mostrar ou esconder o campo de substituição', () => {
        const aberto = campo.hidden; campo.hidden = !aberto; preverBtn.hidden = !aberto; painel.hidden = !aberto; alternarBtn.setAttribute('aria-pressed', String(aberto));
        if (!aberto) aplicarBtn.disabled = true;
      }, '⇄', { id: 'ide-substituir-alternar', 'aria-pressed': 'false' });
      const escolhidosAgora = () => (previa?.arquivos || []).filter((x) => !x.protegido && escolhidos.has(x.arquivo)).map((x) => ({ arquivo: x.arquivo, hash: x.hash }));
      async function prever() {
        const consulta = q.value, substituto = campo.value;
        if (!disponivel()) { painel.replaceChildren(h('p', { class: 'suave' }, tr('Substituir nos arquivos não está disponível nesta versão.'))); return; }
        if (!consulta.trim()) { avisar(tr('Escreva o que buscar antes de pré-visualizar.'), true); return; }
        painel.replaceChildren(DS.carregando('Pré-visualizando a substituição…'));
        previa = await chamar(() => api.ideSubstituirPrever(e.id, consulta, substituto, opcoes));
        escolhidos.clear(); for (const x of (previa?.arquivos || []).filter((a) => !a.protegido)) escolhidos.add(x.arquivo);
        desenharLista(consulta, substituto);
      }
      /** A lista da prévia: um arquivo por linha, com a caixa de marcar, as ocorrências e o antes → depois das amostras. */
      function desenharLista(consulta, substituto) {
        if (!previa) { painel.replaceChildren(h('p', { class: 'suave' }, tr('Nada para mostrar: faça a pré-visualização.'))); aplicarBtn.disabled = true; return; }
        const arquivos = previa.arquivos || [];
        const marcarTudo = (v) => { escolhidos.clear(); if (v) for (const x of arquivos.filter((a) => !a.protegido)) escolhidos.add(x.arquivo); desenharLista(consulta, substituto); };
        const linha = (x) => {
          const caixa = h('input', { type: 'checkbox', 'aria-label': tr('Substituir em {a}', { a: x.arquivo }), checked: escolhidos.has(x.arquivo), disabled: !!x.protegido, onchange: () => { caixa.checked ? escolhidos.add(x.arquivo) : escolhidos.delete(x.arquivo); atualizarContagem(); } });
          const amostras = h('div', { class: 'ds-wb-amostras' }, ...x.amostras.map((m) => h('div', { class: 'ds-wb-amostra' }, h('span', { class: 'ds-sub' }, String(m.linha)),
            h('code', { class: 'ds-wb-antes' }, m.antes), h('code', { class: 'ds-wb-depois' }, m.depois))));
          return h('div', { class: 'ds-wb-arquivo', 'data-arquivo': x.arquivo }, h('label', { class: 'ds-wb-arquivo-escolha' }, caixa,
            h('strong', {}, nomeDe(x.arquivo)), h('span', { class: 'ds-sub' }, x.arquivo), h('span', { class: 'ds-n' }, String(x.ocorrencias)),
            x.protegido ? h('span', { class: 'ds-chip', 'data-tom': 'aviso' }, tr('Parece segredo: fica de fora.')) : null), x.amostras.length ? amostras : null);
        };
        painel.replaceChildren(
          previa.truncado ? h('p', { class: 'ds-sub' }, tr('Pré-visualização limitada: nem todos os arquivos foram visitados.')) : null,
          arquivos.length ? h('div', { class: 'ds-wb-substituicao-topo' }, h('span', { class: 'ds-sub' }, tr('{n} ocorrência(s) em {f} arquivo(s)', { n: previa.ocorrencias, f: arquivos.length })),
            btn('Selecionar todos', () => marcarTudo(true), '☑'), btn('Selecionar nenhum', () => marcarTudo(false), '☐'), h('span', { class: 'ds-wb-espaco' }), aplicarBtn) : null,
          arquivos.length ? h('div', { class: 'ds-wb-substituicao-lista' }, ...arquivos.map(linha)) : h('p', { class: 'suave' }, tr('Nenhuma ocorrência para substituir.')),
          previa.protegidos ? h('p', { class: 'suave' }, tr('{n} arquivo(s) ficam de fora por parecerem segredo.', { n: previa.protegidos })) : null);
        atualizarContagem();
      }
      function atualizarContagem() {
        const n = escolhidosAgora().length;
        aplicarBtn.disabled = !n; aplicarBtn.lastChild.textContent = tr('Aplicar em {n} arquivo(s)', { n: n || 0 });
        if (!previa?.arquivos?.length) aplicarBtn.disabled = true;
      }
      /** Aplicar: a lista escolhida vai com os hashes da prévia; a confirmação nativa é do backend e é sempre dela a última palavra. */
      async function aplicar() {
        const itens = escolhidosAgora(); if (!itens.length) { avisar(tr('Nenhum arquivo selecionado.'), true); return; }
        const r = await chamar(() => api.ideSubstituir(e.id, q.value, campo.value, itens, opcoes));
        if (!r || r.canceled) { registrar(tr('Substituição cancelada.')); return; }
        registrar(tr('Substituição aplicada: {s} vez(es) em {n} arquivo(s).', { s: r.substituicoes, n: r.escritos }));
        avisar(tr('Substituído neste computador: {n} arquivo(s), {s} substituição(ões).', { n: r.escritos, s: r.substituicoes }));
        await recarregarAbasAfetadas((r.arquivos || []).map((x) => x.arquivo));
        await o.recarregarArvore?.(); filtrar(); void carregarRamo(); if (visao === 'git') void desenharGit(true);
        await prever();
      }
      campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); void prever(); } });
      return h('div', { class: 'ds-wb-substituir' }, h('div', { class: 'ds-wb-busca' }, alternarBtn, campo, preverBtn), painel);
    }
    /** Depois de escrever nos arquivos, as abas abertas daqueles arquivos releem o disco; as sujas ficam como estão e avisam. */
    async function recarregarAbasAfetadas(arquivos) {
      const sujas = [];
      for (const aba of abas) {
        if (!aba.doc || !arquivos.includes(aba.arquivo)) continue;
        if (!aba.doc.isClean()) { sujas.push(aba.arquivo); continue; }
        const r = await o.lerArquivo(aba.arquivo); if (!r.ok) continue;
        const texto = String(r.conteudo).replace(/\r\n/g, '\n');
        editorDeCodigo.texto(aba.chave, texto); aba.doc.texto = texto; aba.doc.limpo = true; aba.hash = r.hash;
        if (aba.documento) { aba.documentoEl = montarDocumento(aba); mostrarAba(aba); }
      }
      desenharAbas(); atualizarStatus();
      if (sujas.length) avisar(tr('{n} arquivo(s) substituído(s) estão abertos com alterações não salvas: salve ou descarte para ver o texto novo.', { n: sujas.length }), true);
    }
    if (recursos.buscar) montarBusca();

    // Controle de código-fonte (somente leitura: lista e diff; commit e envio vão pelo fluxo Git ou por um agente).
    let assinaturaGit = null, lendoGit = false;
    // Fila de envio: commits locais à frente do remoto, com o portão de qualidade na frente do botão.
    let filaDeEnvio = null;
    async function carregarFilaDeEnvio() {
      if (typeof api.ideCommitsPendentes !== 'function') return null;
      const r = await api.ideCommitsPendentes(e.id);
      return r.ok ? r.data : null;
    }
    function blocoDaFila(d) {
      if (!d || !d.disponivel) return null;
      const total = d.commits.length;
      if (!total) return h('details', { class: 'ds-wb-grupo', open: true }, h('summary', {}, h('strong', {}, tr('Fila de envio')), h('span', { class: 'ds-n' }, '0')),
        h('p', { class: 'suave' }, tr('Nenhum commit esperando para subir.')));
      const porAutor = {};
      for (const c of d.commits) porAutor[c.autor || tr('(sem autor)')] = (porAutor[c.autor || tr('(sem autor)')] || 0) + 1;
      const autores = Object.entries(porAutor).sort((a, b) => b[1] - a[1]);
      const lista = h('ul', { class: 'ds-wb-fila' }, d.commits.slice(0, 40).map((c) => h('li', {},
        h('code', { class: 'ds-wb-fila-hash', title: c.hash }, c.curto),
        h('span', { class: 'ds-wb-fila-msg' }, c.mensagem || tr('(sem mensagem)')),
        h('small', {}, [c.autor, c.arquivos + tr(' arq.')].filter(Boolean).join(' · ')))));
      return h('details', { class: 'ds-wb-grupo', open: true },
        h('summary', {}, h('strong', {}, tr('Fila de envio')), h('span', { class: 'ds-n' }, String(total))),
        h('p', { class: 'suave' }, tr('{n} commits em {b}, ainda não enviados.', { n: total, b: d.base || tr('(sem base)') })),
        autores.length > 1 ? h('p', { class: 'ds-wb-fila-autores' }, tr('Autores:'), ' ', semTraducao(autores.map(([a, n]) => a + ' (' + n + ')').join(', '))) : null,
        total > 40 ? h('p', { class: 'suave' }, tr('… e mais {n}.', { n: total - 40 })) : null,
        lista);
    }
    async function desenharGit(silencioso = false) {
      const v = visoes.git; if (lendoGit) return; lendoGit = true;
      try {
        const topo = h('p', { class: 'ds-doc-grupo' }, tr('Controle de código-fonte'));
        const encaminhar = h('div', { class: 'ds-wb-botoes' }, DS.acao('Abrir em Agentes', () => sair(() => mostrar('agentes')), { compacto: true, id: 'ide-git-agentes' }), DS.acao('Abrir Projetos', () => sair(() => mostrar('projetos')), { compacto: true, id: 'ide-git-projetos' }),
          DS.acao('Enviar alterações ao GitHub', () => { if (temAlteracoes()) { avisar(tr('Salve os arquivos antes de enviar ao GitHub.'), true); return; } window.PrumoCodigo.publicar(e); }, { id: 'ide-git-publicar', compacto: true }), DS.info('Salvar grava só neste computador. Enviar alterações publica no GitHub os arquivos salvos, depois da sua confirmação.'));
        if (typeof api.ideGitEstado !== 'function' || typeof api.ideGitDiff !== 'function') { v.replaceChildren(topo, h('p', { class: 'suave' }, tr('O controle de código-fonte não está disponível nesta versão.')), encaminhar); return; }
        if (!silencioso) v.replaceChildren(topo, DS.carregando('Consultando o Git…'));
        const r = await api.ideGitEstado(e.id);
        if (!v.isConnected || visao !== 'git') return;
        if (!r.ok) { v.replaceChildren(topo, DS.estadoTela('erro', 'Não foi possível consultar o Git', r.error, [], { compacto: true }), encaminhar); return; }
        const d = r.data; atualizarContagemGit(d); ramoTxt.textContent = d.disponivel ? (d.branch || tr('(sem ramo)')) + (d.alteracoes.length ? ' · ' + d.alteracoes.length : '') : tr('Sem Git');
        atualizarIndicadorPush(d);
        filaDeEnvio = await carregarFilaDeEnvio();
        if (filaDeEnvio?.disponivel && filaDeEnvio.commits.length) atualizarIndicadorPush({ ...d, ahead: filaDeEnvio.commits.length, semRemoto: !d.remoto });
        if (!d.disponivel) { v.replaceChildren(topo, h('p', { class: 'suave' }, tr('Esta pasta não é um repositório Git (ou o Git não está instalado).')), encaminhar); return; }
        const assinatura = JSON.stringify([d.branch, d.alteracoes.map((x) => [x.arquivo, x.estado, !!x.preparado])]);
        // Atualização em segundo plano só redesenha quando algo mudou, para não perder a posição de leitura.
        if (silencioso && assinatura === assinaturaGit) return;
        assinaturaGit = assinatura;
        const letra = { modificado: 'M', novo: 'N', removido: 'D', renomeado: 'R', conflito: '!' };
        const grupo = (titulo, itens) => itens.length ? h('details', { class: 'ds-wb-grupo', open: true }, h('summary', {}, h('strong', {}, titulo), h('span', { class: 'ds-n' }, String(itens.length))),
          ...itens.map((x) => h('button', { type: 'button', class: 'ds-wb-resultado', 'data-git': x.estado, title: x.arquivo, onclick: () => void abrirDiff(x.arquivo) }, h('span', { class: 'ds-wb-git-letra', 'data-git': x.estado, title: tr(x.estado) }, letra[x.estado] || '?'), h('span', {}, x.arquivo)))) : null;
        v.replaceChildren(topo, h('div', { class: 'ds-wb-botoes' }, h('strong', {}, d.branch || tr('(sem ramo)')), d.alteracoes.length ? DS.chip(tr('{n} arquivo(s) alterado(s)', { n: d.alteracoes.length })) : null, DS.acao('Atualizar', () => desenharGit(), { compacto: true, icone: 'atualizar' })),
          blocoDaFila(filaDeEnvio),
          d.alteracoes.length ? null : h('p', { class: 'suave' }, tr('Nenhuma alteração pendente.')), grupo(tr('Preparadas'), d.alteracoes.filter((x) => x.preparado)), grupo(tr('Alterações'), d.alteracoes.filter((x) => !x.preparado)), encaminhar);
      } finally { lendoGit = false; }
    }
    /** Diferenças lado a lado: ide:gitlados dá os dois textos (último commit e disco) e o Monaco do iframe os compara. */
    async function abrirDiff(arquivo) {
      const chave = 'diff:' + arquivo; const existente = abas.find((a) => a.chave === chave); if (existente) { ativar(existente); return; }
      if (typeof api.ideGitLados !== 'function') { avisar(tr('O editor de diferenças lado a lado não está disponível nesta versão.'), true); return; }
      estadoEl.textContent = tr('Lendo as diferenças…');
      const r = await chamar(() => api.ideGitLados(e.id, arquivo)); estadoEl.textContent = ''; if (!r) return;
      const aba = { chave, arquivo, titulo: nomeDe(arquivo), tipo: 'diff', somenteLeitura: true, lados: r };
      abas.push(aba); registrar(tr('Diferenças de {a}', { a: arquivo })); ativar(aba);
      if (r.truncado) avisar(tr('Arquivo grande: o lado a lado mostra só o começo (limite de tamanho).'), true);
      else if (r.noCommit) avisar(tr('Este arquivo ainda não está no último commit: a comparação é contra o vazio.'), true);
      else if (r.removido) avisar(tr('O arquivo não está mais no disco: a comparação mostra o que sumiu.'), true);
    }
    /** Mostra os dois textos no Monaco do iframe; a página isolada nunca lê arquivos nem recebe a ponte do aplicativo. */
    function mostrarLados(aba) {
      vistaEl.hidden = true; editorDeCodigo.quadro.hidden = false;
      editorDeCodigo.lados(aba.chave, aba.arquivo, aba.lados.original || '', aba.lados.modificado || '');
    }
    async function carregarRamo() {
      if (!recursos.git || typeof api.ideGitEstado !== 'function') { ramoBtn.hidden = true; return; }
      const r = await api.ideGitEstado(e.id); ramoBtn.hidden = false;
      atualizarContagemGit(r.ok ? r.data : null);
      ramoTxt.textContent = r.ok && r.data.disponivel ? (r.data.branch || tr('(sem ramo)')) + (r.data.alteracoes.length ? ' · ' + r.data.alteracoes.length : '') : tr('Sem Git');
      if (r.ok && r.data.disponivel) atualizarIndicadorPush(r.data);
      if (!abas.length && !o.vazio) mostrarVista(boasVindas());
    }
    // Ao voltar para a janela, o número no ícone do Git reflete o disco (inclusive mudanças feitas fora do Prumo), como no VS Code.
    const aoVoltarParaAIde = () => {
      if (!caixa.isConnected) { window.removeEventListener('focus', aoVoltarParaAIde); return; }
      if (recursos.git) void carregarRamo();
    };
    window.addEventListener('focus', aoVoltarParaAIde);

    // Executar e testes: leva para Runs/Planos e lista os arquivos de teste que o catálogo conhece.
    async function desenharExecutar() {
      const v = visoes.executar; const lista = h('div', { class: 'ds-wb-testes' });
      v.replaceChildren(h('p', { class: 'ds-doc-grupo' }, tr('Executar e testes')),
        h('div', { class: 'ds-wb-botoes' }, DS.acao('Abrir Runs', () => irParaTestes('runs'), { compacto: true, icone: 'play', id: 'ide-abrir-runs' }), DS.acao('Abrir Planos', () => irParaTestes('planos'), { compacto: true, id: 'ide-abrir-planos' }), ...[].concat(o.executarExtra || []),
          DS.info('Execuções, resultados e planos ficam em Runs e Planos. Abaixo estão os arquivos de teste que o catálogo do projeto encontrou.')), lista);
      if (!o.arquivosDeTeste) return; lista.append(DS.carregando('Consultando o catálogo…'));
      const itens = await o.arquivosDeTeste();
      if (!itens) lista.replaceChildren(h('p', { class: 'suave' }, tr('O catálogo de testes não está disponível.')));
      else if (!itens.length) lista.replaceChildren(h('p', { class: 'suave' }, tr('O catálogo não encontrou arquivos de teste.')));
      else lista.replaceChildren(...itens.map((x) => h('button', { type: 'button', class: 'ds-wb-resultado', onclick: () => void abrir(x.arquivo) }, h('span', { class: 'ds-sub' }, String(x.total)), h('span', {}, x.arquivo))));
    }

    // ---------- Criar arquivo ou pasta, menu de contexto da árvore e pedidos pelo Orquestrador ----------
    const podeCriar = typeof o.criarArquivo === 'function';
    function pedirNome(titulo, padrao, rotulo) {
      return new Promise((resolver) => {
        const campo = h('input', { type: 'text', class: 'ds-wb-nome', 'aria-label': titulo, value: padrao, maxlength: 400, spellcheck: 'false', autocomplete: 'off' });
        const fim = (v) => { dlg.remove(); resolver(v); };
        const ok = DS.acao(rotulo || 'Criar', () => { const v = campo.value.trim().replaceAll('\\', '/').replace(/^\/+/, ''); if (v) fim(v); }, { primaria: true, compacto: true, id: 'ide-nome-criar' });
        const dlg = h('div', { class: 'ds-wb-dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo, onkeydown: (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); fim(null); } else if (ev.key === 'Enter' && ev.target === campo) { ev.preventDefault(); ok.click(); } else aprisionarFoco(ev, dlg); } },
          h('strong', {}, titulo), campo, h('div', { class: 'ds-wb-dialogo-acoes' }, DS.acao('Cancelar', () => fim(null), { compacto: true }), ok));
        caixa.append(dlg); campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length);
      });
    }
    async function criarNoRepositorio(rel, pasta = false) {
      const caminho = pasta ? rel.replace(/\/+$/, '') + '/.gitkeep' : rel;
      const r = await chamar(() => o.criarArquivo(caminho)); if (!r || r.canceled) return false;
      await o.recarregarArvore?.(); filtrar(); registrar(tr(pasta ? 'Pasta criada: {a}' : 'Arquivo criado: {a}', { a: rel }));
      void carregarRamo(); if (visao === 'git') void desenharGit(true);
      if (!pasta) await abrir(rel); return true;
    }
    async function novoNo(pasta, base) { const rel = await pedirNome(tr(pasta ? 'Nova pasta' : 'Novo arquivo'), base ? base + '/' : ''); if (rel) await criarNoRepositorio(rel, pasta); }
    /** Fecha as abas que deixaram de existir (renomear e excluir chamam isto); o que estava aberto no item some da área de trabalho. */
    function fecharAbaDe(arquivo, pasta = false) {
      const atingidas = abas.filter((a) => a.arquivo === arquivo || (pasta && String(a.arquivo || '').startsWith(arquivo + '/')));
      for (const aba of [...atingidas]) removerAba(aba);
      if (!ativa) { if (abas.length) ativar(abas[abas.length - 1]); else { mostrarVista(vazioDaIde()); desenharTrilha(); atualizarStatus(); atualizarLateral(); } }
      desenharAbas();
    }
    /** Renomear ou mover (canal ide:renomear): o caminho novo sai do mesmo pedido de nome de Criar; a caixa nativa diz de onde para onde. */
    async function renomearNo(no) {
      if (typeof api.ideRenomear !== 'function') { avisar(tr('Renomear não está disponível nesta versão.'), true); return; }
      const novo = await pedirNome(tr('Renomear ou mover {a}', { a: nomeDe(no.arquivo) }), no.arquivo, 'Renomear');
      if (!novo) return;
      if (novo === no.arquivo) { avisar(tr('O caminho é o mesmo: nada foi mudado.'), true); return; }
      // O hash é o da última leitura do disco que esta aba guardou; pasta não tem hash (o backend recusa mandar um).
      const hashBase = no.pasta ? null : (abas.find((a) => a.arquivo === no.arquivo && typeof a.hash === 'string')?.hash ?? null);
      const r = await chamar(() => api.ideRenomear(e.id, no.arquivo, novo, hashBase)); if (!r || r.canceled) return;
      fecharAbaDe(no.arquivo, no.pasta);
      await o.recarregarArvore?.(); filtrar(); void carregarRamo(); if (visao === 'git') void desenharGit(true);
      registrar(tr('Renomeado: {de} → {para}', { de: r.de, para: r.para })); avisar(tr('Renomeado neste computador: {a}', { a: r.para }));
      if (no.pasta) alternarPasta(r.para, true); else await abrir(r.para);
    }
    /** Excluir (canal ide:excluir): a caixa destrutiva do Windows mostra o que some e o item vai para a Lixeira; nada é apagado daqui. */
    async function excluirNo(no) {
      if (typeof api.ideExcluir !== 'function') { avisar(tr('Excluir não está disponível nesta versão.'), true); return; }
      const r = await chamar(() => api.ideExcluir(e.id, no.arquivo)); if (!r || r.canceled) { registrar(tr('Nada foi excluído.')); return; }
      fecharAbaDe(r.arquivo, r.pasta);
      await o.recarregarArvore?.(); filtrar(); void carregarRamo(); if (visao === 'git') void desenharGit(true);
      registrar(tr('Excluído: {a} ({n} item(ns))', { a: r.arquivo, n: r.itens }));
      avisar(tr('Movido para a Lixeira do Windows: {a}', { a: r.arquivo }));
    }
    const alternarPasta = (arquivo, abrirPasta) => { const d = arvoreEl.querySelector('details[data-pasta="' + CSS.escape(arquivo) + '"]'); if (!d) return; d.open = abrirPasta; d.querySelectorAll('details').forEach((x) => { x.open = abrirPasta; }); };
    async function copiar(texto) {
      try { await navigator.clipboard.writeText(texto); avisar(tr('Caminho copiado.')); } catch { avisar(tr('Não foi possível copiar o caminho.'), true); }
    }
    function itensDoNo(no) {
      const dir = no.pasta ? no.arquivo : no.arquivo.split('/').slice(0, -1).join('/');
      return [
        no.pasta ? null : [tr('Abrir'), () => void abrir(no.arquivo)],
        no.pasta ? [tr('Expandir esta pasta'), () => alternarPasta(no.arquivo, true)] : null, no.pasta ? [tr('Recolher esta pasta'), () => alternarPasta(no.arquivo, false)] : null,
        podeCriar ? [tr('Novo arquivo aqui'), () => void novoNo(false, dir)] : null, podeCriar ? [tr('Nova pasta aqui'), () => void novoNo(true, dir)] : null,
        !no.pasta && o.testesDoArquivo ? [tr('Ver testes deste arquivo'), async () => { await abrir(no.arquivo); escolherPainel('testes'); }] : null,
        !no.pasta && recursos.git ? [tr('Ver alterações do Git'), () => void abrirDiff(no.arquivo)] : null,
        [tr('Copiar caminho'), () => void copiar(no.arquivo)],
        typeof api.ideRenomear === 'function' ? [tr('Renomear ou mover'), () => void renomearNo(no)] : null,
        typeof api.ideExcluir === 'function' ? [tr('Excluir para a Lixeira'), () => void excluirNo(no)] : null,
        window.PrumoOrquestrador ? [tr('Pedir ao Orquestrador sobre isto…'), () => window.PrumoOrquestrador.preparar(tr(no.pasta ? 'Sobre a pasta {a}: ' : 'Sobre o arquivo {a}: ', { a: no.arquivo }))] : null
      ].filter(Boolean);
    }
    let focoDoMenu = null;
    const foraDoMenu = (ev) => { if (!contexto.contains(ev.target)) fecharContexto(); };
    function fecharContexto() { if (contexto.hidden) return; contexto.hidden = true; contexto.replaceChildren(); document.removeEventListener('pointerdown', foraDoMenu, true); }
    const abrirContexto = (no, x, y, origem) => abrirMenuDeItens(no.arquivo.split('/').pop(), itensDoNo(no), x, y, origem, no.arquivo);
    function abrirMenuDeItens(titulo, itens, x, y, origem, dica) {
      focoDoMenu = origem; fecharContexto();
      contexto.replaceChildren(h('p', { class: 'ds-wb-contexto-titulo', title: dica || titulo }, titulo), ...itens.map(([t, fn]) => h('button', { type: 'button', role: 'menuitem', onclick: () => { fecharContexto(); void fn(); } }, t)));
      contexto.hidden = false; const c = caixa.getBoundingClientRect(); const m = contexto.getBoundingClientRect();
      contexto.style.left = Math.max(4, Math.min(x - c.left, c.width - m.width - 4)) + 'px'; contexto.style.top = Math.max(4, Math.min(y - c.top, c.height - m.height - 4)) + 'px';
      document.addEventListener('pointerdown', foraDoMenu, true); contexto.querySelector('button')?.focus();
    }
    const noDoEvento = (alvo) => { const f = alvo.closest?.('[data-arquivo]'); if (f) return { arquivo: f.dataset.arquivo, pasta: false }; const p = alvo.closest?.('details.ds-ide-pasta > summary')?.parentElement; return p ? { arquivo: p.dataset.pasta, pasta: true } : null; };
    arvoreEl.addEventListener('contextmenu', (ev) => { const no = noDoEvento(ev.target); if (!no) return; ev.preventDefault(); abrirContexto(no, ev.clientX, ev.clientY, ev.target.closest('button, summary')); });
    arvoreEl.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ContextMenu' && !(ev.shiftKey && ev.key === 'F10')) return; const no = noDoEvento(ev.target); if (!no) return;
      ev.preventDefault(); const alvo = ev.target.closest('button, summary'); const r = alvo.getBoundingClientRect(); abrirContexto(no, r.left + 24, r.bottom, alvo);
    });
    contexto.addEventListener('keydown', (ev) => {
      const itens = [...contexto.querySelectorAll('button')]; const i = itens.indexOf(document.activeElement);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); itens[(i + (ev.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length]?.focus(); }
      else if (ev.key === 'Escape' || ev.key === 'Tab') { ev.preventDefault(); ev.stopPropagation(); fecharContexto(); focoDoMenu?.focus(); }
    });

    // ---------- Terminal: um comando por vez, na pasta do projeto, com confirmação nativa antes de rodar ----------
    let comandoAtual = null;
    function boasVindasDoTerminal() {
      terminalDaIde.prompt(nomeDe(String(o.terminal.pasta || '').replaceAll('\\', '/')) || 'projeto');
      terminalDaIde.boasVindas(tr('Terminal do projeto. Cada comando pede a sua confirmação e roda na pasta do projeto, sem entrada de teclado.') + '\n' + tr('Ctrl+C para o comando em andamento; clear limpa a tela.'));
    }
    async function rodarComando(texto) {
      if (comandoAtual) return;
      terminalDaIde.executando(true);
      const r = await chamar(() => o.terminal.executar(texto));
      if (!r || r.canceled) { terminalDaIde.escrever('\x1b[90m' + tr('Comando não executado.') + '\x1b[0m\r\n'); terminalDaIde.executando(false); return; }
      comandoAtual = r.id; registrar(tr('Terminal: {c}', { c: texto })); let desde = 0;
      try {
        while (comandoAtual === r.id) {
          const s = await o.terminal.saida(r.id, desde);
          if (!s.ok) { terminalDaIde.escrever('\x1b[31m' + s.error + '\x1b[0m\r\n'); break; }
          if (s.data.texto) terminalDaIde.escrever(s.data.texto); desde = s.data.proximo;
          if (s.data.fim) { terminalDaIde.escrever('\r\n' + (s.data.codigo === 0 ? '\x1b[32m' : '\x1b[31m') + tr('Terminou com código {c}.', { c: s.data.codigo }) + '\x1b[0m\r\n'); break; }
          await new Promise((resolver) => setTimeout(resolver, 200));
        }
      } finally { comandoAtual = null; terminalDaIde.executando(false); void o.recarregarArvore?.(); }
    }
    function aoEventoDoTerminal(m) {
      if (m.t === 'pronto') boasVindasDoTerminal();
      else if (m.t === 'comando') void rodarComando(m.texto);
      else if (m.t === 'parar' && comandoAtual) void o.terminal.parar(comandoAtual);
      else if (m.t === 'atalho') atalho(m.chave);
    }
    function alternarTerminal() {
      if (!o.terminal) { avisar(tr('Esta origem do código não tem terminal. Traga uma cópia para este computador.'), true); return; }
      if (painelAba === 'terminal' && caixa.dataset.painel === 'aberto') { alternarPainel(false); return; }
      escolherPainel('terminal');
    }

    /** O Orquestrador age na IDE por pedidos curtos ("abrir app.ts", "criar arquivo src/x.ts"). Devolve null quando o texto não é um comando daqui; escrita só depois da confirmação. */
    const arquivosDaArvore = () => [...new Set([...arvoreEl.querySelectorAll('[data-arquivo]')].map((b) => b.dataset.arquivo))];
    async function interpretarPedido(texto) {
      if (!caixa.isConnected) return null;
      const t = String(texto || '').trim().replace(/[.!?]+$/, ''); let m;
      if (/^(?:mostrar|mostre|ver|veja)\s+(?:os\s+)?testes(?:\s+d[oe]\s+arquivo)?$/i.test(t)) { if (!ativa?.doc) return { linhas: [tr('Abra um arquivo para ver os testes dele.')] }; escolherPainel('testes'); return { linhas: [tr('Mostrando no painel inferior os testes do arquivo {a}.', { a: ativa.arquivo })] }; }
      if ((m = /^(?:ir|v[aá])\s+para\s+(?:a\s+)?linha\s+(\d+)$/i.exec(t))) { if (!ativa?.doc) return { linhas: [tr('Abra um arquivo de texto primeiro.')] }; irParaLinha(Number(m[1])); return { linhas: [tr('Cursor na linha {n} de {a}.', { n: Number(m[1]), a: ativa.arquivo })] }; }
      if (/^(?:salvar|salve)(?:\s+(?:o\s+)?arquivo)?$/i.test(t)) { if (!ativa?.doc || ativa.somenteLeitura) return { linhas: [tr('Não há arquivo editável aberto para salvar.')] }; await salvar(); return { linhas: [tr('Pedido de salvar enviado para {a}.', { a: ativa.arquivo })] }; }
      if (/^(?:fechar|feche)\s+(?:a\s+)?(?:aba|arquivo)$/i.test(t)) { if (!ativa) return { linhas: [tr('Não há aba aberta.')] }; const nome = ativa.titulo; await fechar(ativa); return { linhas: [tr('Aba {a} fechada.', { a: nome })] }; }
      if ((m = /^(expandir|expanda|abrir|abra|recolher|recolha|fechar|feche)\s+(?:todas\s+)?(?:as\s+)?pastas$/i.exec(t))) { const abrirTudo = /^(?:expand|abr)/i.test(m[1]); abrirTodas(abrirTudo); return { linhas: [tr(abrirTudo ? 'Todas as pastas expandidas.' : 'Todas as pastas recolhidas.')] }; }
      if (recursos.buscar && (m = /^(?:buscar|busque|procure|procurar|pesquise|pesquisar)\s+(.+?)\s+n(?:o|os)\s+(?:reposit[óo]rio|c[óo]digo|arquivos)$/i.exec(t))) { await buscarPorPedido?.(m[1].replace(/^["'`]|["'`]$/g, '')); return { linhas: [tr('Busca por "{q}" feita na barra lateral.', { q: m[1] })] }; }
      if ((m = /^(?:executar|execute|rodar|rode)\s+(.+?)\s+no\s+terminal$/i.exec(t))) {
        if (!o.terminal) return { linhas: [tr('Esta origem do código não tem terminal. Traga uma cópia para este computador.')] };
        if (comandoAtual) return { linhas: [tr('Já há um comando rodando no terminal.')] };
        escolherPainel('terminal'); void rodarComando(m[1].replace(/^["'`]|["'`]$/g, ''));
        return { linhas: [tr('Abri o terminal. Confirme a execução na caixa do sistema; nada roda antes disso.')] };
      }
      if ((m = /^(?:criar|crie|novo|nova)\s+(?:(?:um|uma)\s+)?(?:(?:novo|nova)\s+)?(arquivo|pasta)\s+(?:(?:chamad[oa]|em)\s+)?(\S+)$/i.exec(t))) {
        const pasta = /^pasta$/i.test(m[1]); const rel = m[2].replaceAll('\\', '/').replace(/^["'`/]+|["'`]+$/g, '');
        if (!podeCriar) return { linhas: [tr('Esta origem do código é somente leitura. Traga uma cópia para este computador para criar arquivos.')] };
        if (!await confirmar(tr(pasta ? 'Criar pasta?' : 'Criar arquivo?'), tr('O Orquestrador quer criar {a} no repositório deste projeto. Nada é publicado no GitHub.', { a: rel }), tr('Criar'))) return { linhas: [tr('Certo, não criei nada.')] };
        return { linhas: [await criarNoRepositorio(rel, pasta) ? tr(pasta ? 'Pasta {a} criada.' : 'Arquivo {a} criado e aberto.', { a: rel }) : tr('Não consegui criar {a}. Veja o aviso na tela.', { a: rel })] };
      }
      if ((m = /^(?:abrir|abra|abre|mostrar|mostre)\s+(?:o\s+)?(?:arquivo\s+)?(.+)$/i.exec(t))) {
        const n = m[1].replace(/^["'`]|["'`]$/g, '').toLowerCase(); const todos = arquivosDaArvore();
        const exatos = todos.filter((a) => a.toLowerCase() === n || nomeDe(a).toLowerCase() === n); const achados = exatos.length ? exatos : todos.filter((a) => a.toLowerCase().includes(n));
        if (!achados.length) return null;
        if (achados.length > 1) return { linhas: [tr('Encontrei {n} arquivos com esse nome. Diga o caminho completo:', { n: achados.length }), ...achados.slice(0, 5)] };
        await abrir(achados[0]); return { linhas: [tr('Abri {a}.', { a: achados[0] })] };
      }
      return null;
    }
    window.PrumoAcoesDaTela = interpretarPedido;

    // ---------- Entrada rápida e comandos ----------
    const comandos = () => [
      [tr('Salvar neste computador'), 'Ctrl+S', () => salvar()], [tr('Fechar aba'), 'Ctrl+W', () => ativa && fechar(ativa)], [tr('Abrir arquivo…'), 'Ctrl+P', () => abrirRapida('arquivo')], [tr('Ir para linha…'), 'Ctrl+G', () => abrirRapida('linha')],
      [tr('Localizar no arquivo'), 'Ctrl+F', () => localizar(false)], [tr('Substituir no arquivo'), 'Ctrl+H', () => localizar(true)], ...(o.recarregarArvore ? [[tr('Recarregar árvore de arquivos'), '', recarregar]] : []),
      [tr('Comentar ou descomentar linha'), 'Ctrl+/', () => comandoDoEditor('comentar')], [tr('Sugestões de código'), 'Ctrl+Espaço', () => comandoDoEditor('sugestoes')],
      [tr('Formatar documento'), 'Shift+Alt+F', () => comandoDoEditor('formatar')], [tr('Renomear símbolo'), 'F2', () => comandoDoEditor('renomear')], [tr('Ir para a definição'), 'F12', () => comandoDoEditor('definicao')],
      [tr('Selecionar todas as ocorrências'), 'Ctrl+Shift+L', () => comandoDoEditor('selecionarOcorrencias')], [tr('Paleta de comandos do editor'), 'F1', () => comandoDoEditor('paleta')],
      [tr('Ir para símbolo do arquivo'), 'Ctrl+Shift+O', () => comandoDoEditor('simbolos')], [tr('Modo foco (Zen)'), 'Ctrl+K Z', () => alternarZen()], [tr('Mostrar atalhos do teclado'), '', mostrarAtalhos], [tr('Fixar aba'), '', () => ativa && fixar(ativa)],
      [tr('Dobrar tudo'), '', () => comandoDoEditor('dobrarTudo')], [tr('Desdobrar tudo'), '', () => comandoDoEditor('desdobrarTudo')], [tr('Alternar quebra de linha'), '', alternarQuebra],
      [tr('Alternar minimapa'), '', alternarMinimapa], [tr('Aumentar a fonte do editor'), '', () => mudarFonte(1)], [tr('Diminuir a fonte do editor'), '', () => mudarFonte(-1)],
      [tr('Alternar painel inferior'), 'Ctrl+J', () => alternarPainel()], ...(o.terminal ? [[tr('Alternar terminal'), 'Ctrl+`', alternarTerminal], [tr('Limpar terminal'), '', () => { terminalDaIde.limpar(); }]] : []), [tr('Alternar barra lateral'), 'Ctrl+B', alternarLateral], [tr('Mostrar Explorador'), '', () => trocarVisao('explorador')],
      ...(recursos.buscar ? [[tr('Buscar nos arquivos'), 'Ctrl+Shift+F', () => trocarVisao('buscar')]] : []), ...(recursos.git ? [[tr('Abrir controle de código-fonte'), 'Ctrl+Shift+G', () => trocarVisao('git')]] : []),
      [tr('Validar arquivo aberto'), '', () => { escolherPainel('problemas'); validar(); }], [tr('Mostrar testes do arquivo'), '', () => escolherPainel('testes')],
      [tr(ativa?.documento ? 'Ver código' : 'Ver como documento'), 'Ctrl+Shift+V', () => alternarDocumento()],
      [tr('Abrir Pipelines CI/CD'), '', () => { (estado.sub ||= {}).ide = 'pipelines'; sair(() => mostrar('ide')); }], [tr('Abrir Runs'), '', () => irParaTestes('runs')], [tr('Abrir Planos'), '', () => irParaTestes('planos')],
      [tr('Abrir Projetos'), '', () => sair(() => mostrar('projetos'))], [tr('Abrir Agentes'), '', () => sair(() => mostrar('agentes'))]].map(([rotulo, atalho, executar]) => ({ rotulo, detalhe: atalho, executar }));
    const subsequencia = (texto, q) => { let i = 0; for (const c of texto.toLowerCase()) if (c === q[i]) i++; return i >= q.length; };
    function itensRapida(q) {
      let modo = rModo; let texto = q;
      if (rModo === 'arquivo' && /^[>:@]/.test(q)) { modo = { '>': 'comando', ':': 'linha', '@': 'simbolo' }[q[0]]; texto = q.slice(1); }
      const n = texto.trim().toLowerCase();
      if (modo === 'simbolo') return [{ rotulo: tr('Abrir a lista de símbolos do arquivo'), executar: () => comandoDoEditor('simbolos') }];
      if (modo === 'arquivo') return [...new Set([...arvoreEl.querySelectorAll('[data-arquivo]')].map((b) => b.dataset.arquivo))].filter((a) => subsequencia(a, n)).sort((a, b) => Number(nomeDe(b).toLowerCase().includes(n)) - Number(nomeDe(a).toLowerCase().includes(n))).slice(0, 50).map((a) => ({ rotulo: nomeDe(a), detalhe: a, executar: () => void abrir(a) }));
      if (modo === 'comando') return comandos().filter((c) => c.rotulo.toLowerCase().includes(n));
      const max = ativa?.doc ? ativa.doc.lineCount() : 0; const l = Number.parseInt(n, 10);
      return Number.isInteger(l) && l >= 1 && l <= max ? [{ rotulo: tr('Ir para a linha {n}', { n: l }), executar: () => irParaLinha(l) }] : [{ rotulo: max ? tr('Informe uma linha de 1 a {n}', { n: max }) : tr('Abra um arquivo de texto primeiro'), desabilitado: true }];
    }
    function desenharRapida() {
      rItens = itensRapida(rIn.value); rSel = Math.min(rSel, Math.max(rItens.length - 1, 0));
      rLista.replaceChildren(...(rItens.length ? rItens.map((x, i) => h('li', { role: 'option', id: id + '-opcao-' + i, 'aria-selected': String(i === rSel), 'aria-disabled': x.desabilitado ? 'true' : null, onmousedown: (ev) => { ev.preventDefault(); executarRapida(i); } }, h('span', {}, x.rotulo), x.detalhe ? h('span', { class: 'ds-sub' }, x.detalhe) : null))
        : [h('li', { class: 'suave', role: 'presentation' }, tr('Nada encontrado'))]));
      rIn.setAttribute('aria-activedescendant', rItens.length ? id + '-opcao-' + rSel : '');
      rLista.children[rSel]?.scrollIntoView?.({ block: 'nearest' });
    }
    function abrirRapida(modo) {
      rModo = modo; rSel = 0; rIn.value = ''; rIn.placeholder = { arquivo: tr('Nome do arquivo (> comandos, : linha, @ símbolos)'), comando: tr('Digite um comando (Ctrl+Shift+P)'), linha: tr('Número da linha (Ctrl+G)') }[modo];
      rIn.setAttribute('aria-label', rIn.placeholder); rapida.hidden = false; desenharRapida(); rIn.focus();
    }
    function fecharRapida() { rapida.hidden = true; if (ativa?.doc) editorDeCodigo.comando('foco'); else caixa.focus?.(); }
    function executarRapida(i) { const x = rItens[i]; if (!x || x.desabilitado) return; fecharRapida(); x.executar(); }
    rIn.addEventListener('input', () => { rSel = 0; if (rModo === 'arquivo' && rIn.value === '@' && ativa?.doc) { fecharRapida(); comandoDoEditor('simbolos'); return; } desenharRapida(); });
    rIn.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fecharRapida(); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); rSel = Math.max(0, Math.min(rItens.length - 1, rSel + (ev.key === 'ArrowDown' ? 1 : -1))); desenharRapida(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); executarRapida(rSel); }
    });
    rIn.addEventListener('blur', () => { setTimeout(() => { if (!rapida.hidden && !rapida.contains(document.activeElement)) rapida.hidden = true; }, 120); });

    // Os atalhos valem com o foco em qualquer lugar da IDE ou com nada focado (como no VS Code); campos de outras telas, como o chat, ficam de fora.
    function aoTeclarNaIde(ev) {
      if (!caixa.isConnected) { document.removeEventListener('keydown', aoTeclarNaIde); return; }
      const alvo = ev.target; if (!(alvo === document.body || alvo === document.documentElement || caixa.contains(alvo)) || document.querySelector('dialog[open]')) return;
      if (ev.key === 'Escape') { escDoZen(); }
      if (acordeK && !ev.ctrlKey && ev.key.toLowerCase() === 'z') { ev.preventDefault(); acordeK = false; alternarZen(); return; }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); acordeK = true; setTimeout(() => { acordeK = false; }, 1500); return; }
      if (ev.defaultPrevented || !(ev.ctrlKey || ev.metaKey)) return;
      const acao = { s: () => salvar(), w: () => ativa && fechar(ativa), g: () => (ativa?.doc ? comandoDoEditor('linha') : abrirRapida('linha')), f: () => localizar(false), 'S+f': () => recursos.buscar && trocarVisao('buscar'), h: () => localizar(true), j: () => alternarPainel(), '`': alternarTerminal, b: alternarLateral, 'S+v': () => alternarDocumento(),
        p: () => abrirRapida('arquivo'), 'S+p': () => abrirRapida('comando'), 'S+g': () => recursos.git && trocarVisao('git') }[(ev.shiftKey ? 'S+' : '') + ev.key.toLowerCase()];
      if (acao) { ev.preventDefault(); acao(); }
    }
    document.addEventListener('keydown', aoTeclarNaIde);

    mostrarVista(vazioDaIde());
    desenharAbas(); desenharTrilha(); atualizarStatus(); atualizarLateral(); desenharPainel(); void carregarRamo();
    return { arvoreEl, arvore, definirArvore, botaoArquivo: (arquivo, nome, detalhe) => botaoDeArquivo(arquivo, nome, (a) => void abrir(a, undefined, true), detalhe, (a) => void abrir(a)), abrir, temAlteracoes, atualizarLateral, registrar, filtrar };
  }

  window.PrumoIde = Object.freeze({ montar, resumoDoWorkflow, problemasDe, trechosDoDiff });
})();
// Testes (v40): representação do que existe no Qase e no código do projeto, com a ligação explícita entre eles.
// Fontes: catálogo estático do repositório (testes:catalogo/testes:arquivo), Qase vinculado (servicoConsultar),
// vínculos declarados (relações do projeto) e resultados registrados no Prumo (runs). Uma ligação caso ↔ código só
// existe por anotação no código (qase(31), qase.id(31), @qase(31), "Qase: SFQ-31") ou por vínculo declarado.
(() => {
  const F = window.PrumoFluxos; if (!F) return;
  const { vinc, relacoesDe, outroLado, tipoCaso, rotuloTipoCaso, resultadosLocais, ticketsExternos } = F;
  /** Relê o projeto depois de gravar vínculos, para a tela e os mapas enxergarem a mudança. */
  const atualizarEspaco = async (e) => { const r = await api.espacoObter(e.id); if (r.ok) { estado.espaco = r.data; return r.data; } return e; };
  const nomesNivel = { unitario: 'Unitário', integracao: 'Integração/API', funcional: 'Funcional (E2E)', regressao: 'Regressão', smoke: 'Smoke', desempenho: 'Desempenho', acessibilidade: 'Acessibilidade', indefinido: 'Não classificado' };
  const chipNivel = (t) => h('span', { class: 'tipo t-' + t }, tr(nomesNivel[t] || t));
  const chipTag = (t) => h('span', { class: 'ds-chip ds-tag' }, '@' + t);

  /** Carrega e memoriza o catálogo do código e os casos do Qase do projeto (uma vez por sessão, com "Atualizar"). */
  async function fontes(e, { forcar = false } = {}) {
    const mem = memoriaDaTela('testes', e.id); if (forcar) { delete mem.catalogo; delete mem.casos; delete mem.suites; delete mem.runsLocais; }
    const vq = vinc(e, 'qase');
    const [cat, casos, runs, local] = await Promise.all([
      mem.catalogo || api.testesCatalogo(e.id).then((r) => (r.ok ? r.data : { erro: r.error })),
      vq ? (mem.casos || F.carregarQase(e, mem, 'casos')) : null,
      mem.runsLocais || api.runs(e.id).then((r) => (r.ok ? { itens: r.data } : { erro: 'Os resultados locais não puderam ser consultados.' })),
      e.manualAtivo !== false ? api.repositorioLocal(e.id).then((r) => (r.ok ? r.data : { casos: [], suites: [], erro: r.error })) : null
    ]);
    mem.catalogo = cat; if (vq) mem.casos = casos; mem.runsLocais = runs;
    return { cat, casos, runs: runs.itens || [], erroRuns: runs.erro, vq, locais: local };
  }
  const casaQase = (vq, ids, casoId) => ids.some((x) => x === String(casoId) || (vq && x === vq.recurso.chave + '-' + casoId));
  /** Repositório = só o que está escrito: casos do Qase e cenários do Prumo. O código do projeto não entra como linha;
   *  ele só aparece ligado a um caso (automação) ou na aba IDE, que é a visão de código. */
  function modelo(e, { cat, casos, runs, vq, locais }) {
    const codigo = []; for (const f of cat?.catalogo?.features || []) for (const t of f.testes) codigo.push({ ...t, arquivo: f.arquivo, feature: f.nome });
    const linhas = [];
    const doLocal = new Map(); const idsQase = new Set((casos?.itens || []).map((c) => String(c.id)));
    for (const lc of locais?.casos || []) for (const x of relacoesDe(e, ['caso-local'], lc.id).map((r) => outroLado(r, ['caso-local'], lc.id))) if (x.tipo === 'qase') doLocal.set(String(x.id), lc);
    for (const c of casos?.itens || []) {
      const espelho = doLocal.get(String(c.id));
      const declarados = [...relacoesDe(e, ['qase'], c.id).map((x) => outroLado(x, ['qase'], c.id)), ...(espelho ? relacoesDe(e, ['caso-local'], espelho.id).map((x) => outroLado(x, ['caso-local'], espelho.id)) : [])].filter((x) => x.tipo === 'automacao').map((x) => x.id);
      const impl = codigo.filter((t) => casaQase(vq, t.qase || [], c.id) || declarados.includes(t.arquivo + ':' + t.linha));
      const autos = relacoesDe(e, ['qase'], c.id).map((x) => outroLado(x, ['qase'], c.id)).filter((x) => x.tipo === 'automacao');
      const res = resultadosLocais(runs, c.id).sort((a, b) => Date.parse(b.em) - Date.parse(a.em))[0];
      const tags = [...new Set([...(c.tags || []).map((x) => String(x.title || x).toLowerCase()), ...impl.flatMap((t) => t.tags)])];
      linhas.push({ chave: 'qase:' + c.id, titulo: c.title || '—', caso: c, impl, autos, res, tags, niveis: [...new Set(impl.map((t) => t.tipo))], execucao: tipoCaso(c), feature: impl[0]?.feature || null, espelho });
    }
    const execLocal = { manual: 'manual', 'a-automatizar': 'planejado', automatizado: 'automatizado' };
    for (const c of [...(locais?.casos || [])].sort((x, y) => (x.numero || 1e9) - (y.numero || 1e9) || String(x.criadaEm).localeCompare(String(y.criadaEm)))) {
      const publicado = relacoesDe(e, ['caso-local'], c.id).map((x) => outroLado(x, ['caso-local'], c.id)).find((x) => x.tipo === 'qase')?.id;
      if (publicado && idsQase.has(String(publicado))) continue;
      const impl = codigo.filter((t) => relacoesDe(e, ['caso-local'], c.id).some((x) => outroLado(x, ['caso-local'], c.id).id === t.arquivo + ':' + t.linha));
      const tags = [...new Set([...(c.dados.tags || []).map((x) => x.toLowerCase()), ...impl.flatMap((t) => t.tags)])];
      linhas.push({ chave: 'local:' + c.id, titulo: c.titulo, caso: null, local: c, impl, autos: [], res: null, tags, niveis: [...new Set(impl.map((t) => t.tipo))], execucao: execLocal[c.dados.automacao] || 'manual', suiteTitulo: (locais.suites || []).find((x) => x.id === c.suiteLocalId)?.titulo || null, feature: impl[0]?.feature || null, publicado: publicado || null, pendente: !!vq && !publicado });
    }
    const jiraDe = (tipo, id) => relacoesDe(e, [tipo], id).map((x) => outroLado(x, [tipo], id)).filter((x) => x.tipo === 'jira').map((x) => x.id);
    const idPrumo = (c) => (c.numero ? 'P-' + c.numero : 'L-' + c.id.slice(0, 4).toUpperCase());
    for (const l of linhas) {
      l.props = l.caso ? propriedadesDe(l.caso) : l.local ? propriedadesDe(null, l.local.dados) : {};
      l.ids = l.caso ? ['#' + l.caso.id, ...(l.espelho ? [idPrumo(l.espelho)] : [])] : l.local ? [idPrumo(l.local), ...(l.publicado ? ['#' + l.publicado] : [])] : [];
      l.origem = l.caso ? 'qase' : l.local ? 'local' : 'codigo';
      l.jira = l.caso ? [...new Set([...ticketsExternos(l.caso), ...jiraDe('qase', l.caso.id), ...(l.espelho ? jiraDe('caso-local', l.espelho.id) : [])])] : l.local ? [...new Set(jiraDe('caso-local', l.local.id))] : [];
    }
    return { linhas, codigo, ligados: linhas.filter((l) => l.caso && l.impl.length).length };
  }
  const situacao = (l) => {
    if (l.local) return l.impl.length ? { t: 'Automatizado', tom: 'ok' } : l.execucao === 'automatizado' ? { t: 'Automatizado', tom: 'info' } : l.execucao === 'planejado' ? { t: 'A automatizar', tom: 'aviso' } : { t: 'Manual', tom: null };
    if (l.caso && l.impl.length) return { t: 'Automatizado', tom: 'ok' };
    if (l.caso && l.execucao === 'automatizado') return { t: 'Automatizado no Qase, automação não encontrada', tom: 'aviso' };
    if (l.caso && l.execucao === 'planejado') return { t: 'A automatizar', tom: 'info' };
    if (l.caso) return { t: 'Manual', tom: null };
    if (l.qaseSemCaso) return { t: tr('Anota Qase {ids}, caso não encontrado', { ids: l.qaseSemCaso.join(', ') }), tom: 'aviso' };
    return { t: 'Manual', tom: null };
  };

  // ======================= Tela =======================
  // 2.13: Testes tem cinco seções. IDE (código dos testes e das automações), Repositório (casos e suites, no estilo do Qase),
  // Revisão (rascunhos de casos e bugs aguardando conferência antes de publicar), Runs e Planos. Os nomes antigos continuam abrindo o lugar novo.
  const ABAS = () => [['repositorio', 'Repositório'], ['revisao', 'Revisão'], ['runs', 'Runs'], ['planos', 'Planos'], ['fluxos', 'Fluxos de QA']];
  const SUBABA_ANTIGA = { catalogo: 'repositorio', casos: 'repositorio', suites: 'repositorio', vinculos: 'repositorio', propostas: 'revisao', codigo: 'repositorio', automacao: 'repositorio', ide: 'repositorio', pipelines: 'repositorio' };
  // Catálogo de modelos de rotina. Um modelo é um ponto de partida editável, não uma execução.
  async function mostrarModelosDeFluxo(corpo, espaco) {
    const modelos = window.PrumoAgenda?.MODELOS_DE_FLUXO || [];
    corpo.append(
      h('h2', { class: 'ds-h' }, tr('Fluxos de desenvolvimento e QA')),
      h('p', { class: 'ds-sub' }, tr('Crie fluxos reutilizáveis no canvas e use-os depois em um agendamento. Salvar um fluxo não o agenda nem concede permissão.')),
      DS.acao('Criar fluxo', () => { window.PrumoAgenda.fluxoPendente = { acao: 'editar', espacoId: espaco.id }; void mostrar('agenda'); }, { id: 'testes-fluxo-criar', primaria: true, icone: 'mais' }));
    if (!modelos.length) {
      corpo.append(DS.estadoTela('vazio', tr('Modelos indisponíveis'), tr('Abra Agendamentos para criar uma rotina manualmente.')));
      return;
    }
    corpo.append(h('div', { id: 'testes-modelos-fluxos', class: 'ds-form' },
      modelos.map(m => h('section', { class: 'ds-bloco inteiro', 'data-modelo': m.id, 'aria-label': tr(m.nome) },
        h('h3', { class: 'ds-h' }, tr(m.nome)),
        h('p', { class: 'ds-texto' }, tr(m.descricao)),
        h('p', { class: 'ds-sub' }, m.agentes.length ? tr('Etapas: {etapas}', { etapas: m.agentes.join(' → ') }) : tr('Escolha os parâmetros e a capability no formulário.')),
        DS.acao('Configurar fluxo', () => {
          window.PrumoAgenda.modeloPendente = m.id;
          void mostrar('agenda');
        }, { id: 'testes-fluxo-' + m.id, compacto: true })))));
    const resposta = await chamar(() => api.agendaFluxos(espaco.id)); const salvos = resposta || [];
    const biblioteca = h('section', { class: 'ds-bloco inteiro', id: 'testes-fluxos-salvos' }, h('h3', { class: 'ds-h' }, tr('Meus fluxos configurados')),
      h('p', { class: 'ds-sub' }, tr('Fluxos desta biblioteca podem ser editados no canvas ou usados prontos ao criar um agendamento.')));
    if (!salvos.length) biblioteca.append(h('p', { class: 'suave' }, tr('Nenhum fluxo salvo neste projeto. Crie um para reutilizá-lo.')));
    else {
      const cards = salvos.map(f => {
        const acoes = h('div', { class: 'ds-form-acoes' },
          DS.acao('Usar no agendamento', () => { window.PrumoAgenda.fluxoPendente = { acao: 'agendar', fluxo: f }; void mostrar('agenda'); }, { primaria: true, compacto: true }),
          DS.acao('Editar fluxo', () => { window.PrumoAgenda.fluxoPendente = { acao: 'editar', fluxo: f }; void mostrar('agenda'); }, { compacto: true, icone: 'editar' }),
          DS.acao('Excluir', async () => { const r = await chamar(() => api.agendaFluxoExcluir(f.id, espaco.id)); if (r?.excluida) { avisar(tr('Fluxo excluído.')); void mostrar('testes'); } }, { compacto: true, classe: 'perigo', icone: 'lixeira' }));
        return h('article', { class: 'ds-bloco', 'data-fluxo-salvo': f.id }, h('h4', { class: 'ds-h' }, f.nome), h('p', { class: 'ds-texto' }, f.descricao || tr('Fluxo sem descrição.')), h('p', { class: 'ds-sub' }, tr('{n} etapas configuradas', { n: f.fluxoVisual.nos.length })), acoes);
      });
      biblioteca.append(h('div', { class: 'ds-form' }, cards));
    }
    corpo.append(biblioteca);
  }

  abas.testes = async (el) => {
    const e = estado.espaco; const itens = ABAS();
    let sub = SUBABA_ANTIGA[estado.sub?.testes] || estado.sub?.testes || 'repositorio'; if (!itens.some(([k]) => k === sub)) sub = 'repositorio';
    if (!e) {
      el.append(DS.cabecalho({ titulo: 'Testes' }), barraSub('testes', itens, sub, 'sub-conteudo'), h('div', { id: 'sub-conteudo', role: 'tabpanel', tabindex: '0', 'aria-label': tr('Seção de Testes') }, sub === 'runs' ? null : DS.estadoTela('vazio', 'Nenhum projeto selecionado', 'Selecione ou crie um projeto para continuar.', [DS.acao('Ir para Projetos', () => mostrar('projetos'))])));
      if (sub === 'runs') await F.telaRuns(null, memoriaDaTela('testes', 'todos'), el.querySelector('#sub-conteudo'), false);
      return;
    }
    const vq = vinc(e, 'qase'), vg = vinc(e, 'github'); const manual = e.manualAtivo !== false; const mem = memoriaDaTela('testes', e.id);
    const perm = vq ? await escritaDoProjeto(e) : {}; const esc = !!perm.qase;
    const modoCriar = vq && esc && !manual ? 'direto' : manual ? 'local' : null;
    const acoes = { repositorio: [menuCriar(e, { modoCriar, vq, esc, mem })],
      runs: [DS.acao('Preparar run', () => F.prepararRun(e), { id: 'run-nova', primaria: true, icone: 'mais' })] }[sub] || [];
    el.append(DS.cabecalho({ titulo: 'Testes', acoes }));
    el.append(barraSub('testes', itens, sub, 'sub-conteudo'));
    const corpo = h('div', { id: 'sub-conteudo', role: 'tabpanel', tabindex: '0', 'aria-label': tr('Seção de Testes') }); el.append(corpo);
    if (sub === 'repositorio') await repositorio(e, mem, corpo, vq);
    else if (sub === 'fluxos') await mostrarModelosDeFluxo(corpo, e);
    else if (sub === 'revisao') await F.telaPropostas(e, mem, corpo, true);
    else if (sub === 'planos') await F.telaPlanos(e, mem, corpo);
    else await F.telaRuns(e, mem, corpo, esc);
  };

  // Repositório: todos os cenários numa lista só (casos do Qase, quando vinculado, e testes do código, manuais e automatizados)
  // e as suites. As propostas em revisão ficam na subaba Revisão, para o repositório continuar sendo só casos e suites.
  /** Fecha popovers ao clicar fora; guarda um tratador por chave, para cada nova renderização substituir o anterior em vez de somar ouvintes. */
  const foraDosPopovers = new Map(); let ouvindoForaDosPopovers = false;
  function aoClicarFora(chave, fn) {
    foraDosPopovers.set(chave, fn);
    if (!ouvindoForaDosPopovers) { ouvindoForaDosPopovers = true; document.addEventListener('click', (ev) => { for (const f of foraDosPopovers.values()) f(ev); }); }
  }
  const teclasDosPopovers = new Map(); let ouvindoTeclas = false;
  function aoPressionarTecla(chave, fn) {
    teclasDosPopovers.set(chave, fn);
    if (!ouvindoTeclas) { ouvindoTeclas = true; document.addEventListener('keydown', (ev) => { for (const f of teclasDosPopovers.values()) f(ev); }); }
  }
  /** Um botão só para criar: cenário e suíte. O destino depende do projeto (Manual/Prumo e Qase conectados). */
  function menuCriar(e, { modoCriar, vq, esc, mem }) {
    const caixa = h('div', { class: 'rep-criar' }); const lista = h('div', { class: 'rep-criar-lista', id: 'rep-criar-lista', hidden: true });
    const botao = h('button', { type: 'button', class: 'rep-criar-btn', id: 'rep-criar', 'aria-haspopup': 'true', 'aria-controls': 'rep-criar-lista', 'aria-expanded': 'false', disabled: !modoCriar, title: modoCriar ? null : vq ? tr('Ative Manual/Prumo ou habilite a escrita no Qase em Projetos para criar.') : tr('Ative Manual/Prumo ou conecte o Qase em Projetos para criar.') }, DS.icone('mais'), tr('Criar'), h('span', { class: 'rep-caret' }, '▾'));
    const fechar = () => { lista.hidden = true; botao.setAttribute('aria-expanded', 'false'); };
    const item = (id, rotulo, dica, fn) => h('button', { type: 'button', id, class: 'rep-criar-item', onclick: () => { fechar(); fn(); } }, h('b', {}, tr(rotulo)), h('span', {}, tr(dica)));
    lista.append(
      item('pr-nova', 'Novo cenário', modoCriar === 'direto' ? 'Cria direto no Qase' : vq ? 'Escreve no Prumo e publica no Qase' : 'Salvo neste computador', () => { mem.editor = modoCriar === 'direto' ? { direto: true } : {}; void mostrar('testes'); }),
      item('su-nova', 'Nova suíte', modoCriar === 'direto' || (vq && !modoCriar) ? 'Cria no Qase' : 'Organiza os cenários do Prumo', async () => {
        if (modoCriar === 'direto') { F.novaSuite(e, esc); return; }
        const r = await api.repositorioLocal(e.id); F.formularioSuiteLocal(e, r.ok ? r.data.suites : []); }));
    botao.addEventListener('click', (ev) => { ev.stopPropagation(); lista.hidden = !lista.hidden; botao.setAttribute('aria-expanded', String(!lista.hidden)); if (!lista.hidden) lista.querySelector('button')?.focus(); });
    aoClicarFora('criar', (ev) => { if (!lista.hidden && !caixa.contains(ev.target)) fechar(); });
    caixa.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !lista.hidden) { fechar(); botao.focus(); } if (!lista.hidden && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) { ev.preventDefault(); const bs = [...lista.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement); bs[(i + (ev.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length]?.focus(); } });
    caixa.addEventListener('focusout', (ev) => { if (!lista.hidden && !caixa.contains(ev.relatedTarget)) fechar(); });
    caixa.append(botao, lista); return caixa;
  }
  async function repositorio(e, mem, corpo, vq) {
    if (mem.editor) { await telaEditor(e, mem, corpo); return; }
    if (!vq && e.manualAtivo !== false) memoriaDaTela('testes', e.id).totalCasosLocais = 1;
    await visaoGeral(e, mem, corpo);
  }

  // ======================= Cenário: ler como fluxo, escrever no lugar e publicar no Qase =======================
  // Valores de sistema do Qase (IDs do próprio Qase): o que o Prumo escreve aqui é o que o Qase aceita no caso.
  const QASE_SEVERIDADE = [[1, 'Bloqueadora'], [2, 'Crítica'], [3, 'Maior'], [4, 'Normal'], [5, 'Menor'], [6, 'Trivial']];
  const QASE_PRIORIDADE = [[1, 'Alta'], [2, 'Média'], [3, 'Baixa']];
  const QASE_STATUS = [[0, 'Ativo'], [1, 'Rascunho'], [2, 'Obsoleto']];
  const QASE_COMPORTAMENTO = [[1, 'Positivo'], [2, 'Negativo'], [3, 'Destrutivo']];
  const QASE_CAMADA = [[1, 'E2E'], [2, 'API'], [3, 'Unitário']];
  const QASE_TIPO = [[1, 'Funcional'], [2, 'Smoke'], [3, 'Regressão'], [4, 'Segurança'], [5, 'Usabilidade'], [6, 'Performance'], [7, 'Aceitação'], [8, 'Compatibilidade'], [9, 'Integração'], [10, 'Exploratório']];
  const rotuloQase = (lista, v) => (lista.find(([k]) => k === v) || [])[1] || null;
  const STATUS_QASE = { actual: 0, draft: 1, deprecated: 2 };
  const numQase = (v) => (v === null || v === undefined || v === '' ? undefined : typeof v === 'string' && v in STATUS_QASE ? STATUS_QASE[v] : Number.isFinite(Number(v)) ? Number(v) : undefined);
  /** Propriedades do caso, as mesmas do Qase (status, severidade, prioridade, tipo, camada, comportamento, instável), vindas do Qase ou do cenário do Prumo. */
  const propriedadesDe = (c, local) => (local ? { status: local.status, severidade: local.severidade, prioridade: local.prioridade, tipo: local.tipo, camada: local.camada, comportamento: local.comportamento, instavel: !!local.instavel }
    : { status: numQase(c.status), severidade: numQase(c.severity), prioridade: numQase(c.priority), tipo: numQase(c.type), camada: numQase(c.layer), comportamento: numQase(c.behavior), instavel: !!c.is_flaky });
  const valorProp = (lista, v) => (v === null || v === undefined || v === '' ? null : rotuloQase(lista, v));
  const PALAVRAS = ['Dado', 'Quando', 'Então', 'E', 'Mas'];
  const PALAVRA_INGLES = { Given: 'Dado', When: 'Quando', Then: 'Então', And: 'E', But: 'Mas', Dado: 'Dado', Quando: 'Quando', 'Então': 'Então', E: 'E', Mas: 'Mas' };
  /** Menu de três pontos: <details> que fecha ao escolher um item, ao clicar fora ou com Esc. Itens: [rótulo, ação, { desabilitado, motivo }]. */
  function menuTres(rotulo, itens, { id } = {}) {
    const lista = itens.filter(Boolean); if (!lista.length) return null;
    const d = h('details', { class: 'qs-menu rep-tres', id: id || null }, h('summary', { 'aria-label': tr(rotulo), title: tr(rotulo) }, '⋯'),
      h('div', { class: 'qs-menu-lista', role: 'menu' }, lista.map(([t, fn, o = {}]) => h('button', { type: 'button', role: 'menuitem', disabled: !!o.desabilitado, title: o.motivo ? tr(o.motivo) : null, onclick: (ev) => { ev.stopPropagation(); d.open = false; void fn(); } }, tr(t)))));
    const fora = (ev) => { if (!d.contains(ev.target)) d.open = false; };
    const painel = d.querySelector('.qs-menu-lista'); const fechar = () => { d.open = false; };
    d.addEventListener('toggle', () => {
      document.removeEventListener('click', fora, true); window.removeEventListener('scroll', fechar, true); window.removeEventListener('resize', fechar);
      if (!d.open) return;
      // Posição fixa calculada na abertura: o contêiner da árvore rola e cortava o menu.
      const a = d.querySelector('summary').getBoundingClientRect(); painel.style.position = 'fixed'; painel.style.left = 'auto'; painel.style.right = Math.max(8, document.documentElement.clientWidth - a.right) + 'px';
      const alto = painel.getBoundingClientRect().height; const topo = a.bottom + 4 + alto > window.innerHeight - 8 ? Math.max(8, a.top - 4 - alto) : a.bottom + 4; painel.style.top = topo + 'px';
      // Se algum ancestral (transform, filter) virar referência do "fixed", corrige o deslocamento medido.
      const real = painel.getBoundingClientRect(); const dx = real.right - (document.documentElement.clientWidth - parseFloat(painel.style.right)); const dy = real.top - topo;
      if (Math.abs(dy) > 1 || Math.abs(dx) > 1) { painel.style.top = (topo - dy) + 'px'; painel.style.right = (parseFloat(painel.style.right) + dx) + 'px'; }
      document.addEventListener('click', fora, true); window.addEventListener('scroll', fechar, true); window.addEventListener('resize', fechar);
      d.querySelector('[role=menuitem]:not(:disabled)')?.focus({ preventScroll: true });
    });
    // O menu mora dentro de linhas clicáveis: nem clique nem teclado dele pode abrir o item da linha.
    d.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Escape' && d.open) { ev.preventDefault(); d.open = false; d.querySelector('summary').focus(); } });
    d.addEventListener('click', (ev) => ev.stopPropagation()); return d;
  }
  const iconBtn = (nome, rotulo, fn, { id, gira, desabilitado } = {}) => { const b = h('button', { type: 'button', class: 'rep-ib' + (gira ? ' gira' : ''), id: id || null, title: tr(rotulo), 'aria-label': tr(rotulo), disabled: !!desabilitado }, DS.icone(nome)); if (fn) b.addEventListener('click', fn); return b; };

  /** Regras de qualidade do cenário. Cada uma diz de onde vem (ISTQB, Gherkin, Qase) e pode ser desligada em Configurar; o perfil muda conforme o cenário é manual ou automatizado. */
  const FONTE_QUALIDADE = 'Regras inspiradas nos atributos de caso de teste do ISTQB (título, propósito, pré e pós-condições, passos e resultado esperado, prioridade, rastreabilidade) e nas boas práticas do Gherkin/Cucumber (um comportamento por cenário; Dado, Quando, Então). Servem de guia: não bloqueiam salvar.';
  const REGRAS_QUALIDADE = [
    ['titulo', 'Título claro, com 3 palavras ou mais', 'ISTQB: o título descreve o comportamento verificado, não só a tela.', (d) => (d.titulo || '').trim().split(/\s+/).filter(Boolean).length >= 3],
    ['proposito', 'Propósito explicado', 'ISTQB: o objetivo do teste fica registrado para quem lê depois (PO, QA, dev).', (d) => (d.descricao || '').trim().length >= 10],
    ['pre', 'Pré-condições informadas', 'ISTQB: o que precisa estar pronto antes de executar.', (d) => (d.preCondicoes || '').trim().length > 0],
    ['passos', 'Entre 1 e 12 passos (um comportamento por cenário)', 'Gherkin/Cucumber: cenários curtos, com um único comportamento.', (d) => (d.passos || []).length >= 1 && (d.passos || []).length <= 12],
    ['esperado', 'O resultado é verificável', 'BDD: tem Dado, Quando e Então, nessa ordem. Passos clássicos: o último tem resultado esperado.', (d) => { const p = d.passos || []; if (p.length && p.every((x) => x.formato === 'bdd')) { const w = p.map((x) => x.palavra); return w.indexOf('Dado') >= 0 && w.indexOf('Dado') < w.indexOf('Quando') && w.indexOf('Quando') < w.lastIndexOf('Então'); } return p.length > 0 && !!p.at(-1).esperado; }],
    ['severidade', 'Severidade definida', 'ISTQB e Qase: severidade e prioridade orientam a triagem de falhas.', (d) => d.severidade !== undefined],
    ['tags', 'Tags para filtrar', 'Qase: tags permitem montar planos e filtros (smoke, regressão).', (d) => (d.tags || []).length > 0],
    ['rastro', 'Rastreável: ticket do Jira ou automação ligada', 'Rastreabilidade: o caso aponta para o requisito (Jira) ou para o código que o executa.', (d, c) => (c.jira || 0) > 0 || (c.auto || 0) > 0],
    ['automacao', 'Automatizado: teste do código ligado', 'Perfil automatizado: o caso precisa apontar para o teste que o executa.', (d, c) => (c.auto || 0) > 0, 'automatizado']
  ];
  function qualidadeDoCenario(d, { jira = 0, auto = 0, desligadas = [] } = {}) {
    const perfil = d.automacao === 'automatizado' ? 'automatizado' : 'manual';
    return REGRAS_QUALIDADE.filter(([id, , , , alvo]) => !desligadas.includes(id) && (!alvo || alvo === perfil)).map(([id, texto, porque, teste]) => ({ id, texto, porque, ok: !!teste(d, { jira, auto }) }));
  }
  const lerRegrasDesligadas = () => { try { return JSON.parse(localStorage.getItem('prumo.qualidade.desligadas') || '[]'); } catch { return []; } };
  const gravarRegrasDesligadas = (l) => { try { localStorage.setItem('prumo.qualidade.desligadas', JSON.stringify(l)); } catch { /* sem armazenamento: vale só nesta tela */ } };
  /** Bloco de qualidade com ⓘ (de onde vêm as regras), ⚙ (ligar e desligar regras) e a regra explicada ao passar o mouse. */
  function blocoDeQualidade(obter) {
    const raiz = h('div', { class: 'ed-f ed-qual', id: 'ed-qualidade' }); let config = false;
    const desenhar = () => {
      const desligadas = lerRegrasDesligadas(); const { dados, jira, auto } = obter(); const r = qualidadeDoCenario(dados, { jira, auto, desligadas }); const ok = r.filter((x) => x.ok).length;
      const perfil = dados.automacao === 'automatizado' ? 'automatizado' : 'manual';
      raiz.replaceChildren(h('div', { class: 'ed-qual-topo' }, h('b', {}, tr('Qualidade') + ' · ' + ok + '/' + r.length), DS.info(FONTE_QUALIDADE + ' Perfil atual: ' + perfil + '.', { rotulo: 'Sobre a qualidade do cenário' }), iconBtn('ajustes', config ? 'Fechar configuração' : 'Configurar as regras', () => { config = !config; desenhar(); }, { id: 'ed-qual-config' })),
        h('div', { class: 'ed-qual-barra' }, h('i', { 'data-n': String(r.length ? Math.round((ok / r.length) * 10) : 0) })),
        config ? h('div', { class: 'ed-qual-conf' }, REGRAS_QUALIDADE.filter(([, , , , alvo]) => !alvo || alvo === perfil).map(([id, texto, porque]) => h('label', { title: tr(porque) }, h('input', { type: 'checkbox', checked: !desligadas.includes(id), onchange: (ev) => { const l = lerRegrasDesligadas().filter((x) => x !== id); if (!ev.target.checked) l.push(id); gravarRegrasDesligadas(l); desenhar(); } }), tr(texto))))
          : h('ul', {}, r.map((x) => h('li', { 'data-ok': x.ok ? '1' : '', title: tr(x.porque) }, tr(x.texto)))));
    };
    raiz.atualizar = desenhar; desenhar(); return raiz;
  }
  /** Converte os passos do Qase: "Dado que…" volta a ser palavra + texto; só vira BDD quando TODOS começam com Dado/Quando/Então/E/Mas e nenhum tem resultado esperado; passo clássico nunca perde o resultado esperado. */
  function passosDoQase(steps) {
    const lista = Array.isArray(steps) ? steps : []; const todosBdd = lista.length > 0 && lista.every((p) => separarPalavra(p.action).palavra && !p.expected_result);
    return lista.map((p) => { const sp = todosBdd ? separarPalavra(p.action) : { palavra: null, texto: String(p.action || '') };
      return { acao: sp.texto, esperado: todosBdd ? '' : (p.expected_result || ''), dados: p.data || '', formato: todosBdd ? 'bdd' : 'normal', ...(todosBdd ? { palavra: sp.palavra } : {}) }; });
  }
  function separarPalavra(texto) { const m = /^(Dado|Quando|Então|Mas|E|Given|When|Then|And|But)\s+(.+)$/s.exec(String(texto || '').trim()); return m ? { palavra: PALAVRA_INGLES[m[1]], texto: m[2] } : { palavra: null, texto: String(texto || '') }; }

  /** Normaliza qualquer origem (Qase, local, código) para o que o painel mostra. */
  async function lerCenario(e, l) {
    const vq = vinc(e, 'qase');
    if (l.caso && vq) {
      const r = await api.servicoConsultar(e.id, 'qase', 'caso', {}, String(l.caso.id)); const c = r.ok ? r.data.dados : l.caso;
      return { erro: r.ok ? null : r.error, descricao: c.description, pre: c.preconditions, pos: c.postconditions, tags: (c.tags || []).map((t) => t.title || t),
        passos: passosDoQase(c.steps).map((p) => ({ palavra: p.palavra || null, texto: p.acao, dados: p.dados, esperado: p.esperado || '' })), jira: l.jira, props: propriedadesDe(c), suite: ((memoriaDaTela('testes', e.id).suites?.itens || []).find((x) => x.id === c.suite_id) || {}).title || null, automacao: l.execucao, criado: c.created_at || c.created, criadoPor: c.created_by || c.author || null, atualizado: c.updated_at || c.updated,
        meta: [rotuloQase(QASE_SEVERIDADE, c.severity), rotuloQase(QASE_PRIORIDADE, c.priority), rotuloQase(QASE_TIPO, c.type), rotuloQase(QASE_COMPORTAMENTO, c.behavior), rotuloQase(QASE_CAMADA, c.layer)].filter(Boolean) };
    }
    if (l.local) {
      const d = l.local.dados;
      return { descricao: d.descricao, pre: d.preCondicoes, pos: d.posCondicoes, tags: d.tags || [], jira: l.jira, requisito: l.local.requisito,
        passos: (d.passos || []).map((p) => ({ palavra: p.formato === 'bdd' ? p.palavra : null, texto: p.acao, dados: p.dados, esperado: p.formato === 'bdd' ? '' : p.esperado })), props: propriedadesDe(null, d), suite: l.local.suiteLocalId ? ((l.suiteTitulo) || null) : null, automacao: l.execucao, criado: l.local.criadaEm, criadoPor: l.local.criadoPor || null, atualizado: l.local.atualizadaEm,
        meta: [rotuloQase(QASE_SEVERIDADE, d.severidade), rotuloQase(QASE_PRIORIDADE, d.prioridade), rotuloQase(QASE_TIPO, d.tipo), rotuloQase(QASE_COMPORTAMENTO, d.comportamento), rotuloQase(QASE_CAMADA, d.camada)].filter(Boolean) };
    }
    return { descricao: '', passos: [], tags: l.tags, jira: [], meta: [], props: {}, automacao: 'codigo' };
  }

  /** O "fluxo" escrito: o que vem antes, os passos e o que fica depois. Código não aparece aqui: a automação é
   *  apresentada pelo nome no bloco de ligações e o código fica na aba IDE. */
  function fluxoDoCenario(e, l, dados, { editarLocal, editar }) {
    const raiz = h('div', { class: 'cp-fluxo' }); let ultima = 'n';
    // O cenário é lido como um manual: pré e pós-condição sempre visíveis, mesmo quando ainda não foram escritas.
    const ponta = (rotulo, texto) => h('div', { class: 'cp-st cp-b' }, h('span', { class: 'cp-k' }, tr(rotulo)), texto ? h('span', {}, texto) : h('span', { class: 'suave' }, tr('não informado')));
    raiz.append(ponta('Antes', dados.pre));
    dados.passos.forEach((p, i) => {
      const tipo = p.palavra === 'Dado' ? 'd' : p.palavra === 'Quando' ? 'w' : p.palavra === 'Então' ? 't' : p.palavra ? ultima : 'n'; if (p.palavra === 'Dado' || p.palavra === 'Quando' || p.palavra === 'Então') ultima = tipo;
      const detalhe = h('div', { class: 'cp-det', hidden: true, role: 'status' });
      const no = h('div', { class: 'cp-st', 'data-tipo': tipo, 'data-passo': String(i) });
      const cab = h('button', { type: 'button', class: 'cp-cab', 'aria-expanded': 'false' }, h('span', { class: 'cp-k' }, p.palavra ? tr(p.palavra) : tr('Passo') + ' ' + (i + 1)), h('span', { class: 'cp-t' }, p.texto), (p.esperado || p.dados || editarLocal) ? h('span', { class: 'cp-seta' }, h('span', { class: 'cp-caret' }, '▾')) : null);
      cab.addEventListener('click', async () => {
        const abrir = detalhe.hidden; detalhe.hidden = !abrir; cab.setAttribute('aria-expanded', String(abrir)); if (!abrir || detalhe.dataset.pronto) return; detalhe.dataset.pronto = '1';
        if (p.dados) detalhe.append(h('div', { class: 'cp-extra' }, h('span', {}, tr('Dados')), p.dados));
        if (p.esperado) detalhe.append(h('div', { class: 'cp-extra cp-esperado' }, h('span', {}, tr('Esperado')), p.esperado));
        if (editarLocal) {
          const esp = h('input', { class: 'cp-in', hidden: !!p.palavra, placeholder: tr('Resultado esperado deste passo'), value: p.esperado || '', maxlength: 2000, 'aria-label': tr('Resultado esperado') });
          const dad = h('input', { class: 'cp-in', placeholder: tr('Dados de teste'), value: p.dados || '', maxlength: 2000, 'aria-label': tr('Dados de teste') });
          const aviso = h('span', { class: 'ds-sub', role: 'status' });
          detalhe.append(h('div', { class: 'cp-edit' }, esp, dad, iconBtn('ok', 'Salvar este passo', async () => { aviso.textContent = '…'; const r = await editarLocal(i, { ...(p.palavra ? {} : { esperado: esp.value }), dados: dad.value }); if (!r.ok) { aviso.textContent = tr('Não foi possível salvar'); return; }
            const g = r.gravado || {}; if (g.dados !== undefined) dad.value = g.dados; if (g.esperado !== undefined && !p.palavra) esp.value = g.esperado;
            aviso.textContent = (g.dados !== undefined && g.dados !== dad.value) || /\[REDACTED\]/.test((g.dados || '') + (g.esperado || '')) ? tr('Salvo; trechos sensíveis (senha, token) foram mascarados.') : tr('Salvo'); }), aviso));
        }
      });
      no.append(cab, detalhe); raiz.append(no);
    });
    if (!dados.passos.length) raiz.append(h('p', { class: 'suave' }, tr('Nenhum passo escrito ainda. '), h('button', { type: 'button', class: 'ds-link', onclick: () => editar(l) }, tr('Escrever passos'))));
    raiz.append(ponta('Depois', dados.pos));
    return raiz;
  }

  /** Pontuação de qualidade do cenário aberto (as mesmas regras do editor). */
  function seloQualidade(l, dados) {
    if (!l.caso && !l.local) return null;
    const d = { titulo: l.titulo, descricao: dados.descricao, preCondicoes: dados.pre, posCondicoes: dados.pos, tags: dados.tags, severidade: dados.props?.severidade, automacao: l.execucao === 'automatizado' ? 'automatizado' : 'manual',
      passos: dados.passos.map((p) => ({ formato: p.palavra ? 'bdd' : 'normal', palavra: p.palavra, esperado: p.esperado, dados: p.dados })) };
    const r = qualidadeDoCenario(d, { jira: l.jira.length, auto: l.impl.length, desligadas: lerRegrasDesligadas() }); const ok = r.filter((x) => x.ok).length;
    return h('span', { class: 'cp-qual', title: r.filter((x) => !x.ok).map((x) => '• ' + tr(x.texto)).join('\n') || tr('Todas as regras atendidas'), 'data-nivel': ok === r.length ? 'alto' : ok >= r.length * 0.6 ? 'medio' : 'baixo' }, tr('Qualidade') + ' ' + ok + '/' + r.length);
  }
  /** Propriedades no mesmo desenho do Qase: rótulo pequeno em cima, valor embaixo. */
  function propriedadesDoCaso(l, dados) {
    const p = dados.props || {}; const exec = { manual: 'Manual', planejado: 'A automatizar', automatizado: 'Automatizado', codigo: 'Automatizado (código)' }[dados.automacao || l.execucao];
    const itens = [['Status', valorProp(QASE_STATUS, p.status)], ['Suíte', dados.suite], ['Severidade', valorProp(QASE_SEVERIDADE, p.severidade)], ['Prioridade', valorProp(QASE_PRIORIDADE, p.prioridade)],
      ['Tipo', valorProp(QASE_TIPO, p.tipo)], ['Camada', valorProp(QASE_CAMADA, p.camada)], ['Comportamento', valorProp(QASE_COMPORTAMENTO, p.comportamento)], ['Instável', p.instavel ? 'Sim' : null], ['Automação', exec],
      ['Tags', dados.tags.length ? dados.tags.map((t) => '@' + t).join(' ') : null], ['Criado por', dados.criadoPor || null], ['Criado', dados.criado ? hora(dados.criado) : null], ['Atualizado', dados.atualizado ? hora(dados.atualizado) : null]];
    return h('dl', { class: 'cp-props' }, itens.filter(([, v]) => v).map(([k, v]) => h('div', {}, h('dt', {}, tr(k)), h('dd', { 'data-prop': k.toLowerCase() }, tr(String(v))))));
  }
  /** Referência do caso (do Qase ou do Prumo) como o mapa de vínculos a guarda. */
  function refDoCaso(e, l) {
    const vq = vinc(e, 'qase');
    return l.caso ? { tipo: 'qase', id: String(l.caso.id), vinculoId: vq.id, origem: vq.recurso.chave } : { tipo: 'caso-local', id: l.local.id, origem: 'prumo' };
  }
  /** Busca no que o projeto já conhece (Jira, defeitos Qase, tickets do Prumo, issues GitHub) e vincula ao caso. */
  function buscadorDoCaso(e, { ligar, ligados }) {
    const vj = vinc(e, 'jira'), vq = vinc(e, 'qase'), vg = vinc(e, 'github');
    const fontes = [vj && ['jira', tr('Ticket do Jira')], vq && ['defeito', tr('Defeito do Qase')], e.manualAtivo !== false && ['local', tr('Ticket do Prumo')], vg && ['issue', tr('Issue do GitHub')]].filter(Boolean);
    if (!fontes.length) return null;
    const fonte = h('select', { class: 'cp-in cp-in-curto', 'aria-label': tr('Onde buscar o ticket') }, fontes.map(([v, t]) => h('option', { value: v }, t)));
    const busca = h('input', { type: 'search', class: 'cp-in cp-in-curto', maxlength: 100, autocomplete: 'off', 'aria-label': tr('Buscar ticket, defeito ou issue'), placeholder: tr('Buscar…') });
    const achados = h('select', { class: 'cp-in cp-in-curto', 'aria-label': tr('Resultados da busca') });
    const aviso = h('span', { class: 'ds-sub', role: 'status', 'aria-live': 'polite' });
    const cache = {}; let atuais = []; let seq = 0;
    const jaLigado = (ref) => ligados.some((x) => x.tipo === ref.tipo && String(x.id) === String(ref.id));
    const carregadores = {
      defeito: async () => { const r = await api.servicoConsultar(e.id, 'qase', 'defeitos', { offset: 0, limite: 100 }); return (r.ok ? r.data.dados || [] : []).map((d) => ({ id: String(d.id), rotulo: vq.recurso.chave + '-' + d.id + ' · ' + (d.title || ''), ref: { tipo: 'qase-defeito', id: String(d.id), vinculoId: vq.id, origem: vq.recurso.chave } })); },
      local: async () => { const r = await api.propostas(e.id); return (r.ok ? r.data : []).filter((p) => p.tipo === 'bug' && p.estado !== 'DESCARTADA' && !p.remoto).map((p) => ({ id: p.id, rotulo: p.titulo, ref: { tipo: 'ticket-local', id: p.id, origem: 'prumo' } })); },
      issue: async () => { const r = await api.servicoConsultar(e.id, 'github', 'issues', { offset: 0, limite: 100 }); return (r.ok ? r.data.dados || [] : []).map((i) => ({ id: String(i.numero), rotulo: '#' + i.numero + ' · ' + (i.titulo || ''), ref: { tipo: 'github-issue', id: String(i.numero), vinculoId: vg.id, origem: vg.recurso.chave } })); }
    };
    async function carregar() {
      const t = fonte.value; const marca = ++seq; busca.placeholder = t === 'jira' ? vj.recurso.chave + '-123 ou texto' : tr('Buscar…'); aviso.textContent = tr('Buscando…');
      let itens = [];
      if (t === 'jira') {
        const termo = busca.value.trim();
        const r = await api.servicoConsultar(e.id, 'jira', 'tickets', { limite: 20 }, undefined, termo ? { q: termo } : {});
        if (marca !== seq) return;
        if (!r.ok) { atuais = []; achados.replaceChildren(h('option', { value: '' }, tr('Sem resultados'))); achados.disabled = true; aviso.textContent = tr('O Jira não respondeu: ') + textoErro(r.error); return; }
        itens = (r.data.dados || []).map((i) => ({ id: i.key, rotulo: i.key + ' · ' + ((i.fields && i.fields.summary) || ''), ref: { tipo: 'jira', id: i.key, vinculoId: vj.id, origem: vj.recurso.instancia } }));
      } else {
        if (!cache[t]) cache[t] = await carregadores[t]();
        if (marca !== seq) return;
        const q = paraBusca(busca.value).trim(); itens = cache[t].filter((x) => !q || paraBusca(x.rotulo).includes(q));
      }
      atuais = itens.filter((x) => !jaLigado(x.ref)).slice(0, 50);
      achados.replaceChildren(...(atuais.length ? atuais.map((x) => h('option', { value: x.id }, x.rotulo)) : [h('option', { value: '' }, tr('Nenhum resultado'))]));
      achados.disabled = !atuais.length; aviso.textContent = atuais.length ? '' : (t === 'jira' ? tr('Nenhum ticket encontrado no Jira.') : tr('Nenhum resultado.'));
    }
    const adicionar = async () => {
      const x = atuais.find((y) => y.id === achados.value); if (!x) { aviso.textContent = tr('Escolha um resultado.'); achados.focus(); return; }
      aviso.textContent = tr('Vinculando…'); const ok = await ligar(x.ref, tr('Vinculado ao caso no repositório')); if (!ok) aviso.textContent = tr('Não foi possível vincular.');
    };
    let espera = 0; busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(() => void carregar(), 300); });
    busca.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); void adicionar(); } });
    fonte.addEventListener('change', () => { busca.value = ''; void carregar(); });
    void carregar();
    return h('div', { class: 'cp-busca' }, h('div', { class: 'cp-lig-add' }, fonte, busca), h('div', { class: 'cp-lig-add' }, achados, iconBtn('mais', 'Vincular', adicionar)), aviso);
  }
  /** Tickets, automação e resultado: tudo ligável e removível no próprio caso. */
  function ligacoesDoCenario(e, l, { selo, aoMudar, capacidades = [], features = [] }) {
    const vj = vinc(e, 'jira'); const podeLigar = !!(l.caso || l.local); const tipo = l.caso ? 'qase' : 'caso-local'; const idCaso = l.caso ? String(l.caso.id) : l.local?.id;
    const declaradas = podeLigar ? relacoesDe(e, [tipo], idCaso).map((rel) => ({ rel, ref: outroLado(rel, [tipo], idCaso) })) : [];
    const deTicket = declaradas.filter((d) => ['jira', 'jira-bug', 'qase-defeito', 'ticket-local', 'github-issue'].includes(d.ref.tipo));
    const autoDecl = declaradas.filter((d) => d.ref.tipo === 'automacao');
    const aviso = h('span', { class: 'ds-sub', role: 'status', 'aria-live': 'polite' });
    const ligar = async (para, justificativa) => { const r = await api.espacoAssociar(e.id, { de: refDoCaso(e, l), para, justificativa }); if (!r.ok && !String(r.error || '').includes('TRACE_DUPLICATE')) { aviso.textContent = r.error; return false; } await atualizarEspaco(e); aoMudar(); return true; };
    const desligar = async ({ rel }) => { const r = await api.espacoAssociar(e.id, { de: rel.de, para: rel.para, justificativa: rel.justificativa || 'vínculo' }, true); if (!r.ok) { aviso.textContent = r.error; return; } if (r.data?.canceled) return; await atualizarEspaco(e); aoMudar(); };
    const x = (d) => iconBtn('fechar', 'Remover vínculo', () => desligar(d));
    const rotulos = new Map();
    const rotuloDe = (ref) => ref.tipo === 'jira' || ref.tipo === 'jira-bug' ? ref.id : ref.tipo === 'qase-defeito' ? tr('Defeito Qase {id}', { id: ref.id }) : ref.tipo === 'ticket-local' ? (rotulos.get(ref.id) || tr('Ticket do Prumo · {id}', { id: ref.id.slice(0, 8) })) : ref.tipo === 'github-issue' ? tr('Issue GitHub #{id}', { id: ref.id }) : ref.id;
    const listaTickets = h('span', { class: 'cp-lig-v' });
    function desenharTickets() {
      const vistos = new Set(deTicket.map((d) => d.ref.tipo + ':' + d.ref.id));
      const anotados = (l.jira || []).filter((k) => !vistos.has('jira:' + k)).map((k) => ({ ref: { tipo: 'jira', id: k, vinculoId: vj?.id }, rel: null }));
      const todos = [...deTicket, ...anotados];
      listaTickets.replaceChildren(...(todos.length ? todos.map((d) => h('span', { class: 'cp-lig-tag' },
        d.ref.tipo === 'jira' || d.ref.tipo === 'jira-bug' ? F.noRef(e, d.ref, d.ref.id) : h('span', { class: 'ds-chip', 'data-tom': 'info' }, rotuloDe(d.ref)), d.rel ? x(d) : null)) : [h('span', { class: 'suave' }, tr('nenhum ticket'))]));
    }
    desenharTickets();
    if (podeLigar) void api.propostas(e.id).then((r) => { if (!r.ok) return; for (const p of r.data) if (p.tipo === 'bug') rotulos.set(p.id, p.titulo); desenharTickets(); });
    const buscador = podeLigar ? buscadorDoCaso(e, { ligar, ligados: declaradas.map((d) => d.ref) }) : null;
    const opcoes = [...capacidades.map((c) => [c, tr('Automação') + ' · ' + c]), ...features.flatMap((ft) => ft.testes.map((t) => [ft.arquivo + ':' + t.linha, ft.nome + ' · ' + t.titulo]))].filter(([v]) => !autoDecl.some((d) => d.ref.id === v) && !l.impl.some((t) => t.arquivo + ':' + t.linha === v));
    const seletor = h('select', { class: 'cp-in cp-in-curto', 'aria-label': tr('Automação ou feature') }, h('option', { value: '' }, tr('Vincular automação…')), opcoes.map(([v, t]) => h('option', { value: v }, t)));
    seletor.addEventListener('change', () => { if (seletor.value) void ligar({ tipo: 'automacao', id: seletor.value, origem: 'qa.project.json' }, 'Automação vinculada ao caso, no repositório'); });
    const item = (icone, rotulo, conteudo) => h('div', { class: 'cp-lig-i' }, h('span', { class: 'cp-lig-ic' }, DS.icone(icone)), h('div', {}, h('b', {}, tr(rotulo)), h('div', { class: 'cp-lig-v' }, conteudo)));
    // Automação pelo nome do cenário/feature, nunca pelo caminho do arquivo: o código fica na aba IDE.
    const automacoes = [
      ...l.impl.map((t) => ({ chave: t.arquivo + ':' + t.linha, rotulo: rotuloDaAutomacao(t, features), remover: null })),
      ...autoDecl.filter((d) => !l.impl.some((t) => t.arquivo + ':' + t.linha === d.ref.id)).map((d) => ({ chave: String(d.ref.id), rotulo: rotuloDaAutomacaoDeclarada(String(d.ref.id), features), remover: d }))
    ];
    const capability = autoDecl.map((d) => String(d.ref.id)).find((id) => !id.includes(':'))?.split('#')[0] || null;
    const podeRodar = !!capability && capacidades.includes(capability);
    const temAutomacao = automacoes.length > 0;
    // Automatizado quando há automação ligada; caso contrário, o que o cenário declara (Manual ou A automatizar).
    const chipExecucao = temAutomacao || l.execucao === 'automatizado' ? h('span', { class: 'ds-chip', 'data-tom': 'ok', id: 'caso-marca-execucao' }, tr('Automatizado'))
      : l.execucao === 'planejado' ? h('span', { class: 'ds-chip', id: 'caso-marca-execucao' }, tr('A automatizar'))
        : h('span', { class: 'ds-chip', id: 'caso-marca-execucao' }, tr('Manual'));
    const acaoDeExecucao = podeRodar ? DS.acao('Rodar', () => rodarAutomacao(e, l), { id: 'caso-painel-rodar', primaria: true, icone: 'play' })
      : temAutomacao ? DS.acao('Rodar', () => undefined, { id: 'caso-painel-rodar', icone: 'play', desabilitado: true, titulo: tr('A automação ligada é um teste do código. Declare a capability no qa.project.json para rodar pelo Prumo.') })
        : podeLigar ? DS.acao('Executar manualmente', () => executarManual(e, l), { id: 'caso-painel-manual', icone: 'play' }) : null;
    const comoExecutar = podeRodar ? tr('Como executar: clique em Rodar. A automação {c} roda este cenário e o resultado volta para a run.', { c: capability })
      : temAutomacao ? tr('Como executar: a automação está ligada a um teste do código; declare a capability no qa.project.json para rodar pelo Prumo ou abra a IDE.')
        : tr('Como executar: clique em Executar manualmente, siga os passos desta tela e registre o resultado na run.');
    return h('div', { class: 'cp-ligacoes' },
      item('arquivo', 'Tickets', [listaTickets, buscador]),
      item('codigo', 'Automação', [...automacoes.map((a) => h('span', { class: 'cp-lig-tag' }, h('span', { class: 'ds-chip', 'data-tom': 'info' }, a.rotulo), a.remover ? x(a.remover) : null)),
        chipExecucao, acaoDeExecucao, podeLigar && opcoes.length ? seletor : null,
        h('p', { class: 'ds-sub', id: 'caso-como-executar' }, comoExecutar)]),
      item('relogio', 'Último resultado', l.res ? selo(l.res.status) : h('span', { class: 'suave' }, tr('ainda não executado'))), aviso);
  }
  /** Nome legível de uma automação lida do código: a feature (ou o grupo) e o cenário, sem caminho de arquivo. */
  function rotuloDaAutomacao(t, features) {
    const feature = t.feature || features.find((f) => f.arquivo === t.arquivo)?.nome || null;
    return feature ? tr('{f} · {t}', { f: feature, t: t.titulo }) : t.titulo;
  }
  /** Vínculo declarado: capability, capability#cenário ou arquivo:linha — sempre apresentado pelo nome do cenário. */
  function rotuloDaAutomacaoDeclarada(id, features) {
    if (!String(id).includes(':')) { const [capability, cenario] = String(id).split('#'); return cenario ? tr('Automação {c} · {s}', { c: capability, s: cenario }) : tr('Automação {c}', { c: capability }); }
    const corte = String(id).indexOf(':'); const arquivo = String(id).slice(0, corte); const linha = String(id).slice(corte + 1);
    const feature = features.find((f) => f.arquivo === arquivo); const teste = feature?.testes.find((t) => String(t.linha) === linha);
    return teste && feature ? tr('{f} · {t}', { f: feature.nome, t: teste.titulo }) : tr('Teste do código');
  }
  /** Prepara uma run de um caso só — o mesmo caminho que o Prumo usa para executar automações — e devolve o id. */
  async function runDeUmCaso(e, l) {
    const fonte = await F.casosDoRepositorio(e);
    const item = fonte?.itens?.find((x) => (l.caso && !x.casoLocalId && Number(x.casoId) === Number(l.caso.id)) || (l.local && x.casoLocalId === l.local.id));
    if (!item) return { erro: tr('Este cenário não está na lista do repositório. Atualize a consulta e tente de novo.') };
    const run = await chamar(() => api.runPreparar({ espacoId: e.id, titulo: tr('Verificação · {t}', { t: String(l.titulo).slice(0, 200) }), ambiente: 'teste', casos: [F.casoParaRun(item)] }));
    return run ? { run } : { erro: tr('Não foi possível preparar a run para este cenário.') };
  }
  /** Executa a capability ligada ao cenário e devolve o resultado para a run dele. */
  async function rodarAutomacao(e, l) {
    const { run, erro } = await runDeUmCaso(e, l); if (!run) { avisar(erro, true); return; }
    const x = await chamar(() => api.runExecutar(run.id)); if (!x) return;
    const feitas = x.executadas || [];
    avisar(feitas.length ? tr('Automação executada: {r}. O resultado está na run.', { r: feitas.map((z) => z.capability + ' = ' + z.status).join(', ') }) : tr('Nenhuma automação rodou: o cenário está sem capability ligada.'), !feitas.length);
    delete memoriaDaTela('testes', e.id).runsLocais;
    F.abrirRunLocal(e, run.id);
  }
  /** Cenário só manual: abre a run dele para seguir os passos e registrar o resultado. */
  async function executarManual(e, l) {
    const { run, erro } = await runDeUmCaso(e, l); if (!run) { avisar(erro, true); return; }
    avisar(tr('Run preparada com este cenário. Siga os passos e registre o resultado.'));
    delete memoriaDaTela('testes', e.id).runsLocais;
    F.abrirRunLocal(e, run.id);
  }

  /** Painel do cenário ao lado da lista: leitura rápida; o resto abre por ícone. */
  async function painelDoCaso(e, l, { aoFechar, situacao, selo, publicar, editar, remover, aoMudar, escrita }) {
    const raiz = h('aside', { class: 'cp', id: 'caso-painel', 'data-chave': l.chave }, DS.carregando('Carregando o cenário…'));
    const dados = await lerCenario(e, l); const vq = vinc(e, 'qase'); const s = situacao(l);
    const aut = await api.espacoAutomacoes(e.id); const capacidades = (aut.ok && aut.data.capacidades) || []; const features = memoriaDaTela('testes', e.id).catalogo?.catalogo?.features || [];
    const sincronia = l.caso ? (l.espelho ? 'Igual ao Qase #' + l.caso.id : 'Do Qase #' + l.caso.id) : l.local ? (vq ? (l.publicado ? 'No Qase #' + l.publicado : 'Só no Prumo, ainda não está no Qase') : 'Só no Prumo') : 'Só no código';
    const editarLocal = l.local ? async (i, campos) => { const d = { ...l.local.dados, passos: l.local.dados.passos.map((p, k) => (k === i ? { ...p, ...campos } : p)) };
      const r = await api.casoLocalSalvar({ espacoId: e.id, id: l.local.id, dados: d, suiteLocalId: l.local.suiteLocalId }); if (r.ok) { l.local.dados = r.data.dados; const gravado = r.data.dados.passos[i] || {}; Object.assign(dados.passos[i], { esperado: gravado.esperado ?? campos.esperado, dados: gravado.dados ?? campos.dados }); } return r.ok ? { ok: true, gravado: r.data.dados.passos[i] } : { ok: false }; } : null;
    raiz.replaceChildren(
      h('div', { class: 'cp-topo' }, h('button', { type: 'button', class: 'cp-voltar', onclick: aoFechar }, '← ' + tr('Lista')), h('span', { class: 'cp-sync' }, h('i', { class: 'cp-dot', 'data-ok': l.caso ? '1' : '' }), tr(sincronia)),
        h('div', { class: 'cp-acoes' }, l.caso || l.local ? iconBtn('editar', 'Editar', () => editar(l), { id: 'caso-painel-editar' }) : null,
          l.impl.length ? iconBtn('codigo', 'Abrir no código', () => abrirNoCodigo(e, l.impl[0].arquivo, l.impl[0].linha), { id: 'caso-painel-codigo' }) : null,
          vq && l.local && !l.publicado ? iconBtn('subir', escrita ? 'Publicar no Qase' : 'Habilite a escrita no Qase em Projetos', () => publicar([l]), { id: 'caso-painel-publicar', desabilitado: !escrita }) : null,
          l.caso || (l.local && !l.local.legado) ? iconBtn('lixeira', l.caso ? (escrita ? 'Arquivar no Qase (obsoleto)' : 'Habilite a escrita no Qase em Projetos') : 'Remover do Prumo', () => remover(l), { id: 'caso-painel-remover', desabilitado: !!l.caso && !escrita }) : null,
          iconBtn('fechar', 'Fechar painel', aoFechar))),
      h('h2', { class: 'cp-titulo' }, l.titulo),
      h('div', { class: 'cp-meta' }, ...l.ids.map((x) => h('b', {}, x)), tr(s.t), seloQualidade(l, dados)),
      propriedadesDoCaso(l, dados),
      dados.erro ? DS.alerta(tr('Não foi possível ler todos os dados no Qase: ') + dados.erro, 'aviso') : null,
      dados.descricao || dados.requisito ? h('p', { class: 'cp-texto' }, dados.descricao || '', dados.requisito ? h('span', { class: 'ds-sub' }, ' ' + tr('Requisito: ') + dados.requisito) : null) : null,
      fluxoDoCenario(e, l, dados, { editarLocal, editar }),
      ligacoesDoCenario(e, l, { selo, aoMudar, capacidades, features }));
    return raiz;
  }

  /** Editor no próprio lugar: o cenário é escrito como se lê (palavra + frase), sem formulário em janela. */
  async function editorDoCenario(e, existente, { suites, aut, cat, perm, aoSair, publicar, qase = null, suiteInicial = null, ticketInicial = null, tituloInicial = '', descricaoInicial = '' }) {
    const vq = vinc(e, 'qase'); const vj = vinc(e, 'jira'); const d = existente?.dados || {};
    const titulo = h('input', { class: 'ed-titulo', id: 'ed-titulo', placeholder: tr('Nome do cenário'), maxlength: 255, value: existente?.titulo || tituloInicial, 'aria-label': tr('Título') });
    const desc = h('textarea', { class: 'ed-area', id: 'ed-descricao', rows: 2, maxlength: 8000, placeholder: tr('Para que serve este cenário?'), 'aria-label': tr('Propósito') }, d.descricao || descricaoInicial);
    const pre = h('textarea', { class: 'ed-area', id: 'ed-pre', rows: 1, maxlength: 4000, placeholder: tr('O que precisa estar pronto'), 'aria-label': tr('Antes') }, d.preCondicoes || '');
    const pos = h('textarea', { class: 'ed-area', id: 'ed-pos', rows: 1, maxlength: 4000, placeholder: tr('O que deve ficar para trás'), 'aria-label': tr('Depois') }, d.posCondicoes || '');
    let bdd = !(d.passos || []).some((p) => p.formato !== 'bdd') || !(d.passos || []).length;
    const lista = h('div', { class: 'ed-passos', id: 'ed-passos' }); const saida = h('div', { id: 'ed-saida', role: 'status', 'aria-live': 'polite' });
    const proximaPalavra = (ant) => ({ Dado: 'Quando', Quando: 'Então', 'Então': 'E', E: 'E', Mas: 'E' })[ant] || 'Dado';
    function passo(p = {}, depoisDe = null) {
      const linha = h('div', { class: 'ed-passo' }); const texto = h('input', { class: 'passo-acao', maxlength: 2000, value: p.acao || '', placeholder: tr('Descreva o passo'), 'aria-label': tr('Passo') });
      const palavra = h('button', { type: 'button', class: 'ed-kw passo-palavra', 'data-p': p.palavra || 'Dado', title: tr('Trocar a palavra'), 'aria-label': tr('Palavra do passo: {p}. Ativar para trocar', { p: tr(p.palavra || 'Dado') }) }, tr(p.palavra || 'Dado'));
      const esp = h('input', { class: 'passo-esperado', maxlength: 2000, value: p.esperado || '', placeholder: tr('Resultado esperado'), 'aria-label': tr('Resultado esperado') });
      const dad = h('input', { class: 'passo-dados', maxlength: 2000, value: p.dados || '', placeholder: tr('Dados de teste'), 'aria-label': tr('Dados de teste') });
      const extra = h('div', { class: 'ed-extra' }, dad, esp);
      const alinhar = () => { palavra.hidden = !bdd; esp.hidden = bdd; extra.hidden = !(bdd ? dad.value : (dad.value || esp.value || extra.dataset.aberto)); };
      palavra.addEventListener('click', () => { const k = PALAVRAS[(PALAVRAS.indexOf(palavra.dataset.p) + 1) % PALAVRAS.length]; palavra.dataset.p = k; palavra.textContent = tr(k); palavra.setAttribute('aria-label', tr('Palavra do passo: {p}. Ativar para trocar', { p: tr(k) })); });
      texto.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); const n = passo({ palavra: proximaPalavra(palavra.dataset.p) }, linha); n.querySelector('.passo-acao').focus(); } if (ev.key === 'Backspace' && !texto.value && lista.children.length > 1) { ev.preventDefault(); (linha.previousElementSibling || linha.nextElementSibling)?.querySelector('.passo-acao')?.focus(); linha.remove(); } });
      linha.alinhar = alinhar;
      linha.append(h('span', { class: 'ed-bola' }), palavra, texto, iconBtn('mais', 'Dados de teste e resultado esperado', () => { extra.dataset.aberto = extra.dataset.aberto ? '' : '1'; extra.hidden = !extra.dataset.aberto && !(dad.value || (!bdd && esp.value)); if (extra.dataset.aberto) { extra.hidden = false; dad.focus(); } }), iconBtn('fechar', 'Remover passo', () => linha.remove()), extra);
      if (depoisDe) depoisDe.after(linha); else lista.append(linha); alinhar(); return linha;
    }
    for (const p of (d.passos?.length ? d.passos : [{ palavra: 'Dado' }])) passo(p);
    const modo = h('div', { class: 'ed-modo', role: 'group', 'aria-label': tr('Formato dos passos') }, [[true, 'BDD'], [false, 'Passos e resultado']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(bdd === v), onclick: (ev) => { bdd = v; for (const b of modo.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); for (const l of lista.children) l.alinhar();
        const perde = bdd && [...lista.children].some((l) => l.querySelector('.passo-esperado').value.trim()); saida.replaceChildren(perde ? DS.alerta(tr('No formato BDD o resultado esperado de cada passo não é usado: ele volta se você retornar a Passos e resultado, mas não é salvo enquanto estiver em BDD.'), 'aviso') : ''); } }, tr(t))));
    /** Grupo de opções de escolha única (clicar de novo desmarca): valores do próprio Qase. */
    const escolha = (id, lista0, v, rot) => { let atual = v; const no = h('div', { class: 'ed-chips', id, role: 'group', 'aria-label': tr(rot) });
      const pintar = () => { for (const b of no.children) b.setAttribute('aria-pressed', String(String(atual) === b.dataset.v)); };
      for (const [k, t] of lista0) no.append(h('button', { type: 'button', class: 'ed-chip', 'data-v': String(k), onclick: () => { atual = String(atual) === String(k) ? undefined : k; pintar(); } }, tr(t)));
      pintar(); no.valor = () => atual; return no; };
    const opt = (lista0, v, vazio) => [h('option', { value: '' }, vazio), ...lista0.map(([k, t]) => h('option', { value: String(k), selected: v === k }, tr(t)))];
    const suite = h('select', { id: 'ed-suite', 'aria-label': tr('Suíte') }, h('option', { value: '' }, tr('Sem suíte')), suites.map((s) => h('option', { value: s.id, selected: s.id === (existente?.suiteLocalId ?? suiteInicial) }, s.titulo)));
    const jira = vj ? h('input', { id: 'ed-jira', maxlength: 40, placeholder: vj.recurso.chave + '-123', value: ticketInicial || '', 'aria-label': tr('Ticket do Jira') }) : null;
    const opcoesAuto = [...(aut || []).map((x) => [x, tr('Automação') + ' · ' + x]), ...(cat || []).flatMap((f) => f.testes.map((t) => [f.arquivo + ':' + t.linha, f.nome + ' · ' + t.titulo]))];
    const auto = h('select', { id: 'ed-auto', 'aria-label': tr('Automação ou feature') }, h('option', { value: '' }, tr('Nenhuma')), opcoesAuto.map(([v, t]) => h('option', { value: v }, t)));
    const tags = h('input', { id: 'ed-tags', maxlength: 400, value: (d.tags || []).join(', '), placeholder: '@regressao, @pedidos', 'aria-label': tr('Tags') });
    const exec = escolha('ed-exec', [['manual', 'Manual'], ['a-automatizar', 'A automatizar'], ['automatizado', 'Automatizado']], d.automacao || 'manual', 'Execução');
    const seletor = (id, lista0, v, rot) => { const no = h('select', { id, 'aria-label': tr(rot) }, h('option', { value: '' }, tr(rot)), lista0.map(([k, t]) => h('option', { value: String(k), selected: v === k }, tr(t)))); no.valor = () => (no.value === '' ? undefined : Number(no.value)); return no; };
    const sev = seletor('ed-sev', QASE_SEVERIDADE, d.severidade, 'Severidade'), pri = seletor('ed-pri', QASE_PRIORIDADE, d.prioridade, 'Prioridade'), sta = seletor('ed-status', QASE_STATUS, d.status, 'Status'), comp = seletor('ed-comp', QASE_COMPORTAMENTO, d.comportamento, 'Comportamento'), cam = seletor('ed-cam', QASE_CAMADA, d.camada, 'Camada'), tip = seletor('ed-tipo', QASE_TIPO, d.tipo, 'Tipo');
    const instavelCx = h('input', { type: 'checkbox', id: 'ed-instavel', checked: !!d.instavel }); const instavel = h('label', { class: 'ed-check' }, instavelCx, tr('Teste instável (flaky)')); instavel.valor = () => instavelCx.checked;
    const campo = (rot, no) => h('div', { class: 'ed-f' }, h('b', {}, tr(rot)), no);
    const num = (no) => (no.valor() === undefined ? undefined : Number(no.valor()));
    const coletar = () => {
      const passos = [...lista.children].map((l) => { const b = bdd; const palavra = l.querySelector('.passo-palavra').dataset.p;
        return { acao: l.querySelector('.passo-acao').value, esperado: b ? '' : l.querySelector('.passo-esperado').value, dados: l.querySelector('.passo-dados').value, formato: b ? 'bdd' : 'normal', ...(b ? { palavra } : {}) }; }).filter((p) => p.acao.trim());
      const dados = { titulo: titulo.value.trim(), descricao: desc.value, preCondicoes: pre.value, posCondicoes: pos.value, passos, automacao: exec.valor() || 'manual',
        tags: tags.value.split(',').map((t) => t.trim().replace(/^@/, '').replace(/\s+/g, '-')).filter(Boolean) };
      for (const [k, no] of [['severidade', sev], ['prioridade', pri], ['status', sta], ['comportamento', comp], ['camada', cam], ['tipo', tip]]) { const v = num(no); if (v !== undefined) dados[k] = v; }
      if (instavel.valor()) dados.instavel = true;
      return dados;
    };
    async function criarNoQase() {
      saida.replaceChildren(); const dados = coletar(); if (dados.titulo.length < 3) { saida.replaceChildren(DS.alerta(tr('Informe um título com pelo menos 3 caracteres.'), 'aviso')); return; }
      const p = corpoParaQase(dados); if (suite.value) p.suiteId = Number(suite.value); const chave = jira?.value.trim().toUpperCase(); if (chave && vj && chave.startsWith(vj.recurso.chave + '-')) p.ticket = chave;
      const r = await executarOperacao(e, 'qase.criar_caso', p);
      if (r?.estado === 'CONFIRMADA') { const mm = memoriaDaTela('testes', e.id); delete mm.casos; delete mm.suites; avisar(tr('Caso criado e confirmado no Qase.')); aoSair(); } else if (r) saida.replaceChildren(/DUPLICATE/.test(JSON.stringify(r)) ? DS.alerta(tr('Já existe um caso com este título nessa suíte do Qase; mude o título.'), 'aviso') : painelResultado(r));
    }
    async function salvarNoQase() {
      if (qase.novo) { await criarNoQase(); return; }
      saida.replaceChildren(); const dados = coletar(); if (dados.titulo.length < 3) { saida.replaceChildren(DS.alerta(tr('Informe um título com pelo menos 3 caracteres.'), 'aviso')); return; }
      const antes = qase.original; const p = { casoId: Number(qase.id) };
      const campos = { titulo: 'titulo', descricao: 'descricao', preCondicoes: 'preCondicoes', posCondicoes: 'posCondicoes', severidade: 'severidade', prioridade: 'prioridade', status: 'status', tipo: 'tipo', comportamento: 'comportamento', camada: 'camada', automacao: 'automacao' };
      for (const [k, v] of Object.entries(campos)) if (dados[v] !== undefined && JSON.stringify(dados[v]) !== JSON.stringify(antes[v])) p[k] = dados[v];
      if (JSON.stringify(dados.tags) !== JSON.stringify(antes.tags || [])) p.tags = dados.tags;
      if (JSON.stringify(dados.passos) !== JSON.stringify(antes.passos || [])) p.passos = dados.passos;
      if (!!dados.instavel !== !!antes.instavel) p.instavel = !!dados.instavel;
      if (Object.keys(p).length === 1) { saida.replaceChildren(DS.alerta(tr('Nenhuma alteração para salvar.'), 'aviso')); return; }
      const r = await executarOperacao(e, 'qase.editar_caso', p);
      if (r?.estado === 'CONFIRMADA') { delete memoriaDaTela('testes', e.id).casos; avisar(tr('Caso atualizado no Qase.')); aoSair(); } else if (r) saida.replaceChildren(painelResultado(r));
    }
    /** Confere os limites antes de enviar e diz qual campo está errado. */
    const problemaNosDados = (dados) => {
      if (dados.titulo.length < 3) return tr('Informe um título com pelo menos 3 caracteres.');
      if (dados.tags.length > 10) return tr('Use no máximo 10 tags.');
      const ruim = dados.tags.find((t) => !/^[A-Za-z0-9_.-]{1,40}$/.test(t)); if (ruim) return tr('A tag "{t}" não é válida: use letras sem acento, números, ponto, hífen ou sublinhado (até 40 caracteres).', { t: ruim });
      if (dados.passos.length > 50) return tr('Use no máximo 50 passos.');
      return null;
    };
    let ocupado = false; let sujo = false; let armado = false; let idSalvo = existente?.id;
    const protegido = async (fn) => { if (ocupado) return; ocupado = true; try { await fn(); } finally { ocupado = false; } };
    async function salvar(depoisPublicar) {
      { const antes = problemaNosDados(coletar()); if (antes) { saida.replaceChildren(DS.alerta(antes, 'aviso')); return; } }
      if (qase) { await salvarNoQase(); return; }
      const dados = coletar(); if (dados.titulo.length < 3) { saida.replaceChildren(DS.alerta(tr('Informe um título com pelo menos 3 caracteres.'), 'aviso')); return; }
      const chave = jira?.value.trim().toUpperCase();
      if (chave && !(chave.startsWith(vj.recurso.chave + '-') && /^[0-9]+$/.test(chave.slice(vj.recurso.chave.length + 1)))) { saida.replaceChildren(DS.alerta(tr('O ticket deve pertencer ao projeto Jira vinculado.'), 'aviso')); return; }
      const r = await api.casoLocalSalvar({ espacoId: e.id, ...(idSalvo ? { id: idSalvo } : {}), dados, suiteLocalId: suite.value || null });
      if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; }
      idSalvo = r.data.id;
      const ligar = async (para) => { const x = await api.espacoAssociar(e.id, { de: { tipo: 'caso-local', id: r.data.id, origem: 'prumo' }, para, justificativa: 'Declarado ao escrever o cenário no Prumo' }); if (!x.ok && !String(x.error || '').includes('TRACE_DUPLICATE')) { saida.replaceChildren(DS.alerta(tr('Cenário salvo; o vínculo não foi registrado. Tente salvar novamente: ') + x.error, 'aviso')); return false; } return true; };
      if (chave && !await ligar({ tipo: 'jira', id: chave, vinculoId: vj.id, origem: vj.recurso.instancia })) return;
      if (auto.value && !await ligar({ tipo: 'automacao', id: auto.value, origem: 'qa.project.json' })) return;
      await atualizarEspaco(e); avisar(tr('Cenário salvo no Prumo.'));
      if (depoisPublicar) { const novo = (await api.repositorioLocal(e.id)).data?.casos.find((c) => c.id === r.data.id); if (novo) { await publicar([{ local: novo, titulo: novo.titulo }]); } }
      aoSair();
    }
    const qualidade = blocoDeQualidade(() => ({ dados: coletar(), jira: jira?.value.trim() ? 1 : 0, auto: auto.value ? 1 : 0 }));
    const raiz = h('section', { class: 'ed', id: 'ed-raiz' },
      h('div', { class: 'ed-barra' }, h('span', { class: 'ed-trilha' }, tr('Testes › Repositório ›'), ' ', h('b', {}, existente ? tr('Editar cenário') : tr('Novo cenário'))), h('span', { class: 'ed-rasc' }, qase ? (qase.novo ? tr('Criando direto no Qase') : tr('Caso do Qase #') + qase.id + tr(' · edita direto no Qase')) : vq ? (existente?.id && existente.publicado ? tr('Já está no Qase') : tr('Rascunho no Prumo · ainda não está no Qase')) : tr('Salvo neste computador')),
        h('span', { class: 'ed-acoes' }, iconBtn('fechar', 'Descartar', () => { if (sujo && !armado) { armado = true; avisar(tr('Há alterações não salvas. Clique de novo em Descartar para sair sem salvar.')); return; } aoSair(); }, { id: 'ed-descartar' }), iconBtn('ok', qase ? (qase.novo ? 'Criar no Qase' : 'Salvar no Qase') : 'Salvar rascunho', () => protegido(() => salvar(false)), { id: 'pr-salvar', desabilitado: !!qase && !perm.qase }), vq && !qase ? iconBtn('baixar', perm.qase ? 'Salvar e publicar no Qase' : 'Habilite a escrita no Qase em Projetos', () => protegido(() => salvar(true)), { id: 'ed-publicar', gira: true, desabilitado: !perm.qase }) : null)),
      h('div', { class: 'ed-corpo' },
        h('div', { class: 'ed-doc' }, titulo, h('div', { class: 'ed-rot' }, tr('Propósito')), desc, h('div', { class: 'ed-rot' }, tr('Antes')), pre,
          h('div', { class: 'ed-rot' }, tr('Passo a passo'), DS.info('Enter cria o próximo passo. Clique na palavra (Dado, Quando, Então, E, Mas) para trocar. O botão + abre dados de teste e resultado esperado.', { rotulo: 'Dicas para escrever os passos' }), modo), h('div', { class: 'ed-fluxo' }, lista, h('button', { type: 'button', class: 'ed-add', id: 'pr-add-passo', title: tr('Enter cria o próximo passo. Clique na palavra para trocar.'), onclick: () => { const ult = lista.lastElementChild?.querySelector('.passo-palavra')?.dataset.p; passo({ palavra: proximaPalavra(ult) }).querySelector('.passo-acao').focus(); } }, DS.icone('mais'), tr('Adicionar passo'))),
          h('div', { class: 'ed-rot' }, tr('Depois')), pos, saida),
        h('div', { class: 'ed-rail' }, qualidade, h('div', { class: 'ed-grade' }, campo('Status', sta), campo('Severidade', sev), campo('Prioridade', pri), campo('Tipo', tip), campo('Camada', cam), campo('Comportamento', comp)), instavel,
          campo('Execução', exec), qase && !qase.novo ? null : campo('Suíte', suite), campo('Tags', tags), jira && !(qase && !qase.novo) ? campo('Jira', jira) : null, qase ? null : campo('Automação', auto))));
    setTimeout(() => titulo.focus(), 0);
    raiz.addEventListener('input', () => { sujo = true; armado = false; });
    raiz.addEventListener('input', () => qualidade.atualizar()); raiz.addEventListener('click', () => setTimeout(() => qualidade.atualizar(), 0));
    return raiz;
  }

  /** Dados do cenário no formato que a operação de criar caso no Qase aceita (sem campos vazios). */
  function corpoParaQase(d) {
    const p = { titulo: d.titulo, descricao: d.descricao || '', preCondicoes: d.preCondicoes || '', posCondicoes: d.posCondicoes || '', automacao: d.automacao || 'manual', tags: d.tags || [],
      passos: (d.passos || []).map((s) => ({ acao: s.acao, esperado: s.esperado || '', dados: s.dados || '', ...(s.formato === 'bdd' ? { formato: 'bdd', palavra: s.palavra } : {}) })) };
    for (const [k, v] of [['severidade', d.severidade], ['prioridade', d.prioridade], ['tipo', d.tipo], ['status', d.status], ['comportamento', d.comportamento], ['camada', d.camada], ['instavel', d.instavel]]) if (v !== undefined && v !== null) p[k] = v;
    return p;
  }
  /** Publica cenários do Prumo no Qase: cria a suíte se faltar, cria o caso e deixa o vínculo para a lista não duplicar. */
  async function publicarNoQase(e, itens, { aoConcluir }) {
    const vq = vinc(e, 'qase'); const vj = vinc(e, 'jira'); const mem = memoriaDaTela('testes', e.id);
    if (!vq) { avisar(tr('Qase não vinculado a este projeto.'), true); return; }
    const perm = await escritaDoProjeto(e); if (!perm.qase) { avisar(tr('Habilite a escrita no Qase em Projetos para publicar.'), true); return; }
    const locais = (await api.repositorioLocal(e.id)).data || { casos: [], suites: [] };
    const qs = await F.carregarQase(e, mem, 'suites'); const suitesQase = [...(qs.itens || [])];
    const feitos = []; const falhas = [];
    for (const item of itens) {
      const c = item.local; const d = c.dados; let suiteId;
      const suiteLocal = c.suiteLocalId ? locais.suites.find((s) => s.id === c.suiteLocalId) : null;
      if (suiteLocal) {
        let q = suitesQase.find((s) => String(s.title).trim().toLowerCase() === suiteLocal.titulo.trim().toLowerCase());
        if (!q) { const rs = await executarOperacao(e, 'qase.criar_suite', { titulo: suiteLocal.titulo, descricao: suiteLocal.descricao || '' }); if (!rs || rs.estado !== 'CONFIRMADA') { falhas.push(c.titulo + ': ' + (rs?.erro || tr('suíte não criada'))); continue; } q = { id: Number(rs.remoto?.id), title: suiteLocal.titulo }; suitesQase.push(q); }
        suiteId = Number(q.id);
      }
      const jira = relacoesDe(e, ['caso-local'], c.id).map((x) => outroLado(x, ['caso-local'], c.id)).find((x) => x.tipo === 'jira')?.id;
      const p = corpoParaQase(d);
      if (suiteId) p.suiteId = suiteId; if (jira && vj && jira.startsWith(vj.recurso.chave + '-')) p.ticket = jira;
      const r = await executarOperacao(e, 'qase.criar_caso', p);
      if (!r) continue; if (r.estado !== 'CONFIRMADA') { falhas.push(c.titulo + ': ' + (/DUPLICATE/.test(String(r.erro)) ? tr('já existe um caso com este título nessa suíte do Qase; mude o título') : (r.erro ? textoErro(r.erro) : r.estado))); continue; }
      const x = await api.espacoAssociar(e.id, { de: { tipo: 'caso-local', id: c.id, origem: 'prumo' }, para: { tipo: 'qase', id: String(r.remoto.id), vinculoId: vq.id, origem: vq.recurso.chave }, justificativa: 'Publicado no Qase a partir do Prumo' });
      if (!x.ok && !String(x.error || '').includes('TRACE_DUPLICATE')) falhas.push(c.titulo + ': ' + tr('criado no Qase, vínculo local não gravado')); else feitos.push(c.titulo);
    }
    delete mem.casos; delete mem.suites; await atualizarEspaco(e);
    avisar(feitos.length ? (feitos.length === 1 ? tr('1 cenário publicado no Qase.') : tr('{n} cenários publicados no Qase.', { n: feitos.length })) + (falhas.length ? ' ' + tr('{n} falharam.', { n: falhas.length }) : '') : (falhas[0] || tr('Nada foi publicado.')), !feitos.length);
    aoConcluir();
  }
  /** Janela de confirmação antes de publicar: mostra o que será criado. */
  function dialogoPublicar(e, itens, suitesLocais, suitesQase, publicar) {
    const marcados = new Set(itens.map((i) => i.chave));
    const linhas = itens.map((l) => { const s = suitesLocais.find((x) => x.id === l.local.suiteLocalId); const existe = s && suitesQase.some((q) => String(q.title).trim().toLowerCase() === s.titulo.trim().toLowerCase());
      return h('label', { class: 'pub-it' }, h('input', { type: 'checkbox', checked: true, onchange: (ev) => { if (ev.target.checked) marcados.add(l.chave); else marcados.delete(l.chave); } }), h('span', { class: 'pub-t' }, h('b', {}, l.titulo), h('em', {}, (l.local.dados.passos?.length || 0) + ' ' + tr('passos') + (l.tags.length ? ' · @' + l.tags[0] : ''))), h('span', { class: 'pub-s' }, s ? s.titulo + ' · ' + (existe ? tr('já existe no Qase') : tr('será criada')) : tr('sem suíte'))); });
    const novas = new Set(itens.map((l) => suitesLocais.find((x) => x.id === l.local.suiteLocalId)).filter((s) => s && !suitesQase.some((q) => String(q.title).trim().toLowerCase() === s.titulo.trim().toLowerCase())).map((s) => s.id));
    DS.modal(tr('Publicar {n} cenário(s) no Qase', { n: itens.length }), [DS.info('O Qase pede a sua confirmação antes de gravar cada item. Depois de publicado, o cenário passa a ser o mesmo caso do Qase e deixa de aparecer duplicado.'), h('div', { class: 'pub-lista' }, linhas), h('p', { class: 'ds-sub' }, tr('{c} caso(s) novo(s) · {s} suíte(s) nova(s)', { c: itens.length, s: novas.size })),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Publicar', async () => { DS.fecharModal(); await publicar(itens.filter((l) => marcados.has(l.chave))); }, { id: 'pub-confirmar', primaria: true }))], { tamanho: 'md' });
  }

  async function telaEditor(e, mem, corpo) {
    const vq = vinc(e, 'qase'); const perm = vq ? await escritaDoProjeto(e) : {};
    const [rep, cat, aut] = await Promise.all([api.repositorioLocal(e.id), api.testesCatalogo(e.id), api.espacoAutomacoes(e.id)]);
    const dados = rep.ok ? rep.data : { casos: [], suites: [] };
    let qase = null; let suitesDoEditor = dados.suites;
    if (mem.editor.direto) { const qs = await F.carregarQase(e, mem, 'suites'); suitesDoEditor = (qs.itens || []).map((x) => ({ id: String(x.id), titulo: x.title || '—' })); qase = { novo: true }; }
    if (mem.editor.qaseId) {
      const r = await api.servicoConsultar(e.id, 'qase', 'caso', {}, String(mem.editor.qaseId)); if (!r.ok) { corpo.append(DS.estadoTela('erro', 'Não foi possível abrir o caso', r.error)); return; }
      const c = r.data.dados; const t = F.tipoCaso(c); const exec = t === 'planejado' ? 'a-automatizar' : t === 'automatizado' ? 'automatizado' : 'manual';
      const original = { titulo: c.title || '', descricao: c.description || '', preCondicoes: c.preconditions || '', posCondicoes: c.postconditions || '', automacao: exec, tags: (c.tags || []).map((x) => x.title || x),
        passos: passosDoQase(c.steps),
        ...(c.severity ? { severidade: c.severity } : {}), ...(c.priority ? { prioridade: c.priority } : {}), ...(c.status !== undefined && c.status !== null ? { status: c.status } : {}), ...(c.type ? { tipo: c.type } : {}), ...(c.behavior ? { comportamento: c.behavior } : {}), ...(c.layer ? { camada: c.layer } : {}), ...(c.is_flaky ? { instavel: true } : {}) };
      qase = { id: mem.editor.qaseId, original };
    }
    const existente = qase?.novo ? null : qase ? { id: null, titulo: qase.original.titulo, dados: qase.original } : mem.editor.id ? dados.casos.find((c) => c.id === mem.editor.id) : null;
    const publicadoNoQase = existente && relacoesDe(e, ['caso-local'], existente.id).some((x) => outroLado(x, ['caso-local'], existente.id).tipo === 'qase');
    const sair = () => { delete mem.editor; void mostrar('testes'); };
    corpo.append(await editorDoCenario(e, existente && { ...existente, publicado: publicadoNoQase }, { ticketInicial: mem.editor.ticket?.chave || null, tituloInicial: mem.editor.ticket?.titulo || '', descricaoInicial: mem.editor.ticket?.descricao || '', suiteInicial: mem.editor.suiteId ?? null, suites: suitesDoEditor, aut: (aut.ok && aut.data.capacidades) || [], cat: (cat.ok && cat.data?.catalogo?.features) || [], perm, aoSair: sair,
      publicar: (itens) => publicarNoQase(e, itens, { aoConcluir: () => {} }), qase }));
  }

  // ======================= Visão geral =======================
  /** Inclui a suíte escolhida e seus descendentes, sem repetir ciclos nos dados recebidos. */
  function suitesDescendentes(suites, chave) {
    const chaves = new Set([chave]); const pendentes = [chave];
    while (pendentes.length) { const pai = pendentes.pop(); for (const suite of suites) if (suite.pai === pai && !chaves.has(suite.key)) { chaves.add(suite.key); pendentes.push(suite.key); } }
    return chaves;
  }
  function suitesEquivalentes(locais, qase) {
    const equivalentes = new Map(); const porChave = new Map(locais.map((suite) => [suite.key, suite])); const resolvendo = new Set();
    const mesmoNome = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
    function resolver(local) {
      if (equivalentes.has(local.key)) return equivalentes.get(local.key);
      if (resolvendo.has(local.key)) return null;
      resolvendo.add(local.key);
      const paiLocal = local.pai ? porChave.get(local.pai) : null;
      const paiQase = paiLocal ? resolver(paiLocal) : null;
      resolvendo.delete(local.key);
      if (local.pai && !paiQase) return null;
      const irmas = locais.filter((suite) => suite.pai === local.pai && mesmoNome(suite.titulo, local.titulo));
      const candidatas = qase.filter((suite) => suite.pai === paiQase && mesmoNome(suite.titulo, local.titulo));
      if (irmas.length !== 1 || candidatas.length !== 1) return null;
      equivalentes.set(local.key, candidatas[0].key); return candidatas[0].key;
    }
    locais.forEach(resolver); return equivalentes;
  }
  async function visaoGeral(e, mem, corpo) {
    const area = h('div', { id: 'cat-carregando' }, DS.esqueleto(6)); corpo.append(area);
    const src = await fontes(e); const vq = src.vq;
    // O vazio ganha uma ilustração 3D em CSS; erro continua com o ícone de alerta.
    const comOrb = (no) => { no.querySelector('.ds-estado-ic')?.replaceWith(h('span', { class: 'rep-orb', 'aria-hidden': 'true' })); return no; };
    // Pedido de publicar o que acabou de ser importado: consumido já aqui, para não sobrar na memória se esta visita terminar em erro ou tela vazia.
    const importados = mem.publicarImportados; delete mem.publicarImportados;
    if (src.cat?.erro) { area.replaceChildren(DS.estadoTela('erro', 'Não foi possível ler o repositório', src.cat.erro)); return; }
    if (src.cat?.semPasta && !vq && !src.locais?.casos?.length && !src.locais?.suites?.length) {
      const titulo = e.manualAtivo !== false ? 'Nenhum cenário ainda' : mem.totalCasosLocais ? 'Catálogo de automação não vinculado' : 'Nenhum código de teste vinculado';
      const descricao = e.manualAtivo !== false && !src.locais?.casos?.length ? 'Use Criar › Novo cenário para escrever o primeiro. Para analisar automações do código, vincule uma pasta em Projetos.' : mem.totalCasosLocais
        ? 'Seus casos e suítes locais continuam disponíveis acima. Vincule uma pasta em Projetos apenas se quiser analisar automações do código.'
        : e.manualAtivo === false ? 'O módulo Manual/Prumo está desligado e não há Qase conectado: ligue o Manual ou conecte o Qase em Projetos para criar cenários.' : 'Você já pode criar casos e suítes locais sem Qase ou GitHub. Para analisar automações, vincule uma pasta de código em Projetos.';
      area.replaceChildren(comOrb(DS.estadoTela('vazio', titulo, descricao, [
        DS.acao('Vincular pasta…', async () => { const x = await chamar(() => api.espacoPasta(e.id)); if (x && !x.canceled) { delete mem.catalogo; void mostrar('testes'); } }, { id: 'cat-vincular', primaria: true }),
        DS.acao('Abrir Projetos', () => void mostrar('projetos'))
      ], { id: 'cat-sem-pasta' })));
      return;
    }
    const m = modelo(e, src); const c = src.cat?.catalogo;
    const f = (mem.fVisao ||= { q: '', agrupar: '', suite: '', sel: '' }); f.filtros ||= {}; f.abertas ||= {};
    const todasTags = [...m.linhas.reduce((acc, l) => { for (const t of l.tags) acc.set(t, (acc.get(t) || 0) + 1); return acc; }, new Map()).entries()].sort((a, b) => b[1] - a[1]);
    const busca = DS.busca({ id: 'cat-busca', placeholder: 'Buscar caso ou teste', rotulo: 'Buscar caso, teste ou arquivo', valor: f.q });
    // A lista é o rolador da coluna, então precisa de alcance de teclado: sem isto o PageDown rola a página,
    // que voltou a não rolar, e quem usa teclado fica preso no primeiro caso da tela.
    const lista = h('div', { id: 'cat-lista', role: 'region', 'aria-label': tr('Lista de casos e testes'), tabindex: '0' });
    const autoQaseSemCodigo = m.linhas.filter((l) => l.caso && !l.impl.length && l.execucao === 'automatizado').length;
    const esc = vq ? !!(await escritaDoProjeto(e)).qase : false;
    const exportarCasos = iconBtn('baixar', 'Exportar casos do Prumo em arquivo JSON', async () => {
      try {
        const dados = { version: 1, casos: (src.locais?.casos || []).filter((caso) => !caso.legado), suites: src.locais?.suites || [] };
        const r = await chamar(() => api.exportarTela('repositorio-json', JSON.stringify(dados, null, 2)));
        if (r?.exported) avisar('Casos do repositório exportados.');
      } catch (erro) { avisar(textoErro(erro?.message || erro), true); }
    }, { id: 'repo-exportar-casos' });
    const manualDesligado = e.manualAtivo === false;
    // Importar lê um arquivo JSON e escolhe o destino: só no Prumo, ou no Prumo e depois publicar no Qase (a publicação segue o diálogo de sempre, com confirmação).
    function abrirImportar() {
      const manual = !manualDesligado; const podeQase = manual && !!vq && esc;
      const motivoQase = !vq ? 'Conecte o Qase em Projetos para publicar.' : !esc ? 'Habilite a escrita no Qase em Projetos para publicar.' : 'Ligue Manual/Prumo para importar.';
      const opcoes = [['prumo', 'Só no Prumo', 'Fica neste computador', manual, 'Ligue Manual/Prumo para importar.'], ['qase', 'No Prumo e publicar no Qase', 'Importa e abre a publicação, com confirmação', podeQase, motivoQase]];
      let destino = (opcoes.find((o) => o[3]) || [])[0] || null; const saida = h('div', { id: 'imp-saida', 'aria-live': 'polite' });
      const escolhas = h('div', { class: 'ds-escolhas', role: 'radiogroup', 'aria-label': tr('Destino da importação') }, opcoes.map(([v, nome, dica, ok, motivo]) => {
        const radio = h('input', { type: 'radio', name: 'imp-destino', id: 'imp-destino-' + v, value: v, checked: v === destino, disabled: !ok }); radio.addEventListener('change', () => { if (radio.checked) destino = v; });
        return h('div', { class: 'ds-escolha', 'data-indisponivel': ok ? null : '' }, h('label', { for: radio.id }, radio, h('span', { class: 'ds-escolha-nome' }, tr(nome)), ok ? h('span', { class: 'ds-sub' }, tr(dica)) : h('span', { class: 'ds-nota-perm' }, DS.icone('cadeado'), h('span', {}, tr(motivo)))));
      }));
      const ligarManual = manual ? null : DS.acao('Ligar Manual/Prumo', async () => { const r = await chamar(() => api.espacoManual(e.id, true)); if (r) { await atualizarEspaco(e); DS.fecharModal(); void mostrar('testes'); } }, { id: 'imp-ligar-manual', compacto: true, classe: 'imp-ligar' });
      const escolherArquivo = DS.acao('Escolher arquivo…', async () => {
        if (!destino) return; const antesR = await api.repositorioLocal(e.id); const antes = new Set(antesR.ok ? antesR.data.casos.map((c) => c.id) : []);
        try {
          const r = await chamar(() => api.repositorioImportar(e.id)); if (!r || r.canceled) return;
          if (r.casos || r.suites) {
            avisar(tr('{c} caso(s) e {s} suíte(s) importado(s) para o Prumo.', { c: r.casos || 0, s: r.suites || 0 }));
            if (destino === 'qase') { const novo = await api.repositorioLocal(e.id); mem.publicarImportados = new Set(novo.ok ? novo.data.casos.filter((c) => !antes.has(c.id)).map((c) => c.id) : []); }
            delete mem.catalogo; DS.fecharModal(); void mostrar('testes');
          } else saida.replaceChildren(DS.alerta(tr('O arquivo não trouxe casos nem suítes.'), 'aviso'));
        } catch (erro) { saida.replaceChildren(DS.alerta(textoErro(erro?.message || erro), 'falha')); }
      }, { id: 'imp-escolher', primaria: true, desabilitado: !destino });
      DS.modal('Importar casos', [h('p', { class: 'suave' }, tr('Escolha o arquivo JSON do repositório do Prumo. Os casos entram como cópias e não substituem os que já existem.')), escolhas, ligarManual, saida, DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'imp-cancelar' }), escolherArquivo)], { tamanho: 'md' });
      if (destino) document.getElementById('imp-destino-' + destino)?.focus();
    }
    const importarCasos = iconBtn('subir', 'Importar casos de um arquivo JSON', () => abrirImportar(), { id: 'repo-importar-casos' });
    // Consulta memorizada por sessão: sem este controle, o que foi criado direto no Qase só apareceria ao reabrir a janela.
    const atualizarConsulta = iconBtn('atualizar', 'Atualizar a consulta do Qase e do repositório', async () => { await fontes(e, { forcar: true }); void mostrar('testes'); }, { id: 'cat-atualizar' });
    const suitesDoQase = vq ? (mem.suites = mem.suites || await F.carregarQase(e, mem, 'suites')).itens.map((x) => ({ key: 'q:' + x.id, titulo: x.title || '—', descricao: x.description || '', pai: x.parent_id != null ? 'q:' + x.parent_id : null })) : [];
    const suitesDoPrumo = (src.locais?.suites || []).map((x) => ({ key: 'l:' + x.id, titulo: x.titulo, pai: x.paiId ? 'l:' + x.paiId : null }));
    const equivalente = suitesEquivalentes(suitesDoPrumo, suitesDoQase);
    const suitesBrutas = [...suitesDoQase, ...suitesDoPrumo.filter((x) => !equivalente.has(x.key))];
    const suiteDe = (l) => (l.caso ? 'q:' + (l.caso.suite_id ?? '') : l.local ? (equivalente.get('l:' + (l.local.suiteLocalId ?? '')) || 'l:' + (l.local.suiteLocalId ?? '')) : 'f:' + (l.impl[0]?.arquivo || ''));
    const arvore = h('nav', { class: 'rep-arvore', id: 'repo-suites', 'aria-label': tr('Suítes') });
    const menuRaizNaBarra = h('span', { class: 'rep-menu-raiz' });
    const contagem = h('span', { class: 'rep-contagem ds-sub', id: 'cat-contagem', role: 'status', 'aria-live': 'polite' });
    function desenharArvore() {
      const filhos = (k) => suitesBrutas.filter((x) => x.pai === k);
      const total = (k) => { const chaves = suitesDescendentes(suitesBrutas, k); return m.linhas.filter((l) => chaves.has(suiteDe(l))).length; };
      const botaoSuite = (k, titulo, n, nivel, icone = 'pasta') => h('button', { type: 'button', class: 'rep-suite', 'data-suite-chave': k, 'aria-current': String((f.suite || '') === k), onclick: () => { f.suite = f.suite === k ? '' : k; desenharArvore(); desenhar(); [...arvore.querySelectorAll('[data-suite-chave]')].find((no) => no.dataset.suiteChave === k)?.focus({ preventScroll: true }); } }, DS.icone(icone === 'codigo' ? 'codigo' : 'pasta'), h('span', { title: titulo }, titulo), h('em', {}, String(n)));
      const botaoComNivel = (...a) => { const b = botaoSuite(...a); b.style.setProperty('--nivel', String(a[3])); return b; };
      // Cada suíte tem um menu ⋯: criar cenário ou suíte, editar e remover. Suíte do Qase só aceita "Novo cenário aqui": o Prumo não edita nem remove suíte do Qase.
      const suitesLocais = src.locais?.suites || []; const manualLigado = e.manualAtivo !== false;
      const novoCenarioEm = (chave) => { const loc = chave.startsWith('l:') ? chave.slice(2) : null; const qid = chave.startsWith('q:') ? chave.slice(2) : null; mem.editor = manualLigado ? { suiteId: loc } : qid ? { direto: true, suiteId: qid } : { direto: true }; void mostrar('testes'); };
      const podeCriarSuiteLocal = manualLigado;
      const comMenu = (chave, botao) => {
        const ehLocal = chave.startsWith('l:'); const local = ehLocal ? suitesLocais.find((x) => x.id === chave.slice(2)) : null; const raiz0 = chave === '';
        const podeNovoCenario = manualLigado || (vq && esc && !raiz0 && chave.startsWith('q:')) || (vq && esc && raiz0);
        const itens = [
          podeNovoCenario ? ['Novo cenário aqui', () => novoCenarioEm(chave)] : null,
          (raiz0 || ehLocal) && podeCriarSuiteLocal ? [raiz0 ? 'Nova suíte' : 'Nova suíte dentro', () => F.formularioSuiteLocal(e, suitesLocais, null, local?.id || null)] : null,
          raiz0 && !manualLigado && vq && esc ? ['Nova suíte no Qase', () => F.novaSuite(e, esc)] : null,
          local ? ['Editar suíte', () => F.formularioSuiteLocal(e, suitesLocais, local)] : null,
          chave.startsWith('q:') ? ['Editar suíte', () => F.editarSuiteQase(e, { id: chave.slice(2), titulo: suitesBrutas.find((x) => x.key === chave)?.titulo || '', descricao: suitesBrutas.find((x) => x.key === chave)?.descricao || '' }), { desabilitado: !esc, motivo: 'Habilite a escrita no Qase em Projetos.' }] : null,
          chave.startsWith('q:') ? ['Apagar suíte', () => F.apagarSuiteQase(e, { id: chave.slice(2) }), { desabilitado: !esc || total(chave) > 0 || filhos(chave).length > 0, motivo: !esc ? 'Habilite a escrita no Qase em Projetos.' : 'Só dá para apagar uma suíte vazia, sem casos nem suítes dentro.' }] : null,
          local ? ['Remover suíte', async () => { const r = await chamar(() => api.suiteLocalSalvar({ espacoId: e.id, id: local.id, remover: true })); if (!r || r.canceled) return; avisar(r.casosMovidos ? tr('Suíte removida do Prumo. {n} cenário(s) subiram para a suíte pai.', { n: r.casosMovidos }) : tr('Suíte removida do Prumo.')); if (f.suite === chave) f.suite = ''; await atualizarEspaco(e); void mostrar('testes'); }] : null
        ];
        const menu = menuTres(raiz0 ? 'Ações do repositório' : 'Ações da suíte', itens);
        const casos = raiz0 ? [] : chave === 'sem-suite' ? m.linhas.filter((l) => (l.caso || l.local) && !suitesBrutas.some((x) => x.key === suiteDe(l))) : m.linhas.filter((l) => suiteDe(l) === chave);
        const aberta = !!f.abertas[chave] && !raiz0; const nivel = botao.style.getPropertyValue('--nivel') || '0';
        const caret = !raiz0 ? h('button', { type: 'button', class: 'rep-caret', 'aria-expanded': String(aberta), 'aria-label': tr(aberta ? 'Recolher {t}' : 'Expandir {t}', { t: botao.querySelector('span')?.textContent || '' }), title: tr(aberta ? 'Recolher' : 'Mostrar os casos'),
          onclick: () => { f.abertas[chave] = !aberta; desenharArvore(); [...arvore.querySelectorAll('.rep-caret')].find((c) => c.closest('.rep-suite-bloco')?.dataset.chave === chave)?.focus({ preventScroll: true }); } }, aberta ? '▾' : '▸') : null;
        // Clicar no nome filtra a lista e também abre a suíte.
        botao.addEventListener('click', () => { if (casos.length) f.abertas[chave] = true; }, true);
        const lista = aberta ? h('div', { class: 'rep-suite-casos', role: 'group', 'aria-label': tr('Casos de {t}', { t: botao.querySelector('span')?.textContent || '' }) },
          ...casos.slice(0, 100).map((l) => h('button', { type: 'button', class: 'rep-suite-caso', 'data-teste': l.chave, 'aria-current': String(f.sel === l.chave), title: l.titulo, onclick: () => abrirLinha(l) },
            h('code', {}, l.caso ? '#' + l.caso.id : l.local?.numero ? 'P-' + l.local.numero : '·'), h('span', {}, l.titulo))),
          casos.length ? null : h('p', { class: 'ds-sub rep-suite-mais' }, tr('Nenhum caso nesta suíte.')),
          casos.length > 100 ? h('p', { class: 'ds-sub rep-suite-mais' }, tr('e mais {n}: use a busca.', { n: casos.length - 100 })) : null) : null;
        botao.style.setProperty('--nivel', nivel);
        const bloco = h('div', { class: 'rep-suite-bloco', 'data-chave': chave }, h('div', { class: 'rep-suite-linha' }, caret, botao, menu), lista); bloco.style.setProperty('--nivel', nivel);
        return bloco;
      };
      const ramo = (k, nivel, vistos = new Set([k])) => filhos(k).filter((x) => !vistos.has(x.key)).map((x) => [comMenu(x.key, botaoComNivel(x.key, x.titulo, total(x.key), nivel)), ...ramo(x.key, nivel + 1, new Set([...vistos, x.key]))]).flat();
      const raizes = suitesBrutas.filter((x) => !x.pai || !suitesBrutas.some((y) => y.key === x.pai));
      const semSuite = m.linhas.filter((l) => (l.caso || l.local) && !suitesBrutas.some((x) => x.key === suiteDe(l))).length;
      arvore.replaceChildren(h('div', { class: 'rep-arvore-topo', 'data-chave': '' }, h('span', { class: 'rep-arvore-titulo' }, h('strong', {}, tr('Suítes')),
        src.casos?.limitacao ? DS.info(src.casos.limitacao, { id: 'cat-limitacao', rotulo: 'Sobre a limitação dos casos do Qase' }) : null),
        h('span', { class: 'rep-arvore-tudo' },
          h('button', { type: 'button', class: 'rep-ib rep-ib-mini', id: 'rep-expandir-tudo', title: tr('Expandir todas as suítes'), 'aria-label': tr('Expandir todas as suítes'), onclick: () => { for (const x of suitesBrutas) f.abertas[x.key] = true; f.abertas['sem-suite'] = true; desenharArvore(); } }, '⊞'),
          h('button', { type: 'button', class: 'rep-ib rep-ib-mini', id: 'rep-recolher-tudo', title: tr('Recolher todas as suítes'), 'aria-label': tr('Recolher todas as suítes'), onclick: () => { f.abertas = {}; desenharArvore(); } }, '⊟'))
        ),
        // Sem nenhuma suíte a coluna da árvore some e a lista usa a largura toda: os casos ficam soltos e o menu ⋯ (nova suíte/cenário) vai para a barra de busca.
        // Mas se há testes avulsos, mostra a entrada "Sem suíte" para eles não ficarem sem lugar na listagem.

        ...raizes.map((x) => [comMenu(x.key, botaoComNivel(x.key, x.titulo, total(x.key), 0)), ...ramo(x.key, 1)]).flat(),
        semSuite ? comMenu('sem-suite', botaoComNivel('sem-suite', tr('Sem suíte'), semSuite, 0)) : null);
      const semArvore = !suitesBrutas.length && !semSuite; const menuRaiz = comMenu('', botaoComNivel('', '', 0, 0)).querySelector('.rep-suite-linha > :last-child');
      arvore.hidden = semArvore; area.querySelector('#rep-layout')?.toggleAttribute('data-sem-arvore', semArvore);
      menuRaizNaBarra.replaceChildren(menuRaiz);
    }
    const CAMPOS = [
      ['origem', 'Origem', [['qase', 'Do Qase'], ['local', 'Escritos no Prumo'], ...(vq ? [['pendente', 'Pendentes de publicar']] : []), ['jira', 'Com Jira'], ['auto', 'Com automação']],
        (l, v) => ({ qase: l.origem === 'qase', local: l.origem === 'local', pendente: !!l.pendente, jira: l.jira.length > 0, auto: l.impl.length > 0 || l.execucao === 'automatizado' })[v]],
      ['status', 'Status', QASE_STATUS.map(([k, t]) => [String(k), t]), (l, v) => l.props.status !== undefined && String(l.props.status) === v],
      ['severidade', 'Severidade', QASE_SEVERIDADE.map(([k, t]) => [String(k), t]), (l, v) => String(l.props.severidade) === v],
      ['prioridade', 'Prioridade', QASE_PRIORIDADE.map(([k, t]) => [String(k), t]), (l, v) => String(l.props.prioridade) === v],
      ['tipo', 'Tipo', QASE_TIPO.map(([k, t]) => [String(k), t]), (l, v) => String(l.props.tipo) === v],
      ['camada', 'Camada', QASE_CAMADA.map(([k, t]) => [String(k), t]), (l, v) => String(l.props.camada) === v],
      ['comportamento', 'Comportamento', QASE_COMPORTAMENTO.map(([k, t]) => [String(k), t]), (l, v) => String(l.props.comportamento) === v],
      ['execucao', 'Automação', [['manual', 'Manual'], ['planejado', 'A automatizar'], ['automatizado', 'Automatizado']], (l, v) => l.execucao === v],
      ['nivel', 'Nível do teste', Object.entries(nomesNivel).filter(([k]) => m.linhas.some((l) => l.niveis.includes(k))), (l, v) => l.niveis.includes(v)],
      ['tag', 'Tags', todasTags.slice(0, 40).map(([t]) => [t, '@' + t]), (l, v) => l.tags.includes(v)]];
    const ativos = () => CAMPOS.flatMap(([k, rot, ops]) => (f.filtros[k] || []).map((v) => [k, rot, v, (ops.find(([x]) => x === v) || [])[1] || v]));
    const popFiltros = h('div', { class: 'rep-pop', id: 'cat-filtros-pop', hidden: true, 'aria-label': tr('Filtros') });
    const ativosNo = h('div', { class: 'rep-ativos', id: 'cat-ativos' });
    const botaoFiltros = h('button', { type: 'button', class: 'rep-filtros-btn', id: 'cat-filtros', 'aria-controls': 'cat-filtros-pop', 'aria-expanded': 'false' }, DS.icone('filtro'), tr('Filtros'), h('span', { class: 'rep-n' }));
    const avisoLigacao = DS.info('A ligação caso ↔ código vem de anotação no código (qase(31), qase.id(31), @qase(31) ou "Qase: SFQ-31") ou de vínculo declarado; nomes parecidos não ligam nada. Nível e tags vêm da leitura estática; nada foi executado.', { id: 'cat-aviso', rotulo: 'Sobre a ligação entre caso e código' });
    const desenharFiltros = () => {
      const a = ativos(); botaoFiltros.querySelector('.rep-n').textContent = a.length ? String(a.length) : '';
      ativosNo.replaceChildren(...a.map(([k, rot, v, txt]) => h('button', { type: 'button', class: 'rep-ativo', title: tr('Remover filtro'), onclick: () => { f.filtros[k] = f.filtros[k].filter((x) => x !== v); desenharFiltros(); desenhar(); } }, h('b', {}, tr(rot) + ':'), ' ' + tr(txt), ' ×')),
        a.length ? h('button', { type: 'button', class: 'rep-limpar', onclick: () => { f.filtros = {}; desenharFiltros(); desenhar(); } }, tr('Limpar')) : null);
      const disponiveis = (k, ops, teste) => ops.filter(([v]) => (f.filtros[k] || []).includes(v) || m.linhas.some((l) => teste(l, v)));
      popFiltros.replaceChildren(h('div', { class: 'rep-pop-cab' }, h('strong', {}, tr('Filtros avançados')), avisoLigacao), h('div', { class: 'rep-pop-grade' }, ...CAMPOS.map(([k, rot, ops0, teste]) => [k, rot, disponiveis(k, ops0, teste)]).filter(([, , ops]) => ops.length).map(([k, rot, ops]) => h('label', { class: 'rep-pop-sel', ...(k === 'origem' ? { id: 'cat-origem' } : {}) }, h('span', {}, tr(rot)),
        h('select', { 'data-filtro': k, 'aria-label': tr(rot), onchange: (ev) => { f.filtros[k] = ev.target.value ? [ev.target.value] : []; desenharFiltros(); desenhar(); popFiltros.querySelector(`[data-filtro="${k}"]`)?.focus({ preventScroll: true }); } },
          h('option', { value: '' }, tr('Todos')), ops.map(([v, t]) => h('option', { value: v, selected: (f.filtros[k] || [])[0] === v }, tr(t))))))));
    };
    botaoFiltros.addEventListener('click', (ev) => { ev.stopPropagation(); popFiltros.hidden = !popFiltros.hidden; botaoFiltros.setAttribute('aria-expanded', String(!popFiltros.hidden)); if (!popFiltros.hidden) popFiltros.querySelector('select')?.focus(); });
    const fecharFiltros = (ev) => { if (ev.key === 'Escape' && !popFiltros.hidden) { ev.stopPropagation(); popFiltros.hidden = true; botaoFiltros.setAttribute('aria-expanded', 'false'); botaoFiltros.focus(); } };
    botaoFiltros.addEventListener('keydown', fecharFiltros);
    aoPressionarTecla('filtros', (ev) => { if (ev.key === 'Escape' && !popFiltros.hidden) { popFiltros.hidden = true; botaoFiltros.setAttribute('aria-expanded', 'false'); botaoFiltros.focus(); } });
    popFiltros.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); popFiltros.hidden = true; botaoFiltros.setAttribute('aria-expanded', 'false'); botaoFiltros.focus(); } });
    aoClicarFora('filtros', (ev) => { if (!popFiltros.hidden && !popFiltros.contains(ev.target) && ev.target !== botaoFiltros) { popFiltros.hidden = true; botaoFiltros.setAttribute('aria-expanded', 'false'); } });
    desenharFiltros();
    const pendentes = m.linhas.filter((l) => l.pendente);
    const suitesQase = () => (mem.suites?.itens || []);
    const abrirPublicar = (itens) => (itens.length ? dialogoPublicar(e, itens, src.locais?.suites || [], suitesQase(), (sel) => publicarNoQase(e, sel, { aoConcluir: () => void mostrar('testes') })) : avisar(tr('Nada pendente para publicar.')));
    // Importação com destino Qase: logo depois de importar, abre a publicação só dos casos que acabaram de entrar.
    if (importados) { const sel = pendentes.filter((l) => l.local && importados.has(l.local.id)); if (sel.length && esc) queueMicrotask(() => abrirPublicar(sel)); else avisar(tr(!esc ? 'Importado só no Prumo: a escrita no Qase está desligada.' : 'Importado só no Prumo: nenhum caso novo ficou pendente de publicar.'), true); }
    const editar = (l) => { if (l.local) { mem.editor = { id: l.local.id }; void mostrar('testes'); } else if (l.caso) { mem.editor = { qaseId: l.caso.id }; void mostrar('testes'); } };
    /** Cenário do Prumo: remove do computador (confirmação nativa). Caso do Qase: marca como obsoleto, que o Qase deixa desfazer. */
    let removendo = false;
    const remover = async (l) => {
      if (removendo) return; removendo = true; try { await removerCaso(l); } finally { removendo = false; }
    };
    const removerCaso = async (l) => {
      if (l.local?.legado) { const r = await api.propostaDescartar(l.local.id); if (!r.ok) { avisar(textoErro(r.error), true); return; } avisar(tr('Cenário removido do Prumo.')); await atualizarEspaco(e); }
      else if (l.local) { const r = await api.casoLocalSalvar({ espacoId: e.id, id: l.local.id, remover: true }); if (!r.ok) { avisar(textoErro(r.error), true); return; } if (r.data?.canceled) return; avisar(tr('Cenário removido do Prumo.')); await atualizarEspaco(e); }
      else if (l.caso) { const r = await executarOperacao(e, 'qase.editar_caso', { casoId: Number(l.caso.id), status: 2 }); if (!r || r.estado !== 'CONFIRMADA') return; delete mem.casos; avisar(tr('Caso marcado como obsoleto no Qase.')); }
      f.sel = ''; void mostrar('testes');
    };
    const botaoPublicar = pendentes.length ? h('button', { type: 'button', class: 'rep-pub', id: 'rep-publicar', disabled: !esc, title: esc ? tr('Publicar no Qase os cenários que só existem no Prumo') : tr('Habilite a escrita no Qase em Projetos para publicar.'), onclick: () => abrirPublicar(pendentes) }, DS.icone('subir'), tr('Publicar {n}', { n: pendentes.length })) : null;
    const painelSlot = h('div', { class: 'rep-painel', id: 'rep-painel' });
    painelSlot.tabIndex = -1; painelSlot.setAttribute('aria-label', tr('Caso'));
    const layout = () => area.querySelector('#rep-layout');
    // Suítes, lista e detalhe: a pessoa ajusta a largura pela alça e a preferência fica só neste computador.
    const CHAVE_REP_COLUNAS = 'prumo-repositorio-colunas';
    const colunas = (() => { try { const s = JSON.parse(localStorage.getItem(CHAVE_REP_COLUNAS) || '{}') || {}; return { arvore: Number(s.arvore) || 0, painel: Number(s.painel) || 0 }; } catch { return { arvore: 0, painel: 0 }; } })();
    const guardarColunas = () => { try { localStorage.setItem(CHAVE_REP_COLUNAS, JSON.stringify(colunas)); } catch { /* sem armazenamento: vale só nesta visita */ } };
    const larguraLayout = () => layout()?.getBoundingClientRect().width || 1000;
    const atualDe = (lado) => colunas[lado] || (lado === 'arvore' ? 200 : Math.round(painelSlot.getBoundingClientRect().width) || 420);
    const limitesDe = (lado) => lado === 'arvore' ? [150, Math.max(180, Math.min(480, larguraLayout() - 360))] : [280, Math.max(320, larguraLayout() - atualDe('arvore') - 360)];
    function aplicarColunas() {
      const no = layout(); if (!no) return;
      no.style.setProperty('--rep-arvore', atualDe('arvore') + 'px');
      no.style.setProperty('--rep-painel', colunas.painel ? colunas.painel + 'px' : 'minmax(0, 1.1fr)');
      divisorPainel.hidden = !no.hasAttribute('data-painel');
      for (const [d, lado] of [[divisorArvore, 'arvore'], [divisorPainel, 'painel']]) {
        const [min, max] = limitesDe(lado);
        d.setAttribute('aria-valuenow', String(atualDe(lado))); d.setAttribute('aria-valuemin', String(min)); d.setAttribute('aria-valuemax', String(max));
      }
    }
    const divisor = (classe, rotulo, lado) => {
      const d = h('div', { class: 'rep-divisor ' + classe, role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': tr(rotulo), title: tr('Arraste para ajustar a largura; duplo clique volta ao padrão') });
      const ajustar = (v) => { const [min, max] = limitesDe(lado); colunas[lado] = Math.round(Math.min(max, Math.max(min, v))); aplicarColunas(); };
      // A alça da direita cresce para a esquerda: puxar para a esquerda alarga o detalhe, como em qualquer divisor de painel.
      const sinal = lado === 'arvore' ? 1 : -1;
      d.addEventListener('pointerdown', (ev) => {
        ev.preventDefault(); d.setPointerCapture(ev.pointerId); d.classList.add('arrastando');
        const x0 = ev.clientX, l0 = atualDe(lado);
        const mover = (m) => ajustar(l0 + sinal * (m.clientX - x0));
        const soltar = () => { d.classList.remove('arrastando'); d.removeEventListener('pointermove', mover); d.removeEventListener('pointerup', soltar); d.removeEventListener('pointercancel', soltar); guardarColunas(); };
        d.addEventListener('pointermove', mover); d.addEventListener('pointerup', soltar); d.addEventListener('pointercancel', soltar);
      });
      d.addEventListener('dblclick', () => { colunas[lado] = 0; aplicarColunas(); guardarColunas(); });
      d.addEventListener('keydown', (ev) => {
        const passo = ev.shiftKey ? 64 : 24;
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); ajustar(atualDe(lado) + sinal * (ev.key === 'ArrowRight' ? passo : -passo)); guardarColunas(); }
        else if (ev.key === 'Home' || ev.key === 'End') { ev.preventDefault(); const [min, max] = limitesDe(lado); ajustar(ev.key === 'Home' ? min : max); guardarColunas(); }
      });
      return d;
    };
    const divisorArvore = divisor('rep-divisor-arvore', 'Largura das suítes', 'arvore');
    const divisorPainel = divisor('rep-divisor-painel', 'Largura do detalhe', 'painel');
    divisorPainel.hidden = true;
    let consultaDoPainel = 0;
    const fecharPainel = () => { const chave = f.sel; consultaDoPainel++; f.sel = ''; painelSlot.replaceChildren(); layout()?.removeAttribute('data-painel'); aplicarColunas(); for (const r of area.querySelectorAll('.rep-linha[aria-current]')) r.removeAttribute('aria-current'); ([...area.querySelectorAll('.rep-linha')].find((no) => no.dataset.teste === chave) || busca.input).focus({ preventScroll: true }); };
    async function selecionar(l) {
      const consulta = ++consultaDoPainel;
      f.sel = l.chave; layout()?.setAttribute('data-painel', 'aberto'); aplicarColunas();
      for (const r of area.querySelectorAll('.rep-linha, .rep-suite-caso')) { if (r.dataset.teste === l.chave) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current'); }
      painelSlot.replaceChildren(DS.carregando('Carregando o cenário…'));
      painelSlot.focus({ preventScroll: true });
      const no = await painelDoCaso(e, l, { aoFechar: fecharPainel, situacao, selo, publicar: abrirPublicar, editar, remover, escrita: esc, aoMudar: () => void mostrar('testes') });
      if (consulta === consultaDoPainel && area.isConnected && f.sel === l.chave) painelSlot.replaceChildren(no);
    }
    area.replaceChildren(...[
      h('div', { class: 'rep-layout', id: 'rep-layout' }, arvore, h('div', { class: 'rep-principal' }, h('div', { class: 'rep-barra' }, busca.no, h('div', { class: 'rep-filtros' }, botaoFiltros, popFiltros), atualizarConsulta, importarCasos, exportarCasos, botaoPublicar, menuRaizNaBarra), ativosNo, contagem, lista, divisorArvore, divisorPainel), painelSlot),
      src.casos?.proxima != null ? DS.barra(DS.acao('Carregar mais casos do Qase', async () => {
        const offset = src.casos.proxima;
        const proxima = await F.carregarQase(e, mem, 'casos', { offset, limite: 100 });
        if (proxima.erro) return; // Não mascarar falha com dados locais nem perder o que já foi consultado.
        if (proxima.proxima != null && proxima.proxima <= offset) { avisar(tr('O Qase devolveu uma página sem avanço. Atualize a consulta.'), true); return; }
        const unicos = new Map([...src.casos.itens, ...proxima.itens].map(c => [String(c.id), c]));
        mem.casos = { itens: [...unicos.values()], proxima: proxima.proxima, em: proxima.em };
        void mostrar('testes');
      }, { id: 'cat-carregar-mais', icone: 'mais' })) : null,
      c?.truncado ? DS.alerta('Leitura limitada: o repositório tem mais arquivos de teste do que o Prumo lê de uma vez.', 'aviso') : null,
      src.erroRuns ? DS.alerta(tr('Resultados locais indisponíveis. Atualize a consulta para tentar novamente.'), 'falha') : null,
      // Sem nenhum caso, o estado vazio já diz o erro do Qase: não repete a mesma falha numa faixa.
      src.casos?.erro && m.linhas.length ? DS.alerta(tr('Casos do Qase indisponíveis: {e}', { e: textoErro(src.casos.erro) }), 'falha') : null].filter(Boolean));
    // O observador montado num nó solto nunca dispara quando ele é ligado: o Chromium consome a entrega
    // inicial com o alvo fora do documento, então a área entra no observador já ligada. Sem isso
    // --rep-altura fica sem valor, a coluna cresce até o tamanho da lista, quem rola passa a ser a
    // página e a roda do mouse morria no overscroll-behavior: contain de um rolador sem alcance.
    // A espera é por tarefa, não por quadro: com a lista inteira no DOM (908 linhas, 53 mil px) o
    // navegador levou 384 s para entregar um único requestAnimationFrame, e a altura travava depois.
    let areaMontada = false;
    const medirArea = () => {
      if (!area.isConnected) { if (areaMontada) tamanho.disconnect(); return; }
      areaMontada = true;
      const no = layout(); if (!no) return;
      no.style.setProperty('--rep-altura', Math.max(0, window.innerHeight - no.getBoundingClientRect().top - 20) + 'px');
      aplicarColunas();
    };
    const tamanho = new ResizeObserver(medirArea); tamanho.observe(document.documentElement);
    const observarAreaQuandoMontar = (espera) => {
      if (area.isConnected) { tamanho.observe(area); medirArea(); return; }
      // Tarefas sem atraso nas primeiras 200 voltas; depois, a cada 100 ms por cerca de 20 s, para a tela que monta tarde (lista grande, disco lento).
      if (espera > 400) { tamanho.disconnect(); return; }
      setTimeout(() => observarAreaQuandoMontar(espera + 1), espera > 200 ? 100 : 0);
    };
    setTimeout(() => observarAreaQuandoMontar(0), 0); medirArea();
    area.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && f.sel && popFiltros.hidden) { ev.preventDefault(); fecharPainel(); } });
    const norm = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[@\-]/g, '');
    function passa(l) {
      const q = norm(f.q);
      if (q && !norm(l.titulo + ' ' + l.ids.join(' ') + ' ' + (l.caso ? l.caso.id + ' ' + (vq?.recurso.chave || '') + '-' + l.caso.id : '') + ' ' + l.impl.map((t) => t.arquivo + ' ' + t.titulo).join(' ') + ' ' + l.tags.join(' ')).includes(q)) return false;
      if (f.suite === 'sem-suite') { if (!(l.caso || l.local) || suitesBrutas.some((s) => s.key === suiteDe(l))) return false; }
      else if (f.suite && !suitesDescendentes(suitesBrutas, f.suite).has(suiteDe(l))) return false;
      for (const [k, , ops, teste] of CAMPOS) { const sel = f.filtros[k] || []; if (sel.length && !sel.some((v) => teste(l, v))) return false; }
      return true;
    }
    const iconeTipo = { qase: 'Q', local: 'P', codigo: '</>' };
    const abrirLinha = (l) => void selecionar(l);
    const linhaTabela = (l) => {
      const s = situacao(l); const dados = l.local?.dados; const bdd = (dados?.passos || []).some((p) => p.formato === 'bdd');
      const id = l.ids.join(' · ') || null;
      // A severidade é palavra, não bolinha: o nome do nível já estava escrito aqui, a bolinha só repetia a cor.
      const sevN = l.props?.severidade ?? null;
      const sevTxt = sevN ? rotuloQase(QASE_SEVERIDADE, sevN) : null;
      const partes = [{ v: id }, { v: tr(s.t) }, { v: dados?.passos?.length ? tr('{n} passo(s)', { n: dados.passos.length }) : null }, { v: sevTxt, sev: sevN }, ...l.tags.slice(0, 2).map((x) => ({ v: '@' + x }))].filter((p) => p.v);
      const detalhes = partes.map((p) => p.v).join(' · ');
      const origemTxt = { qase: 'Qase', local: tr('Prumo'), codigo: tr('Código') }[l.origem];
      const rotuloAbrir = tr('Abrir {t}. {o}{p}', { t: l.titulo, o: { qase: tr('Do Qase'), local: tr('Escrito no Prumo'), codigo: tr('Só no código') }[l.origem], p: l.pendente ? '. ' + tr('Ainda não está no Qase') : '' });
      // A linha inteira abre pelo botão sobreposto; o menu ⋯ fica acima dele, sem botão dentro de botão.
      return h('div', { class: 'rep-linha', 'data-tom': s.tom || '', 'data-teste': l.chave, ...(l.caso ? { 'data-caso': String(l.caso.id) } : {}), ...(l.local ? { 'data-caso-local': l.local.id } : {}), 'aria-current': f.sel === l.chave ? 'true' : null },
        h('button', { type: 'button', class: 'rep-linha-abrir', 'aria-label': rotuloAbrir, 'aria-current': f.sel === l.chave ? 'true' : null, onclick: () => abrirLinha(l) }),
        h('span', { class: 'rep-tipo', 'data-origem': l.origem, title: { qase: tr('Do Qase'), local: tr('Escrito no Prumo'), codigo: tr('Só no código') }[l.origem] }, iconeTipo[l.origem]),
        h('div', { class: 'rep-titulo' }, h('strong', {}, h('span', { class: 'rep-t', title: l.titulo }, l.titulo), bdd ? h('span', { class: 'rep-bdd' }, 'BDD') : null), h('span', { class: 'ds-sub', title: detalhes }, ...partes.flatMap((p, i) => [i ? ' · ' : null, p.sev ? h('span', { class: 'rep-sev', 'data-sev': String(p.sev) }, p.v) : p.v]))),
        h('span', { class: 'rep-marcas' }, l.pendente ? h('span', { class: 'rep-pend' }, DS.icone('subir'), tr('a publicar')) : null, l.impl.length ? h('span', { class: 'rep-marca', title: tr('Tem automação ligada') }, DS.icone('codigo')) : null, ...l.jira.slice(0, 1).map((k) => h('span', { class: 'rep-marca', 'data-jira': '', title: l.jira.join(', ') }, k)),
          l.res ? selo(l.res.status) : null), menuDoCaso(l));
    };
    const menuDoCaso = (l) => menuTres('Ações do caso', [
      ['Abrir', () => abrirLinha(l)],
      l.local || l.caso ? ['Editar', () => editar(l)] : null,
      l.pendente ? ['Publicar no Qase', () => abrirPublicar([l]), { desabilitado: !esc, motivo: 'Habilite a escrita no Qase em Projetos para publicar.' }] : null,
      l.local ? ['Remover', () => remover(l)] : l.caso ? ['Marcar como obsoleto no Qase', () => remover(l), { desabilitado: !esc, motivo: 'Habilite a escrita no Qase em Projetos.' }] : null]);
    const LOTE = 60;
    const blocoDeLinhas = (ls, id) => { const caixa = h('div', { class: 'rep-lista', ...(id ? { id } : {}) }); let n = 0;
      const mais = () => { caixa.querySelector('.rep-mais')?.remove(); ls.slice(n, n + LOTE).forEach((l) => caixa.append(linhaTabela(l))); n = Math.min(ls.length, n + LOTE);
        if (n < ls.length) caixa.append(h('button', { type: 'button', class: 'rep-mais', onclick: mais }, tr('Mostrar mais ({n})', { n: ls.length - n }))); };
      mais(); return caixa; };
    function desenhar() {
      f.q = busca.input.value.trim();
      // Sem busca, filtro nem suíte escolhida, a lista mostra as suítes e cada uma abre para os seus casos (como no Qase).
      // Sem nenhuma suíte definida, os testes avulsos vão para um grupo provisório "Casos sem suíte" para não ficarem soltos na listagem.
      f.agrupar = (!suitesBrutas.length || (suitesBrutas.length && !f.suite && !f.q && !ativos().length)) ? 'suite' : ''; f.gAbertos ||= {};
      const vis = m.linhas.filter(passa);
      // Com um caso aberto a árvore some em janelas médias: o nome da suíte escolhida fica junto da contagem.
      const nomeDaSuite = f.suite === 'sem-suite' ? tr('Sem suíte') : f.suite?.startsWith('f:') ? f.suite.slice(2).split('/').at(-1) : f.suite ? suitesBrutas.find((x) => x.key === f.suite)?.titulo : null;
      const kpi = (n, rot, tom) => h('span', { class: 'rep-kpi', 'data-tom': tom || null, 'data-zero': n ? null : '' }, h('b', {}, String(n)), h('span', {}, tr(rot)));
      contagem.replaceChildren(
        h('span', { class: 'rep-contagem-texto' }, tr('{a} de {b}', { a: vis.length, b: m.linhas.length }) + (nomeDaSuite ? ' · ' + nomeDaSuite : '')),
        h('span', { class: 'rep-kpis' },
          kpi(m.linhas.filter((l) => l.local).length, 'no Prumo', 'local'),
          kpi(m.linhas.filter((l) => l.impl.length || l.execucao === 'automatizado').length, 'automatizados', 'ok'),
          kpi(m.linhas.filter((l) => l.jira.length).length, 'com Jira', 'jira'),
          pendentes.length ? kpi(pendentes.length, 'a publicar', 'aviso') : null));
      if (!m.linhas.length) {
        // Diz o que cada fonte conectada devolveu: com Qase e pasta ligados, falar só da pasta escondia a consulta ao Qase.
        const erroQase = vq && src.casos?.erro; const manual = e.manualAtivo !== false;
        const partes = [vq ? (erroQase ? tr('Qase · {k}: não foi possível consultar ({e}).', { k: vq.recurso.chave, e: textoErro(src.casos.erro) }) : tr('Qase · {k}: nenhum caso retornado.', { k: vq.recurso.chave })) : null,
          c ? tr('Pasta vinculada: nenhum arquivo de teste encontrado.') : null, manual ? tr('Prumo: nenhum caso local ainda.') : tr('Manual/Prumo desligado neste projeto: não dá para escrever nem importar cenários.'), manual || vq ? tr('Use Criar para escrever o primeiro cenário.') : null].filter(Boolean);
        const estadoVazio = DS.estadoTela(erroQase ? 'erro' : 'vazio', erroQase ? 'Não foi possível consultar o Qase' : 'Nenhum teste encontrado', partes.join(' '), [manual ? null : DS.acao('Ligar Manual/Prumo', async () => { const r = await chamar(() => api.espacoManual(e.id, true)); if (r) { await atualizarEspaco(e); delete mem.catalogo; void mostrar('testes'); } }, { id: 'cat-ligar-manual', primaria: true, compacto: true }), erroQase ? DS.acao('Tentar novamente', () => { delete mem.casos; void mostrar('testes'); }, { id: 'cat-vazio-atualizar', icone: 'atualizar', compacto: true }) : null]);
        lista.replaceChildren(erroQase ? estadoVazio : comOrb(estadoVazio)); return;
      }
      if (!vis.length) { lista.replaceChildren(DS.estadoTela('vazio', 'Nenhum teste para este filtro.', null, [DS.acao('Limpar filtros', () => { f.q = ''; busca.input.value = ''; f.suite = ''; f.filtros = {}; desenharArvore(); desenharFiltros(); desenhar(); busca.input.focus(); }, { compacto: true })])); return; }
      const grupos = new Map(); const nomeDaSuiteDe = (l) => { const k = suiteDe(l); return k === '' || k === 'q:' ? tr('Casos sem suíte') : k.startsWith('f:') ? (k.slice(2).split('/').at(-1) || tr('Casos sem suíte')) : (suitesBrutas.find((x) => x.key === k)?.titulo || tr('Casos sem suíte')); };
      const chaveDe = (l) => (f.agrupar === 'suite' ? [nomeDaSuiteDe(l)] : f.agrupar === 'tag' ? (l.tags.length ? l.tags.map((t) => '@' + t) : [tr('Sem tag')]) : f.agrupar === 'feature' ? [l.feature || (l.caso ? tr('Somente no Qase') : tr('Sem feature'))] : f.agrupar === 'nivel' ? (l.niveis.length ? l.niveis.map((n) => tr(nomesNivel[n])) : [tr('Sem código')]) : ['']);
      for (const l of vis) for (const k of chaveDe(l)) { if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); }
      const porSuite = f.agrupar === 'suite';
      lista.replaceChildren(...[...grupos.entries()].sort((a, b) => (porSuite ? a[0].localeCompare(b[0]) : b[1].length - a[1].length)).map(([k, ls]) => {
        if (!k) return blocoDeLinhas(ls, 'cat-tabela');
        // O grupo abre por padrão: fechado, a tela mostrava "3 de 3" sem nenhuma linha, como se o projeto estivesse vazio.
        const d = h('details', { class: 'ds-grupo-testes feature-testes', open: porSuite ? f.gAbertos[k] !== false : true, 'data-grupo': k, 'data-feature': k }, h('summary', {}, h('strong', {}, k), h('span', { class: 'ds-n' }, String(ls.length))), porSuite && f.gAbertos[k] === false ? null : blocoDeLinhas(ls));
        // Suíte recolhida não monta as linhas: abre sob demanda, como a árvore do Qase.
        if (porSuite) d.addEventListener('toggle', () => { f.gAbertos[k] = d.open; if (d.open && d.children.length < 2) d.append(blocoDeLinhas(ls)); });
        return d;
      }));
    }
    // Arrastar: cenário do Prumo cai numa suíte do Prumo (ou em "Sem suíte"); suíte do Prumo cai dentro de outra ou no título "Suítes" (volta à raiz). Itens do Qase não se movem.
    const suitesLocais = src.locais?.suites || []; let arrastando = null;
    const alvoDe = (no) => no?.closest?.('[data-chave]')?.dataset.chave;
    const destinoValido = (chave) => !!arrastando && (arrastando.tipo === 'caso' ? (chave === 'sem-suite' || chave?.startsWith('l:')) : (chave === '' || chave === 'sem-suite' || (chave?.startsWith('l:') && chave.slice(2) !== arrastando.id)));
    const marcarArrastavel = (ev) => {
      const caso = ev.target.closest?.('.rep-linha[data-caso-local], .rep-suite-caso'); const suite = ev.target.closest?.('.rep-suite-linha');
      const linhaDoCaso = caso && m.linhas.find((l) => l.chave === (caso.dataset.teste)); const chaveSuite = suite && alvoDe(suite);
      if (linhaDoCaso?.local && !linhaDoCaso.caso) caso.draggable = true; else if (chaveSuite?.startsWith('l:') && !suite.closest('.rep-suite-casos')) suite.draggable = true;
    };
    area.addEventListener('pointerdown', marcarArrastavel);
    area.addEventListener('dragstart', (ev) => {
      const caso = ev.target.closest?.('.rep-linha[data-caso-local], .rep-suite-caso'); const suite = ev.target.closest?.('.rep-suite-linha');
      if (caso?.draggable) arrastando = { tipo: 'caso', id: m.linhas.find((l) => l.chave === caso.dataset.teste)?.local?.id };
      else if (suite?.draggable) arrastando = { tipo: 'suite', id: alvoDe(suite).slice(2) };
      else return;
      ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', arrastando.id);
    });
    const limparAlvos = () => { for (const x of arvore.querySelectorAll('[data-alvo]')) x.removeAttribute('data-alvo'); };
    arvore.addEventListener('dragover', (ev) => { const linha = ev.target.closest('.rep-suite-linha, .rep-arvore-topo'); limparAlvos(); if (linha && destinoValido(alvoDe(linha))) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; linha.setAttribute('data-alvo', ''); } });
    area.addEventListener('dragend', () => { arrastando = null; limparAlvos(); });
    arvore.addEventListener('drop', async (ev) => {
      const linha = ev.target.closest('.rep-suite-linha, .rep-arvore-topo'); const chave = alvoDe(linha); const item = arrastando; limparAlvos(); arrastando = null;
      if (!item || !linha || !destinoValido(chave)) return; ev.preventDefault();
      const destino = chave.startsWith('l:') ? chave.slice(2) : null;
      let r;
      if (item.tipo === 'caso') { const l = m.linhas.find((x) => x.local?.id === item.id); if (!l || (l.local.suiteLocalId ?? null) === destino) return; r = await api.casoLocalSalvar({ espacoId: e.id, id: l.local.id, dados: l.local.dados, suiteLocalId: destino }); }
      else { const s = suitesLocais.find((x) => x.id === item.id); if (!s || (s.paiId ?? null) === destino) return; r = await api.suiteLocalSalvar({ espacoId: e.id, id: s.id, titulo: s.titulo, descricao: s.descricao, paiId: destino }); }
      if (!r.ok) { avisar(textoErro(r.error), true); return; }
      avisar(item.tipo === 'caso' ? tr('Cenário movido.') : tr('Suíte movida.')); if (destino) f.abertas[chave] = true; await atualizarEspaco(e); delete mem.catalogo; void mostrar('testes');
    });
    desenharArvore();
    busca.input.addEventListener('input', desenhar);
    if (f.sel) { const atual = m.linhas.find((l) => l.chave === f.sel); if (atual) void selecionar(atual); else f.sel = ''; }
    desenhar();
  }

  // ======================= Código (visão de IDE) =======================
  function abrirNoCodigo(e, arquivo, linha) { window.PrumoIDE?.abrirNoCodigo(e, arquivo, linha); }
  // Salvar pede a confirmação nativa do Windows e só grava se o arquivo não mudou fora do Prumo; o fim de linha original é preservado pelo backend.
  const lerArquivoLocal = async (leitor, e, arquivo) => { const r = await leitor(e.id, arquivo); return r.ok ? { ok: true, ...r.data } : { ok: false, erro: r.error }; };
  /** Arquivo do GitHub: sempre somente leitura, mas com o realce do editor. */
  const lerArquivoDoGithub = (e) => async (arquivo) => {
    const res = await api.servicoConsultar(e.id, 'github', 'arquivos', {}, arquivo); if (!res.ok) return { ok: false, erro: res.error };
    const f = res.data.dados; return f?.conteudo == null ? { ok: true, vazio: f?.conteudoOmitido || 'Conteúdo indisponível' } : { ok: true, conteudo: f.conteudo, editavel: false, destacar: true, hash: null, linhas: f.conteudo.split(/\r?\n/).length };
  };
  /** Testes que o catálogo do código informa por arquivo (o mesmo catálogo da tela de Testes; nada é inventado). */
  async function catalogoDoCodigo(e) { const mem = memoriaDaTela('testes', e.id); mem.catalogo ||= await api.testesCatalogo(e.id).then((r) => (r.ok ? r.data : { erro: r.error })); return mem.catalogo.catalogo?.features || null; }
  const catalogoParaIde = (e) => ({
    testesDoArquivo: async (arquivo) => { const features = await catalogoDoCodigo(e); if (!features) return null; return (features.find((f) => f.arquivo === arquivo)?.testes || []).map((t) => ({ linha: t.linha, titulo: t.titulo, chips: [chipNivel(t.tipo), ...t.tags.map(chipTag), ...(t.qase || []).map((q) => h('span', { class: 'ds-chip' }, 'Qase ' + q))] })); },
    arquivosDeTeste: async () => (await catalogoDoCodigo(e))?.map((f) => ({ arquivo: f.arquivo, total: f.testes.length })) || null
  });
  const blocosDoPipeline = (p) => [h('div', { class: 'ds-bloco' }, h('h3', { class: 'ds-h' }, tr('Pipeline')), h('p', { class: 'ds-texto' }, h('strong', {}, p.nome || p.arquivo)), p.arquivo ? h('p', { class: 'ds-sub' }, p.arquivo) : null),
    DS.bloco('Quando roda', p.eventos.length ? h('div', { class: 'ds-chips' }, p.eventos.map((x) => DS.chip(x))) : h('p', { class: 'suave' }, tr('Eventos não identificados no arquivo.'))),
    DS.bloco('Jobs', p.jobs.length ? h('ol', { class: 'ds-lista' }, p.jobs.map((j) => h('li', {}, j))) : h('p', { class: 'suave' }, tr('Nenhum job identificado.')))];

  /** CI/CD remoto: lista somente workflows do GitHub, nunca todos os arquivos do projeto. */
  async function pipelinesDoGithub(e, mem, corpo) {
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide-pipelines-github', rotuloArvore: tr('Workflows do GitHub'), recursos: {}, lerArquivo: lerArquivoDoGithub(e),
      aoAtivar: (arquivo) => { mem.pipe = { arquivo }; },
      barra: [e.pastaLocal ? DS.acao('Pipelines locais', () => { mem.pipeFonte = 'local'; void mostrar('testes'); }, { compacto: true }) : DS.acao('Trazer para editar', () => trazerDoGithub(e, false), { primaria: true, compacto: true })],
      lateral: (aba) => [DS.bloco('GitHub', h('p', { class: 'ds-texto' }, 'Versão remota — somente leitura. Para editar, trabalhe no clone local; publicar exige envio ao GitHub.')), ...(aba?.doc ? blocosDoPipeline(window.PrumoIde.resumoDoWorkflow(aba.doc.getValue())) : [])],
      vazio: { titulo: 'Selecione um workflow', descricao: 'Os arquivos publicados no GitHub aparecem à esquerda.' } });
    wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, 'GitHub · .github/workflows'), DS.carregando('Lendo workflows…'));
    const r = await api.servicoConsultar(e.id, 'github', 'arquivos', {}, '.github/workflows');
    if (!r.ok) { wb.definirArvore(DS.estadoTela('vazio', 'Sem workflows publicados', 'A pasta .github/workflows não existe ou não está acessível no repositório vinculado.', [], { compacto: true })); return; }
    const arquivos = (Array.isArray(r.data.dados) ? r.data.dados : []).filter((x) => x.tipo === 'file' && /\.ya?ml$/i.test(x.nome));
    if (!arquivos.length) { wb.definirArvore(DS.estadoTela('vazio', 'Nenhum pipeline publicado no GitHub.', null, [], { compacto: true })); return; }
    wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, 'GitHub · .github/workflows'), ...arquivos.map((x) => wb.botaoArquivo(x.caminho, x.nome)));
    await wb.abrir(arquivos[0].caminho);
  }
  // Pipelines CI/CD: os workflows do GitHub Actions do MESMO repositório vinculado ao projeto (pasta local), para ler e editar.
  // Salvar altera só o arquivo local; o pipeline passa a valer no GitHub depois que a pessoa enviar o repositório.
  const MODELO_PIPELINE = (nome) => `name: ${nome}\non:\n  push:\n    branches: [main]\n  pull_request:\njobs:\n  testes:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci\n      - run: npm test\n`;
  async function telaPipelines(e, mem, corpo) {
    const vg = vinc(e, 'github');
    if (vg && (mem.pipeFonte === 'github' || !e.pastaLocal)) return pipelinesDoGithub(e, mem, corpo);
    if (!e.pastaLocal) {
      corpo.append(DS.estadoTela('vazio', 'Vincule a pasta do repositório', 'Os pipelines (.github/workflows) são lidos e editados na pasta do repositório vinculada ao projeto. Vincule a pasta em Projetos.', [...(vg ? [DS.acao('Trazer o repositório do GitHub', () => trazerDoGithub(e, false), { id: 'ide-trazer', primaria: true })] : []), DS.acao('Abrir Projetos', () => mostrar('projetos'))], { id: 'pipe-sem-pasta', compacto: true }));
      if (vg || e.vinculos.length) { const legado = h('div', { id: 'pipe-github' }); corpo.append(legado); await montarAutomacoes(legado); semTitulo(legado); }
      return;
    }
    const dados = await chamar(() => api.testesPipelines(e.id)); if (!dados) return;
    const execucoes = vg ? DS.acao('Execuções no GitHub', () => { const alvo = h('div', { id: 'pipe-github' }); DS.modal('Execuções no GitHub Actions', alvo, { tamanho: 'lg' }); montarAutomacoes(alvo).then(() => semTitulo(alvo)); }, { id: 'pipe-github-abrir', compacto: true }) : null;
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide-pipelines', rotuloArvore: tr('Pipelines do repositório'), recursos: { git: true }, ...catalogoParaIde(e),
      lerArquivo: (arquivo) => lerArquivoLocal(api.testesArquivo, e, arquivo), gravar: (arquivo, texto, hash) => api.testesGravar(e.id, arquivo, texto, hash),
      aoAtivar: (arquivo) => { mem.pipe = { arquivo }; },
      aoSalvar: async () => { const d = await chamar(() => api.testesPipelines(e.id)); if (d) dados.pipelines = d.pipelines; },
      barra: [vg ? DS.acao('Ver no GitHub', () => { mem.pipeFonte = 'github'; void mostrar('testes'); }, { compacto: true }) : null, DS.acao('Novo pipeline', () => novoPipeline(), { id: 'pipe-novo', compacto: true, icone: 'mais' }), DS.acao('Executor das automações', () => abrirExecutor(e), { id: 'pipe-executor', compacto: true })], executarExtra: [execucoes],
      lateral: (aba) => { const p = aba && dados.pipelines.find((x) => x.arquivo === aba.arquivo); return [...(p ? blocosDoPipeline(p) : []), DS.info('Salvar altera só o arquivo deste computador. O pipeline passa a valer no GitHub depois que você enviar o repositório.')]; },
      vazio: dados.pipelines.length ? undefined : { titulo: 'Nenhum pipeline neste repositório', descricao: 'Não há arquivos em .github/workflows. Use "Novo pipeline" para criar o primeiro.' } });
    wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, tr('{n} pipeline(s)', { n: dados.pipelines.length })), ...dados.pipelines.map((p) => wb.botaoArquivo(p.arquivo, p.nome, p.arquivo.replace('.github/workflows/', ''))));
    function novoPipeline() {
      const nome = h('input', { id: 'pipe-novo-nome', maxlength: 60, placeholder: 'ci.yml' }); const titulo = h('input', { id: 'pipe-novo-titulo', maxlength: 80, value: 'CI' });
      DS.modal('Novo pipeline', [h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Nome do arquivo em .github/workflows', nome, { inteiro: true, ajuda: 'Termina em .yml ou .yaml, sem subpastas.' }), DS.campo('Nome do pipeline', titulo, { inteiro: true })),
        DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Criar…', async () => {
          const n = nome.value.trim(); if (!n) { avisar(tr('Informe o nome do arquivo.'), true); return; }
          const arquivo = '.github/workflows/' + n; const r = await chamar(() => api.testesGravar(e.id, arquivo, MODELO_PIPELINE(titulo.value.trim() || 'CI'), null)); if (!r || r.canceled) return;
          DS.fecharModal(); mem.pipe = { arquivo: r.arquivo }; void mostrar('testes');
        }, { id: 'pipe-novo-criar', primaria: true }))], { tamanho: 'md' });
      nome.focus();
    }
    const alvo = mem.pipe?.arquivo && dados.pipelines.some((x) => x.arquivo === mem.pipe.arquivo) ? mem.pipe.arquivo : dados.pipelines[0]?.arquivo; if (alvo) await wb.abrir(alvo);
  }

  /** O repositório vinculado é a fonte da IDE, não o catálogo de automações. */
  async function telaCodigo(e, mem, corpo) {
    const vg = vinc(e, 'github');
    if (!e.pastaLocal && !vg) {
      corpo.append(DS.estadoTela('vazio', 'Nenhum repositório vinculado', 'Vincule uma pasta local ou um repositório GitHub em Projetos para explorar e editar o código.', [DS.acao('Criar projeto do zero', () => window.PrumoCodigo.criar(e), { primaria: true }), DS.acao('Usar pasta existente', () => window.PrumoCodigo.origem(e)), DS.acao('Abrir Projetos', () => mostrar('projetos'))]));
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
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide', rotuloArvore: tr('Pastas e arquivos do repositório'), recursos: { buscar: true, git: true }, ...catalogoParaIde(e),
      lerArquivo: (arquivo) => lerArquivoLocal(api.ideArquivo, e, arquivo), gravar: (arquivo, texto, hash) => api.ideGravar(e.id, arquivo, texto, hash),
      aoSalvar: atualizarPublicacao,
      aoAtivar: (arquivo, linha) => { mem.ide = { arquivo, linha }; }, recarregarArvore: atualizarArvore,
      carregarArvore: async (caminho, offset = 0) => { const r = await api.ideArvore(e.id, caminho, { limite: 200, offset }); return r.ok ? r.data : { arvore: [] }; },
      estadoDoEnvio: envioEstado,
      acoesDoProjeto: [[tr('Código do projeto'), () => { if (wb.temAlteracoes()) { avisar(tr('Salve os arquivos antes de trocar a origem do código.'), true); return; } window.PrumoCodigo.origem(e); }], [tr('Publicar no GitHub'), () => { if (wb.temAlteracoes()) { avisar(tr('Salve os arquivos antes de enviar ao GitHub.'), true); return; } window.PrumoCodigo.publicar(e); }]],
      criarArquivo: (rel) => api.ideGravar(e.id, rel, '', null),
      terminal: { pasta: e.pastaLocal, executar: (comando) => api.ideComandoExecutar(e.id, comando), saida: (id, desde) => api.ideComandoSaida(id, desde), parar: (id) => api.ideComandoParar(id) } });
    function desenharArvore() {
      wb.definirArvore(h('p', { class: 'ds-doc-grupo' }, dados.pasta + ' — ' + dados.quantidade + ' itens'),
        dados.truncado ? DS.alerta('A árvore atingiu o limite seguro de itens; algumas pastas não foram exibidas.', 'aviso') : null,
        dados.proximoOffset == null ? null : DS.acao('Carregar mais itens', async () => {
          const r = await api.ideArvore(e.id, '', { limite: 200, offset: dados.proximoOffset });
          if (!r.ok) { avisar(r.error, true); return; }
          dados.arvore.push(...r.data.arvore); dados.proximoOffset = r.data.proximoOffset; desenharArvore();
        }, { compacto: true }), ...wb.arvore(dados.arvore));
      wb.filtrar();
    }
    async function atualizarArvore() {
      const r = await api.ideArvore(e.id, '', { limite: 200, offset: 0 });
      if (r.ok) { dados.arvore = r.data.arvore; dados.quantidade = r.data.quantidade; dados.truncado = r.data.truncado; dados.proximoOffset = r.data.proximoOffset; desenharArvore(); }
    }
    desenharArvore(); void atualizarPublicacao();
    if (mem.ide?.arquivo) await wb.abrir(mem.ide.arquivo, mem.ide.linha);
  }
  async function codigoGithub(e, vg, corpo) {
    const wb = window.PrumoIde.montar(corpo, { e, id: 'ide', rotuloArvore: tr('Arquivos do repositório'), recursos: {}, lerArquivo: lerArquivoDoGithub(e),
      acaoPrincipal: { titulo: 'Repositório do GitHub em leitura', descricao: 'Você pode navegar e abrir os arquivos. Para editar, criar testes e usar o terminal, traga uma cópia para este computador.', rotulo: tr('Trazer o repositório do GitHub'), fn: () => trazerDoGithub(e, false) } });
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
  /** Bloco "Código que implementa" no modal do caso (usa o catálogo já carregado ou carrega). */
  function blocoCodigoDoCaso(e, id) {
    const alvo = h('div', {}, h('p', { class: 'suave' }, tr('Procurando anotações no código…')));
    void (async () => { if (!e.pastaLocal) { alvo.replaceChildren(h('p', { class: 'suave' }, tr('Vincule a pasta do repositório para localizar o código deste caso.'))); return; }
      const src = await fontes(e); const vq = vinc(e, 'qase'); const declarados = relacoesDe(e, ['qase'], id).map((x) => outroLado(x, ['qase'], id)).filter((x) => x.tipo === 'automacao').map((x) => x.id); const impl = []; for (const f of src.cat?.catalogo?.features || []) for (const t of f.testes) if (casaQase(vq, t.qase || [], id) || declarados.includes(f.arquivo + ':' + t.linha)) impl.push({ ...t, arquivo: f.arquivo });
      alvo.replaceChildren(impl.length ? h('ul', { class: 'ds-lista' }, impl.map((t) => h('li', {}, h('button', { type: 'button', class: 'ds-link seta', onclick: () => abrirNoCodigo(e, t.arquivo, t.linha) }, t.arquivo + ':' + t.linha), h('span', { class: 'ds-sub' }, t.titulo), h('span', { class: 'ds-chips' }, chipNivel(t.tipo), ...t.tags.map(chipTag)))))
        : h('p', { class: 'suave' }, tr('Nenhum teste do código anota este caso (qase({id}) ou "Qase: {id}").', { id }))); })();
    return DS.bloco('Código que implementa', alvo);
  }
  window.PrumoTestes = Object.freeze({ blocoCodigoDoCaso, criarCenarioDoTicket: (e, ticket) => {
    const jira = vinc(e, 'jira');
    if (!jira || !ticket.chave.startsWith(jira.recurso.chave + '-') || estado.espaco?.id !== e.id) { avisar(tr('Selecione o projeto deste ticket antes de criar o cenário.'), true); return; }
    memoriaDaTela('testes', e.id).editor = { ...(e.manualAtivo === false ? { direto: true } : {}), ticket };
    (estado.sub ||= {}).testes = 'repositorio'; DS.fecharModal(); void mostrar('testes');
  } });
})();
