'use strict';
/** Navegação da janela: menu lateral, seletor de projeto, estado do worker e atalhos globais. */
// ---- Barra superior: esfera, estado do worker, tema e idioma ----
async function atualizarWorker() {
  const r = await api.workerEstado(); if (!r.ok) return null; const w = r.data; estado.worker = w;
  // Só ícone: a cor diz o estado; o texto vai para a dica e para o leitor de tela; clicar abre Agendamentos.
  const chip = $('#worker-estado'); if (chip) {
    const texto = textoWorker(w); const proxima = tr('Próxima execução: {quando}', { quando: w.proximaExecucao ? hora(w.proximaExecucao) : tr('nenhuma agendada') });
    const fase = nivelWorker(w) === 'falha' ? 'Parado' : w.pausado ? 'Pausado' : w.emExecucao ? 'Executando' : 'Ativo';
    chip.dataset.nivel = nivelWorker(w); chip.dataset.fase = fase.toLowerCase(); chip.dataset.dica = texto + '\n' + proxima;
    chip.removeAttribute('title'); chip.setAttribute('aria-label', texto + '. ' + proxima); chip.replaceChildren(DS.icone('worker' + fase));
    chip.onclick = () => mostrar('agenda');
  }
  qc.definirEstado(estadoOrb(w)); return w;
}

function aplicarMenu(fechado, salvar = true) { document.body.dataset.menu = fechado ? 'fechado' : 'aberto'; const b = $('#menu-alternar'); if (b) { b.setAttribute('aria-expanded', String(!fechado)); const t = tr(fechado ? 'Expandir menu' : 'Recolher menu'); b.setAttribute('aria-label', t); b.title = t; } if (salvar) { try { localStorage.setItem('menu', fechado ? 'fechado' : 'aberto'); } catch { /* sem armazenamento */ } } }

/** Lista todos os projetos QA e as pastas locais legadas, sem confundir seus contextos. */
function montarSeletorProjeto(espacos, pastas) {
  const btn = $('#projeto-botao'), lista = $('#projeto-lista');
  if (!btn || !lista) return;
  const projetos = Array.isArray(espacos) ? espacos : [];
  const locais = (Array.isArray(pastas) ? pastas : []).filter(p =>
    p.root && !projetos.some(e => e.raizContextos === p.root || e.pastaLocal === p.root));
  const item = (nome, ativo, fn, extra = {}) =>
    h('button', { type: 'button', class: 'projeto-item', title: nome, 'aria-current': ativo ? 'true' : null,
      onclick: fn, ...extra }, h('span', { class: 'projeto-item-nome' }, nome), ativo ? h('span', { class: 'projeto-item-estado' }, 'Ativo') : null);
  const fechar = () => { lista.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  const escolher = async e => {
    estado.espaco = e;
    estado.projetoSelecionadoId = e.id;
    estado.root = e.raizContextos;
    estado.jobId = undefined;
    salvarRaiz();
    fechar();
    const botao = $('#projeto-botao');
    if (botao) { botao.setAttribute('data-contexto', 'carregando'); botao.disabled = true; }
    try {
      await Promise.resolve(mostrar(estado.aba));
    } finally {
      // mostrar() remonta o seletor, então o botão vigente é buscado de novo: a troca só termina quando ele volta a aceitar clique.
      const vigente = $('#projeto-botao') || botao;
      if (vigente) { vigente.setAttribute('data-contexto', 'ativo'); vigente.disabled = false; }
    }
  };
  const escolherLocal = async p => {
    estado.espaco = null;
    estado.projetoSelecionadoId = null;
    estado.root = p.root;
    estado.jobId = undefined;
    salvarRaiz();
    fechar();
    // Pasta legada não é cadastro QA: apresenta a opção de vincular em Projetos.
    const botao = $('#projeto-botao');
    if (botao) { botao.setAttribute('data-contexto', 'carregando'); botao.disabled = true; }
    try {
      await Promise.resolve(mostrar('projetos'));
    } finally {
      const vigente = $('#projeto-botao') || botao;
      if (vigente) { vigente.setAttribute('data-contexto', 'local'); vigente.disabled = false; }
    }
  };
  // Menos informação no seletor: título de grupo só quando há projetos e pastas juntos; busca só com muitos itens.
  const doisGrupos = projetos.length > 0 && locais.length > 0;
  const comBusca = projetos.length + locais.length > 5;
  const semNada = Array.isArray(espacos) && !projetos.length && !locais.length;
  const grupo = (titulo, itens) => h('div', { class: 'projeto-grupo' },
    doisGrupos ? h('span', { class: 'projeto-grupo-titulo' }, titulo) : null, itens);
  const filtro = h('input', { class: 'projeto-busca', type: 'search', placeholder: 'Buscar projetos...',
    'aria-label': 'Buscar projetos ou pastas locais', autocomplete: 'off',
    oninput: () => {
      const busca = paraBusca(filtro.value.trim());
      for (const opcao of lista.querySelectorAll('button[data-seletor-item]')) {
        opcao.hidden = !paraBusca(opcao.textContent).includes(busca);
      }
      for (const g of lista.querySelectorAll('.projeto-grupo')) {
        g.hidden = !g.querySelector('button[data-seletor-item]:not([hidden])');
      }
    },
    onkeydown: ev => { if (ev.key === 'Escape') { ev.stopPropagation(); fechar(); btn.focus(); } }
  });
  const conteudo = comBusca ? [filtro] : [];
  // Sem nenhum projeto: só o aviso e o botão que já abre o formulário de criação.
  if (semNada) {
    conteudo.push(h('p', { class: 'projeto-vazio' }, 'Nenhum projeto criado ainda.'),
      item('Criar projeto', false, () => { fechar(); (estado.sub ||= {}).projetos = 'novo'; void mostrar('projetos'); },
        { class: 'projeto-item projeto-criar', id: 'projeto-criar-menu' }));
  } else if (Array.isArray(espacos)) {
    if (projetos.length) conteudo.push(grupo('PROJETOS DE QUALIDADE · ' + projetos.length,
      projetos.map(e => item(e.nome, estado.espaco?.id === e.id,
        () => escolher(e), { 'data-seletor-item': 'projeto', 'data-projeto': e.id,
          title: e.nome }))));
  } else {
    conteudo.push(h('p', { class: 'projeto-vazio', role: 'alert' },
      'Não foi possível consultar os projetos de qualidade.'),
      item('Tentar novamente', false, () => { fechar(); void mostrar(estado.aba); }));
  }
  if (locais.length) conteudo.push(grupo('PASTAS LOCAIS · ' + locais.length,
    locais.map(p => item(p.name || p.id || p.root.split(/[\\/]/).filter(Boolean).pop() || 'Pasta local',
      !estado.espaco && estado.root === p.root, () => escolherLocal(p),
      { 'data-seletor-item': 'local', 'data-raiz': p.root,
        title: 'Pasta vinculada ao computador; abra Projetos para associá-la à qualidade' }))));
  if (pastas === null) conteudo.push(h('span', { class: 'projeto-vazio' },
    'Não foi possível consultar as pastas locais.'));
  if (!semNada) conteudo.push(item(projetos.length || locais.length ? 'Gerenciar projetos' : 'Criar primeiro projeto',
    false, () => { fechar(); void mostrar('projetos'); }, { class: 'projeto-item gerenciar' }));
  lista.replaceChildren(...conteudo);
  lista.onkeydown = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); fechar(); btn.focus(); } };
  const caixaSeletor = btn.closest?.('.seletor-projeto');
  if (caixaSeletor) caixaSeletor.onfocusout = ev => { if (!lista.hidden && ev.relatedTarget && !caixaSeletor.contains(ev.relatedTarget)) fechar(); };
  montarSeletorProjeto.elementosAtuais = { btn, lista, fechar };
  btn.onclick = ev => {
    ev.stopPropagation();
    const abrir = lista.hidden;
    lista.hidden = !abrir;
    btn.setAttribute('aria-expanded', String(abrir));
    if (abrir) (comBusca ? filtro : lista.querySelector('button[data-seletor-item]:not([hidden])') || lista.querySelector('button'))?.focus();
  };
  if (!montarSeletorProjeto.ligado) {
    montarSeletorProjeto.ligado = true;
    document.addEventListener('click', ev => {
      const atuais = montarSeletorProjeto.elementosAtuais;
      if (atuais && !atuais.lista.hidden && !atuais.lista.contains(ev.target) && !atuais.btn.contains(ev.target)) atuais.fechar();
    });
  }
}

/** Trilha de telas (breadcrumb): as telas visitadas até aqui, no topo da tela; clicar numa anterior volta a ela. Só aparece da segunda em diante. */
const trilhaDeTelas = { telas: [], detalhe: [] };
const rotuloDaTela = (aba) => document.querySelector('#nav button[data-aba="' + aba + '"] span')?.textContent?.trim() || aba;
/** Chamada a cada troca de tela: voltar a uma tela já visitada corta a trilha ali; uma nova entra no fim (no máximo 6). */
function registrarTela(aba) {
  const i = trilhaDeTelas.telas.indexOf(aba);
  trilhaDeTelas.telas = i >= 0 ? trilhaDeTelas.telas.slice(0, i + 1) : [...trilhaDeTelas.telas, aba].slice(-6);
  trilhaDeTelas.detalhe = [];
}
/** Etapas dentro da tela atual (por exemplo Agentes › Cérebro), depois do nome dela; sem itens, limpa. */
function definirDetalheDaTrilha(itens = []) { trilhaDeTelas.detalhe = itens; desenharTrilha(); }
function desenharTrilha() {
  const { telas, detalhe } = trilhaDeTelas;
  const itens = [...telas.map((aba, i) => [rotuloDaTela(aba), i < telas.length - 1 || detalhe.length ? () => mostrar(aba) : null]), ...detalhe];
  const antigo = document.getElementById('trilha-de-telas');
  const no = itens.length > 1 ? DS.trilha(itens, { rotulo: 'Telas visitadas' }) : null;
  if (no) no.id = 'trilha-de-telas';
  if (antigo) { if (no) antigo.replaceWith(no); else antigo.remove(); } else if (no) document.getElementById('conteudo')?.prepend(no);
}

/** Marca o projeto ativo no menu. A dica de cada botão continua sendo só o nome original da tela. */
function atualizarMenuDoProjeto(espaco) {
  for (const b of document.querySelectorAll('#nav button[data-aba]')) b.dataset.projeto = espaco?.id || '';
  document.querySelector('#lateral')?.setAttribute('data-projeto-ativo', espaco?.id || '');
}

/**
 * Menus flutuantes são exclusivos: abrir um fecha o que estava aberto. Cada gatilho para a propagação do clique, então a escuta fica na captura.
 * Gatilho de menu = botão com aria-haspopup aberto, cujo painel flutua (absolute/fixed). Acordeões, abas e o chat flutuante do Orquestrador (que é diálogo, não menu) ficam de fora.
 */
function iniciarMenusExclusivos() {
  document.addEventListener('click', (ev) => {
    for (const gatilho of document.querySelectorAll('[aria-haspopup][aria-expanded="true"][aria-controls]')) {
      const painel = document.getElementById(gatilho.getAttribute('aria-controls'));
      if (!painel || painel.hidden || gatilho.contains(ev.target) || painel.contains(ev.target) || !/^(absolute|fixed)$/.test(getComputedStyle(painel).position)) continue;
      gatilho.click();
    }
  }, true);
}

function iniciarAjustes() {
  iniciarMenusExclusivos();
  const bt = $('#ajustes'); const pop = $('#controles'); if (!bt || !pop) return;
  const abrir = (v) => { pop.hidden = !v; bt.setAttribute('aria-expanded', String(v)); };
  bt.addEventListener('click', (ev) => { ev.stopPropagation(); abrir(pop.hidden); });
  document.addEventListener('click', (ev) => { if (!pop.hidden && !pop.contains(ev.target)) abrir(false); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !pop.hidden) { abrir(false); bt.focus(); } });
  // F5 / Ctrl+R: atualiza a tela atual com os dados mais recentes (sem recarregar a janela nem importar arquivo).
  // A tecla sempre engole o recarregar nativo da janela — sem isso, o rascunho morreria de qualquer jeito. Com uma
  // superfície de edição em curso, ela pula só o redesenho: mostrar() destrói #conteudo e o editor de fluxo perde os
  // blocos sem salvar. Quem sai do editor ("Voltar ao calendário", Salvar) já chama recarregar(), então nada fica obsoleto.
  document.addEventListener('keydown', (ev) => { if (ev.key === 'F5' || (ev.ctrlKey && ev.key.toLowerCase() === 'r')) { ev.preventDefault(); if (superficieDeEdicao()) return; void atualizarWorker().then(() => mostrar(estado.aba)); } });
  $('#site-institucional')?.addEventListener('click', () => chamar(() => api.abrirSite()));
}

/** Indicador de rolagem permanente apenas quando o menu ultrapassa sua área útil.
 * A barra é operável por mouse, toque e teclado; o nav segue rolável pelo gesto nativo. */
function iniciarIndicadorDeRolagem() {
  const nav = document.getElementById('nav');
  const lateral = document.getElementById('lateral');
  if (!nav || !lateral || document.getElementById('navegacao-rolagem')) return;
  const trilho = document.createElement('div');
  trilho.id = 'navegacao-rolagem';
  trilho.className = 'navegacao-rolagem';
  trilho.setAttribute('role', 'scrollbar');
  trilho.setAttribute('aria-label', 'Rolagem do menu lateral');
  trilho.setAttribute('aria-controls', 'nav');
  trilho.setAttribute('aria-orientation', 'vertical');
  trilho.setAttribute('aria-valuemin', '0');
  const polegar = document.createElement('span');
  polegar.className = 'navegacao-rolagem-polegar';
  trilho.append(polegar);
  lateral.append(trilho);
  let arrastando = null;
  let polegarAltura = 0;
  let quadro = 0;
  const atualizar = () => {
    const disponivel = nav.clientHeight;
    const maximo = Math.max(0, nav.scrollHeight - disponivel);
    const visivel = maximo > 3 && getComputedStyle(nav).display !== 'none';
    trilho.hidden = !visivel;
    trilho.tabIndex = visivel ? 0 : -1;
    if (!visivel) return;
    const area = lateral.getBoundingClientRect(), navArea = nav.getBoundingClientRect();
    trilho.style.top = Math.round(navArea.top - area.top) + 'px';
    trilho.style.height = disponivel + 'px';
    polegarAltura = Math.min(disponivel, Math.max(36, disponivel * disponivel / nav.scrollHeight));
    const posicao = (disponivel - polegarAltura) * nav.scrollTop / maximo;
    polegar.style.height = polegarAltura + 'px';
    polegar.style.transform = 'translateY(' + posicao + 'px)';
    trilho.setAttribute('aria-valuemax', String(Math.round(maximo)));
    trilho.setAttribute('aria-valuenow', String(Math.round(nav.scrollTop)));
  };
  const agendar = () => { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; atualizar(); }); };
  const deslocar = (y, desvio) => {
    const limite = Math.max(1, trilho.clientHeight - polegarAltura);
    const proporcao = Math.max(0, Math.min(1, (y - trilho.getBoundingClientRect().top - desvio) / limite));
    nav.scrollTop = proporcao * Math.max(0, nav.scrollHeight - nav.clientHeight);
  };
  trilho.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    const desvio = ev.target === polegar ? ev.clientY - polegar.getBoundingClientRect().top : polegarAltura / 2;
    arrastando = { id: ev.pointerId, desvio };
    trilho.setPointerCapture(ev.pointerId);
    deslocar(ev.clientY, desvio);
    ev.preventDefault();
  });
  trilho.addEventListener('pointermove', ev => { if (arrastando?.id === ev.pointerId) deslocar(ev.clientY, arrastando.desvio); });
  const finalizar = ev => { if (arrastando?.id === ev.pointerId) arrastando = null; };
  trilho.addEventListener('pointerup', finalizar);
  trilho.addEventListener('pointercancel', finalizar);
  trilho.addEventListener('keydown', ev => {
    const passos = { ArrowDown: 42, ArrowUp: -42, PageDown: nav.clientHeight * .8, PageUp: -nav.clientHeight * .8 };
    if (ev.key in passos) nav.scrollTop += passos[ev.key];
    else if (ev.key === 'Home') nav.scrollTop = 0;
    else if (ev.key === 'End') nav.scrollTop = nav.scrollHeight;
    else return;
    ev.preventDefault();
  });
  nav.addEventListener('scroll', agendar, { passive: true });
  window.addEventListener('resize', agendar);
  if (typeof ResizeObserver !== 'undefined') {
    const observar = new ResizeObserver(agendar);
    observar.observe(nav);
    observar.observe(lateral);
    nav.querySelectorAll('.grupo-nav').forEach(grupo => observar.observe(grupo));
  }
  new MutationObserver(agendar).observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  agendar();
}

function iniciarMenu() { iniciarAjustes(); iniciarIndicadorDeRolagem(); let f = false; try { f = localStorage.getItem('menu') === 'fechado'; document.documentElement.dataset.acento = localStorage.getItem('acento') || 'azul'; } catch { /* sem armazenamento */ } aplicarMenu(f, false); $('#menu-alternar')?.addEventListener('click', () => aplicarMenu(document.body.dataset.menu !== 'fechado')); }

// A navegação também pode ser restaurada por sessão sem passar por iniciarMenu().
// O indicador precisa acompanhar a janela desde o carregamento, inclusive após login restaurado.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciarIndicadorDeRolagem, { once: true });
else iniciarIndicadorDeRolagem();
