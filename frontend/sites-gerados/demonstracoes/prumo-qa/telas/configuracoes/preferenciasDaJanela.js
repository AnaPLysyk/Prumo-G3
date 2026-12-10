'use strict';
/** Preferências do Prumo: temas, acentos e atalho para a conta ativa. */
const CORES_DE_DESTAQUE = [
  ['azul', 'Azul', '#6ea8ff'], ['violeta', 'Violeta', '#a78bfa'],
  ['verde', 'Verde-água', '#34d3b0'], ['ambar', 'Âmbar', '#f0b84a'],
  ['rosa', 'Rosa', '#f472b6'], ['ciano', 'Ciano', '#22d3ee'],
  ['laranja', 'Laranja', '#fb923c'], ['vermelho', 'Vermelho', '#fb7185'],
  ['lilas', 'Lilás', '#c084fc'], ['neutro', 'Neutro', '#94a3b8']
];

function montarControles() {
  const caixa = $('#controles'); if (!caixa) return;
  const usuario = window.PrumoConta?.sessao?.()?.usuario;
  const tema = h('select', { id: 'tema', 'aria-label': tr('Tema') },
    [['sistema', 'Seguir sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']]
      .map(([v, t]) => h('option', { value: v, selected: v === (estado.prefs?.tema || 'sistema') }, tr(t))));
  const idioma = h('select', { id: 'idioma', 'aria-label': tr('Idioma') },
    [['pt-BR', 'Português (Brasil)'], ['en', 'English']]
      .map(([v, t]) => h('option', { value: v, selected: v === (estado.prefs?.idioma || 'pt-BR') }, t)));
  tema.addEventListener('change', async () => {
    const escolhido = tema.value, anterior = estado.prefs?.tema || 'sistema';
    aplicarTema(escolhido);
    estado.prefs = { ...(estado.prefs || {}), tema: escolhido };
    const salvo = await chamar(() => api.salvarPreferencias({ tema: escolhido }));
    // Gravação recusada: a tela volta ao que está guardado, em vez de mostrar um tema que some ao reabrir.
    // Só desfaz se a pessoa não escolheu outro tema enquanto esta gravação estava em curso.
    if (!salvo && estado.prefs?.tema === escolhido) {
      aplicarTema(anterior); estado.prefs = { ...estado.prefs, tema: anterior };
      const seletor = document.getElementById('tema'); if (seletor) seletor.value = anterior;
    }
  });
  idioma.addEventListener('change', async () => {
    // Trocas em sequência: cada uma grava, mas só a última redesenha a tela. Sem isso, cada troca reconstruía
    // a interface inteira por cima da anterior ainda em andamento.
    const escolhido = idioma.value, vez = ++trocaDeIdiomaEmCurso;
    const salvo = await chamar(() => api.salvarPreferencias({ idioma: escolhido }));
    if (vez !== trocaDeIdiomaEmCurso) return;
    if (!salvo) { const seletor = document.getElementById('idioma'); if (seletor) seletor.value = estado.prefs?.idioma || 'pt-BR'; return; }
    await definirIdioma(escolhido);
  });

  let atual = 'azul';
  try { atual = localStorage.getItem('acento') || 'azul'; } catch { /* sem armazenamento */ }
  if (!CORES_DE_DESTAQUE.some(([id]) => id === atual) && atual !== 'personalizado') atual = 'azul';
  if (atual === 'personalizado') aplicarAcento(atual);
  const paleta = h('div', { class: 'paleta paleta-config', role: 'radiogroup', 'aria-label': tr('Cor de destaque') });
  const selecionar = (id, foco = false) => {
    aplicarAcento(id);
    for (const botao of paleta.querySelectorAll('[data-cor]')) {
      const marcado = botao.dataset.cor === id;
      botao.setAttribute('aria-checked', String(marcado));
      botao.tabIndex = marcado ? 0 : -1;
      if (marcado && foco) botao.focus();
    }
  };
  CORES_DE_DESTAQUE.forEach(([id, nome, cor], i) => {
    const botao = h('button', {
      type: 'button', class: 'cor', role: 'radio', 'data-cor': id,
      'aria-checked': String(id === atual), 'aria-label': tr(nome), title: tr(nome),
      tabindex: id === atual ? 0 : -1, onclick: () => selecionar(id)
    });
    botao.style.backgroundColor = cor;
    botao.addEventListener('keydown', (ev) => {
      const pos = CORES_DE_DESTAQUE.findIndex(([codigo]) => codigo === id);
      const proximo = ev.key === 'Home' ? 0 : ev.key === 'End' ? CORES_DE_DESTAQUE.length - 1 :
        ['ArrowRight', 'ArrowDown'].includes(ev.key) ? (pos + 1) % CORES_DE_DESTAQUE.length :
        ['ArrowLeft', 'ArrowUp'].includes(ev.key) ? (pos - 1 + CORES_DE_DESTAQUE.length) % CORES_DE_DESTAQUE.length : -1;
      if (proximo < 0) return;
      ev.preventDefault(); selecionar(CORES_DE_DESTAQUE[proximo][0], true);
    });
    paleta.append(botao);
  });
  let escolhaHex = '#f472b6';
  try { const salva = localStorage.getItem('acento-custom'); if (/^#[0-9a-f]{6}$/i.test(salva || '')) escolhaHex = salva; } catch { /* sem armazenamento */ }
  const personalizada = h('input', { id: 'ajustes-cor-custom', type: 'color', value: escolhaHex,
    'aria-label': tr('Escolher cor personalizada'), title: tr('Escolher cor personalizada') });
  personalizada.addEventListener('input', () => {
    try { localStorage.setItem('acento-custom', personalizada.value); } catch { /* sem armazenamento */ }
    aplicarAcento('personalizado');
    for (const botao of paleta.querySelectorAll('[data-cor]')) {
      botao.setAttribute('aria-checked', 'false');
      botao.tabIndex = 0;
    }
    document.getElementById('ajustes-cor-nome').textContent = tr('Personalizada');
  });
  const nomeCor = h('small', { id: 'ajustes-cor-nome' }, tr(atual === 'personalizado'
    ? 'Personalizada' : CORES_DE_DESTAQUE.find(([id]) => id === atual)?.[1] || 'Azul'));
  for (const botao of paleta.querySelectorAll('[data-cor]')) {
    botao.addEventListener('click', () => { nomeCor.textContent = botao.getAttribute('aria-label') || ''; });
  }
  const linha = (rotulo, no) => h('label', { class: 'ajuste' }, h('span', {}, tr(rotulo)), no);
  caixa.replaceChildren(
    h('div', { class: 'ajuste-campos' }, linha('Tema', tema), linha('Idioma', idioma)),
    h('div', { class: 'ajuste ajuste-cores' },
      h('div', { class: 'ajuste-cores-cab' }, h('span', {}, tr('Cor de destaque')), nomeCor),
      h('div', { class: 'ajuste-paleta-linha' }, paleta,
        h('span', { class: 'ajuste-custom-apoio' }, personalizada)))
  );
  if (usuario) {
    const fechar = () => { caixa.hidden = true; document.getElementById('ajustes')?.setAttribute('aria-expanded', 'false'); };
    const abrirConta = () => { fechar(); window.PrumoConta.abrirMinhaConta(); };
    const rotuloSair = tr('Sair e trocar usuário');
    caixa.append(h('div', { class: 'ajuste-conta-resumo', 'data-ajuste-conta': 'true' },
      h('div', { class: 'ajuste-conta-identidade' },
        h('strong', { 'data-i18n-ignore': '' }, usuario.nome || usuario.login || tr('Minha conta')),
        h('span', { class: 'suave', 'data-i18n-ignore': '' }, usuario.email || usuario.login || '')
      ),
      h('div', { class: 'ajuste-conta-botoes' },
        h('button', { type: 'button', class: 'acao ajuste-conta-abrir', id: 'ajustes-conta', onclick: abrirConta }, tr('Minha conta')),
        h('button', { type: 'button', class: 'ajuste-sair-icone', id: 'ajustes-sair',
          'aria-label': rotuloSair, title: rotuloSair, onclick: () => { fechar(); void window.PrumoConta.sair(); }
        }, DS.icone('sair'))
      )
    ));
  }
}

function aplicarAcento(a) {
  const raiz = document.documentElement;
  raiz.dataset.acento = a;
  const tokens = ['--acento', '--acento-texto', '--qc-azul', '--halo'];
  if (a === 'personalizado') {
    let cor = '#f472b6';
    try { const salva = localStorage.getItem('acento-custom'); if (/^#[0-9a-f]{6}$/i.test(salva || '')) cor = salva; } catch { /* sem armazenamento */ }
    const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(cor.slice(i, i + 2), 16));
    const luz = (r * 299 + g * 587 + b * 114) / 1000;
    raiz.style.setProperty('--acento', cor);
    raiz.style.setProperty('--acento-texto', luz >= 155 ? '#171726' : '#ffffff');
    raiz.style.setProperty('--qc-azul', r + ',' + g + ',' + b);
    raiz.style.setProperty('--halo', 'rgba(' + r + ',' + g + ',' + b + ',.15)');
  } else {
    for (const token of tokens) raiz.style.removeProperty(token);
  }
  try { localStorage.setItem('acento', a); } catch { /* sem armazenamento */ }
  qc.definirEstado(estadoOrb(estado.worker));
}
function aplicarTema(t) {
  document.documentElement.dataset.tema = t || 'sistema';
  qc.definirEstado(estadoOrb(estado.worker));
}
/** Conta as trocas de idioma pedidas: uma troca antiga não redesenha a tela depois de uma mais nova. */
let trocaDeIdiomaEmCurso = 0;
async function definirIdioma(i) {
  PrumoI18n.definir(i); estado.prefs = { ...(estado.prefs || {}), idioma: i };
  document.documentElement.lang = i;
  // Os controles são refeitos no novo idioma: quem estava com o foco num deles (teclado) continua no mesmo controle.
  const focado = document.activeElement?.closest?.('#controles') ? document.activeElement.id : '';
  const devolverFoco = () => { if (focado && !document.activeElement?.closest?.('#controles')) document.getElementById(focado)?.focus(); };
  // Avisa quem guarda texto já traduzido fora da tela principal (o balão do Orchestrator): ele sairia no idioma anterior.
  window.dispatchEvent(new CustomEvent('prumo:idioma', { detail: { idioma: i } }));
  PrumoI18n.traduzirDocumento(); montarControles(); devolverFoco();
  await atualizarWorker();
  // Com uma tela em edição (o editor visual de fluxo declara data-edicao-em-curso), NÃO reconstrua a aba: mostrar()
  // joga fora o DOM e com ele o que a pessoa ainda não salvou. Medido no Prumo QA Homologação instalado em 16/11:
  // com quatro blocos montados, trocar pt→en fechava o editor, deixava a lona com zero blocos e não abria nenhuma
  // pergunta — perda silenciosa de nós, conexões, agentes e instruções.
  // Quem traduz a tela no lugar é o próprio runtime de idioma: traduzirDocumento(), logo acima, varre a árvore viva
  // (texto e aria-label/title/placeholder) e o MutationObserver alcança o que aparecer depois, sem remontar nada. É a
  // mesma guarda que já protege o editor do poll de 3 s (compartilhado/workerDaJanela.js, superficieDeEdicao).
  // Nada se salva por aqui, e não há o que confirmar: a pessoa continua no mesmo editor, só que em outro idioma, e sai
  // pelo caminho dela — "Voltar ao calendário" ou Salvar, que já recarregam o calendário no idioma escolhido.
  if (superficieDeEdicao()) return;
  await mostrar(estado.aba); devolverFoco();
}
