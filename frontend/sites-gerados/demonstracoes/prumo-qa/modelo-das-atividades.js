'use strict';
/** Modelo do painel de atividades: só o que está em atividade agora — conversas, especialistas, aparelhos em teste e ligações reais. */
const PrumoModeloAtividades = (() => {
  const { NS, sv, TAM, GAP, MAX_COLUNAS, MAX_FOLHAS, RECENTE_MS, CORES_FERRAMENTA, CORES_AGENTE, CORES_ROTINA, classe, curto, data, duracao, dentroDaJanela, recente, temaClaro, corCodex, ambientesDoTeste, nomeCliente, nomeModo, externoDe, nomeDoAgente, fluxoDaConversa, tecnicoDaConversa, assinatura, terminalDoCoordenador, dispor, disporCom } = PrumoBaseDasAtividades;

  // ---------- Avanço publicado pelo processo principal ----------
  // O quadro se alimenta do que está gravado; o recado do processo principal só adianta esse mesmo registro, para a
  // pessoa ver a etapa que dura menos que um ciclo de varredura. Entre recados vale a ordem de entrega (`n`): o que
  // chega atrasado não desfaz o estado já mostrado. Contra o arquivo vale o conteúdo mais avançado — o arquivo é a
  // verdade consultável, e um recado nunca vence um término que o disco já registrou.
  const concluidas = (o) => (o.etapas || []).filter((e) => e.fim).length;
  const terminado = (o) => !!o && o.estado !== 'EXECUTANDO';
  /** O recado sabe mais que a leitura do arquivo? */
  const avancoMaisNovoQueODisco = (avanco, disco) => {
    if (!disco) return true;
    if (terminado(disco)) return false;
    if (terminado(avanco)) return true;
    return concluidas(avanco) > concluidas(disco);
  };
  const colocarNoLugar = (dados, r) => {
    if (!dados || !Array.isArray(dados.orquestracoes)) return false;
    const i = dados.orquestracoes.findIndex((o) => o && o.id === r.id);
    if (i >= 0) dados.orquestracoes[i] = r; else dados.orquestracoes.unshift(r);
    return true;
  };
  /**
   * Aplica um recado de avanço. `rastro` é por orquestração e vive enquanto o painel está montado: reabrir o painel
   * recomeça do arquivo, que é a reconciliação. Fora do projeto aberto, nada entra no rastro nem no quadro.
   */
  function aplicarAvanco(rastro, dados, aviso, espacoId) {
    const r = aviso && aviso.orquestracao;
    if (!r || typeof r.id !== 'string' || typeof r.estado !== 'string') return false;
    if (espacoId && r.espacoId !== espacoId) return false;
    const emQuadro = Array.isArray(dados && dados.orquestracoes) ? dados.orquestracoes.find((o) => o && o.id === r.id) : null;
    // O quadro já viu o fim desta investigação: recado atrasado não reabre o que terminou, seja qual for a ordem de chegada.
    if (terminado(emQuadro) && !terminado(r)) return false;
    const n = Number(aviso.n), visto = rastro.get(r.id);
    if (Number.isFinite(n) && visto && visto.n >= n) return false;
    rastro.set(r.id, { n: Number.isFinite(n) ? n : (visto ? visto.n + 1 : 1), registro: r });
    return colocarNoLugar(dados, r);
  }
  /** Depois de cada leitura do arquivo, devolve ao quadro o que o recado viu antes e descarta o que o arquivo já alcançou. */
  function reconciliarAvancos(rastro, dados) {
    if (!dados || !Array.isArray(dados.orquestracoes)) return false;
    let mudou = false;
    for (const [id, a] of [...rastro]) {
      const disco = dados.orquestracoes.find((o) => o && o.id === id);
      if (avancoMaisNovoQueODisco(a.registro, disco)) mudou = colocarNoLugar(dados, a.registro) || mudou;
      // Estado terminal é o fim da linha para aquela investigação: chegou ao quadro ou ao arquivo, sai do rastro.
      else if (terminado(a.registro) || terminado(disco)) rastro.delete(id);
    }
    return mudou;
  }

  // ---------- Modelo: só o que está em atividade; conversas, especialistas, aparelhos em teste e ligações reais ----------
  function modelar(d) {
    const dadosOriginais = d;
    const recenteAtivo = dentroDaJanela, EXECUTANDO_MS = 300000;
    const conversasTodas = d.conversas || []; // o painel filtra pelo que roda agora; o modal ainda abre o histórico recente
    d = { ...d, atividades: d.atividades || [], execucoes: d.execucoes || [], agentes: d.agentes || [], conversas: d.conversas || [], auditoria: d.auditoria || [],
      orquestracoes: (d.orquestracoes || []).map(o => ({ ...o, etapas: o.etapas || [], agentes: o.agentes || [] })) };
    const nomeAg = (id) => d.agentes.find(a => a.id === id)?.nome || id;
    const orqDe = (c) => c.orquestracao || d.orquestracoes.find((o) => (c.orquestracaoId && o.id === c.orquestracaoId) || (c.conversaId && o.conversaId === c.conversaId)) || null;
    // Investigação longa continua ativa enquanto houver etapa nova: vale o fim da última etapa, não só o início.
    const ultimaDaInvestigacao = (o) => o.etapas.reduce((m, e) => (e.fim && e.fim > m ? e.fim : m), o.em);
    const porConsulta = new Map();
    for (const e of d.auditoria.filter(e => e.canal === 'ia:consulta')) {
      const anterior = porConsulta.get(e.correlacao);
      if (!anterior || e.at > anterior.at || (e.at === anterior.at && e.duracaoMs >= anterior.duracaoMs)) porConsulta.set(e.correlacao, e);
    }
    const consultasIa = [...porConsulta.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20)
      .map(e => e.estado === 'EXECUTANDO' && !recenteAtivo(e.at, 150000) ? { ...e, estado: 'SEM_TERMINO_OBSERVADO' } : e);
    // Só entra no painel o que está acontece agora: conversa em andamento (ou recém-encerrada), chamada MCP em execução,
    // teste em execução (ou recém-terminado) e investigação em andamento. O histórico fica em Logs, Conversas e Runs.
    const conversasNoPainel = d.conversas.filter(c => c.emCurso ? dentroDaJanela(c.em, EXECUTANDO_MS) : recenteAtivo(c.fim || c.em))
      .sort((a, b) => String(b.inicio || b.em).localeCompare(String(a.inicio || a.em)));
    const atividadesNoPainel = d.atividades.filter(a => (a.state === 'STARTED' || a.state === 'SEM_TERMINO_OBSERVADO') && recenteAtivo(a.at));
    // Mensagem pública do canal de colaboração é registro local com hora: entra no quadro enquanto for recente,
    // com autor, destinatário e texto — a IA que escreve pelo MCP aparece aqui, não só na lateral.
    const mensagensNoPainel = (d.colaboracao?.mensagens || []).filter(m => m.em && recenteAtivo(m.em));
    const execucoesNoPainel = d.execucoes.filter(x => x.estado === 'EXECUTANDO' ? recenteAtivo(x.heartbeat || x.inicio || x.iniciadoEm, EXECUTANDO_MS) : recenteAtivo(x.termino || x.terminadoEm));
    const investigacoesNoPainel = d.orquestracoes.filter(o => o.estado === 'EXECUTANDO' && (recenteAtivo(ultimaDaInvestigacao(o), EXECUTANDO_MS) || recenteAtivo(o.em, EXECUTANDO_MS)));
    // IA externa só aparece quando está respondendo de fato (conversa em andamento ou consulta em execução).
    const iaRespondendo = (p) => conversasNoPainel.some(c => c.emCurso && String(c.modo || '').toUpperCase() === String(p).toUpperCase())
      || consultasIa.some(e => e.estado === 'EXECUTANDO' && e.agente === p);
    const fontes = [], hubs = [], folhas = [], arestas = [], secoes = [];
    const arestasPorPar = new Map();
    /** Uma ligação por par de nós; o estado vivo de qualquer registro do par mantém a linha acesa. */
    const ligar = (de, para, props = {}) => {
      if (!de || !para || de === para) return null;
      const chave = de + '→' + para, anterior = arestasPorPar.get(chave);
      if (anterior) { anterior.vivo = anterior.vivo || !!props.vivo; anterior.peso = (anterior.peso || 1) + (props.peso || 0); if (!anterior.rotulo && props.rotulo) anterior.rotulo = props.rotulo; return anterior; }
      const nova = { de, para, ...props }; arestasPorPar.set(chave, nova); arestas.push(nova); return nova;
    };

    // Cada conversa em andamento e cada investigação sem conversa visível é uma trama: origem no alto, ligada ao Orchestrator.
    const tramas = [];
    for (const c of conversasNoPainel) tramas.push({ id: 'cv:' + c.id, conversa: c, orq: orqDe(c), vivo: !!c.emCurso });
    for (const o of investigacoesNoPainel) if (!tramas.some(t => t.orq && t.orq.id === o.id)) tramas.push({ id: 'inv:' + o.id, registro: o, orq: o, vivo: true });
    const etapaEmCurso = (t) => (t.orq?.etapas || []).filter(e => !e.fim).at(-1) || (t.orq?.emExecucao ? { agente: t.orq.emExecucao, estado: 'EXECUTANDO', inicio: t.orq.em } : null);
    const especialistasDaTrama = (t) => {
      const ids = new Set((t.orq?.etapas || []).map(e => e.agente));
      if (t.orq?.emExecucao) ids.add(t.orq.emExecucao);
      const principal = t.conversa?.agente;
      if (principal && principal !== 'orquestrador') ids.add(principal);
      return [...ids].filter(id => id && id !== 'orquestrador');
    };
    const rodando = new Set();
    for (const t of tramas) {
      if (!t.vivo) continue;
      const e = etapaEmCurso(t); if (e?.agente) rodando.add(e.agente);
      if (t.conversa?.emCurso && t.conversa.agente && t.conversa.agente !== 'orquestrador') rodando.add(t.conversa.agente);
    }
    for (const e of consultasIa) if (e.estado === 'EXECUTANDO' && e.agente) rodando.add('ia:' + e.agente);
    const idsDosAgentes = [...rodando].filter(id => id.startsWith('ia:') || d.agentes.some(a => a.id === id));

    const emAndamento = tramas.filter(t => t.vivo).length;
    const perguntando = atividadesNoPainel.some(a => a.tool === 'perguntar_ao_orquestrador');
    const secAgora = tramas.length || perguntando ? { id: 'agora', titulo: tr('Conversas em atividade'), fontes: [], hubs: [] } : null;
    if (secAgora) secoes.push(secAgora);
    let orqHub = null;
    if (tramas.length || perguntando) {
      orqHub = { id: 'orq', tipo: 'orquestrador', titulo: 'Prumo Orchestrator', cor: '#7cb6ff', vivo: emAndamento > 0 || perguntando, emExecucao: emAndamento > 0, linhaPropria: true, folhas: [], ocultas: 0,
        sub: emAndamento ? tr(emAndamento === 1 ? '{n} conversa em andamento' : '{n} conversas em andamento', { n: emAndamento }) : tr('recebendo chamada do núcleo'),
        linhas: tramas.slice(0, 7).map(t => {
          const c = t.conversa, e = etapaEmCurso(t);
          return { hora: curto(c?.em || t.orq?.em), texto: '› ' + (c?.pergunta || tr('Investigação do projeto')).slice(0, 42),
            estado: e ? '→ ' + nomeDoAgente(d, { agente: e.agente }) : t.vivo ? tr('roteando') : tr('resposta concluída'), extra: '' };
        }) };
      hubs.push(orqHub); if (secAgora) secAgora.hubs.push(orqHub);
    }

    // Um hub por especialista que está trabalhando ou participou da conversa em andamento, com o nome do elenco.
    const hubsAgente = new Map();
    const garantirHubAgente = (id, i) => {
      if (hubsAgente.has(id)) return hubsAgente.get(id);
      const agente = d.agentes.find(a => a.id === id), vivo = rodando.has(id);
      const etapa = tramas.flatMap(t => (t.orq?.etapas || []).filter(e => e.agente === id).map(e => ({ t, e }))).at(-1);
      const emCurso = vivo ? conversasNoPainel.find(c => c.emCurso && c.agente === id) : null;
      const sub = vivo
        ? tr('trabalhando agora') + ' · ' + (emCurso && externoDe(emCurso) ? tr('respondendo com {ia}', { ia: nomeCliente(String(emCurso.modo).toLowerCase()) }) : etapa && !etapa.e.fim ? tr('consultando o projeto') : tr('respondendo'))
        : tr('concluiu') + (etapa?.e?.fim ? ' · ' + duracao(etapa.e.duracaoMs) : '');
      const hub = { id: 'ag:' + id, agenteId: id, tipo: 'agente', titulo: agente?.nome || id, sub, cor: CORES_AGENTE[(agente ? d.agentes.indexOf(agente) : i) % CORES_AGENTE.length], folhas: [], ocultas: 0, vivo };
      hubsAgente.set(id, hub); hubs.push(hub); if (secAgora) secAgora.hubs.push(hub); return hub;
    };

    tramas.forEach((t, ti) => {
      const c = t.conversa, o = t.orq, inicio = c?.inicio || c?.em || o?.em;
      const especialistas = especialistasDaTrama(t), etapaAtual = etapaEmCurso(t);
      const fluxo = c ? fluxoDaConversa(d, c, o) : [{ papel: 'pessoa', nome: tr('Projeto') }, { papel: 'orquestrador', nome: 'Prumo Orchestrator' },
        ...especialistas.map(id => ({ papel: 'especialista', nome: nomeAg(id) })), { papel: 'resposta', nome: tr('Resposta'), estado: o?.estado || 'CONCLUIDA' }];
      const tecnico = c ? tecnicoDaConversa(d, c, o) : { modo: tr('resposta local'), agente: 'Prumo Orchestrator', ia: null, provedor: null, mcp: null, ferramentas: [],
        etapas: (o?.etapas || []).length, orquestracao: o?.id || null, estadoOrquestracao: o?.estado || null, duracaoMs: o?.duracaoMs ?? null,
        fontes: [...new Set((o?.etapas || []).flatMap(e => e.fontes || []))], rota: [] };
      const decorrido = t.vivo && inicio && Date.parse(inicio) ? Date.now() - Date.parse(inicio) : null;
      const cor = c ? (c.modo === 'CLAUDE' ? '#d97757' : c.modo === 'CODEX' ? corCodex() : c.modo === 'MESA' ? '#8baeff' : '#7cb6ff') : '#8baeff';
      // O terminal conta em ordem o que cada especialista fez, com hora e tempo; a etapa em curso ganha o relógio correndo.
      const linhas = [];
      if (c) linhas.push({ hora: curto(c.inicio || c.em), texto: '› ' + (c.pergunta || tr('Atendimento em andamento')).slice(0, 52), estado: '', extra: '' });
      else linhas.push({ hora: curto(o.em), texto: tr('Orchestrator consultando {n} especialistas', { n: especialistas.length }), estado: '', extra: '' });
      for (const e of (o?.etapas || []).slice(-3)) {
        linhas.push({ hora: curto(e.fim || e.inicio), texto: (e.fim ? '← ' : '→ ') + nomeAg(e.agente), estado: e.fim ? (e.estado || 'CONCLUIDA') : 'EXECUTANDO', extra: e.fim ? duracao(e.duracaoMs) : tr('consultando') });
      }
      if (etapaAtual && !(o?.etapas || []).some(e => e.agente === etapaAtual.agente && !e.fim)) {
        const desde = etapaAtual.inicio && Date.parse(etapaAtual.inicio) ? duracao(Date.now() - Date.parse(etapaAtual.inicio)) : '';
        linhas.push({ hora: curto(new Date().toISOString()), texto: '→ ' + nomeAg(etapaAtual.agente), estado: 'EXECUTANDO', extra: [tr('consultando agora'), desde].filter(Boolean).join(' · ') });
      }
      if (c && externoDe(c)) linhas.push({ hora: curto(c.fim || c.em), texto: '→ ' + nomeCliente(String(c.modo).toLowerCase()), estado: c.emCurso ? 'EXECUTANDO' : (c.avaliacao || 'CONCLUIDA'), extra: c.emCurso ? tr('respondendo agora') : tr('resposta externa') });
      if (tecnico.mcp) linhas.push({ hora: '', texto: 'MCP ' + tecnico.mcp + (tecnico.ferramentas.length ? ' · ' + tecnico.ferramentas.slice(0, 3).join(', ') : ''), estado: '', extra: '' });
      if (decorrido != null) linhas.push({ hora: curto(new Date().toISOString()), texto: '… ' + tr('em andamento há {s}', { s: duracao(decorrido) }), estado: '', extra: '' });
      if (c && !c.emCurso && (c.linhas?.[0] || c.avaliacao)) linhas.push({ hora: curto(c.fim || c.em), texto: '‹ ' + String(c.linhas?.[0] || c.avaliacao).slice(0, 48), estado: c.avaliacao || '', extra: duracao(tecnico.duracaoMs) });
      const f = { id: t.id, tipo: 'conversa', dado: c, cor, vivo: t.vivo, emExecucao: t.vivo, fluxo, tecnico, linhas: linhas.slice(0, 6),
        titulo: c ? tr('Chat · {modo}', { modo: tecnico.modo }) : tr('Investigação · {n} especialistas', { n: especialistas.length }),
        sub: [tecnico.modo, especialistas.length ? tr('{n} especialistas', { n: especialistas.length }) : '', decorrido != null ? tr('{s} em andamento', { s: duracao(decorrido) }) : (c && !c.emCurso ? tr('concluída às {h}', { h: curto(c.fim || c.em) }) : ''),
          tecnico.mcp ? 'MCP ' + tecnico.mcp : ''].filter(Boolean).join(' · ') };
      fontes.push(f); if (secAgora) secAgora.fontes.push(f);
      if (orqHub) ligar(f.id, 'orq', { tipo: 'fonte', vivo: t.vivo, rotulo: t.vivo ? tr('roteando') : '', peso: 1 });
      especialistas.forEach((id, i) => {
        const hub = garantirHubAgente(id, i);
        const etapasDoId = (o?.etapas || []).filter(e => e.agente === id);
        const noComando = etapasDoId.some(e => !e.fim) || (etapaAtual?.agente === id && t.vivo) || (!etapasDoId.length && t.vivo);
        if (orqHub) ligar('orq', hub.id, { tipo: 'fonte', vivo: t.vivo && noComando, rotulo: t.vivo && noComando ? tr('consultando') : '', peso: 1 });
        const lista = etapasDoId.length ? etapasDoId : (t.vivo ? [{ agente: id, estado: 'EXECUTANDO', inicio, sintetica: true }] : []);
        lista.forEach((e, n) => {
          const vivo = !e.fim && t.vivo, estado = e.fim ? (e.estado || 'CONCLUIDA') : 'EXECUTANDO';
          const registro = o || { id: t.id, em: inicio, estado: t.vivo ? 'EXECUTANDO' : 'CONCLUIDA', etapas: [], agentes: [] };
          const folha = { id: 'etapa:' + t.id + ':' + id + (n ? ':' + n : ''), tipo: 'diagnostico', dado: { registro, etapa: e.sintetica ? null : e, agente: nomeAg(id) },
            cor: hub.cor, etiqueta: nomeAg(id), estado, hora: curto(e.fim || e.inicio || inicio), vivo, rotulo: nomeAg(id) + ' · ' + estado,
            linhas: [(e.fatos || []).join(' · ') || (e.erro ? tr('falha: {erro}', { erro: e.erro }) : (e.sintetica || vivo ? tr('consultando o projeto e respondendo') : tr('resposta registrada'))),
              e.fontes?.length ? tr('fontes: {f}', { f: e.fontes.join(', ') }) : '',
              e.fim ? duracao(e.duracaoMs) : ''].filter(Boolean) };
          folhas.push(folha); hub.folhas.push(folha);
          ligar(hub.id, folha.id, { tipo: 'folha', vivo, estado, rotulo: vivo ? tr('respondendo') : '' });
        });
      });
      // Delegação à IA externa: a linha só existe quando a IA também está no painel, respondendo agora.
      // As duas são janelas no alto, então a linha corre na horizontal entre elas, não pelas camadas de hubs.
      if (c && externoDe(c) && iaRespondendo(String(c.modo).toLowerCase())) ligar(f.id, 'ia:' + String(c.modo).toLowerCase(), { tipo: 'fluxo', vivo: !!c.emCurso, cor, rotulo: c.emCurso ? tr('delegando') : '' });
    });

    // IAs respondendo agora: sem consulta em execução, o nó não aparece.
    const provedoresAtivos = [...new Set([...conversasNoPainel.filter(c => c.emCurso && externoDe(c)).map(c => String(c.modo).toLowerCase()),
      ...consultasIa.filter(e => e.estado === 'EXECUTANDO').map(e => e.agente).filter(Boolean)])];
    if (provedoresAtivos.length) {
      const sec = { id: 'consultas-ia', titulo: tr('IAs respondendo agora'), fontes: [], hubs: [] }; secoes.push(sec);
      for (const p of provedoresAtivos) {
        const cor = p === 'claude' ? '#d97757' : p === 'codex' ? corCodex() : '#8fb4ff';
        const lista = consultasIa.filter(e => e.agente === p && e.estado === 'EXECUTANDO').sort((a, b) => b.at.localeCompare(a.at));
        const conversasDaIa = conversasTodas.filter(c => String(c.modo || '').toUpperCase() === p.toUpperCase()).sort((a, b) => String(b.em).localeCompare(String(a.em)));
        const respondendo = conversasNoPainel.find(c => c.emCurso && String(c.modo || '').toUpperCase() === p.toUpperCase());
        const f = { id: 'ia:' + p, tipo: 'externo', titulo: nomeCliente(p), cor, vivo: true, emExecucao: true,
          sub: [tr('respondendo agora'), respondendo?.agenteNome || respondendo?.agente || '', lista.length ? tr('{n} consultas em execução', { n: lista.length }) : ''].filter(Boolean).join(' · '),
          linhas: [...lista.slice(0, 4).map(e => ({ hora: curto(e.at), texto: tr(e.etapa === 'REVISAO' ? 'Revisão entre IAs' : e.etapa === 'ANALISE' ? 'Análise independente' : 'Consulta no chat'), estado: e.estado, extra: duracao(e.duracaoMs) })),
            ...(respondendo ? [{ hora: curto(respondendo.inicio || respondendo.em), texto: '› ' + (respondendo.pergunta || tr('conversa em andamento')).slice(0, 44), estado: 'EXECUTANDO', extra: tr('respondendo') }] : [])].slice(0, 6),
          detalhes: [] };
        for (const e of lista) {
          const eventos = (dadosOriginais.auditoria || []).filter(x => x.correlacao === e.correlacao && x.canal === 'ia:consulta');
          const operacoes = (dadosOriginais.atividades || []).filter(a => a.consultaId === e.correlacao);
          f.detalhes.push(...eventos.map(x => ({ em: x.at, hora: curto(x.at), tipo: 'acao', quem: nomeCliente(p), cor,
            texto: tr(x.etapa === 'REVISAO' ? 'Revisão entre IAs' : x.etapa === 'ANALISE' ? 'Análise independente' : 'Consulta no chat'), estado: x.estado, notas: [e.correlacao, x.grupo, duracao(x.duracaoMs), x.codigo].filter(Boolean) })),
          ...operacoes.map(a => ({ em: a.at, hora: curto(a.at), tipo: 'acao', quem: nomeCliente(p), cor, texto: a.tool, estado: a.state, notas: [e.correlacao, duracao(a.durationMs)].filter(Boolean) })));
        }
        if (!f.linhas.length) f.linhas.push({ hora: curto(new Date().toISOString()), texto: '… ' + tr('aguardando a resposta'), estado: 'EXECUTANDO', extra: '' });
        f.detalhes.sort((a, b) => a.em.localeCompare(b.em));
        fontes.push(f); sec.fontes.push(f);
        if (orqHub) ligar('orq', f.id, { tipo: 'delegacao', vivo: true, cor, rotulo: tr('delegando') });
      }
      for (const grupo of new Set(consultasIa.filter(e => e.estado === 'EXECUTANDO' && e.grupo).map(e => e.grupo))) {
        const lista = consultasIa.filter(e => e.grupo === grupo && e.estado === 'EXECUTANDO');
        const mesa = { id: 'mesa:' + grupo, tipo: 'orquestrador', titulo: tr('Mesa de IAs'), sub: tr('análise compartilhada em andamento'), cor: '#8baeff', vivo: true, emExecucao: true,
          linhas: lista.slice(0, 6).map(e => ({ hora: curto(e.at), texto: nomeCliente(e.agente) + ' · ' + tr(e.etapa === 'REVISAO' ? 'Revisão entre IAs' : 'Análise independente'), estado: e.estado, extra: duracao(e.duracaoMs) })) };
        fontes.push(mesa); sec.fontes.push(mesa);
        for (const p of new Set(lista.map(e => e.agente))) ligar(mesa.id, 'ia:' + p, { tipo: 'fluxo', vivo: true, cor: '#8baeff', rotulo: tr('debatendo') });
      }
    }

    // Clientes MCP/CLI com chamada em execução: um terminal por cliente, com a ferramenta que está sendo usada agora.
    if (atividadesNoPainel.length) {
      const sec = { id: 'nucleo', titulo: tr('Clientes chamando o núcleo'), fontes: [], hubs: [] }; secoes.push(sec);
      const porCliente = new Map();
      for (const a of atividadesNoPainel) { const k = a.origin + ' · ' + a.client; if (!porCliente.has(k)) porCliente.set(k, []); porCliente.get(k).push(a); }
      for (const [k, lista] of porCliente) {
        const [origem, cliente] = k.split(' · ');
        const cor = cliente === 'claude' ? '#d97757' : cliente === 'codex' ? corCodex() : '#8fb4ff';
        const f = { id: 'cli:' + k, tipo: 'cliente', cor, vivo: true, emExecucao: true, titulo: origem + ' · ' + nomeCliente(cliente),
          sub: tr(lista.length === 1 ? '{n} chamada em andamento' : '{n} chamadas em andamento', { n: lista.length }),
          linhas: lista.slice(0, 7).map(a => ({ hora: curto(a.at), texto: a.tool, estado: a.state, extra: duracao(a.durationMs) })),
          detalhes: lista.map(a => ({ em: a.at, hora: curto(a.at), tipo: 'acao', quem: nomeCliente(cliente), cor, texto: a.tool, estado: a.state,
            notas: [duracao(a.durationMs), a.summary?.code, a.summary?.findings != null ? tr('{a} achados · {g} lacunas', { a: a.summary.findings, g: a.summary.gaps ?? 0 }) : ''].filter(Boolean) })) };
        fontes.push(f); sec.fontes.push(f);
        if (lista.some(a => a.tool === 'perguntar_ao_orquestrador') && orqHub) ligar(f.id, 'orq', { tipo: 'fonte', vivo: true, peso: 1, rotulo: tr('perguntando') });
      }
    }

    // Colaboração agora: mensagem pública recente de pessoa ou IA conectada vira terminal, com autor, destinatário e hora.
    // O registro já está no canal; o quadro só mostra o que é recente, como faz com conversa e teste recém-encerrados.
    // Figurinha, áudio, anexo e run podem vir sem texto: a linha nomeia o conteúdo em vez de aparecer vazia.
    const falaDoRegistro = m => {
      if (!m.kind || m.kind === 'TEXTO') return String(m.texto || '');
      const conteudo = m.kind === 'FIGURINHA' ? tr('Figurinha') : m.kind === 'AUDIO' ? tr('Áudio') : m.anexo?.nome || m.run?.titulo || tr('Run');
      return [conteudo, m.texto].filter(Boolean).join(' · ');
    };
    if (mensagensNoPainel.length) {
      const sec = { id: 'colaboracao', titulo: tr('Colaboração em atividade'), fontes: [], hubs: [] }; secoes.push(sec);
      const porAutor = new Map();
      for (const m of mensagensNoPainel) {
        const chave = (m.autor?.nome || tr('Autor não registrado')) + ' · ' + (m.autor?.tipo || '');
        if (!porAutor.has(chave)) porAutor.set(chave, []);
        porAutor.get(chave).push(m);
      }
      for (const [chave, lista] of [...porAutor].slice(0, 4)) {
        const autor = lista.at(-1)?.autor || {}, pessoa = autor.tipo === 'HUMANO';
        const cor = autor.tipo === 'IA' ? '#bea1f8' : pessoa ? '#7cb6ff' : '#9aa4b2';
        const f = { id: 'colab:' + chave, tipo: 'colaboracao', cor, vivo: false, emExecucao: false, titulo: autor.nome || tr('Autor não registrado'),
          sub: [autor.tipo || '—', tr(lista.length === 1 ? '{n} mensagem pública' : '{n} mensagens públicas', { n: lista.length })].join(' · '),
          linhas: lista.slice(-4).map(m => ({ hora: curto(m.em), texto: '› ' + falaDoRegistro(m).slice(0, 60), estado: m.tipo || '',
            extra: m.destinatario ? tr('para {d}', { d: m.destinatario }) : '' })),
          detalhes: lista.map(m => ({ em: m.em, hora: curto(m.em), tipo: 'fala', quem: autor.nome || tr('Autor não registrado'), cor,
            texto: falaDoRegistro(m), estado: m.tipo || '', notas: [m.destinatario ? tr('para {d}', { d: m.destinatario }) : '', m.conversaId, m.id].filter(Boolean) })) };
        fontes.push(f); sec.fontes.push(f);
      }
    }

    // Aparelhos em teste: o dispositivo e o navegador que o runner declarou, no alto do painel, ligados à execução real.
    if (execucoesNoPainel.length) {
      const porAparelho = new Map(), semRegistro = [];
      for (const x of execucoesNoPainel) {
        const ambientes = x.resultado?.ambientes || [];
        if (!ambientes.length) { semRegistro.push(x); continue; }
        for (const amb of ambientes) {
          const nome = amb.dispositivo || amb.projeto || tr('aparelho sem nome');
          const chave = [nome, amb.navegador, amb.versaoDoNavegador, amb.viewport, amb.plataforma].filter(Boolean).join(' · ');
          if (!porAparelho.has(chave)) porAparelho.set(chave, { amb, nome, execucoes: [] });
          porAparelho.get(chave).execucoes.push(x);
        }
      }
      // Aparelhos e navegadores abrem o painel: é a primeira conexão de quem está testando agora.
      const sec = { id: 'aparelhos', titulo: tr('Aparelhos em teste'), fontes: [], hubs: [] }; secoes.unshift(sec);
      const janelaDoAparelho = (id, titulo, sub, lista, amb) => {
        const vivo = lista.some(x => x.estado === 'EXECUTANDO');
        const f = { id, tipo: 'aparelho', cor: '#ffb36b', vivo, emExecucao: vivo, titulo, sub,
          linhas: ['$ prumo run' + (amb?.dispositivo || amb?.projeto ? ' --aparelho "' + (amb.dispositivo || amb.projeto) + '"' : '') + (amb?.navegador ? ' --navegador "' + [amb.navegador, amb.versaoDoNavegador].filter(Boolean).join(' ') + '"' : ''),
            ...lista.slice(0, 4).map(x => ({ hora: curto(x.termino || x.inicio || x.criadoEm), texto: x.rotina, estado: x.resultado?.status || x.estado, extra: duracao(x.duracaoMs) }))],
          detalhes: lista.map(x => ({ em: x.termino || x.inicio || x.criadoEm, hora: curto(x.termino || x.inicio || x.criadoEm), tipo: 'acao', quem: x.rotina, cor: '#ffb36b',
            texto: (x.capability || x.tipo) + ' · ' + x.ambiente, estado: x.resultado?.status || x.estado, notas: [duracao(x.duracaoMs), ...ambientesDoTeste(x)].filter(Boolean) })) };
        fontes.push(f); sec.fontes.push(f); return f;
      };
      for (const [chave, g] of porAparelho) {
        const f = janelaDoAparelho('dev:' + chave, tr('Aparelho · {a}', { a: g.nome }),
          [[g.amb.navegador, g.amb.versaoDoNavegador].filter(Boolean).join(' ') || tr('navegador não informado'), g.amb.viewport, g.amb.plataforma, g.amb.projeto && g.amb.projeto !== g.nome ? g.amb.projeto : ''].filter(Boolean).join(' · '),
          g.execucoes, g.amb);
        for (const x of g.execucoes) ligar(f.id, 'ex:' + x.id, { tipo: 'fonte', vivo: x.estado === 'EXECUTANDO', rotulo: x.estado === 'EXECUTANDO' ? tr('testando') : '' });
      }
      if (semRegistro.length) {
        const f = janelaDoAparelho('dev:nao-informado', tr('Aparelho não informado'), tr('o executor não declarou dispositivo nem navegador'), semRegistro, null);
        for (const x of semRegistro) ligar(f.id, 'ex:' + x.id, { tipo: 'fonte', vivo: x.estado === 'EXECUTANDO' });
      }
      // Worker → rotinas → execução, só com as execuções que estão no painel agora.
      const secWorker = { id: 'worker', titulo: tr('Worker → rotinas'), fontes: [], hubs: [] }; secoes.push(secWorker);
      const w = { id: 'worker', tipo: 'worker', titulo: 'Worker Prumo', sub: tr('{n} execuções em atividade', { n: execucoesNoPainel.length }) + (d.totalExecucoes != null ? ' · ' + tr('{n} no histórico', { n: d.totalExecucoes }) : ''),
        vivo: execucoesNoPainel.some(x => x.estado === 'EXECUTANDO'), cor: '#ff8fb7',
        linhas: execucoesNoPainel.slice(0, 7).map(x => ({ hora: curto(x.termino || x.inicio || x.criadoEm), texto: x.rotina, estado: x.resultado?.status || x.estado, extra: ambientesDoTeste(x)[0] || duracao(x.duracaoMs) })) };
      fontes.push(w); secWorker.fontes.push(w);
      const porRotina = new Map(); for (const x of execucoesNoPainel) { if (!porRotina.has(x.rotinaId)) porRotina.set(x.rotinaId, []); porRotina.get(x.rotinaId).push(x); }
      [...porRotina.values()].forEach((lista, i) => {
        const hub = { id: 'rot:' + lista[0].rotinaId, tipo: 'rotina', titulo: lista[0].rotina, sub: tr('{n} execuções', { n: lista.length }), cor: CORES_ROTINA[i % CORES_ROTINA.length], folhas: [], ocultas: 0 };
        hubs.push(hub); secWorker.hubs.push(hub);
        ligar('worker', hub.id, { tipo: 'fonte', vivo: lista.some(x => x.estado === 'EXECUTANDO'), peso: lista.length });
        for (const x of lista) {
          const st = x.resultado?.status || x.estado, amb = ambientesDoTeste(x);
          const f = { id: 'ex:' + x.id, tipo: 'execucao', dado: x, cor: hub.cor, etiqueta: x.capability || x.tipo, estado: st, hora: data(x.criadoEm) + ' ' + curto(x.inicio || x.criadoEm),
            vivo: x.estado === 'EXECUTANDO' || recente(x.termino),
            linhas: ['$ prumo ' + (x.capability || x.tipo) + ' --amb ' + x.ambiente, [st, duracao(x.duracaoMs), x.ticket].filter(Boolean).join(' · '),
              x.executor + (x.tentativas?.length > 1 ? ' · ' + tr('{n} tentativas', { n: x.tentativas.length }) : ''),
              ...(amb.length ? [amb.join(' | ')] : [tr('aparelho e navegador não informados')])], rotulo: x.rotina + ' ' + st };
          folhas.push(f); hub.folhas.push(f); ligar(hub.id, f.id, { tipo: 'folha', vivo: f.vivo, estado: st, rotulo: f.vivo ? tr('executando') : '' });
        }
      });
    }

    d.ativos = { operacoes: atividadesNoPainel.length, testes: execucoesNoPainel.filter(x => x.estado === 'EXECUTANDO').length,
      investigacoes: investigacoesNoPainel.length, idsDosAgentes, agentes: idsDosAgentes.length, conversas: conversasNoPainel.filter(c => c.emCurso).length, mensagens: mensagensNoPainel.length };
    // Detalhes de cada terminal em ordem de tempo, para o modal aberto ao clicar. Só registros reais.
    const cores = { pessoa: '#7cb6ff', orq: '#8baeff', claude: '#d97757', codex: '#8b95a8', sistema: '#9fb0ff', conexao: '#6fe0a0', worker: '#ffb36b' };
    const cv = (c) => {
      const t = tecnicoDaConversa(d, c), fluxo = fluxoDaConversa(d, c);
      const etapas = orqDe(c)?.etapas || [];
      return [{ em: c.inicio || c.em, hora: curto(c.inicio || c.em), tipo: 'fala', quem: tr('Pessoa'), cor: cores.pessoa, texto: c.pergunta || tr('Atendimento sem texto persistido') },
        { em: c.inicio || c.em, hora: curto(c.inicio || c.em), tipo: 'sistema', quem: tr('Fluxo'), cor: cores.orq, texto: fluxo.map((e) => e.nome).join(' → '), notas: [t.modo, t.agente, t.ia, t.mcp ? 'MCP ' + t.mcp : '', t.orquestracao ? tr('orquestração {id}', { id: t.orquestracao }) : ''].filter(Boolean) },
        ...(c.passos || []).map(p => ({ em: p.em, hora: curto(p.em), tipo: 'acao', quem: p.titulo || 'Prumo Orchestrator', cor: cores.orq, texto: p.texto, notas: [p.tom].filter(Boolean) })),
        ...(!(c.passos || []).length ? etapas.map(e => ({ em: e.fim || e.inicio, hora: curto(e.fim || e.inicio), tipo: 'acao', quem: tr('Orchestrator → {a}', { a: nomeAg(e.agente) }), cor: cores.orq,
          texto: e.resposta || (e.fatos || []).join(' · ') || (e.erro ? tr('Falha na consulta') : tr('consultou o projeto')), estado: e.estado,
          notas: [duracao(e.duracaoMs), e.pedido ? tr('pediu: {p}', { p: String(e.pedido).split('\n')[0].slice(0, 90) }) : '', ...(e.fontes || []).slice(0, 2)].filter(Boolean) })) : []),
        ...(t.mcp ? [{ em: c.fim || c.em, hora: curto(c.fim || c.em), tipo: 'sistema', quem: tr('MCP'), cor: cores.conexao, texto: t.mcp + (t.ferramentas.length ? ' · ' + t.ferramentas.join(', ') : ''), notas: [] }] : []),
        { em: c.fim || c.em, hora: curto(c.fim || c.em), tipo: 'resposta', estado: c.emCurso ? 'EXECUTANDO' : '', quem: t.ia || t.agente, cor: c.modo === 'CLAUDE' ? cores.claude : c.modo === 'CODEX' ? cores.codex : cores.orq,
          texto: (c.linhas || []).join('\n') || c.avaliacao || (c.emCurso ? tr('Aguardando a resposta…') : tr('Sem resposta gravada')),
          notas: [t.modo, t.etapas ? tr(t.etapas === 1 ? 'orquestrou {n} especialista' : 'orquestrou {n} especialistas', { n: t.etapas }) : '', t.duracaoMs != null ? duracao(t.duracaoMs) : '', t.fontes.length ? tr('fontes: {f}', { f: t.fontes.join(', ') }) : ''].filter(Boolean) }];
    };
    for (const f of fontes) {
      const asc = (l) => l.sort((a, b) => String(a.em).localeCompare(String(b.em)));
      if (f.id === 'orq') f.detalhes = asc(tramas.flatMap(t => t.conversa ? cv(t.conversa) : []));
      else if (f.id.startsWith('cv:')) { const c = conversasNoPainel.find(x => 'cv:' + x.id === f.id); f.detalhes = c ? asc(cv(c)) : []; }
      else if (f.id.startsWith('inv:')) { const o = investigacoesNoPainel.find(x => 'inv:' + x.id === f.id); f.detalhes = o ? asc(o.etapas.flatMap(e => [{ em: e.inicio, hora: curto(e.inicio), tipo: 'fala', quem: 'Prumo Orchestrator', cor: cores.orq, texto: tr('pediu a {a} que consultasse o projeto.', { a: nomeAg(e.agente) }) }, { em: e.fim, hora: curto(e.fim), tipo: 'resposta', quem: nomeAg(e.agente), cor: cores.orq, texto: (e.fatos || []).join('\n') || (e.erro ? tr('Falha na consulta') : tr('Consultado')), estado: e.estado, notas: [e.fontes?.length ? tr('fontes: {f}', { f: e.fontes.join(', ') }) : ''].filter(Boolean) }])) : []; }
      else if (f.id.startsWith('ia:')) f.detalhes = asc([...f.detalhes, ...conversasTodas.filter(c => String(c.modo || '').toUpperCase() === f.id.slice(3).toUpperCase()).flatMap(cv)]);
      else if (f.id === 'worker') f.detalhes = asc(execucoesNoPainel.map(x => ({ em: x.termino || x.inicio || x.criadoEm, hora: curto(x.termino || x.inicio || x.criadoEm), tipo: 'acao', quem: x.rotina, cor: cores.worker, texto: (x.capability || x.tipo) + ' · ' + x.ambiente, estado: x.resultado?.status || x.estado,
        notas: [duracao(x.duracaoMs), ...ambientesDoTeste(x).map(a => tr('aparelho/navegador: {a}', { a })), x.resultado?.motivo || ''].filter(Boolean) })));
    }
    return { fontes, hubs, folhas, arestas, secoes, ativos: d.ativos, coordenador: terminalDoCoordenador(d, { fontes, hubs, folhas, arestas, tramas, perguntando, idsDosAgentes, provedoresAtivos, atividadesNoPainel, execucoesNoPainel, nomeAg }) };
  }


  return { sv, classe, curto, temaClaro, assinatura, modelar, dispor, ambientesDoTeste, fluxoDaConversa, tecnicoDaConversa, nomeCliente, nomeModo, aplicarAvanco, reconciliarAvancos };
})();
