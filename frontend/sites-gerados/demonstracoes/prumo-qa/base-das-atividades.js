'use strict';
/** Base do painel de atividades: nomes, cores, medidas e a conta do que é "agora". Nada é inferido — só o que foi gravado. */
const PrumoBaseDasAtividades = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v); return e; };
  const TAM = { janela: [392, 244], hub: [216, 58], folha: [208, 104] };
  const GAP = { folhaX: 18, folhaY: 22, hub: 46, secao: 120, linhaHub: 150, linhaFolha: 96 };
  const MAX_COLUNAS = 4, MAX_FOLHAS = 24, RECENTE_MS = 120000;
  const CORES_FERRAMENTA = { contexto_projeto: '#62d4f0', revisar_cobertura: '#b99cff', executar_validacao: '#6fe0a0', consultar_evidencias: '#f3cf5a', desconhecida: '#a3adbd' };
  const CORES_AGENTE = ['#7abaff', '#80ddda', '#bea1f8', '#ffba90', '#a7de82', '#ffa1bf', '#f2d38c', '#99b8ff', '#62d4f0'];
  const CORES_ROTINA = ['#ff8fb7', '#ffb36b', '#f3cf5a', '#9fe870'];
  const classe = (s) => (['PASS', 'OK', 'CONCLUIDO', 'CONCLUIDA'].includes(s) ? 'ok' : ['FAIL', 'ERROR', 'PERDIDO', 'FALHOU'].includes(s) ? 'falha' : ['BLOCKED', 'NOT_VERIFIED', 'NOT_RUN', 'SEM_TERMINO_OBSERVADO', 'STARTED', 'EXECUTANDO', 'PENDENTE', 'CANCELADO', 'PARCIAL'].includes(s) ? 'aviso' : 'neutro');
  const curto = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  const data = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };
  const duracao = (n) => (n == null ? '' : n < 1000 ? Math.round(n) + ' ms' : (n / 1000).toFixed(1) + ' s');
  /** Dentro da janela de atividade (padrão 2 min); tolera até 5 s de relógio adiantado e ignora datas inválidas. */
  const dentroDaJanela = (iso, ms = RECENTE_MS) => { const t = Date.parse(iso); const dt = Date.now() - t; return !!iso && !isNaN(t) && dt >= -5000 && dt < ms; };
  const recente = (iso) => dentroDaJanela(iso);
  const temaClaro = () => { const t = document.documentElement.dataset.tema; return t === 'claro' || (t !== 'escuro' && matchMedia('(prefers-color-scheme: light)').matches); };
  const corCodex = () => (temaClaro() ? '#3b4a63' : '#e8edf6');
  /** Aparelho e navegador como o runner declarou ("Pixel 7 · Chromium 126 · 412x915"); sem registro, nada é mostrado nem inferido. */
  const ambientesDoTeste = (x) => (x.resultado?.ambientes || []).map((a) => [a.dispositivo || a.projeto, [a.navegador, a.versaoDoNavegador].filter(Boolean).join(' '), a.viewport, a.plataforma].filter(Boolean).join(' · '));
  const nomeCliente = (c) => ({
    claude: 'Claude Code',
    codex: 'Codex',
    copilot: 'GitHub Copilot',
    gemini: 'Gemini CLI',
    chatgpt: 'ChatGPT'
  })[c] || c || 'cliente';
  const nomeModo = (m) => { const x = String(m || '').toUpperCase(); return x === 'LOCAL' ? tr('resposta local') : x === 'MESA' ? tr('mesa de IAs') : x ? nomeCliente(x.toLowerCase()) : tr('modo não registrado'); };
  /** Só o que o registro guardou: o modo diz quem assinou a resposta; o agente é o escolhido no roteamento. */
  const externoDe = (c) => { const m = String(c.modo || '').toUpperCase(); return !!m && m !== 'LOCAL' && m !== 'MESA'; };
  const nomeDoAgente = (d, c) => c.agenteNome || (d.agentes || []).find((a) => a.id === c.agente)?.nome || c.agente || 'Prumo Orchestrator';
  /** Caminho real da conversa: Pessoa → Orchestrator → especialistas consultados → IA externa → resposta. Só o que foi gravado. */
  const fluxoDaConversa = (d, c, orq) => {
    const modo = String(c.modo || '').toUpperCase();
    const registro = orq || c.orquestracao || (d.orquestracoes || []).find((o) => (c.orquestracaoId && o.id === c.orquestracaoId) || (c.conversaId && o.conversaId === c.conversaId)) || null;
    const passos = [{ papel: 'pessoa', nome: tr('Pessoa') }, { papel: 'orquestrador', nome: 'Prumo Orchestrator' }];
    // Especialistas com etapa gravada ganham nome próprio no caminho; sem orquestração vale o agente do roteamento.
    const consultados = [...new Set((registro?.etapas || []).map((e) => e.agente))].filter((id) => id && id !== 'orquestrador');
    if (consultados.length) for (const id of consultados) passos.push({ papel: 'especialista', nome: nomeDoAgente(d, { agente: id }) });
    else if (c.agente && c.agente !== 'orquestrador') passos.push({ papel: 'agente', nome: nomeDoAgente(d, c) });
    if (modo === 'MESA') passos.push({ papel: 'mesa', nome: tr('Mesa de IAs') });
    else if (externoDe(c)) passos.push({ papel: 'ia', nome: nomeCliente(modo.toLowerCase()) });
    passos.push({ papel: 'resposta', nome: tr('Resposta'), estado: c.emCurso ? 'EXECUTANDO' : (c.avaliacao || 'CONCLUIDA') });
    return passos;
  };
  /** Dados técnicos da conversa para a janela e o modal: modo, agente, IA, MCP, especialistas, tempo e fontes. */
  const tecnicoDaConversa = (d, c, orq) => {
    const o = orq || c.orquestracao || (d.orquestracoes || []).find((x) => (c.orquestracaoId && x.id === c.orquestracaoId) || (c.conversaId && x.conversaId === c.conversaId)) || null;
    return { modo: nomeModo(c.modo), agente: nomeDoAgente(d, c), ia: externoDe(c) ? nomeCliente(String(c.modo).toLowerCase()) : String(c.modo).toUpperCase() === 'MESA' ? tr('Mesa de IAs') : null,
      provedor: c.provedor || (c.modo ? String(c.modo).toLowerCase() : null), mcp: c.mcp?.estado || null, ferramentas: c.mcp?.ferramentas || [],
      etapas: o?.etapas?.length ?? c.orquestrou ?? 0, orquestracao: o?.id || c.orquestracaoId || null, estadoOrquestracao: o?.estado || null,
      duracaoMs: c.duracaoMs ?? (c.fim ? Date.parse(c.fim) - Date.parse(c.inicio || c.em) : null),
      fontes: (c.fontes || []).map((f) => typeof f === 'string' ? f : f.rotulo).filter(Boolean), rota: c.rota || [] };
  };

  /** Assinatura do que muda no painel: etapa, aparelho, navegador e estado; sem mudança, o desenho é reaproveitado. */
  const assinatura = (d) => JSON.stringify([
    (d.atividades || []).map(a => a.operationId + a.state),
    (d.conversas || []).map(c => [c.id, c.avaliacao || '', c.emCurso ? 'vivo' : '', c.fim || '', (c.passos || []).length, c.mcp?.estado || '',
      c.orquestracao?.etapas?.length ?? c.orquestrou ?? 0, c.duracaoMs ?? '',
      (c.orquestracao?.etapas || []).map(e => [e.agente, e.estado, e.fim || '', (e.fontes || []).join('+')].join(':')).join('|')].join(':')),
    (d.execucoes || []).map(x => [x.id, x.estado, x.heartbeat || '', x.termino || '',
      (x.resultado?.ambientes || []).map(a => [a.dispositivo, a.projeto, a.navegador, a.versaoDoNavegador, a.viewport, a.plataforma].filter(Boolean).join('·')).join('+')].join(':')),
    (d.orquestracoes || []).map(o => [o.id, o.estado, o.emExecucao || '',
      (o.etapas || []).map(e => [e.agente, e.estado, e.fim || '', (e.fontes || []).join('+')].join(':')).join('|')].join(':')),
    (d.auditoria || []).map(a => a.id + a.estado),
    (d.provedores || []).map(p => p.id + (p.disponivel && p.autorizado ? '1' : '0')),
    (d.colaboracao?.mensagens || []).map(m => m.id + m.em).join('|')
  ]);


// ---------- Terminal do coordenador e disposição em camadas ----------
  /**
   * Coordenador do painel: terminal fixo, sempre presente, fora de fontes/hubs/secoes (o painel vazio continua vazio). Lista as IAs conectadas,
   * confere se tudo que está ativo tem o próprio terminal e mostra o que falta; as IAs ociosas ficam só na lista, sem terminal.
   */
  function terminalDoCoordenador(d, x) {
    const presentes = new Set([...x.fontes, ...x.hubs, ...x.folhas].map((n) => n.id));
    const esperados = [
      ...(x.tramas.length || x.perguntando ? [{ id: 'orq', rotulo: 'Prumo Orchestrator' }] : []),
      ...x.tramas.map((t) => ({ id: t.id, rotulo: t.conversa ? tr('Conversa') : tr('Investigação') })),
      ...x.idsDosAgentes.filter((id) => !id.startsWith('ia:')).map((id) => ({ id: 'ag:' + id, rotulo: x.nomeAg(id) })),
      ...x.provedoresAtivos.map((p) => ({ id: 'ia:' + p, rotulo: nomeCliente(p) })),
      ...[...new Set(x.atividadesNoPainel.map((a) => a.origin + ' · ' + a.client))].map((k) => ({ id: 'cli:' + k, rotulo: k })),
      ...x.execucoesNoPainel.map((e) => ({ id: 'ex:' + e.id, rotulo: e.rotina }))
    ];
    const conf = PrumoConferenciaDoPainel.conferir({ esperados, presentes, arestas: x.arestas, execucoes: x.execucoesNoPainel, ambientes: ambientesDoTeste });
    const provedoresConectados = (d.provedores || []).filter((p) => p.disponivel && p.autorizado);
    const conectadas = provedoresConectados.map((p) => nomeCliente(p.id));
    const respondendo = (i) => x.provedoresAtivos.includes(String(provedoresConectados[i].id).toLowerCase());
    const hora = curto(new Date().toISOString());
    const linhas = [
      { hora, texto: tr('Terminais conferidos'), estado: conf.ok ? 'OK' : 'FAIL', extra: conf.cobertos + '/' + conf.esperados },
      { hora, texto: tr('IAs conectadas: {n}', { n: conectadas.length }), estado: '', extra: x.provedoresAtivos.length ? tr('{n} respondendo', { n: x.provedoresAtivos.length }) : tr('nenhuma respondendo') },
      { hora, texto: tr('Especialistas trabalhando: {n}', { n: x.idsDosAgentes.filter((id) => !id.startsWith('ia:')).length }), estado: '', extra: '' },
      // Cada IA conectada aparece como linha de estado aqui: ociosa não ganha terminal próprio, mas nunca some da vista.
      ...conectadas.slice(0, 4).map((n, i) => ({ hora, texto: '· ' + n, estado: '', extra: respondendo(i) ? tr('respondendo agora') : tr('ociosa') })),
      ...(x.execucoesNoPainel.length ? [{ hora, texto: tr('{n} testes na tela', { n: x.execucoesNoPainel.length }), estado: conf.testesSemAparelho.length ? 'NOT_VERIFIED' : 'OK',
        extra: conf.testesSemAparelho.length ? tr('{n} sem aparelho informado', { n: conf.testesSemAparelho.length }) : tr('aparelho e navegador informados') }] : []),
      ...conf.semTerminal.slice(0, 2).map((e) => ({ hora, texto: '✗ ' + e.rotulo, estado: 'FAIL', extra: tr('sem terminal') })),
      ...(conf.ligacoesSoltas.length ? [{ hora, texto: tr('{n} ligações sem ponta', { n: conf.ligacoesSoltas.length }), estado: 'FAIL', extra: '' }] : [])
    ].slice(0, 9);
    const cor = conf.ok ? '#6fe0a0' : '#ff8a8a';
    const lancamento = (texto, estado, notas) => ({ em: new Date().toISOString(), hora, tipo: 'acao', quem: tr('Coordenador do painel'), cor, texto, estado, notas: notas || [] });
    return { id: 'coord', fixo: true, tipo: 'coordenador', cor, vivo: false, emExecucao: false, titulo: tr('Coordenador do painel'),
      sub: [conf.ok ? tr('tudo o que está ativo tem terminal') : tr('{n} sem terminal', { n: conf.semTerminal.length + conf.ligacoesSoltas.length }), tr('{n} IAs conectadas', { n: conectadas.length }), tr('vigia ao vivo · {h}', { h: hora })].join(' · '),
      conferencia: conf, conectadas, linhas,
      detalhes: [
        ...esperados.map((e) => lancamento(e.rotulo, presentes.has(e.id) ? 'OK' : 'FAIL', [presentes.has(e.id) ? tr('tem terminal') : tr('ativo nos registros, sem terminal no painel')])),
        ...conectadas.map((n, i) => lancamento(n, 'OK', [tr('conectada'), respondendo(i) ? tr('respondendo agora') : tr('sem chamada agora: não ganha terminal')])),
        ...conf.ligacoesSoltas.map((a) => lancamento(a.de + ' → ' + a.para, 'FAIL', [tr('ligação com uma ponta que não foi desenhada')])),
        ...conf.testesSemAparelho.map((e) => lancamento(e.rotina, 'NOT_VERIFIED', [tr('o executor não declarou aparelho nem navegador')]))
      ].slice(0, 60) };
  }


  // ---------- Disposição em camadas: janelas no alto, hubs no meio, folhas em grade abaixo de cada hub ----------
  // Testa larguras de linha e fica com a disposição que melhor ocupa a tela (monitor largo, notebook ou celular em pé).
  function dispor(m, W = 1200, H = 700) {
    let melhor = null;
    for (const larg of [900, 1400, 2100, 3000, 4200, 6000]) { const l = disporCom(m, larg, W / Math.max(1, H)); const k = Math.min(W / l.largura, H / l.altura); if (!melhor || k > melhor.k * 1.02) melhor = { ...l, k }; }
    for (const sec of m.secoes) { sec.caixa = melhor.caixas.get(sec.id); for (const hub of sec.hubs) hub.posMais = melhor.mais.get(hub.id) || null; }
    return melhor;
  }
  function disporCom(m, LARG_LINHA, aspecto) {
    const [JW, JH] = TAM.janela, [HW, HH] = TAM.hub, [FW, FH] = TAM.folha; const pos = new Map(), caixas = new Map(), mais = new Map(), TOPO = 44;
    // Cada seção é montada em coordenadas próprias: janelas no alto; hubs em linhas que quebram ao passar de LARG_LINHA,
    // cada hub com sua grade de folhas logo abaixo.
    const blocos = [...(m.coordenador ? [{ id: 'coordenacao', fontes: [m.coordenador], hubs: [] }] : []), ...m.secoes].map((sec) => {
      const local = new Map(); let x = 0, y = sec.fontes.length ? TOPO + JH + GAP.linhaHub : TOPO, alturaLinha = 0, largura = 0;
      for (const hub of sec.hubs) {
        const n = hub.folhas.length + (hub.ocultas ? 1 : 0), cols = Math.max(1, Math.min(MAX_COLUNAS, Math.ceil(Math.sqrt(n / 1.6)))), rows = Math.ceil(n / cols);
        const w = Math.max(HW, cols * FW + (cols - 1) * GAP.folhaX), hTotal = HH + (n ? GAP.linhaFolha + rows * (FH + GAP.folhaY) : 0);
        // O Orchestrator fica sozinho na própria linha: as janelas descem até ele e ele desce até cada especialista.
        if (x > 0 && (hub.linhaPropria || x + w > LARG_LINHA)) { x = 0; y += alturaLinha + GAP.linhaHub * .7; alturaLinha = 0; }
        const yFolha = y + HH + GAP.linhaFolha;
        local.set(hub.id, { x: x + (w - HW) / 2, y, w: HW, h: HH });
        const em = (i) => ({ x: x + (i % cols) * (FW + GAP.folhaX), y: yFolha + Math.floor(i / cols) * (FH + GAP.folhaY), w: FW, h: FH });
        hub.folhas.forEach((f, i) => local.set(f.id, em(i))); if (hub.ocultas) local.set('mais:' + hub.id, em(hub.folhas.length));
        alturaLinha = Math.max(alturaLinha, hTotal); largura = Math.max(largura, x + w); x += w + GAP.hub;
        if (hub.linhaPropria) { x = 0; y += alturaLinha + GAP.linhaHub * .7; alturaLinha = 0; }
      }
      const lf = sec.fontes.length * (JW + GAP.hub) - GAP.hub; largura = Math.max(largura, lf);
      sec.fontes.forEach((f, i) => local.set(f.id, { x: (largura - lf) / 2 + i * (JW + GAP.hub), y: TOPO, w: JW, h: JH }));
      return { sec, local, largura, altura: sec.hubs.length ? y + alturaLinha : TOPO + JH };
    });
    // Seções lado a lado, quebrando em faixas para o conjunto ficar próximo da proporção da tela.
    const area = blocos.reduce((n, b) => n + b.largura * b.altura, 0), alvo = Math.max(...blocos.map((b) => b.largura), Math.sqrt(area * aspecto));
    let x = 0, y = 0, alturaFaixa = 0, largura = 1, altura = 1;
    for (const b of blocos) {
      if (x > 0 && x + b.largura > alvo) { x = 0; y += alturaFaixa + GAP.secao; alturaFaixa = 0; }
      for (const [id, p] of b.local) (id.startsWith('mais:') ? mais.set(id.slice(5), { ...p, x: p.x + x, y: p.y + y }) : pos.set(id, { ...p, x: p.x + x, y: p.y + y }));
      caixas.set(b.sec.id, { x, y, w: b.largura });
      alturaFaixa = Math.max(alturaFaixa, b.altura); largura = Math.max(largura, x + b.largura); altura = Math.max(altura, y + b.altura); x += b.largura + GAP.secao;
    }
    return { pos, caixas, mais, largura, altura };
  }


  return { NS, sv, TAM, GAP, MAX_COLUNAS, MAX_FOLHAS, RECENTE_MS, CORES_FERRAMENTA, CORES_AGENTE, CORES_ROTINA, classe, curto, data, duracao, dentroDaJanela, recente, temaClaro, corCodex, ambientesDoTeste, nomeCliente, nomeModo, externoDe, nomeDoAgente, fluxoDaConversa, tecnicoDaConversa, assinatura, terminalDoCoordenador, dispor, disporCom };
})();
