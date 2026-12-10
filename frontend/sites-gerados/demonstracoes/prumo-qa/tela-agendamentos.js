'use strict';
/** Agendamentos: horários de parede nos fusos do formulário e montagem dos campos da agenda. */
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const TIPOS = { 'orquestracao-agentes': 'Orchestrator e agentes', 'consulta-jira': 'Consulta Jira', smoke: 'Smoke', regressao: 'Regressão', 'validacao-ticket': 'Validação por ticket', 'analise-mudancas': 'Análise de mudanças', k6: 'Desempenho (k6)', 'run-qase': 'Run do Qase', 'acompanhamento-jira': 'Acompanhamento Jira' };
const AMBIENTES = { local: 'Local', teste: 'Teste', homologacao: 'Homologação', producao: 'Produção' };
const rotuloTipo = (t) => tr(TIPOS[t] || t);
const PRECISA_DE_PERMISSAO = ['smoke', 'regressao', 'validacao-ticket', 'k6', 'run-qase', 'acompanhamento-jira'];

// ---- Horário de parede <-> instante (somente para o formulário; o cálculo real de horários é do núcleo) ----
function desvioMin(ms, fuso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).filter((x) => x.type !== 'literal').map((x) => [x.type, +x.value]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000;
}
function paredeParaISO(valor, fuso) {
  const [d, t] = valor.split('T'); const [Y, M, D] = d.split('-').map(Number); const [hh, mm] = t.split(':').map(Number);
  const parede = Date.UTC(Y, M - 1, D, hh, mm); let ms = parede - desvioMin(parede, fuso) * 60000; ms = parede - desvioMin(ms, fuso) * 60000;
  const off = desvioMin(ms, fuso); const a = Math.abs(off);
  return `${valor}:00${off >= 0 ? '+' : '-'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
function instanteParaParede(iso, fuso) {
  const ms = Date.parse(iso); const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).filter((x) => x.type !== 'literal').map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const fusoLocal = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
function textoFrequencia(r) {
  const f = r.frequencia;
  if (f.tipo === 'unico') return tr('Uma vez em {quando}', { quando: hora(f.em) });
  if (f.tipo === 'intervalo') return tr('A cada {n} min', { n: f.minutos });
  if (f.tipo === 'diario') return tr('Todo dia às {hora} ({fuso})', { hora: f.hora, fuso: r.fuso });
  return tr('Semanal: {dias} às {hora} ({fuso})', { dias: f.dias.map((d) => tr(DIAS[d])).join(', '), hora: f.hora, fuso: r.fuso });
}

/** Cria campos de formulário e seletores usados na agenda. */
const campoA = (rotulo, el, id) => h('label', { class: 'ds-campo', for: id }, h('span', {}, tr(rotulo)), el);
const selecao = (id, opcoes, atual) => h('select', { id }, Object.entries(opcoes).map(([v, t]) => h('option', { value: v, selected: v === atual }, tr(t))));


/** Monta o formulário de criar ou editar uma rotina programada, com a revisão de permissões. */
// ---- Agendamentos ----
function formularioRotina(espacos, existente, aoSalvar, inicial) {
  const r = existente; const e0 = r ? r.espacoId : (estado.espaco?.id || espacos[0]?.id);
  const f = r?.frequencia || (inicial?.quando ? { tipo: 'unico' } : { tipo: 'intervalo', minutos: 60 }); const fuso0 = r?.fuso || fusoLocal();
  const nome = h('input', { id: 'rotina-nome', maxlength: 120, value: r?.nome || inicial?.nome || (inicial?.modoTela ? 'Fluxo de agentes' : '') });
  const proj = h('select', { id: 'rotina-projeto', disabled: !!r }, espacos.map((e) => h('option', { value: e.id, selected: e.id === e0 }, e.nome)));
  const tipo = selecao('rotina-tipo', TIPOS, r?.tipo || inicial?.tipo || 'smoke'); const cap = h('select', { id: 'rotina-capability' });
  // O modelo explica o objetivo e prepara uma sequência editável: nunca transforma uma consulta em escrita externa.
  const modelos = [...(window.PrumoAgenda.MODELOS_DE_FLUXO || []), ...((window.PrumoAgenda.fluxosSalvos || []).filter(f => f.espacoId === e0).map(f => ({ id: 'salvo:' + f.id, nome: f.nome, tipo: 'orquestracao-agentes', descricao: f.descricao || 'Fluxo configurado por você.', agentes: f.fluxoVisual.nos.filter(n => n.tipo === 'agente').map(n => n.agente), instrucao: '', fluxoVisual: f.fluxoVisual })))];
  const modelo = h('select', { id: 'rotina-modelo', 'aria-describedby': 'rotina-modelo-resumo' },
    modelos.map((m) => h('option', { value: m.id, selected: m.id === (r ? 'personalizado' : inicial?.modeloId || 'personalizado') }, tr(m.nome))));
  const resumoModelo = h('p', { id: 'rotina-modelo-resumo', class: 'suave inteiro', role: 'status', 'aria-live': 'polite' });
  const etapasModelo = h('ol', { id: 'rotina-modelo-etapas', class: 'inteiro', 'aria-label': tr('Etapas previstas do fluxo') });
  const gModelo = h('div', { class: 'ds-form inteiro', id: 'rotina-modelos' },
    campoA('Modelo para começar', modelo, 'rotina-modelo'), resumoModelo, etapasModelo);
  const ticket = h('input', { id: 'rotina-ticket', placeholder: 'SMART-123', value: r?.ticket || '' }); const amb = selecao('rotina-ambiente', AMBIENTES, r?.ambiente || 'local');
  const freq = selecao('rotina-freq', { unico: 'Uma vez', intervalo: 'A cada N minutos', diario: 'Todos os dias', semanal: 'Semanal' }, f.tipo);
  const em = h('input', { id: 'rotina-em', type: 'datetime-local', value: f.tipo === 'unico' ? (f.em ? instanteParaParede(f.em, fuso0) : inicial?.quando || '') : '' });
  const min = h('input', { id: 'rotina-minutos', type: 'number', min: 1, max: 44640, value: f.minutos ?? 60 }); const hr = h('input', { id: 'rotina-hora', type: 'time', value: f.hora || '09:00' });
  const dias = h('div', { class: 'ds-opcoes', id: 'rotina-dias' }, DIAS.map((d, i) => h('label', { class: 'linha' }, h('input', { type: 'checkbox', value: i, checked: (f.dias || [1, 2, 3, 4, 5]).includes(i) }), tr(d))));
  const fuso = h('input', { id: 'rotina-fuso', value: fuso0, maxlength: 64 });
  // "Uma vez em" não retrocede: o mínimo do campo é o minuto seguinte no fuso informado; rotina existente mantém o
  // horário original — EXCETO a concluída, cujo horário é histórico: reabri-la é "agendar novamente", e pedir uma nova
  // ocorrência exige um instante futuro. Deixar o valor passado passar pela regra criaria uma rotina que nunca executa.
  // Função, não constante: a isenção compara parede contra parede, e a parede do horário original depende do fuso
  // escrito no campo. Fixá-la no fuso de abertura deixava a isenção defasada depois de trocar o fuso.
  const emOriginalDeEdicao = () => r && r.estado !== 'CONCLUIDA' && r.frequencia?.tipo === 'unico' && r.frequencia.em ? instanteParaParede(r.frequencia.em, fuso.value) : null;
  // A régua é o instante, não a cadeia de parede: "datetime-local" tem precisão de MINUTO, então o minuto corrente no
  // campo pode já ter passado aos segundos (relógio em 15:16:43, valor "15:16" = 15:16:00). Comparar as duas cadeias
  // deixava passar um instante já executado — medido no pacote em 16/11 e apontado pela revisão independente.
  const emPassado = (valor) => { const ms = valor ? Date.parse(paredeParaISO(valor, fuso.value)) : Number.NaN; return Number.isFinite(ms) && ms <= Date.now(); };
  const emRetrocedido = (valor) => valor !== emOriginalDeEdicao() && emPassado(valor);
  // O mínimo do campo é o minuto SEGUINTE. Com "agora" no mínimo, o navegador aceitava o minuto em curso — que pode
  // estar perdido aos segundos — e o resultado era um salvamento recusado pelo núcleo (criação) ou uma rotina ATIVA
  // agendada num instante que já passou, que nunca executa e some do calendário (edição, que não tem essa checagem).
  const ajustarMinimoDoEm = () => { em.min = instanteParaParede(new Date(Date.now() + 60_000).toISOString(), fuso.value); };
  // "Novo › Agente" parte do slot do calendário, que pode ter passado: a rotina nova nasce depois do próprio mínimo.
  // Não é "agora" — entre preencher o nome, o agente e a instrução e clicar em salvar, o agora já virou passado e o
  // primeiro salvamento da pessoa seria recusado pela regra de acima. A margem fica além da tolerância padrão (10 min).
  const comecaDentroDe = (minutos) => instanteParaParede(new Date(Date.now() + minutos * 60_000).toISOString(), fuso.value);
  // Vale também para "Agendar novamente" de uma única concluída: o horário que já rodou é histórico, e criar a nova
  // ocorrência em instante passado daria uma rotina ATIVA que nunca executa. O dia original continua no calendário.
  // Medido no pacote (16/11): o slot executado às 14:59:43, reaberto dentro do mesmo minuto, dava valor "14:59" —
  // a comparação por cadeia de parede o lia como "agora" e o primeiro salvamento nascia atrás do relógio. Com a régua
  // em `emPassado`, o instante truncado para o minuto de baixo é sempre <= agora, então o slot executado é recusado
  // por já ter passado, e não por uma coincidência de cordas.
  if ((!r || r.estado === 'CONCLUIDA') && f.tipo === 'unico' && em.value && emRetrocedido(em.value)) em.value = comecaDentroDe(15);
  const perd = selecao('rotina-perdido', { PULAR: 'Pular o que perdi (registra como perdido)', EXECUTAR_UMA_VEZ: 'Executar uma vez ao voltar' }, r?.politicaPerdido || 'PULAR');
  const tol = h('input', { id: 'rotina-tolerancia', type: 'number', min: 0, max: 1440, value: r?.toleranciaMinutos ?? 10 });
  const autDias = h('input', { id: 'rotina-aut-dias', type: 'number', min: 1, max: 30, value: 30 });
  const autUsos = h('input', { id: 'rotina-aut-usos', type: 'number', min: 1, max: 1000, value: 100 });
  const gAut = h('div', { id: 'rotina-permissao', class: 'ds-form inteiro' },
    h('p', { class: 'suave inteiro' }, tr('O agendamento autoriza a execução do fluxo definido. Para manter o escopo seguro, escolha sua vigência e quantidade de execuções.')),
    campoA('Vigência do fluxo (1–30 dias)', autDias, 'rotina-aut-dias'), campoA('Execuções permitidas', autUsos, 'rotina-aut-usos'));
  const limites = DS.grupo('Limites da execução', gAut);
  // O Orchestrator coordena os agentes locais selecionados na ordem escolhida.
  const instrucao = h('textarea', { id: 'rotina-instrucao', maxlength: 3000, rows: 4, placeholder: tr('Ex.: Analise a cobertura do projeto, investigue falhas e produza uma síntese com evidências.') });
  instrucao.value = r?.instrucao || '';
  let agentesEscolhidos = [...(r?.agentes || [])]; let agentesDisponiveis = [];
  let editorVisual = null;
  const seletorAgente = h('select', { id: 'rotina-agente-adicionar', 'aria-label': tr('Escolher agente') });
  const listaAgentes = h('div', { id: 'rotina-agentes-ordem', class: 'ds-opcoes coluna', 'aria-live': 'polite' });
  const desenharAgentes = () => {
    const nomes = new Map(agentesDisponiveis.map(a => [a.id, a.nome]));
    listaAgentes.replaceChildren(...agentesEscolhidos.map((id, i) => h('div', { class: 'linha', 'data-agente': id },
      h('span', {}, (i + 1) + '. ' + (nomes.get(id) || id)),
      h('button', { type: 'button', disabled: i === 0, 'aria-label': tr('Mover para cima'), onclick: () => { [agentesEscolhidos[i - 1], agentesEscolhidos[i]] = [agentesEscolhidos[i], agentesEscolhidos[i - 1]]; desenharAgentes(); } }, '↑'),
      h('button', { type: 'button', disabled: i === agentesEscolhidos.length - 1, 'aria-label': tr('Mover para baixo'), onclick: () => { [agentesEscolhidos[i], agentesEscolhidos[i + 1]] = [agentesEscolhidos[i + 1], agentesEscolhidos[i]]; desenharAgentes(); } }, '↓'),
      h('button', { type: 'button', 'aria-label': tr('Remover agente'), onclick: () => { agentesEscolhidos.splice(i, 1); desenharAgentes(); editorVisual?.definirDeAgentes(agentesEscolhidos,instrucao.value); } }, '×'))));
  };
  const incluirAgente = h('button', { type: 'button', class: 'ds-acao', onclick: () => {
    if (!seletorAgente.value || agentesEscolhidos.includes(seletorAgente.value)) return;
    if (agentesEscolhidos.length >= 6) { avisar(tr('Até seis agentes por fluxo.'), true); return; }
    agentesEscolhidos.push(seletorAgente.value); desenharAgentes(); editorVisual?.definirDeAgentes(agentesEscolhidos,instrucao.value);
  } }, tr('Adicionar ao fluxo'));
  const gAgentes = h('div', { id: 'rotina-fluxo-agentes', class: 'ds-form inteiro' },
    campoA('Instrução para o Orchestrator', instrucao, 'rotina-instrucao'),
    h('p', { class: 'suave inteiro' }, tr('Os agentes consultam os dados do projeto em sequência. O resultado fica no histórico de execuções; comandos e publicações devem ser configurados pelos tipos de rotina próprios.')),
    campoA('Agente para a próxima etapa', seletorAgente, 'rotina-agente-adicionar'), incluirAgente,
    h('div', { class: 'inteiro' }, h('strong', {}, tr('Ordem das etapas')), listaAgentes));
  editorVisual = typeof window.PrumoAgenda.criarEditorVisual === 'function' ? window.PrumoAgenda.criarEditorVisual(r?.fluxoVisual || inicial?.fluxoVisual,agentesEscolhidos,instrucao.value,r?.ultimaExecucao?.detalhes||'') : null;
  const alternativaDeLista = h('details', { class: 'inteiro' }, h('summary', {}, tr('Editar ordem dos agentes em lista')), gAgentes);
  const gCanvas = h('div', { id: 'rotina-editor-visual', class: 'inteiro' }, editorVisual?.elemento || h('p', {}, tr('Editor visual indisponível neste pacote.')));
  gCanvas.addEventListener('click', () => {
    limites.hidden = !(editorVisual?.temTestes());
    const fluxoComMensagem = tipo.value === 'orquestracao-agentes' && !!editorVisual?.temNotificacao() && !!editorVisual?.temTestes();
    gTicket.hidden = !['validacao-ticket', 'consulta-jira', 'smoke', 'regressao', 'k6'].includes(tipo.value) && !fluxoComMensagem;
    gResultados.hidden = !['smoke', 'regressao', 'validacao-ticket', 'k6', 'run-qase'].includes(tipo.value) && !fluxoComMensagem;
    gPublicarJira.hidden = !['smoke', 'regressao', 'validacao-ticket', 'k6'].includes(tipo.value) && !fluxoComMensagem;
  });
  const atualizarResumoModelo = () => {
    const escolhido = modelos.find(m => m.id === modelo.value) || modelos[0];
    resumoModelo.textContent = escolhido ? tr(escolhido.descricao) : '';
    const etapas = escolhido?.agentes?.length ? escolhido.agentes : [rotuloTipo(escolhido?.tipo || tipo.value)];
    etapasModelo.replaceChildren(...etapas.map(id => h('li', {}, agentesDisponiveis.find(a => a.id === id)?.nome || tr(id))));
    etapasModelo.hidden = !etapas.length;
  };
  modelo.addEventListener('change', () => {
    const escolhido = modelos.find(m => m.id === modelo.value);
    if (!escolhido) return;
    if (escolhido.id !== 'personalizado') {
      tipo.value = escolhido.tipo;
      nome.value = tr(escolhido.nome);
      instrucao.value = tr(escolhido.instrucao || '');
      agentesEscolhidos = [...escolhido.agentes];
      desenharAgentes(); if (escolhido.fluxoVisual) editorVisual?.definir(escolhido.fluxoVisual); else editorVisual?.definirDeAgentes(agentesEscolhidos,instrucao.value);
    }
    atualizarResumoModelo();
    void atualizar();
  });
  const carregarAgentes = async () => {
    const resposta = await chamar(() => api.assistenteAgentes(proj.value));
    agentesDisponiveis = (resposta?.agentes || []).filter(a => !a.pessoal && a.id !== 'orquestrador' && !a.desligado);
    seletorAgente.replaceChildren(h('option', { value: '' }, tr('Escolha um agente')), ...agentesDisponiveis.map(a => h('option', { value: a.id }, a.nome)));
    desenharAgentes(); atualizarResumoModelo(); editorVisual?.atualizarCatalogo(agentesDisponiveis);
  };
  const publicarJira = h('input', { id: 'rotina-publicar-jira', type: 'checkbox', checked: !!r?.publicarComentarioJira });
  const publicarQase = h('input', { id: 'rotina-publicar-qase', type: 'checkbox', checked: !!r?.publicarResultadosQase });
  const anexarEvidencia = h('input', { id: 'rotina-anexar-evidencia', type: 'checkbox', checked: r?.anexarEvidencia !== false });
  const gPublicarJira = h('label', { class: 'linha inteiro', id: 'rotina-opcao-jira' }, publicarJira, tr('Comentar o resultado no ticket Jira selecionado (PASS/FAIL)'));
  const gPublicarQase = h('label', { class: 'linha inteiro', id: 'rotina-opcao-qase' }, publicarQase, tr('Publicar os resultados na run do Qase'));
  const gEvidencias = h('label', { class: 'linha inteiro', id: 'rotina-opcao-evidencias' }, anexarEvidencia, tr('Anexar evidências aos resultados enviados'));
  const gResultados = h('div', { id: 'rotina-resultados', class: 'ds-form inteiro' },
    h('h3', { class: 'inteiro' }, tr('Entrega dos resultados')), gPublicarJira, gPublicarQase, gEvidencias,
    h('p', { class: 'suave inteiro' }, tr('Publicações selecionadas ficam limitadas a esta rotina, ao ticket ou à run e à vigência configurada.')));
  const k6s = h('input', { id: 'k6-script', value: r?.k6?.script || '', placeholder: 'carga/script.js' }); const k6a = h('input', { id: 'k6-alvo', value: r?.k6?.alvo || 'http://127.0.0.1:8080' });
  const k6u = h('input', { id: 'k6-usuarios', type: 'number', min: 1, max: 50, value: r?.k6?.usuarios ?? 5 }); const k6d = h('input', { id: 'k6-duracao', type: 'number', min: 1, max: 600, value: r?.k6?.duracaoSegundos ?? 30 });
  const gCap = campoA('Automação', cap, 'rotina-capability'); const gTicket = campoA('Ticket Jira (opcional)', ticket, 'rotina-ticket');
  const trPara = h('input', { id: 'rotina-transicao-para', placeholder: 'Ex.: Em Teste', value: r?.transicaoPara || '' }); const gTrans = campoA('Status de destino no Jira (quando a validação passar)', trPara, 'rotina-transicao-para');
  const gEm = campoA('Data e hora (no fuso informado)', em, 'rotina-em'); const gMin = campoA('Intervalo (minutos)', min, 'rotina-minutos'); const gHr = campoA('Horário', hr, 'rotina-hora'); const gDias = h('div', { class: 'ds-campo inteiro' }, h('span', {}, tr('Dias da semana')), dias);
  const gK6 = h('div', { id: 'bloco-k6', class: 'ds-form inteiro' }, h('p', { class: 'suave inteiro' }, tr('k6 usa o executável oficial instalado. Limites obrigatórios: até 50 usuários virtuais e 600 s. Produção é bloqueada.')), campoA('Script k6 (dentro do projeto)', k6s, 'k6-script'), campoA('Destino (em ambiente local: localhost)', k6a, 'k6-alvo'), campoA('Usuários virtuais (1–50)', k6u, 'k6-usuarios'), campoA('Duração em segundos (1–600)', k6d, 'k6-duracao'));
  const runSel = h('select', { id: 'rotina-run' }); const gRun = campoA('Run do Qase (já criada)', runSel, 'rotina-run');
  const msg = h('div', { id: 'rotina-erro', role: 'alert' });
  const k6aviso = h('p', { class: 'suave inteiro', id: 'k6-disponibilidade' });
  gK6.prepend(k6aviso);
  const atualizar = async () => {
    ajustarMinimoDoEm();
    const t = tipo.value; const exec = ['smoke', 'regressao'].includes(t);
    const fluxoComMensagem = t === 'orquestracao-agentes' && !!editorVisual?.temNotificacao() && !!editorVisual?.temTestes();
    gCap.hidden = !exec; gK6.hidden = t !== 'k6'; gRun.hidden = t !== 'run-qase'; gTrans.hidden = t !== 'acompanhamento-jira'; gTicket.hidden = !['validacao-ticket', 'consulta-jira', 'smoke', 'regressao', 'k6'].includes(t) && !fluxoComMensagem;
    gEm.hidden = freq.value !== 'unico'; gMin.hidden = freq.value !== 'intervalo'; gHr.hidden = !['diario', 'semanal'].includes(freq.value); gDias.hidden = freq.value !== 'semanal';
    limites.hidden = !PRECISA_DE_PERMISSAO.includes(t) && !(t==='orquestracao-agentes' && editorVisual?.temTestes());
    gCanvas.hidden = t !== 'orquestracao-agentes'; alternativaDeLista.hidden = t !== 'orquestracao-agentes';
    gAgentes.hidden = t !== 'orquestracao-agentes';
    gResultados.hidden = !['smoke', 'regressao', 'validacao-ticket', 'k6', 'run-qase'].includes(t) && !fluxoComMensagem;
    gPublicarJira.hidden = !['smoke', 'regressao', 'validacao-ticket', 'k6'].includes(t) && !fluxoComMensagem;
    gPublicarQase.hidden = t !== 'run-qase'; gEvidencias.hidden = t !== 'run-qase';
    if (t === 'orquestracao-agentes') void carregarAgentes();
    const a = await chamar(() => api.espacoAutomacoes(proj.value)); const caps = a?.capacidades || [];
    editorVisual?.atualizarCapacidades(caps);
    const runs = ((await chamar(() => api.runs(proj.value))) || []).filter((x) => x.runIdRemoto);
    runSel.replaceChildren(...(runs.length ? runs : [null]).map((x) => (x ? h('option', { value: x.id, selected: x.id === r?.runLocalId }, `${x.titulo} (Qase #${x.runIdRemoto})`) : h('option', { value: '' }, tr('(nenhuma run criada no Qase)')))));
    k6aviso.textContent = a?.k6Disponivel ? tr('k6 encontrado neste computador.') : tr('k6 não encontrado no PATH: a rotina ficará NOT_RUN até instalar o k6 oficial.');
    cap.replaceChildren(...(caps.length ? caps : ['']).map((c) => h('option', { value: c, selected: c === r?.capability }, c || tr('(nenhuma capability declarada)'))));
  };
  for (const c of [tipo, freq, proj]) c.addEventListener('change', atualizar); fuso.addEventListener('change', ajustarMinimoDoEm);
  if (!r && inicial?.modeloId) { const inicialModelo = modelos.find(m => m.id === inicial.modeloId); if (inicialModelo && inicialModelo.id !== 'personalizado') { tipo.value = inicialModelo.tipo; nome.value = tr(inicialModelo.nome); instrucao.value = tr(inicialModelo.instrucao); agentesEscolhidos = [...inicialModelo.agentes]; desenharAgentes(); editorVisual?.definirDeAgentes(agentesEscolhidos,instrucao.value); } }
  atualizarResumoModelo(); void atualizar();
  const salvar = botao(r ? 'Salvar alterações' : 'Criar rotina', async () => {
    if (freq.value === 'unico' && em.value && emRetrocedido(em.value)) { msg.replaceChildren(h('div', { class: 'nota erro' }, tr('A data e a hora não podem estar no passado.'))); em.focus(); return; }
    const t = tipo.value; const dados = { nome: nome.value, espacoId: proj.value, tipo: t, ambiente: amb.value, fuso: fuso.value, politicaPerdido: perd.value, toleranciaMinutos: Number(tol.value) };
    if (t === 'orquestracao-agentes') {
      const nosAgentes = editorVisual ? editorVisual.agentes() : agentesEscolhidos;
      if (editorVisual) {
        const erros = editorVisual.validar();
        if (erros.length) { msg.replaceChildren(h('div', { class: 'nota erro' }, erros.join(' '))); return; }
        dados.fluxoVisual = editorVisual.obter();
      }
      if (!editorVisual && (!instrucao.value.trim() || !agentesEscolhidos.length)) { msg.replaceChildren(h('div', { class: 'nota erro' }, tr('Escreva a instrução e escolha ao menos um agente.'))); instrucao.focus(); return; }
      if (nosAgentes.some(id => !agentesDisponiveis.some(a => a.id === id))) { msg.replaceChildren(h('div', { class: 'nota erro' }, tr('Há agentes indisponíveis neste projeto. Revise as etapas antes de salvar.'))); seletorAgente.focus(); return; }
      dados.instrucao = instrucao.value.trim(); dados.agentes = [...nosAgentes];
    }
    if (['smoke','regressao','validacao-ticket','k6'].includes(t)) dados.publicarComentarioJira = publicarJira.checked;
    if (t === 'run-qase') { dados.publicarResultadosQase = publicarQase.checked; dados.anexarEvidencia = anexarEvidencia.checked; }
    if (['smoke', 'regressao'].includes(t)) {
      if (!cap.value) { msg.replaceChildren(h('div', { class: 'nota erro' }, tr('Este projeto não declara capabilities de automação. Vincule um executor em Testes › Pipelines ou escolha outro tipo de rotina.'))); return; }
      dados.capability = cap.value;
    } if (ticket.value.trim() && !gTicket.hidden) dados.ticket = ticket.value.trim().toUpperCase();
    if (t === 'k6') dados.k6 = { script: k6s.value, alvo: k6a.value, usuarios: Number(k6u.value), duracaoSegundos: Number(k6d.value) };
    if (t === 'run-qase') dados.runLocalId = runSel.value;
    if (t === 'consulta-jira') dados.operacaoJira = dados.ticket ? 'ticket' : 'tickets';
    if (t === 'acompanhamento-jira') dados.transicaoPara = trPara.value.trim();
    dados.frequencia = freq.value === 'unico' ? { tipo: 'unico', em: em.value ? paredeParaISO(em.value, fuso.value) : '' } : freq.value === 'intervalo' ? { tipo: 'intervalo', minutos: Number(min.value) } : freq.value === 'diario' ? { tipo: 'diario', hora: hr.value } : { tipo: 'semanal', dias: [...dias.querySelectorAll('input:checked')].map((i) => Number(i.value)), hora: hr.value };
    const permissao = (PRECISA_DE_PERMISSAO.includes(t) || t==='orquestracao-agentes' && editorVisual?.temTestes()) ? { dias: Number(autDias.value), maxUsos: Number(autUsos.value) } : undefined;
    const rr = await api.agendaSalvar(r?.id, dados, permissao);
    // A falha do canal chega como código interno ("CAPABILITY_NOT_ALLOWED: …"): na nota do formulário fala-se a língua
    // da pessoa e o texto bruto vai para o console, onde o suporte lê. Sem isso, a tela mostrava o código cru.
    if (!rr.ok) { console.warn('[agendamentos] falha ao salvar a rotina:', String(rr.error || '')); msg.replaceChildren(h('div', { class: 'nota erro' }, textoErro(rr.error))); return; }
    if (rr.data?.permissao === 'NAO_CONCEDIDA') {
      // O núcleo devolve o motivo técnico (código + frase) quando a concessão falhou por algo do projeto. Na tela fala-se
      // a língua da pessoa; o texto bruto vai para o console, onde o suporte lê. Cancelar a caixa do Windows vem sem erro.
      const bruto = String(rr.data.erro || '');
      if (bruto) console.warn('[agendamentos] permissão não concedida ao salvar:', bruto);
      const fala = bruto ? falaDaFalha({ detalhe: bruto, nome: dados.nome }) : null;
      avisar(fala && fala.reconhecida ? fala : tr('Rotina salva, mas a permissão não foi concluída. Abra a rotina em Autorização para conceder antes do horário.'), true);
    }
    else avisar(tr('Rotina salva com a permissão do fluxo.'));
    aoSalvar();
  }, 'rotina-salvar'); salvar.classList.add('primaria');
  // Agentes usam uma página de trabalho ampla; as outras rotinas mantêm o formulário de agendamento.
  const nomeC = campoA('Nome', nome, 'rotina-nome'); nomeC.classList.add('inteiro');
  if (inicial?.modoTela) {
    const basicos = DS.grupo('Dados do fluxo', nomeC, campoA('Projeto Prumo', proj, 'rotina-projeto'), campoA('Ambiente', amb, 'rotina-ambiente'));
    const modelos = DS.grupo('Modelo inicial', gModelo);
    const programacao = h('details', { class: 'pv-configuracoes', id: 'rotina-programacao', open: true },
      h('summary', {}, tr('Quando executar este fluxo')),
      h('div', { class: 'ds-form inteiro' }, campoA('Frequência', freq, 'rotina-freq'), gEm, gMin, gHr,
        campoA('Fuso horário', fuso, 'rotina-fuso'), gDias),
      limites, gTicket, gResultados,
      campoA('Ao retornar de um horário perdido', perd, 'rotina-perdido'), campoA('Tolerância (min)', tol, 'rotina-tolerancia'));
    const lista = h('details', { class: 'pv-configuracoes', id: 'rotina-lista-alternativa' },
      h('summary', {}, tr('Alternativa acessível: organizar agentes pela lista')), gAgentes);
    const abrirConfiguracao = h('button', { type: 'button', class: 'pv-acao pv-agendar', id: 'pv-configurar-abrir', 'aria-controls': 'pv-configurar-fluxo', 'aria-expanded': 'false',
      onclick: () => abrirPainel() }, tr('Configurar e agendar'));
    const fecharConfiguracao = h('button', { type: 'button', class: 'pv-acao discreta', id: 'pv-configurar-fechar', 'aria-label': tr('Fechar configurações'), onclick: () => fecharPainel() }, '×');
    const rodape = h('div', { class: 'pv-barra-salvar' },
      botao('Voltar sem salvar', aoSalvar, 'rotina-cancelar'), salvar);
    const painel = h('aside', { class: 'pv-drawer pv-vidro', id: 'pv-configurar-fluxo', role: 'region', 'aria-label': tr('Configurações do fluxo e agendamento') },
      h('div', { class: 'pv-drawer-cab' }, h('div', { class: 'pv-drawer-titulo' }, h('strong', {}, tr('Configurar fluxo')),
        DS.info(tr('Tudo pode ser personalizado antes de salvar. Consultas dos agentes geram diagnósticos, não criam tickets nem testes automaticamente.'), { rotulo: tr('Sobre este fluxo') })), fecharConfiguracao),
      h('div', { class: 'pv-drawer-corpo' }, basicos, modelos, programacao, lista), msg, rodape);
    painel.prepend(DS.alcaRedimensionar(painel, { chave: 'agenda-configurar', min: 340, max: 900 }));
    painel.hidden = true;
    function abrirPainel() {
      painel.hidden = false;
      abrirConfiguracao.setAttribute('aria-expanded', 'true');
      editorVisual?.configurandoPainel?.(true);
      nome.focus();
    }
    function fecharPainel() {
      painel.hidden = true;
      abrirConfiguracao.setAttribute('aria-expanded', 'false');
      editorVisual?.configurandoPainel?.(false);
      abrirConfiguracao.focus();
    }
    const form = h('form', { class: 'pv-form-tela pv-workspace', id: 'rotina-form', onsubmit: ev => ev.preventDefault() },
      gCanvas, abrirConfiguracao, painel);
    form.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !painel.hidden) { ev.preventDefault(); fecharPainel(); } });
    gCanvas.addEventListener('pv-modelo-selecionado', ev => {
      const id = ev.detail?.id;
      if (![...modelo.options].some(op => op.value === id)) return;
      modelo.value = id;
      modelo.dispatchEvent(new Event('change', { bubbles: true }));
    });
    requestAnimationFrame(() => {
      editorVisual?.montar();
      // A pílula é absolute e .pv-topo encolhe ao próprio conteúdo: presa à barra, right:14/top:12 a devolvia por cima
      // dos botões de zoom, onde ela engolia o "Organizar etapas". O contexto certo é a raiz do editor (a lona inteira).
      gCanvas.querySelector('.pv-editor')?.append(abrirConfiguracao);
    });
    return form;
  }
  return h('form', { class: 'ds-form', id: 'rotina-form', onsubmit: (ev) => ev.preventDefault() },
    DS.grupo('Comece por um modelo', gModelo),
    DS.grupo('Fluxo', nomeC, campoA('Projeto Prumo', proj, 'rotina-projeto'), campoA('Tipo de rotina', tipo, 'rotina-tipo'), gCanvas, alternativaDeLista, gCap, gRun, gTicket, gTrans, campoA('Ambiente', amb, 'rotina-ambiente'), gK6),
    DS.grupo('Quando', campoA('Frequência', freq, 'rotina-freq'), gEm, gMin, gHr, campoA('Fuso horário (ex.: America/Sao_Paulo)', fuso, 'rotina-fuso'), gDias),
    gResultados, limites,
    DS.grupo('Se o horário for perdido', campoA('Se o Prumo estiver fechado no horário', perd, 'rotina-perdido'), campoA('Tolerância de atraso (min)', tol, 'rotina-tolerancia'), h('p', { class: 'suave inteiro' }, tr('Computador desligado ou suspenso: o horário vira “perdido”, nunca “executado”.'))),
    msg, h('div', { class: 'ds-form-acoes' }, h('span', { class: 'ds-form-msg suave' }, tr('Salvar configura a execução no horário definido. Limites técnicos de acesso continuam válidos.')), botao('Cancelar', aoSalvar, 'rotina-cancelar'), salvar));
}

// Agendamentos: rotinas e permissoes do worker.
// Usa os mesmos canais da agenda e da fila; nenhum resultado é calculado aqui. Horário perdido nunca vira executado.
(() => {
  const PRECISA_AUT = ['smoke', 'regressao', 'validacao-ticket', 'k6', 'run-qase', 'acompanhamento-jira'];
  const ESTADOS_ROTINA = { ATIVA: 'Ativa', PAUSADA: 'Pausada', DESATIVADA: 'Desativada', CONCLUIDA: 'Concluída' };
  const fluxoDe = (r) => [rotuloTipo(r.tipo), r.capability].filter(Boolean).join(' · ');
  function autorizacaoChip(r) {
    if (!PRECISA_AUT.includes(r.tipo) && !r.fluxoVisual?.nos.some(n=>n.tipo==='teste')) return DS.chip('Não exige');
    const v = r.autorizacoes.find((a) => a.estado === 'VIGENTE'); if (v) return DS.chip('Autorizada', 'ok');
    return r.autorizacoes.length ? DS.chip(r.autorizacoes[0].estado.replaceAll('_', ' '), 'aviso') : DS.chip('Sem automação', 'aviso');
  }

  const { calendarioDaAgenda } = window.PrumoAgenda; // Os arquivos *-agendamentos.js do calendário carregam antes desta tela.

  // ======================= Agendamentos =======================
  // A tela é o calendário (rotinas + itens da agenda). A gestão de uma rotina fica no painel de detalhes e em "Abrir rotina completa".
  abas.agenda = async (el) => {
    const espacos = await chamar(api.espacos); if (!espacos) return el.append(DS.cabecalho({ titulo: 'Agendamentos' }), DS.falhaConsulta('agenda'));
    const w = await atualizarWorker(); const recarregar = () => mostrar('agenda');
    window.PrumoAgenda.fluxosSalvos = (await chamar(() => api.agendaFluxos(estado.espaco?.id))) || [];
    const mem = memoriaDaTela('agenda', 'filtros');
    calendarioDaAgenda(el, espacos, mem, recarregar, { abrirFormulario, abrirFluxoSalvo, abrirRotina, fluxoDe, autorizacaoChip, textoFrequencia, estadosRotina: ESTADOS_ROTINA, ambientes: AMBIENTES }, w);
  };
  function abrirFormulario(espacos, r, recarregar, inicial) {
    if ((r?.tipo || inicial?.tipo) === 'orquestracao-agentes') {
      // mostrar('agenda') transfere os filhos do contêiner provisório ao #conteudo.
      // Nunca escreva no contêiner antigo: ele pode estar desconectado da janela real.
      const destino = document.querySelector('#agenda-calendario')?.parentElement;
      if (!destino?.isConnected) {
        avisar(tr('Não foi possível abrir o editor. Volte a Agendamentos e tente novamente.'), true);
        return;
      }
      const voltar = () => recarregar();
      const form = formularioRotina(espacos, r, voltar, { ...inicial, modoTela: true });
      const topo = h('div', { class: 'pv-tela-topo' },
        h('div', {}, h('h1', {}, tr(r ? 'Editar fluxo de agentes' : 'Novo fluxo de agentes')),
          h('p', {}, tr('Escolha especialistas, configure cada etapa e defina quando executar.'))),
        h('button', { type: 'button', class: 'pv-voltar', id: 'fluxo-voltar', onclick: voltar }, tr('Voltar ao calendário')));
      // data-edicao-em-curso: pedido ao poll de eventos para não redesenhar esta tela por cima da edição
      // (workerDaJanela.js). O editor é uma <section>, não um <dialog>, e a guarda antiga só via modais.
      const pagina = h('section', { class: 'pv-tela', id: 'agenda-editor-agentes', 'data-edicao-em-curso': '1' }, topo, form);
      window.PrumoAgenda.desmontarCalendario?.();
      DS.fecharModal();
      destino.replaceChildren(pagina);
      requestAnimationFrame(() => form.querySelector('#rotina-nome')?.focus());
      return;
    }
    DS.modal(r ? tr('Editar rotina') : tr('Nova rotina'), formularioRotina(espacos, r, () => { DS.fecharModal(); recarregar(); }, inicial), { tamanho: 'lg', subtitulo: r ? [DS.chip(fluxoDe(r))] : [h('span', {}, tr('Projeto, fluxo, ambiente e horário. A rotina prepara a execução; o resultado vem do núcleo.'))] });
    $('#rotina-nome')?.focus();
  }
  function abrirFluxoSalvo(espacos, fluxo, recarregar) {
    const destino = document.querySelector('#agenda-calendario')?.parentElement;
    if (!destino?.isConnected) { avisar(tr('Não foi possível abrir o editor. Volte a Agendamentos e tente novamente.'), true); return; }
    const espacoId = fluxo?.espacoId || estado.espaco?.id || espacos[0]?.id;
    const nome = h('input', { id: 'fluxo-salvo-nome', maxlength: 120, value: fluxo?.nome || '' });
    const descricao = h('textarea', { id: 'fluxo-salvo-descricao', maxlength: 500, rows: 3 }); descricao.value = fluxo?.descricao || '';
    const editor = window.PrumoAgenda.criarEditorVisual?.(fluxo?.fluxoVisual); const aviso = h('div', { role: 'alert' });
    const voltar = () => recarregar();
    const salvar = DS.acao('Salvar fluxo', async () => {
      const erros = editor?.validar?.() || ['Editor visual indisponível.']; if (erros.length) { aviso.replaceChildren(DS.alerta(erros.join(' '), 'falha')); return; }
      const r = await chamar(() => api.agendaFluxoSalvar(fluxo?.id, { espacoId, nome: nome.value.trim(), descricao: descricao.value.trim(), fluxoVisual: editor.obter() }));
      if (r) { avisar(tr('Fluxo salvo. Ele já pode ser usado em Agendamentos.')); voltar(); }
    }, { primaria: true, icone: 'salvar' });
    const form = h('section', { class: 'pv-form-tela pv-workspace', id: 'fluxo-salvo-editor' },
      h('div', { class: 'pv-drawer pv-vidro', id: 'fluxo-salvo-dados' }, h('div', { class: 'pv-drawer-cab' }, h('strong', {}, fluxo ? tr('Editar fluxo') : tr('Novo fluxo'))), h('div', { class: 'pv-drawer-corpo ds-form' }, campoA('Nome do fluxo', nome, 'fluxo-salvo-nome'), campoA('Descrição', descricao, 'fluxo-salvo-descricao'), DS.info(tr('Este fluxo fica pronto para agendar, mas não tem horário, execução ou permissão até ser usado em Agendamentos.')), aviso, h('div', { class: 'ds-form-acoes' }, DS.acao('Voltar', voltar), salvar))),
      h('div', { class: 'inteiro' }, editor?.elemento || DS.alerta('Editor visual indisponível neste pacote.', 'falha')));
    const topo = h('div', { class: 'pv-tela-topo' }, h('div', {}, h('h1', {}, fluxo ? tr('Editar fluxo reutilizável') : tr('Criar fluxo reutilizável')), h('p', {}, tr('Monte as etapas no mesmo canvas e use este fluxo quando criar um agendamento.'))), h('button', { type: 'button', class: 'pv-voltar', onclick: voltar }, tr('Voltar ao calendário')));
    const pagina = h('section', { class: 'pv-tela', id: 'agenda-editor-agentes', 'data-edicao-em-curso': '1' }, topo, form);
    window.PrumoAgenda.desmontarCalendario?.(); destino.replaceChildren(pagina);
    requestAnimationFrame(async () => { editor?.montar?.(); nome.focus(); const agentes = await chamar(() => api.assistenteAgentes(espacoId)); editor?.atualizarCatalogo?.((agentes?.agentes || []).filter(a => !a.pessoal && a.id !== 'orquestrador' && !a.desligado)); });
  }
  async function abrirRotina(r, espacos, recarregar) {
    const p = espacos.find((e) => e.id === r.espacoId); const precisa = PRECISA_AUT.includes(r.tipo) || !!r.fluxoVisual?.nos.some(n=>n.tipo==='teste'); const ult = r.ultimaExecucao;
    const dias = h('input', { type: 'number', min: 1, max: 30, value: 7, id: 'aut-dias-' + r.id }); const usos = h('input', { type: 'number', min: 1, max: 1000, value: 20, id: 'aut-usos-' + r.id });
    const reabrir = async () => { const l = await chamar(() => api.agendaListar()); const nova = (l || []).find((x) => x.id === r.id); if (nova) abrirRotina(nova, espacos, recarregar); else { DS.fecharModal(); recarregar(); } };
    const vigente = r.autorizacoes.find((a) => a.estado === 'VIGENTE');
    const [nav, painel] = DS.abasModal([
      ['geral', tr('Visão geral'), null, () => [DS.meta([['Projeto', p?.nome || '—'], ['Fluxo', rotuloTipo(r.tipo)], ['Automação', r.capability || '—'], ['Ticket', r.ticket || '—'], ['Ambiente', tr(AMBIENTES[r.ambiente] || r.ambiente)], ['Frequência', textoFrequencia(r)], ['Próxima execução', r.proximaExecucao ? hora(r.proximaExecucao) : tr('nenhuma')], ['Fuso', r.fuso], ['Se perdido', r.politicaPerdido === 'EXECUTAR_UMA_VEZ' ? tr('Executar uma vez ao voltar') : tr('Pular e registrar como perdido')], ['Tolerância', tr('{n} min', { n: r.toleranciaMinutos })]], { linha: true }),
        DS.bloco('Última execução', ult ? h('p', {}, selo(ult.resultado || ult.estado), ' ', hora(ult.em), ult.motivo ? h('span', { class: 'ds-sub' }, ult.motivo) : null) : h('p', { class: 'suave' }, tr('ainda não executada'))),
        DS.bloco('Regras da rotina', h('ul', { class: 'ds-lista' }, h('li', {}, h('strong', {}, tr('Permissão')), h('span', { class: 'ds-sub' }, precisa ? (vigente ? tr('Permissão vigente até {q}{u}.', { q: hora(vigente.validaAte), u: vigente.usos ? ' · ' + tr('usos {n}', { n: vigente.usos }) : '' }) : tr('Sem permissão vigente: a rotina não executa no horário. Salve a rotina novamente ou renove em Autorização.')) : tr('Consulta sem execução de testes: não exige permissão.'))),
          h('li', {}, h('strong', {}, tr('Em caso de falha')), h('span', { class: 'ds-sub' }, tr('Quando a rotina falha ou é bloqueada, o resultado fica na aba Execuções da rotina; o aviso segue as preferências de notificação.'))),
          h('li', {}, h('strong', {}, tr('Resultados')), h('span', { class: 'ds-sub' }, r.tipo === 'run-qase' ? tr(r.publicarResultadosQase ? 'Resultados publicados na run do Qase conforme a configuração deste agendamento.' : 'Resultados mantidos no Prumo; publicação no Qase desligada.') : r.ticket ? tr(r.publicarComentarioJira ? 'Comentário Jira configurado neste agendamento para resultados PASS/FAIL.' : 'Resultado guardado no Prumo; comentário Jira desligado.') : tr('Execuções do Prumo, com etapas, logs e evidências.'))))),
        DS.recolher('O que esta rotina pode fazer', h('ul', { class: 'ds-lista' }, r.permissoes.map((x) => h('li', {}, x)))),
        r.erros.length ? DS.recolher(tr('Problemas recentes ({n})', { n: r.erros.length }), h('ul', { class: 'ds-lista' }, r.erros.map((x) => h('li', {}, h('code', {}, x.codigo || ''), ' ', x.motivo))), { aberto: true }) : null]],
      ['autorizacao', tr('Autorização'), r.autorizacoes.length || null, () => (precisa ? [h('p', { class: 'suave' }, tr('A permissão é concedida ao salvar o agendamento e vale até o prazo ou o limite de usos. Renove aqui se vencer ou se o comando do projeto mudar.')), r.autorizacoes.length ? h('ul', { class: 'ds-lista' }, r.autorizacoes.map((a) => h('li', {}, h('code', {}, a.capability), ' ', selo(a.estado), h('span', { class: 'ds-sub' }, [a.validaAte ? tr('até {quando}', { quando: hora(a.validaAte) }) : '', a.usos ? tr('usos {n}', { n: a.usos }) : ''].filter(Boolean).join(' · ')), a.id && a.estado === 'VIGENTE' ? DS.acao('Revogar ' + a.capability, async () => { if (await chamar(() => api.agendaRevogar(a.id))) reabrir(); }, { compacto: true }) : null))) : h('p', { class: 'suave' }, tr('Sem automação associada.')),
        h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Validade (dias, 1–30)', dias), DS.campo('Máximo de execuções', usos), h('div', { class: 'ds-form-acoes' }, DS.acao('Renovar permissão…', async () => { const x = await chamar(() => api.agendaAutorizar(r.id, Number(dias.value), Number(usos.value))); if (x && !x.canceled) { avisar(tr('Permissão renovada.')); reabrir(); } }, { primaria: true })))]
        : [DS.estadoTela('vazio', 'Esta rotina não exige autorização', 'Consultas não executam testes nem escrevem em serviços.', [], { compacto: true })])],
      ['execucoes', tr('Execuções'), null, async () => { const x = await chamar(() => api.execucoes({ rotinaId: r.id, limite: 20 })); const l = x?.execucoes || [];
        return l.length ? [DS.tabela({ colunas: ['Iniciada em', 'Origem', 'Duração', 'Resultado'], linhas: l.map((y) => ({ attrs: { 'data-exec-rotina': y.id }, abrir: () => window.PrumoOperacao.abrirExecucao(y), celulas: [hora(y.inicio || y.criadoEm), y.origem === 'AGENDA' ? tr('Agenda') : tr('Manual'), duracaoDaExecucao(y.duracaoMs), h('div', {}, selo(y.resultado?.status || y.estado), y.resultado?.motivo ? h('span', { class: 'ds-sub' }, y.resultado.motivo) : null)] })) }), DS.link('Ver todas em Execuções', () => { estado.filtroExec = { rotinaId: r.id, selecionadoQuando: estado.espaco?.id ?? null }; mostrar('execucoes'); })]
          : [DS.estadoTela('vazio', 'Nenhuma execução desta rotina', null, [], { compacto: true })]; }]
    ]);
    DS.modal(r.nome, [nav, painel, DS.rodape(
      DS.acao('Excluir', async () => { const x = await chamar(() => api.agendaExcluir(r.id)); if (x && !x.canceled) { DS.fecharModal(); recarregar(); } }, { classe: 'perigo' }), h('span', { class: 'ds-form-msg' }),
      r.estado !== 'DESATIVADA' && r.estado !== 'CONCLUIDA' ? DS.acao('Desativar', async () => { if (await chamar(() => api.agendaEstado(r.id, 'desativar'))) void reabrir(); }) : null,
      r.estado === 'ATIVA' ? DS.acao('Pausar', async () => { if (await chamar(() => api.agendaEstado(r.id, 'pausar'))) void reabrir(); }, { icone: 'pausa' }) : r.estado !== 'CONCLUIDA' ? DS.acao('Retomar', async () => { if (await chamar(() => api.agendaEstado(r.id, 'retomar'))) void reabrir(); }, { icone: 'play' }) : null,
      DS.acao('Editar', () => abrirFormulario(espacos, r, recarregar), { icone: 'editar' }),
      DS.acao('Executar agora', async () => { const x = await chamar(() => api.agendaExecutar(r.id)); if (x) { avisar(window.PrumoAgenda.avisoDeExecucao(r)); setTimeout(() => { if (estado.aba === 'agenda' && document.querySelector('#qualidade-dialog')?.open) void reabrir(); }, 1500); } }, { primaria: true, icone: 'play' }))],
    { tamanho: 'lg', subtitulo: [selo(r.estado), DS.chip(fluxoDe(r)), p ? DS.origem('prumo', p.nome) : null, autorizacaoChip(r)] });
  }

})();
