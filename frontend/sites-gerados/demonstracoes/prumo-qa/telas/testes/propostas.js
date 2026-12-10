'use strict';
/** Testes: formulário e cartão de proposta de automação. */
const PALAVRAS_BDD = ['Dado', 'Quando', 'Então', 'E', 'Mas'];
const passoRow = (p = {}) => {
  const formato = h('select', { class: 'passo-formato', 'aria-label': 'Tipo do passo', onchange: () => alinhar() }, [['normal', 'Passo'], ['bdd', 'BDD']].map(([v, t]) => h('option', { value: v, selected: v === (p.formato || 'normal') }, t)));
  const palavra = h('select', { class: 'passo-palavra', 'aria-label': 'Palavra BDD' }, PALAVRAS_BDD.map(w => h('option', { value: w, selected: w === p.palavra }, w)));
  const a = h('input', { class: 'passo-acao', placeholder: 'Ação', maxlength: 2000, value: p.acao || '' }); const x = h('input', { class: 'passo-esperado', placeholder: 'Resultado esperado', maxlength: 2000, value: p.esperado || '' });
  const dados = h('input', { class: 'passo-dados', placeholder: 'Dados de teste', 'aria-label': 'Dados de teste do passo', maxlength: 2000, value: p.dados || '' });
  function alinhar() { const bdd = formato.value === 'bdd'; palavra.hidden = !bdd; x.hidden = bdd; a.placeholder = bdd ? 'Descreva o passo (ex.: o usuário está na tela de login)' : 'Ação'; }
  alinhar();
  const linha = h('div', { class: 'passo' }, formato, palavra, a, x, dados);
  linha.append(botao('Remover passo', () => linha.remove()));
  return linha;
};
const lerPassos = (raiz) => [...raiz.querySelectorAll('.passo')].map(l => { const bdd = l.querySelector('.passo-formato').value === 'bdd';
  return { acao: l.querySelector('.passo-acao').value, esperado: bdd ? '' : l.querySelector('.passo-esperado').value, dados: l.querySelector('.passo-dados').value,
    formato: bdd ? 'bdd' : 'normal', ...(bdd ? { palavra: l.querySelector('.passo-palavra').value } : {}) }; }).filter(p => p.acao.trim());
/** Monta o formulário de criação e edição de propostas de teste. */
function formularioProposta(e, existente, aoSalvar, suitesLocais = []) {
  const local = !e.vinculos.some(v => v.servico === 'qase');
  const d = existente?.dados || {}; const titulo = campoPlataforma('Título do caso', { id: 'pr-titulo', maxlength: 255, value: d.titulo || '' }); const desc = campoTexto('Descrição', 'pr-descricao', { value: d.descricao || '', rows: 3 }); const pre = campoTexto('Pré-condições', 'pr-pre', { value: d.preCondicoes || '', rows: 2 }); const pos = campoTexto('Pós-condições', 'pr-pos', { value: d.posCondicoes || '', rows: 2 });
  const tags = campoPlataforma('Tags (separadas por vírgula)', { id: 'pr-tags', maxlength: 400, value: (d.tags || []).join(', ') });
  const sev = h('select', { id: 'pr-severidade', 'aria-label': 'Severidade' }, [['', 'Severidade'], [1, 'Bloqueadora'], [2, 'Crítica'], [3, 'Maior'], [4, 'Normal'], [5, 'Menor'], [6, 'Trivial']].map(([v, t]) => h('option', { value: v, selected: String(v) === String(d.severidade ?? '') }, t)));
  const passos = h('div', { id: 'pr-passos' }); const novoPasso = (p) => passos.append(passoRow(p)); for (const p of d.passos?.length ? d.passos : [{}]) novoPasso(p);
  const suite = campoPlataforma('ID da suite no Qase (opcional)', { id: 'pr-suite', type: 'number', value: d.suiteId || '' }); const prio = campoPlataforma('Prioridade (ID do Qase, opcional)', { id: 'pr-prioridade', type: 'number', value: d.prioridade ?? '' });
  const suiteLocal = h('select', { id: 'pr-suite-local', 'aria-label': 'Suíte local' }, h('option', { value: '' }, 'Sem suíte'), suitesLocais.map(s => h('option', { value: s.id, selected: s.id === existente?.suiteLocalId }, s.titulo)));
  const auto = h('select', { id: 'pr-automacao' }, [['manual', 'Manual'], ['a-automatizar', 'Manual, a automatizar'], ['automatizado', 'Automatizado']].map(([v, t]) => h('option', { value: v, selected: v === (d.automacao || 'manual') }, t))); const ticket = campoPlataforma(local ? 'Ticket Jira de origem (se vinculado)' : 'Ticket Jira de origem (opcional)', { id: 'pr-ticket', value: d.ticket || '', maxlength: 40 });
  const req = campoPlataforma('Requisito que o caso cobre', { id: 'pr-requisito', maxlength: 500, value: existente?.requisito || '' }); const risco = campoPlataforma('Risco', { id: 'pr-risco', maxlength: 300, value: existente?.risco || '' }); const saida = h('div', { id: 'pr-saida', role: 'alert' });
  return h('div', { class: 'formulario', id: 'pr-form' }, h('h2', {}, local ? (existente ? 'Editar caso local' : 'Novo caso local') : (existente ? 'Editar proposta de caso' : 'Nova proposta de caso')), titulo.no, desc.no, pre.no, pos.no, tags.no, local ? h('label', { class: 'campo' }, 'Severidade', sev) : null, h('div', { class: 'campo' }, h('span', {}, 'Passos'), passos, botao('Adicionar passo', () => novoPasso({}), 'pr-add-passo')), h('label', { class: 'campo' }, 'Tipo de automação', auto), local ? h('label', { class: 'campo' }, 'Suíte local', suiteLocal) : suite.no, local ? null : prio.no, local ? null : ticket.no, req.no, risco.no, saida,
    botao(existente ? 'Salvar alterações' : local ? 'Salvar caso local' : 'Salvar rascunho', async () => {
      const { ticket: _ticketAntigo, suiteId: _suiteAntiga, ...dadosLocal } = d;
      const dados = { ...(local ? dadosLocal : d), titulo: titulo.input.value, descricao: desc.input.value, preCondicoes: pre.input.value, posCondicoes: pos.input.value, passos: lerPassos(passos), automacao: auto.value,
        tags: tags.input.value.split(',').map(t => t.trim().replace(/^@/, '').replace(/\s+/g, '-')).filter(Boolean) };
      if (local && sev.value) dados.severidade = Number(sev.value); else delete dados.severidade;
      if (!local && suite.input.value) dados.suiteId = Number(suite.input.value); if (!local && prio.input.value !== '') dados.prioridade = Number(prio.input.value); if (!local && ticket.input.value.trim()) dados.ticket = ticket.input.value.trim().toUpperCase();
      const r = await (local ? api.casoLocalSalvar({ espacoId: e.id, ...(existente?.id ? { id: existente.id } : {}), dados, suiteLocalId: suiteLocal.value || null, requisito: req.input.value, risco: risco.input.value }) : existente ? api.propostaEditar(existente.id, dados, req.input.value, risco.input.value) : api.propostaCriar(e.id, 'caso', dados, req.input.value, risco.input.value));
      if (!r.ok) { saida.replaceChildren(h('div', { class: 'nota erro' }, r.error)); return; } avisar(local ? 'Caso salvo somente neste computador.' : 'Proposta salva como rascunho. Nada foi enviado ao Qase.'); aoSalvar();
    }, 'pr-salvar'), ' ', botao('Cancelar', aoSalvar));
}

/** A pessoa aprova a proposta: ela vira cenário do repositório local, na suíte escolhida, com a origem guardada. */
function aprovarComoCenario(e, p, suitesLocais, recarregar) {
  const suite = h('select', { id: 'pr-converter-suite', 'aria-label': 'Suíte local' }, h('option', { value: '' }, 'Sem suíte'), suitesLocais.map(s => h('option', { value: s.id }, s.titulo)));
  DS.modal('Aprovar como cenário', [h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Suíte do repositório', suite)),
    DS.info('O cenário passa a existir só neste computador, com número próprio e a origem registrada. Nada é enviado ao Qase ou ao Jira.'),
    DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Aprovar cenário', async () => {
      const r = await chamar(() => api.propostaConverter(p.id, suite.value || null)); if (!r) return;
      avisar(tr('Cenário P-{n} criado no repositório.', { n: r.numero })); DS.fecharModal(); recarregar();
    }, { id: 'pr-converter-confirmar', primaria: true }))], { tamanho: 'sm' });
}

/** Mostra cada proposta e suas ações de revisão. */
function cartaoProposta(e, p, perm, recarregar, suitesLocais = []) {
  const rev = p.revisao; const rascunho = p.estado === 'RASCUNHO';
  const checks = rascunho ? ['duplicidade', 'requisito', 'risco', 'cobertura'].map(k => h('label', { class: 'opcao linha' }, h('input', { type: 'checkbox', 'data-rev': k }), ({ duplicidade: 'Conferi duplicidade', requisito: 'O requisito está informado e coberto', risco: 'Avaliei o risco', cobertura: 'Avaliei a cobertura' })[k])) : [];
  return h('section', { class: 'agenda-rotina', 'data-proposta': p.id }, h('h2', {}, p.titulo, ' ', selo(p.estado)), h('p', { class: 'suave' }, p.tipo === 'caso' ? 'Caso de teste' : 'Bug', ' · ', p.origem === 'IA' ? 'Sugerido por IA' + (p.cliente ? ' (' + p.cliente + ')' : '') : p.origem === 'PRUMO' ? 'Preparado pelo Prumo a partir de uma falha' : 'Criado por você', ' · ', hora(p.criadaEm)),
    p.similares.length ? DS.alerta('Parecida com ' + p.similares.length + ' proposta(s) existente(s): confira duplicidade antes de publicar.', 'aviso') : null,
    p.requisito ? h('p', {}, 'Requisito: ' + p.requisito) : null, p.risco ? h('p', {}, 'Risco: ' + p.risco) : null,
    p.tipo === 'caso' ? DS.recolher('Passos (' + (p.dados.passos || []).length + ')', h('ol', {}, (p.dados.passos || []).map(s => h('li', {}, s.acao + (s.esperado ? ' → ' + s.esperado : '')))))
      : DS.recolher('Descrição', h('pre', {}, p.dados.descricao || '')),
    rev ? h('p', { class: 'suave' }, 'Revisada por ' + rev.por + ' em ' + hora(rev.em)) : null, p.remoto ? h('p', {}, 'Publicada: ' + (p.remoto.chave || p.remoto.id) + (p.remoto.url ? ' · ' + p.remoto.url : '')) : null,
    rascunho ? h('div', { class: 'proposta-revisao' },
      h('p', { class: 'proposta-revisao-rotulo', id: 'pr-revisao-' + p.id }, tr('Revisão antes de publicar')),
      h('div', { class: 'dias-semana', role: 'group', 'aria-labelledby': 'pr-revisao-' + p.id }, checks)) : null,
    rascunho || p.estado === 'REVISADA' ? h('div', { class: 'agenda-acoes' },
      rascunho ? DS.acao('Confirmar revisão…', async () => { const v = Object.fromEntries([...checks].map(c => { const i = c.querySelector('input'); return [i.dataset.rev, i.checked]; })); const r = await api.propostaRevisar(p.id, v); if (!r.ok) avisar(r.error, true); else if (!r.data.canceled) { avisar('Revisão registrada.'); recarregar(); } }, { primaria: true }) : null,
      p.tipo === 'caso' && (p.estado === 'REVISADA' || p.origem !== 'IA') ? botao('Aprovar como cenário…', () => aprovarComoCenario(e, p, suitesLocais, recarregar), 'pr-converter-' + p.id) : null,
      p.tipo === 'caso' ? botao('Editar', () => { const cx = $('#pr-slot'); cx.replaceChildren(formularioProposta(e, p, () => { cx.replaceChildren(); recarregar(); })); }) : null,
      DS.acao('Publicar…', async () => { let tipoId; if (p.tipo === 'bug' && !p.dados.tipoId) { const m = await chamar(() => api.servicoConsultar(e.id, 'jira', 'metadados')); const tipos = (m?.dados || []).filter(t => !t.subtarefa); tipoId = (tipos.find(t => /bug|defeito/i.test(t.nome)) || tipos[0])?.id; }
        const r = await api.propostaPublicar(p.id, tipoId); if (!r.ok) { avisar(r.error, true); return; } if (r.data.canceled) return; avisar(r.data.estado === 'CONFIRMADA' ? 'Proposta publicada e confirmada.' : 'Publicação não confirmada: ' + (r.data.erro || r.data.estado), r.data.estado !== 'CONFIRMADA'); recarregar(); }, { id: 'pr-publicar-' + p.id, primaria: !rascunho }),
      botao('Descartar', async () => { if (await chamar(() => api.propostaDescartar(p.id))) recarregar(); })) : null);
}
