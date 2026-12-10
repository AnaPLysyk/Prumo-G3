'use strict';
// Grupo B (v40): Tickets, Testes e Rastreabilidade com o Design System. Apresentação apenas: cada leitura e escrita usa
// os canais IPC existentes (servicoConsultar, operacaoExecutar, propostas, runs, espacoAssociar). Nenhuma relação é
// deduzida por nome; escrita externa continua desligada por padrão e confirmada pelo processo principal.
(() => {
  const vinc = (e, s) => e?.vinculos.find((v) => v.servico === s) || null;
  const semProjetoDS = (titulo) => [DS.cabecalho({ titulo }), DS.estadoTela('vazio', 'Nenhum projeto selecionado', 'Selecione ou crie um projeto para continuar.', [DS.acao('Ir para Projetos', () => mostrar('projetos'))])];
  const relacoesDe = (e, tipos, id) => (e?.relacoes || []).filter((r) => [r.de, r.para].some((x) => tipos.includes(x.tipo) && String(x.id) === String(id)));
  const outroLado = (r, tipos, id) => ([r.de, r.para].find((x) => !(tipos.includes(x.tipo) && String(x.id) === String(id))) || r.para);
  const vigente = (e, ref) => !ref.vinculoId || e.vinculos.some((v) => v.id === ref.vinculoId);
  const servicoDoTipo = { 'caso-local': 'prumo', 'ticket-local': 'prumo', jira: 'jira', 'jira-bug': 'jira', qase: 'qase', 'qase-run': 'qase', 'qase-defeito': 'qase', github: 'github', 'github-pr': 'github', 'github-commit': 'github', 'github-issue': 'github', automacao: 'local', evidencia: 'local', execucao: 'local', run: 'prumo', contexto: 'prumo', pasta: 'local', projeto: 'prumo', servico: 'prumo' };
  const escritaDesligada = (servico) => DS.notaPermissao(tr('Escrita no {s} desligada. Habilite em Projetos — Conexões.', { s: DS.nomesServico[servico] }));
  const atualizarEspaco = async (e) => { const r = await api.espacoObter(e.id); if (r.ok) { estado.espaco = r.data; return r.data; } return e; };
  const resultadoOp = (destino, r) => { if (r && destino?.isConnected) destino.append(painelResultado(r)); return r; };
  const tomStatusJira = (s) => ({ done: 'ok', indeterminate: 'info', new: null }[s?.statusCategory?.key] ?? null);

  /** Nós clicáveis da rastreabilidade e das relações dentro dos modais. */
  function noRef(e, ref, rotulo) {
    const servico = servicoDoTipo[ref.tipo] || 'prumo'; const ok = vigente(e, ref);
    const abrir = { 'caso-local': async () => { const r = await api.repositorioLocal(e.id); const c = r.ok && r.data.casos.find(p => p.id === ref.id); if (c) await abrirCasoLocal(e, c); }, 'ticket-local': () => abrirTicketLocalPorId(e, ref.id), jira: () => abrirTicket(e, ref.id), 'jira-bug': () => abrirTicket(e, ref.id), qase: () => abrirCaso(e, ref.id), 'qase-defeito': () => abrirDefeito(e, ref.id) }[ref.tipo];
    if (!abrir) return h('span', { class: 'ds-no', 'data-servico': servico }, h('i'), rotulo || ref.id);
    const b = h('button', { type: 'button', class: 'ds-no', 'data-servico': servico, 'aria-label': tr('Abrir {t} {id}', { t: ref.tipo, id: ref.id }), disabled: !ok, title: ok ? null : tr('Vínculo original removido; consulta não autorizada ao vínculo atual.') }, h('i'), rotulo || ref.id);
    if (ok) b.addEventListener('click', abrir);
    return b;
  }
  function blocoRelacoes(e, tipos, id) {
    const rels = relacoesDe(e, tipos, id);
    return DS.bloco('Vínculos no Prumo', rels.length ? h('div', { class: 'ds-celula-nos' }, rels.map((r) => { const o = outroLado(r, tipos, id); return noRef(e, o, o.tipo === 'caso-local' ? tr('Cenário do Prumo') : ({ qase: 'Caso ', 'qase-defeito': 'Defeito ', automacao: '', 'jira-bug': 'Bug ' }[o.tipo] ?? '') + o.id); }))
      : h('p', { class: 'suave' }, tr('Nenhum vínculo declarado.')), DS.link('Ver em Testes › Repositório', () => { DS.fecharModal(); mostrar('vinculos'); }));
  }

  // ======================= Tickets =======================
  // Valores do Qase chegam em inglês e em minúsculas: viram rótulos do aplicativo.
  const rotuloStatusDefeito = (s) => tr({ open: 'Aberto', in_progress: 'Em andamento', resolved: 'Resolvido', invalid: 'Inválido' }[s] || String(s));
  const rotuloSeveridade = (s) => tr({ blocker: 'Bloqueador', critical: 'Crítica', major: 'Maior', normal: 'Normal', minor: 'Menor', trivial: 'Trivial' }[s] || String(s));
  async function tiposJira(e) {
    const m = memoriaDaTela('jira-meta', e.id);
    if (m.tipos) return m;
    const r = await api.servicoConsultar(e.id, 'jira', 'metadados');
    if (r.ok) { m.tipos = (r.data.dados || []).filter((t) => !t.subtarefa); m.erro = null; return m; }
    return { tipos: [], erro: textoErro(r.error) };
  }
  // Ferramentas de tickets ligadas ao projeto (vínculo que não está desligado). Com escrita habilitada (modo Integrado), o Prumo cria direto nelas.
  const ferramentasDoTicket = (e, perm) => [['jira', 'Jira'], ['qase', 'Qase'], ['github', 'GitHub']]
    .map(([servico, nome]) => ({ servico, nome, vinculo: vinc(e, servico), escrita: !!perm[servico] }))
    .filter((x) => x.vinculo && !x.vinculo.desligado);
  abas.tickets = async (el) => {
    const e = estado.espaco; if (!e) return el.append(...semProjetoDS('Tickets'));
    const vj = vinc(e, 'jira'), vq = vinc(e, 'qase'), vg = vinc(e, 'github');
    const perm = await escritaDoProjeto(e);
    const mem = memoriaDaTela('tickets', e.id); const f = (mem.filtros ||= { q: '', origem: '', tipo: '', situacao: '', periodo: '' });
    // O Manual muda em Projetos e as integrações ganham itens a qualquer momento: cada visita relê em vez de repetir a lista anterior.
    if (mem.manual !== (e.manualAtivo !== false)) mem.locais = null;
    mem.manual = e.manualAtivo !== false;
    // Um "Novo ticket" só: cria direto na ferramenta integrada ou, sem nenhuma, fica no Prumo. Ferramenta em Só ver aparece como somente leitura.
    const ferramentas = ferramentasDoTicket(e, perm); const semDestino = !(ferramentas.some((x) => x.escrita) || e.manualAtivo !== false);
    // A escrita em tickets (criar, comentar, publicar) é autorizada pelo backend sob a permissão da tela Testes, não existe gate próprio de "Tickets" — mesma regra de soVer('testes') usada em Criar cenário, agora também aqui.
    const soLeituraDoPapel = !!window.PrumoConta?.soVer('testes'); const podeCriar = !semDestino && !soLeituraDoPapel;
    const somenteLeitura = ferramentas.filter((x) => !x.escrita).map((x) => h('span', { class: 'ds-chip', 'data-escrita-desligada': x.servico, title: tr('Escrita no {s} desligada. Habilite em Projetos — Conexões.', { s: x.nome }) }, tr('{s} somente leitura', { s: x.nome })));
    const cab = DS.cabecalho({ titulo: 'Tickets', contagem: 0, idContagem: 'tk-contagem', descricao: somenteLeitura.length || !podeCriar ? [somenteLeitura.length ? h('span', { class: 'ds-chips' }, somenteLeitura) : null, !podeCriar ? h('span', { class: 'suave', id: 'tk-novo-motivo' }, soLeituraDoPapel ? tr('Seu papel só permite consultar tickets.') : tr('Para criar tickets, ative Manual/Prumo ou habilite a escrita de Qase, Jira ou GitHub em Projetos.')) : null] : null,
      acoes: [DS.acao('Novo ticket', () => abrirNovoTicket(e, () => buscar()), { id: 'tk-novo', primaria: true, icone: 'mais', desabilitado: !podeCriar })] });
    const q = DS.busca({ id: 'tk-q', placeholder: 'Buscar por ID, título ou pessoa', valor: f.q, aoEnter: () => buscar() });
    const origem = DS.selecao({ id: 'tk-origem', rotulo: 'Origem', opcoes: [['', 'Todas as origens'], vj ? ['jira', 'Jira'] : null, vq ? ['qase', 'Defeitos Qase'] : null, vg ? ['github', 'GitHub Issues'] : null, e.manualAtivo !== false ? ['prumo', 'Locais (Prumo)'] : null].filter(Boolean), valor: f.origem });
    const tipo = DS.selecao({ id: 'tk-tipo', rotulo: 'Tipo', opcoes: [['', 'Todos os tipos']], valor: '' });
    // Situação e período valem igual para todas as origens; cada serviço traduz o próprio status para aberto, em andamento ou concluído.
    const situacao = DS.selecao({ id: 'tk-situacao', rotulo: 'Situação', opcoes: [['', 'Todas as situações'], ['aberto', 'Abertos'], ['andamento', 'Em andamento'], ['concluido', 'Concluídos']], valor: f.situacao, aoMudar: () => void buscar() });
    const periodo = DS.selecao({ id: 'tk-periodo', rotulo: 'Atualizado', opcoes: [['', 'Qualquer data'], ['1', 'Atualizados hoje'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias']], valor: f.periodo, aoMudar: () => void buscar() });
    const fontes = h('div', { class: 'ds-fontes', id: 'tk-fontes', 'aria-live': 'polite' }); const lista = h('div', { id: 'tk-lista' });
    el.append(cab, DS.barra(q.no, origem, vj ? tipo : null, situacao, periodo), fontes, lista);
    // Qase, GitHub e Prumo não têm "Tipo": o filtro de tipo do Jira fica desligado nessas origens.
    const semTipoNaOrigem = () => origem.value === 'qase' || origem.value === 'github' || origem.value === 'prumo';
    tipo.disabled = semTipoNaOrigem();
    if (vj) void tiposJira(e).then((m) => { for (const t of m.tipos) tipo.append(h('option', { value: t.nome, selected: t.nome === f.tipo }, t.nome)); });

    const lerFiltros = () => { f.q = q.input.value.trim(); f.origem = origem.value || ''; f.tipo = tipo.value; f.situacao = situacao.value; f.periodo = periodo.value; };
    // "Últimos N dias" inclui hoje: começa à meia-noite local de N-1 dias atrás (AAAA-MM-DD, o formato que o Jira também recebe).
    const inicioDoPeriodo = () => {
      const d = new Date(); d.setDate(d.getDate() - (Number(f.periodo) - 1));
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };
    const dentroDoPeriodo = (valor) => {
      if (!f.periodo) return true;
      const data = Date.parse(valor || '');
      return Number.isFinite(data) && data >= Date.parse(inicioDoPeriodo() + 'T00:00:00');
    };
    const naSituacao = (s) => !f.situacao || s === f.situacao;
    const textoInclui = (valor) => !f.q || paraBusca(valor).includes(paraBusca(f.q));
    // A busca casa em ID, título e pessoa — as três coisas que alguém digita quando procura um chamado na lista.
    const casa = (...partes) => textoInclui(partes.filter(Boolean).map(String).join(' '));
    const atualizarFiltros = () => {
      tipo.disabled = semTipoNaOrigem();
      if (tipo.disabled) tipo.value = '';
      void buscar();
    };
    origem.addEventListener('change', atualizarFiltros);
    tipo.addEventListener('change', () => void buscar());
    async function consultarJira(pagina) {
      const fj = {}; for (const k of ['q', 'tipo', 'situacao']) if (f[k]) fj[k] = f[k];
      if (f.periodo) fj.desde = inicioDoPeriodo();
      const r = await api.servicoConsultar(e.id, 'jira', 'tickets', pagina, undefined, fj);
      if (!r.ok) { const erro = textoErro(r.error); avisar(erro, true); return { erro }; }
      return { itens: r.data.dados || [], proxima: r.data.proxima, em: r.data.consultadoEm, origem: r.data.origem };
    }
    async function consultarQase(offset) {
      // Aberto e em andamento são um status só no Qase e vão para a API; concluído (resolved ou invalid) filtra o que foi carregado.
      const statusQase = { aberto: 'open', andamento: 'in_progress' }[f.situacao];
      const r = await api.servicoConsultar(e.id, 'qase', 'defeitos', { offset, limite: 25 }, undefined, statusQase ? { status: statusQase } : undefined);
      if (!r.ok) { const erro = textoErro(r.error); avisar(erro, true); return { erro }; }
      return { itens: r.data.dados || [], proxima: r.data.proxima, em: r.data.consultadoEm, origem: r.data.origem };
    }
    // GitHub Issues abertas do repositório vinculado (a API mistura PRs; o núcleo já os retira).
    async function consultarGithub(offset) {
      // O estado vai na consulta, não só no filtro da tela: sem isso, a lista só mostra as abertas e o chamado fechado fica invisível.
      const r = await api.servicoConsultar(e.id, 'github', 'issues', { offset, limite: 25 }, undefined, { status: f.situacao === 'concluido' ? 'closed' : 'open' });
      if (!r.ok) { const erro = textoErro(r.error); avisar(erro, true); return { erro }; }
      return { itens: r.data.dados || [], proxima: r.data.proxima, em: r.data.consultadoEm, origem: r.data.origem };
    }
    async function buscar() {
      lerFiltros(); const versao = (mem.versao = (mem.versao || 0) + 1);
      lista.replaceChildren(DS.esqueleto(6)); lista.setAttribute('aria-busy', 'true'); fontes.replaceChildren(h('span', { role: 'status' }, h('span', { class: 'ds-giro' }), tr('Consultando…')));
      const [jira, qase, github, locais] = await Promise.all([vj && (!f.origem || f.origem === 'jira') ? consultarJira({ offset: 0, limite: 25 }) : null, vq && (!f.origem || f.origem === 'qase') ? consultarQase(0) : null, vg && (!f.origem || f.origem === 'github') ? consultarGithub(0) : null, e.manualAtivo !== false && (!f.origem || f.origem === 'prumo') ? carregarLocais(e) : null]);
      if (versao !== mem.versao) return;
      mem.jira = jira; mem.qase = qase; mem.github = github; mem.locais = locais; desenhar();
    }
    async function maisJira() {
      const versao = mem.versao; const anterior = mem.jira;
      const r = await consultarJira(typeof mem.jira.proxima === 'string' ? { cursor: mem.jira.proxima, limite: 25 } : { offset: mem.jira.proxima, limite: 25 });
      if (r.erro || versao !== mem.versao || anterior !== mem.jira || !lista.isConnected) return;
      mem.jira = { ...r, paginado: true, itens: anterior.itens.concat(r.itens) }; desenhar();
    }
    async function maisQase() {
      const versao = mem.versao; const anterior = mem.qase;
      const r = await consultarQase(mem.qase.proxima);
      if (r.erro || versao !== mem.versao || anterior !== mem.qase || !lista.isConnected) return;
      mem.qase = { ...r, paginado: true, itens: anterior.itens.concat(r.itens) }; desenhar();
    }
    async function maisGithub() {
      const versao = mem.versao; const anterior = mem.github;
      const r = await consultarGithub(mem.github.proxima);
      if (r.erro || versao !== mem.versao || anterior !== mem.github || !lista.isConnected) return;
      mem.github = { ...r, paginado: true, itens: anterior.itens.concat(r.itens) }; desenhar();
    }
    function linhasTabela() {
      const L = [];
      // Rascunho local já publicado: quando o item remoto está na lista, ele aparece uma vez só (linha do serviço, marcada "publicado pelo Prumo").
      const remotosNaLista = new Set([...(mem.jira?.itens || []).map((i) => i.key), ...(vq ? (mem.qase?.itens || []).map((d) => vq.recurso.chave + '-' + d.id) : []), ...(mem.github?.itens || []).map((i) => '#' + i.numero)]);
      const publicadosPeloPrumo = new Set((mem.locais?.itens || []).filter((p) => p.estado === 'PUBLICADA' && p.remoto?.chave && remotosNaLista.has(p.remoto.chave)).map((p) => p.remoto.chave));
      const marcaPrumo = (chave) => (publicadosPeloPrumo.has(chave) ? DS.chip(tr('publicado pelo Prumo'), 'info') : null);
      for (const i of mem.jira?.itens || []) { const x = i.fields || {};
        if (!casa(i.key, x.summary, x.assignee?.displayName, x.reporter?.displayName) || !naSituacao({ new: 'aberto', indeterminate: 'andamento', done: 'concluido' }[x.status?.statusCategory?.key]) || (f.tipo && x.issuetype?.name !== f.tipo) || !dentroDoPeriodo(x.updated)) continue;
        const n = relacoesDe(e, ['jira', 'jira-bug'], i.key).length;
        L.push({ ordem: Date.parse(x.updated || 0) || 0, attrs: { 'data-ticket': i.key, 'data-origem': 'jira' }, abrir: () => abrirTicket(e, i.key), rotuloAcessivel: tr('Abrir chamado {chave}: {resumo}', { chave: i.key, resumo: x.summary || '' }),
          celulas: [DS.origem('jira'), { no: i.key, classe: 'ds-id' }, h('span', { class: 'ds-resumo-texto' }, x.summary || '—', ' ', marcaPrumo(i.key)), x.issuetype?.name ? DS.chip(x.issuetype.name) : '—', x.status?.name ? DS.chip(x.status.name, tomStatusJira(x.status)) : '—', x.priority?.name || '—', vj.recurso.chave, x.assignee?.displayName || '—', { no: hora(x.updated), classe: 'ds-nowrap' }, n ? DS.chip(tr('{n} vínculo(s)', { n }), 'info') : '—'] }); }
      for (const p of mem.locais?.itens || []) {
        if (p.estado === 'PUBLICADA' && publicadosPeloPrumo.has(p.remoto?.chave)) continue;
        const chave = p.remoto?.chave || ('LOCAL-' + p.id.slice(0, 6).toUpperCase()); const estadoTxt = p.estado === 'VINCULADA' ? tr('Vinculada') : p.estado === 'PUBLICADA' ? tr('Publicada') : tr('Local');
        if (!naSituacao(p.estado === 'VINCULADA' || p.estado === 'PUBLICADA' ? 'concluido' : 'aberto') || !casa(chave, p.titulo, p.criadaPor)) continue;
        const atualizado = Date.parse(p.atualizadaEm || 0) || 0;
        if (!dentroDoPeriodo(p.atualizadaEm)) continue;
        L.push({ ordem: atualizado, attrs: { 'data-local': p.id, 'data-origem': 'prumo' }, abrir: () => abrirLocal(e, p, () => buscar()), rotuloAcessivel: tr('Abrir ticket {chave}: {titulo}', { chave, titulo: p.titulo || '' }),
          celulas: [h('span', { class: 'ds-chips' }, DS.origem('prumo', 'Prumo'), DS.chip(origemDoLocal(p))), { no: chave, classe: 'ds-id' }, h('span', { class: 'ds-resumo-texto' }, p.titulo), DS.chip(rotuloClassificacao(p.dados.classificacao)), DS.chip(estadoTxt, p.estado === 'RASCUNHO' || p.estado === 'REVISADA' ? 'aviso' : 'ok'), '—', '—', p.criadaPor || '—', { no: hora(p.atualizadaEm), classe: 'ds-nowrap' }, p.falhaDeOrigem ? DS.chip(tr('Falha do caso {c}', { c: p.falhaDeOrigem.casoId }), 'info') : '—'] });
      }
      for (const d of mem.qase?.itens || []) {
        if (!naSituacao({ open: 'aberto', in_progress: 'andamento', resolved: 'concluido', invalid: 'concluido' }[d.status]) || !casa(vq.recurso.chave + '-' + d.id, d.id, d.title, d.assigned_to, d.created_by)) continue;
        const atualizado = Date.parse(d.updated_at || 0) || 0;
        if (!dentroDoPeriodo(d.updated_at)) continue;
        const n = relacoesDe(e, ['qase-defeito'], d.id).length;
        L.push({ ordem: atualizado, attrs: { 'data-defeito': String(d.id), 'data-origem': 'qase' }, abrir: () => abrirDefeito(e, d.id), rotuloAcessivel: tr('Abrir defeito {chave}: {titulo}', { chave: vq.recurso.chave + '-' + d.id, titulo: d.title || '' }),
          celulas: [DS.origem('qase'), { no: vq.recurso.chave + '-' + d.id, classe: 'ds-id' }, h('span', { class: 'ds-resumo-texto' }, d.title || '—', ' ', marcaPrumo(vq.recurso.chave + '-' + d.id)), DS.chip('Defeito'), d.status != null ? DS.chip(rotuloStatusDefeito(d.status), d.status === 'resolved' ? 'ok' : d.status === 'open' ? 'aviso' : null) : '—', d.severity != null ? rotuloSeveridade(d.severity) : '—', vq.recurso.chave, d.assigned_to || d.created_by || '—', { no: hora(d.updated_at), classe: 'ds-nowrap' }, n ? DS.chip(tr('{n} vínculo(s)', { n }), 'info') : '—'] });
      }
      for (const i of mem.github?.itens || []) {
        if (!naSituacao(i.estado === 'closed' ? 'concluido' : 'aberto') || !casa(i.numero, '#' + i.numero, i.titulo, i.autor, i.responsavel, ...(Array.isArray(i.responsaveis) ? i.responsaveis : []), i.corpo)) continue;
        const atualizado = Date.parse(i.atualizado || 0) || 0;
        if (!dentroDoPeriodo(i.atualizado)) continue;
        const rot = Array.isArray(i.rotulos) ? i.rotulos : [];
        L.push({ ordem: atualizado, attrs: { 'data-issue': String(i.numero), 'data-origem': 'github' }, abrir: () => abrirIssue(e, i), rotuloAcessivel: tr('Abrir issue #{numero}: {titulo}', { numero: i.numero, titulo: i.titulo || '' }),
          celulas: [DS.origem('github'), { no: '#' + i.numero, classe: 'ds-id' }, h('span', { class: 'ds-resumo-texto' }, i.titulo || '—', ' ', marcaPrumo('#' + i.numero)), rot.length ? DS.chip(rot.slice(0, 2).join(', ')) : DS.chip('Issue'), DS.chip(i.estado === 'open' ? tr('Aberta') : i.estado === 'closed' ? tr('Fechada') : String(i.estado), i.estado === 'open' ? 'aviso' : 'ok'), '—', vg.recurso.chave, i.responsavel || i.autor || '—', { no: hora(i.atualizado), classe: 'ds-nowrap' }, '—'] });
      }
      return L.sort((a, b) => b.ordem - a.ordem);
    }
    function linhaFonte(servico, r, mais) {
      if (!r) return null; const nome = { jira: 'Jira', qase: 'Qase', github: 'GitHub' }[servico];
      if (r.erro) return h('span', { role: 'status', 'data-fonte': servico }, DS.origem(servico, nome), ' ', DS.chip(r.erro, 'falha'));
      return h('span', { role: 'status', 'data-fonte': servico }, DS.origem(servico, nome), tr(servico === 'jira' ? '{n} ticket(s) · consultado {q}' : servico === 'github' ? (f.situacao === 'concluido' ? '{n} issue(s) fechada(s) · consultado {q}' : '{n} issue(s) aberta(s) · consultado {q}') : '{n} defeito(s) · consultado {q}', { n: r.itens.length, q: hora(r.em) }), r.proxima !== null && r.proxima !== undefined ? DS.link('Carregar mais', mais, { id: 'tk-mais-' + servico, seta: false }) : null);
    }
    function desenhar() {
      lista.setAttribute('aria-busy', 'false');
      const linhaLocal = () => !mem.locais ? null : mem.locais.erro
        ? h('span', { role: 'status', 'data-fonte': 'prumo' }, DS.origem('prumo', 'Prumo'), ' ', DS.chip(mem.locais.erro, 'falha'))
        : h('span', { role: 'status', 'data-fonte': 'prumo' }, DS.origem('prumo', 'Prumo'), tr('{n} ticket(s) local(is) neste computador', { n: mem.locais.itens.length }));
      fontes.replaceChildren(...[linhaFonte('jira', mem.jira, maisJira), linhaFonte('qase', mem.qase, maisQase), linhaFonte('github', mem.github, maisGithub), linhaLocal()].filter(Boolean));
      const L = linhasTabela(); const n = cab.querySelector('#tk-contagem'); if (n) { n.textContent = String(L.length); n.setAttribute('aria-label', tr('{n} itens', { n: L.length })); }
      const erros = [mem.jira?.erro, mem.qase?.erro, mem.github?.erro, mem.locais?.erro].filter(Boolean);
      if (!L.length) { lista.replaceChildren(erros.length && erros.length === [mem.jira, mem.qase, mem.github, mem.locais].filter(Boolean).length ? DS.estadoTela('erro', 'Não foi possível consultar as fontes', erros.join(' · '), [DS.acao('Tentar novamente', () => buscar())])
        : DS.estadoTela('vazio', 'Nenhum ticket encontrado', mem.qase && !mem.qase.erro && !mem.qase.itens.length && !mem.jira ? 'Nenhum defeito retornado pelo Qase.' : 'Ajuste os filtros ou a origem e busque novamente. Falhas de runs e tickets criados à mão aparecem em Locais (Prumo).')); return; }
      lista.replaceChildren(DS.tabela({ id: 'tk-tabela', colunas: ['Origem', 'ID', 'Resumo', 'Tipo', 'Status', { t: 'Prioridade', classe: 'ds-opcional' }, { t: 'Projeto', classe: 'ds-opcional' }, 'Responsável', 'Atualização', { t: 'Vínculos', classe: 'ds-opcional' }], linhas: L }));
    }
    // Atualização ao vivo: reconsulta a primeira página de cada fonte de tempos em tempos, para a tela acompanhar
    // o Jira/Qase/GitHub enquanto a equipe cria e ajusta tickets. As páginas extras de "Carregar mais" são mantidas
    // (desduplicadas pela chave); o timer para sozinho quando a tela sai do documento ou é substituída por outra instância.
    const TEMPO_AO_VIVO = 30000;
    function pararAoVivo() { clearInterval(mem.timerAoVivo); mem.timerAoVivo = null; }
    function iniciarAoVivo() { pararAoVivo(); mem.timerAoVivo = setInterval(() => void atualizarAoVivo(), TEMPO_AO_VIVO); }
    async function atualizarAoVivo() {
      if (mem.timerAoVivo === null || !lista.isConnected || document.getElementById('tk-lista') !== lista) { pararAoVivo(); return; }
      if (document.hidden) return;
      const versao = (mem.versao = (mem.versao || 0) + 1);
      const [jira, qase, github, locais] = await Promise.all([vj && (!f.origem || f.origem === 'jira') ? consultarJira({ offset: 0, limite: 25 }) : null, vq && (!f.origem || f.origem === 'qase') ? consultarQase(0) : null, vg && (!f.origem || f.origem === 'github') ? consultarGithub(0) : null, e.manualAtivo !== false && (!f.origem || f.origem === 'prumo') ? carregarLocais(e) : null]);
      if (versao !== mem.versao) return;
      // A página nova chega fresca; os itens antigos que caíram nela são substituídos pela versão atualizada e o restante do acervo carregado continua.
      const mesclar = (antigo, novo, chaveDe) => {
        if (!novo || novo.erro || !antigo || antigo.erro) return novo ?? antigo;
        const vistos = new Set(novo.itens.map(chaveDe));
        // O cursor acompanha as páginas extras já abertas, inclusive quando a última já foi carregada.
        return { ...novo, paginado: antigo.paginado, proxima: antigo.paginado ? antigo.proxima : novo.proxima, itens: novo.itens.concat(antigo.itens.filter((i) => !vistos.has(chaveDe(i)))) };
      };
      mem.jira = mesclar(mem.jira, jira, (i) => i.key);
      mem.qase = mesclar(mem.qase, qase, (d) => d.id);
      mem.github = mesclar(mem.github, github, (i) => i.numero);
      // Falha passageira não apaga os rascunhos já listados; o erro só aparece quando não há lista anterior.
      mem.locais = locais?.erro ? (mem.locais || locais) : (locais ?? mem.locais);
      desenhar();
    }
    void buscar();
    iniciarAoVivo();
  };

  // ======================= Tickets locais (Prumo) =======================
  // Rascunho de bug/melhoria guardado só neste computador: nasce de uma falha de run ou é criado à mão, sem Jira. Pode ser vinculado a um ticket
  // existente (o Prumo só guarda a chave) ou publicado no Jira com confirmação. Nada vai ao Jira sem a pessoa decidir.
  const classificacoesFalha = [['PRODUTO', 'Bug de produto'], ['OUTRO_BUG', 'Outro bug'], ['MELHORIA', 'Melhoria']];
  const rotuloClassificacao = (c) => tr((classificacoesFalha.find((x) => x[0] === c) || [0, 'Sem classificação'])[1]);
  async function carregarLocais(e) {
    const r = await api.propostas(e.id); if (!r.ok) return { erro: textoErro(r.error), itens: [] };
    return { itens: (r.data || []).filter((p) => p.tipo === 'bug' && p.estado !== 'DESCARTADA') };
  }
  // Como o ticket local nasceu: de uma falha de run, sugerido por IA ou criado à mão.
  const origemDoLocal = (p) => (p.falhaDeOrigem ? tr('Falha de run') : p.origem === 'IA' ? tr('Sugerido por IA') : tr('Manual'));
  function selecaoClassificacao(id, valor) { return h('select', { id }, classificacoesFalha.map(([v, t]) => h('option', { value: v, selected: v === valor }, tr(t)))); }
  // Casos em FAIL nas runs locais do projeto (automação ou teste manual), dos mais recentes aos mais antigos: a origem possível de um ticket.
  async function falhasDasRuns(e) {
    const rs = await api.runs(e.id); if (!rs.ok) return { erro: rs.error, itens: [] };
    const itens = [];
    for (const r of rs.data) for (const c of r.casos.filter((x) => x.resultado?.status === 'FAIL')) itens.push({ id: r.id + '-' + c.casoId, run: r, caso: c });
    return { itens: itens.sort((a, b) => String(b.caso.resultado.em || '').localeCompare(String(a.caso.resultado.em || ''))) };
  }
  const execucaoDaFalha = (f) => (f.caso.resultado?.origem === 'MANUAL' ? tr('Manual') : f.caso.capability ? tr('Automação {c}', { c: f.caso.capability }) : tr('Automação'));
  const detalheDaFalha = (f) => [tr('Run "{r}"', { r: f.run.titulo }), f.run.ambiente, execucaoDaFalha(f), f.caso.resultado?.em ? hora(f.caso.resultado.em) : null].filter(Boolean).join(' · ');
  // Erro junto ao campo: aria-invalid, mensagem ligada por aria-describedby e foco no campo. Sem mensagem, limpa.
  function marcarErro(controle, mensagem) {
    const campo = controle.closest('.ds-campo'); campo?.querySelector('.ds-erro-campo')?.remove();
    controle.removeAttribute('aria-invalid'); controle.removeAttribute('aria-describedby');
    if (!mensagem) return true;
    const id = controle.id + '-erro'; campo?.append(h('span', { class: 'ds-erro-campo', id }, mensagem));
    controle.setAttribute('aria-invalid', 'true'); controle.setAttribute('aria-describedby', id); controle.focus();
    return false;
  }
  const minimo3 = (controle, rotulo) => marcarErro(controle, controle.value.trim().length >= 3 ? '' : tr('Preencha {c} com pelo menos 3 caracteres.', { c: tr(rotulo) }));
  // Referência do item criado no mapa de vínculos do projeto.
  const referenciaDoCriado = (e, servico, r) => { const v = vinc(e, servico); return { tipo: { jira: 'jira-bug', qase: 'qase-defeito', github: 'github-issue' }[servico], id: String(servico === 'jira' ? r.remoto.chave : r.remoto.id), vinculoId: v.id, origem: v.recurso.chave }; };
  /** Liga o ticket à falha de origem: run local, cenário (caso do Qase) e evidência da execução. Vínculo repetido conta como feito; devolve o erro ou null. */
  async function vincularFalha(e, item, f) {
    const vq = vinc(e, 'qase');
    const alvos = [{ tipo: 'run', id: f.run.id, origem: 'prumo' },
      vq && f.caso.casoId < 1e9 ? { tipo: 'qase', id: String(f.caso.casoId), vinculoId: vq.id, origem: vq.recurso.chave } : null,
      vq && f.run.runIdRemoto ? { tipo: 'qase-run', id: String(f.run.runIdRemoto), vinculoId: vq.id, origem: vq.recurso.chave } : null,
      f.caso.resultado?.evidenciaId ? { tipo: 'evidencia', id: f.caso.resultado.evidenciaId, origem: 'prumo' } : null].filter(Boolean);
    const justificativa = tr('Aberto a partir da falha do caso #{c} na run "{r}".', { c: f.caso.casoId, r: f.run.titulo }).slice(0, 1000);
    for (const para of alvos) { const r = await api.espacoAssociar(e.id, { de: item, para, justificativa }); if (!r.ok && !/TRACE_DUPLICATE/.test(r.error || '')) return textoErro(r.error); }
    await atualizarEspaco(e); return null;
  }
  /** Vínculos escolhidos na criação: caso do Qase, cenário do Prumo, automação, evidência de run e outros tickets. Só registra depois que o item existe. */
  function vinculosExtras(e) {
    const vj = vinc(e, 'jira'), vq = vinc(e, 'qase'), vg = vinc(e, 'github'); const escolhidos = new Map(); const cache = {};
    const tipos = [['qase', 'Caso do Qase', !!vq], ['cenario', 'Cenário do Prumo', e.manualAtivo !== false], ['automacao', 'Automação', true], ['evidencia', 'Evidência de run', true],
      ['jira', 'Ticket do Jira', !!vj], ['defeito', 'Defeito do Qase', !!vq], ['issue', 'Issue do GitHub', !!vg], ['local', 'Ticket do Prumo', e.manualAtivo !== false]].filter((x) => x[2]);
    const carregadores = {
      qase: async () => { const r = await api.servicoConsultar(e.id, 'qase', 'casos', { offset: 0, limite: 100 }); return (r.ok ? r.data.dados || [] : []).map((c) => ({ id: String(c.id), rotulo: '#' + c.id + ' ' + (c.titulo || c.title || ''), ref: { tipo: 'qase', id: String(c.id), vinculoId: vq.id, origem: vq.recurso.chave } })); },
      cenario: async () => { const r = await api.repositorioLocal(e.id); return (r.ok ? r.data.casos || [] : []).map((c) => ({ id: c.id, rotulo: c.titulo || c.id, ref: { tipo: 'caso-local', id: c.id, origem: 'prumo' } })); },
      automacao: async () => { const a = await chamar(() => api.espacoAutomacoes(e.id)); return (a?.capacidades || []).map((c) => ({ id: c, rotulo: c, ref: { tipo: 'automacao', id: c, origem: 'qa.project.json' } })); },
      evidencia: async () => { const r = await api.runs(e.id); const itens = []; for (const run of r.ok ? r.data : []) for (const c of run.casos) if (c.resultado?.evidenciaId) itens.push({ id: c.resultado.evidenciaId, rotulo: '#' + c.casoId + ' ' + c.titulo + ' · ' + run.titulo, ref: { tipo: 'evidencia', id: c.resultado.evidenciaId, origem: 'prumo' } }); return itens; },
      defeito: async () => { const r = await api.servicoConsultar(e.id, 'qase', 'defeitos', { offset: 0, limite: 100 }); return (r.ok ? r.data.dados || [] : []).map((d) => ({ id: String(d.id), rotulo: vq.recurso.chave + '-' + d.id + ' ' + (d.title || ''), ref: { tipo: 'qase-defeito', id: String(d.id), vinculoId: vq.id, origem: vq.recurso.chave } })); },
      issue: async () => { const r = await api.servicoConsultar(e.id, 'github', 'issues', { offset: 0, limite: 100 }); return (r.ok ? r.data.dados || [] : []).map((i) => ({ id: String(i.numero), rotulo: '#' + i.numero + ' ' + (i.titulo || ''), ref: { tipo: 'github-issue', id: String(i.numero), vinculoId: vg.id, origem: vg.recurso.chave } })); },
      local: async () => { const r = await api.propostas(e.id); return (r.ok ? r.data : []).filter((p) => p.tipo === 'bug' && p.estado !== 'DESCARTADA' && !p.remoto && p.origem === 'PESSOA').map((p) => ({ id: p.id, rotulo: p.titulo, ref: { tipo: 'ticket-local', id: p.id, origem: 'prumo' } })); }
    };
    const tipo = h('select', { id: 'tkn-vinculo-tipo', 'aria-label': tr('Tipo de vínculo') }, tipos.map(([v, t]) => h('option', { value: v }, tr(t))));
    const filtro = h('input', { type: 'search', id: 'tkn-vinculo-filtro', maxlength: 100, autocomplete: 'off', 'aria-label': tr('Buscar para vincular') });
    const opcoes = h('select', { id: 'tkn-vinculo-opcoes', 'aria-label': tr('Item para vincular') });
    const status = h('p', { class: 'ds-sub', role: 'status' }); const chips = h('ul', { class: 'ds-vinculos', id: 'tkn-vinculos', 'aria-label': tr('Vínculos escolhidos') });
    const no = h('div', { class: 'inteiro ds-vinculos-campo' });
    const ehLivre = () => tipo.value === 'jira';
    // Identificador digitado à mão (quando o item não está na lista ou a consulta não o trouxe). Cenário e ticket do Prumo precisam existir no projeto: só pela lista.
    const manual = {
      qase: { ok: (v) => /^\d{1,9}$/.test(v), erro: 'Informe o número do caso, como 31.', consulta: 'caso', monta: (v) => ({ id: v, rotulo: '#' + v, ref: { tipo: 'qase', id: v, vinculoId: vq.id, origem: vq.recurso.chave } }) },
      defeito: { ok: (v) => /^\d{1,9}$/.test(v), erro: 'Informe o número do defeito, como 12.', consulta: 'defeito', monta: (v) => ({ id: v, rotulo: vq.recurso.chave + '-' + v, ref: { tipo: 'qase-defeito', id: v, vinculoId: vq.id, origem: vq.recurso.chave } }) },
      issue: { ok: (v) => /^\d{1,9}$/.test(v), erro: 'Informe o número da issue, como 7.', monta: (v) => ({ id: v, rotulo: '#' + v, ref: { tipo: 'github-issue', id: v, vinculoId: vg.id, origem: vg.recurso.chave } }) },
      automacao: { ok: (v) => /^[A-Za-z0-9_.#:-]{1,100}$/.test(v), erro: 'Use a capability ou capability#cenário, sem espaços.', monta: (v) => ({ id: v, rotulo: v, ref: { tipo: 'automacao', id: v, origem: 'qa.project.json' } }) },
      evidencia: { ok: (v) => /^[A-Za-z0-9_-]{4,100}$/.test(v), erro: 'Informe o ID da evidência.', monta: (v) => ({ id: v, rotulo: tr('Evidência {v}', { v }), ref: { tipo: 'evidencia', id: v, origem: 'prumo' } }) }
    };
    async function itensDoTipo() { const t = tipo.value; if (t === 'jira') return []; if (!cache[t]) cache[t] = await carregadores[t](); return cache[t]; }
    async function desenharOpcoes() {
      const t = tipo.value; status.textContent = ''; filtro.placeholder = ehLivre() ? 'SMART-123' : manual[t] ? tr('Buscar ou digitar o ID') : tr('Buscar…'); opcoes.hidden = ehLivre(); filtro.setAttribute('aria-label', tr(ehLivre() ? 'Chave do ticket' : 'Buscar para vincular'));
      botao.disabled = false; if (ehLivre()) return;
      status.textContent = tr('Lendo…'); const todos = await itensDoTipo(); if (t !== tipo.value) return;
      const q = paraBusca(filtro.value).trim(); const achados = todos.filter((x) => !q || paraBusca(x.rotulo).includes(q)).slice(0, 50);
      opcoes.replaceChildren(...achados.map((x) => h('option', { value: x.id }, x.rotulo))); botao.disabled = !achados.length && !manual[t];
      status.textContent = !todos.length ? tr(manual[t] ? 'Nada na lista. Digite o ID e clique em Adicionar.' : 'Nada para vincular neste tipo.') : !achados.length ? tr(manual[t] ? 'Nenhum resultado para "{q}". Clique em Adicionar para usar como digitado.' : 'Nenhum resultado para "{q}".', { q: filtro.value }) : '';
    }
    function desenharChips() {
      chips.replaceChildren(...[...escolhidos.entries()].map(([k, x]) => h('li', { class: 'ds-vinculo' }, DS.origem(x.servico, x.rotulo), h('button', { type: 'button', class: 'ds-vinculo-remover', 'aria-label': tr('Remover vínculo {r}', { r: x.rotulo }), onclick: () => { escolhidos.delete(k); desenharChips(); (chips.querySelector('button') || tipo).focus(); } }, '×'))));
    }
    const servicoDe = { qase: 'qase', cenario: 'prumo', automacao: 'local', evidencia: 'local', jira: 'jira', defeito: 'qase', issue: 'github', local: 'prumo' };
    async function adicionar() {
      const t = tipo.value; let item;
      if (t === 'jira') {
        const chave = filtro.value.trim().toUpperCase(); if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(chave)) { status.textContent = tr('Informe uma chave como SMART-123.'); filtro.focus(); return; }
        const r = await api.servicoConsultar(e.id, 'jira', 'ticket', {}, chave); if (!r.ok) { status.textContent = tr('Ticket {k} não encontrado no Jira.', { k: chave }); filtro.focus(); return; }
        item = { id: chave, rotulo: chave, ref: { tipo: 'jira', id: chave, vinculoId: vj.id, origem: vj.recurso.chave } };
      } else {
        const lista = await itensDoTipo(); const digitado = filtro.value.trim().replace(/^#/, ''); const q = paraBusca(filtro.value).trim();
        const achados = lista.filter((x) => !q || paraBusca(x.rotulo).includes(q));
        const exato = lista.find((x) => digitado && x.id.toLowerCase() === digitado.toLowerCase());
        // Texto digitado que não é o ID de nenhum item da lista só cai no item selecionado se o tipo não aceitar digitação.
        item = exato || (digitado && manual[t] ? null : achados.length ? achados.find((x) => x.id === opcoes.value) : null);
        if (!item && manual[t] && digitado) {
          if (!manual[t].ok(digitado)) { status.textContent = tr(manual[t].erro); filtro.focus(); return; }
          if (manual[t].consulta) { const r = await api.servicoConsultar(e.id, 'qase', manual[t].consulta, {}, digitado); if (!r.ok) { status.textContent = tr('{t} {v} não encontrado no Qase.', { t: tr(t === 'qase' ? 'Caso' : 'Defeito'), v: digitado }); filtro.focus(); return; } }
          item = manual[t].monta(digitado);
        }
      }
      if (!item) { if (!filtro.value.trim()) status.textContent = tr('Escolha um item ou digite o identificador.'); return; }
      const k = item.ref.tipo + ':' + item.ref.id; if (escolhidos.has(k)) { status.textContent = tr('Este vínculo já foi adicionado.'); return; }
      if (escolhidos.size >= 20) { status.textContent = tr('No máximo 20 vínculos por ticket.'); return; }
      escolhidos.set(k, { ref: item.ref, rotulo: item.rotulo.length > 60 ? item.rotulo.slice(0, 59) + '…' : item.rotulo, servico: servicoDe[t] }); filtro.value = ''; desenharChips(); await desenharOpcoes(); status.textContent = tr('Vínculo adicionado.');
      // O rodapé do modal é fixo: rola até o chip novo para o retorno não nascer escondido atrás dele.
      chips.lastElementChild?.scrollIntoView({ block: 'center' });
    }
    const botao = DS.acao('Adicionar', adicionar, { id: 'tkn-vinculo-adicionar', compacto: true, icone: 'vinculo' });
    tipo.addEventListener('change', () => { filtro.value = ''; void desenharOpcoes(); }); filtro.addEventListener('input', () => { if (!ehLivre()) void desenharOpcoes(); });
    filtro.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); botao.click(); } });
    no.append(h('div', { class: 'ds-vinculos-linha' }, tipo, filtro, opcoes, botao), status, chips); void desenharOpcoes();
    return { no, itens: () => [...escolhidos.values()].map((x) => x.ref) };
  }
  /** Registra no mapa de vínculos cada vínculo escolhido para o item criado. Repetido conta como feito; devolve o primeiro erro ou null. */
  async function vincularExtras(e, item, refs) {
    const falhas = [];
    for (const para of refs) { const r = await api.espacoAssociar(e.id, { de: item, para, justificativa: tr('Vínculo declarado ao criar o ticket.') }); if (!r.ok && !/TRACE_DUPLICATE/.test(r.error || '')) falhas.push(para.tipo + ' ' + para.id + ' (' + textoErro(r.error) + ')'); }
    if (refs.length) await atualizarEspaco(e);
    return falhas.length ? falhas.join('; ') : null;
  }
  /** Novo ticket: o destino vem das conexões do projeto. Rascunho no Prumo (com Manual/Prumo ativo) ou publicação direta no Qase, Jira ou GitHub
   *  integrados; os que estão em Só ver aparecem indisponíveis, com o caminho para habilitar. A falha de origem liga o ticket à run, ao cenário e às evidências. */
  async function abrirNovoTicket(e, aoCriar) {
    const ferramentas = ferramentasDoTicket(e, await escritaDoProjeto(e)); const mem = memoriaDaTela('tickets', e.id);
    const opcoes = [...(e.manualAtivo !== false ? [{ servico: 'prumo', nome: 'Prumo', escrita: true }] : []), ...['qase', 'jira', 'github'].map((s) => ferramentas.find((x) => x.servico === s)).filter(Boolean)];
    const disponiveis = opcoes.filter((x) => x.escrita);
    const abrirProjetos = () => { DS.fecharModal(); void mostrar('projetos'); };
    if (!disponiveis.length) { DS.modal('Novo ticket', DS.estadoTela('bloqueado', 'Nenhum destino disponível', 'Ative Manual/Prumo ou habilite a escrita de Qase, Jira ou GitHub em Projetos.', [DS.acao('Abrir Projetos', abrirProjetos)]), { tamanho: 'md' }); return; }
    const textos = { prumo: ['Rascunho no Prumo', 'Fica neste computador', 'Salvar rascunho', 'Fica só neste computador.'], qase: ['', 'Publica um defeito', 'Publicar no Qase…'], jira: ['', 'Publica um ticket', 'Publicar no Jira…'], github: ['', 'Publica uma issue', 'Publicar no GitHub…'] };
    const nomeDe = (x) => (x.servico === 'prumo' ? tr(textos.prumo[0]) : x.nome + ' · ' + x.vinculo.recurso.chave);
    let atual = (disponiveis.find((x) => x.servico === mem.destino) || disponiveis[0]).servico;

    // Controles criados uma vez: trocar de destino só mostra ou esconde, e nada do que foi digitado se perde.
    const cls = selecaoClassificacao('tkn-classificacao', 'PRODUTO');
    const tipoGithub = h('select', { id: 'tkn-tipo-github' }, h('option', { value: 'bug' }, tr('Bug')), h('option', { value: 'enhancement' }, tr('Melhoria')));
    const tipoJira = h('select', { id: 'tkn-tipo-jira', disabled: true }, h('option', { value: '' }, tr('Carregando tipos…')));
    const res = h('input', { id: 'tkn-resumo', maxlength: 255, required: true, 'aria-required': 'true' });
    const desc = h('textarea', { id: 'tkn-descricao', rows: 6, maxlength: 8000 });
    const campoTexto = DS.campo('Descrição', desc, { inteiro: true }); const rotuloTexto = campoTexto.firstChild;
    const grupos = { prumo: h('div', { class: 'ds-grupo-destino' }, DS.campo('Classificação', cls)), jira: h('div', { class: 'ds-grupo-destino' }, DS.campo('Tipo de ticket', tipoJira)), github: h('div', { class: 'ds-grupo-destino' }, DS.campo('Tipo', tipoGithub)), qase: h('div', { class: 'ds-grupo-destino' }) };
    const obrigatoriosQase = h('div', { class: 'ds-grupo-destino' });
    let qase = null, metaJira = null, jiraPedido = false, melhoria = false;

    const escolhas = h('div', { class: 'ds-escolhas', role: 'radiogroup', 'aria-labelledby': 'tkn-destino-rotulo' }, opcoes.map((x) => {
      const radio = h('input', { type: 'radio', name: 'tkn-destino', id: 'tkn-destino-' + x.servico, value: x.servico, checked: x.servico === atual, disabled: !x.escrita });
      radio.addEventListener('change', () => { if (radio.checked) trocar(x.servico); });
      return h('div', { class: 'ds-escolha', 'data-indisponivel': x.escrita ? null : '' },
        h('label', { for: radio.id }, radio, DS.origem(x.servico, h('span', { class: 'ds-escolha-nome', title: nomeDe(x) }, nomeDe(x))),
          x.escrita ? h('span', { class: 'ds-sub' }, tr(textos[x.servico][1])) : h('span', { class: 'ds-nota-perm' }, DS.icone('cadeado'), h('span', {}, tr('Só ver neste projeto')))),
        x.escrita ? null : DS.link('Habilitar em Projetos', abrirProjetos, { rotulo: tr('Habilitar escrita do {s} em Projetos', { s: x.nome }) }));
    }));
    const campoDestino = opcoes.length > 1 ? h('div', { class: 'ds-campo inteiro' }, h('span', {}, h('span', { id: 'tkn-destino-rotulo' }, tr('Destino')), ' ', DS.info('Rascunho fica só neste computador e pode ser publicado depois. Qase, Jira e GitHub vêm das conexões deste projeto.', { rotulo: 'Sobre o destino' })), escolhas) : null;

    // Falha de origem: sem falha, escolhendo na lista, ou escolhida (com as evidências do caso).
    let falhas = null, escolhida = null, evidencias = null;
    const areaFalha = h('div', { class: 'inteiro', id: 'tkn-falha' });
    const extras = vinculosExtras(e); const vincularTudo = async (item) => { const erros = [escolhida ? await vincularFalha(e, item, escolhida) : null, await vincularExtras(e, item, extras.itens())].filter(Boolean); return erros.length ? erros.join('; ') : null; };
    const fsFalha = h('fieldset', {}, h('legend', {}, h('span', { id: 'tkn-falha-legenda' }, tr('Rastreabilidade')), ' ', DS.info('Liga o ticket à falha de origem (caso, run e evidências) e a casos, cenários, automações, evidências e outros tickets. Os vínculos só são gravados depois que o ticket existe.', { rotulo: 'Sobre a rastreabilidade' })), h('p', { class: 'ds-falha-secao' }, tr('Falha de origem')), areaFalha, h('p', { class: 'ds-falha-secao' }, tr('Outros vínculos')), extras.no);
    const anuncio = h('span', { class: 'visually-hidden', role: 'status' });
    const citacao = () => {
      if (!escolhida) return '';
      const c = escolhida.caso; const ev = (evidencias?.arquivos || []).map((a) => a.nome);
      return tr('Falha de origem: caso #{id} "{t}", run "{r}"{a}, FAIL em {q}, {x}.', { id: c.casoId, t: c.titulo, r: escolhida.run.titulo, a: escolhida.run.ambiente ? ' (' + escolhida.run.ambiente + ')' : '', q: hora(c.resultado.em), x: execucaoDaFalha(escolhida) }) + (ev.length ? ' ' + tr('Evidências: {n}.', { n: ev.join(', ') }) : '');
    };
    const linhaFalha = (f, acoes) => h('div', { class: 'ds-falha' }, h('div', {}, h('div', { class: 'ds-falha-titulo', title: f.caso.titulo }, h('span', { class: 'ds-tag' }, '#' + f.caso.casoId), ' ', f.caso.titulo), h('div', { class: 'ds-sub' }, detalheDaFalha(f))), acoes);
    async function carregarFalhas() { falhas = null; desenharFalha(); falhas = await falhasDasRuns(e); desenharFalha(); }
    function desenharFalha() {
      if (!falhas) return areaFalha.replaceChildren(h('p', { class: 'suave' }, tr('Lendo runs…')));
      if (falhas.erro) return areaFalha.replaceChildren(h('p', { class: 'suave' }, tr('Não foi possível ler as runs locais.'), ' ', DS.link('Tentar de novo', () => void carregarFalhas(), { seta: false })));
      if (!falhas.itens.length) return areaFalha.replaceChildren(h('p', { class: 'suave' }, tr('Nenhum caso falhou nas runs locais.')));
      if (!escolhida) return areaFalha.replaceChildren(h('div', { class: 'ds-falha' }, h('span', { class: 'suave' }, tr('{n} falha(s) nas runs locais', { n: falhas.itens.length })), DS.acao('Escolher falha', abrirLista, { id: 'tkn-escolher-falha', compacto: true, icone: 'vinculo' })));
      const f = escolhida; const comentario = String(f.caso.resultado?.comentario || '').trim();
      const ev = evidencias === null ? h('p', { class: 'ds-sub' }, tr('Lendo evidências…'))
        : evidencias.erro ? h('p', { class: 'ds-sub' }, tr('Não foi possível ler as evidências.'))
        : evidencias.pastaVinculada === false ? h('p', { class: 'ds-sub' }, tr('Vincule a pasta do projeto para ver as evidências.'))
        : !evidencias.arquivos.length ? h('p', { class: 'ds-sub' }, tr('Sem evidências neste caso.'))
        : h('ul', { class: 'ds-lista', 'aria-labelledby': 'tkn-evidencias-titulo' }, evidencias.arquivos.map((a) => h('li', {}, a.nome, h('span', { class: 'ds-sub' }, (a.origem === 'manual' ? tr('Manual') : tr('Rodada')) + (a.tamanho ? ' · ' + bytes(a.tamanho) : '')))));
      areaFalha.replaceChildren(
        linhaFalha(f, h('div', { class: 'ds-chips' }, DS.link('Trocar', abrirLista, { id: 'tkn-trocar-falha', seta: false, rotulo: tr('Trocar falha de origem') }), DS.link('Remover', () => { escolhida = null; evidencias = null; desenharFalha(); aplicar(); anuncio.textContent = tr('Falha removida.'); document.getElementById('tkn-escolher-falha')?.focus(); }, { seta: false, rotulo: tr('Remover falha de origem') }))),
        comentario ? h('p', { class: 'ds-sub' }, comentario.length > 160 ? comentario.slice(0, 159) + '…' : comentario) : null,
        h('p', { class: 'ds-falha-secao', id: 'tkn-evidencias-titulo' }, tr('Evidências ({n})', { n: evidencias?.arquivos?.length ?? 0 }), ' ', h('span', { class: 'ds-sub' }, tr(atual === 'prumo' ? 'Ficam ligadas ao rascunho, neste computador.' : 'Citadas no texto.'))), ev,
        atual === 'prumo' ? null : DS.recolher('Ver texto incluído', DS.texto(citacao())));
    }
    function abrirLista() {
      const busca = falhas.itens.length > 6 ? DS.busca({ id: 'tkn-falha-busca', placeholder: 'Buscar por caso, run ou ambiente' }) : null;
      const contador = h('p', { class: 'ds-sub', role: 'status', id: 'tkn-falhas-contador' });
      const lista = h('ul', { class: 'ds-falhas', role: 'listbox', id: 'tkn-falhas', 'aria-labelledby': 'tkn-falha-legenda', 'aria-describedby': 'tkn-falhas-contador' });
      const fechar = () => { desenharFalha(); (document.getElementById(escolhida ? 'tkn-trocar-falha' : 'tkn-escolher-falha'))?.focus(); };
      const itens = () => [...lista.querySelectorAll('[role=option]')];
      const mover = (alvo) => { for (const x of itens()) x.tabIndex = x === alvo ? 0 : -1; alvo?.focus(); };
      const filtrar = () => {
        const q = paraBusca(busca?.input.value || '').trim();
        const achadas = falhas.itens.filter((f) => !q || paraBusca(['#' + f.caso.casoId, f.caso.titulo, f.run.titulo, f.run.ambiente].join(' ')).includes(q));
        contador.textContent = !achadas.length ? tr('Nenhuma falha para "{q}".', { q: busca?.input.value || '' }) : achadas.length > 50 ? tr('Mostrando 50 de {t}. Refine a busca.', { t: achadas.length }) : tr('{n} de {t} falhas', { n: achadas.length, t: falhas.itens.length });
        lista.replaceChildren(...achadas.slice(0, 50).map((f, i) => {
          const marcada = escolhida?.id === f.id;
          const li = linhaFalha(f, h('div', { class: 'ds-chips' }, selo('FAIL')));
          Object.assign(li, { tabIndex: marcada || (!escolhida && i === 0) ? 0 : -1, id: 'tkn-falha-' + f.id }); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(marcada));
          li.addEventListener('click', () => void escolher(f));
          return h('li', { role: 'none' }, li);
        }));
        const primeiro = itens()[0]; if (primeiro && !itens().some((x) => x.tabIndex === 0)) primeiro.tabIndex = 0;
      };
      lista.addEventListener('keydown', (ev) => {
        const todos = itens(); const i = todos.indexOf(document.activeElement);
        if (ev.key === 'ArrowDown') { ev.preventDefault(); mover(todos[Math.min(i + 1, todos.length - 1)]); }
        else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (i <= 0 && busca) busca.input.focus(); else mover(todos[Math.max(i - 1, 0)]); }
        else if (ev.key === 'Home') { ev.preventDefault(); mover(todos[0]); }
        else if (ev.key === 'End') { ev.preventDefault(); mover(todos[todos.length - 1]); }
        else if ((ev.key === 'Enter' || ev.key === ' ') && i >= 0) { ev.preventDefault(); todos[i].click(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fechar(); }
      });
      busca?.input.addEventListener('input', filtrar);
      busca?.input.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowDown') { ev.preventDefault(); mover(itens()[0]); }
        else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (busca.input.value) { busca.input.value = ''; filtrar(); } else fechar(); }
      });
      areaFalha.replaceChildren(busca ? busca.no : null, contador, lista);
      filtrar(); (busca ? busca.input : itens().find((x) => x.tabIndex === 0))?.focus();
    }
    async function escolher(f) {
      escolhida = f; evidencias = null;
      if (!res.value.trim()) res.value = tr('Falha: {t}', { t: f.caso.titulo }).slice(0, 255);
      const comentario = String(f.caso.resultado?.comentario || '').trim(); if (!desc.value.trim() && comentario) desc.value = comentario.slice(0, 8000);
      desenharFalha(); aplicar(); anuncio.textContent = tr('Falha ligada: caso #{id}.', { id: f.caso.casoId }); document.getElementById('tkn-trocar-falha')?.focus();
      const r = await api.runEvidencias(f.run.id, f.caso.casoId); if (escolhida !== f) return;
      evidencias = r.ok ? { pastaVinculada: r.data.pastaVinculada !== false, arquivos: Array.isArray(r.data.arquivos) ? r.data.arquivos : [] } : { erro: r.error, arquivos: [] };
      const foco = document.activeElement?.id; desenharFalha(); if (foco) document.getElementById(foco)?.focus();
    }

    // Destino: campos próprios, rótulo do texto, subtítulo, nota e botão. Bug ou melhoria acompanha a troca.
    const subtitulo = h('span', { class: 'ds-chips' }); const nota = h('span', { class: 'ds-form-msg' }); const saida = h('div', { id: 'tkn-saida', 'aria-live': 'polite' });
    let fecharAoClicar = false;
    const principal = DS.acao(textos[atual][2], async () => { if (fecharAoClicar) { DS.fecharModal(); aoCriar(); return; } await enviar(); }, { id: 'tkn-criar', primaria: true });
    const escolherTipoJira = () => { if (!metaJira?.tipos.length) return; const t = metaJira.tipos.find((x) => (melhoria ? /melhoria|improvement|story|hist/i : /bug|defeito/i).test(x.nome)) || metaJira.tipos[0]; tipoJira.value = t.id; };
    async function carregarJira() {
      metaJira = await tiposJira(e);
      tipoJira.replaceChildren(...metaJira.tipos.map((t) => h('option', { value: t.id }, t.nome))); tipoJira.disabled = !metaJira.tipos.length; escolherTipoJira();
      if (!metaJira.tipos.length) grupos.jira.append(DS.alerta(tr('Tipos de ticket indisponíveis: {e}', { e: textoErro(metaJira.erro || '') }), 'falha'));
      aplicar();
    }
    function trocar(s) {
      melhoria = atual === 'prumo' ? cls.value === 'MELHORIA' : atual === 'github' ? tipoGithub.value === 'enhancement' : atual === 'jira' ? /melhoria|improvement|story|hist/i.test(tipoJira.selectedOptions[0]?.textContent || '') : melhoria;
      atual = s;
      if (s === 'github') tipoGithub.value = melhoria ? 'enhancement' : 'bug';
      if (s === 'prumo') cls.value = melhoria ? 'MELHORIA' : cls.value === 'MELHORIA' ? 'PRODUTO' : cls.value;
      if (s === 'jira') escolherTipoJira();
      aplicar(); desenharFalha();
    }
    function aplicar() {
      if (atual === 'qase' && !qase) { qase = camposDoDefeitoQase(e, 'tkn'); qase.caixa.classList.add('inteiro'); grupos.qase.append(DS.campo('Severidade', qase.severidade), DS.campo('Milestone', qase.marco)); obrigatoriosQase.append(qase.caixa); }
      if (atual === 'jira' && !jiraPedido) { jiraPedido = true; void carregarJira(); }
      for (const [s, g] of Object.entries(grupos)) g.hidden = s !== atual;
      obrigatoriosQase.hidden = atual !== 'qase';
      rotuloTexto.textContent = tr(atual === 'qase' ? 'Resultado observado *' : 'Descrição');
      desc.toggleAttribute('required', atual === 'qase'); desc.setAttribute('aria-required', String(atual === 'qase'));
      if (atual !== 'qase') marcarErro(desc, '');
      const x = opcoes.find((o) => o.servico === atual);
      subtitulo.replaceChildren(DS.chip(e.nome), DS.origem(atual, nomeDe(x)), escolhida ? DS.chip(tr('Caso #{id}', { id: escolhida.caso.casoId }), 'falha') : null);
      nota.textContent = tr(atual === 'prumo' ? textos.prumo[3] : 'Nada sai sem a sua confirmação.');
      if (!fecharAoClicar) principal.textContent = tr(textos[atual][2]);
      principal.disabled = atual === 'jira' && !metaJira?.tipos.length;
    }
    const concluir = (erro, mensagem, r) => {
      if (erro) { saida.replaceChildren(r ? painelResultado(r) : null, DS.alerta(tr('Criado, mas estes vínculos não foram registrados: {e}', { e: erro }), 'falha')); saida.scrollIntoView({ block: 'nearest' }); fecharAoClicar = true; principal.textContent = tr('Fechar'); principal.disabled = false; return; }
      mem.destino = atual; avisar(mensagem); DS.fecharModal(); aoCriar();
    };
    async function enviar() {
      saida.replaceChildren();
      if (!minimo3(res, 'Resumo') || (atual === 'qase' && !minimo3(desc, 'Resultado observado'))) return;
      if (atual === 'prumo') {
        const dados = { classificacao: cls.value, resumo: res.value.trim(), descricao: desc.value, rotulos: ['prumo-qa'] };
        const r = await api.propostaCriar(e.id, 'bug', dados, '', '', escolhida ? { runLocalId: escolhida.run.id, casoId: escolhida.caso.casoId } : undefined);
        if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; }
        concluir(await vincularTudo({ tipo: 'ticket-local', id: r.data.id, origem: 'prumo' }), escolhida ? tr('Rascunho salvo e ligado ao caso #{id}.', { id: escolhida.caso.casoId }) : tr('Rascunho salvo no Prumo.'));
        return;
      }
      const texto = desc.value.trim() + (escolhida ? '\n\n' + citacao() : '');
      let operacao, p;
      if (atual === 'qase') {
        const extras = qase.ler(saida); if (!extras) return;
        operacao = 'qase.criar_defeito'; p = { titulo: res.value.trim(), resultadoAtual: texto.slice(0, 8000), ...extras };
      } else if (atual === 'github') {
        operacao = 'github.criar_issue'; p = { titulo: res.value.trim(), corpo: texto.slice(0, 60000), rotulos: [tipoGithub.value, 'prumo-qa'] };
      } else {
        if (!tipoJira.value) return;
        operacao = 'jira.criar_ticket'; p = { tipoId: tipoJira.value, resumo: res.value.trim(), descricao: texto.slice(0, 8000), rotulos: ['prumo-qa'] };
      }
      const r = await executarOperacao(e, operacao, p);
      if (!r) { saida.replaceChildren(h('p', { class: 'suave', role: 'status' }, tr('Nada foi enviado.'))); principal.focus(); return; }
      if (r.estado !== 'CONFIRMADA') { saida.replaceChildren(painelResultado(r)); return; }
      const nome = { qase: 'Qase', jira: 'Jira', github: 'GitHub' }[atual];
      concluir(await vincularTudo(referenciaDoCriado(e, atual, r)), tr('Publicado no {s}: {k}.', { s: nome, k: r.remoto?.chave || '' }), r);
    }

    for (const c of [res, desc]) c.addEventListener('input', () => { if (c.hasAttribute('aria-invalid')) minimo3(c, c === res ? 'Resumo' : 'Resultado observado'); });
    aplicar(); void carregarFalhas();
    DS.modal('Novo ticket', [
      h('form', { class: 'ds-form', id: 'tkn-form', onsubmit: (ev) => ev.preventDefault() }, campoDestino, grupos.prumo, grupos.qase, grupos.jira, grupos.github, DS.campo('Resumo *', res, { inteiro: true }), campoTexto, obrigatoriosQase, fsFalha),
      saida, anuncio, DS.rodape(nota, DS.acao('Cancelar', () => DS.fecharModal(), { id: 'tkn-cancelar' }), principal)], { tamanho: 'md', subtitulo: [subtitulo] });
    res.focus();
  }
  /** Severidade (opções reais do Qase), milestone ativo e campos obrigatórios de defeito: os mesmos ao criar direto e ao publicar um rascunho. */
  function camposDoDefeitoQase(e, prefixo) {
    const severidade = h('select', { id: prefixo + '-severidade-qase' }, [1, 2, 3, 4, 5].map((n) => h('option', { value: String(n), selected: n === 3 }, String(n))));
    // Opções reais do campo de sistema "severity" do Qase (ID enviado no POST, nome mostrado); sem leitura, ficam os números.
    void api.servicoConsultar(e.id, 'qase', 'campos-sistema').then((r) => {
      const campo = r.ok ? (r.data.dados || []).find((c) => String(c.slug).toLowerCase() === 'severity') : null;
      const opcoes = (campo?.options || []).filter((o) => Number(o.id) >= 1);
      if (!opcoes.length) return;
      const padrao = opcoes.find((o) => o.is_default) || opcoes.find((o) => String(o.slug).toLowerCase() === 'normal') || opcoes[0];
      severidade.replaceChildren(...opcoes.map((o) => h('option', { value: String(o.id), selected: o === padrao }, o.title || o.slug || String(o.id))));
    });
    // Milestone (só os ativos) e campos personalizados obrigatórios do Qase para defeitos; a lista vem do próprio Qase.
    const marco = h('select', { id: prefixo + '-marco-qase' }, h('option', { value: '' }, tr('Sem milestone')));
    const obrigatorios = []; const caixa = h('div', { id: prefixo + '-campos-qase' });
    void api.servicoConsultar(e.id, 'qase', 'marcos', { offset: 0, limite: 100 }).then((r) => { if (r.ok) for (const m of (r.data.dados || []).filter((m) => m.estado !== 'completed')) marco.append(h('option', { value: String(m.id) }, m.titulo)); });
    void api.servicoConsultar(e.id, 'qase', 'campos-personalizados', { offset: 0, limite: 100 }, undefined, { tipo: 'defect' }).then((r) => {
      if (!r.ok) { caixa.replaceChildren(DS.alerta(tr('Não foi possível ler os campos personalizados do Qase: {e}', { e: textoErro(r.error) }), 'aviso')); return; }
      for (const c of (r.data.dados || []).filter((c) => c.obrigatorio)) {
        const entrada = Array.isArray(c.opcoes) && c.opcoes.length ? h('select', { 'data-campo-qase': String(c.id) }, h('option', { value: '' }, tr('Escolha…')), c.opcoes.map((o) => h('option', { value: o.id, selected: c.padrao != null && String(c.padrao) === String(o.id) }, o.titulo)))
          : h('input', { 'data-campo-qase': String(c.id), maxlength: 2000, placeholder: c.dica || '', value: c.padrao || '' });
        obrigatorios.push({ id: String(c.id), titulo: c.titulo, entrada });
        caixa.append(DS.campo(c.titulo + ' *', entrada));
      }
    });
    /** Opções prontas para o Qase, ou null depois de apontar o primeiro campo obrigatório vazio. */
    const ler = (saida) => {
      const vazio = obrigatorios.find((c) => !c.entrada.value.trim());
      if (vazio) { saida.replaceChildren(DS.alerta(tr('Preencha o campo obrigatório do Qase: {c}', { c: vazio.titulo }), 'aviso')); vazio.entrada.focus(); return null; }
      return { severidade: Number(severidade.value), ...(marco.value ? { marcoId: Number(marco.value) } : {}), campos: Object.fromEntries(obrigatorios.map((c) => [c.id, c.entrada.value.trim()])) };
    };
    return { severidade, marco, caixa, ler };
  }
  /** Comentários do ticket local: ficam neste computador, com o autor real, e não publicam nada em serviço nenhum. */
  function blocoComentariosLocal(p, saida) {
    const lista = h('ul', { class: 'ds-lista', id: 'tkl-comentarios' });
    const vazio = h('p', { class: 'suave', id: 'tkl-comentarios-vazio' }, tr('Nenhum comentário ainda.'));
    const caixa = h('textarea', { id: 'tkl-comentario-texto', rows: 3, maxlength: 2000, placeholder: tr('Escreva um comentário local'), 'aria-label': tr('Comentário local') });
    const semEscrita = !!window.PrumoConta?.soVer?.('testes');
    if (semEscrita) caixa.disabled = true;
    function desenhar(itens) {
      const todos = Array.isArray(itens) ? itens : [];
      lista.replaceChildren(...todos.map((c) => h('li', { class: 'ds-comentario' },
        h('span', { class: 'ds-avatar', 'aria-hidden': 'true' }, DS.iniciais(c.por)),
        h('div', {}, h('strong', {}, String(c.por || 'Pessoa')), h('span', { class: 'ds-sub' }, hora(c.em)), DS.texto(String(c.texto))))));
      lista.hidden = !todos.length; vazio.hidden = !!todos.length;
    }
    desenhar(p.comentarios);
    const enviar = DS.acao('Comentar aqui', async () => {
      const texto = String(caixa.value || '').trim();
      if (!texto) { saida.replaceChildren(DS.alerta(tr('Escreva o comentário antes de registrar.'), 'aviso')); caixa.focus?.(); return; }
      const r = await api.propostaComentar(p.id, texto);
      if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; }
      caixa.value = ''; desenhar(r.data?.comentarios || []);
      saida.replaceChildren(DS.alerta(tr('Comentário guardado neste computador; nada foi publicado.'), 'ok'));
    }, { id: 'tkl-comentar', icone: 'mensagem', desabilitado: semEscrita });
    return DS.bloco('Comentários do ticket local', lista, vazio, h('div', { class: 'ds-campo ds-mt' }, caixa),
      h('p', { class: 'suave' }, semEscrita ? tr('Seu papel permite somente visualizar Testes: os comentários ficam bloqueados aqui.') : tr('Ficam só neste computador. Comentar aqui não publica nada no Jira, no Qase nem no GitHub.')),
      h('div', { class: 'ds-cab-acoes' }, enviar));
  }

  async function abrirLocal(e, p, aoMudar) {
    const vj = vinc(e, 'jira'), vq = vinc(e, 'qase'), vg = vinc(e, 'github'); const perm = await escritaDoProjeto(e);
    // Mesma regra de permissão do comentário local (semEscrita em blocoComentariosLocal): sem ela, a coluna de
    // ações (classificação, destino, descartar) ficava sempre visível, mesmo para quem só pode consultar Testes.
    const aberta = (p.estado === 'RASCUNHO' || p.estado === 'REVISADA') && !window.PrumoConta?.soVer?.('testes');
    const chave = h('input', { id: 'tkl-chave', maxlength: 40, placeholder: 'SMART-123', 'aria-label': tr('Ticket existente') }); const cls = selecaoClassificacao('tkl-nova-classificacao', p.dados.classificacao); const saida = h('div', { id: 'tkl-detalhe-saida', 'aria-live': 'polite' });
    const fecharEMudar = () => { DS.fecharModal(); aoMudar(); };
    const destinosExternos = [];
    if (vj && perm.jira) destinosExternos.push(['jira', 'Publicar ticket no Jira · ' + vj.recurso.chave]);
    if (vq && perm.qase && p.dados.classificacao !== 'MELHORIA') destinosExternos.push(['qase', 'Publicar em Defeitos Qase · ' + vq.recurso.chave]);
    if (vg && perm.github) destinosExternos.push(['github', 'Publicar em GitHub Issues · ' + vg.recurso.chave]);
    const caixasDestino = destinosExternos.map(([valor, rotulo], indice) => {
      const entrada = h('input', { type: 'checkbox', id: 'tkl-destino-' + valor, value: valor, checked: indice === 0 });
      return { valor, entrada, campo: DS.campo(rotulo, entrada) };
    });
    const destinosMarcados = () => caixasDestino.filter((x) => x.entrada.checked).map((x) => x.valor);
    const destino = h('div', { id: 'tkl-destinos', class: 'ds-form-grid', 'data-selecao-destinos': 'multipla' }, ...caixasDestino.map((x) => x.campo));
    const qase = vq ? camposDoDefeitoQase(e, 'tkl') : null;
    const campoSeveridade = h('div', { id: 'tkl-campo-severidade' });
    const avisoDestino = h('p', { class:'suave', id:'tkl-ajuda-destino' });
    const atualizarDestino = () => {
      const marcados = destinosMarcados();
      campoSeveridade.replaceChildren(...(marcados.includes('qase') ? [DS.campo('Severidade no Qase', qase.severidade), DS.campo('Milestone no Qase', qase.marco), qase.caixa] : []));
      avisoDestino.textContent = marcados.length ? tr('Os destinos marcados serão publicados com uma única confirmação. Se um falhar, os demais sucessos serão mantidos.')
        : tr('Nenhum destino externo marcado: o ticket permanecerá somente como rascunho local.');
    };
    for (const x of caixasDestino) x.entrada.addEventListener('change', atualizarDestino);
    atualizarDestino();
    const publicar = async () => {
      const marcados = destinosMarcados();
      if (!marcados.length) { avisar(tr('Rascunho mantido localmente. Nenhuma publicação externa foi feita.')); fecharEMudar(); return; }
      let tipoId;
      if (marcados.includes('jira') && !p.dados.tipoId) {
        const m = await tiposJira(e); const preferido = p.dados.classificacao === 'MELHORIA' ? m.tipos.find((t) => /melhoria|improvement|story|hist/i.test(t.nome)) : m.tipos.find((t) => /bug|defeito/i.test(t.nome));
        tipoId = (preferido || m.tipos[0])?.id;
      }
      const opQase = marcados.includes('qase') ? qase.ler(saida) : null; if (marcados.includes('qase') && !opQase) return;
      const r = await api.propostaPublicar(p.id, tipoId, marcados[0], opQase?.severidade, opQase?.marcoId, opQase && Object.keys(opQase.campos).length ? opQase.campos : undefined, marcados);
      if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; } if (r.data.canceled) return;
      const resultados = r.data.destinos || []; const falhas = resultados.filter((x) => x.estado !== 'CONFIRMADA');
      if (!falhas.length) { avisar(tr('Publicado em ' + marcados.join(', ') + '.')); fecharEMudar(); }
      else saida.replaceChildren(DS.alerta(tr('Publicação parcial: {n} destino(s) falharam. Os sucessos foram mantidos; revise o rascunho para tentar novamente.', { n: falhas.length }), 'aviso'));
    };
    DS.modal(p.titulo, h('div', { class: 'ds-detalhe' }, h('section', { class: 'ds-detalhe-main', id: 'tkl-painel', 'data-local': p.id },
      DS.bloco('Descrição', DS.texto(p.dados.descricao, 'Sem descrição.')),
      p.falhaDeOrigem ? DS.bloco('Falha de origem', h('p', {}, tr('Caso {c} da run local {r}.', { c: p.falhaDeOrigem.casoId, r: p.falhaDeOrigem.runLocalId.slice(0, 8) }))) : null,
      blocoRelacoes(estado.espaco || e, ['ticket-local'], p.id),
      blocoComentariosLocal(p, saida),
      p.remoto?.chave ? DS.bloco(p.estado === 'VINCULADA' ? 'Ticket vinculado' : 'Ticket publicado', h('p', {}, p.remoto.chave, p.remoto.url ? ' · ' + p.remoto.url : '')) : null,
      aberta ? DS.bloco('Vincular a um ticket que já existe', [h('p', { class: 'suave' }, tr('Informe a chave do ticket. O Prumo guarda o vínculo, sem consultar nem alterar o Jira.')), h('div', { class: 'ds-cab-acoes' }, chave, DS.acao('Vincular', async () => { const r = await api.propostaVincular(p.id, chave.value); if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; } avisar(tr('Ticket local vinculado a {k}.', { k: r.data.remoto.chave })); await atualizarEspaco(e); fecharEMudar(); }, { id: 'tkl-vincular', primaria: true }))]) : null, saida),
      h('aside', {}, DS.meta([['Origem', DS.origem('prumo', 'Prumo · neste computador')], ['Como nasceu', origemDoLocal(p)], ['Classificação', rotuloClassificacao(p.dados.classificacao)], ['Estado', p.estado === 'VINCULADA' ? tr('Vinculada') : p.estado === 'PUBLICADA' ? tr('Publicada') : tr('Local, sem integração')], ['Criado', hora(p.criadaEm)], ['Aberto por', p.criadaPor || null], ['Revisado por', p.revisao?.por || null]]),
        aberta ? h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Ações')), DS.campo('Classificação', cls),
          DS.acao('Salvar classificação', async () => { const r = await api.propostaEditar(p.id, { ...p.dados, classificacao: cls.value }); if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; } avisar(tr('Classificação atualizada.')); fecharEMudar(); }, { id: 'tkl-classificar' }),
          DS.campo('Destinos da publicação', destino), campoSeveridade, avisoDestino,
          DS.acao('Confirmar destino…', publicar, { id: 'tkl-publicar', primaria: true }),
          DS.acao('Descartar', async () => { const r = await api.propostaDescartar(p.id); if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; } fecharEMudar(); }, { id: 'tkl-descartar' })) : null)),
    { tamanho: 'lg', subtitulo: [DS.origem('prumo'), DS.chip(origemDoLocal(p)), DS.chip(rotuloClassificacao(p.dados.classificacao))] });
  }

  async function abrirTicketLocalPorId(e, id) {
    const r = await api.propostas(e.id); if (!r.ok) { avisar(textoErro(r.error), true); return; }
    const p = r.data.find(x => x.id === id && x.tipo === 'bug' && x.estado !== 'DESCARTADA');
    if (!p) { avisar(tr('Ticket local não encontrado neste projeto.'), true); return; }
    abrirLocal(e, p, () => void mostrar('tickets'));
  }
  async function automacoesDoTicket(e, chave) {
    if (window.PrumoConta?.soVer('testes')) return null;
    const vj = vinc(e, 'jira');
    const a = await api.espacoAutomacoes(e.id);
    if (!a.ok) return DS.bloco('Automação do ticket', DS.alerta(textoErro(a.error), 'falha'));
    const ligadas = e.relacoes.filter(r => r.de.tipo === 'jira' && r.de.id === chave && r.de.vinculoId === vj.id && r.para.tipo === 'automacao').map(r => r.para.id);
    const caps = a.data.capacidades.filter(c => !ligadas.includes(c));
    if (!caps.length) return DS.bloco('Automação do ticket', h('p', { class: 'suave' }, tr(a.data.capacidades.length ? 'Todas as automações declaradas já estão vinculadas.' : 'Nenhuma automação declarada no projeto. Vincule uma pasta de automação em Testes.')));
    const cap = h('select', { id: 'tk-automacao' }, caps.map(c => h('option', { value: c }, c)));
    const saida = h('div', { id: 'tk-automacao-saida', role: 'status' });
    const salvar = DS.acao('Vincular automação', async () => {
      salvar.disabled = true;
      try {
        const r = await api.espacoAssociar(e.id, { de: { tipo: 'jira', id: chave, vinculoId: vj.id, origem: vj.recurso.chave }, para: { tipo: 'automacao', id: cap.value, origem: 'qa.project.json' }, justificativa: 'Automação de validação vinculada ao ticket no Prumo.' });
        if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; }
        const atualizado = await atualizarEspaco(e);
        await abrirTicket(atualizado, chave);
      } finally { salvar.disabled = false; }
    }, { id: 'tk-automacao-vincular' });
    return DS.bloco('Automação do ticket', DS.campo('Automação declarada', cap), salvar, saida, h('p', { class: 'suave' }, tr('O vínculo é local. Executar e mudar o status no Jira continuam exigindo as autorizações da rotina.')));
  }
  /** Rascunho de comentário: só neste computador, por projeto e ticket, até a pessoa decidir publicar. */
  const chaveRascunho = (espacoId, ticket) => 'prumo-rascunho-comentario:' + espacoId + ':' + ticket;
  function lerRascunho(espacoId, ticket) { try { return localStorage.getItem(chaveRascunho(espacoId, ticket)) || ''; } catch { return ''; } }
  function gravarRascunho(espacoId, ticket, texto) {
    try {
      if (texto) localStorage.setItem(chaveRascunho(espacoId, ticket), texto); else localStorage.removeItem(chaveRascunho(espacoId, ticket));
      return true;
    } catch { avisar(tr('Não foi possível guardar o rascunho neste computador.'), true); return false; }
  }

  /** Comentários ao vivo no detalhe: refaz a consulta enquanto o painel está na tela e para quando ele sai (modal fechado ou outro ticket). */
  function aoVivoComentarios(painel, consultar, aplicar, intervalo = 15000) {
    let timer = setInterval(async () => {
      if (!painel.isConnected) { clearInterval(timer); timer = null; return; }
      if (typeof document !== 'undefined' && document.hidden) return;
      const r = await consultar().catch(() => null);
      if (!painel.isConnected) { clearInterval(timer); timer = null; return; }
      if (r?.ok) aplicar(r.data.dados, '');
      else if (r) aplicar([], textoErro(r.error));
    }, intervalo);
  }

  async function abrirTicket(e, chave) {
    e = estado.espaco?.id === e.id ? estado.espaco : e;
    const vj = vinc(e, 'jira'); if (!vj) { avisar(tr('Jira não vinculado a este projeto.'), true); return; }
    const carregando = DS.modal(chave, DS.carregando('Consultando o Jira…'), { tamanho: 'lg' });
    const consulta = (op, p = {}) => api.servicoConsultar(e.id, 'jira', op, p, chave);
    const [t, com, hist, anexos, trans, perm, automacoes] = await Promise.all([consulta('ticket'), consulta('comentarios', { limite: 50 }), consulta('historico', { limite: 30 }), consulta('anexos'), consulta('transicoes'), escritaDoProjeto(e), automacoesDoTicket(e, chave)]);
    if (carregando && !carregando.isConnected) return;
    if (!t.ok) { const erro = textoErro(t.error); avisar(erro, true); DS.modal(chave, DS.estadoTela('erro', 'Não foi possível abrir o ticket', erro), { tamanho: 'md' }); return; }
    const d = t.data.dados, x = d.fields || {}; const esc = !!perm.jira; const resultados = h('div', { id: 'tk-resultados' });
    const criterio = vj.campoAceite ? textoExterno(x[vj.campoAceite]) : null;
    const nativos = [...(x.subtasks || []).map((s) => ['Subtarefa', s.key]), x.parent ? ['Pai', x.parent.key] : null, ...(x.issuelinks || []).map((l) => [l.type?.name || 'Vínculo', l.inwardIssue?.key || l.outwardIssue?.key])].filter((p) => p && p[1]);
    const comentarios = com.ok ? com.data.dados : [];
    // O bloco de comentários é vivo: um nó próprio, atualizado pelo poll, sem fechar o modal nem perder a digitação.
    const listaComentarios = h('div', { id: 'tk-comentarios' });
    const tituloComentarios = h('h3', { class: 'ds-h' }, tr('Comentários ({n})', { n: comentarios.length }));
    const blocoComentarios = h('div', { class: 'ds-bloco' }, tituloComentarios, listaComentarios);
    function desenharComentarios(itens, erro) {
      const lista = Array.isArray(itens) ? itens : [];
      tituloComentarios.textContent = tr('Comentários ({n})', { n: lista.length });
      listaComentarios.replaceChildren(lista.length
        ? h('ul', { class: 'ds-lista' }, lista.map((c) => h('li', { class: 'ds-comentario' }, h('span', { class: 'ds-avatar', 'aria-hidden': 'true' }, DS.iniciais(c.author?.displayName)), h('div', {}, h('strong', {}, c.author?.displayName || tr('Autor não informado')), c.updated || c.created ? h('span', { class: 'ds-sub' }, hora(c.updated || c.created)) : null, DS.texto(textoExterno(c.body))))))
        : h('p', { class: 'suave' }, erro ? tr('Comentários indisponíveis: {e}', { e: erro }) : tr('Nenhum comentário.')));
    }
    desenharComentarios(comentarios, com.ok ? '' : textoErro(com.error));
    const caixaTexto = h('textarea', { id: 'tk-comentario', rows: 3, maxlength: 4000, disabled: !esc, placeholder: tr(esc ? 'Escreva um comentário' : 'Escrita no Jira desligada') });
    // Rascunho local: o texto volta quando a pessoa reabre o ticket e só sai do computador quando ela publica.
    const avisoRascunho = h('p', { class: 'suave', id: 'tk-rascunho-aviso', role: 'status' });
    const rascunhoGuardado = lerRascunho(e.id, chave);
    if (rascunhoGuardado) caixaTexto.value = rascunhoGuardado;
    function pintarAvisoDeRascunho() {
      avisoRascunho.replaceChildren(caixaTexto.value.trim() && esc
        ? h('span', {}, tr('Rascunho guardado só neste computador — nada foi publicado no Jira.'), ' ', DS.link('Descartar rascunho', () => { caixaTexto.value = ''; gravarRascunho(e.id, chave, ''); pintarAvisoDeRascunho(); }, { id: 'tk-rascunho-descartar' }))
        : '');
    }
    caixaTexto.addEventListener?.('input', pintarAvisoDeRascunho);
    pintarAvisoDeRascunho();
    const trSel = h('select', { id: 'tk-transicao', 'aria-label': tr('Transição'), disabled: !esc || !(trans.ok && trans.data.dados.length) }, (trans.ok ? trans.data.dados : []).map((z) => h('option', { value: z.id }, z.nome + (z.para ? ' → ' + z.para : ''))));
    const main = h('section', { class: 'ds-detalhe-main', id: 'tk-painel', 'data-ticket': chave }, resultados,
      DS.bloco('Descrição', DS.texto(textoExterno(x.description), 'Sem descrição.')),
      DS.bloco('Critérios de aceite', criterio ? DS.texto(criterio) : h('p', { class: 'suave' }, tr('Campo de critérios não configurado para este projeto (Consulta avançada › Descobrir campos).'))),
      nativos.length ? DS.bloco('Relações no Jira', h('div', { class: 'ds-celula-nos' }, nativos.map(([rot, k]) => noRef(e, { tipo: 'jira', id: k, vinculoId: vj.id }, tr(rot) + ' ' + k)))) : null,
      blocoRelacoes(e, ['jira', 'jira-bug'], chave), automacoes,
      blocoComentarios,
        h('div', { class: 'ds-campo ds-mt' }, caixaTexto), avisoRascunho, h('div', { class: 'ds-cab-acoes ds-mt' }, DS.acao('Comentar…', async () => {
          const texto = caixaTexto.value.trim();
          if (!texto) { resultadoOp(resultados, { estado: 'BLOQUEADA', resumo: tr('Escreva o comentário antes de publicar.') }); caixaTexto.focus?.(); return; }
          const r = await executarOperacao(e, 'jira.comentar', { ticket: chave, texto });
          resultadoOp(resultados, r);
          // Publicado: o rascunho local perde o sentido e a lista é relida na hora, sem esperar o poll.
          if (r?.estado === 'CONFIRMADA') { caixaTexto.value = ''; gravarRascunho(e.id, chave, ''); pintarAvisoDeRascunho(); const volta = await consulta('comentarios', { limite: 50 }); if (volta?.ok) desenharComentarios(volta.data.dados, ''); }
        }, { id: 'tk-comentar', desabilitado: !esc }), DS.acao('Guardar rascunho', () => { if (gravarRascunho(e.id, chave, caixaTexto.value.trim())) { avisar(tr('Rascunho guardado neste computador; nada foi publicado.')); pintarAvisoDeRascunho(); } }, { id: 'tk-comentario-rascunho', icone: 'arquivo', desabilitado: !esc || !caixaTexto.value.trim() }), !esc ? escritaDesligada('jira') : null),
      DS.recolher(tr('Histórico de alterações ({n})', { n: hist.ok ? hist.data.dados.length : 0 }), hist.ok ? (hist.data.dados.length ? DS.tempo(hist.data.dados.map((z) => ({ titulo: z.mudancas.map((m) => `${m.campo}: ${m.de ?? '—'} → ${m.para ?? '—'}`).join('; '), sub: hora(z.em) + ' · ' + (z.por || '—') }))) : h('p', { class: 'suave' }, tr('Sem alterações registradas.'))) : h('p', { class: 'suave' }, tr('Indisponível: {e}', { e: textoErro(hist.error) }))),
      DS.bloco(tr('Anexos ({n})', { n: anexos.ok ? anexos.data.dados.length : 0 }), anexos.ok && anexos.data.dados.length ? h('div', { class: 'ds-arquivos' }, anexos.data.dados.map((a) => h('div', { class: 'ds-arquivo' }, h('span', { class: 'ds-arquivo-ic' }, DS.icone(/^image\//.test(a.tipo || '') ? 'imagem' : /^video\//.test(a.tipo || '') ? 'video' : 'arquivo')), h('div', {}, h('strong', {}, a.nome), h('span', { class: 'ds-sub' }, (a.bytes != null ? bytes(a.bytes) : '') + (a.em ? ' · ' + hora(a.em) : '')))))) : h('p', { class: 'suave' }, anexos.ok ? tr('Nenhum anexo.') : tr('Anexos indisponíveis: {e}', { e: textoErro(anexos.error) })),
        h('div', { class: 'ds-cab-acoes ds-mt' }, DS.acao('Anexar arquivo…', async () => { resultadoOp(resultados, await executarOperacao(e, 'jira.anexar', { ticket: chave }, { tipo: 'arquivo' })); }, { id: 'tk-anexar', icone: 'clipe', desabilitado: !esc }))));
    const aside = h('aside', {}, DS.meta([['Origem', DS.origem('jira', 'Jira · ' + vj.recurso.chave)], ['Tipo', x.issuetype?.name], ['Status', x.status?.name ? DS.chip(x.status.name, tomStatusJira(x.status)) : null], ['Prioridade', x.priority?.name], ['Responsável', x.assignee?.displayName || tr('Não atribuído')], ['Relator', x.reporter?.displayName], ['Atualizado', x.updated ? hora(x.updated) : null], ['Consultado', hora(t.data.consultadoEm)]]),
      h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Ações')),
        trSel.options.length ? DS.campo('Mudar status', trSel) : h('p', { class: 'suave' }, trans.ok ? tr('Nenhuma transição disponível para este ticket.') : tr('Transições indisponíveis agora; tente de novo em instantes.')), trSel.options.length ? DS.acao('Aplicar transição…', async () => { const r = await executarOperacao(e, 'jira.transicionar', { ticket: chave, transicaoId: trSel.value }); if (r?.estado === 'CONFIRMADA') void abrirTicket(e, chave); else resultadoOp(resultados, r); }, { id: 'tk-transicionar', desabilitado: !esc || trSel.disabled }) : null,
        DS.acao('Editar resumo e descrição…', () => editarTicket(e, chave, x), { id: 'tk-editar', icone: 'editar', desabilitado: !esc }),
        DS.acao('Preparar bug relacionado…', () => abrirCriar(e, { origem: chave }), { id: 'tk-bug', icone: 'alerta' }),
        DS.acao('Criar cenário para validar este ticket', () => window.PrumoTestes.criarCenarioDoTicket(e, { chave, titulo: 'Validar ' + chave + ' · ' + (x.summary || ''), descricao: textoExterno(x.description) }), { id: 'tk-criar-cenario', desabilitado: window.PrumoConta?.soVer('testes') || (e.manualAtivo === false && !(perm.qase && vinc(e, 'qase'))), titulo: e.manualAtivo === false && !(perm.qase && vinc(e, 'qase')) ? tr('Ative Manual/Prumo ou libere a escrita no Qase para criar cenários.') : null }),
        DS.acao('Importar como contexto', async () => { const r = await chamar(() => api.servicoImportar(e.id, chave)); if (r && !r.canceled) avisar(tr('Contexto importado como RASCUNHO.')); }, { id: 'tk-importar' }),
        !esc ? escritaDesligada('jira') : null));
    DS.modal(chave + ' · ' + (x.summary || ''), h('div', { class: 'ds-detalhe' }, main, aside), { tamanho: 'lg', subtitulo: [DS.origem('jira'), x.issuetype?.name ? DS.chip(x.issuetype.name) : null, x.status?.name ? DS.chip(x.status.name, tomStatusJira(x.status)) : null, x.priority?.name ? DS.chip(tr('Prioridade {p}', { p: x.priority.name })) : null] });
    // Comentários acompanham o Jira em tempo quase real enquanto o detalhe estiver aberto.
    aoVivoComentarios(main, () => consulta('comentarios', { limite: 50 }), desenharComentarios);
  }
  function editarTicket(e, chave, x) {
    const resumo = h('input', { id: 'tk-ed-resumo', maxlength: 255, value: x.summary || '' }); const desc = h('textarea', { id: 'tk-ed-descricao', rows: 10, maxlength: 8000 }); desc.value = textoExterno(x.description);
    const saida = h('div', { id: 'tk-ed-saida' }); const r0 = resumo.value, d0 = desc.value;
    DS.modal(tr('Editar {k}', { k: chave }), [DS.trilha([['Tickets', () => DS.fecharModal()], [chave, () => abrirTicket(e, chave)], ['Editar']], { semAtual: false }), h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Resumo', resumo, { inteiro: true }), DS.campo('Descrição', desc, { inteiro: true, ajuda: 'Texto simples. O Jira converte para o formato do ticket; segredos são mascarados.' })), saida,
      DS.rodape(h('span', { class: 'ds-form-msg' }, tr('A alteração é enviada após a confirmação nativa.')), DS.acao('Salvar no Jira…', async () => {
        const p = { ticket: chave }; if (resumo.value !== r0) p.resumo = resumo.value; if (desc.value !== d0) p.descricao = desc.value;
        if (Object.keys(p).length === 1) { saida.replaceChildren(DS.alerta('Nenhuma alteração para salvar.', 'aviso')); return; }
        const r = await executarOperacao(e, 'jira.editar', p); if (r?.estado === 'CONFIRMADA') void abrirTicket(e, chave); else if (r) saida.replaceChildren(painelResultado(r));
      }, { id: 'tk-ed-salvar', primaria: true }))], { tamanho: 'md' });
    resumo.focus();
  }
  /** Novo ticket no Jira. Com `defeito`, registra o vínculo Defeito Qase → ticket após a criação confirmada (sem duplicar). */
  async function abrirCriar(e, { origem = '', resumo = '', descricao = '', defeito = null } = {}) {
    const vj = vinc(e, 'jira'), vq = vinc(e, 'qase'); if (!vj) { avisar(tr('Jira não vinculado a este projeto.'), true); return; }
    const perm = await escritaDoProjeto(e); const esc = !!perm.jira; const m = await tiposJira(e);
    const preferido = (m.tipos.find((t) => /bug|defeito/i.test(t.nome)) || m.tipos[0])?.id;
    const tipo = h('select', { id: 'tk-novo-tipo' }, m.tipos.map((t) => h('option', { value: t.id, selected: (origem || defeito) ? t.id === preferido : false }, t.nome)));
    const res = h('input', { id: 'tk-novo-resumo', maxlength: 255, value: resumo }); const desc = h('textarea', { id: 'tk-novo-descricao', rows: 7, maxlength: 8000 }); desc.value = descricao;
    const org = h('input', { id: 'tk-novo-origem', value: origem, maxlength: 40, placeholder: 'SMART-123' }); const rot = h('input', { id: 'tk-novo-rotulos', value: 'prumo-qa', maxlength: 200 });
    const saida = h('div', { id: 'tk-novo-saida', 'aria-live': 'polite' });
    DS.modal(defeito ? tr('Novo ticket a partir do defeito {id}', { id: defeito.id }) : 'Novo ticket no Jira', [
      !esc ? DS.alerta('Escrita no Jira desligada. Habilite em Projetos para criar tickets.', 'aviso', 'cadeado') : null,
      m.erro ? DS.alerta(tr('Tipos de ticket indisponíveis: {e}', { e: textoErro(m.erro) }), 'falha') : null,
      h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Tipo de ticket', tipo), DS.campo('Ticket de origem (opcional)', org), DS.campo('Resumo', res, { inteiro: true }), DS.campo('Descrição', desc, { inteiro: true }), DS.campo('Rótulos (separados por vírgula)', rot, { inteiro: true })), saida,
      DS.rodape(h('span', { class: 'ds-form-msg' }, tr('{p} · confirmação nativa antes de enviar', { p: 'Jira ' + vj.recurso.chave })), DS.acao('Cancelar', () => DS.fecharModal(), { id: 'tk-novo-cancelar' }), DS.acao('Revisar e criar…', async () => {
        const p = { tipoId: tipo.value, resumo: res.value, descricao: desc.value, rotulos: rot.value.split(/[,\s]+/).filter(Boolean), ...(org.value.trim() ? { origem: org.value.trim().toUpperCase() } : {}) };
        const r = await executarOperacao(e, 'jira.criar_ticket', p); if (!r) return; saida.replaceChildren(painelResultado(r));
        if (r.estado === 'CONFIRMADA' && defeito && vq && r.remoto?.chave) {
          const a = await api.espacoAssociar(e.id, { de: { tipo: 'qase-defeito', id: String(defeito.id), vinculoId: vq.id, origem: vq.recurso.chave }, para: { tipo: 'jira-bug', id: r.remoto.chave, vinculoId: vj.id, origem: vj.recurso.chave }, justificativa: tr('Ticket aberto no Prumo a partir do defeito Qase {id}', { id: defeito.id }) });
          saida.append(a.ok || /TRACE_DUPLICATE/.test(a.error || '') ? DS.alerta(tr('Vínculo registrado: Defeito Qase {d} → {k}.', { d: defeito.id, k: r.remoto.chave }), 'ok') : DS.alerta(tr('Ticket criado, mas o vínculo não foi registrado: {e}', { e: textoErro(a.error) }), 'falha'));
          await atualizarEspaco(e);
        }
      }, { id: 'tk-novo-criar', primaria: true, desabilitado: !esc || !m.tipos.length }))], { tamanho: 'md' });
  }
  async function abrirDefeito(e, id) {
    const vq = vinc(e, 'qase'), vj = vinc(e, 'jira'); if (!vq) { avisar(tr('Qase não vinculado a este projeto.'), true); return; }
    const carregando = DS.modal(tr('Defeito {id}', { id }), DS.carregando('Consultando o Qase…'), { tamanho: 'lg' });
    const r = await api.servicoConsultar(e.id, 'qase', 'defeito', {}, String(id)); if (carregando && !carregando.isConnected) return;
    if (!r.ok) { const erro = textoErro(r.error); avisar(erro, true); DS.modal(tr('Defeito {id}', { id }), DS.estadoTela('erro', 'Não foi possível abrir o defeito', erro), { tamanho: 'md' }); return; }
    const d = r.data.dados; e = estado.espaco?.id === e.id ? estado.espaco : e; const permQase = !!(await escritaDoProjeto(e)).qase;
    const tickets = e.relacoes.filter((x) => x.de.tipo === 'qase-defeito' && x.de.id === String(id) && x.para.tipo === 'jira-bug');
    const lista = (v) => (Array.isArray(v) ? v : []);
    const main = h('section', { class: 'ds-detalhe-main', id: 'def-detalhe' },
      DS.bloco('Resultado observado', DS.texto(d.actual_result || d.description, 'Sem descrição retornada.')),
      lista(d.runs).length ? DS.bloco('Runs relacionadas', h('div', { class: 'ds-celula-nos' }, lista(d.runs).map((x) => h('span', { class: 'ds-no', 'data-servico': 'qase' }, h('i'), tr('Run {id}', { id: x }))))) : null,
      lista(d.results).length ? DS.bloco('Resultados relacionados', h('div', { class: 'ds-celula-nos' }, lista(d.results).map((x) => h('span', { class: 'ds-no', 'data-servico': 'qase' }, h('i'), String(x))))) : null,
      DS.bloco(tr('Anexos ({n})', { n: lista(d.attachments).length }), lista(d.attachments).length ? h('ul', { class: 'ds-lista' }, lista(d.attachments).map((a) => h('li', {}, a.filename || a.name || a.hash || tr('Anexo'), h('span', { class: 'ds-sub' }, a.size ? bytes(a.size) : '')))) : h('p', { class: 'suave' }, tr('Nenhum anexo.'))),
      blocoRelacoes(e, ['qase-defeito'], id),
      DS.recolher('Dados retornados pelo Qase', h('pre', { class: 'ds-codigo' }, JSON.stringify(d, null, 2))));
    const aside = h('aside', {}, DS.meta([['Origem', DS.origem('qase', 'Qase · ' + vq.recurso.chave)], ['Status', d.status != null ? rotuloStatusDefeito(d.status) : null], ['Severidade', d.severity != null ? rotuloSeveridade(d.severity) : null], ['Responsável', d.assigned_to || tr('Ninguém no Qase')], ['Criado por', d.created_by || null], ['Tags', lista(d.tags).map((x) => x.title || x).join(', ') || null], ['Atualizado', d.updated_at ? hora(d.updated_at) : null], ['Consultado', hora(r.data.consultadoEm)]]),
      h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Jira')),
        tickets.length ? h('div', { class: 'ds-celula-nos' }, tickets.map((x) => noRef(e, x.para, x.para.id))) : null,
        vj ? (tickets.length ? h('p', { class: 'suave' }, tr('Já existe ticket relacionado a este defeito.')) : DS.acao('Abrir ticket no Jira…', () => abrirCriar(e, { resumo: `[Qase ${vq.recurso.chave}-${id}] ${d.title || ''}`.slice(0, 255), descricao: [tr('Defeito Qase: {k}-{id}', { k: vq.recurso.chave, id }), d.severity != null ? tr('Severidade: {s}', { s: rotuloSeveridade(d.severity) }) : '', '', d.actual_result || ''].filter((z) => z !== null).join('\n').slice(0, 8000), defeito: { id } }), { id: 'def-jira', icone: 'mais' })) : h('p', { class: 'suave' }, tr('Vincule o Jira para abrir um ticket a partir deste defeito.')),
        DS.notaPermissao('Título, resultado, comentários e anexos são somente leitura no Prumo; só o status muda, com confirmação. Para um defeito novo, use Novo ticket com o Qase integrado ao projeto.')),
      blocoStatusDefeito(e, d, id, permQase));
    DS.modal(tr('Defeito {id}', { id: vq.recurso.chave + '-' + id }) + ' · ' + (d.title || ''), h('div', { class: 'ds-detalhe' }, main, aside), { tamanho: 'lg', subtitulo: [DS.origem('qase'), DS.chip('Defeito'), d.status != null ? DS.chip(rotuloStatusDefeito(d.status)) : null, d.severity != null ? DS.chip(tr('Severidade {s}', { s: rotuloSeveridade(d.severity) })) : null] });
  }

  // Status do defeito no Qase (PATCH /v1/defect/{code}/status/{id}): em andamento, resolvido ou inválido. A versão lida (updated_at)
  // vai junto para recusar a mudança se alguém alterou o defeito no Qase depois que esta tela o leu.
  function blocoStatusDefeito(e, d, id, permitido) {
    const opcoes = [['in_progress', 'Em andamento'], ['resolved', 'Resolvido'], ['invalid', 'Inválido']].filter(([v]) => v !== d.status);
    const sel = h('select', { id: 'def-status-novo', 'aria-label': tr('Novo status') }, opcoes.map(([v, t]) => h('option', { value: v }, tr(t))));
    const motivo = !permitido ? tr('Escrita no Qase desligada. Habilite em Projetos — Conexões.') : !d.updated_at ? tr('O Qase não informou a data de atualização; sem ela o Prumo não muda o status com segurança.') : null;
    return h('div', { class: 'ds-acoes-col', id: 'def-status' }, h('h3', { class: 'ds-h' }, tr('Status no Qase')), DS.campo('Novo status', sel),
      DS.acao('Mudar status…', async () => { const x = await executarOperacao(e, 'qase.status_defeito', { defeitoId: Number(id), status: sel.value, versao: d.updated_at }); if (x?.estado === 'CONFIRMADA') { DS.fecharModal(); await abrirDefeito(e, id); } }, { id: 'def-status-mudar', desabilitado: !!motivo, titulo: motivo }),
      motivo ? h('p', { class: 'suave' }, motivo) : null);
  }

  /** Chamado aberto pelo Suporte: o serviço grava os dados no corpo da issue, num bloco base64 que só faz sentido com o rótulo. */
  function chamadoDoCorpo(corpo) {
    const m = /<!-- prumo-chamado:([A-Za-z0-9+/=]+) -->/.exec(String(corpo || '')); if (!m) return null;
    try {
      const b = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))));
      return b && b.v === 1 && b.dados ? b.dados : null;
    } catch { return null; }
  }

  /** Quem abriu o chamado, pelo e-mail que veio com ele: é a conta que dá para chamar numa conversa privada. */
  async function chamarParaConversa(contato) {
    if (!contato?.email) { avisar(tr('Este chamado não traz e-mail: não dá para ligá-lo a uma conta.'), true); return; }
    const lista = await chamar(() => api.usuariosListar()); if (!lista) return;
    const alvo = String(contato.email).trim().toLowerCase();
    const conta = (lista.contas ?? []).find((x) => String(x.email || '').trim().toLowerCase() === alvo);
    if (!conta) { avisar(tr('Nenhuma conta do Prumo usa o e-mail {e}.', { e: contato.email }), true); return; }
    const aberta = await window.PrumoConversas?.chamarParaConversa?.(conta.id);
    if (!aberta?.ok) { avisar(tr('Não foi possível abrir a conversa com esta pessoa.') + (aberta?.codigo ? ' (código ' + aberta.codigo + ')' : ''), true); return; }
    window.mostrar('conversas');
    avisar(tr('Conversa aberta com {n}.', { n: conta.nome }));
  }

  const nomesDosRotulosGithub = (g) => (Array.isArray(g.labels) ? g.labels : []).map((l) => (typeof l === 'string' ? l : l?.name)).filter(Boolean);

  /** Issue do GitHub atendida aqui: corpo, conversa, responder, fechar e reabrir — sem aba de chamados. */
  async function abrirIssue(e, i) {
    const vg = vinc(e, 'github'); if (!vg) { avisar(tr('GitHub não vinculado a este projeto.'), true); return; }
    e = estado.espaco?.id === e.id ? estado.espaco : e;
    const carregando = DS.modal('#' + i.numero, DS.carregando('Consultando o GitHub…'), { tamanho: 'lg' });
    const consulta = (op, p = {}, id = String(i.numero)) => api.servicoConsultar(e.id, 'github', op, p, id);
    const [det, com, perm] = await Promise.all([consulta('ticket'), consulta('comentarios', { limite: 50 }), escritaDoProjeto(e)]);
    if (carregando && !carregando.isConnected) return;
    if (!det.ok) { const erro = textoErro(det.error); avisar(erro, true); DS.modal('#' + i.numero, DS.estadoTela('erro', 'Não foi possível abrir a issue', erro), { tamanho: 'md' }); return; }
    const g = det.data.dados || {}; const esc = !!perm.github; const resultados = h('div', { id: 'issue-resultados' });
    const rot = nomesDosRotulosGithub(g); const chamado = rot.includes('prumo-suporte') ? chamadoDoCorpo(g.body) : null;
    // Os anexos de um chamado do site são arquivos do próprio repositório (chamados/<n>); uma issue comum não tem essa pasta.
    const lidos = chamado ? await consulta('arquivos', {}, 'chamados/' + i.numero) : null;
    const arquivos = lidos?.ok && Array.isArray(lidos.data.dados) ? lidos.data.dados : [];
    const fechada = g.state === 'closed';
    const comentarios = com.ok && Array.isArray(com.data.dados) ? com.data.dados : [];
    const listaComentarios = h('div', { id: 'issue-comentarios' });
    const tituloComentarios = h('h3', { class: 'ds-h' }, tr('Comentários ({n})', { n: comentarios.length }));
    function desenharComentarios(itens, erro) {
      const l = Array.isArray(itens) ? itens : [];
      tituloComentarios.textContent = tr('Comentários ({n})', { n: l.length });
      listaComentarios.replaceChildren(l.length
        ? h('ul', { class: 'ds-lista' }, l.map((c) => h('li', { class: 'ds-comentario' }, h('span', { class: 'ds-avatar', 'aria-hidden': 'true' }, DS.iniciais(c.user?.name || c.user?.login)), h('div', {}, h('strong', {}, c.user?.name || c.user?.login || tr('Autor não informado')), c.created_at ? h('span', { class: 'ds-sub' }, hora(c.created_at)) : null, DS.texto(c.body)))))
        : h('p', { class: 'suave' }, erro ? tr('Comentários indisponíveis: {e}', { e: erro }) : tr('Nenhum comentário.')));
    }
    desenharComentarios(comentarios, com.ok ? '' : textoErro(com.error));
    const rascunhoDe = '#' + i.numero;
    const caixaTexto = h('textarea', { id: 'issue-resposta', rows: 3, maxlength: 4000, disabled: !esc, placeholder: tr(esc ? 'Escreva a resposta que a pessoa vai ver' : 'Escrita no GitHub desligada') });
    const avisoRascunho = h('p', { class: 'suave', id: 'issue-rascunho-aviso', role: 'status' });
    if (lerRascunho(e.id, rascunhoDe)) caixaTexto.value = lerRascunho(e.id, rascunhoDe);
    function pintarAvisoDeRascunho() {
      avisoRascunho.replaceChildren(caixaTexto.value.trim() && esc
        ? h('span', {}, tr('Rascunho guardado só neste computador — nada foi publicado no GitHub.'), ' ', DS.link('Descartar rascunho', () => { caixaTexto.value = ''; gravarRascunho(e.id, rascunhoDe, ''); pintarAvisoDeRascunho(); }, { id: 'issue-rascunho-descartar' }))
        : '');
    }
    caixaTexto.addEventListener?.('input', pintarAvisoDeRascunho);
    pintarAvisoDeRascunho();
    const motivo = DS.selecao({ id: 'issue-motivo', rotulo: 'Motivo do fecho', opcoes: [['completed', 'Concluída'], ['not_planned', 'Não vai ser feita']], valor: 'completed' });
    const main = h('section', { class: 'ds-detalhe-main', id: 'issue-painel', 'data-issue': String(i.numero) }, resultados,
      DS.bloco('Descrição', DS.texto(g.body)),
      chamado?.passos ? DS.bloco('Passos para reproduzir', DS.texto(chamado.passos)) : null,
      chamado?.esperado ? DS.bloco('Resultado ou benefício esperado', DS.texto(chamado.esperado)) : null,
      chamado?.diagnostico ? DS.recolher('Diagnóstico da interface', h('pre', { class: 'ds-codigo', 'data-i18n-ignore': '' }, chamado.diagnostico)) : null,
      chamado ? DS.bloco(tr('Arquivos do chamado ({n})', { n: arquivos.length }), arquivos.length
        ? h('div', { class: 'ds-arquivos' }, arquivos.map((a) => h('div', { class: 'ds-arquivo' }, h('span', { class: 'ds-arquivo-ic' }, DS.icone(/\.(png|jpe?g|webp|gif)$/i.test(a.nome || '') ? 'imagem' : /\.(mp4|webm|mov)$/i.test(a.nome || '') ? 'video' : 'arquivo')), h('div', {}, h('strong', {}, semTraducao(a.nome || '')), h('span', { class: 'ds-sub' }, a.bytes != null ? bytes(a.bytes) : ''), a.url ? h('code', {}, a.url) : null))))
        : h('p', { class: 'suave' }, tr('Nenhum arquivo do chamado no repositório.'))) : null,
      blocoRelacoes(e, ['github-issue'], String(i.numero)),
      h('div', { class: 'ds-bloco' }, tituloComentarios, listaComentarios),
      h('div', { class: 'ds-campo ds-mt' }, caixaTexto), avisoRascunho,
      h('div', { class: 'ds-cab-acoes ds-mt' }, DS.acao('Responder na issue…', async () => {
        const texto = caixaTexto.value.trim();
        if (!texto) { resultadoOp(resultados, { estado: 'BLOQUEADA', resumo: tr('Escreva a resposta antes de publicar.') }); caixaTexto.focus?.(); return; }
        const r = await executarOperacao(e, 'github.comentar_issue', { numero: i.numero, corpo: texto, pedido: crypto.randomUUID() });
        resultadoOp(resultados, r);
        // Publicada: o rascunho perde o sentido e a conversa é relida na hora, sem esperar a pessoa fechar o modal.
        if (r?.estado === 'CONFIRMADA') { caixaTexto.value = ''; gravarRascunho(e.id, rascunhoDe, ''); pintarAvisoDeRascunho(); const volta = await consulta('comentarios', { limite: 50 }); if (volta?.ok) desenharComentarios(volta.data.dados, ''); }
      }, { id: 'issue-responder', primaria: true, desabilitado: !esc }),
        DS.acao('Guardar rascunho', () => { if (gravarRascunho(e.id, rascunhoDe, caixaTexto.value.trim())) { avisar(tr('Rascunho guardado neste computador; nada foi publicado.')); pintarAvisoDeRascunho(); } }, { id: 'issue-rascunho', icone: 'arquivo', desabilitado: !esc || !caixaTexto.value.trim() }),
        !esc ? escritaDesligada('github') : null));
    const aside = h('aside', {}, DS.meta([['Origem', DS.origem('github', 'GitHub · ' + vg.recurso.chave)], ['Estado', DS.chip(fechada ? tr('Fechada') : tr('Aberta'), fechada ? 'ok' : 'aviso')], ['Rótulos', rot.join(', ') || null], ['Autor', g.user?.login || null],
      ['Responsável', g.assignee?.login || (Array.isArray(g.assignees) ? g.assignees.map((a) => a?.login).filter(Boolean).join(', ') : null)],
      ['Quem abriu', chamado?.contato ? h('span', {}, semTraducao(String(chamado.contato.nome || '') + (chamado.contato.email ? ' · ' + chamado.contato.email : '')), ' ', DS.info('Nome e e-mail informados no chamado por quem abriu; o GitHub não os confirma. A resposta chega no comentário da issue.')) : null],
      ['Aberta em', g.created_at ? hora(g.created_at) : null], ['Atualizada', g.updated_at ? hora(g.updated_at) : null], ['Consultada', hora(det.data.consultadoEm)], ['Link', g.html_url ? h('code', {}, g.html_url) : null]]),
      h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Ações')),
        chamado?.contato?.email && window.PrumoConta?.pode?.('administracao') && !window.PrumoConta?.soVer?.('administracao')
          ? DS.acao('Chamar para conversa', () => chamarParaConversa(chamado.contato), { id: 'issue-chamar', icone: 'mensagem', titulo: tr('Abrir uma conversa privada com quem abriu este chamado') }) : null,
        fechada ? null : DS.campo('Motivo do fecho', motivo),
        DS.acao(fechada ? 'Reabrir issue…' : 'Fechar issue…', async () => {
          const r = await executarOperacao(e, fechada ? 'github.reabrir_issue' : 'github.fechar_issue', fechada ? { numero: i.numero } : { numero: i.numero, motivo: motivo.value });
          if (r?.estado === 'CONFIRMADA') void abrirIssue(e, i); else resultadoOp(resultados, r);
        }, { id: 'issue-estado', icone: fechada ? 'atualizar' : 'ok', desabilitado: !esc }),
        esc ? null : escritaDesligada('github')));
    DS.modal('#' + i.numero + ' · ' + (g.title || i.titulo || ''), h('div', { class: 'ds-detalhe' }, main, aside),
      { tamanho: 'lg', subtitulo: [DS.origem('github'), DS.chip('Issue'), chamado ? DS.chip(tr('Chamado de suporte')) : null, DS.chip(fechada ? tr('Fechada') : tr('Aberta'), fechada ? 'ok' : 'aviso')] });
  }


  // ======================= Casos (Qase) =======================
  const tipoCaso = (c) => { if (typeof c.isManual === 'boolean') return c.isManual ? (c.isToBeAutomated ? 'planejado' : 'manual') : 'automatizado'; return ({ 0: 'manual', 1: 'planejado', 2: 'automatizado' })[c.automation] || 'indefinido'; };
  const rotuloTipoCaso = { manual: 'Manual', planejado: 'Automação planejada', automatizado: 'Automatizado', indefinido: 'Não informado' };
  const chipTipoCaso = (c) => { const t = tipoCaso(c); return DS.chip(rotuloTipoCaso[t], t === 'automatizado' ? 'info' : t === 'planejado' ? 'aviso' : null); };
  const resultadosLocais = (runs, casoId) => runs.flatMap((r) => r.casos.filter((c) => c.casoId === Number(casoId) && c.resultado).map((c) => ({ run: r, ...c.resultado })));
  const ticketsExternos = (c) => (Array.isArray(c.external_issues) ? c.external_issues.flatMap((x) => (x.issues || []).map((i) => i.id)) : []);
  async function abrirCaso(e, id) {
    if (id >= 1e9) { avisar(tr('Caso local: existe só neste computador, não no Qase.')); return; }
    const vq = vinc(e, 'qase'); if (!vq) { avisar(tr('Qase não vinculado a este projeto.'), true); return; }
    const carregando = DS.modal(tr('Caso {id}', { id }), DS.carregando('Consultando o Qase…'), { tamanho: 'lg' });
    const [r, runs, perm, aut] = await Promise.all([api.servicoConsultar(e.id, 'qase', 'caso', {}, String(id)), api.runs(e.id), escritaDoProjeto(e), api.espacoAutomacoes(e.id)]);
    if (carregando && !carregando.isConnected) return;
    if (!r.ok) { avisar(r.error, true); DS.modal(tr('Caso {id}', { id }), DS.estadoTela('erro', 'Não foi possível abrir o caso', r.error), { tamanho: 'md' }); return; }
    const c = r.data.dados; const esc = !!perm.qase; e = estado.espaco?.id === e.id ? estado.espaco : e;
    const locais = resultadosLocais(runs.ok ? runs.data : [], id).sort((a, b) => Date.parse(b.em) - Date.parse(a.em));
    const autos = relacoesDe(e, ['qase'], id).map((x) => outroLado(x, ['qase'], id)).filter((x) => x.tipo === 'automacao');
    const tks = [...new Set([...ticketsExternos(c), ...relacoesDe(e, ['qase'], id).map((x) => outroLado(x, ['qase'], id)).filter((x) => x.tipo === 'jira').map((x) => x.id)])];
    const passos = Array.isArray(c.steps) ? c.steps : []; const saida = h('div', { id: 'caso-saida' });
    const main = h('section', { class: 'ds-detalhe-main', id: 'caso-detalhe', 'data-caso': String(id) }, saida,
      DS.bloco('Descrição', DS.texto(c.description, 'Sem descrição.')),
      DS.bloco('Pré-condições', DS.texto(c.preconditions, 'Sem pré-condições.')),
      DS.bloco(tr('Passos ({n})', { n: passos.length }), passos.length ? DS.tabela({ colunas: ['#', 'Ação', 'Dados', 'Resultado esperado'], linhas: passos.map((p, i) => ({ celulas: [String(p.position ?? i + 1), DS.texto(p.action), p.data ? DS.texto(p.data) : '—', DS.texto(p.expected_result, '—')] })) }) : h('p', { class: 'suave' }, tr('Nenhum passo cadastrado.'))),
      c.postconditions ? DS.bloco('Pós-condições', DS.texto(c.postconditions)) : null,
      window.PrumoTestes ? window.PrumoTestes.blocoCodigoDoCaso(e, id) : null,
      DS.bloco('Resultados no Prumo', locais.length ? DS.tempo(locais.map((x) => ({ tom: DS.tom(x.status), titulo: h('span', {}, selo(x.status), ' ', x.run.titulo), sub: hora(x.em) + ' · ' + (x.origem === 'MANUAL' ? tr('declarado manualmente') : tr('execução de automação')) + (x.granularidade === 'RODADA' ? ' · ' + tr('escopo da rodada') : '') + (x.comentario ? ' · ' + x.comentario.slice(0, 160) : '') }))) : h('p', { class: 'suave' }, tr('Nenhum resultado registrado no Prumo para este caso.'))),
      DS.recolher('Dados retornados pelo Qase', h('pre', { class: 'ds-codigo' }, JSON.stringify(c, null, 2))));
    const capSel = h('select', { id: 'caso-cap', 'aria-label': tr('Automação') }, ((aut.ok && aut.data.capacidades) || []).map((x) => h('option', { value: x }, x)));
    const tkIn = h('input', { id: 'caso-ticket', class: 'ds-w-sm', placeholder: 'SMART-123', maxlength: 40, 'aria-label': tr('Ticket Jira') });
    const aside = h('aside', {}, DS.meta([['Origem', DS.origem('qase', 'Qase · ' + vq.recurso.chave)], ['Tipo de execução', chipTipoCaso(c)], ['Situação no Prumo', locais[0] ? h('span', {}, selo(locais[0].status), ' ', h('span', { class: 'suave' }, hora(locais[0].em))) : DS.chip('Sem resultado')], ['Suite', c.suite_id != null ? String(c.suite_id) : null], ['Prioridade', c.priority != null ? String(c.priority) : null], ['Severidade', c.severity != null ? String(c.severity) : null], ['Tags', (c.tags || []).map((x) => x.title || x).join(', ') || null], ['Atualizado', c.updated_at || c.updated ? hora(c.updated_at || c.updated) : null]]),
      h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Automação relacionada')), e.pastaLocal ? DS.acao('Criar automação na IDE', () => { DS.fecharModal(); (memoriaDaTela('testes', e.id).ide = { novo: { casoId: id, titulo: c.title || '' } }); (estado.sub ||= {}).testes = 'ide'; void mostrar('testes'); }, { id: 'caso-criar-automacao', compacto: true }) : null, autos.length ? h('div', { class: 'ds-celula-nos' }, autos.map((a) => noRef(e, a, a.id))) : h('p', { class: 'suave' }, tr('Nenhuma automação declarada no Prumo.')),
        DS.info('Automação vinculada não aprova o caso: só um resultado registrado comprova a execução.'),
        capSel.options.length ? h('div', { class: 'ds-cab-acoes' }, capSel, DS.acao('Declarar', async () => { const x = await chamar(() => api.espacoAssociar(e.id, { de: { tipo: 'qase', id: String(id), vinculoId: vq.id, origem: vq.recurso.chave }, para: { tipo: 'automacao', id: capSel.value, origem: 'qa.project.json' }, justificativa: tr('Declarado pela pessoa') })); if (x) { await atualizarEspaco(e); avisar(tr('Vínculo declarado.')); void abrirCaso(estado.espaco, id); } }, { id: 'caso-declarar', compacto: true })) : null),
      h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Tickets')), tks.length ? h('div', { class: 'ds-celula-nos' }, tks.map((k) => noRef(e, { tipo: 'jira', id: k, vinculoId: vinc(e, 'jira')?.id }, k))) : h('p', { class: 'suave' }, tr('Nenhum ticket associado.')),
        h('div', { class: 'ds-cab-acoes' }, tkIn, DS.acao('Associar…', async () => { resultadoOp(saida, await executarOperacao(e, 'qase.associar_ticket', { casoId: Number(id), ticket: tkIn.value.trim().toUpperCase() })); }, { id: 'caso-associar', compacto: true, desabilitado: !esc }))),
      h('div', { class: 'ds-acoes-col' }, h('h3', { class: 'ds-h' }, tr('Ações')), DS.acao('Editar caso…', () => editarCaso(e, id, c), { id: 'caso-editar', icone: 'editar', desabilitado: !esc }), !esc ? escritaDesligada('qase') : null));
    DS.modal(tr('Caso {id}', { id }) + ' · ' + (c.title || ''), h('div', { class: 'ds-detalhe' }, main, aside), { tamanho: 'lg', subtitulo: [DS.origem('qase'), chipTipoCaso(c), locais[0] ? selo(locais[0].status) : DS.chip('Não executado no Prumo')] });
  }
  function editarCaso(e, id, c) {
    const tipo0 = tipoCaso(c) === 'planejado' ? 'a-automatizar' : tipoCaso(c) === 'automatizado' ? 'automatizado' : 'manual';
    const titulo = h('input', { id: 'caso-ed-titulo', maxlength: 255, value: c.title || '' }); const desc = h('textarea', { id: 'caso-ed-descricao', rows: 4, maxlength: 8000 }); desc.value = c.description || '';
    const pre = h('textarea', { id: 'caso-ed-pre', rows: 3, maxlength: 4000 }); pre.value = c.preconditions || '';
    const auto = h('select', { id: 'caso-ed-automacao' }, [['manual', 'Manual'], ['a-automatizar', 'Manual, a automatizar'], ['automatizado', 'Automatizado']].map(([v, txt]) => h('option', { value: v, selected: v === tipo0 }, tr(txt))));
    const passos = h('div', { id: 'caso-ed-passos', class: 'ds-lista' }); const linha = (p = {}) => { const a = h('input', { class: 'passo-acao', placeholder: tr('Ação'), maxlength: 2000, value: p.action || '', 'aria-label': tr('Ação') }); const d = h('input', { class: 'passo-dados', placeholder: tr('Dados'), maxlength: 2000, value: p.data || '', 'aria-label': tr('Dados') }); const x = h('input', { class: 'passo-esperado', placeholder: tr('Resultado esperado'), maxlength: 2000, value: p.expected_result || '', 'aria-label': tr('Resultado esperado') });
      const l = h('div', { class: 'ds-cab-acoes ds-passo-linha' }, a, d, x, h('button', { type: 'button', class: 'ds-icone-btn', 'aria-label': tr('Remover passo'), onclick: () => l.remove() }, DS.icone('fechar'))); for (const i of [a, d, x]) i.style.flex = '1'; passos.append(l); };
    for (const p of (c.steps?.length ? c.steps : [{}])) linha(p);
    const saida = h('div', { id: 'caso-ed-saida' });
    DS.modal(tr('Editar caso {id}', { id }), [DS.trilha([['Casos', () => DS.fecharModal()], [tr('Caso {id}', { id }), () => abrirCaso(e, id)], ['Editar']], { semAtual: false }), h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Título', titulo, { inteiro: true }), DS.campo('Tipo de execução', auto), h('span'), DS.campo('Descrição', desc, { inteiro: true }), DS.campo('Pré-condições', pre, { inteiro: true }),
      h('div', { class: 'ds-campo inteiro' }, h('span', {}, tr('Passos')), passos, h('div', {}, DS.link('Adicionar passo', () => linha({}), { seta: false })))), saida,
      DS.rodape(h('span', { class: 'ds-form-msg' }, tr('Qase {p} · confirmação nativa antes de enviar', { p: vinc(e, 'qase')?.recurso.chave })), DS.acao('Salvar no Qase…', async () => {
        const p = { casoId: Number(id) }; if (titulo.value !== (c.title || '')) p.titulo = titulo.value; if (desc.value !== (c.description || '')) p.descricao = desc.value; if (pre.value !== (c.preconditions || '')) p.preCondicoes = pre.value; if (auto.value !== tipo0) p.automacao = auto.value;
        const novos = [...passos.children].map((l) => ({ acao: l.querySelector('.passo-acao').value, dados: l.querySelector('.passo-dados').value, esperado: l.querySelector('.passo-esperado').value })).filter((s) => s.acao.trim());
        const antigos = (c.steps || []).map((s) => ({ acao: s.action || '', dados: s.data || '', esperado: s.expected_result || '' })); if (JSON.stringify(novos) !== JSON.stringify(antigos)) p.passos = novos;
        if (Object.keys(p).length === 1) { saida.replaceChildren(DS.alerta('Nenhuma alteração para salvar.', 'aviso')); return; }
        const r = await executarOperacao(e, 'qase.editar_caso', p); if (r?.estado === 'CONFIRMADA') { delete memoriaDaTela('testes', e.id).casos; void abrirCaso(e, id); } else if (r) saida.replaceChildren(painelResultado(r));
      }, { id: 'caso-ed-salvar', primaria: true }))], { tamanho: 'md' });
  }

  // ======================= Testes =======================
  async function carregarQase(e, mem, op, pagina = { limite: 100 }) {
    const r = await api.servicoConsultar(e.id, 'qase', op, pagina);
    if (!r.ok) { avisar(r.error, true); return { erro: r.error, itens: [] }; }
    return { itens: Array.isArray(r.data.dados) ? r.data.dados : [], proxima: r.data.proxima, em: r.data.consultadoEm, limitacao: r.data.limitacao || null };
  }
  // Com Qase vinculado a API remota é a fonte oficial; não criar cadastro concorrente de casos na máquina.
  // As propostas continuam disponíveis no modo local e para revisão de sugestões dos agentes.
  async function novoCasoQase(e) {
    const vq = vinc(e, 'qase'); if (!vq) { avisar(tr('Qase não vinculado a este projeto.'), true); return; }
    const leitura = await api.servicoConsultar(e.id, 'qase', 'suites', { limite: 100 });
    if (!leitura.ok) { avisar(tr('Não foi possível consultar as suites do Qase: ') + leitura.error, true); return; }
    const suites = Array.isArray(leitura.data.dados) ? leitura.data.dados : [];
    const vj = vinc(e, 'jira'); const titulo = h('input', { id: 'qase-novo-titulo', maxlength: 255, required: true });
    const desc = h('textarea', { id: 'qase-novo-descricao', rows: 3, maxlength: 8000 });
    const pre = h('textarea', { id: 'qase-novo-pre', rows: 2, maxlength: 4000 });
    const suite = h('select', { id: 'qase-novo-suite' }, h('option', { value: '' }, tr('Sem suite (raiz do projeto)')), suites.map(s => h('option', { value: String(s.id) }, (s.title || tr('Suite')) + ' · #' + s.id)));
    const auto = h('select', { id: 'qase-novo-automacao' }, [['manual', 'Manual'], ['a-automatizar', 'Manual, a automatizar'], ['automatizado', 'Automatizado']].map(([k, v]) => h('option', { value: k }, tr(v))));
    const ticket = vj ? h('input', { id: 'qase-novo-ticket', maxlength: 40, placeholder: vj.recurso.chave + '-123', 'aria-label': tr('Ticket Jira de origem') }) : null;
    const passos = h('div', { id: 'qase-novo-passos', class: 'ds-lista' });
    const linha = () => {
      const acao = h('input', { class: 'passo-acao', maxlength: 2000, placeholder: tr('Ação'), 'aria-label': tr('Ação') });
      const dados = h('input', { class: 'passo-dados', maxlength: 2000, placeholder: tr('Dados'), 'aria-label': tr('Dados') });
      const esperado = h('input', { class: 'passo-esperado', maxlength: 2000, placeholder: tr('Resultado esperado'), 'aria-label': tr('Resultado esperado') });
      const no = h('div', { class: 'ds-cab-acoes ds-passo-linha' }, acao, dados, esperado, DS.acao('Remover', () => no.remove(), { compacto: true }));
      passos.append(no);
    };
    linha();
    const saida = h('div', { id: 'qase-novo-saida', role: 'status', 'aria-live': 'polite' });
    const salvar = DS.acao('Criar caso no Qase…', async () => {
      const chave = ticket?.value.trim().toUpperCase();
      if (titulo.value.trim().length < 3) { saida.replaceChildren(DS.alerta(tr('Informe um título com pelo menos 3 caracteres.'), 'aviso')); return; }
      if (chave && !(chave.startsWith(vj.recurso.chave + '-') && /^[0-9]+$/.test(chave.slice(vj.recurso.chave.length + 1)))) {
        saida.replaceChildren(DS.alerta(tr('O ticket deve pertencer ao projeto Jira vinculado.'), 'aviso')); return;
      }
      const p = { titulo: titulo.value.trim(), descricao: desc.value, preCondicoes: pre.value, automacao: auto.value,
        passos: [...passos.children].map(l => ({ acao: l.querySelector('.passo-acao').value, dados: l.querySelector('.passo-dados').value, esperado: l.querySelector('.passo-esperado').value })).filter(s => s.acao.trim()) };
      if (suite.value) p.suiteId = Number(suite.value);
      if (chave) p.ticket = chave;
      salvar.disabled = true;
      try {
        if (chave) {
          const ticketConfirmado = await api.servicoConsultar(e.id, 'jira', 'ticket', {}, chave);
          if (!ticketConfirmado.ok) {
            saida.replaceChildren(DS.alerta(tr('O ticket Jira não pôde ser confirmado no projeto vinculado: ') + ticketConfirmado.error, 'falha'));
            return;
          }
        }
        const r = await executarOperacao(e, 'qase.criar_caso', p);
        if (!r) return;
        if (r.estado !== 'CONFIRMADA') { saida.replaceChildren(painelResultado(r)); return; }
        const mem = memoriaDaTela('testes', e.id); delete mem.casos; delete mem.suites;
        if (chave && r.remoto?.detalhes?.ticket !== chave) {
          saida.replaceChildren(DS.alerta(tr('Caso criado no Qase, mas a associação ao Jira não foi confirmada. Abra o caso e tente associar o ticket novamente.'), 'aviso'));
          return;
        }
        if (chave && r.remoto?.id && vj) {
          const associado = await api.espacoAssociar(e.id, { de: { tipo: 'jira', id: chave, vinculoId: vj.id, origem: vj.recurso.instancia },
            para: { tipo: 'qase', id: String(r.remoto.id), vinculoId: vq.id, origem: vq.recurso.chave }, justificativa: 'Caso registrado no Qase a partir do ticket informado no Prumo' });
          if (!associado.ok && !String(associado.error || '').includes('TRACE_DUPLICATE')) {
            saida.replaceChildren(DS.alerta(tr('Caso criado no Qase e associado ao Jira, mas o mapa local de rastreabilidade não foi atualizado: ') + associado.error, 'aviso')); return;
          }
          await atualizarEspaco(e);
        }
        avisar(tr('Caso criado e confirmado no Qase.'));
        DS.fecharModal(); void mostrar('testes');
      } finally { salvar.disabled = false; }
    }, { id: 'qase-novo-salvar', primaria: true });
    DS.modal('Novo caso no Qase · ' + vq.recurso.chave, [
      DS.info('O caso será gravado no Qase vinculado, após confirmação nativa. O Prumo não mantém outra cópia do cadastro.'),
      leitura.data.proxima != null ? DS.alerta('Exibindo até 100 suites. Use a consulta avançada se a sua suite não aparecer.', 'aviso') : null,
      h('form', { class: 'ds-form', onsubmit: ev => ev.preventDefault() }, DS.campo('Título', titulo, { inteiro: true }), DS.campo('Suite', suite), DS.campo('Automação', auto),
        DS.campo('Descrição', desc, { inteiro: true }), DS.campo('Pré-condições', pre, { inteiro: true }),
        h('div', { class: 'ds-campo inteiro' }, h('span', {}, tr('Passos')), passos, DS.acao('Adicionar passo', linha, { compacto: true })),
        ticket ? DS.campo('Ticket Jira (opcional)', ticket, { inteiro: true }) : null),
      saida, DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), salvar)
    ], { tamanho: 'lg' });
    titulo.focus();
  }
  async function abrirCasoLocal(e, caso) {
    const repositorio = await api.repositorioLocal(e.id);
    if (!repositorio.ok) { avisar(repositorio.error, true); return; }
    const vj = vinc(e, 'jira');
    const vinculados = relacoesDe(e, ['caso-local'], caso.id).map(rel => outroLado(rel, ['caso-local'], caso.id));
    const locais = (await chamar(() => api.propostas(e.id)) || []).filter(p => p.tipo === 'bug' && p.origem === 'PESSOA' && p.estado !== 'DESCARTADA' && !p.remoto);
    const disponiveis = locais.filter(t => !vinculados.some(ref => ref.tipo === 'ticket-local' && ref.id === t.id));
    const lista = h('div', { id: 'caso-local-vinculos', class: 'ds-celula-nos' },
      vinculados.length ? vinculados.map(ref => ref.tipo === 'jira' ? noRef(e, ref, ref.id) : h('span', { class: 'ds-chip' }, 'Ticket local · ' + (locais.find(t => t.id === ref.id)?.titulo || ref.id.slice(0, 8)))) : h('span', { class: 'suave' }, tr('Nenhum ticket associado.')));
    const seletor = h('select', { id: 'caso-local-ticket' }, h('option', { value: '' }, tr('Selecionar ticket local')), disponiveis.map(t => h('option', { value: t.id }, t.titulo)));
    const entradaJira = vj ? h('input', { id: 'caso-local-jira', placeholder: vj.recurso.chave + '-123', maxlength: 40, 'aria-label': tr('Chave Jira') }) : null;
    const saida = h('div', { id: 'caso-local-saida', role: 'status', 'aria-live': 'polite' });
    const associar = async (ref) => {
      const d = { de: { tipo: 'caso-local', id: caso.id, origem: 'prumo' }, para: ref, justificativa: 'Associação declarada pela pessoa no repositório local' };
      const res = await api.espacoAssociar(e.id, d);
      if (!res.ok) { saida.replaceChildren(DS.alerta(res.error, 'falha')); return; }
      const atualizado = await atualizarEspaco(e); void abrirCasoLocal(atualizado, caso);
    };
    const passos = Array.isArray(caso.dados.passos) ? caso.dados.passos : [];
    const [cat, aut] = await Promise.all([api.testesCatalogo(e.id), api.espacoAutomacoes(e.id)]);
    const autoLista = vinculados.filter(ref => ref.tipo === 'automacao');
    const autoOpcoes = [...((aut.ok && aut.data.capacidades) || []).map(x => [x, tr('Automação') + ' · ' + x]),
      ...((cat.ok && cat.data?.catalogo?.features) || []).flatMap(f => f.testes.map(t => [f.arquivo + ':' + t.linha, f.nome + ' · ' + t.titulo]))];
    DS.modal('Caso local · ' + caso.titulo, h('div', { class: 'ds-detalhe' },
      h('section', { class: 'ds-detalhe-main' },
        DS.bloco('Descrição', DS.texto(caso.dados.descricao, 'Sem descrição.')),
        DS.bloco('Pré-condições', DS.texto(caso.dados.preCondicoes, 'Sem pré-condições.')),
        DS.bloco(tr('Passos ({n})', { n: passos.length }), passos.length ? DS.tabela({ colunas: ['#', 'Passo', 'Dados de teste', 'Resultado esperado'], linhas: passos.map((s, i) => ({ celulas: [String(i + 1), s.formato === 'bdd' ? h('span', {}, h('span', { class: 'rep-passo-bdd' }, s.palavra || ''), s.acao) : s.acao, s.dados || '—', s.formato === 'bdd' ? '—' : (s.esperado || '—')] })) }) : h('p', { class: 'suave' }, tr('Nenhum passo cadastrado.'))),
        caso.dados.posCondicoes ? DS.bloco('Pós-condições', DS.texto(caso.dados.posCondicoes)) : null,
        DS.bloco('Automação e features', blocoAutomacaoLocal(e, caso, autoLista, autoOpcoes, associar, saida)),
        DS.bloco('Tickets relacionados', lista), saida),
      h('aside', {},
        DS.meta([['Origem', DS.origem('prumo', 'Prumo · local')], ['Estado', 'Caso local'], ['Criado por', caso.criadoPor || null], ['Tags', (caso.dados.tags || []).map(t => '@' + t).join(', ') || null], ['Suíte', repositorio.data.suites.find(s => s.id === caso.suiteLocalId)?.titulo || 'Sem suíte'], ['Automação', caso.dados.automacao || 'manual'], ['Criado', hora(caso.criadaEm)]]),
        DS.acao('Editar caso', () => DS.modal('Editar caso local', formularioProposta(e, caso, () => { DS.fecharModal(); void mostrar('testes'); }, repositorio.data.suites), { tamanho: 'md' }), { id: 'caso-local-editar' }),
        disponiveis.length ? DS.bloco('Vincular ticket local', h('div', { class: 'ds-cab-acoes' }, seletor, DS.acao('Associar', () => {
          if (seletor.value) void associar({ tipo: 'ticket-local', id: seletor.value, origem: 'prumo' });
        }, { id: 'caso-local-associar' }))) : null,
        entradaJira ? DS.bloco('Vincular ticket do Jira', h('div', { class: 'ds-cab-acoes' }, entradaJira, DS.acao('Associar Jira', () => {
          const chave = entradaJira.value.trim().toUpperCase();
          if (!chave.startsWith(vj.recurso.chave + '-') || !/^[0-9]+$/.test(chave.slice(vj.recurso.chave.length + 1))) {
            saida.replaceChildren(DS.alerta('Informe uma chave do projeto Jira vinculado.', 'aviso')); return;
          }
          void (async () => {
            const verificado = await api.servicoConsultar(e.id, 'jira', 'ticket', {}, chave);
            if (!verificado.ok) {
              saida.replaceChildren(DS.alerta('Não foi possível confirmar o ticket no Jira: ' + verificado.error, 'falha'));
              return;
            }
            await associar({ tipo: 'jira', id: chave, vinculoId: vj.id, origem: vj.recurso.instancia });
          })();
        }, { id: 'caso-local-associar-jira' }))) : null)),
    { tamanho: 'lg', subtitulo: [DS.origem('prumo', 'Repositório local')] });
  }
  /** Liga o cenário local a uma automação (capability) ou a um teste/feature lido do código; não comprova execução. */
  function blocoAutomacaoLocal(e, caso, ligadas, opcoes, associar, saida) {
    const seletor = h('select', { id: 'caso-local-automacao', 'aria-label': tr('Automação ou feature') }, h('option', { value: '' }, tr('Selecionar automação ou feature')), opcoes.filter(([v]) => !ligadas.some(a => a.id === v)).map(([v, t]) => h('option', { value: v }, t)));
    return h('div', { class: 'ds-acoes-col' },
      ligadas.length ? h('div', { class: 'ds-celula-nos' }, ligadas.map(a => h('span', { class: 'ds-chip', 'data-tom': 'info' }, a.id))) : h('p', { class: 'suave' }, tr('Nenhuma automação ou feature vinculada.')),
      opcoes.length ? h('div', { class: 'ds-cab-acoes' }, seletor, DS.acao('Vincular', () => { if (seletor.value) void associar({ tipo: 'automacao', id: seletor.value, origem: 'qa.project.json' }); }, { id: 'caso-local-vincular-automacao', compacto: true }))
        : DS.info('Vincule uma pasta de código em Projetos para ligar este cenário a automações e features.'),
      DS.info('O vínculo registra a sua decisão. Só um resultado registrado comprova a execução.'));
  }
  async function novaProposta(e) {
    const local = !vinc(e, 'qase');
    const r = local ? await api.repositorioLocal(e.id) : null;
    if (r && !r.ok) { avisar(r.error, true); return; }
    DS.modal(local ? 'Novo caso local' : 'Nova proposta de caso', formularioProposta(e, null, () => { DS.fecharModal(); void mostrar('testes'); }, r?.data?.suites || []), { tamanho: 'md' });
  }
  // Propostas em revisão: rascunhos locais de casos e bugs. Com o Qase vinculado e a escrita habilitada, depois de revisadas podem ser enviadas para lá;
  // sem o Qase, continuam como casos manuais deste computador.
  async function telaPropostas(e, mem, corpo, soPendentes = false) {
    const slot = h('div', { id: 'pr-slot' }); const propostas = h('div', { id: 'pr-lista' });
    corpo.append(DS.secao('Propostas em revisão', [slot, propostas], { acoes: [DS.info(vinc(e, 'qase') ? 'Rascunhos anteriores ou sugeridos por agentes. Para criar um caso novo, use Novo caso no Qase; nenhuma proposta é enviada sem revisão.' : 'Casos locais em rascunho e sugestões para revisão. Nada é enviado a um serviço externo.')] }));
    const perm = await escritaDoProjeto(e); const ps = await chamar(() => api.propostas(e.id)); const suitesLocais = (await chamar(() => api.repositorioLocal(e.id)))?.suites || []; const vivas = (ps || []).filter(p => (soPendentes ? p.estado === 'RASCUNHO' || p.estado === 'REVISADA' : p.estado !== 'DESCARTADA') && (vinc(e, 'qase') || p.tipo === 'bug' || p.origem !== 'PESSOA'));
    if (!vivas.length) propostas.append(DS.estadoTela('vazio', 'Nenhuma proposta em revisão', null, [], { id: 'pr-vazia', compacto: true })); for (const p of vivas) propostas.append(cartaoProposta(e, p, perm, () => mostrar('testes'), suitesLocais));
  }
  function novaSuite(e, esc) {
    const titulo = h('input', { id: 'su-titulo', maxlength: 255 }); const saida = h('div', { id: 'ts-saida' });
    DS.modal('Nova suite no Qase', [!esc ? DS.alerta('Escrita no Qase desligada. Habilite em Projetos para criar suites.', 'aviso', 'cadeado') : null, h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Título da suite', titulo, { inteiro: true })), saida,
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Criar suite…', async () => { const r = await executarOperacao(e, 'qase.criar_suite', { titulo: titulo.value }); if (r) { saida.replaceChildren(painelResultado(r)); if (r.estado === 'CONFIRMADA') delete memoriaDaTela('testes', e.id).suites; } }, { id: 'su-criar', primaria: true, desabilitado: !esc }))], { tamanho: 'sm' });
    titulo.focus();
  }
  /** Edita título e descrição de uma suíte do Qase (operação com confirmação nativa); só muda o que foi alterado. */
  function editarSuiteQase(e, suite) {
    const titulo = h('input', { id: 'su-ed-titulo', maxlength: 255, value: suite.titulo }); const descricao = h('textarea', { id: 'su-ed-descricao', rows: 4, maxlength: 4000 }); descricao.value = suite.descricao || ''; const saida = h('div', { id: 'su-ed-saida', 'aria-live': 'polite' });
    DS.modal('Editar suíte no Qase', [h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Título da suíte', titulo, { inteiro: true }), DS.campo('Descrição', descricao, { inteiro: true })), saida,
      DS.rodape(h('span', { class: 'ds-form-msg' }, tr('A alteração vai ao Qase após a confirmação nativa.')), DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Salvar no Qase…', async () => {
        const p = { suiteId: Number(suite.id) }; if (titulo.value.trim() !== suite.titulo) p.titulo = titulo.value.trim(); if (descricao.value !== (suite.descricao || '')) p.descricao = descricao.value;
        if (Object.keys(p).length === 1) { saida.replaceChildren(DS.alerta(tr('Nenhuma alteração para salvar.'), 'aviso')); return; }
        if (p.titulo !== undefined && p.titulo.length < 2) { saida.replaceChildren(DS.alerta(tr('O título precisa de pelo menos 2 caracteres.'), 'aviso')); titulo.focus(); return; }
        const r = await executarOperacao(e, 'qase.editar_suite', p); if (!r) return; if (r.estado === 'CONFIRMADA') { delete memoriaDaTela('testes', e.id).suites; DS.fecharModal(); void mostrar('testes'); } else saida.replaceChildren(painelResultado(r));
      }, { id: 'su-ed-salvar', primaria: true }))], { tamanho: 'md' });
    titulo.focus();
  }
  /** Apaga do Qase uma suíte vazia (a operação confere de novo no Qase e pede a confirmação nativa). */
  async function apagarSuiteQase(e, suite) {
    const r = await executarOperacao(e, 'qase.apagar_suite', { suiteId: Number(suite.id) }); if (!r) return;
    if (r.estado === 'CONFIRMADA') { delete memoriaDaTela('testes', e.id).suites; avisar(tr('Suíte apagada do Qase.')); void mostrar('testes'); } else DS.modal('Apagar suíte no Qase', [painelResultado(r), DS.rodape(DS.acao('Fechar', () => DS.fecharModal()))], { tamanho: 'sm' });
  }
  function formularioSuiteLocal(e, suites, atual = null, paiInicial = null) {
    const titulo = h('input', { id: 'suite-local-titulo', maxlength: 255, value: atual?.titulo || '' });
    const descricao = h('textarea', { id: 'suite-local-descricao', rows: 3, maxlength: 4000 }, atual?.descricao || '');
    const pai = h('select', { id: 'suite-local-pai', 'aria-label': tr('Suíte pai') },
      h('option', { value: '' }, tr('Raiz do projeto')), suites.filter(s => s.id !== atual?.id).map(s => h('option', { value: s.id, selected: s.id === (atual?.paiId ?? paiInicial) }, s.titulo)));
    const saida = h('div', { id: 'suite-local-saida', role: 'status', 'aria-live': 'polite' });
    const salvar = DS.acao(atual ? 'Salvar alterações' : 'Criar suíte local', async () => {
      salvar.disabled = true;
      try {
        const r = await api.suiteLocalSalvar({ espacoId: e.id, ...(atual ? { id: atual.id } : {}), titulo: titulo.value.trim(),
          descricao: descricao.value, paiId: pai.value || null });
        if (!r.ok) { saida.replaceChildren(DS.alerta(textoErro(r.error), 'falha')); return; }
        avisar(tr('Suíte salva neste computador.')); DS.fecharModal(); void mostrar('testes');
      } finally { salvar.disabled = false; }
    }, { id: 'suite-local-salvar', primaria: true });
    DS.modal(atual ? 'Editar suíte local' : 'Nova suíte local', [
      h('form', { class: 'ds-form', onsubmit: ev => ev.preventDefault() },
        DS.campo('Título', titulo, { inteiro: true }), DS.campo('Descrição', descricao, { inteiro: true }), DS.campo('Suíte pai', pai)),
      saida, DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), salvar)
    ], { tamanho: 'md', subtitulo: DS.info('Suíte exclusiva deste projeto. Nada é enviado ao Qase.', { rotulo: 'Sobre esta suíte local' }) });
    titulo.focus();
  }
  async function telaCasosLocais(e, _mem, corpo) {
    if (vinc(e, 'qase')) return; // Qase é a fonte única dos casos no modo conectado.
    const r = await api.repositorioLocal(e.id);
    const casos = r.ok ? r.data.casos : [];
    const suites = r.ok ? r.data.suites : [];
    memoriaDaTela('testes', e.id).totalCasosLocais = casos.length;
    corpo.append(DS.secao('Suítes locais', [
      DS.barra(DS.acao('Nova suíte local', () => formularioSuiteLocal(e, suites), { id: 'suite-local-nova', icone: 'mais' })),
      !r.ok ? DS.estadoTela('erro', 'Não foi possível consultar as suítes locais', r.error) :
      suites.length ? DS.tabela({ id: 'suites-locais', colunas: ['Suíte', 'Pai', 'Casos'], linhas: suites.map(s => ({
        attrs: { 'data-suite-local': s.id }, abrir: () => formularioSuiteLocal(e, suites, s), rotuloAcessivel: tr('Editar suíte local') + ' ' + s.titulo,
        celulas: [s.titulo, suites.find(p => p.id === s.paiId)?.titulo || '—', String(casos.filter(c => c.suiteLocalId === s.id).length)] })) }) :
        DS.estadoTela('vazio', 'Nenhuma suíte local', 'Crie uma suíte para organizar seus casos.', [], { compacto: true })
    ]));
    corpo.append(DS.secao('Casos do repositório local', [
      DS.info('Sem Qase vinculado: os casos ficam neste computador e pertencem somente ao projeto selecionado.'),
      !r.ok ? DS.estadoTela('erro', 'Não foi possível ler os casos locais', r.error) :
      casos.length ? DS.tabela({ id: 'casos-locais', colunas: ['Caso', 'Suíte', 'Automação', 'Passos', 'Atualizado'], linhas: casos.map(c => ({
        attrs: { 'data-caso-local': c.id }, abrir: () => abrirCasoLocal(e, c), rotuloAcessivel: tr('Abrir caso local') + ' ' + c.titulo,
        celulas: [h('span', {}, c.titulo), suites.find(s => s.id === c.suiteLocalId)?.titulo || '—', c.dados.automacao || 'manual', String(c.dados.passos?.length || 0), hora(c.atualizadaEm)] })) }) :
        DS.estadoTela('vazio', 'Nenhum caso local cadastrado', 'Use Novo caso local para criar o primeiro.', [], { compacto: true })
    ]));
  }
  const RESULTADOS_MANUAIS = [['PASS', 'Aprovado'], ['FAIL', 'Reprovado'], ['BLOCKED', 'Bloqueado'], ['SKIPPED', 'Pulado'], ['INVALID', 'Inválido']];
  function marcaDoAndamento(inicio, resultadoEm) {
    if (!inicio) return [];
    const ativo = !resultadoEm || Date.parse(inicio.em) > Date.parse(resultadoEm);
    return [h('span', { class: 'ds-chips', title: tr('Iniciado em') + ' ' + hora(inicio.em) }, DS.avatar(inicio.por), h('span', { class: 'ds-sub' }, inicio.por.nome), ativo ? DS.chip('Em andamento', 'info') : null)];
  }
  /** Descrição, pré-condições e passos do caso: do repositório do Prumo ou do Qase. Devolve null quando a leitura falha (o aviso já foi mostrado). */
  async function dadosDoCasoDaRun(e, caso) {
    if (caso.casoLocalId) {
      const r = await chamar(() => api.repositorioLocal(e.id));
      if (!r) return null;
      const dados = r.casos.find(c => c.id === caso.casoLocalId)?.dados || {};
      return { dados, passos: (dados.passos || []).map(p => ({ acao: p.acao, esperado: p.esperado, dados: p.dados })) };
    }
    if (caso.casoId < 1e9 && vinc(e, 'qase')) {
      const r = await chamar(() => api.servicoConsultar(e.id, 'qase', 'caso', {}, String(caso.casoId)));
      if (!r) return null;
      return { dados: { descricao: r.dados.description, preCondicoes: r.dados.preconditions }, passos: (r.dados.steps || []).map(p => ({ acao: p.action, esperado: p.expected_result, dados: p.data })) };
    }
    return { dados: {}, passos: [] };
  }
  /** O fluxo de executar um caso em quatro passos, no alto do formulário de resultado. */
  const guiaDoFluxo = () => DS.bloco('Como executar este caso', h('ol', { class: 'qs-fluxo' }, ['Leia a descrição e os passos do caso.', 'Faça o teste no sistema.', 'Escolha o resultado; se não passou, descreva o que viu.', 'Salve: o próximo caso pendente abre sozinho.'].map((t) => h('li', {}, tr(t)))));
  const blocoDoCaso = (dados, passos) => [
    dados.descricao ? DS.bloco('Descrição', DS.texto(dados.descricao)) : null,
    dados.preCondicoes ? DS.bloco('Pré-condições', DS.texto(dados.preCondicoes)) : null,
    passos.length ? DS.bloco('Passos', h('ol', { class: 'qs-passos' }, passos.map((p, i) => h('li', {}, h('span', {}, String(i + 1)), h('div', {}, h('strong', {}, p.acao), p.dados ? h('p', { class: 'ds-sub' }, tr('Dados: {d}', { d: p.dados })) : null, p.esperado ? h('p', { class: 'ds-sub' }, tr('Esperado: {r}', { r: p.esperado })) : null))))) : null];
  /** Aba Execução do painel: o caso como está (resultado atual, quem executou, descrição e passos), sem editar nada. `l` é a linha da página da run. */
  async function execucaoDoCaso(e, run, l) {
    const lido = await dadosDoCasoDaRun(e, l.c); if (!lido) return [DS.estadoTela('erro', 'Não foi possível abrir o caso', 'Tente de novo em instantes.', [], { compacto: true })];
    const r = l.c.resultado;
    return [h('div', { class: 'ds-chips' }, chipDoStatus(l.status), DS.chip(l.c.capability ? tr('Automação: {c}', { c: l.c.capability }) : 'Manual'), DS.chip(l.c.publicado ? 'Publicado' : 'Local'), ...marcaDoAndamento(l.inicio, r?.em)),
      r && r.status !== 'NOT_RUN' ? DS.bloco('Resultado', h('div', {}, h('p', {}, [r.por, r.origem === 'MANUAL' ? tr('Manual') : tr('Automatizado'), hora(r.em)].filter(Boolean).join(' · ')), r.comentario ? DS.texto(r.comentario) : null)) : DS.info('Este caso ainda não tem resultado. Use "Enviar resultado" para declarar um.'),
      ...blocoDoCaso(lido.dados, lido.passos)].filter(Boolean);
  }
  /** Formulário de resultado do caso, desenhado em `alvo`. `aoSalvar(seguinte)` recebe o próximo caso manual pendente quando a pessoa pede para avançar. */
  async function executarCasoLocal(e, run, caso, { alvo, statusInicial = null, aoSalvar }) {
    const protegido = caso.resultado?.origem === 'EXECUCAO' && caso.resultado.status !== 'NOT_RUN';
    const podeEditar = !window.PrumoConta?.soVer('testes') && !protegido;
    const iniciar = podeEditar && (!caso.resultado || caso.resultado.status === 'NOT_RUN');
    const tentarDeNovo = () => executarCasoLocal(e, run, caso, { alvo, statusInicial, aoSalvar });
    const falhou = () => alvo.replaceChildren(DS.estadoTela('erro', 'Não foi possível abrir o caso', 'Confira a conexão e tente de novo.', [DS.acao('Tentar novamente', () => { alvo.replaceChildren(DS.carregando()); return tentarDeNovo(); }, { icone: 'atualizar' })], { compacto: true }));
    const andamentos = await chamar(() => api.runAndamento(e.id, run.id, iniciar ? caso.casoId : undefined));
    if (!andamentos) return falhou();
    const inicio = andamentos.find(i => i.casoId === caso.casoId) || (iniciar ? andamentos[0] : null);
    const lido = await dadosDoCasoDaRun(e, caso); if (!lido) return falhou();
    let status = statusInicial || (RESULTADOS_MANUAIS.some(([s]) => s === caso.resultado?.status) ? caso.resultado.status : null);
    const comentario = h('textarea', { id: 'manual-comentario', rows: 3, maxlength: 2000, 'aria-label': tr('Resultado observado'), placeholder: tr('Descreva o resultado observado') });
    comentario.value = caso.resultado?.comentario || '';
    const erro = h('p', { role: 'alert', class: 'ds-sub' });
    const escolha = h('div', { class: 'qs-resultados', role: 'group', 'aria-label': tr('Resultado') });
    const botoes = RESULTADOS_MANUAIS.map(([s, t]) => h('button', { type: 'button', class: 'qs-resultado', 'data-status': s.toLowerCase(), disabled: !podeEditar, 'aria-pressed': String(status === s), onclick: () => { status = s; botoes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.status === s.toLowerCase()))); salvar.disabled = false; } }, tr(t)));
    escolha.append(...botoes);
    const proximo = h('input', { type: 'checkbox', id: 'manual-proximo', checked: true });
    let salvando = false;
    const salvar = DS.acao('Salvar resultado', async () => {
      if (!status || salvando) return;
      if (!['PASS', 'SKIPPED'].includes(status) && comentario.value.trim().length < 3) { erro.textContent = tr('Descreva o que aconteceu (mínimo de 3 caracteres).'); comentario.focus(); return; }
      salvando = true; salvar.disabled = true;
      try {
        const r = await chamar(() => api.runResultado(run.id, caso.casoId, status, comentario.value));
        if (!r || r.canceled) return;
        delete memoriaDaTela('testes', e.id).runsLocais;
        const seguinte = r.run.casos.find(c => c.casoId !== caso.casoId && (!c.resultado || c.resultado.status === 'NOT_RUN') && !c.capability);
        await aoSalvar(proximo.checked ? seguinte : null);
      } finally { salvando = false; salvar.disabled = !podeEditar || !status; }
    }, { id: 'manual-salvar', primaria: true, desabilitado: !podeEditar || !status });
    alvo.replaceChildren(...[h('div', { class: 'ds-chips' }, DS.chip('Caso ' + caso.casoId), DS.chip(caso.resultado?.status || 'Ainda não testado'), ...marcaDoAndamento(inicio, caso.resultado?.em)),
      podeEditar ? guiaDoFluxo() : null,
      ...blocoDoCaso(lido.dados, lido.passos),
      protegido ? DS.info('Este caso tem resultado de automação. Execute novamente a automação para atualizar o resultado.') : null,
      escolha, comentario, erro, h('label', { class: 'ds-chips' }, proximo, tr('Avançar para o próximo caso manual não testado')), salvar].filter(Boolean));
  }
  async function novoPlano(e, esc) {
    const mem = memoriaDaTela('testes', e.id); const casos = mem.casos || (mem.casos = await carregarQase(e, mem, 'casos'));
    if (casos.erro) {
      DS.modal('Novo plano no Qase', DS.estadoTela('erro', 'Não foi possível consultar os casos do Qase', casos.erro,
        [DS.acao('Tentar novamente', async () => { delete mem.casos; await novoPlano(e, esc); }, { icone: 'atualizar' })]));
      return;
    }
    const titulo = h('input', { id: 'plano-titulo', maxlength: 255 }); const marcados = new Set(); const saida = h('div', { id: 'plano-saida' });
    const busca = h('input', { id: 'plano-casos-busca', type: 'search', placeholder: tr('Buscar casos'), 'aria-label': tr('Buscar casos'), maxlength: 120 });
    const lista = h('div', { class: 'ds-opcoes coluna', id: 'plano-casos' }); const pagina = h('div', { class: 'ds-paginacao', id: 'plano-casos-pagina' });
    const contador = h('span', { class: 'ds-sub', id: 'plano-casos-contador', role: 'status', 'aria-live': 'polite' });
    let paginaAtual = 1; const porPagina = 100;
    const desenharCasos = () => {
      const q = paraBusca(busca.value.trim());
      const filtrados = casos.itens.filter((c) => !q || paraBusca(`${c.id} ${c.title}`).includes(q));
      const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina)); paginaAtual = Math.min(paginaAtual, totalPaginas);
      const visiveis = filtrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina);
      contador.textContent = tr('{n} caso(s) · {m} selecionado(s)', { n: filtrados.length, m: marcados.size });
      lista.replaceChildren(...visiveis.map((c) => h('label', {}, h('input', { type: 'checkbox', 'data-caso': c.id, checked: marcados.has(String(c.id)), onchange: (ev) => { if (ev.target.checked) marcados.add(String(c.id)); else marcados.delete(String(c.id)); desenharCasos(); } }), `${c.id} · ${c.title}`)));
      pagina.replaceChildren(totalPaginas > 1 ? DS.acao(tr('Anterior'), () => { paginaAtual--; desenharCasos(); }, { compacto: true, desabilitado: paginaAtual === 1 }) : null, h('span', {}, tr('Página {n} de {m}', { n: paginaAtual, m: totalPaginas })), totalPaginas > 1 ? DS.acao(tr('Próxima'), () => { paginaAtual++; desenharCasos(); }, { compacto: true, desabilitado: paginaAtual === totalPaginas }) : null);
    };
    busca.addEventListener('input', () => { paginaAtual = 1; desenharCasos(); }); desenharCasos();
    DS.modal('Novo plano no Qase', [!esc ? DS.alerta('Escrita no Qase desligada. Habilite em Projetos para criar planos.', 'aviso', 'cadeado') : null, h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Título do plano', titulo, { inteiro: true }),
      h('div', { class: 'ds-campo inteiro' }, h('div', { class: 'plano-casos-cab' }, h('span', {}, tr('Casos ({n})', { n: casos.itens.length })), contador), casos.itens.length ? h('div', { class: 'plano-casos-selecao' }, busca, lista, pagina) : h('p', { class: 'suave' }, vinc(e, 'qase') ? tr('Nenhum caso retornado pelo Qase.') : tr('Nenhum teste encontrado no código. Vincule a pasta do repositório ou conecte o Qase.')))), saida,
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Criar plano…', async () => { const r = await executarOperacao(e, 'qase.criar_plano', { titulo: titulo.value || 'Plano Prumo', casos: [...marcados].map(Number) }); if (r) { saida.replaceChildren(painelResultado(r)); if (r.estado === 'CONFIRMADA') delete mem.planos; } }, { id: 'plano-criar', primaria: true, desabilitado: !esc }))], { tamanho: 'md' });
  }
  // ---- Runs: locais (preparadas no Prumo) e do Qase ----
  // Códigos de estado de run documentados pela API do Qase; código desconhecido aparece como está.
  const ESTADO_QASE_TEXTO = { 0: 'Ativa', 1: 'Concluída', 2: 'Interrompida', 3: 'Em andamento' };
  const ESTADO_QASE_TOM = { 0: 'info', 1: 'ok', 2: 'aviso', 3: 'info' };
  const estadoRunQase = (x) => { const c = DS.chip(x.status_text || ESTADO_QASE_TEXTO[x.status] || tr('Estado {s}', { s: x.status }), ESTADO_QASE_TOM[x.status]); c.title = tr('Código do Qase: {s}', { s: x.status }); return c; };
  const contar = (r) => { const s = r.casos.map((c) => c.resultado?.status ?? 'NOT_RUN'); const n = (x) => s.filter((y) => y === x).length; return { total: s.length, pass: n('PASS'), fail: n('FAIL'), blocked: n('BLOCKED'), skipped: n('SKIPPED'), invalid: n('INVALID'), notRun: n('NOT_RUN') }; };
  function barraResultado(c, { compacta = false } = {}) {
    const t = Math.max(1, c.total); const seg = (n, v) => { const s = h('span'); s.style.width = (n / t) * 100 + '%'; s.style.background = `var(${v})`; return s; };
    const descricao = `${c.pass} PASS \u00b7 ${c.fail} FAIL \u00b7 ${c.blocked} BLOCKED \u00b7 ${c.notRun} NOT_RUN \u00b7 ${c.skipped || 0} SKIPPED \u00b7 ${c.invalid || 0} INVALID`;
    const legenda = compacta ? [['pass', '\u2713', c.pass, 'PASS'], ['fail', '\u00d7', c.fail, 'FAIL'], ['blocked', '!', c.blocked, 'BLOCKED'], ['not-run', '\u25cb', c.notRun, 'NOT_RUN']].map(([estado, icone, n, titulo]) => h('span', { 'data-resultado': estado, title: titulo, 'aria-hidden': 'true' }, icone + ' ' + n)) : descricao;
    return h('div', { class: 'ds-coluna' }, h('div', { class: 'ds-progresso', role: 'img', 'aria-label': descricao }, seg(c.pass, '--ok'), seg(c.fail, '--falha'), seg(c.blocked, '--aviso'), seg(c.notRun, '--linha'), seg(c.skipped || 0, '--suave'), seg(c.invalid || 0, '--acento')), h('span', { class: 'ds-sub' }, legenda));
  }
  // Runs = tudo o que roda ou rodou: execuções locais (manuais e agendadas), runs preparadas no Prumo e runs do Qase, numa lista só.
  /** Linha no mesmo formato da lista de casos do repositório: ícone de origem (Q = Qase, P = Prumo), título com detalhes e o resultado à direita. */
  function linhaRep({ origem, titulo, sub, lado, abrir, rotulo, attrs }) {
    const ativar = (ev) => { if (ev.type === 'click' || ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(); } };
    return h('div', { class: 'rep-linha', role: 'button', tabindex: 0, 'aria-label': rotulo, onclick: ativar, onkeydown: ativar, ...(attrs || {}) },
      h('span', { class: 'rep-tipo', 'data-origem': origem, title: origem === 'qase' ? tr('Do Qase') : tr('Escrito no Prumo') }, origem === 'qase' ? 'Q' : 'P'),
      h('div', { class: 'rep-titulo' }, h('strong', {}, h('span', { class: 'rep-t' }, titulo)), sub ? h('span', { class: 'ds-sub' }, sub) : null), lado || null);
  }
  const listaDeRuns = (linhas, id) => h('div', { class: 'rep-lista', id: id || 'runs-lista' }, linhas.map(linhaRep));
  const resultadoDaRun = (barra, estadoRun) => h('div', { class: 'ds-run-lado' }, barra, estadoRun);
  function passaFiltroRun(linha, filtro) {
    const busca = paraBusca(String(filtro.busca || '').trim());
    const texto = paraBusca(String(linha.texto || ''));
    if (busca && !texto.includes(busca)) return false;
    if (filtro.origem && linha.origem !== filtro.origem) return false;
    if (filtro.status && !linha.statuses.some((s) => s.valor === filtro.status)) return false;
    if (filtro.ambiente && linha.ambiente !== filtro.ambiente) return false;
    if (filtro.de && (!linha.data || linha.data < filtro.de)) return false;
    if (filtro.ate && (!linha.data || linha.data > filtro.ate)) return false;
    return true;
  }
  async function telaRuns(e, mem, corpo, esc) {
    const vq = e ? vinc(e, 'qase') : null; const rotinaId = estado.filtroExec?.rotinaId;
    const destinoDaLista = { corpo, voltar: () => { corpo.replaceChildren(); return telaRuns(e, mem, corpo, esc); } };
    // Uma run do Prumo aberta (pela lista, ao preparar ou vindo da página da run do Qase) ocupa a área no lugar da lista.
    if (e && mem.runAberta) return abrirRunLocal(e, mem.runAberta, esc, destinoDaLista);
    const area = h('div', { id: 'runs-area' }, DS.esqueleto(5)); const fonte = h('div');
    const filtro = mem.filtrosRuns || (mem.filtrosRuns = { busca: '', origem: '', status: '', ambiente: '', de: '', ate: '', aberto: false });
    const busca = DS.busca({ id: 'runs-busca', placeholder: 'Buscar runs', rotulo: 'Buscar runs por título ou ID', valor: filtro.busca });
    const origem = DS.selecao({ id: 'runs-filtro-origem', rotulo: 'Origem', opcoes: [['', 'Todas as origens'], ['exec', 'Execuções'], ['prumo', 'Runs do Prumo'], ['qase', 'Runs do Qase']], valor: filtro.origem, aoMudar: (v) => { filtro.origem = v; desenhar(); } });
    const status = DS.selecao({ id: 'runs-filtro-status', rotulo: 'Status ou resultado', opcoes: [['', 'Todos os status']], valor: filtro.status, aoMudar: (v) => { filtro.status = v; desenhar(); } });
    const ambiente = DS.selecao({ id: 'runs-filtro-ambiente', rotulo: 'Ambiente', opcoes: [['', 'Todos os ambientes']], valor: filtro.ambiente, aoMudar: (v) => { filtro.ambiente = v; desenhar(); } });
    const de = h('input', { id: 'runs-filtro-de', type: 'date', value: filtro.de, 'aria-label': tr('Data inicial'), onchange: (ev) => { filtro.de = ev.target.value; desenhar(); } });
    const ate = h('input', { id: 'runs-filtro-ate', type: 'date', value: filtro.ate, 'aria-label': tr('Data final'), onchange: (ev) => { filtro.ate = ev.target.value; desenhar(); } });
    const resumoFiltros = h('span', { class: 'ds-sub', id: 'runs-filtro-contagem', role: 'status', 'aria-live': 'polite' });
    const ajudaFiltros = DS.info(e ? tr('Filtros limitados ao espaço selecionado: {n}. Aplicados aos resultados carregados.', { n: e.nome }) : tr('Filtros aplicados aos resultados carregados.'));
    function limparFiltros() {
      Object.assign(filtro, { busca: '', origem: '', status: '', ambiente: '', de: '', ate: '' });
      busca.input.value = ''; origem.value = ''; status.value = ''; ambiente.value = ''; de.value = ''; ate.value = '';
      desenhar();
    }
    const filtros = h('details', { class: 'ds-recolher runs-filtros', open: filtro.aberto, ontoggle: (ev) => { filtro.aberto = ev.currentTarget.open; } },
      h('summary', {}, tr('Filtros avançados'), ajudaFiltros),
      DS.barra(busca.no, origem, status, ambiente),
      h('div', { class: 'ds-form runs-filtros-periodo' }, DS.campo('Data inicial', de), DS.campo('Data final', ate)),
      DS.barra(resumoFiltros, DS.acao('Limpar filtros', limparFiltros, { id: 'runs-filtros-limpar', compacto: true })));
    if (rotinaId) corpo.append(DS.barra(DS.acao('Limpar filtro de rotina', () => { delete estado.filtroExec.rotinaId; void mostrar('runs'); }, { id: 'runs-limpar-rotina', compacto: true })));
    corpo.append(filtros, fonte, area);
    busca.input.addEventListener('input', () => { filtro.busca = busca.input.value; desenhar(); });
    let dados = null;
    function desenhar() {
      if (!dados) return;
      const { rl, remotas, execs } = dados; const passa = (origem) => !rotinaId || origem === 'exec';
      const ambienteECasos = (amb, n) => [amb && amb !== '—' ? amb : null, n ? tr('{n} caso(s)', { n }) : null];
      const dataLocal = (valor) => { const d = new Date(valor); return Number.isFinite(d.getTime()) ? [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') : ''; };
      const statusDaLinha = (valor) => [...new Set(valor.filter((x) => x != null && x !== '').map(String))].map((v) => ({ valor: v, rotulo: tr(v) }));
      const linhasExec = execs.filter(() => passa('exec')).map((x) => { const r = x.resultado; const c = r?.contagem && r.contagem.pass + r.contagem.fail + r.contagem.blocked + r.contagem.notRun ? r.contagem : null; const total = c ? c.pass + c.fail + c.blocked + c.notRun : 0;
        return { origem: 'local', attrs: { 'data-exec': x.id }, abrir: () => window.PrumoOperacao.abrirExecucao(x), rotulo: tr('Abrir execução {n}', { n: x.rotina }), titulo: x.rotina,
          sub: [x.ticket, x.id.slice(0, 8), e ? null : x.projeto, x.origem === 'AGENDA' ? 'Agenda' : 'Manual', rotuloTipo(x.tipo), hora(x.inicio || x.criadoEm)].filter(Boolean).join(' · '),
          lado: resultadoDaRun(c ? barraResultado({ total, pass: c.pass, fail: c.fail, blocked: c.blocked, notRun: c.notRun }, { compacta: true }) : null, selo(r?.status || x.estado)),
          filtro: { origem: 'exec', texto: [x.rotina, x.id, x.ticket, x.projeto, x.ambiente, x.resultado?.status, x.estado].filter(Boolean).join(' '), ambiente: x.ambiente || '', data: dataLocal(x.inicio || x.criadoEm), statuses: statusDaLinha([r?.status, x.estado]) } }; });
      const linhasPrumo = rl.filter(r => passa('prumo') && !remotas.itens.some(x => Number(x.id) === r.runIdRemoto)).map((r) => { const c = contar(r);
        return { origem: 'local', attrs: { 'data-run': r.id }, abrir: () => r.runIdRemoto ? abrirRunQase(e, { id: r.runIdRemoto, title: r.titulo }, destinoDaLista) : abrirRunLocal(e, r.id, esc, destinoDaLista), rotulo: tr('Abrir run {t}', { t: r.titulo }), titulo: r.titulo,
          sub: [r.runIdRemoto ? tr('Qase #{id}{c}', { id: r.runIdRemoto, c: r.confirmadaNoQase ? ' · ' + tr('confirmada') : '' }) : tr('ainda não criada no Qase'), ...ambienteECasos(r.ambiente, c.total)].filter(Boolean).join(' · '),
          lado: resultadoDaRun(barraResultado(c, { compacta: true }), selo(r.estado)),
          filtro: { origem: 'prumo', texto: [r.titulo, r.id, r.runIdRemoto, r.planoId, r.ambiente, r.estado].filter(Boolean).join(' '), ambiente: r.ambiente || '', data: dataLocal(r.criadaEm), statuses: statusDaLinha([r.estado, ...r.casos.map((x) => x.resultado?.status)]) } }; });
      const linhasQase = remotas.itens.filter((x) => passa('qase')).map((x) => ({ origem: 'qase', attrs: { 'data-run-qase': String(x.id) }, abrir: () => abrirRunQase(e, x, destinoDaLista), rotulo: tr('Abrir run do Qase {id}', { id: x.id }), titulo: x.title || tr('Run {id}', { id: x.id }),
        sub: [tr('Qase #{id}', { id: x.id }), ...ambienteECasos(x.environment?.title, x.cases_count)].filter(Boolean).join(' · '),
        lado: resultadoDaRun(x.stats ? barraResultado({ total: x.stats.total || 0, pass: x.stats.passed || 0, fail: x.stats.failed || 0, blocked: x.stats.blocked || 0, notRun: x.stats.untested || 0 }, { compacta: true }) : null, x.status != null ? estadoRunQase(x) : null),
        filtro: { origem: 'qase', texto: [x.title, x.id, x.plan_id, x.environment?.title, x.status_text, x.status].filter(Boolean).join(' '), ambiente: x.environment?.title || '', data: dataLocal(x.start_time || x.created_at || x.created), statuses: statusDaLinha([x.status == null ? null : 'qase:' + x.status]), statusRotulos: x.status == null ? [] : [{ valor: 'qase:' + x.status, rotulo: x.status_text || tr(ESTADO_QASE_TEXTO[x.status] || 'Estado {s}', { s: x.status }) }] } }));
      const linhas = [...linhasExec, ...linhasPrumo, ...linhasQase]; const todosStatus = new Map();
      for (const linha of linhas) for (const s of [...linha.filtro.statuses, ...(linha.filtro.statusRotulos || [])]) todosStatus.set(s.valor, s.rotulo);
      status.replaceChildren(h('option', { value: '' }, tr('Todos os status')),
        ...[...todosStatus].sort((a, b) => a[1].localeCompare(b[1])).map(([valor, rotulo]) => h('option', { value: valor, selected: filtro.status === valor }, rotulo)),
        ...(filtro.status && !todosStatus.has(filtro.status) ? [h('option', { value: filtro.status, selected: true }, tr(filtro.status))] : []));
      const todosAmbientes = [...new Set(linhas.map((l) => l.filtro.ambiente).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      ambiente.replaceChildren(h('option', { value: '' }, tr('Todos os ambientes')),
        ...todosAmbientes.map((valor) => h('option', { value: valor, selected: filtro.ambiente === valor }, tr(valor))),
        ...(filtro.ambiente && !todosAmbientes.includes(filtro.ambiente) ? [h('option', { value: filtro.ambiente, selected: true }, tr(filtro.ambiente))] : []));
      const visiveis = linhas.filter((l) => passaFiltroRun(l.filtro, filtro));
      const temFiltro = [filtro.busca, filtro.origem, filtro.status, filtro.ambiente, filtro.de, filtro.ate].some(Boolean);
      resumoFiltros.textContent = temFiltro ? tr('{n} de {total} runs', { n: visiveis.length, total: linhas.length }) : '';
      area.replaceChildren(visiveis.length ? listaDeRuns(visiveis)
        : linhas.length ? DS.estadoTela('vazio', 'Nenhuma run combina com os filtros', 'Ajuste ou limpe os filtros para ver outras runs.', [DS.acao('Limpar filtros', limparFiltros, { compacto: true })], { id: 'runs-sem-resultado-filtro' })
        : dados.erros.length ? DS.estadoTela('erro', 'Não foi possível consultar todas as runs', dados.erros.join(' '),
            [DS.acao('Tentar novamente', async () => { delete mem.runsQase; await carregar(); }, { icone: 'atualizar' })], { id: 'runs-falha-consulta' })
        : DS.estadoTela('vazio', 'Nenhuma run encontrada', 'Execuções aparecem aqui quando uma rotina roda ou é executada agora; use "Preparar run" para escolher casos do Qase.', [], { id: 'runs-vazio' }));
    }
    async function carregar() {
      area.replaceChildren(DS.esqueleto(5));
      const [locais, remotas, lista] = await Promise.all([e ? api.runs(e.id) : Promise.resolve({ ok: true, data: [] }), vq ? (mem.runsQase || carregarQase(e, mem, 'runs', { limite: 50 })) : Promise.resolve({ itens: [], em: null }), chamar(() => api.execucoes({ espacoId: e?.id, rotinaId, limite: 100 }))]); if (vq) mem.runsQase = remotas;
      const rl = locais?.ok ? locais.data : [];
      const erros = [!locais?.ok && e ? 'Runs locais indisponíveis.' : null,
        !lista ? 'Execuções não puderam ser consultadas.' : null,
        remotas.erro ? 'Runs do Qase indisponíveis.' : null].filter(Boolean);
      dados = { rl, remotas, execs: lista?.execucoes || [], erros };
      fonte.replaceChildren(erros.length ? DS.alerta(erros.join(' ') + ' As informações disponíveis podem estar incompletas.', 'falha') : null);
      desenhar();
    }
    await carregar();
  }
  // Casos sem id no Qase (testes do código e cenários do Prumo) usam um id local estável (hash) acima de CASO_LOCAL_MIN.
  const idLocalDoCaso = (s) => { let x = 2166136261; for (const ch of s) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return 1e9 + (x % 1e9); };
  const ORIGEM_DO_CASO = { qase: 'Qase', prumo: 'Prumo', codigo: 'Código' };
  /** Casos que podem entrar numa run, como no Qase: os do Qase com a suíte deles, os cenários do Prumo com as suítes locais e, sem Qase, os testes do código por arquivo. */
  async function carregarCasosDoRepositorio(e) {
    const mem = memoriaDaTela('testes', e.id); const vq = vinc(e, 'qase'); const itens = []; const erros = [];
    if (vq) {
      let pagina = mem.casos || await carregarQase(e, mem, 'casos'); const lista = [...(pagina.itens || [])]; let paginas = 0;
      while (!pagina.erro && pagina.proxima != null && paginas++ < 20) {
        pagina = await carregarQase(e, mem, 'casos', typeof pagina.proxima === 'string' ? { cursor: pagina.proxima, limite: 100 } : { offset: pagina.proxima, limite: 100 });
        lista.push(...(pagina.itens || []));
      }
      if (pagina.erro) erros.push(pagina.erro);
      const suites = mem.suites || await carregarQase(e, mem, 'suites'); if (suites && !suites.erro) mem.suites = suites;
      const nomes = new Map((suites?.itens || []).map((s) => [Number(s.id), s.title]));
      for (const c of lista) itens.push({ casoId: Number(c.id), titulo: c.title || '—', origem: 'qase', rotulo: vq.recurso.chave + '-' + c.id, grupo: 'q:' + (c.suite_id ?? ''), suite: c.suite_id != null ? nomes.get(Number(c.suite_id)) || tr('Suíte {id}', { id: c.suite_id }) : null, caso: c });
    } else {
      const r = await api.testesCatalogo(e.id); if (!r.ok) erros.push(r.error);
      for (const f of (r.ok && r.data?.catalogo?.features) || []) for (const t of f.testes) itens.push({ casoId: idLocalDoCaso(f.arquivo + '#' + t.titulo), titulo: t.titulo, origem: 'codigo', rotulo: tr('código'), grupo: 'f:' + f.arquivo, suite: f.arquivo });
    }
    const locais = await api.repositorioLocal(e.id);
    if (locais.ok) { const nomes = new Map(locais.data.suites.map((s) => [s.id, s.titulo])); for (const c of [...locais.data.casos].sort((a, b) => (a.numero || 0) - (b.numero || 0))) itens.push({ casoId: idLocalDoCaso(c.id), casoLocalId: c.id, titulo: c.titulo, origem: 'prumo', rotulo: c.numero ? 'P-' + c.numero : 'P', grupo: 'l:' + (c.suiteLocalId ?? ''), suite: c.suiteLocalId ? nomes.get(c.suiteLocalId) || null : null }); }
    else erros.push(locais.error);
    return { itens, erro: erros.filter(Boolean).join(' ') || null };
  }
  const tituloDoGrupo = (c) => c.suite || (c.origem === 'qase' ? tr('Casos sem suíte') : c.origem === 'prumo' ? tr('Cenários sem suíte') : tr('Testes do código'));
  /** Suítes na ordem do repositório (Qase, Prumo, código) e por nome; "sem suíte" fica por último em cada origem. */
  function gruposDosCasos(itens) {
    const grupos = new Map(); for (const c of itens) { if (!grupos.has(c.grupo)) grupos.set(c.grupo, { chave: c.grupo, titulo: tituloDoGrupo(c), origem: c.origem, itens: [] }); grupos.get(c.grupo).itens.push(c); }
    const ordem = { qase: 0, prumo: 1, codigo: 2 }; const semSuite = (g) => (/^[ql]:$/.test(g.chave) ? 1 : 0);
    return [...grupos.values()].sort((a, b) => ordem[a.origem] - ordem[b.origem] || semSuite(a) - semSuite(b) || a.titulo.localeCompare(b.titulo));
  }
  /** O que vai para runs:preparar e runs:editar: o caso, o título e a suíte em que ele aparece. */
  const casoParaRun = (c) => ({ casoId: c.casoId, titulo: String(c.titulo).slice(0, 255), ...(c.casoLocalId ? { casoLocalId: c.casoLocalId } : {}), ...(c.suite ? { suite: String(c.suite).slice(0, 255) } : {}) });

  /** Escolha dos casos da run no estilo do Qase: suítes à esquerda (marcar a suíte inteira) e os casos à direita, com busca e o total escolhido. */
  function seletorDeCasos(fonte, marcados, aoMudar = () => {}) {
    const grupos = gruposDosCasos(fonte.itens); let foco = null; let termo = '';
    const caixasArvore = [], caixasLista = [], contadores = [];
    const quantos = (ls) => ls.filter((c) => marcados.has(c.casoId)).length;
    const marcar = (ls, sim) => { for (const c of ls) sim ? marcados.add(c.casoId) : marcados.delete(c.casoId); sincronizar(); aoMudar(); };
    const caixa = (lista, ls, rotulo, extra = {}) => { const x = h('input', { type: 'checkbox', 'aria-label': rotulo, ...extra, onchange: (ev) => marcar(ls, ev.target.checked) }); lista.push([x, ls]); return x; };
    const contador = (ls) => { const s = h('span', { class: 'rs-n' }); contadores.push([s, ls]); return s; };
    const arvore = h('div', { class: 'rs-suites', role: 'group', 'aria-label': tr('Suítes do repositório') });
    const lista = h('div', { id: 'run-casos', class: 'rs-casos' });
    const resumo = h('p', { class: 'rs-resumo', id: 'run-casos-contagem', role: 'status', 'aria-live': 'polite' });
    const busca = h('input', { id: 'run-casos-busca', type: 'search', class: 'qs-busca', placeholder: tr('Buscar casos do repositório'), 'aria-label': tr('Buscar casos do repositório'), maxlength: 100, oninput: (ev) => { termo = paraBusca(ev.target.value.trim()); desenharCasos(); } });
    function sincronizar() {
      for (const [x, ls] of [...caixasArvore, ...caixasLista]) { const n = quantos(ls); x.checked = !!ls.length && n === ls.length; x.indeterminate = n > 0 && n < ls.length; }
      for (const [s, ls] of contadores) { const n = quantos(ls); s.textContent = n ? tr('{n} de {t}', { n, t: ls.length }) : String(ls.length); }
      const escolhidos = fonte.itens.filter((c) => marcados.has(c.casoId)); const suites = new Set(escolhidos.map((c) => c.grupo)).size;
      resumo.textContent = escolhidos.length ? tr('{n} caso(s) de {s} suíte(s) na run', { n: escolhidos.length, s: suites }) : tr('Nenhum caso escolhido. Marque uma suíte inteira ou os casos que quiser.');
    }
    const focar = (chave) => { foco = chave; desenharArvore(); desenharCasos(); };
    function desenharArvore() {
      caixasArvore.length = 0; contadores.length = 0;
      const linha = (chave, titulo, ls, origem) => h('div', { class: 'rs-suite' + (foco === chave ? ' ativa' : ''), 'data-grupo': chave ?? 'todos' },
        caixa(caixasArvore, ls, chave === null ? tr('Marcar todos os casos do repositório') : tr('Marcar a suíte {s} inteira', { s: titulo })),
        h('button', { type: 'button', class: 'rs-suite-nome', 'aria-pressed': String(foco === chave), title: titulo, onclick: () => focar(chave) }, origem ? h('span', { class: 'rs-origem', 'data-origem': origem }, ORIGEM_DO_CASO[origem]) : null, h('span', { class: 'rs-suite-texto' }, titulo)), contador(ls));
      arvore.replaceChildren(linha(null, tr('Todos os casos'), fonte.itens), ...grupos.map((g) => linha(g.chave, g.titulo, g.itens, g.origem)));
    }
    function desenharCasos() {
      caixasLista.length = 0;
      const vis = (foco ? grupos.filter((g) => g.chave === foco) : grupos).map((g) => ({ g, ls: g.itens.filter((c) => !termo || paraBusca(c.titulo + ' ' + c.rotulo + ' ' + c.casoId).includes(termo)) })).filter((x) => x.ls.length);
      const mostrados = vis.flatMap((x) => x.ls);
      lista.replaceChildren(
        mostrados.length ? h('label', { class: 'rs-todos' }, caixa(caixasLista, mostrados, tr('Marcar os casos mostrados')), tr('Marcar os {n} caso(s) mostrados', { n: mostrados.length }))
          : h('p', { class: 'suave rs-vazio' }, fonte.itens.length ? tr('Nenhum caso combina com a busca.') : fonte.erro || tr('Nenhum caso no repositório deste projeto. Escreva cenários em Testes › Repositório.')),
        ...vis.map(({ g, ls }) => h('section', { class: 'rs-grupo', 'data-grupo': g.chave }, foco ? null : h('h4', { class: 'rs-grupo-titulo' }, h('span', { class: 'rs-origem', 'data-origem': g.origem }, ORIGEM_DO_CASO[g.origem]), h('span', {}, g.titulo)),
          ...ls.map((c) => h('label', { class: 'rs-caso' }, caixa(caixasLista, [c], tr('Marcar {t}', { t: c.titulo }), { 'data-caso': String(c.casoId) }), h('span', { class: 'qs-id' }, c.rotulo), h('span', { class: 'rs-caso-titulo', title: c.titulo }, c.titulo), c.caso ? chipTipoCaso(c.caso) : null)))));
      sincronizar();
    }
    desenharArvore(); desenharCasos();
    return { no: h('div', { class: 'rs' }, h('div', { class: 'rs-topo' }, busca, resumo), h('div', { class: 'rs-corpo' }, arvore, lista)), escolhidos: () => fonte.itens.filter((c) => marcados.has(c.casoId)) };
  }

  const FINALIDADES = [['', 'Sem finalidade'], ['SMOKE', 'Smoke'], ['REGRESSAO', 'Regressão'], ['HOMOLOGACAO', 'Homologação'], ['RELEASE', 'Validação de release'], ['EXPLORATORIO', 'Exploratório']];
  async function prepararRun(e, inicial = {}) {
    const fonte = await carregarCasosDoRepositorio(e);
    const titulo = h('input', { id: 'run-titulo', maxlength: 255, value: inicial.titulo ? tr('Run · {t}', { t: inicial.titulo }) : tr('Run de {d}', { d: new Date().toLocaleDateString() }) });
    const amb = selecaoSimples('run-ambiente', [['teste', 'Teste'], ['homologacao', 'Homologação'], ['local', 'Local']]); const marcados = new Set(inicial.casos || []);
    const release = h('input', { id: 'run-release', maxlength: 40, placeholder: '2.21.0' }); const finalidade = selecaoSimples('run-finalidade', FINALIDADES);
    // Com Qase vinculado, milestone (ativos) e ambiente do próprio Qase são opcionais e seguem na criação da run.
    const marcoQase = h('select', { id: 'run-marco-qase' }, h('option', { value: '' }, tr('Sem milestone'))); const ambQase = h('select', { id: 'run-ambiente-qase' }, h('option', { value: '' }, tr('Sem ambiente do Qase')));
    if (vinc(e, 'qase')) {
      void api.servicoConsultar(e.id, 'qase', 'marcos', { offset: 0, limite: 100 }).then((r) => { if (r.ok) for (const m of (r.data.dados || []).filter((m) => m.estado !== 'completed')) marcoQase.append(h('option', { value: String(m.id) }, m.titulo)); });
      void api.servicoConsultar(e.id, 'qase', 'ambientes', { offset: 0, limite: 100 }).then((r) => { if (r.ok) for (const a of r.data.dados || []) ambQase.append(h('option', { value: String(a.id) }, a.titulo)); });
    }
    const preparar = DS.acao('Preparar run', async () => {
      const escolhidos = sel.escolhidos(); if (!escolhidos.length) return;
      const r = await chamar(() => api.runPreparar({ espacoId: e.id, titulo: titulo.value, ambiente: amb.value, ...(release.value.trim() ? { release: release.value.trim() } : {}), ...(finalidade.value ? { finalidade: finalidade.value } : {}), casos: escolhidos.map(casoParaRun), ...(inicial.planoId ? { planoId: inicial.planoId } : {}), ...(marcoQase.value ? { marcoId: Number(marcoQase.value) } : {}), ...(ambQase.value ? { ambienteQaseId: Number(ambQase.value) } : {}) }));
      if (r) { avisar(tr('Run preparada com {n} caso(s). Ela ainda não existe no Qase.', { n: escolhidos.length })); DS.fecharModal(); await abrirRunLocal(e, r.id); }
    }, { id: 'run-preparar', primaria: true });
    const sel = seletorDeCasos(fonte, marcados, () => { preparar.disabled = !sel.escolhidos().length; }); preparar.disabled = !sel.escolhidos().length;
    DS.modal('Nova run', [
      h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Título da run', titulo), DS.campo('Ambiente', amb), DS.campo('Release (opcional)', release), DS.campo('Finalidade (opcional)', finalidade), vinc(e, 'qase') ? DS.campo('Milestone no Qase', marcoQase) : null, vinc(e, 'qase') ? DS.campo('Ambiente no Qase', ambQase) : null),
      h('div', { class: 'ds-campo inteiro rs-campo' }, h('span', {}, tr('Casos do repositório ({n})', { n: fonte.itens.length })), sel.no),
      DS.info('Uma run reúne os casos que você vai executar agora: um caso, vários ou suítes inteiras. Ela é preparada neste computador; criá-la no Qase é um passo separado.'),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), preparar)], { tamanho: 'lg' });
  }
  /** Incluir e tirar casos de uma run do Prumo que ainda não existe no Qase: o mesmo seletor da criação, já com os casos dela marcados. */
  async function editarCasosDaRun(e, r, linhas, aoSalvar) {
    const fonte = await carregarCasosDoRepositorio(e);
    // Casos da run que saíram do repositório continuam na lista com o título guardado na run.
    for (const l of linhas) if (!fonte.itens.some((x) => x.casoId === l.id)) fonte.itens.push({ casoId: l.id, casoLocalId: l.c.casoLocalId, titulo: l.titulo, origem: l.c.casoLocalId ? 'prumo' : l.id >= 1e9 ? 'codigo' : 'qase', rotulo: l.rotulo, grupo: 'r:', suite: tr('Fora do repositório') });
    const marcados = new Set(linhas.map((l) => l.id));
    const salvar = DS.acao('Salvar casos da run', async () => {
      const escolhidos = sel.escolhidos(); if (!escolhidos.length) return;
      const x = await chamar(() => api.runEditar(r.id, r.titulo, r.ambiente, escolhidos.map(casoParaRun)));
      if (!x || x.canceled) return; avisar(tr('Run atualizada: {n} caso(s).', { n: escolhidos.length })); DS.fecharModal(); await aoSalvar();
    }, { id: 'run-casos-salvar', primaria: true });
    const sel = seletorDeCasos(fonte, marcados, () => { salvar.disabled = !sel.escolhidos().length; }); salvar.disabled = !sel.escolhidos().length;
    DS.modal('Casos da run', [DS.info('Marque ou desmarque casos e suítes. Os casos que ficam guardam o resultado; tirar um caso que já tem resultado pede confirmação.'), sel.no,
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), salvar)], { tamanho: 'lg', subtitulo: r.titulo });
  }
  function editarRunLocal(e, r) {
    const titulo = h('input', { id: 'run-editar-titulo', maxlength: 255, value: r.titulo });
    const ambiente = selecaoSimples('run-editar-ambiente', [['teste', 'Teste'], ['homologacao', 'Homologação'], ['local', 'Local']], r.ambiente);
    const release = h('input', { id: 'run-editar-release', maxlength: 40, value: r.release || '', placeholder: '2.21.0' }); const finalidade = selecaoSimples('run-editar-finalidade', FINALIDADES, r.finalidade || '');
    DS.modal(tr('Editar run'), [h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() },
      DS.campo('Título da run', titulo), DS.campo('Ambiente', ambiente), DS.campo('Release (opcional)', release), DS.campo('Finalidade (opcional)', finalidade)),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Salvar alterações', async () => {
        const atualizada = await chamar(() => api.runEditar(r.id, titulo.value, ambiente.value, undefined, { release: release.value.trim() || null, finalidade: finalidade.value || null }));
        if (!atualizada) return;
        avisar(tr('Run atualizada localmente.'));
        DS.fecharModal();
        void mostrar('testes');
      }, { id: 'run-editar-salvar', primaria: true }))], { tamanho: 'md' });
  }
  function politicaDaRun(e, r, passo) {
    const dias = h('input', { type: 'number', min: 1, max: 30, value: 7, id: 'pol-run-dias-' + r.id }); const usos = h('input', { type: 'number', min: 1, max: 1000, value: 5, id: 'pol-run-usos-' + r.id });
    DS.modal('Publicação agendada', [DS.info('Política para rotinas agendadas publicarem os resultados desta run no Qase. Sem política, os resultados ficam neste computador até você publicar.'),
      h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Validade (dias)', dias), DS.campo('Máximo de publicações', usos)),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Aprovar política de publicação agendada…', async () => { const x = await passo(() => api.runPolitica(e.id, r.runIdRemoto, Number(dias.value), Number(usos.value)), tr('Política registrada para a run {id}.', { id: r.runIdRemoto })); if (x && !x.canceled) DS.fecharModal(); }, { id: 'run-politica-' + r.id, primaria: true }))], { tamanho: 'md', subtitulo: r.titulo });
  }

  /** Página da run preparada no Prumo, no mesmo desenho da run do Qase: casos por suíte com o resultado de cada um, marcar em lote,
   * painel do caso (execução, resultado e evidências) e o resumo ao lado. Sem `destino`, abre a página em Testes › Runs. */
  async function abrirRunLocal(e, id, esc, destino) {
    const mem = memoriaDaTela('testes', e.id);
    if (!destino) { mem.runAberta = id; (estado.sub ||= {}).testes = 'runs'; return mostrar('testes'); }
    const { corpo, voltar } = destino; mem.runAberta = id;
    if (!corpo.querySelector('.qs-run')) corpo.replaceChildren(DS.carregando('Abrindo a run…'));
    const [rs, and, repo] = await Promise.all([api.runs(e.id), api.runAndamento(e.id, id), api.repositorioLocal(e.id)]);
    const sair = () => { delete mem.runAberta; return voltar(); };
    const r = rs.ok ? rs.data.find((x) => x.id === id) : null;
    if (!r) { corpo.replaceChildren(DS.estadoTela('erro', rs.ok ? 'Run não encontrada' : 'Não foi possível abrir a run', rs.ok ? 'Ela pode ter sido apagada deste computador.' : rs.error, [DS.acao('Voltar às runs', sair)])); return; }
    const inicios = and.ok ? and.data : []; if (!and.ok) avisar(and.error, true);
    const vq = vinc(e, 'qase'); const soVer = !!window.PrumoConta?.soVer('testes'); const travada = !!r.runIdRemoto;
    const locais = new Map((repo.ok ? repo.data.casos : []).map((c) => [c.id, c])); const suitesLocais = new Map((repo.ok ? repo.data.suites : []).map((s) => [s.id, s.titulo]));
    const catalogo = new Map((mem.casos?.itens || []).map((c) => [Number(c.id), c])); const suitesQase = new Map((mem.suites?.itens || []).map((s) => [Number(s.id), s.title]));
    const PARA = { PASS: 'passed', FAIL: 'failed', BLOCKED: 'blocked', SKIPPED: 'skipped', INVALID: 'invalid' };
    const DE = { passed: 'PASS', failed: 'FAIL', blocked: 'BLOCKED', skipped: 'SKIPPED', invalid: 'INVALID' };
    const linhas = r.casos.map((c) => {
      const local = c.casoLocalId ? locais.get(c.casoLocalId) : null; const qase = !c.casoLocalId && c.casoId < 1e9 ? catalogo.get(c.casoId) : null;
      const suite = c.suite || (local?.suiteLocalId ? suitesLocais.get(local.suiteLocalId) : null) || (qase?.suite_id != null ? suitesQase.get(Number(qase.suite_id)) : null) || (c.casoLocalId ? tr('Cenários sem suíte') : c.casoId >= 1e9 ? tr('Testes do código') : tr('Casos sem suíte'));
      const inicio = inicios.find((i) => i.casoId === c.casoId);
      const status = c.resultado && c.resultado.status !== 'NOT_RUN' ? PARA[c.resultado.status] : inicio ? 'in_progress' : 'untested';
      const rotulo = local?.numero ? 'P-' + local.numero : c.casoLocalId ? 'P' : c.casoId >= 1e9 ? tr('código') : vq ? vq.recurso.chave + '-' + c.casoId : String(c.casoId);
      return { c, id: c.casoId, titulo: c.titulo, suite, status, inicio, rotulo, local, protegido: c.resultado?.origem === 'EXECUCAO' && c.resultado.status !== 'NOT_RUN' };
    });
    const cont = contagemDaRunQase({ cases_count: linhas.length }, linhas);
    const filtro = { q: '', status: new Set() }; const selecionados = new Set(); let aberta = null, consultaDoCaso = 0, focoAnterior = null;
    const raiz = h('div', { class: 'qs-run qs-run-local', id: 'run-local', 'data-run': r.id }); const principal = h('div', { class: 'qs-run-principal' }); const lateral = h('aside', { class: 'qs-run-lateral', 'aria-label': tr('Resumo da run') }); const gaveta = h('aside', { class: 'qs-gaveta', id: 'qs-gaveta', hidden: true, 'aria-label': tr('Caso da run') });
    raiz.append(principal, lateral, gaveta); corpo.replaceChildren(raiz);
    let jaNaTela = false; // a área só entra na tela depois que quem chamou termina de montá-la
    const medirArea = () => { if (!raiz.isConnected) { if (jaNaTela) tamanho.disconnect(); return; } jaNaTela = true; raiz.style.setProperty('--qs-altura', Math.max(0, window.innerHeight - raiz.getBoundingClientRect().top - 16) + 'px'); };
    const tamanho = new ResizeObserver(medirArea); tamanho.observe(raiz); tamanho.observe(corpo); tamanho.observe(document.documentElement); medirArea();
    raiz.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !gaveta.hidden) { ev.preventDefault(); fecharGaveta(); } });
    const recarregar = (casoInicial) => abrirRunLocal(e, id, esc, { ...destino, casoInicial });
    const passo = async (fn, msg) => { const x = await chamar(fn); if (x && !x.canceled) { if (msg) avisar(typeof msg === 'function' ? msg(x) : msg); await recarregar(); } return x; };
    const pendenteManual = (depoisDe) => linhas.find((l) => l.id !== depoisDe && ['untested', 'in_progress'].includes(l.status) && !l.c.capability);
    const primeiroPendente = () => linhas.find((l) => l.status === 'in_progress') || pendenteManual() || linhas.find((l) => l.status === 'untested');

    // ---------- Resultados ----------
    async function declarar(alvos, k, comentario) {
      const ids = alvos.filter((l) => !l.protegido).map((l) => l.id);
      if (!ids.length) { avisar(tr('Esses casos têm resultado de automação. Rode a automação de novo para mudar o resultado.'), true); return null; }
      const x = await chamar(() => (ids.length === 1 ? api.runResultado(r.id, ids[0], DE[k], comentario) : api.runResultados(r.id, ids, DE[k], comentario)));
      if (!x || x.canceled) return null;
      if (x.mantidos?.length) avisar(tr('{n} caso(s) com resultado de automação ficaram como estavam.', { n: x.mantidos.length }));
      return x;
    }
    const marcarStatus = async (alvos, k) => { if (k === 'passed' || k === 'skipped') { if (await declarar(alvos, k, '')) await recarregar(); } else await abrirGaveta(alvos, 'enviar', k); };
    async function tirar(alvos) {
      const sai = new Set(alvos.map((l) => l.id)); const ficam = linhas.filter((l) => !sai.has(l.id));
      if (!ficam.length) { avisar(tr('A run precisa de pelo menos um caso. Para descartar a run inteira, use Apagar run.'), true); return; }
      const x = await chamar(() => api.runEditar(r.id, r.titulo, r.ambiente, ficam.map((l) => casoParaRun({ casoId: l.id, casoLocalId: l.c.casoLocalId, titulo: l.titulo, suite: l.suite }))));
      if (!x || x.canceled) return; selecionados.clear(); avisar(tr('{n} caso(s) tirado(s) da run.', { n: alvos.length })); await recarregar();
    }

    // ---------- Cabeçalho, composição e ações ----------
    const ESTADOS = { PREPARADA: ['Preparada', null], CRIADA: ['Criada no Qase', 'info'], EXECUTADA: ['Executada', 'ok'], PARCIAL: ['Em andamento', 'info'], PUBLICADA: ['Publicada no Qase', 'ok'] };
    const [rotuloEstado, tomEstado] = ESTADOS[r.estado] || [r.estado, null];
    const cab = h('div', { class: 'qs-cab' }, h('button', { type: 'button', class: 'qs-voltar', 'aria-label': tr('Voltar às runs'), title: tr('Voltar às runs'), onclick: sair }, '←'), h('h2', { class: 'qs-titulo', title: r.titulo }, r.titulo),
      DS.chip(tr(rotuloEstado), tomEstado), DS.origem('prumo', 'Prumo'), r.runIdRemoto ? DS.chip('Qase #' + r.runIdRemoto) : null);
    const comAutomacao = linhas.filter((l) => l.c.capability).length; const nSuites = new Set(linhas.map((l) => l.suite)).size;
    const ambientes = { teste: 'Teste', homologacao: 'Homologação', local: 'Local' };
    const composicao = h('div', { class: 'qs-composicao', id: 'run-composicao' }, h('strong', {}, tr('{n} caso(s) de {s} suíte(s)', { n: linhas.length, s: nSuites })),
      h('span', {}, tr('{m} manual(is) · {a} com automação', { m: linhas.length - comAutomacao, a: comAutomacao })), h('span', {}, tr('Ambiente: {a}', { a: tr(ambientes[r.ambiente] || r.ambiente) })),
      DS.info(travada ? 'Uma run pode ter um caso, vários ou suítes inteiras. Esta já existe no Qase: para outros casos, prepare uma run nova.' : 'Uma run pode ter um caso, vários ou suítes inteiras. Em "Casos da run" você inclui ou tira casos enquanto ela ainda não existe no Qase.'));
    const exportar = () => baixarCsv(`run-${r.titulo.replace(/[^\w-]+/g, '-').slice(0, 40) || r.id}.csv`, [['ID', 'Título', 'Suíte', 'Status', 'Executado por', 'Quando', 'Comentário'], ...linhas.map((l) => [l.rotulo, l.titulo, l.suite, l.c.resultado?.status || (l.status === 'in_progress' ? 'IN_PROGRESS' : 'NOT_RUN'), l.c.resultado?.por || (l.c.resultado?.origem === 'EXECUCAO' ? 'Automação' : ''), l.c.resultado?.em || '', l.c.resultado?.comentario || ''])]);
    const conferir = async () => { const x = await chamar(() => api.servicoConsultar(e.id, 'qase', 'resultados', { limite: 100 }, String(r.runIdRemoto))); if (x) avisar(tr('O Qase retornou {n} resultado(s) para a run {id}.', { n: x.dados.length, id: r.runIdRemoto })); };
    const apagar = async () => { const x = await chamar(() => api.runApagar(r.id)); if (!x || x.canceled) return; avisar(tr('Run apagada localmente. A run do Qase não foi alterada.')); await sair(); };
    const acoes = h('div', { class: 'qs-acoes' },
      DS.acao('Iniciar testes manuais', () => { const l = primeiroPendente(); if (l) void abrirGaveta([l], 'enviar'); }, { id: 'run-iniciar-' + r.id, icone: 'play', primaria: true, desabilitado: soVer || !linhas.some((l) => ['untested', 'in_progress'].includes(l.status)) }),
      DS.acao('Casos da run', () => editarCasosDaRun(e, r, linhas, recarregar), { id: 'run-casos-' + r.id, icone: 'mais', desabilitado: soVer || travada, titulo: travada ? 'A run já existe no Qase: para outros casos, prepare uma run nova.' : null }),
      comAutomacao ? DS.acao('Executar automações…', () => passo(() => api.runExecutar(r.id), (x) => tr('Execução concluída: {r}', { r: x.executadas.map((z) => z.capability + '=' + z.status).join(', ') || '—' })), { id: 'run-exec-' + r.id, icone: 'play', desabilitado: soVer }) : null,
      DS.acao('Exportar', exportar, { id: 'run-exportar-' + r.id, icone: 'baixar' }),
      menuDe('Mais ações', [['Editar título e ambiente', () => editarRunLocal(e, r), { desabilitado: soVer }],
        travada ? ['Conferir no Qase', conferir] : ['Criar run no Qase…', () => passo(() => api.runCriar(r.id)), { desabilitado: soVer || !vq || !esc }],
        travada ? ['Publicar resultados no Qase…', () => passo(() => api.runPublicar(r.id, true), (x) => (x.publicados ? tr('{n} resultado(s) publicado(s) e conferidos no Qase.', { n: x.publicados }) : tr('Nada pendente para publicar.'))), { desabilitado: soVer || !esc }] : null,
        travada ? ['Publicação agendada…', () => politicaDaRun(e, r, passo), { desabilitado: soVer }] : null,
        // Tickets locais dependem do Manual/Prumo: com ele desligado o backend recusa, então a opção não pode parecer disponível.
        linhas.some((l) => l.status === 'failed') ? ['Relacionar falhas a tickets…', () => relacionarFalhas(e, r), { desabilitado: soVer || e.manualAtivo === false, motivo: e.manualAtivo === false ? 'Ative Manual/Prumo em Projetos para criar tickets locais.' : null }] : null,
        ['Apagar run', apagar, { desabilitado: soVer }]], { id: 'run-mais-' + r.id }),
      vq && !esc ? DS.info('Escrita no Qase desligada: criar a run e publicar resultados no Qase ficam indisponíveis. Habilite em Projetos.') : null);
    const resumoCompacto = h('div', { class: 'qs-run-resumo', 'aria-label': tr('Resumo da run') }, h('strong', {}, tr('{p}% concluído', { p: cont.concluido })), h('span', { class: 'ds-sub' }, tr('{a} de {b}', { a: cont.feitos, b: cont.total })), barraEmpilhada(cont.n, cont.total));

    // ---------- Busca, filtro e casos por suíte ----------
    const busca = h('input', { type: 'search', class: 'qs-busca', id: 'run-busca', placeholder: tr('Buscar por título ou ID…'), 'aria-label': tr('Buscar casos da run'), oninput: (ev) => { filtro.q = ev.target.value; desenharLista(); } });
    const chips = h('div', { class: 'qs-chips' });
    const menuFiltro = menuDe('Adicionar filtro', STATUS_QASE.map(([k, rotulo]) => [rotulo, () => { filtro.status.has(k) ? filtro.status.delete(k) : filtro.status.add(k); desenharLista(); }, { status: k }]), { id: 'run-filtro' });
    menuFiltro.querySelector('summary').replaceChildren(tr('Adicionar filtro'));
    const loteResultado = DS.acao('Marcar resultado', () => abrirGaveta(linhas.filter((l) => selecionados.has(l.id)), 'enviar'), { id: 'run-lote-resultado', compacto: true, icone: 'ok' });
    const loteTirar = DS.acao('Tirar da run', () => tirar(linhas.filter((l) => selecionados.has(l.id))), { id: 'run-lote-tirar', compacto: true, desabilitado: travada });
    const lista = h('div', { class: 'qs-lista', id: 'run-local-casos' });
    const passaNoFiltro = (l) => { if (filtro.status.size && !filtro.status.has(l.status)) return false; const q = paraBusca(filtro.q.trim()); return !q || paraBusca(l.titulo + ' ' + l.rotulo + ' ' + l.suite + ' ' + (l.c.resultado?.comentario || '')).includes(q); };
    const quemExecutou = (l) => (l.c.resultado && l.c.resultado.status !== 'NOT_RUN' ? (l.c.resultado.origem === 'EXECUCAO' ? tr('Automação') : l.c.resultado.por || tr('Manual')) : l.c.capability ? tr('Automação: {c}', { c: l.c.capability }) : tr('Manual'));
    function linhaDoCaso(l) {
      const marcado = h('input', { type: 'checkbox', 'aria-label': tr('Selecionar {t}', { t: l.titulo }), checked: selecionados.has(l.id), onchange: (ev) => { ev.target.checked ? selecionados.add(l.id) : selecionados.delete(l.id); atualizarLote(); } });
      const kebab = menuDe('Ações do caso', [...RESULTADOS_QASE.map(([k, rotulo]) => [rotulo, () => marcarStatus([l], k), { status: k, desabilitado: soVer || l.protegido }]), ['Abrir caso', () => abrirGaveta([l], 'execucao')], ['Evidências', () => abrirGaveta([l], 'evidencias')], ['Tirar da run', () => tirar([l]), { desabilitado: soVer || travada }]]);
      const ativar = (ev) => { if (ev.target.closest('input, button, .qs-menu')) return; void abrirGaveta([l], l.status === 'untested' || l.status === 'in_progress' ? 'enviar' : 'execucao'); };
      return h('div', { class: 'qs-caso', role: 'row', tabindex: 0, 'data-caso': String(l.id), 'data-status': l.status, 'aria-current': String(aberta === l.id), onclick: ativar, onkeydown: (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === ev.currentTarget) { ev.preventDefault(); ativar(ev); } } },
        marcado, h('span', { class: 'qs-id' }, l.rotulo), chipDoStatus(l.status), h('span', { class: 'qs-caso-titulo' }, h('span', { class: 'qs-caso-nome', title: l.titulo }, l.titulo), ...marcaDoAndamento(l.inicio, l.c.resultado?.em)), h('span', { class: 'qs-quem', title: quemExecutou(l) }, quemExecutou(l)), kebab);
    }
    function grupoDeSuite(nome, ls) {
      const contagem = {}; for (const [k] of STATUS_QASE) contagem[k] = ls.filter((l) => l.status === k).length;
      const todos = h('input', { type: 'checkbox', 'aria-label': tr('Selecionar a suíte {s} inteira', { s: nome }), checked: ls.every((l) => selecionados.has(l.id)), onclick: (ev) => ev.stopPropagation(), onchange: (ev) => { for (const l of ls) ev.target.checked ? selecionados.add(l.id) : selecionados.delete(l.id); desenharLista(); } });
      return h('details', { class: 'qs-suite', open: true, 'data-suite': nome }, h('summary', {}, h('span', { class: 'qs-seta', 'aria-hidden': 'true' }, '▾'), todos, h('strong', {}, nome), h('span', { class: 'ds-sub' }, tr('{n} caso(s)', { n: ls.length })), h('span', { class: 'qs-espaco' }), barraEmpilhada(contagem, ls.length)), ...ls.map(linhaDoCaso));
    }
    function atualizarLote() {
      const n = selecionados.size; loteResultado.hidden = loteTirar.hidden = !n; loteResultado.disabled = soVer || !n; loteTirar.disabled = soVer || travada || !n;
      const rotulo = lista.querySelector('.qs-selecionar-n'); if (rotulo) { rotulo.hidden = !n; rotulo.textContent = n ? tr('{n} selecionado(s)', { n }) : ''; }
      const vis = linhas.filter(passaNoFiltro); const todos = lista.querySelector('.qs-selecionar input'); if (todos) { todos.checked = !!vis.length && vis.every((l) => selecionados.has(l.id)); todos.indeterminate = vis.some((l) => selecionados.has(l.id)) && !todos.checked; }
      for (const g of lista.querySelectorAll('.qs-suite')) { const ls = vis.filter((l) => l.suite === g.dataset.suite); const b = g.querySelector('summary input'); if (b) { b.checked = !!ls.length && ls.every((l) => selecionados.has(l.id)); b.indeterminate = ls.some((l) => selecionados.has(l.id)) && !b.checked; } }
    }
    function desenharLista() {
      const vis = linhas.filter(passaNoFiltro); const grupos = new Map(); for (const l of vis) { if (!grupos.has(l.suite)) grupos.set(l.suite, []); grupos.get(l.suite).push(l); }
      chips.replaceChildren(...[...filtro.status].map((k) => h('button', { type: 'button', class: 'qs-chip', onclick: () => { filtro.status.delete(k); desenharLista(); }, 'aria-label': tr('Remover filtro {s}', { s: rotuloDoStatus(k) }) }, tr('Status: {s}', { s: rotuloDoStatus(k) }), ' ×')));
      const todos = h('input', { type: 'checkbox', 'aria-label': tr('Selecionar todos'), onchange: (ev) => { for (const l of vis) ev.target.checked ? selecionados.add(l.id) : selecionados.delete(l.id); desenharLista(); } });
      lista.replaceChildren(h('div', { class: 'qs-selecionar' }, vis.length ? h('label', {}, todos, tr('Selecionar todos')) : null, h('span', { class: 'ds-sub qs-selecionar-n', hidden: true, 'aria-live': 'polite' }), loteResultado, loteTirar),
        vis.length ? h('div', { class: 'qs-colunas', role: 'row' }, h('span'), h('span', {}, 'ID'), h('span', {}, tr('Status')), h('span', {}, tr('Título')), h('span', {}, tr('Executado por')), h('span')) : null,
        ...[...grupos].map(([nome, ls]) => grupoDeSuite(nome, ls)),
        vis.length ? null : h('p', { class: 'suave' }, tr('Nenhum caso combina com a busca ou o filtro.')), vis.length ? null : DS.acao('Limpar filtros', () => { filtro.q = ''; filtro.status.clear(); busca.value = ''; desenharLista(); busca.focus(); }, { compacto: true, id: 'run-limpar-filtros' }));
      atualizarLote();
    }

    // ---------- Resumo à direita ----------
    const comResultado = linhas.filter((l) => l.c.resultado && l.c.resultado.status !== 'NOT_RUN').length; const publicados = linhas.filter((l) => l.c.publicado).length;
    const detalhes = [[tr('Origem'), DS.origem('prumo', 'Prumo')], [tr('Run no Qase'), r.runIdRemoto ? '#' + r.runIdRemoto + (r.confirmadaNoQase ? ' · ' + tr('confirmada') : '') : tr('ainda não criada')], [tr('Ambiente'), tr(ambientes[r.ambiente] || r.ambiente)],
      [tr('Criada em'), hora(r.criadaEm)], [tr('Atualizada em'), hora(r.atualizadaEm)], [tr('Publicados no Qase'), r.runIdRemoto ? tr('{a} de {b}', { a: publicados, b: comResultado }) : null], [tr('Com automação'), comAutomacao ? tr('{n} caso(s)', { n: comAutomacao }) : null]].filter(([, v]) => v);
    lateral.replaceChildren(roscaDaRun(cont), h('dl', { class: 'qs-detalhes' }, detalhes.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));

    // ---------- Painel do caso: execução, resultado e evidências ----------
    function fecharGaveta() { consultaDoCaso++; aberta = null; gaveta.hidden = true; raiz.removeAttribute('data-gaveta'); desenharLista(); const alvo = focoAnterior?.isConnected ? focoAnterior : busca; alvo.focus({ preventScroll: true }); }
    async function abrirGaveta(alvos, aba0, statusInicial) {
      if (!alvos.length || !alvos[0]) return; const l = alvos[0]; const lote = alvos.length > 1; const consulta = ++consultaDoCaso;
      if (gaveta.hidden) focoAnterior = document.activeElement;
      aberta = lote ? null : l.id; raiz.setAttribute('data-gaveta', ''); gaveta.hidden = false; gaveta.tabIndex = -1; desenharLista();
      let atual = lote ? 'enviar' : aba0; const corpoDaGaveta = h('div', { class: 'qs-gaveta-corpo' }); const topo = h('div', { class: 'qs-gaveta-topo' });
      const abasDaGaveta = lote ? [['enviar', 'Marcar resultado']] : [['execucao', 'Execução'], ['enviar', 'Enviar resultado'], ['evidencias', 'Evidências']];
      const desenharTopo = () => topo.replaceChildren(h('div', { class: 'qs-gaveta-acoes' }, h('strong', { class: 'qs-gaveta-nome' }, lote ? tr('{n} casos selecionados', { n: alvos.length }) : l.rotulo + ' · ' + l.titulo), h('button', { type: 'button', class: 'ds-wb-mini', 'aria-label': tr('Fechar painel do caso'), onclick: fecharGaveta }, '×')),
        h('div', { class: 'qs-abas', role: 'tablist' }, abasDaGaveta.map(([k, t]) => h('button', { type: 'button', role: 'tab', tabindex: atual === k ? 0 : -1, 'data-aba-gaveta': k, 'aria-selected': String(atual === k), onclick: () => { atual = k; desenharTopo(); void desenharCorpo(); topo.querySelector(`[data-aba-gaveta="${k}"]`).focus({ preventScroll: true }); } }, tr(t)))));
      async function desenharCorpo() {
        corpoDaGaveta.replaceChildren(DS.carregando());
        if (atual === 'evidencias') { corpoDaGaveta.replaceChildren(painelDeEvidencias(r, l.c)); return; }
        if (atual === 'execucao') { corpoDaGaveta.replaceChildren(...await execucaoDoCaso(e, r, l)); return; }
        if (lote) { corpoDaGaveta.replaceChildren(...resultadoEmLote(alvos, statusInicial)); return; }
        await executarCasoLocal(e, r, l.c, { alvo: corpoDaGaveta, statusInicial: statusInicial ? DE[statusInicial] : null, aoSalvar: (seguinte) => recarregar(seguinte?.casoId) });
      }
      desenharTopo(); gaveta.replaceChildren(topo, corpoDaGaveta); await desenharCorpo(); if (consulta === consultaDoCaso) gaveta.focus({ preventScroll: true });
    }
    function resultadoEmLote(alvos, statusInicial) {
      let status = statusInicial || null; const erro = h('p', { class: 'ds-sub', role: 'alert' });
      const comentario = h('textarea', { id: 'run-lote-comentario', rows: 3, maxlength: 2000, placeholder: tr('O que foi observado'), 'aria-label': tr('Comentário do resultado') });
      const salvar = DS.acao('Salvar resultado', async () => {
        if (!status) return; if (!['passed', 'skipped'].includes(status) && comentario.value.trim().length < 3) { erro.textContent = tr('Descreva o que aconteceu (mínimo de 3 caracteres).'); comentario.focus(); return; }
        if (await declarar(alvos, status, comentario.value.trim())) { selecionados.clear(); await recarregar(); }
      }, { id: 'run-lote-salvar', primaria: true, desabilitado: soVer || !status });
      const botoes = RESULTADOS_QASE.map(([k, rotulo]) => h('button', { type: 'button', class: 'qs-resultado', 'data-status': k, disabled: soVer, 'aria-pressed': String(status === k), onclick: () => { status = k; botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.status === k))); salvar.disabled = soVer; erro.textContent = ''; } }, h('i', { 'data-cor': k }), tr(rotulo)));
      const protegidos = alvos.filter((x) => x.protegido).length;
      return [h('p', { class: 'ds-sub' }, tr('O mesmo resultado vale para os {n} casos escolhidos.', { n: alvos.length })), protegidos ? DS.info(tr('{n} caso(s) com resultado de automação não mudam.', { n: protegidos })) : null,
        h('div', { class: 'qs-resultados', role: 'group', 'aria-label': tr('Resultado') }, botoes), comentario, erro, h('div', { class: 'ds-cab-acoes' }, salvar, DS.acao('Cancelar', fecharGaveta, { compacto: true }))];
    }

    principal.replaceChildren(cab, composicao, acoes, resumoCompacto, h('div', { class: 'qs-conteudo' }, h('div', { class: 'qs-barra-filtros' }, busca, menuFiltro), chips, lista)); desenharLista();
    if (destino.casoInicial != null) { const l = linhas.find((x) => x.id === destino.casoInicial); if (l) await abrirGaveta([l], 'enviar'); }
  }
  // Falhas da run viram tickets locais classificados; a pessoa vincula a um ticket existente ou publica no Jira na tela Tickets.
  function relacionarFalhas(e, r) {
    const n = r.casos.filter((x) => x.resultado?.status === 'FAIL').length; const cls = h('select', { id: 'run-bugs-classificacao' }, [['PRODUTO', 'Bug de produto'], ['OUTRO_BUG', 'Outro bug'], ['MELHORIA', 'Melhoria']].map(([v, t]) => h('option', { value: v }, tr(t))));
    DS.modal('Relacionar falhas a tickets', [DS.info(tr('{n} falha(s) nesta run viram tickets locais em Tickets, só neste computador. Depois você vincula a um ticket existente ou publica no Jira.', { n })),
      h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('O que são essas falhas?', cls, { inteiro: true, ajuda: 'Dá para ajustar caso a caso depois, na tela Tickets.' })),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Criar tickets locais', async () => { const x = await chamar(() => api.runBugs(r.id, cls.value)); if (!x) return; avisar(x.length ? tr('{n} ticket(s) local(is) criado(s) em Tickets.', { n: x.length }) : tr('Essas falhas já têm ticket local.')); DS.fecharModal(); mostrar('tickets'); }, { id: 'run-bugs-criar', primaria: true }))], { tamanho: 'md' });
  }

  // ======================= Rastreabilidade =======================
  const tamanhoDoArquivo = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
  /** A tela só aceita imagens `self`, `file:` e `blob:`; a prévia que vem como data URL vira blob. */
  function previaComoBlob(dataUrl) {
    const [cabeca, base64] = dataUrl.split(','); const tipo = /^data:([^;]+)/.exec(cabeca)?.[1] || 'application/octet-stream';
    return URL.createObjectURL(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: tipo }));
  }
  const miniaturaDaEvidencia = (a) => { const url = previaComoBlob(a.previa); return h('img', { class: 'ds-evid-previa', src: url, alt: tr('Prévia de {n}', { n: a.nome }), onload: () => URL.revokeObjectURL(url) }); };
  function arquivoDeEvidencia(a) {
    return h('li', { class: 'ds-evid-arquivo', 'data-origem': a.origem, 'data-arquivo': a.nome },
      h('div', { class: 'ds-evid-cab' }, DS.icone(a.tipo.startsWith('image/') ? 'imagem' : 'arquivo'), h('strong', {}, a.nome), DS.chip(a.origem === 'manual' ? 'Manual' : 'Rodada'), h('span', { class: 'ds-sub' }, tamanhoDoArquivo(a.tamanho))),
      a.previa ? miniaturaDaEvidencia(a) : null, a.texto ? DS.recolher('Conteúdo', h('pre', { class: 'ds-codigo' }, a.texto)) : null);
  }
  /** Painel do cenário numa run local. `caso` é o item da run (com `resultado` e `publicado`). */
  function painelDeEvidencias(run, caso) {
    const caixa = h('section', { class: 'ds-evid', id: 'run-evidencias', 'data-caso': String(caso.casoId), 'aria-label': tr('Evidências do cenário') });
    async function desenhar() {
      caixa.replaceChildren(DS.carregando('Consultando evidências…'));
      const d = await chamar(() => api.runEvidencias(run.id, caso.casoId));
      if (!d) { caixa.replaceChildren(DS.estadoTela('erro', 'Evidências indisponíveis', 'Não foi possível ler as evidências deste cenário.', [], { compacto: true })); return; }
      const podeAnexar = d.pastaVinculada && !!caso.resultado && caso.resultado.status !== 'NOT_RUN';
      const anexar = DS.acao('Anexar evidência…', async () => {
        const r = await chamar(() => api.runEvidenciar(run.id, caso.casoId)); if (!r || r.canceled) return;
        if (r.adicionados.length) avisar(tr('{n} arquivo(s) adicionado(s).', { n: r.adicionados.length }));
        if (r.recusados.length) avisar(tr('{n} arquivo(s) recusado(s): tipo ou tamanho não aceito, ou limite de 10 por cenário.', { n: r.recusados.length }), true);
        await desenhar();
      }, { id: 'evid-anexar', compacto: true, icone: 'mais', desabilitado: !podeAnexar, titulo: podeAnexar ? null : (d.pastaVinculada ? 'Registre o resultado do cenário antes de anexar.' : 'Vincule a pasta do projeto para guardar evidências.') });
      const r = d.rodada;
      caixa.replaceChildren(
        h('div', { class: 'ds-evid-topo' }, h('h3', { class: 'ds-h' }, tr('Evidências · caso {id}', { id: caso.casoId }) + ' · ' + caso.titulo), anexar),
        caso.publicado ? DS.alerta('Este resultado já foi publicado no Qase; arquivos adicionados agora não são reenviados.', 'aviso') : null,
        r ? DS.meta([['Automação', r.automacao], ['Resultado da rodada', selo(r.status)], ['Início', hora(r.inicio)], ['Fim', hora(r.fim)], ['Escopo', tr(r.escopo === 'round' ? 'Rodada inteira' : 'Cenário')]], { linha: true }) : null,
        r?.cenario ? DS.bloco('Cenário no runner', h('p', { class: 'ds-texto' }, h('strong', {}, r.cenario.id + ' · '), r.cenario.evidencia)) : null,
        r?.motivo ? h('p', { class: 'ds-sub' }, r.motivo) : null,
        d.arquivos.length ? h('ul', { class: 'ds-evid-lista' }, d.arquivos.map(arquivoDeEvidencia)) : h('p', { class: 'suave', id: 'evid-vazio' }, tr('Este cenário ainda não tem evidências. Execute a automação ou anexe arquivos.')),
        DS.info('Ao publicar a run, estes arquivos seguem com o resultado deste cenário para o Qase (até 10 arquivos de 10 MB; texto sai com segredos mascarados).'));
    }
    void desenhar(); return caixa;
  }
  // Status de resultado do Qase, na ordem em que o Qase os mostra: [chave, rótulo, tom do chip, variável de cor, letra].
  const STATUS_QASE = [['passed', 'Passed', 'ok', '--ok', 'P'], ['failed', 'Failed', 'falha', '--falha', 'F'], ['blocked', 'Blocked', 'aviso', '--aviso', 'B'], ['skipped', 'Skipped', null, '--suave', 'S'], ['invalid', 'Invalid', 'falha', '--acento', 'I'], ['untested', 'Untested', null, '--linha', '–'], ['in_progress', 'Em andamento', 'info', '--acento', '▶']];
  const RESULTADOS_QASE = STATUS_QASE.filter(([k]) => !['untested', 'in_progress'].includes(k));
  const corDoStatus = (s) => (STATUS_QASE.find(([k]) => k === s) || STATUS_QASE[5])[3];
  const rotuloDoStatus = (s) => tr((STATUS_QASE.find(([k]) => k === s) || [s, s])[1]);
  const tomDoResultado = (s) => (STATUS_QASE.find(([k]) => k === s) || [])[2] || null;
  const chipDoStatus = (s) => { const c = DS.chip(rotuloDoStatus(s), tomDoResultado(s)); c.classList.add('qs-status'); c.dataset.status = s; return c; };
  const nomeDeCaso = (catalogo, id) => catalogo.get(String(id))?.title || tr('Caso {id}', { id });
  function contagemDaRunQase(x, casos) {
    const n = {}; for (const [k] of STATUS_QASE) n[k] = x.stats?.[k] ?? casos.filter((z) => z.status === k).length;
    if (x.stats?.untested != null) n.untested = Math.max(0, n.untested - n.in_progress);
    const feitos = STATUS_QASE.reduce((s, [k]) => s + (['untested', 'in_progress'].includes(k) ? 0 : n[k]), 0); const total = Math.max(x.stats?.total ?? x.cases_count ?? 0, feitos + n.untested + (n.in_progress || 0), casos.length);
    if (x.stats?.untested == null) n.untested = Math.max(0, total - feitos - (n.in_progress || 0));
    return { n, total, feitos, concluido: total ? Math.round((feitos / total) * 100) : 0 };
  }
  /** Rosca de resultados da run: no centro, a taxa de conclusão (casos com resultado). */
  function roscaDaRun({ n, total, feitos, concluido }) {
    let acc = 0; const paradas = STATUS_QASE.filter(([k]) => n[k] > 0).map(([k, , , cor]) => { const de = acc; acc += (n[k] / Math.max(total, 1)) * 100; return `var(${cor}) ${de}% ${acc}%`; });
    const el = h('div', { class: 'qs-rosca', role: 'img', 'aria-label': tr('{p}% concluído', { p: concluido }) }, h('div', { class: 'qs-rosca-centro' }, h('span', { class: 'ds-sub' }, tr('Taxa de conclusão')), h('strong', {}, concluido + '%'), h('span', { class: 'ds-sub' }, tr('{a} de {b}', { a: feitos, b: total }))));
    el.style.background = paradas.length ? `conic-gradient(${paradas.join(', ')})` : 'var(--linha)'; return el;
  }
  /** Barra empilhada de resultados (uma fatia por status) usada nas suítes. */
  function barraEmpilhada(contagem, total) {
    const b = h('div', { class: 'qs-barra', role: 'img', 'aria-label': STATUS_QASE.filter(([k]) => contagem[k]).map(([k]) => `${contagem[k]} ${rotuloDoStatus(k)}`).join(' · ') });
    for (const [k, , , cor] of STATUS_QASE) if (contagem[k]) { const f = h('span'); f.style.width = (contagem[k] / Math.max(total, 1)) * 100 + '%'; f.style.background = `var(${cor})`; b.append(f); } return b;
  }
  /** Menu de três pontos: <details> que fecha ao escolher um item ou ao clicar fora. Itens: [rótulo, ação, { status, desabilitado, motivo }]. */
  function menuDe(rotulo, itens, { id } = {}) {
    const d = h('details', { class: 'qs-menu', id: id || null }, h('summary', { 'aria-label': tr(rotulo), title: tr(rotulo) }, '⋯'),
      h('div', { class: 'qs-menu-lista', role: 'menu' }, itens.filter(Boolean).map(([t, fn, o = {}]) => h('button', { type: 'button', role: 'menuitem', disabled: !!o.desabilitado, title: o.motivo ? tr(o.motivo) : null, 'data-status': o.status || null, onclick: (ev) => { ev.stopPropagation(); d.open = false; void fn(); } }, o.status ? h('i', { 'data-cor': o.status }) : null, tr(t)))));
    const fora = (ev) => { if (!d.contains(ev.target)) d.open = false; };
    d.addEventListener('toggle', () => { document.removeEventListener('click', fora, true); if (d.open) document.addEventListener('click', fora, true); });
    d.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && d.open) { ev.preventDefault(); ev.stopPropagation(); d.open = false; d.querySelector('summary').focus(); } });
    d.addEventListener('click', (ev) => ev.stopPropagation()); return d;
  }
  const baixarCsv = (nome, linhas) => {
    const texto = linhas.map((l) => l.map((c) => { const t = String(c ?? ''); return /[",\n;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' })); const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const quandoFoi = (iso) => (iso ? hora(iso) : null);

  async function resultadosCompletosDaRun(e, id) {
    const dados = []; let pagina = { limite: 100 }; const vistas = new Set();
    for (let n = 0; n < 100; n++) {
      const r = await api.servicoConsultar(e.id, 'qase', 'resultados', pagina, String(id));
      if (!r.ok) return r;
      dados.push(...r.data.dados);
      const proxima = r.data.proxima;
      if (proxima == null) return { ...r, data: { ...r.data, dados } };
      if (vistas.has(String(proxima))) break;
      vistas.add(String(proxima));
      pagina = typeof proxima === 'string' ? { cursor: proxima, limite: 100 } : { offset: proxima, limite: 100 };
    }
    return { ok: false, error: tr('A consulta de resultados ficou incompleta. Tente novamente.') };
  }

  /** Página da run. `destino`: { corpo, voltar }, a área onde ela aparece e como voltar à lista de onde veio. */
  async function abrirRunQase(e, x, destino) {
    const { corpo, voltar } = destino; corpo.replaceChildren(DS.carregando('Consultando o Qase…'));
    const mem = memoriaDaTela('testes', e.id); const vq = vinc(e, 'qase');
    const [r, detalhe, casos, suites, perm] = await Promise.all([resultadosCompletosDaRun(e, x.id), api.servicoConsultar(e.id, 'qase', 'run', {}, String(x.id)),
      mem.casos || carregarQase(e, mem, 'casos'), mem.suites || carregarQase(e, mem, 'suites'), escritaDoProjeto(e)]); if (!corpo.isConnected) return;
    if (!r.ok || !detalhe.ok) {
      corpo.replaceChildren(DS.estadoTela('erro', 'Não foi possível abrir a run', !detalhe.ok ? detalhe.error : r.error, [DS.acao('Tentar novamente', () => abrirRunQase(e, x, destino), { icone: 'atualizar' }), DS.acao('Voltar', () => voltar())]));
      return;
    }
    if (casos && !casos.erro) mem.casos = casos; if (suites && !suites.erro) mem.suites = suites;
    const andamento = await api.runAndamento(e.id, 'qase-' + x.id);
    const inicios = andamento.ok ? andamento.data : [];
    if (!andamento.ok) avisar(tr('Não foi possível consultar quem iniciou os testes.') + ' ' + andamento.error, true);
    const esc = !!perm.qase; const run = { ...x, ...(detalhe.ok && detalhe.data.dados ? detalhe.data.dados : {}) }; const res = r.data.dados;
    const catalogo = new Map((casos?.itens || []).map((c) => [String(c.id), c])); const nomesDeSuite = new Map((suites?.itens || []).map((s) => [Number(s.id), s.title]));
    // Um caso pode ter mais de um resultado na run; vale o mais recente.
    const ultimo = new Map(); for (const z of res) { const a = ultimo.get(Number(z.case_id)); if (!a || !(Date.parse(a.end_time) > Date.parse(z.end_time))) ultimo.set(Number(z.case_id), z); }
    const ids = [...new Set([...(run.cases || []).map((k) => Number(k?.case_id ?? k?.id ?? k)), ...ultimo.keys()])].filter(Number.isFinite);
    const linhas = ids.map((id) => ({ id, titulo: nomeDeCaso(catalogo, id), suiteId: catalogo.get(String(id))?.suite_id ?? null, res: ultimo.get(id) || null, historico: res.filter((z) => Number(z.case_id) === id).sort((a, b) => Date.parse(b.end_time) - Date.parse(a.end_time)), status: ultimo.get(id)?.status || 'untested' }));
    for (const l of linhas) { l.inicio = inicios.find(i => i.casoId === l.id); if (l.status === 'untested' && l.inicio) l.status = 'in_progress'; }
    let c = contagemDaRunQase(run, linhas); const codigo = (id) => vq.recurso.chave + '-' + id;
    const filtro = { q: '', campo: 'all', status: new Set() }; const selecionados = new Set(); let aba = 'casos', aberta = null, consultaDoCaso = 0, focoAnterior = null, casoDoFoco = null;
    const raiz = h('div', { class: 'qs-run', id: 'qs-run', 'data-run-qase': String(x.id) }); const principal = h('div', { class: 'qs-run-principal' }); const lateral = h('aside', { class: 'qs-run-lateral', 'aria-label': tr('Resumo da run') }); const gaveta = h('aside', { class: 'qs-gaveta', id: 'qs-gaveta', hidden: true, 'aria-label': tr('Caso da run') });
    raiz.append(principal, lateral, gaveta); corpo.replaceChildren(raiz);
    // O topo já está abaixo da navegação de Testes. Só as colunas rolam dentro dessa área útil.
    const medirArea = () => { if (!raiz.isConnected) { tamanho.disconnect(); return; } raiz.style.setProperty('--qs-altura', Math.max(0, window.innerHeight - raiz.getBoundingClientRect().top - 16) + 'px'); };
    const tamanho = new ResizeObserver(medirArea); tamanho.observe(raiz); tamanho.observe(corpo); tamanho.observe(document.documentElement); medirArea();
    raiz.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !gaveta.hidden) { ev.preventDefault(); fecharGaveta(); return; }
      const tab = ev.target.closest('[role="tab"]'); if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      const itens = [...tab.parentElement.querySelectorAll('[role="tab"]')]; const i = itens.indexOf(tab);
      const proximo = itens[ev.key === 'Home' ? 0 : ev.key === 'End' ? itens.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + itens.length) % itens.length]; ev.preventDefault(); proximo.click();
    });
    const recarregar = () => { delete mem.runsQase; return abrirRunQase(e, x, destino); };
    async function enviar(resultados) { const proximo = linhas.find(l => ['untested', 'in_progress'].includes(l.status) && !resultados.some(r => r.casoId === l.id)); const o = await executarOperacao(e, 'qase.publicar_resultados', { runId: Number(x.id), resultados }); if (o?.estado === 'CONFIRMADA') await abrirRunQase(e, x, { ...destino, casoInicial: proximo?.id }); }
    const enviarStatus = (alvos, status) => (status === 'passed' || status === 'skipped' ? enviar(alvos.map((l) => ({ casoId: l.id, status, comentario: '' }))) : abrirGaveta(alvos, 'enviar', status));

    // ---------- Cabeçalho e ações ----------
    const exportar = () => baixarCsv(`run-${x.id}.csv`, [['ID', 'Título', 'Status', 'Duração (ms)', 'Término', 'Comentário'], ...linhas.map((l) => [codigo(l.id), l.titulo, l.status, l.res?.time_spent_ms ?? '', l.res?.end_time ?? '', l.res?.comment ?? ''])]);
    const encerrar = async () => { const o = await executarOperacao(e, 'qase.completar_run', { runId: Number(x.id) }); if (o?.estado === 'CONFIRMADA') await recarregar(); };
    const primeiroPendente = () => linhas.find((l) => l.status === 'in_progress') || linhas.find((l) => l.status === 'untested') || linhas[0];
    const automacoes = async () => {
      const runs = await chamar(() => api.runs(e.id)); if (!runs) return;
      let local = runs.find(r => r.runIdRemoto === Number(x.id));
      if (!local) local = await chamar(() => api.runPreparar({ espacoId: e.id, titulo: run.title || 'Run ' + x.id, ambiente: 'teste', runIdRemoto: Number(x.id), casos: linhas.map(l => ({ casoId: l.id, titulo: l.titulo })) }));
      if (local) await abrirRunLocal(e, local.id, esc);
    };
    const cab = h('div', { class: 'qs-cab' }, h('button', { type: 'button', class: 'qs-voltar', 'aria-label': tr('Voltar'), title: tr('Voltar'), onclick: () => voltar() }, '←'), h('h2', { class: 'qs-titulo', title: run.title || tr('Run {id}', { id: x.id }) }, run.title || tr('Run {id}', { id: x.id })),
      run.status != null ? estadoRunQase(run) : null, DS.chip('#' + x.id));
    const acoes = h('div', { class: 'qs-acoes' }, DS.acao('Iniciar testes manuais', () => { const l = primeiroPendente(); if (l) void abrirGaveta([l], 'enviar'); }, { id: 'qs-iniciar', icone: 'play', desabilitado: !esc || !linhas.length }), DS.acao('Rodar de novo', () => { void prepararRun(e, { planoId: run.plan_id || undefined, casos: ids, titulo: run.title }); }, { id: 'qs-rodar-de-novo', icone: 'atualizar', desabilitado: !ids.length, titulo: !ids.length ? 'Esta run ainda não tem casos.' : null }),
      DS.acao('Automações desta run', automacoes, { id: 'qs-automacoes', icone: 'play', desabilitado: !ids.length || window.PrumoConta?.soVer('testes') }), DS.acao('Exportar', exportar, { id: 'qs-exportar', icone: 'baixar' }), menuDe('Mais ações', [['Encerrar run', encerrar, { desabilitado: !esc }]], { id: 'qs-mais' }), !esc ? DS.info('Escrita no Qase desligada. Habilite em Projetos.') : null);
    const descricao = run.description ? h('details', { class: 'qs-descricao' }, h('summary', {}, tr('Descrição')), h('p', { class: 'ds-texto' }, run.description)) : null;
    const resumoCompacto = h('div', { class: 'qs-run-resumo', 'aria-label': tr('Resumo da run') }, h('strong', {}, tr('{p}% concluído', { p: c.concluido })), h('span', { class: 'ds-sub' }, tr('{a} de {b}', { a: c.feitos, b: c.total })), barraEmpilhada(c.n, c.total));
    const abas = h('div', { class: 'qs-abas', role: 'tablist', 'aria-label': tr('Seções da run') }); const conteudo = h('div', { class: 'qs-conteudo' });
    const desenharAbas = () => abas.replaceChildren(...[['casos', 'Casos', linhas.length], ['tempo', 'Linha do tempo', null]].map(([k, t, n]) => h('button', { type: 'button', role: 'tab', tabindex: aba === k ? 0 : -1, 'data-aba': k, 'aria-selected': String(aba === k), onclick: () => { aba = k; desenharAbas(); desenharConteudo(); abas.querySelector(`[data-aba="${k}"]`).focus({ preventScroll: true }); } }, tr(t), n != null ? h('span', { class: 'ds-n' }, String(n)) : null)));

    // ---------- Busca, filtro e lista por suíte ----------
    const busca = h('input', { type: 'search', class: 'qs-busca', id: 'qs-busca', placeholder: tr('Buscar…'), 'aria-label': tr('Buscar casos'), oninput: (ev) => { filtro.q = ev.target.value; desenharLista(); } });
    const campo = h('select', { class: 'qs-campo', 'aria-label': tr('Campo da busca'), onchange: (ev) => { filtro.campo = ev.target.value; desenharLista(); } }, [['all', 'Em todos os campos'], ['title', 'Título'], ['id', 'ID'], ['comment', 'Comentário']].map(([v, t]) => h('option', { value: v }, tr(t))));
    const chips = h('div', { class: 'qs-chips' });
    const menuFiltro = menuDe('Adicionar filtro', STATUS_QASE.map(([k, rotulo]) => [rotulo, () => { filtro.status.has(k) ? filtro.status.delete(k) : filtro.status.add(k); desenharLista(); }, { status: k }]), { id: 'qs-filtro' });
    menuFiltro.querySelector('summary').replaceChildren(tr('Adicionar filtro'));
    const botaoLote = DS.acao('Enviar resultado', () => abrirGaveta(linhas.filter((l) => selecionados.has(l.id)), 'enviar'), { id: 'qs-enviar-lote', compacto: true, icone: 'ok' });
    const lista = h('div', { class: 'qs-lista', id: 'run-qase-casos' });
    const passaNoFiltro = (l) => {
      if (filtro.status.size && !filtro.status.has(l.status)) return false; const q = paraBusca(filtro.q.trim()); if (!q) return true;
      const campos = { title: [l.titulo], id: [String(l.id), codigo(l.id)], comment: [l.res?.comment || ''] }; return (filtro.campo === 'all' ? [...campos.title, ...campos.id, ...campos.comment] : campos[filtro.campo]).some((t) => paraBusca(t).includes(q));
    };
    function linhaDoCaso(l) {
      const marcado = h('input', { type: 'checkbox', 'aria-label': tr('Selecionar {t}', { t: l.titulo }), checked: selecionados.has(l.id), onchange: (ev) => { ev.target.checked ? selecionados.add(l.id) : selecionados.delete(l.id); atualizarLote(); } });
      const kebab = menuDe('Ações do caso', [...RESULTADOS_QASE.map(([k, rotulo]) => [rotulo, () => enviarStatus([l], k), { status: k, desabilitado: !esc }]), ['Abrir caso', () => abrirCaso(e, l.id)]]);
      const ativar = (ev) => { if (ev.target.closest('input, button, .qs-menu')) return; abrirGaveta([l], 'enviar'); };
      return h('div', { class: 'qs-caso', role: 'row', tabindex: 0, 'data-caso-qase': String(l.id), 'data-status': l.status, 'aria-current': String(aberta === l.id), onclick: ativar, onkeydown: (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === ev.currentTarget) { ev.preventDefault(); abrirGaveta([l], 'enviar'); } } },
        marcado, h('span', { class: 'qs-id' }, String(l.id)), chipDoStatus(l.status), h('span', { class: 'qs-caso-titulo' }, h('span', { class: 'qs-caso-nome', title: l.titulo }, l.titulo), ...marcaDoAndamento(l.inicio, l.res?.end_time)), h('span', { class: 'qs-duracao' }, l.res?.time_spent_ms != null ? duracaoDaExecucao(l.res.time_spent_ms) : '—'), kebab);
    }
    function grupoDeSuite(suiteId, ls) {
      const contagem = {}; for (const [k] of STATUS_QASE) contagem[k] = ls.filter((l) => l.status === k).length; const tempo = ls.reduce((s, l) => s + (l.res?.time_spent_ms || 0), 0);
      const todos = h('input', { type: 'checkbox', 'aria-label': tr('Selecionar a suíte inteira'), checked: ls.every((l) => selecionados.has(l.id)), onclick: (ev) => ev.stopPropagation(), onchange: (ev) => { for (const l of ls) ev.target.checked ? selecionados.add(l.id) : selecionados.delete(l.id); desenharLista(); atualizarLote(); } });
      return h('details', { class: 'qs-suite', open: true, 'data-suite': String(suiteId ?? '') }, h('summary', {}, h('span', { class: 'qs-seta', 'aria-hidden': 'true' }, '▾'), todos, h('strong', {}, suiteId == null ? tr('Casos sem suíte') : (nomesDeSuite.get(Number(suiteId)) || tr('Suíte {id}', { id: suiteId }))), h('span', { class: 'qs-espaco' }), h('span', { class: 'qs-duracao' }, DS.icone('relogio'), duracaoDaExecucao(tempo)), barraEmpilhada(contagem, ls.length)), ...ls.map(linhaDoCaso));
    }
    function atualizarLote() {
      botaoLote.hidden = !selecionados.size; botaoLote.disabled = !esc || !selecionados.size;
      const n = lista.querySelector('.qs-selecionar-n'); if (n) { n.hidden = !selecionados.size; n.textContent = selecionados.size ? tr('{n} selecionado(s)', { n: selecionados.size }) : ''; }
      const vis = linhas.filter(passaNoFiltro); const todos = lista.querySelector('.qs-selecionar input'); if (todos) { todos.checked = !!vis.length && vis.every((l) => selecionados.has(l.id)); todos.indeterminate = vis.some((l) => selecionados.has(l.id)) && !todos.checked; }
      for (const grupo of lista.querySelectorAll('.qs-suite')) { const ls = vis.filter((l) => String(l.suiteId ?? '') === grupo.dataset.suite); const b = grupo.querySelector('summary input'); if (b) { b.checked = ls.every((l) => selecionados.has(l.id)); b.indeterminate = ls.some((l) => selecionados.has(l.id)) && !b.checked; } }
    }
    function desenharLista() {
      const vis = linhas.filter(passaNoFiltro); const grupos = new Map(); for (const l of vis) { const k = l.suiteId ?? null; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); }
      chips.replaceChildren(...[...filtro.status].map((k) => h('button', { type: 'button', class: 'qs-chip', onclick: () => { filtro.status.delete(k); desenharLista(); (chips.querySelector('button') || menuFiltro.querySelector('summary')).focus(); }, 'aria-label': tr('Remover filtro {s}', { s: rotuloDoStatus(k) }) }, tr('Status: {s}', { s: rotuloDoStatus(k) }), ' ×')));
      const todos = h('input', { type: 'checkbox', 'aria-label': tr('Selecionar todos'), checked: !!vis.length && vis.every((l) => selecionados.has(l.id)), onchange: (ev) => { for (const l of vis) ev.target.checked ? selecionados.add(l.id) : selecionados.delete(l.id); desenharLista(); atualizarLote(); lista.querySelector('.qs-selecionar input')?.focus(); } });
      lista.replaceChildren(
        h('div', { class: 'qs-selecionar' }, vis.length ? h('label', {}, todos, tr('Selecionar todos')) : null, h('span', { class: 'ds-sub qs-selecionar-n', hidden: true, 'aria-live': 'polite' }), botaoLote),
        vis.length ? h('div', { class: 'qs-colunas', role: 'row' }, h('span'), h('span', {}, 'ID'), h('span', {}, tr('Status')), h('span', {}, tr('Título')), h('span', {}, tr('Duração')), h('span')) : null,
        ...[...grupos].map(([k, ls]) => grupoDeSuite(k, ls)), vis.length ? null : h('p', { class: 'suave' }, linhas.length ? tr('Nenhum caso combina com a busca ou o filtro.') : tr('Esta run ainda não tem casos.')), !vis.length && linhas.length ? DS.acao('Limpar filtros', () => { filtro.q = ''; filtro.campo = 'all'; filtro.status.clear(); busca.value = ''; campo.value = 'all'; desenharLista(); busca.focus(); }, { compacto: true, id: 'qs-limpar-filtros' }) : null);
      atualizarLote();
    }
    const linhaDoTempo = () => { const maior = Math.max(1, ...res.map((z) => z.time_spent_ms || 0));
      return res.length ? h('ol', { class: 'qs-tempo' }, res.map((z) => { const barra = h('span', { class: 'qs-tempo-barra' }); barra.style.width = Math.max(2, ((z.time_spent_ms || 0) / maior) * 100) + '%'; barra.style.background = `var(${corDoStatus(z.status)})`;
        return h('li', {}, h('span', { class: 'qs-tempo-nome' }, nomeDeCaso(catalogo, z.case_id)), h('span', { class: 'qs-tempo-trilho' }, barra), h('span', { class: 'ds-sub' }, duracaoDaExecucao(z.time_spent_ms || 0))); })) : h('p', { class: 'suave' }, tr('Sem resultados para desenhar.')); };
    function desenharConteudo() {
      if (aba === 'tempo') { conteudo.replaceChildren(linhaDoTempo()); return; }
      conteudo.replaceChildren(h('div', { class: 'qs-barra-filtros' }, busca, campo, menuFiltro), chips, lista); desenharLista();
    }

    // ---------- Resumo à direita ----------
    const somaDeTempo = linhas.reduce((s, l) => s + (l.res?.time_spent_ms || 0), 0); const fins = res.map((z) => Date.parse(z.end_time)).filter(Number.isFinite);
    const etiquetas = (run.tags || []).map((t) => t.title || t).filter(Boolean);
    const detalhes = [[tr('Status'), run.status != null ? estadoRunQase(run) : null], [tr('Iniciada por'), run.author?.name || run.user?.name], [tr('Iniciada em'), quandoFoi(run.start_time)], [tr('Tempo total'), somaDeTempo ? duracaoDaExecucao(somaDeTempo) : null],
      [tr('Tempo decorrido'), fins.length > 1 ? duracaoDaExecucao(Math.max(...fins) - Math.min(...fins)) : null], [tr('Finalizada em'), quandoFoi(run.end_time)], [tr('Ambiente'), run.environment?.title || run.environment?.slug], [tr('Milestone'), run.milestone?.title], [tr('Plano'), run.plan_id ? '#' + run.plan_id : null], [tr('Etiquetas'), etiquetas.join(', ') || null]].filter(([, v]) => v);
    lateral.replaceChildren(roscaDaRun(c), h('dl', { class: 'qs-detalhes' }, detalhes.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));

    // ---------- Painel lateral do caso (execução, enviar resultado, histórico) ----------
    function fecharGaveta() { consultaDoCaso++; aberta = null; gaveta.hidden = true; raiz.removeAttribute('data-gaveta'); desenharLista(); const alvo = casoDoFoco != null ? lista.querySelector(`[data-caso-qase="${casoDoFoco}"]`) : focoAnterior; (alvo?.isConnected ? alvo : busca).focus({ preventScroll: true }); }
    async function abrirGaveta(alvos, aba0, statusInicial) {
      if (!alvos.length || !alvos[0]) return; const l = alvos[0]; const lote = alvos.length > 1; const consulta = ++consultaDoCaso;
      focoAnterior = document.activeElement; casoDoFoco = focoAnterior?.closest('[data-caso-qase]')?.dataset.casoQase ?? (lote ? null : l.id);
      aberta = lote ? null : l.id; raiz.setAttribute('data-gaveta', ''); gaveta.hidden = false; gaveta.tabIndex = -1; gaveta.replaceChildren(DS.carregando('Consultando o caso…')); desenharLista(); gaveta.focus({ preventScroll: true });
      const rc = lote ? null : await api.servicoConsultar(e.id, 'qase', 'caso', {}, String(l.id)); if (consulta !== consultaDoCaso || !raiz.isConnected) return;
      if (!lote && !rc?.ok) {
        gaveta.replaceChildren(DS.estadoTela('erro', 'Não foi possível consultar o caso', rc?.error, [DS.acao('Tentar novamente', () => abrirGaveta(alvos, aba0, statusInicial), { icone: 'atualizar' }), DS.acao('Fechar', fecharGaveta)], { compacto: true }));
        return;
      }
      if (!lote && esc && l.status === 'untested' && !l.inicio) {
        const iniciada = await api.runAndamento(e.id, 'qase-' + x.id, l.id);
        if (consulta !== consultaDoCaso || !raiz.isConnected) return;
        if (!iniciada.ok) { gaveta.replaceChildren(DS.estadoTela('erro', 'Não foi possível iniciar o caso', iniciada.error, [DS.acao('Tentar novamente', () => abrirGaveta(alvos, aba0, statusInicial))])); return; }
        l.inicio = iniciada.data[0]; l.status = 'in_progress'; c = contagemDaRunQase(run, linhas); resumoCompacto.replaceChildren(h('strong', {}, tr('{p}% concluído', { p: c.concluido })), h('span', { class: 'ds-sub' }, tr('{a} de {b}', { a: c.feitos, b: c.total })), barraEmpilhada(c.n, c.total)); lateral.replaceChildren(roscaDaRun(c), h('dl', { class: 'qs-detalhes' }, detalhes.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))); desenharLista();
      }
      const dados = rc?.ok ? rc.data.dados : {}; const passos = Array.isArray(dados.steps) ? dados.steps : []; let atual = aba0;
      const topo = h('div', { class: 'qs-gaveta-topo' }), corpoDaGaveta = h('div', { class: 'qs-gaveta-corpo' }), meta = h('dl', { class: 'qs-detalhes qs-gaveta-meta' });
      const abasDaGaveta = lote ? [['enviar', 'Enviar resultado']] : [['execucao', 'Execução'], ['enviar', 'Enviar resultado'], ['historico', 'Histórico']];
      const desenharTopo = () => topo.replaceChildren(h('div', { class: 'qs-gaveta-acoes' }, lote ? h('strong', {}, tr('{n} casos selecionados', { n: alvos.length })) : DS.acao('Rodar de novo', () => { void prepararRun(e, { planoId: run.plan_id || undefined, casos: [l.id], titulo: l.titulo }); }, { compacto: true, icone: 'atualizar' }),
        h('button', { type: 'button', class: 'ds-wb-mini', 'aria-label': tr('Fechar painel do caso'), onclick: fecharGaveta }, '×')),
        h('div', { class: 'qs-abas', role: 'tablist' }, abasDaGaveta.map(([k, t]) => h('button', { type: 'button', role: 'tab', tabindex: atual === k ? 0 : -1, 'data-aba-gaveta': k, 'aria-selected': String(atual === k), onclick: () => { atual = k; desenharTopo(); desenharCorpo(); topo.querySelector(`[data-aba-gaveta="${k}"]`).focus({ preventScroll: true }); } }, tr(t)))));
      function execucao() {
        const rs = l.res; const anexos = Array.isArray(rs?.attachments) ? rs.attachments : [];
        return [h('h3', { class: 'ds-h' }, h('span', { class: 'qs-id' }, codigo(l.id)), ' ', l.titulo), chipDoStatus(l.status),
          DS.bloco('Descrição', DS.texto(dados.description, 'Sem descrição.')), dados.preconditions ? DS.bloco('Pré-condições', DS.texto(dados.preconditions)) : null,
          DS.bloco('Resultado obtido', rs?.comment ? DS.texto(rs.comment) : h('p', { class: 'suave' }, tr('Ainda sem resultado nesta run.'))),
          passos.length ? DS.bloco(tr('Passos ({n})', { n: passos.length }), h('ol', { class: 'qs-passos' }, passos.map((p, i) => { const sr = Array.isArray(rs?.steps) ? rs.steps[i]?.status : null; return h('li', {}, h('span', { class: 'qs-id' }, String(p.position ?? i + 1)), h('div', {}, h('strong', {}, p.action || '—'), p.data ? h('span', { class: 'ds-sub' }, tr('Dados: {d}', { d: p.data })) : null, p.expected_result ? h('span', { class: 'ds-sub' }, tr('Esperado: {r}', { r: p.expected_result })) : null), sr ? chipDoStatus(sr) : null); }))) : null,
          DS.bloco('Evidências', anexos.length ? h('ul', { class: 'ds-evid-lista', id: 'qs-anexos' }, anexos.map((a) => h('li', { class: 'ds-evid-arquivo' }, h('div', { class: 'ds-evid-cab' }, DS.icone((a.mime || '').startsWith('image/') ? 'imagem' : 'arquivo'), h('strong', {}, a.filename || a.hash || '—'), a.size != null ? h('span', { class: 'ds-sub' }, tamanhoDoArquivo(a.size)) : null)))) : h('p', { class: 'suave' }, tr('O resultado atual não tem anexos no Qase.')))];
      }
      function historico() { return l.historico.length ? [h('ol', { class: 'qs-historico' }, l.historico.map((z) => h('li', {}, chipDoStatus(z.status), h('span', { class: 'ds-sub' }, [quandoFoi(z.end_time), z.time_spent_ms != null ? duracaoDaExecucao(z.time_spent_ms) : null, z.is_api_result ? tr('automação (API)') : tr('manual')].filter(Boolean).join(' · ')), z.comment ? h('p', { class: 'ds-texto' }, z.comment) : null)))] : [h('p', { class: 'suave' }, tr('Nenhum resultado registrado para este caso.'))]; }
      function formulario() {
        const marcas = passos.map(() => null); const notas = passos.map(() => ''); const anexosNovos = []; let status = statusInicial || null; let salvando = false;
        const comentario = h('textarea', { id: 'qr-comentario', rows: 3, maxlength: 2000, placeholder: tr('O que foi observado'), 'aria-label': tr('Comentário do resultado') }); const erro = h('p', { class: 'ds-sub', role: 'alert' });
        const gerais = RESULTADOS_QASE.map(([s, rotulo]) => h('button', { type: 'button', class: 'qs-resultado', 'data-status': s, disabled: !esc, onclick: () => { status = s; marcar(); } }, h('i', { 'data-cor': s }), tr(rotulo)));
        const enviarBtn = DS.acao('Enviar resultado…', () => confirmarEnvio(), { id: 'qr-enviar', primaria: true }); enviarBtn.disabled = true;
        const linhasDePasso = passos.map((p, i) => { const nota = h('input', { type: 'text', maxlength: 2000, hidden: true, placeholder: tr('Comentário do passo'), 'aria-label': tr('Comentário do passo {n}', { n: p.position ?? i + 1 }), oninput: (ev) => { notas[i] = ev.target.value; } });
          const bs = ['passed', 'failed', 'blocked'].map((s) => h('button', { type: 'button', class: 'qs-passo-r', 'data-status': s, disabled: !esc, title: rotuloDoStatus(s), 'aria-label': rotuloDoStatus(s) + ' · ' + tr('passo {n}', { n: p.position ?? i + 1 }), onclick: () => { marcas[i] = marcas[i] === s ? null : s; sugerir(); marcar(); } }, STATUS_QASE.find(([k]) => k === s)[4]));
          return { bs, nota, el: h('li', {}, h('span', { class: 'qs-id' }, String(p.position ?? i + 1)), h('div', { class: 'qs-passo-texto' }, h('strong', {}, p.action || '—'), p.data ? h('span', { class: 'ds-sub' }, tr('Dados: {d}', { d: p.data })) : null, p.expected_result ? h('span', { class: 'ds-sub' }, tr('Esperado: {r}', { r: p.expected_result })) : null, nota), h('div', { class: 'qs-passo-botoes' }, bs)) }; });
        // Mesmas regras padrão do Qase: um passo com falha reprova o caso; todos os passos passados aprovam.
        function sugerir() { if (marcas.includes('failed')) status = 'failed'; else if (marcas.includes('blocked')) status = 'blocked'; else if (marcas.length && marcas.every((m) => m === 'passed')) status = 'passed'; }
        function marcar() { gerais.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.status === status))); linhasDePasso.forEach((p, i) => { p.bs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.status === marcas[i]))); p.nota.hidden = !(marcas[i] === 'failed' || marcas[i] === 'blocked'); }); enviarBtn.disabled = !esc || !status; erro.textContent = ''; }
        async function confirmarEnvio() {
          if (!status || salvando) return;
          if (!['passed', 'skipped'].includes(status) && comentario.value.trim().length < 3) { erro.textContent = tr('Descreva o que aconteceu (mínimo de 3 caracteres).'); comentario.focus(); return; }
          const completo = !lote && passos.length > 0 && marcas.every(Boolean);
          salvando = true; enviarBtn.disabled = true;
          try { await enviar(alvos.map((a) => ({ casoId: a.id, status, ...(!lote && l.inicio ? { tempoMs: Math.min(31536000000, Math.max(0, Date.now() - Date.parse(l.inicio.em))) } : {}), comentario: comentario.value.trim(), ...(!lote && anexosNovos.length ? { anexos: anexosNovos.map((z) => z.hash) } : {}), ...(completo ? { passos: passos.map((_, i) => ({ status: marcas[i], comentario: notas[i].trim() })) } : {}) }))); } finally { salvando = false; marcar(); }
        }
        const novosEl = h('ul', { class: 'ds-evid-lista', id: 'qr-anexos-novos' });
        const anexarBtn = DS.acao('Anexar arquivo…', async () => { const o = await executarOperacao(e, 'qase.anexar', {}, { tipo: 'arquivo' }); if (o?.estado === 'CONFIRMADA' && o.remoto?.id) { anexosNovos.push({ hash: o.remoto.id, nome: o.remoto.detalhes?.arquivo || o.remoto.id }); novosEl.replaceChildren(...anexosNovos.map((z) => h('li', { class: 'ds-evid-arquivo' }, h('div', { class: 'ds-evid-cab' }, DS.icone('arquivo'), h('strong', {}, z.nome), DS.chip('Novo'))))); } }, { id: 'qr-anexar', compacto: true, icone: 'mais', desabilitado: !esc || lote });
        const nodos = [h('h3', { class: 'ds-h' }, lote ? tr('{n} casos selecionados', { n: alvos.length }) : l.titulo), ...(!lote ? marcaDoAndamento(l.inicio, l.res?.end_time) : []), !lote && dados.description ? DS.bloco('Descrição', DS.texto(dados.description)) : null, !lote && dados.preconditions ? DS.bloco('Pré-condições', DS.texto(dados.preconditions)) : null, esc ? guiaDoFluxo() : null, !esc ? DS.info('Escrita no Qase desligada. Habilite em Projetos.') : null, h('div', { class: 'qs-resultados', role: 'group', 'aria-label': tr('Resultado') }, gerais),
          !lote && passos.length ? h('ol', { class: 'qs-passos qs-passos-form' }, linhasDePasso.map((p) => p.el)) : null, !lote && passos.length ? h('p', { class: 'ds-sub' }, tr('Marque todos os passos para enviar o resultado de cada um; sem isso vai só o resultado do caso.')) : null,
          comentario, h('div', { class: 'qs-evid-form' }, anexarBtn), novosEl, erro, h('div', { class: 'ds-cab-acoes' }, enviarBtn, DS.acao('Cancelar', fecharGaveta, { compacto: true }))];
        queueMicrotask(marcar); return nodos;
      }
      function desenharCorpo() { corpoDaGaveta.replaceChildren(...[].concat(atual === 'execucao' ? execucao() : atual === 'historico' ? historico() : formulario()).filter(Boolean)); }
      const rs = l.res; const feito = rs?.end_time ? Date.parse(rs.end_time) : null; const inicio = feito && rs.time_spent_ms != null ? feito - rs.time_spent_ms : null;
      if (!lote) meta.replaceChildren(...[[tr('Caso'), codigo(l.id)], [tr('Executado por'), rs?.author?.name || rs?.user?.name], [tr('Iniciado em'), inicio ? hora(new Date(inicio).toISOString()) : null], [tr('Duração'), rs?.time_spent_ms != null ? duracaoDaExecucao(rs.time_spent_ms) : null], [tr('Finalizado em'), quandoFoi(rs?.end_time)], [tr('Tipo de resultado'), rs ? (rs.is_api_result ? tr('Automatizado') : tr('Manual')) : null]].filter(([, v]) => v).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
      desenharTopo(); desenharCorpo(); gaveta.replaceChildren(topo, h('div', { class: 'qs-gaveta-grade' }, corpoDaGaveta, meta));
    }

    principal.replaceChildren(cab, acoes, descricao, resumoCompacto, abas, conteudo); desenharAbas(); desenharConteudo();
    if (destino.casoInicial != null) { const l = linhas.find(l => l.id === destino.casoInicial); if (l) await abrirGaveta([l], 'enviar'); }
  }
  /** "há 21 segundos", "ontem"… no idioma da janela. */
  function quandoRelativo(valor) {
    const t = Date.parse(valor); if (!Number.isFinite(t)) return '—';
    const seg = Math.round((t - Date.now()) / 1000); const abs = Math.abs(seg); const rtf = new Intl.RelativeTimeFormat(document.documentElement.lang || 'pt-BR', { numeric: 'auto' });
    return abs < 60 ? rtf.format(seg, 'second') : abs < 3600 ? rtf.format(Math.round(seg / 60), 'minute') : abs < 86400 ? rtf.format(Math.round(seg / 3600), 'hour') : rtf.format(Math.round(seg / 86400), 'day');
  }
  /** "há 3 dias" com a data completa no tooltip e em datetime. */
  const tempoRelativo = (valor) => (valor && Number.isFinite(Date.parse(valor)) ? h('time', { datetime: new Date(valor).toISOString(), title: hora(valor) }, quandoRelativo(valor)) : h('span', { class: 'suave' }, '—'));
  const dataDoPlano = (x, campo) => x[campo] || x[campo + '_at'] || null;
  /** Enter abre; setas sobem e descem entre as linhas da tabela; Esc fecha o menu ⋯ aberto e devolve o foco a ele. */
  function navegarEntreLinhas(ev, abrir) {
    if (ev.key === 'Escape') { const m = ev.target.closest('details[open]') || ev.currentTarget.querySelector('details[open]'); if (m) { m.open = false; m.querySelector('summary')?.focus(); ev.stopPropagation(); } return; }
    if (ev.target !== ev.currentTarget) return;
    if ((ev.key === 'Enter' || ev.key === ' ') && abrir) { ev.preventDefault(); void abrir(); }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { const alvo = ev.key === 'ArrowDown' ? ev.currentTarget.nextElementSibling : ev.currentTarget.previousElementSibling; if (alvo) { ev.preventDefault(); alvo.focus(); } }
  }
  const copiarTexto = (texto) => { void navigator.clipboard?.writeText(String(texto)).then(() => avisar(tr('Copiado.')), () => avisar(tr('Não foi possível copiar.'), true)); };
  /** "1 run criada…" / "3 runs criadas…" no plural certo. */
  const contarRunsPlano = (n) => tr(n === 1 ? '1 run criada a partir deste plano' : '{n} runs criadas a partir deste plano', { n });

  async function telaPlanos(e, mem, corpo) {
    const esc = !!(await escritaDoProjeto(e)).qase; const f = mem.estadoPlanos || (mem.estadoPlanos = { q: '', ordem: 'criado', desc: true, pagina: 1, porPagina: 25 });
    const destino = { corpo, voltar: async () => { const id = corpo.querySelector('#qs-plano')?.dataset.plano; corpo.replaceChildren(); await telaPlanos(e, mem, corpo); (corpo.querySelector('.qs-linha-plano[data-plano="' + id + '"]') || corpo.querySelector('#planos-busca'))?.focus(); } };
    const contagem = h('span', { class: 'qs-contagem suave', id: 'planos-contagem', 'aria-live': 'polite' }); const area = h('div', { id: 'planos-area' }, DS.esqueleto(5)); const fonte = h('div');
    const busca = h('input', { type: 'search', class: 'qs-busca', id: 'planos-busca', placeholder: tr('Buscar planos'), autocomplete: 'off', 'aria-label': tr('Buscar planos'), value: f.q, oninput: (ev) => { f.q = ev.target.value; f.pagina = 1; desenhar(); } });
    // Como no Qase: a busca abre a barra e a ação primária fecha, à direita; contagem e Atualizar ficam no meio.
    corpo.append(h('div', { class: 'qs-barra-filtros' }, busca, h('span', { class: 'qs-espaco' }), contagem, DS.acao('Atualizar', async () => { delete mem.planos; await carregar(); }, { id: 'planos-atualizar', compacto: true, icone: 'atualizar' }), DS.acao('Criar plano', () => novoPlano(e, esc), { id: 'plano-novo', primaria: true, icone: 'mais' })), fonte, area);
    let dados = null, corridas = [];
    const horaDaRun = (z) => String(dataDoPlano(z, 'start_time') || dataDoPlano(z, 'created') || '');
    const runsDoPlano = (id) => corridas.filter(z => String(z.plan_id) === String(id)).sort((a, b) => horaDaRun(b).localeCompare(horaDaRun(a)));
    /** Progresso do plano é o resultado da run mais recente dele — somar todas as runs contaria o mesmo caso duas vezes. */
    function progressoDoPlano(id) {
      const doPlano = runsDoPlano(id); const st = doPlano[0] && doPlano[0].stats;
      if (!st) return { runs: doPlano.length, aprovada: -1 };
      const total = Number(st.total || 0);
      return { runs: doPlano.length, total, pass: Number(st.passed || 0), fail: Number(st.failed || 0), blocked: Number(st.blocked || 0), notRun: Number(st.untested || 0), aprovada: total ? Number(st.passed || 0) / total : -1 };
    }
    const valores = { titulo: (x) => String(x.title || '').toLowerCase(), criado: (x) => Date.parse(dataDoPlano(x, 'created')) || 0, atualizado: (x) => Date.parse(dataDoPlano(x, 'updated')) || 0, duracao: (x) => Number(x.average_time || 0), casos: (x) => Number(x.cases_count ?? 0), progresso: (x) => progressoDoPlano(x.id).aprovada };
    function desenhar(foco) {
      if (!dados) return; const q = f.q.trim().toLowerCase(); const v = valores[f.ordem] || valores.criado;
      const itens = dados.itens.filter((x) => !q || String(x.title || '').toLowerCase().includes(q) || String(x.id).includes(q)).sort((a, b) => (v(a) > v(b) ? 1 : v(a) < v(b) ? -1 : 0) * (f.desc ? -1 : 1));
      const paginas = Math.max(1, Math.ceil(itens.length / f.porPagina)); f.pagina = Math.min(f.pagina, paginas); const pagina = itens.slice((f.pagina - 1) * f.porPagina, f.pagina * f.porPagina);
      const cabeca = (k, t, extra) => h('th', { 'aria-sort': f.ordem === k ? (f.desc ? 'descending' : 'ascending') : 'none', scope: 'col', class: extra || null }, h('button', { type: 'button', class: 'qs-ordenar', 'data-ordem': k, onclick: () => { f.desc = f.ordem === k ? !f.desc : k === 'titulo' ? false : true; f.ordem = k; desenhar('[data-ordem="' + k + '"]'); } }, tr(t), h('span', { class: 'qs-seta-ordem', 'aria-hidden': 'true' }, f.ordem === k ? (f.desc ? '↓' : '↑') : '↕')));
      const linhas = pagina.map((x) => { const abrir = () => abrirPlano(e, x, destino); const p = progressoDoPlano(x.id);
        return h('tr', { class: 'qs-linha-plano', tabindex: 0, 'data-plano': String(x.id), 'aria-label': tr('Abrir plano {id}', { id: x.id }), onclick: (ev) => { if (!ev.target.closest('details, button')) void abrir(); }, onkeydown: (ev) => { navegarEntreLinhas(ev, abrir); } },
          h('td', {}, h('div', { class: 'qs-titulo-celula' }, h('strong', { title: x.title || '' }, x.title || '—'), h('span', { class: 'qs-id' }, '#' + x.id))), h('td', { class: 'qs-num c-casos' }, String(x.cases_count ?? 0)),
          h('td', { class: 'c-progresso' }, p.total ? barraResultado({ total: p.total, pass: p.pass, fail: p.fail, blocked: p.blocked, notRun: p.notRun }, { compacta: true }) : h('span', { class: 'suave' }, p.runs ? tr('{n} run(s) sem resultado', { n: p.runs }) : tr('sem run'))),
          h('td', { class: 'c-criado' }, h('div', { class: 'qs-celula-data' }, tempoRelativo(dataDoPlano(x, 'created')), x.created_by ? h('span', { class: 'qs-por', 'data-i18n-ignore': '' }, tr('por {q}', { q: String(x.created_by) })) : null)), h('td', { class: 'c-atualizado' }, tempoRelativo(dataDoPlano(x, 'updated'))),
          h('td', { class: 'qs-celula-menu c-menu' }, menuDe('Ações do plano', [['Abrir', abrir], ['Iniciar run', () => prepararRunDoPlano(e, x)], ['Copiar ID', () => copiarTexto(x.id)]])));
      });
      const de = itens.length ? (f.pagina - 1) * f.porPagina + 1 : 0; const ate = Math.min(itens.length, f.pagina * f.porPagina);
      contagem.textContent = tr('{n} plano(s)', { n: itens.length });
      area.replaceChildren(!itens.length ? (dados.itens.length ? DS.estadoTela('vazio', 'Nenhum plano combina com a busca.', '', [DS.acao('Limpar busca', () => { f.q = ''; busca.value = ''; desenhar(); busca.focus(); }, { id: 'planos-limpar-busca', compacto: true })], { compacto: true }) : DS.estadoTela('vazio', 'Nenhum plano retornado pelo Qase', 'Crie um plano para reunir casos e iniciar runs a partir dele.', [], { compacto: true }))
        : h('table', { class: 'qs-tabela qs-planos', id: 'planos-tabela' }, h('thead', {}, h('tr', {}, cabeca('titulo', 'Título'), cabeca('casos', 'Casos', 'qs-num c-casos'), cabeca('progresso', 'Progresso', 'c-progresso'), cabeca('criado', 'Criado', 'c-criado'), cabeca('atualizado', 'Atualizado', 'c-atualizado'), h('th', { 'aria-label': tr('Ações'), class: 'c-menu' }))), h('tbody', {}, linhas)),
        itens.length ? h('div', { class: 'qs-paginacao' }, h('label', {}, tr('Linhas por página'), ' ', h('select', { 'aria-label': tr('Linhas por página'), onchange: (ev) => { f.porPagina = Number(ev.target.value); f.pagina = 1; desenhar('.qs-paginacao select'); } }, [10, 25, 50, 100].map((n) => h('option', { value: n, selected: n === f.porPagina }, String(n))))),
          h('span', { class: 'qs-espaco' }), h('span', { class: 'qs-pagina' }, tr('{a}–{b} de {c}', { a: de, b: ate, c: itens.length })),
          h('button', { type: 'button', 'data-pagina': 'anterior', 'aria-label': tr('Página anterior'), disabled: f.pagina <= 1, onclick: () => { f.pagina--; desenhar('[data-pagina="anterior"]'); } }, '‹'), h('span', { class: 'qs-pagina' }, `${f.pagina} / ${paginas}`), h('button', { type: 'button', 'data-pagina': 'proxima', 'aria-label': tr('Próxima página'), disabled: f.pagina >= paginas, onclick: () => { f.pagina++; desenhar('[data-pagina="proxima"]'); } }, '›')) : null);
      if (foco) { const alvo = area.querySelector(foco); (alvo?.disabled ? area.querySelector('.qs-paginacao button:not(:disabled)') : alvo)?.focus(); }
    }
    async function carregar() {
      area.replaceChildren(DS.esqueleto(5)); const p = (mem.planos = mem.planos || await carregarQase(e, mem, 'planos')); dados = p;
      // As runs vêm junto para o progresso de cada plano; a consulta é a mesma que a aba Runs já usa e fica em memória.
      const r = mem.runsQase || await carregarQase(e, mem, 'runs', { limite: 100 }); if (r && !r.erro) { mem.runsQase = r; corridas = r.itens || []; }
      fonte.replaceChildren(p.erro && p.itens.length ? DS.alerta('Consulta parcial do Qase: alguns planos podem não aparecer. Atualize para tentar novamente.', 'falha') : null);
      if (p.erro && !p.itens.length) { area.replaceChildren(DS.estadoTela('erro', 'Não foi possível consultar os planos', p.erro)); return; }
      desenhar();
    }
    await carregar();
  }
  const prepararRunDoPlano = async (e, x) => {
    const r = await api.servicoConsultar(e.id, 'qase', 'plano', {}, String(x.id));
    if (!r.ok) { avisar(tr('Não foi possível abrir o plano') + ': ' + r.error, true); return; }
    const casos = Array.isArray(r.data.dados?.cases) ? r.data.dados.cases.map((c) => Number(c?.case_id ?? c?.id ?? c)).filter((id) => Number.isInteger(id) && id > 0) : [];
    if (!casos.length) { avisar(tr('Este plano não tem casos para iniciar uma run.'), true); return; }
    void prepararRun(e, { planoId: Number(x.id), casos, titulo: x.title });
  };

  /** Página do plano: casos do plano e runs criadas a partir dele; "Iniciar run" já leva os casos e o plano. */
  async function abrirPlano(e, x, destino, abaInicial = 'casos') {
    const { corpo } = destino; const voltar = () => destino.voltar(); corpo.replaceChildren(DS.carregando('Consultando o Qase…')); const mem = memoriaDaTela('testes', e.id); const vq = vinc(e, 'qase');
    const [r, casosQase, suites, runs] = await Promise.all([api.servicoConsultar(e.id, 'qase', 'plano', {}, String(x.id)), mem.casos || carregarQase(e, mem, 'casos'), mem.suites || carregarQase(e, mem, 'suites'), mem.runsQase || carregarQase(e, mem, 'runs', { limite: 50 })]); if (!corpo.isConnected) return;
    if (!r.ok) { corpo.replaceChildren(DS.estadoTela('erro', 'Não foi possível abrir o plano', r.error, [DS.acao('Voltar', () => voltar())])); return; }
    if (casosQase && !casosQase.erro) mem.casos = casosQase; if (suites && !suites.erro) mem.suites = suites; if (runs && !runs.erro) mem.runsQase = runs;
    const d = r.data.dados || {}; const casos = Array.isArray(d.cases) ? d.cases : []; const catalogo = new Map((casosQase?.itens || []).map((c) => [String(c.id), c])); const nomesDeSuite = new Map((suites?.itens || []).map((s) => [Number(s.id), s.title]));
    const idDoCaso = (c) => Number(c?.case_id ?? c?.id ?? c); const doPlano = (runs?.itens || []).filter((z) => String(z.plan_id) === String(x.id)).sort((a, b) => String(dataDoPlano(b, 'start_time') || dataDoPlano(b, 'created') || '').localeCompare(String(dataDoPlano(a, 'start_time') || dataDoPlano(a, 'created') || ''))); let aba = abaInicial;
    // Resumo do plano como no Qase: a barra de resultados da run mais recente dele, com o total de runs.
    const statsDaUltima = doPlano[0] && doPlano[0].stats;
    const resumoDoPlano = statsDaUltima
      ? h('div', { class: 'qs-plano-resumo', id: 'plano-resumo' }, barraResultado({ total: Number(statsDaUltima.total || 0), pass: Number(statsDaUltima.passed || 0), fail: Number(statsDaUltima.failed || 0), blocked: Number(statsDaUltima.blocked || 0), notRun: Number(statsDaUltima.untested || 0) }, { compacta: true }), h('span', { class: 'suave' }, contarRunsPlano(doPlano.length)))
      : h('p', { class: 'suave', id: 'plano-resumo' }, doPlano.length ? tr('{n} run(s) sem resultado', { n: doPlano.length }) : tr('Nenhuma run criada a partir deste plano.'));
    const abas = h('div', { class: 'qs-abas', role: 'tablist', 'aria-label': tr('Seções do plano') }); const conteudo = h('div', { class: 'qs-conteudo', id: 'plano-painel', role: 'tabpanel', 'aria-labelledby': 'plano-aba-casos' });
    const vazio = (texto) => DS.estadoTela('vazio', texto, '', [], { compacto: true });
    const tabelaDeCasos = () => (casos.length ? h('table', { class: 'qs-tabela qs-plano-casos', id: 'plano-casos-lista' }, h('thead', {}, h('tr', {}, h('th', {}, 'ID'), h('th', {}, tr('Título')), h('th', {}, tr('Suíte')))),
      h('tbody', {}, casos.map((c) => { const id = idDoCaso(c); const suite = catalogo.get(String(id))?.suite_id; const abrir = () => abrirCaso(e, id); return h('tr', { class: 'qs-linha-plano', tabindex: 0, 'data-caso-qase': String(id), onclick: () => void abrir(), onkeydown: (ev) => navegarEntreLinhas(ev, abrir) },
        h('td', {}, h('span', { class: 'qs-id' }, vq.recurso.chave + '-' + id)), h('td', {}, h('strong', { class: 'qs-corta', title: nomeDeCaso(catalogo, id) }, nomeDeCaso(catalogo, id))), h('td', { class: 'suave' }, suite != null ? (nomesDeSuite.get(Number(suite)) || '#' + suite) : tr('Casos sem suíte'))); }))) : vazio(tr('O Qase não retornou casos para este plano.')));
    const tabelaDeRuns = () => {
      if (runs?.erro && !doPlano.length) return DS.estadoTela('erro', tr('Não foi possível consultar as runs do plano'), runs.erro, [DS.acao('Tentar novamente', () => { delete mem.runsQase; return abrirPlano(e, x, destino, 'runs'); }, { icone: 'atualizar' })], { compacto: true });
      if (!doPlano.length) return vazio(tr('Nenhuma run criada a partir deste plano.'));
      const tabela = h('table', { class: 'qs-tabela qs-plano-runs', id: 'plano-runs-lista' },
        h('thead', {}, h('tr', {}, h('th', {}, tr('Título')), h('th', {}, tr('Estado')), h('th', { class: 'qs-num' }, tr('Resultados')), h('th', {}, tr('Criada')))),
        h('tbody', {}, doPlano.map((z) => {
          const abrir = () => abrirRunQase(e, z, { corpo, voltar: async () => { await abrirPlano(e, x, destino, 'runs'); corpo.querySelector('[data-run-qase="' + z.id + '"]')?.focus(); } });
          return h('tr', { class: 'qs-linha-plano', tabindex: 0, 'data-run-qase': String(z.id), onclick: () => void abrir(), onkeydown: (ev) => navegarEntreLinhas(ev, abrir) },
            h('td', {}, h('div', { class: 'qs-titulo-celula' }, h('strong', { title: z.title || '' }, z.title || tr('Run {id}', { id: z.id })), h('span', { class: 'qs-id' }, '#' + z.id))),
            h('td', {}, z.status != null ? estadoRunQase(z) : '—'),
            h('td', { class: 'qs-num' }, z.stats ? resultadoDaRun(barraResultado({ total: z.stats.total || 0, pass: z.stats.passed || 0, fail: z.stats.failed || 0, blocked: z.stats.blocked || 0, notRun: z.stats.untested || 0 }, { compacta: true }), null) : '—'),
            h('td', {}, tempoRelativo(dataDoPlano(z, 'start_time') || dataDoPlano(z, 'created'))));
        })));
      return h('div', {}, runs?.erro ? DS.alerta(tr('Consulta parcial do Qase: algumas runs podem não aparecer.'), 'falha') : null, tabela);
    };
    const desenhar = (foco = false) => { abas.replaceChildren(...[['casos', 'Casos', casos.length || d.cases_count || 0], ['runs', 'Runs', doPlano.length]].map(([k, t, n]) => h('button', { type: 'button', role: 'tab', id: 'plano-aba-' + k, 'data-aba': k, 'aria-controls': 'plano-painel', tabindex: aba === k ? 0 : -1, 'aria-selected': String(aba === k), onclick: () => { aba = k; desenhar(true); }, onkeydown: (ev) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) { ev.preventDefault(); aba = ev.key === 'Home' ? 'casos' : ev.key === 'End' ? 'runs' : aba === 'casos' ? 'runs' : 'casos'; desenhar(true); } } }, tr(t), h('span', { class: 'ds-n' }, String(n))))); conteudo.setAttribute('aria-labelledby', 'plano-aba-' + aba); conteudo.replaceChildren(aba === 'casos' ? tabelaDeCasos() : tabelaDeRuns()); if (foco) abas.querySelector('[aria-selected="true"]')?.focus(); };
    desenhar();
    const curta = !d.description || String(d.description).length <= 200;
    corpo.replaceChildren(h('div', { class: 'qs-pagina-simples', id: 'qs-plano', 'data-plano': String(x.id) }, h('div', { class: 'qs-cab' }, h('button', { type: 'button', class: 'qs-voltar', 'aria-label': tr('Voltar'), title: tr('Voltar'), onclick: () => voltar() }, '←'), h('h2', { class: 'qs-titulo' }, d.title || x.title || tr('Plano {id}', { id: x.id })), DS.chip('#' + x.id),
      h('div', { class: 'qs-acoes qs-plano-acoes' }, DS.acao('Iniciar run', () => { void prepararRun(e, { planoId: Number(x.id), casos: casos.map(idDoCaso), titulo: d.title || x.title }); }, { id: 'plano-iniciar-run', primaria: true, icone: 'play', desabilitado: !casos.length, titulo: casos.length ? null : tr('Este plano não tem casos para iniciar uma run.') }), menuDe('Mais ações', [['Copiar ID', () => copiarTexto(x.id)]]))),
      d.description ? h('details', { class: 'qs-descricao', open: curta }, h('summary', {}, tr('Descrição')), h('p', { class: 'ds-texto' }, d.description)) : null,
      casosQase?.erro ? DS.alerta(tr('Casos do Qase indisponíveis: {e}', { e: textoErro(casosQase.erro) }), 'falha') : null,
      suites?.erro ? DS.alerta(tr('Suítes do Qase indisponíveis: {e}', { e: textoErro(suites.erro) }), 'falha') : null,
      DS.meta([['Casos', String(casos.length || d.cases_count || 0)], ['Runs', String(doPlano.length)], ['Criado', quandoRelativo(dataDoPlano(d, 'created') || dataDoPlano(x, 'created'))], ['Criado por', d.created_by || x.created_by || null], ['Atualizado', dataDoPlano(d, 'updated') ? quandoRelativo(dataDoPlano(d, 'updated')) : '—']], { linha: true }), resumoDoPlano, abas, conteudo));
    corpo.querySelector('.qs-voltar')?.focus();
  }
  // 2.13: sem tela própria. Os vínculos declarados ficam em Testes › Vínculos; a trilha por tickets e execuções sai (Logs e Runs já mostram o que rodou).
  async function telaVinculos(e, mem, corpo) {
    const m = await chamar(() => api.vinculosMapa(e.id)); if (!m) { corpo.append(DS.falhaConsulta('vínculos')); return; }
    for (const aviso of m.avisos || []) corpo.append(DS.alerta(aviso, 'aviso'));
    relacoes(e, m, corpo, null);
  }
  function grafo(m) {
    const nos = new Map(m.nos.map((n) => [n.id, n])); const viz = new Map();
    for (const a of m.arestas) for (const [x, y] of [[a.de, a.para], [a.para, a.de]]) { if (!viz.has(x)) viz.set(x, []); viz.get(x).push({ id: y, aresta: a }); }
    const vizinhos = (id, tipos) => (viz.get(id) || []).filter((v) => tipos.includes(nos.get(v.id)?.tipo));
    return { nos, vizinhos };
  }
  const refDoNo = (n) => { const [tipo, ...resto] = n.id.split(':'); const id = resto[0] ?? n.id; return { tipo: n.tipo === 'run' ? 'run' : tipo, id }; };
  function botaoNo(e, n, origem) {
    const ref = refDoNo(n); const servico = servicoDoTipo[n.tipo] || 'prumo'; const desat = n.estado === 'DESATUALIZADO';
    const abrir = { 'caso-local': async () => { const r = await api.repositorioLocal(e.id); const c = r.ok && r.data.casos.find(p => p.id === ref.id); if (c) await abrirCasoLocal(e, c); }, 'ticket-local': () => abrirTicketLocalPorId(e, ref.id), jira: () => abrirTicket(e, ref.id), 'jira-bug': () => abrirTicket(e, ref.id), qase: () => abrirCaso(e, ref.id), 'qase-defeito': () => abrirDefeito(e, ref.id), evidencia: () => window.PrumoOperacao?.abrirEvidencia(e, ref.id), run: () => abrirRunLocal(e, ref.id, false) }[n.tipo];
    const texto = n.tipo === 'jira' ? ref.id : n.rotulo;
    if (!abrir) return h('span', { class: 'ds-no', 'data-servico': servico, 'data-origem': origem || null, title: n.detalhe || null }, h('i'), texto);
    const b = h('button', { type: 'button', class: 'ds-no', 'data-servico': servico, 'data-origem': origem || null, 'aria-label': tr('Abrir {t} {id}', { t: n.tipo, id: ref.id }), title: desat ? tr('Vínculo original removido; consulta não autorizada ao vínculo atual.') : (n.detalhe || null), disabled: desat }, h('i'), texto);
    if (!desat) b.addEventListener('click', abrir);
    return b;
  }
  function relacoes(e, m, corpo, projSel) {
    const origemTxt = { DECLARADO_PELO_USUARIO: 'Declarado por você', REGISTRADO_PELO_PRUMO: 'Registrado pelo Prumo', OBSERVADO: 'Observado em execução', OBSERVADO_NO_CODIGO: 'Lido no código · sem execução' };
    const { nos } = grafo(m); const nome = (id) => nos.get(id);
    corpo.append(projSel ? DS.barra(projSel) : null, h('p', { class: 'adm-origem' }, DS.info(m.aviso, { id: 'vinc-aviso', rotulo: 'O que estas relações provam' })));
    corpo.append(DS.secao(tr('Relações ({n})', { n: m.arestas.length }), m.arestas.length ? DS.tabela({ id: 'vinc-tabela', colunas: ['De', 'Relação', 'Para', 'Origem'], linhas: m.arestas.map((a) => ({ celulas: [botaoNo(e, nome(a.de) || { id: a.de, tipo: 'prumo', rotulo: a.de }), a.tipo + (a.nota ? ' · ' + a.nota : ''), botaoNo(e, nome(a.para) || { id: a.para, tipo: 'prumo', rotulo: a.para }), DS.chip(origemTxt[a.origem], a.origem === 'OBSERVADO' ? 'ok' : null)] })) }) : DS.estadoTela('vazio', 'Nenhuma relação ainda.', null, [], { compacto: true })));
    const haRecursosAvaliaveis = m.nos.some(n => ['qase', 'caso-local', 'jira', 'ticket-local'].includes(n.tipo));
    const textoSemLacunas = haRecursosAvaliaveis
      ? 'Nenhuma lacuna identificada nos casos e tickets conhecidos pelo Prumo. Isso não comprova cobertura ou execução.'
      : 'Sem casos ou tickets para avaliar lacunas. Cadastre casos locais ou conecte suas fontes para iniciar a análise.';
    corpo.append(DS.secao('Lacunas de cadastro', m.lacunas.length ? h('ul', { id: 'vinc-lacunas', class: 'ds-lista' }, m.lacunas.map((l) => h('li', {}, l.mensagem))) : h('p', { class: 'suave' }, tr(textoSemLacunas))));
    corpo.append(DS.secao('Operações externas recentes', m.operacoesRecentes.length ? h('ul', { id: 'vinc-operacoes', class: 'ds-lista' }, m.operacoesRecentes.map((o) => h('li', {}, seloOp(o.estado), ' ', o.resumo, h('span', { class: 'ds-sub' }, hora(o.em) + (o.remoto?.chave ? ' · ' + o.remoto.chave : ''))))) : h('p', { class: 'suave' }, tr('Nenhuma operação externa registrada.'))));
  }
  function declarar(e) {
    const vj = vinc(e, 'jira'), vq = vinc(e, 'qase'); const recarregar = () => { DS.fecharModal(); (estado.sub ||= {}).testes = 'repositorio'; void mostrar('testes'); };
    const ticket = h('input', { id: 'rastro-ticket', placeholder: 'SMART-1', maxlength: 40 }), caso = h('input', { id: 'rastro-caso', placeholder: '31', maxlength: 20 }), porque = h('input', { id: 'rastro-justificativa', maxlength: 1000 });
    const vcaso = h('input', { id: 'vinc-caso', type: 'number', min: 1 }), vcap = h('input', { id: 'vinc-cap', maxlength: 100, placeholder: 'unit ou unit#C1' }), vjust = h('input', { id: 'vinc-just', maxlength: 500, value: tr('Declarado pela pessoa') });
    const [nav, painel] = DS.abasModal([
      ['tc', tr('Ticket ↔ caso'), null, () => (vj && vq ? [h('p', { class: 'suave' }, tr('O Prumo confere o ticket e o caso nos projetos vinculados antes de registrar.')), h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Chave do ticket', ticket), DS.campo('ID do caso no Qase', caso), DS.campo('Justificativa', porque, { inteiro: true }), h('div', { class: 'ds-form-acoes' }, DS.acao('Conferir origens e declarar vínculo', async () => {
        const t = await chamar(() => api.servicoConsultar(e.id, 'jira', 'ticket', {}, ticket.value.trim().toUpperCase())); if (!t) return; const c = await chamar(() => api.servicoConsultar(e.id, 'qase', 'caso', {}, caso.value.trim())); if (!c) return;
        const r = await chamar(() => api.espacoAssociar(e.id, { de: { tipo: 'jira', id: ticket.value.trim().toUpperCase(), vinculoId: vj.id, origem: t.origem }, para: { tipo: 'qase', id: String(c.dados.id), vinculoId: vq.id, origem: c.origem }, justificativa: porque.value })); if (r) { avisar(tr('Vínculo declarado.')); void recarregar(); } }, { id: 'rastro-salvar', primaria: true })))] : [DS.estadoTela('vazio', 'Vincule Jira e Qase deste projeto para declarar uma associação ticket–caso.', null, [DS.acao('Abrir Conexões', () => { DS.fecharModal(); void mostrar('conexoes'); })], { compacto: true })])],
      ['ca', tr('Caso → automação'), null, () => (vq ? [h('p', { class: 'suave' }, tr('Cenário do Qase → automação declarada no qa.project.json (capability ou capability#cenário).')), h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('ID do caso no Qase', vcaso), DS.campo('Capability ou capability#cenário', vcap), DS.campo('Justificativa', vjust, { inteiro: true }), h('div', { class: 'ds-form-acoes' }, DS.acao('Declarar vínculo', async () => {
        const r = await chamar(() => api.espacoAssociar(e.id, { de: { tipo: 'qase', id: String(vcaso.value), vinculoId: vq.id, origem: vq.recurso.chave }, para: { tipo: 'automacao', id: vcap.value.trim(), origem: 'qa.project.json' }, justificativa: vjust.value })); if (r) { avisar(tr('Vínculo declarado.')); recarregar(); } }, { id: 'vinc-salvar', primaria: true })))] : [DS.estadoTela('vazio', 'Vincule o Qase primeiro.', null, [], { compacto: true })])]
    ]);
    DS.modal('Declarar vínculo', [nav, painel, DS.info('Um vínculo declarado registra a sua decisão. Não comprova cobertura nem execução.')], { tamanho: 'md' });
  }
  /** Expõe o fluxo completo às telas mantendo o escopo interno fechado. */
  window.PrumoFluxos = Object.freeze({ abrirCaso, telaPropostas, telaPlanos, telaRuns, telaVinculos, novaProposta, novoCasoQase, telaCasosLocais, formularioSuiteLocal, abrirCasoLocal, novaSuite, editarSuiteQase, apagarSuiteQase, novoPlano, prepararRun, carregarQase, tipoCaso, rotuloTipoCaso, resultadosLocais, ticketsExternos, vinc, relacoesDe, outroLado, noRef, casosDoRepositorio: carregarCasosDoRepositorio, casoParaRun, abrirRunLocal });
})();
