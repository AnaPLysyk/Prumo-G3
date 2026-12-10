'use strict';
/** Agendamentos: painéis do calendário (agenda do dia e detalhes de item ou rotina) e a distribuição dos testes de uma release. */
Object.assign(window.PrumoAgenda, (() => {
  const A = window.PrumoAgenda; const { ico, TIPOS, pad, dataDaChave, chaveDia, somarDias, minutosDe, hhmmDe, nomeDoMes, diaMes, horasDeCarga, idiomaData, dadosDoItem } = A;
  const ESTADO_DO_ITEM = { PLANEJADO: 'Planejado', CONCLUIDO: 'Concluído' };
  const assinatura = (rotulo, tipo) => h('div', { class: 'ag-assinatura', 'data-tipo': tipo }, rotulo);
  const botaoIcone = (icone, rotulo, fn, perigo) => h('button', { type: 'button', class: 'ag-icone-rodape' + (perigo ? ' perigo' : ''), title: tr(rotulo), 'aria-label': tr(rotulo), onclick: fn }, ico(icone, 15));
  const principal = (icone, rotulo, fn) => h('button', { type: 'button', class: 'ag-primario', onclick: fn }, ico(icone, 15), tr(rotulo));
  const montar = (corpo, esquerda, direita) => h('div', { class: 'ag-painel-miolo' }, h('div', { class: 'ag-painel-corpo' }, corpo), h('div', { class: 'ag-painel-rodape' }, h('div', { class: 'ag-rodape-esq' }, esquerda), direita));
  const linhaMeta = (icone, conteudo) => h('div', { class: 'ag-meta' }, ico(icone, 15), conteudo);

  /** Agenda do dia: lista do dia com horário; "Adicionar" cria um item nesse dia. */
  function painelDoDia(ctx, chave, origem) {
    const d = dataDaChave(chave); const lista = ctx.eventosDoDia(chave);
    const linhas = lista.map((ev) => h('button', { type: 'button', class: 'ag-dia-linha', 'data-tipo': ev.tipo, onclick: () => ctx.abrirEvento(ev) }, h('span', { class: 'ag-quando' }, ev.inicio),
      h('span', { class: 'ag-o-que' }, h('b', {}, ev.titulo), h('span', {}, tr(TIPOS[ev.tipo].rotulo) + (ev.origem === 'item' ? ' · ' + ev.fim : ev.estado === 'CONCLUIDO' ? ' · ' + tr('Executado') : ev.estado === 'PAUSADA' ? ' · ' + tr('Pausada') : '')))));
    const corpo = [assinatura(tr('AGENDA DO DIA'), 'dia'), h('div', { class: 'ag-dia-grande' }, pad(d.getDate())),
      h('div', { class: 'ag-dia-sub' }, `${d.toLocaleDateString(idiomaData(), { weekday: 'long' })} · ${nomeDoMes(d)} ${tr('de')} ${d.getFullYear()}`),
      h('div', { class: 'ag-dia-lista' }, lista.length ? linhas : h('div', { class: 'ag-dia-vazio' }, h('b', {}, tr('Um espaço livre para você.')), tr('Clique em adicionar para criar um compromisso ou planejar uma atividade.')))];
    ctx.camada.abrirPainel(tr('VISÃO DO DIA'), montar(corpo, h('button', { type: 'button', class: 'ag-discreto', onclick: () => ctx.camada.fecharPainel() }, tr('Fechar')), principal('plus', 'Adicionar', () => ctx.novoItem({ data: chave }))), origem);
  }

  /** Detalhes de reunião, nota ou release (itens salvos pelo Prumo no computador). */
  function detalhesDoItem(ctx, ev, origem) {
    const e = ev.bruto; const t = TIPOS[ev.tipo]; const atualizarDepois = (item) => { ctx.atualizar(); ctx.abrirItem(item); };
    const nomeProjeto = e.espacoId ? ctx.nomeDoEspaco(e.espacoId) : tr('Pessoal'); const feito = e.estado === 'CONCLUIDO';
    const metas = [linhaMeta('clock', h('span', { class: 'ag-estado' }, tr(ESTADO_DO_ITEM[e.estado] || e.estado))), linhaMeta('layers', nomeProjeto)];
    const convidados = e.reuniao?.participantes || [];
    if (e.tipo === 'reuniao' && e.reuniao) metas.push(linhaMeta('video', tr(e.reuniao.modo === 'meet' ? 'Google Meet' : 'Teams ou outro link')));
    if (e.link) metas.push(linhaMeta('link', [h('span', { class: 'ag-link-texto', title: e.link }, e.link), h('button', { type: 'button', class: 'ag-discreto ag-pequeno', onclick: async () => { try { await navigator.clipboard.writeText(e.link); ctx.camada.avisar(tr('Link copiado.')); } catch { ctx.camada.avisar(tr('Não foi possível copiar o link.')); } } }, tr('Copiar link da reunião'))]));
    if (convidados.length) metas.push(linhaMeta('users', h('ul', { class: 'ag-chips ag-chips-leitura', 'aria-label': tr('Participantes') }, convidados.map((m) => h('li', { class: 'ag-chip' }, h('span', {}, m))))));
    if (e.lembrete) metas.push(linhaMeta('bell', tr('Lembrete visual ativado')));
    const R = e.release; const horas = R ? horasDeCarga(R.testes, R.minutosPorTeste, R.reservaPercentual) : 0;
    const estimativa = R ? [h('div', { class: 'ag-regua' }), h('div', { class: 'ag-rotulo-mini' }, tr('ESFORÇO INDICATIVO · SIMULAÇÃO')), h('div', { class: 'ag-horas-total' }, `${horas.toLocaleString(idiomaData(), { maximumFractionDigits: 1 })} `, h('span', {}, tr('horas para {n} testes', { n: R.testes }))),
      h('div', { class: 'ag-mini' }, tr('Estimativa matemática inicial. Não corresponde a uma análise executada por agente.'))] : [];
    const corpo = [assinatura(tr(t.rotulo), ev.tipo), h('h2', { class: 'ag-nome-grande', 'data-foco': '', tabindex: -1 }, e.titulo),
      h('div', { class: 'ag-intervalo' }, h('div', {}, h('span', { class: 'ag-rotulo-mini' }, tr('QUANDO')), h('strong', {}, `${diaMes(e.data)} · ${e.inicio}`)), h('div', {}, h('span', { class: 'ag-rotulo-mini' }, tr('ATÉ')), h('strong', {}, e.fim))),
      h('p', { class: 'ag-descricao' }, e.descricao || tr('Nenhuma descrição adicionada.')), h('div', { class: 'ag-metas' }, metas), ...estimativa, h('div', { class: 'ag-espaco' }),
      h('div', { class: 'ag-mini' }, tr('Agendamento salvo neste computador. Não executa testes nem agentes.'))];
    const duplicar = async () => { const item = await chamar(() => api.agendaItemSalvar(undefined, dadosDoItem(e, { titulo: `${e.titulo} (${tr('cópia')})`.slice(0, 120), estado: 'PLANEJADO' }))); if (item) atualizarDepois(item); };
    const excluir = async () => {
      if (!(await chamar(() => api.agendaItemExcluir(e.id)))) return; ctx.camada.fecharPainel(false); ctx.atualizar();
      ctx.camada.avisar(tr('Agendamento excluído.'), { rotulo: 'Desfazer', fn: async () => { const item = await chamar(() => api.agendaItemSalvar(undefined, dadosDoItem(e))); if (item) atualizarDepois(item); } });
    };
    const concluir = async () => { const item = await chamar(() => api.agendaItemSalvar(e.id, dadosDoItem(e, { estado: feito ? 'PLANEJADO' : 'CONCLUIDO' }))); if (item) { atualizarDepois(item); ctx.camada.avisar(tr(feito ? 'Agendamento reaberto.' : 'Marcado como concluído.')); } };
    const convidar = async () => { if (await chamar(() => api.agendaConvite(e.id))) ctx.camada.avisar(tr('Convite aberto no seu programa de e-mail. Confirme o envio por lá.')); };
    const esquerda = [convidados.length ? h('button', { type: 'button', class: 'ag-discreto ag-pequeno', id: 'ag-convidar', onclick: convidar }, tr('Enviar convite por e-mail')) : null, R ? h('button', { type: 'button', class: 'ag-discreto ag-pequeno', title: tr('Criar blocos no calendário antes do prazo'), onclick: () => distribuirTestes(ctx, e) }, tr('Distribuir testes')) : null,
      botaoIcone('edit', 'Editar', () => ctx.novoItem({ existente: e })), botaoIcone('copy', 'Duplicar', duplicar), botaoIcone('trash', 'Excluir', excluir, true)];
    ctx.camada.abrirPainel(tr('DETALHES DO AGENDAMENTO'), montar(corpo, esquerda, principal(feito ? 'play' : 'check', feito ? 'Reabrir' : 'Concluir', concluir)), origem);
  }

  /** Horário do bloco no formato da tela (o mesmo `hhmmDe` dos outros painéis), a partir do instante da ocorrência. */
  const hhmmDoInstante = (iso) => { const d = new Date(iso); return hhmmDe(d.getHours() * 60 + d.getMinutes()); };

  /**
   * A ocorrência do horário escolhido. Medido antes de escrever isto: `ultimaExecucao` é sempre A ÚLTIMA (o trabalho
   * com `terminadoEm` mais recente) e não traz o `slot` — usá-la aqui pintaria a execução de hoje no dia de uma
   * semana atrás. A ocorrência é registro da fila, consultada pelo mesmo canal da aba Execuções da rotina
   * (`execucoes:listar`), casada pelo `slot` do bloco. É por isso que ela continua lá depois de "Agendar novamente":
   * reagendar cria trabalho novo e não toca no anterior. Sem resposta do canal se diz que não foi possível consultar;
   * "ainda não executou" é afirmação sobre o dia, não sobre a falha da consulta.
   */
  function caixaDaOcorrecao(r, ev) {
    const caixa = h('div', { class: 'ag-metas', id: 'ag-ocorrencia-do-dia' });
    const slot = String(ev.id || '').startsWith(r.id + '@') ? String(ev.id).slice(r.id.length + 1) : '';
    if (!slot) return caixa;
    const rotulo = h('div', { class: 'ag-rotulo-mini' }, tr('EXECUÇÃO DESTE DIA'));
    // Duas falhas distintas, duas respostas honestas. `chamar` devolve nulo quando o núcleo recusa, mas PROPAGA a
    // rejeição quando a chamada estoura — sem este try a caixa ficaria só com o rótulo e a promessa viraria rejeição
    // sem dono. E a tradução dos agentes é enfeite: sem catálogo mostram-se os ids crus, o que rodou não se perde.
    void (async () => {
      caixa.replaceChildren(rotulo);
      let resposta = null;
      try { resposta = await chamar(() => api.execucoes({ rotinaId: r.id, limite: 30 })); } catch { resposta = null; }
      if (!resposta) { caixa.replaceChildren(rotulo, linhaMeta('clock', tr('Não foi possível consultar a execução deste horário.'))); return; }
      const oc = (resposta.execucoes || []).find((x) => x.slot && Date.parse(x.slot) === Date.parse(slot));
      if (!oc) { caixa.replaceChildren(rotulo, linhaMeta('clock', tr('Este horário ainda não executou.'))); return; }
      // Agentes participantes: a trilha por etapa é o que o núcleo gravou desta execução; o bloco do fluxo diz qual
      // especialista respondeu por cada etapa. O catálogo só é consultado quando há id de agente a traduzir.
      const trilha = (window.PrumoAgenda.parseUltimaExecucao || (() => new Map()))(oc.resultado?.detalhes || '');
      const blocos = new Map((r.fluxoVisual?.nos || []).map((n) => [n.titulo, n]));
      // O bloco de entrada não é trabalho de ninguém: sai da lista de resultados pelo tipo do nó quando o canvas existe,
      // e pela razão fixa que o núcleo grava para ele ("Etapa de entrada.") quando a rotina foi salva como lista de
      // agentes, sem blocos. A pessoa renomeia o início, e uma trilha sem canvas não pode virar lista de participantes.
      const entrada = (titulo, u) => blocos.get(titulo)?.tipo === 'inicio' || u.motivo === 'Etapa de entrada.';
      const passos = [...trilha.entries()].filter(([titulo, u]) => !entrada(titulo, u));
      const ids = [...new Set(passos.map(([titulo]) => blocos.get(titulo)?.agente).filter(Boolean))];
      let nomes = new Map();
      if (ids.length) { try { const a = await chamar(() => api.assistenteAgentes(r.espacoId)); nomes = new Map((a?.agentes || []).map((x) => [x.id, x.nome])); } catch { nomes = new Map(); } }
      const quem = (id) => nomes.get(id) || id;
      caixa.replaceChildren(rotulo,
        linhaMeta('clock', h('span', {}, selo(oc.resultado?.status || oc.estado), ' ', `${hhmmDoInstante(oc.inicio || oc.criadoEm)} → ${oc.termino ? hhmmDoInstante(oc.termino) : tr('sem término registrado')}`, oc.duracaoMs != null ? ' · ' + duracaoDaExecucao(oc.duracaoMs) : '')),
        ids.length ? linhaMeta('users', h('span', {}, tr('Agentes que participaram'), ': ', ids.map(quem).join(', '))) : null,
        passos.length ? h('ul', { class: 'ag-chips ag-chips-leitura', 'aria-label': tr('Resultado por etapa') }, passos.map(([titulo, u]) => h('li', { class: 'ag-chip' }, h('span', {}, blocos.get(titulo)?.agente ? quem(blocos.get(titulo).agente) + ' · ' : ''), `${titulo} · ${u.status}`))) : null,
        oc.resultado?.motivo ? linhaMeta('shield', h('span', { class: 'ag-mini' }, oc.resultado.motivo)) : null,
        h('button', { type: 'button', class: 'ag-discreto ag-pequeno', onclick: () => window.PrumoOperacao?.abrirExecucao(oc) }, tr('Ver resultado, etapas e evidências')));
    })();
    return caixa;
  }

  /** Detalhes de uma rotina de QA (teste ou agente): resumo e ações; a gestão completa fica em "Abrir rotina completa". */
  function detalhesDaRotina(ctx, ev, origem) {
    const r = { autorizacoes: [], ...ev.bruto }; const L = ctx.ligacoes; const p = ctx.nomeDoEspaco(r.espacoId);
    const estadoTxt = r.estado === 'ATIVA' ? tr('Ativa') : r.estado === 'PAUSADA' ? tr('Pausada: não executa') : r.estado === 'DESATIVADA' ? tr('Desativada: não executa') : tr(L.estadosRotina[r.estado] || r.estado);
    const proxima = r.estado === 'PAUSADA' ? tr('Pausada: não executa') : r.estado === 'DESATIVADA' ? tr('Desativada: não executa') : r.proximaExecucao ? hora(r.proximaExecucao) : tr('nenhuma');
    const corpo = [assinatura(L.fluxoDe(r), ev.tipo), h('h2', { class: 'ag-nome-grande', 'data-foco': '', tabindex: -1 }, r.nome),
      h('div', { class: 'ag-intervalo' }, h('div', {}, h('span', { class: 'ag-rotulo-mini' }, tr('QUANDO')), h('strong', {}, `${diaMes(ev.data)} · ${ev.inicio}`)), h('div', {}, h('span', { class: 'ag-rotulo-mini' }, tr('PRÓXIMA EXECUÇÃO')), h('strong', {}, proxima))),
      h('p', { class: 'ag-descricao' }, `${L.textoFrequencia(r)}${r.ticket ? ' · ' + r.ticket : ''}`),
      h('div', { class: 'ag-metas' }, linhaMeta('clock', h('span', { class: 'ag-estado' }, estadoTxt)), linhaMeta('layers', `${p} · ${tr(L.ambientes[r.ambiente] || r.ambiente)}`), linhaMeta('shield', L.autorizacaoChip(r))),
      caixaDaOcorrecao(r, ev),
      h('div', { class: 'ag-espaco' }), h('div', { class: 'ag-mini' }, tr('Execuções reais e permissões continuam controladas pelo Prumo QA.'))];
    const depois = (fn, aviso) => async () => { const x = await fn(); if (x && !x.canceled) { ctx.camada.fecharPainel(false); ctx.atualizar(); if (aviso) ctx.camada.avisar(tr(aviso)); } };
    const alternar = r.estado === 'ATIVA' ? botaoIcone('pause', 'Pausar', depois(() => chamar(() => api.agendaEstado(r.id, 'pausar')), 'Rotina pausada.'))
      : r.estado !== 'CONCLUIDA' && r.estado !== 'DESATIVADA' ? botaoIcone('play', 'Retomar', depois(() => chamar(() => api.agendaEstado(r.id, 'retomar')), 'Rotina retomada.')) : null;
    // Regra da pessoa (2026-11-15): um fluxo concluído continua sendo o fluxo dela. Abrir o formulário de uma rotina
    // concluída é exatamente "agendar novamente" — o histórico do dia em que rodou não se move com a nova data.
    // §2 do fechamento 2.23.4 pede que essa seja a ação da rotina concluída, não um ícone perdido no rodapé: aqui ela
    // vira o botão primário, e "Executar agora" — que no backend cria trabalho MANUAL com `slot: null` e não toca na
    // ocorrência nem no `ultimoSlot` — passa a secundário, para não reprocesar o agendamento antigo de propósito torto.
    const concluida = r.estado === 'CONCLUIDA';
    const editar = () => { ctx.camada.fecharPainel(false); ctx.editarRotina(ev.bruto); };
    const executarAgora = async () => { if (await chamar(() => api.agendaExecutar(r.id))) ctx.camada.avisar(window.PrumoAgenda.avisoDeExecucao(r)); };
    const esquerda = [concluida ? botaoIcone('play', 'Executar agora', executarAgora) : botaoIcone('edit', 'Editar', editar), alternar,
      botaoIcone('expand', 'Abrir rotina completa', () => { ctx.camada.fecharPainel(false); ctx.abrirRotinaCompleta(ev.bruto); }),
      botaoIcone('trash', 'Excluir', depois(() => chamar(() => api.agendaExcluir(r.id))), true)];
    ctx.camada.abrirPainel(tr('DETALHES DA ROTINA'), montar(corpo, esquerda, concluida ? principal('calendar', 'Agendar novamente', editar) : principal('play', 'Executar agora', executarAgora)), origem);
  }

  /** Sugestão local: cria itens "Preparação" em dias úteis livres antes do prazo da release. Não executa nada. */
  async function distribuirTestes(ctx, e) {
    const R = e.release; if (!R) return;
    let restante = Math.ceil(horasDeCarga(R.testes, R.minutosPorTeste, R.reservaPercentual) * 60);
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0); const prazo = dataDaChave(e.data); const primeiro = somarDias(prazo, -26);
    const de = primeiro < hoje ? hoje : primeiro; const ate = somarDias(prazo, -1);
    if (ate < de) { ctx.camada.avisar(tr('Não há horários úteis livres antes da entrega.')); return; }
    const existentes = await chamar(() => api.agendaItens(undefined, chaveDia(de), chaveDia(ate)));
    if (!existentes) return;
    const blocos = []; let cursor = ate;
    for (let dia = 0; dia < 26 && restante > 0 && blocos.length < 30; dia++, cursor = somarDias(cursor, -1)) {
      if (cursor.getDay() === 0 || cursor.getDay() === 6 || cursor < de) continue;
      const k = chaveDia(cursor); const ocupados = existentes.filter((x) => x.data === k).concat(blocos.filter((x) => x.data === k));
      for (let minuto = 16 * 60 + 30; minuto >= 9 * 60 && restante > 0 && blocos.length < 30; minuto -= 30) {
        const duracao = Math.min(90, restante, 18 * 60 - minuto); if (duracao < 30) continue;
        if (ocupados.some((x) => minutosDe(x.inicio) < minuto + duracao && minutosDe(x.fim) > minuto)) continue;
        const b = { tipo: 'nota', titulo: `${tr('Preparação')} · ${e.titulo}`.slice(0, 120), descricao: tr('Bloco sugerido pelo cálculo local para organizar a validação. Não executa agentes ou testes automaticamente.'), data: k, inicio: hhmmDe(minuto), fim: hhmmDe(minuto + duracao), espacoId: e.espacoId ?? null, lembrete: false, estado: 'PLANEJADO' };
        blocos.push(b); ocupados.push(b); restante -= duracao;
      }
    }
    if (!blocos.length) { ctx.camada.avisar(tr('Não há horários úteis livres antes da entrega.')); return; }
    let criados = 0; for (const b of blocos) { if (!(await chamar(() => api.agendaItemSalvar(undefined, b)))) break; criados++; }
    ctx.atualizar(); if (criados) ctx.abrirItem(e);
    ctx.camada.avisar(`${tr('{n} blocos adicionados.', { n: criados })}${criados === blocos.length && restante > 0 ? ' ' + tr('Parte do esforço segue sem horário.') : ''}`);
  }
  return { painelDoDia, detalhesDoItem, detalhesDaRotina, distribuirTestes };
})());
