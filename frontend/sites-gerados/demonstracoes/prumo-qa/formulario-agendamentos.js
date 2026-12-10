'use strict';
/** Agendamentos: painel "Novo/Editar" dos itens do calendário (reunião, nota e prazo de release). Teste e Agente abrem o formulário de rotina. */
Object.assign(window.PrumoAgenda, (() => {
  const { ico, TIPOS, TIPO_DO_ITEM, TIPO_DO_ITEM_NO_BACKEND, hhmmDe, minutosDe, horasDeCarga, idiomaData, chaveDia } = window.PrumoAgenda;
  const ABAS = ['meeting', 'note', 'manual', 'agent', 'release'];
  const LIMITE_DE_PARTICIPANTES = 20;
  const analisar = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) && !u.username && !u.password && !/\s/.test(v) && v.length <= 300 ? u : null; } catch { return null; } };
  const linkValido = (v) => !!analisar(v);
  const linkDoMeet = (v) => { const u = analisar(v); return !!u && u.protocol === 'https:' && u.hostname === 'meet.google.com'; };
  const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;

  /** opcoes: { camada, espacos, existente (item do backend ou null), tipo, data, inicio, espacoPadrao, aoSalvar(item, editou, convidar), aoEscolherRotina(tipo, data, inicio), aoCancelar } */
  function formularioDeItem({ camada, espacos, existente: e, tipo: tipoInicial, data, inicio, espacoPadrao = '', aoSalvar, aoEscolherRotina, aoCancelar }) {
    let tipo = e ? TIPO_DO_ITEM[e.tipo] : tipoInicial;
    let modo = e?.reuniao?.modo || (e?.link && !linkDoMeet(e.link) ? 'link' : 'meet'); const participantes = [...(e?.reuniao?.participantes || [])];
    const campo = (id, rotulo, el, classe) => h('div', { class: 'ag-campo' + (classe ? ' ' + classe : ''), id: id + '-caixa' }, h('label', { for: id }, tr(rotulo)), el);
    const titulo = h('input', { id: 'ag-titulo', class: 'ag-titulo-campo', maxlength: 120, placeholder: tr('O que vamos agendar?'), 'aria-label': tr('Nome do agendamento'), autocomplete: 'off', 'data-foco': '', value: e?.titulo || '' });
    const dia = h('input', { id: 'ag-dia', class: 'ag-campo-entrada', type: 'date', value: e?.data || data });
    const hoje = chaveDia(new Date());
    // Nota é anotação/lembrete e aceita data passada; reunião e release não retrocedem. Item existente mantém a data original ao ser editado.
    const dataRetrocedida = (valor) => valor < hoje && !(e && valor === e.data);
    const ajustarDataMinima = () => { if (tipo === 'note') dia.removeAttribute('min'); else dia.min = hoje; };
    const projeto = h('select', { id: 'ag-projeto', class: 'ag-campo-entrada' }, h('option', { value: '' }, tr('Pessoal')), espacos.map((x) => h('option', { value: x.id, selected: x.id === (e ? e.espacoId : espacoPadrao) }, x.nome)));
    const comeca = h('input', { id: 'ag-inicio', class: 'ag-campo-entrada', type: 'time', value: e?.inicio || inicio });
    const termina = h('input', { id: 'ag-fim', class: 'ag-campo-entrada', type: 'time', value: e?.fim || hhmmDe(Math.min(23 * 60 + 59, minutosDe(inicio) + 60)) });
    const notas = h('textarea', { id: 'ag-notas', class: 'ag-campo-entrada', maxlength: 2500, placeholder: tr('Links, contexto, participantes, plano de validação…') }); notas.value = e?.descricao || '';
    const link = h('input', { id: 'ag-link', class: 'ag-campo-entrada', type: 'url', maxlength: 300, value: e?.link || '' });
    const testes = h('input', { id: 'ag-testes', class: 'ag-campo-entrada', type: 'number', min: 1, max: 5000, value: e?.release?.testes ?? 36 });
    const minutos = h('input', { id: 'ag-minutos', class: 'ag-campo-entrada', type: 'number', min: 1, max: 240, value: e?.release?.minutosPorTeste ?? 12 });
    const reserva = h('input', { id: 'ag-reserva', class: 'ag-campo-entrada', type: 'number', min: 0, max: 200, value: e?.release?.reservaPercentual ?? 20 });
    const lembrete = h('input', { type: 'checkbox', id: 'ag-lembrete', checked: !!e?.lembrete });
    const total = h('strong', {}); const ajuda = h('p', {});
    const simular = () => {
      const t = Number(testes.value) || 0, a = Number(minutos.value) || 0, r = Number(reserva.value) || 0;
      total.textContent = `${horasDeCarga(t, a, r).toLocaleString(idiomaData(), { maximumFractionDigits: 1 })} ${tr('horas')}`;
      ajuda.textContent = tr('{t} testes × {a} min + {r}% de reserva. Estimativa preliminar.', { t, a, r });
    };
    for (const c of [testes, minutos, reserva]) c.addEventListener('input', simular);

    // Reunião: modo (Meet ou outro link) e e-mails de quem vai participar, como chips.
    const rotuloLink = h('label', { for: 'ag-link' }); const caixaLink = h('div', { class: 'ag-campo ag-inteiro', id: 'ag-link-caixa' }, rotuloLink, link);
    const emailNovo = h('input', { id: 'ag-email', class: 'ag-campo-entrada', type: 'email', maxlength: 254, autocomplete: 'off', placeholder: tr('nome@empresa.com'), 'aria-describedby': 'ag-email-dica' });
    const chips = h('ul', { class: 'ag-chips', 'aria-label': tr('Participantes') });
    const desenharChips = () => chips.replaceChildren(...participantes.map((m) => h('li', { class: 'ag-chip' }, h('span', {}, m), h('button', { type: 'button', 'aria-label': tr('Remover {email}', { email: m }), title: tr('Remover {email}', { email: m }), onclick: () => { participantes.splice(participantes.indexOf(m), 1); desenharChips(); emailNovo.focus(); } }, ico('x', 12)))));
    function adicionarEmail(texto) {
      const m = texto.trim().toLowerCase(); if (!m) return true;
      if (!emailValido(m)) { emailNovo.focus(); camada.avisar(tr('Este e-mail não parece válido: {email}', { email: m })); return false; }
      if (participantes.includes(m)) { camada.avisar(tr('Este e-mail já foi adicionado.')); emailNovo.value = ''; return true; }
      if (participantes.length >= LIMITE_DE_PARTICIPANTES) { camada.avisar(tr('No máximo {n} participantes.', { n: LIMITE_DE_PARTICIPANTES })); return false; }
      participantes.push(m); emailNovo.value = ''; desenharChips(); return true;
    }
    emailNovo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); adicionarEmail(emailNovo.value); } else if (ev.key === 'Backspace' && !emailNovo.value && participantes.length) { participantes.pop(); desenharChips(); } });
    emailNovo.addEventListener('paste', (ev) => { const t = ev.clipboardData?.getData('text') || ''; if (/[,;\s]/.test(t.trim())) { ev.preventDefault(); for (const parte of t.split(/[,;\s]+/)) if (!adicionarEmail(parte)) break; } });
    const modos = h('div', { class: 'ag-modos', role: 'group', 'aria-label': tr('Como será a reunião') }, [['meet', 'Google Meet'], ['link', 'Teams ou outro link']].map(([k, t]) => h('button', { type: 'button', class: 'ag-escolha', 'data-modo': k, onclick: () => { modo = k; mostrarModo(); } }, tr(t))));
    const caixaEmails = h('div', { class: 'ag-campo ag-inteiro', id: 'ag-email-caixa' }, h('label', { for: 'ag-email' }, tr('E-mail de quem vai participar')), chips, emailNovo, h('p', { class: 'ag-dica', id: 'ag-email-dica' }, tr('Digite o e-mail e use Enter ou vírgula. Opcional.')));
    const instantaneo = h('div', { class: 'ag-secao ag-meet-instantaneo', id: 'ag-meet-instantaneo' },
      h('button', { type: 'button', class: 'ag-primario', id: 'ag-abrir-meet', onclick: async () => {
        const resposta = await chamar(() => api.agendaMeetAbrir());
        if (resposta?.opened) camada.avisar(tr('O Google Meet foi aberto no navegador. Crie a sala lá e cole o link aqui se quiser incluí-la no agendamento.'));
      } }, ico('video', 14), tr('Iniciar reunião no Google Meet')),
      h('p', { class: 'ag-dica' }, tr('O Google cria a sala no navegador. O Prumo não gera nem salva o link automaticamente.')));
    const blocoReuniao = h('div', { class: 'ag-bloco-reuniao' }, instantaneo, caixaLink, caixaEmails);
    const mostrarModo = () => {
      instantaneo.hidden = modo !== 'meet';
      for (const b of modos.children) { b.classList.toggle('ativa', b.dataset.modo === modo); b.setAttribute('aria-pressed', String(b.dataset.modo === modo)); }
      rotuloLink.textContent = tr(modo === 'meet' ? 'Link direto do Meet' : 'Link da reunião'); link.placeholder = modo === 'meet' ? 'https://meet.google.com/abc-defg-hij' : 'https://teams.microsoft.com/...';
    };
    desenharChips(); mostrarModo();

    const secaoRelease = h('div', { class: 'ag-secao' }, h('div', { class: 'ag-secao-nome' }, ico('sparkle', 13), tr('Planejamento de QA'), h('small', {}, tr('prévia local'))),
      h('div', { class: 'ag-estimativa-linha' }, campo('ag-testes', 'Testes', testes), campo('ag-minutos', 'Min/teste', minutos), campo('ag-reserva', 'Reserva %', reserva)),
      h('div', { class: 'ag-estimador' }, h('span', { class: 'ag-rotulo-mini' }, tr('CARGA ESTIMADA · SIMULAÇÃO')), total, ajuda),
      h('div', { class: 'ag-dica' }, tr('Depois de salvar este prazo, abra os detalhes e distribua as atividades antes da entrega.')));
    const salvarEConvidar = h('button', { type: 'button', class: 'ag-discreto', id: 'ag-salvar-convidar', onclick: () => salvar(true) }, ico('mail', 14), tr('Salvar e convidar'));
    const mostrarTipo = () => { ajustarDataMinima(); modos.hidden = blocoReuniao.hidden = salvarEConvidar.hidden = tipo !== 'meeting'; secaoRelease.hidden = tipo !== 'release'; notas.placeholder = tipo === 'manual' ? tr('Passos do teste manual, dados necessários e resultado esperado. Este compromisso não executa uma automação.') : tipo === 'release' ? tr('Objetivo da entrega, riscos, escopo e critérios de aprovação.') : tr('Links, contexto, participantes e detalhes.'); for (const b of abas.children) { b.classList.toggle('ativa', b.dataset.tipo === tipo); b.setAttribute('aria-selected', String(b.dataset.tipo === tipo)); } };
    const abas = h('div', { class: 'ag-abas-tipo', role: 'tablist', 'aria-label': tr('Tipo de agendamento') }, ABAS.map((t) => {
      const rotina = t === 'agent';
      return h('button', { type: 'button', role: 'tab', class: 'ag-aba-tipo', 'data-tipo': t, disabled: !!e && rotina, title: e && rotina ? tr('Rotinas se editam pelos detalhes da própria rotina.') : null, onclick: () => {
        if (rotina) { aoEscolherRotina(t, dia.value || data, comeca.value || inicio); return; }
        tipo = t; mostrarTipo();
      } }, ico(TIPOS[t].icone, 19), tr(TIPOS[t].aba));
    }));
    const erro = (campoComFoco, msg) => { campoComFoco.focus(); camada.avisar(tr(msg)); return null; };
    function coletar() {
      const nome = titulo.value.trim();
      if (!nome) return erro(titulo, 'Informe o nome do agendamento.');
      if (!dia.value || !comeca.value || !termina.value || minutosDe(termina.value) <= minutosDe(comeca.value)) return erro(!dia.value ? dia : !comeca.value ? comeca : termina, 'Confira a data e os horários.');
      if (tipo !== 'note' && dataRetrocedida(dia.value)) return erro(dia, 'A data não pode ser anterior a hoje.');
      const url = link.value.trim();
      if (tipo === 'meeting' && url && modo === 'meet' && !linkDoMeet(url)) return erro(link, 'No modo Google Meet, cole o link direto: https://meet.google.com/...');
      if (tipo === 'meeting' && url && !linkValido(url)) return erro(link, 'O link precisa começar com http:// ou https://.');
      if (tipo === 'meeting' && emailNovo.value.trim() && !adicionarEmail(emailNovo.value)) return null;
      const dados = { tipo: TIPO_DO_ITEM_NO_BACKEND[tipo], titulo: nome, descricao: notas.value.trim(), data: dia.value, inicio: comeca.value, fim: termina.value, espacoId: projeto.value || null, lembrete: lembrete.checked, estado: e?.estado || 'PLANEJADO' };
      if (tipo === 'meeting') { if (url) dados.link = url; dados.reuniao = { modo, participantes: [...participantes] }; }
      if (tipo === 'release') dados.release = { testes: Math.max(1, Math.round(Number(testes.value)) || 36), minutosPorTeste: Math.max(1, Math.round(Number(minutos.value)) || 12), reservaPercentual: Math.max(0, Math.round(Number(reserva.value)) || 0) };
      return dados;
    }
    async function salvar(convidar = false) {
      const dados = coletar(); if (!dados) return;
      if (convidar && !dados.reuniao?.participantes.length) { emailNovo.focus(); camada.avisar(tr('Adicione ao menos um e-mail de quem vai participar.')); return; }
      const item = await chamar(() => api.agendaItemSalvar(e?.id, dados)); if (item) aoSalvar(item, !!e, convidar);
    }
    titulo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); (tipo === 'meeting' ? modos.firstChild : dia).focus(); } });
    const principal = h('button', { type: 'button', class: 'ag-primario', id: 'ag-salvar', onclick: () => salvar(false) }, ico('check', 14), tr(e ? 'Salvar alterações' : 'Adicionar à agenda'));
    const corpo = h('div', { class: 'ag-painel-corpo' }, abas,
      h('div', { class: 'ag-formulario' }, titulo, modos, h('div', { class: 'ag-linha-dupla' }, campo('ag-dia', 'Dia', dia), campo('ag-projeto', 'Projeto ou contexto', projeto)),
        h('div', { class: 'ag-linha-dupla' }, campo('ag-inicio', 'Começa', comeca), campo('ag-fim', 'Termina', termina)), campo('ag-notas', 'Anotações e detalhes', notas, 'ag-inteiro'), blocoReuniao, secaoRelease,
        h('label', { class: 'ag-interruptor' }, lembrete, tr('Lembrete visual enquanto a agenda estiver aberta'))));
    mostrarTipo(); simular();
    return h('div', { class: 'ag-painel-miolo' }, corpo, h('div', { class: 'ag-painel-rodape' }, h('button', { type: 'button', class: 'ag-discreto', id: 'ag-cancelar', onclick: aoCancelar }, ico('x', 14), tr('Cancelar')), h('div', { class: 'ag-rodape-dir' }, salvarEConvidar, principal)));
  }
  return { formularioDeItem, linkValido, linkDoMeet };
})());
