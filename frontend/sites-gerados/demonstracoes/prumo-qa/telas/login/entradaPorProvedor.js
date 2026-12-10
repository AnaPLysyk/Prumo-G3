'use strict';
/** Botões de login social local: só autoriza pelo navegador, sem pedir chaves à pessoa. */
window.PrumoEntradaProvedores = ({ api, h, tr, cartao, trocarVista, link, mensagemDaEntrada, voltarEntrar, voltarCadastro }) => {
  const NS = 'http://www.w3.org/2000/svg';
  /** Marca de cada provedor em traço único, no mesmo tamanho dos outros ícones do Design System. */
  function iconeDoProvedor(id) {
    const caminhos = id === 'github'
      ? ['M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.4 7.86 10.92.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.69 1.25 3.35.95.11-.75.4-1.25.73-1.54-2.56-.29-5.26-1.28-5.26-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.12 3.06.74.81 1.18 1.84 1.18 3.1 0 4.43-2.7 5.41-5.28 5.7.41.35.77 1.02.77 2.06v3.05c0 .31.21.67.79.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z']
      : ['M21.8 12.23c0-.68-.06-1.33-.17-1.96H12v3.7h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.39z',
        'M12 22c2.76 0 5.08-.92 6.77-2.48l-3.3-2.56c-.92.62-2.1.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H2.86v2.65A10 10 0 0 0 12 22z',
        'M6.26 13.72A6 6 0 0 1 5.95 12c0-.6.1-1.18.31-1.72V7.63H2.86A10 10 0 0 0 2 12c0 1.61.39 3.14 1.08 4.37z',
        'M12 5.88c1.5 0 2.85.52 3.9 1.53l2.93-2.93C16.98 2.78 14.66 1.8 12 1.8a10 10 0 0 0-9.14 5.83l3.4 2.65C7.07 7.68 9.33 5.88 12 5.88z'];
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ds-ic entrada-provedor-icone'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    for (const d of caminhos) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p); }
    return svg;
  }
  const providers = [
    { id: 'github', nome: 'GitHub', iniciar: 'contaGithubIniciar', estado: 'contaGithubEstado' },
    { id: 'google', nome: 'Google', iniciar: 'contaGoogleIniciar', estado: 'contaGoogleEstado' }
  ];

  /** Só exibe provedores configurados pela Administração ou pelo ambiente da instalação, lado a lado. */
  function botoes(sessao, modo = 'entrar') {
    const configurados = providers.filter(p => sessao?.[p.id === 'github' ? 'entradaGithub' : 'entradaGoogle']);
    if (!configurados.length) return [];
    return [h('div', { class: 'entrada-provedores' }, ...configurados.map(p => h('button', {
      type: 'button', class: 'acao entrada-provedor', id: 'entrada-' + p.id,
      onclick: () => iniciar(p, modo)
    }, iconeDoProvedor(p.id), h('span', {}, tr(modo === 'entrar' ? 'Entrar com o {nome}' : modo === 'primeira' ? 'Criar conta com o {nome}' : 'Cadastrar com o {nome}', { nome: p.nome }))))
    )];
  }

  /** A pessoa conclui a autorização no provedor; a janela apenas acompanha ou cancela. */
  async function iniciar(provedor, modo) {
    const primeira = modo === 'primeira';
    const voltar = () => primeira ? voltarCadastro(true) : modo === 'cadastro' ? voltarCadastro(false) : voltarEntrar();
    const iniciado = await api[provedor.iniciar](primeira);
    if (!iniciado.ok) { voltarEntrar(mensagemDaEntrada(iniciado.error)); return; }

    let ativo = true;
    let relogio = null;
    const estado = (cancelar = false) => api[provedor.estado](cancelar);
    const cancelar = async () => {
      if (!ativo) return;
      ativo = false; clearTimeout(relogio);
      try { await estado(true); } finally { voltar(); }
    };
    trocarVista(
      ...cartao('Autorize no ' + provedor.nome, 'Conclua a autorização no navegador. Nenhuma senha ou chave é pedida pelo Prumo.'),
      h('p', { id: 'entrada-' + provedor.id + '-espera', role: 'status' }, tr('Aguardando autorização…')),
      link('Cancelar', () => { void cancelar(); }, 'entrada-' + provedor.id + '-cancelar')
    );

    const acompanhar = async () => {
      if (!ativo) return;
      try {
        const r = await estado();
        if (!ativo) return;
        if (!r.ok) { ativo = false; voltarEntrar(mensagemDaEntrada(r.error)); return; }
        if (r.data?.estado === 'CONCLUIDO') { ativo = false; location.reload(); return; }
        if (r.data?.estado === 'PENDENTE') { ativo = false; voltarEntrar(r.data.mensagem); return; }
        if (r.data?.estado === 'ERRO') { ativo = false; voltarEntrar(mensagemDaEntrada(r.data.mensagem)); return; }
        if (r.data?.estado === 'NENHUMA') { ativo = false; voltar(); return; }
      } catch { if (ativo) { ativo = false; voltarEntrar('Não foi possível concluir a autorização.'); } return; }
      relogio = setTimeout(acompanhar, 1000);
    };
    relogio = setTimeout(acompanhar, 1000);
  }
  return { botoes };
};
