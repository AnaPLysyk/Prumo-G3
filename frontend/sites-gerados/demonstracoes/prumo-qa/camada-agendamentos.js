'use strict';
/** Agendamentos: camada flutuante do calendário (véu, painel lateral, menu "Novo" e aviso). Esc e clique fora fecham; o foco volta à origem. */
Object.assign(window.PrumoAgenda, (() => {
  const { ico, TIPOS } = window.PrumoAgenda;
  const FOCAVEIS = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]';

  function criarCamada(focoReserva) {
    let origem = null, temporizador = null, desfazer = null;
    const fechar = h('button', { type: 'button', class: 'ag-painel-fechar', 'aria-label': tr('Fechar painel'), title: tr('Fechar painel'), onclick: () => fecharPainel() }, ico('x', 17));
    const legenda = h('span', { class: 'ag-painel-legenda' }); const conteudo = h('div', { class: 'ag-painel-conteudo' });
    const painel = h('aside', { class: 'ag-inspetor', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Detalhes do agendamento') }, h('div', { class: 'ag-painel-topo' }, legenda, fechar), conteudo);
    painel.inert = true;
    const veu = h('div', { class: 'ag-veu', onclick: () => { fecharPainel(); fecharMenu(); } });
    const menu = h('div', { class: 'ag-menu', role: 'menu', 'aria-label': tr('Novo agendamento') }); menu.hidden = true;
    const texto = h('span', {}); const botaoAviso = h('button', { type: 'button' }); botaoAviso.hidden = true;
    const aviso = h('div', { class: 'ag-aviso', role: 'status', 'aria-live': 'polite' }, texto, botaoAviso);
    botaoAviso.addEventListener('click', () => { const f = desfazer; desfazer = null; aviso.classList.remove('aberto'); f?.(); });
    document.body.append(veu, painel, menu, aviso);

    function abrirPainel(rotulo, no, quem) {
      fecharMenu(); if (!painel.classList.contains('aberto')) origem = quem || document.activeElement;
      legenda.textContent = rotulo; conteudo.replaceChildren(no); painel.inert = false; painel.classList.add('aberto'); veu.classList.add('aberto');
      (no.querySelector?.('[data-foco]') || fechar).focus({ preventScroll: true });
    }
    function fecharPainel(devolverFoco = true) {
      if (!painel.classList.contains('aberto')) return;
      painel.classList.remove('aberto'); veu.classList.remove('aberto'); painel.inert = true;
      if (devolverFoco) (origem?.isConnected ? origem : focoReserva?.())?.focus({ preventScroll: true });
      origem = null;
    }
    function abrirMenu(botao, aoEscolher) {
      if (painel.classList.contains('aberto')) fecharPainel(false);
      menu.replaceChildren(h('span', { class: 'ag-menu-rotulo' }, tr('NOVO AGENDAMENTO')), ...Object.entries(TIPOS).filter(([tipo]) => tipo !== 'manual').map(([tipo, t]) => h('button', { type: 'button', role: 'menuitem', 'data-tipo': tipo, onclick: () => { fecharMenu(); aoEscolher(tipo); } }, ico(t.icone, 16), tr(t.rotulo))));
      const r = botao.getBoundingClientRect(); menu.style.setProperty('top', `${Math.round(r.bottom + 8)}px`); menu.style.setProperty('right', `${Math.max(12, Math.round(innerWidth - r.right))}px`);
      menu.hidden = false; botao.setAttribute('aria-expanded', 'true'); menu.dataset.botao = botao.id || ''; menu.querySelector('button').focus({ preventScroll: true });
      menu.returnFocus = botao;
    }
    function fecharMenu() { if (menu.hidden) return; menu.hidden = true; document.getElementById(menu.dataset.botao)?.setAttribute('aria-expanded', 'false'); }
    function avisar(msg, acao) {
      clearTimeout(temporizador); texto.textContent = msg; botaoAviso.hidden = !acao; botaoAviso.textContent = acao ? tr(acao.rotulo) : ''; desfazer = acao?.fn || null;
      aviso.classList.add('aberto'); temporizador = setTimeout(() => aviso.classList.remove('aberto'), acao ? 6000 : 3800);
    }
    const aoTeclar = (e) => {
      if (!veu.isConnected) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && (painel.classList.contains('aberto') || !menu.hidden)) { e.preventDefault(); e.stopPropagation(); const doMenu = !menu.hidden; fecharMenu(); fecharPainel(); if (doMenu) menu.returnFocus?.focus(); return; }
      if (e.key === 'Tab' && painel.classList.contains('aberto')) {
        const f = [...painel.querySelectorAll(FOCAVEIS)].filter((x) => !x.closest('[hidden]')); if (!f.length) return; const i = f.indexOf(document.activeElement);
        if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === f.length - 1)) { e.preventDefault(); (e.shiftKey && i === 0 ? f[f.length - 1] : f[0]).focus(); }
      }
      if (!menu.hidden && ['ArrowDown', 'ArrowUp'].includes(e.key)) { const b = [...menu.querySelectorAll('button')]; const i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); }
    };
    const aoClicar = (e) => { if (!menu.hidden && !e.target.closest('.ag-menu, [aria-haspopup="menu"]')) fecharMenu(); };
    document.addEventListener('keydown', aoTeclar, true); document.addEventListener('click', aoClicar);
    function destruir() { document.removeEventListener('keydown', aoTeclar, true); document.removeEventListener('click', aoClicar); clearTimeout(temporizador); for (const no of [veu, painel, menu, aviso]) no.remove(); }
    return { abrirPainel, fecharPainel, abrirMenu, fecharMenu, avisar, destruir, painelAberto: () => painel.classList.contains('aberto') };
  }
  return { criarCamada };
})());
