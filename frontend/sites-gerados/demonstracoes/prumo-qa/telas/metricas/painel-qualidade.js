/** Painel lateral de configuração de qualidade: gráfico de radar e medidores de 1 a 10. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  let drawerAberto = false;
  let configuracaoAtual = null;
  let grauAtual = null;

  const LARGURA_MIN = 380, LARGURA_PADRAO = 600;
  const larguraMaxima = () => Math.min(1100, Math.round(window.innerWidth * 0.85));
  const limitarLargura = (v) => Math.max(LARGURA_MIN, Math.min(larguraMaxima(), Math.round(v)));
  function aplicarLargura(v, salvar = true) {
    const largura = limitarLargura(v);
    document.documentElement.style.setProperty('--qualidade-largura', largura + 'px');
    document.getElementById('drawer-alca')?.setAttribute('aria-valuenow', String(largura));
    if (salvar) { try { localStorage.setItem('prumo-qualidade-largura', String(largura)); } catch { /* sem armazenamento */ } }
    return largura;
  }
  function larguraSalva() { try { const v = Number(localStorage.getItem('prumo-qualidade-largura')); return v > 0 ? v : LARGURA_PADRAO; } catch { return LARGURA_PADRAO; } }

  /** Alça na borda esquerda: arrastar com o mouse, setas do teclado e duplo clique para voltar ao tamanho padrão. */
  function ligarAlca(alca) {
    alca.addEventListener('pointerdown', (e) => {
      e.preventDefault(); alca.setPointerCapture(e.pointerId); document.body.classList.add('drawer-redimensionando');
      const mover = (ev) => aplicarLargura(window.innerWidth - ev.clientX, false);
      const soltar = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); document.body.classList.remove('drawer-redimensionando'); aplicarLargura(parseInt(getComputedStyle(document.documentElement).getPropertyValue('--qualidade-largura'), 10) || LARGURA_PADRAO); };
      alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar);
    });
    alca.addEventListener('keydown', (e) => {
      const atual = Number(alca.getAttribute('aria-valuenow')) || LARGURA_PADRAO; const passo = e.shiftKey ? 80 : 24;
      if (e.key === 'ArrowLeft') { e.preventDefault(); aplicarLargura(atual + passo); } else if (e.key === 'ArrowRight') { e.preventDefault(); aplicarLargura(atual - passo); }
      else if (e.key === 'Home') { e.preventDefault(); aplicarLargura(LARGURA_MIN); } else if (e.key === 'End') { e.preventDefault(); aplicarLargura(larguraMaxima()); }
    });
    alca.addEventListener('dblclick', () => aplicarLargura(LARGURA_PADRAO));
    window.addEventListener('resize', () => { if (drawerAberto) aplicarLargura(larguraSalva(), false); });
  }

  function criarDrawer() {
    const drawer = document.createElement('aside');
    drawer.id = 'drawer-qualidade';
    drawer.setAttribute('role', 'complementary');
    drawer.setAttribute('aria-label', tr('Qualidade'));
    drawer.inert = true; // fechado: fora da ordem de Tab e da árvore de acessibilidade
    drawer.innerHTML = `
      <div id="drawer-alca" class="drawer-alca" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${tr('Ajustar a largura do painel')}" aria-valuemin="${LARGURA_MIN}" aria-valuemax="1100" aria-valuenow="${LARGURA_PADRAO}" title="${tr('Arraste para ajustar a largura. Duplo clique volta ao padrão.')}"></div>
      <div class="drawer-header">
        <h3>${tr('Qualidade')}</h3>
        <div class="drawer-header-acoes">
          <button type="button" id="drawer-engrenagem" class="v36-btn-icone qp-icone" aria-label="${tr('Configurar a qualidade')}" title="${tr('Configurar a qualidade')}" aria-pressed="false"></button>
          <button type="button" class="drawer-fechar v36-btn-icone qp-icone" aria-label="${tr('Fechar')}" title="${tr('Fechar')}"></button>
        </div>
      </div>
      <div class="drawer-conteudo">
        <div id="drawer-projeto"></div>
        <div id="drawer-config" hidden>
          <div id="drawer-config-projeto"></div>
          <details class="qp-parametros"><summary><strong>${tr('Grau de Qualidade do Prumo')}</strong><small>${tr('mede o próprio aplicativo Prumo, não o seu projeto')}</small></summary>
            <div class="drawer-prumo">
              <div id="selo-prumo" class="drawer-selo"></div>
              <div class="drawer-prumo-texto">
                <p class="drawer-score"><span class="drawer-score-letra" id="drawer-letra">—</span><span class="drawer-score-numero" id="drawer-nota">—/100</span></p>
                <div id="grafico-prumo" class="drawer-barras"></div>
              </div>
            </div>
            <div class="drawer-medidores">
              <h4>${tr('Importância das dimensões')}</h4>
              <p class="drawer-desc">${tr('Ajuste de 1 a 10 a importância de cada dimensão na nota final.')}</p>
              <div id="medidores-container"></div>
            </div>
            <p id="drawer-aviso-config" class="drawer-desc" hidden>${tr('Estes valores valem para a próxima medição do Prumo; a nota acima é da última vez que a equipe rodou.')}</p>
            <div id="drawer-parametros"></div>
            <div class="drawer-acoes">
              <button type="button" id="drawer-restaurar">${tr('Restaurar padrão')}</button>
              <button type="button" id="drawer-salvar" class="primario">${tr('Salvar')}</button>
            </div>
          </details>
        </div>
      </div>
    `;
    document.body.appendChild(drawer);
    drawer.querySelector('.drawer-fechar').append(DS.icone('fechar'));
    drawer.querySelector('#drawer-engrenagem').append(DS.icone('engrenagem'));

    drawer.querySelector('.drawer-fechar').addEventListener('click', fecharDrawer);
    drawer.querySelector('#drawer-engrenagem').addEventListener('click', () => (configurando ? mostrarMedicao() : mostrarConfiguracao()));
    drawer.querySelector('#drawer-restaurar').addEventListener('click', restaurarPadrao);
    drawer.querySelector('#drawer-salvar').addEventListener('click', salvarConfiguracao);
    ligarAlca(drawer.querySelector('#drawer-alca'));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawerAberto && !drawer.querySelector('#drawer-alca:focus')) fecharDrawer();
    });
  }

  let configurando = false;
  function alternarVista(config) {
    configurando = config;
    const drawer = document.getElementById('drawer-qualidade'); if (!drawer) return;
    drawer.querySelector('#drawer-projeto').hidden = config; drawer.querySelector('#drawer-config').hidden = !config;
    const botao = drawer.querySelector('#drawer-engrenagem'); botao.setAttribute('aria-pressed', String(config));
    drawer.querySelector('.drawer-header h3').textContent = tr(config ? 'Configurar a qualidade' : 'Qualidade');
  }
  function mostrarMedicao() { alternarVista(false); mostrarQualidadeDoProjeto(); }
  // Trocar de projeto com o drawer aberto chama mostrarConfiguracao() sem visão: sem isso, a aba sempre voltava para "Código", mesmo vindo de "Testes" ou "Prumo".
  let visaoConfigAtual = 'codigo';
  function mostrarConfiguracao(visao = visaoConfigAtual) {
    visaoConfigAtual = visao;
    alternarVista(true);
    document.querySelector('#drawer-qualidade .drawer-conteudo')?.scrollTo(0, 0);
    const alvo = document.getElementById('drawer-config-projeto');
    // A visão Prumo não configura "este projeto": a engrenagem some do formulário de código/testes e abre direto o Grau de Qualidade do Prumo, que já existe mais abaixo.
    if (visao === 'prumo') {
      if (alvo) alvo.replaceChildren();
      const detalhes = document.querySelector('#drawer-qualidade .qp-parametros');
      if (detalhes) { detalhes.open = true; detalhes.scrollIntoView({ block: 'start' }); }
    } else if (alvo && typeof painelDeConfiguracaoDaQualidade === 'function' && estado.espaco) {
      alvo.replaceChildren(painelDeConfiguracaoDaQualidade(estado.espaco, visao, { aoVoltar: mostrarMedicao, aoSalvar: mostrarMedicao }));
    } else if (alvo) {
      alvo.replaceChildren(DS.estadoTela('bloqueado', 'Escolha um projeto para configurar a qualidade', 'A configuração é guardada por projeto. Selecione um projeto de qualidade no menu superior.', [], { compacto: true }));
    }
    carregarDados();
  }

  function abrirDrawer(config = false, visao) {
    const drawer = document.getElementById('drawer-qualidade');
    if (!drawer) return;
    aplicarLargura(larguraSalva(), false);
    drawer.inert = false;
    drawer.classList.add('aberto');
    drawerAberto = true;
    document.body.classList.add('drawer-aberto');
    document.getElementById('btn-qualidade-lateral')?.setAttribute('aria-expanded', 'true');
    drawer.querySelector('.drawer-fechar')?.focus();
    if (config) mostrarConfiguracao(visao); else mostrarMedicao();
  }

  function fecharDrawer() {
    const drawer = document.getElementById('drawer-qualidade');
    if (!drawer) return;
    drawer.classList.remove('aberto');
    drawer.inert = true;
    drawerAberto = false;
    document.body.classList.remove('drawer-aberto');
    const botao = document.getElementById('btn-qualidade-lateral');
    botao?.setAttribute('aria-expanded', 'false');
    if (drawer.contains(document.activeElement) || document.activeElement === document.body) botao?.focus();
  }

  /** Qualidade do projeto em exibição (código e testes); refeita ao abrir e quando o projeto do seletor muda com o painel aberto. */
  function mostrarQualidadeDoProjeto() {
    const alvo = document.getElementById('drawer-projeto');
    if (alvo && typeof blocoDaQualidadeDoProjeto === 'function') alvo.replaceChildren(blocoDaQualidadeDoProjeto(estado.espaco));
  }

  async function carregarDados() {
    try {
      const [configRes, equipeRes] = await Promise.all([
        api.qualidadeConfiguracaoObter(),
        api.metricasEquipe()
      ]);
      if (configRes.ok) configuracaoAtual = configRes.data;
      else avisar(textoErro(configRes.error), true);
      if (equipeRes.ok && equipeRes.data.grau) grauAtual = equipeRes.data.grau;
      renderizarMedidores();
      renderizarParametros();
      renderizarGraficosDoPrumo();
    } catch (e) {
      avisar(tr('Falha ao carregar: ') + String(e?.message || e), true);
    }
  }

  /** Um parâmetro da nota que hoje só existia no arquivo de configuração: rótulo, campo numérico e o valor atual. */
  function linhaNumero(rotulo, valor, min, max, aoMudar) {
    const campo = h('input', { type: 'number', class: 'drawer-param-numero', min: String(min), max: String(max), value: String(valor), inputmode: 'numeric', 'aria-label': rotulo,
      oninput: () => { const n = Number(campo.value); if (Number.isInteger(n) && n >= min && n <= max) aoMudar(n); } });
    return h('label', { class: 'drawer-param-linha' }, h('span', {}, rotulo), campo);
  }
  function linhaCaixa(rotulo, marcado, aoMudar) {
    return h('label', { class: 'drawer-param-caixa' }, h('input', { type: 'checkbox', checked: marcado ? true : null, 'aria-label': rotulo, onchange: (e) => aoMudar(e.target.checked) }), h('span', {}, rotulo));
  }
  /** Limiares de letra, severidade, limite de linhas e pastas contadas: sem isto a pessoa ajusta só o peso, e o resto fica preso no arquivo. */
  function desenharParametros(config, aoMudar) {
    const LIMIAR = ['A', 'B', 'C', 'D'];
    const SEVERIDADE = { ALTA: 'Pontos por pendência alta', MEDIA: 'Pontos por pendência média', BAIXA: 'Pontos por pendência baixa' };
    const mudou = (fn) => (valor) => { fn(valor); aoMudar(); };
    return h('div', { class: 'drawer-parametros' },
      h('h4', {}, tr('Nota mínima por letra')),
      h('p', { class: 'drawer-desc' }, tr('A nota do segmento cai para a letra seguinte abaixo do número que você escolher aqui.')),
      ...LIMIAR.map((letra) => linhaNumero(tr('Nota mínima para a letra {letra}', { letra }), config.limiares[letra], 0, 100, mudou((n) => { config.limiares[letra] = n; }))),
      h('h4', {}, tr('Pontos tirados por pendência')),
      ...Object.entries(SEVERIDADE).map(([chave, rotulo]) => linhaNumero(tr(rotulo), config.severidade[chave], 0, 100, mudou((n) => { config.severidade[chave] = n; }))),
      h('h4', {}, tr('Limite de linhas por arquivo')),
      linhaNumero(tr('Arquivos acima deste número contam como longos'), config.limiteDeLinhas, 50, 2000, mudou((n) => { config.limiteDeLinhas = n; })),
      h('h4', {}, tr('Pastas contadas na nota')),
      ...config.segmentos.map((s) => linhaCaixa(tr('Contar {pasta}', { pasta: s.id }), s.ativo, mudou((marcado) => { s.ativo = marcado; }))),
      h('p', { class: 'drawer-desc' }, tr('Salvar grava estes valores para as próximas medições do Prumo.')));
  }

  function renderizarParametros() {
    const alvo = document.getElementById('drawer-parametros');
    if (!alvo || !configuracaoAtual) return;
    alvo.replaceChildren(desenharParametros(configuracaoAtual, avisarQueValeNaProximaMedicao));
  }

  function renderizarMedidores() {
    const container = document.getElementById('medidores-container');
    if (!container || !configuracaoAtual) return;

    const rotulos = {
      manutencao: tr('Manutenção'),
      corretude: tr('Corretude'),
      testabilidade: tr('Testabilidade'),
      renderizacao: tr('Renderização'),
      seguranca: tr('Segurança')
    };

    container.innerHTML = '';
    configuracaoAtual.dimensoes.forEach(dim => {
      const valor1a10 = Math.round((dim.peso / 100) * 10);
      const item = document.createElement('div');
      item.className = 'medidor-item';
      item.innerHTML = `
        <label for="medidor-${dim.id}">
          <span class="medidor-nome">${rotulos[dim.id] || dim.id}</span>
          <span class="medidor-valor" id="medidor-valor-${dim.id}">${valor1a10}</span>
        </label>
        <input type="range" id="medidor-${dim.id}" min="1" max="10" value="${valor1a10}" data-dimensao="${dim.id}" class="medidor-slider">
        <div class="medidor-marcas">
          ${Array.from({length: 10}, (_, i) => `<span class="${i + 1 <= valor1a10 ? 'ativa' : ''}"></span>`).join('')}
        </div>
      `;
      container.appendChild(item);

      const slider = item.querySelector('.medidor-slider');
      slider.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        document.getElementById(`medidor-valor-${dim.id}`).textContent = val;
        const marcas = item.querySelectorAll('.medidor-marcas span');
        marcas.forEach((m, i) => m.classList.toggle('ativa', i + 1 <= val));
        // A escala 1-10 é só pra exibir; converter de volta perde a precisão do peso real (ex.: 8% -> "1" -> 10%).
        // Só grava quando a posição de verdade mudou, pra arrastar e soltar na mesma marca não arredondar à toa.
        if (val === valor1a10) return;
        const dimObj = configuracaoAtual.dimensoes.find(d => d.id === dim.id);
        if (dimObj) dimObj.peso = Math.round((val / 10) * 100);
        avisarQueValeNaProximaMedicao();
      });
    });
  }

  /** Grau do próprio Prumo: selo com a letra e barras por segmento, na mesma biblioteca das Métricas. */
  function renderizarGraficosDoPrumo() {
    const selo = document.getElementById('selo-prumo'), barras = document.getElementById('grafico-prumo');
    if (!selo || !barras) return;
    const g = grauAtual;
    if (!g || g.disponivel !== true) {
      selo.replaceChildren(DS.estadoTela('vazio', 'Sem grau calculado', tr('Rode a equipe de qualidade para o Prumo calcular o próprio grau.'), [], { compacto: true }));
      barras.replaceChildren();
      document.getElementById('drawer-letra').textContent = '—';
      document.getElementById('drawer-nota').textContent = '—/100';
      return;
    }
    graficos.selo(selo, { nota: g.nota, letra: g.letra, tom: g.tom });
    graficos.barras(barras, (g.segmentos || []).map(s => ({ rot: tr(s.rotulo), n: s.nota, tom: s.tom })));
    document.getElementById('drawer-letra').textContent = g.letra;
    document.getElementById('drawer-nota').textContent = g.nota + '/100';
    document.getElementById('drawer-letra').dataset.tom = g.tom;
  }

  /** Mexer em peso ou limiar só muda a conta da próxima leitura: a tela avisa em vez de simular uma prévia falsa. */
  function avisarQueValeNaProximaMedicao() {
    const alvo = document.getElementById('drawer-aviso-config');
    if (alvo) alvo.hidden = false;
  }

  async function salvarConfiguracao() {
    if (!configuracaoAtual) return;
    try {
      const res = await api.qualidadeConfiguracaoSalvar(configuracaoAtual);
      if (!res.ok) { avisar(textoErro(res.error), true); return; }
      avisar(tr('Configuração de qualidade salva.'), false);
      // O painel continua aberto na configuração; só recarrega Métricas quando a pessoa já está nela: salvar não deve levá-la para outra tela.
      if (document.querySelector('#nav [aria-current=page]')?.dataset.aba === 'metricas') mostrar('metricas');
    } catch (e) {
      avisar(tr('Falha ao salvar: ') + (e?.message || e), true);
    }
  }

  function restaurarPadrao() {
    configuracaoAtual = {
      versao: 1,
      dimensoes: [
        { id: 'manutencao', peso: 30, ativo: true },
        { id: 'corretude', peso: 25, ativo: true },
        { id: 'testabilidade', peso: 25, ativo: true },
        { id: 'renderizacao', peso: 12, ativo: true },
        { id: 'seguranca', peso: 8, ativo: true }
      ],
      limiares: { A: 95, B: 85, C: 70, D: 55 },
      segmentos: [
        { id: 'frontend', ativo: true, prefixos: ['frontend'] },
        { id: 'backend', ativo: true, prefixos: ['backend'] },
        { id: 'testes', ativo: true, prefixos: ['testes'] },
        { id: 'dist', ativo: true, prefixos: ['dist'] },
        { id: 'docs', ativo: true, prefixos: ['docs'] },
        { id: 'site', ativo: true, prefixos: ['site'] },
        { id: '.prumo', ativo: true, prefixos: ['.prumo'] }
      ],
      severidade: { ALTA: 15, MEDIA: 5, BAIXA: 1 },
      limiteDeLinhas: 350
    };
    renderizarMedidores();
    renderizarParametros();
    avisarQueValeNaProximaMedicao();
  }

  /** Deixa a medição pronta antes de a pessoa pedir: abrir Qualidade não pode esperar a leitura do disco. */
  function preBuscarMedicao() {
    const id = estado.espaco?.id;
    if (!id) return;
    void chamarSemAviso(() => api.qualidadeCodigo(id));
    void chamarSemAviso(() => api.qualidadeTestes(id));
  }

  function iniciar() {
    criarDrawer();
    const projetoAtual = document.getElementById('projeto-atual');
    if (projetoAtual) new MutationObserver(() => { if (drawerAberto) (configurando ? mostrarConfiguracao() : mostrarMedicao()); preBuscarMedicao(); }).observe(projetoAtual, { childList: true, characterData: true, subtree: true });
    const btn = document.getElementById('btn-qualidade-lateral');
    if (btn) {
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'drawer-qualidade');
      btn.setAttribute('aria-haspopup', 'true');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (drawerAberto) fecharDrawer();
        else abrirDrawer();
      });
    }
    window.abrirConfiguracaoDaQualidade = (visao) => abrirDrawer(true, visao);
    // Quem navega para a IDE ou para Testes precisa ver o destino: o painel é uma sobreposição e sairia na frente.
    window.fecharPainelQualidade = fecharDrawer;
    // O projeto escolhendo-se demora um instante depois do primeiro desenho: a pré-busca espera existir, sem esperar para sempre.
    let tentativas = 0;
    const esquentar = () => { if (estado.espaco) preBuscarMedicao(); else if (++tentativas < 20) setTimeout(esquentar, 500); };
    setTimeout(esquentar, 1200);
  }

  window.desenharParametrosDaQualidade = desenharParametros;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
