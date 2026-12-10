'use strict';
/** Mostra os Contextos como modal dos Agentes, sem criar tela separada no menu. */
// ======================= Contextos dentro de Agentes =======================
// Como Evidências: sem item próprio no menu. Os contextos são o que os agentes podem ler (Cérebro mostra os
// aprovados); a gestão completa (cadastro, aprovação, conflito, histórico) abre em modal a partir de Agentes.
// A tela é fixa: a matriz "o que os agentes podem ler" e a lista ficam num modal sem rolagem da página;
// criar e abrir um contexto trocam o conteúdo do mesmo modal (Voltar reabre a lista).
(() => {
  const rotuloTipo = { requisito: 'Requisito', regra_negocio: 'Regra de negócio', criterio_aceite: 'Critério de aceite', restricao_tecnica: 'Restrição técnica', decisao: 'Decisão', divergencia: 'Divergência', outro: 'Outro' };
  const ESTADOS = ['RASCUNHO', 'APROVADO', 'CONFLITANTE', 'DESATUALIZADO', 'REJEITADO'];
  // O estado que a pessoa escolhe é o estado que o contexto recebe: nada de cair em rascunho sozinha.
  const rotuloEstado = { RASCUNHO: 'Rascunho', APROVADO: 'Aprovado', REJEITADO: 'Rejeitado', DESATUALIZADO: 'Desatualizado', CONFLITANTE: 'Conflitante' };
  // Conflitante é derivado do conflito marcado: a pessoa nunca escolhe este estado, só o vê.
  const opcoesDeEstado = ESTADOS.map((x) => [x, rotuloEstado[x]]);
  const ESTADOS_DE_ESCRITA = ESTADOS.filter((x) => x !== 'CONFLITANTE');
  // O rótulo do tipo: com `tipoOutro` (o "outro" que a pessoa escreveu), é ele que aparece em toda a tela — escrito por ela, então não se traduz.
  const rotuloDeTipo = (c) => c.tipoOutro || tr(rotuloTipo[c.tipo] || c.tipo);
  // O que cada entrada do histórico fez com o contexto, com nome próprio: a pessoa lê a ação, não o código interno.
  const rotuloAcao = { criado: 'Criado', editado: 'Editado', aprovado: 'Aprovado', desatualizado: 'Desatualizado', substituido: 'Substituído', conflito: 'Conflito', conflito_resolvido: 'Conflito resolvido', rejeitado: 'Rejeitado', reaberto: 'Reaberto' };
  // O que a IA disse sobre este texto contra os contextos guardados: repetição ou contradição, dita em português.
  const rotuloRelacao = { duplicado: 'Repete este contexto', conflito: 'Contradiz este contexto' };
  const LADOS = { documento: 'Documento', teste: 'Caso de teste', execucao: 'Execução', codigo: 'Código', conversa: 'Conversa', outro: 'Outro' };
  const limitesLados = 8;
  // Para onde uma fonte pode ir quando liberada. Agentes e Orquestrador leem pelo prompt (só contextos aprovados); as demais fontes chegam por MCP.
  const DESTINOS = [
    ['agentes', 'Agentes do Prumo', 'Os agentes especialistas do Prumo, no chat.'],
    ['orquestrador', 'Orquestrador', 'O Prumo Orchestrator, que coordena os agentes.'],
    ['mcpInterno', 'MCP interno', 'Consultas feitas de dentro do Prumo: o chat e as IAs que ele abre.'],
    ['mcpExterno', 'MCP externo', 'IAs conectadas de fora: Claude Code, Codex, Copilot, Gemini e similares.']
  ];
  // Faixa da linha de tela: a mesma identidade por cor que as fontes têm. Onde o Prumo já tem brasão do assunto, a cor é a dele; as demais vêm do mesmo tipo de tom.
  const COR_DA_TELA = {
    inicio: '#38bdf8', projetos: 'var(--nt-projetos)', ide: '#818cf8', tickets: 'var(--nt-tickets)', testes: 'var(--nt-runs)',
    agenda: 'var(--nt-agendamentos)', metricas: '#f97316', logs: '#94a3b8', conexoes: 'var(--nt-conexoes)', agentes: 'var(--nt-agentes)',
    conversas: 'var(--nt-conversas)', documentos: '#2dd4bf', suporte: 'var(--nt-suporte)', ajuda: '#eab308', administracao: '#f472b6'
  };
  const corDaTela = (id) => COR_DA_TELA[id] || 'var(--neutro)';

  async function montarContextos(el) {
    if (!estado.root) return el.append(semProjeto());
    const seguras = (v) => (Array.isArray(v) ? v : []);
    const f = estado.filtroCtx || (estado.filtroCtx = {});
    const lista = await chamar(() => api.contextosListar(estado.root, { tipo: f.tipo, estado: f.estado, busca: f.busca })); if (!lista) return;
    const recarregar = () => mostrar('contextos');
    const avisarNoChat = (linhas, abrir) => { if (abrir) window.PrumoOrquestrador?.abrir?.(); window.PrumoOrquestrador?.nota?.(linhas, tr('Contextos')); };
    const opcoes = (obj, atual) => Object.entries(obj).map(([k, v]) => h('option', { value: k, selected: atual === k }, v));

    // ---------- O que os agentes podem ler: matriz fonte × destino ----------
    const docs = await api.documentosListar(estado.root).catch(() => null);
    const docsDados = docs?.ok ? docs.data : null;
    const temEspaco = !!estado.espaco;
    const [repoR, runsR, conversasR, propostasR, leituraR] = await Promise.all([
      temEspaco ? api.repositorioLocal(estado.espaco.id).catch(() => null) : Promise.resolve(null),
      temEspaco ? api.runs(estado.espaco.id).catch(() => null) : Promise.resolve(null),
      temEspaco ? api.conversasListar(estado.espaco.id).catch(() => null) : Promise.resolve(null),
      temEspaco ? api.propostas(estado.espaco.id).catch(() => null) : Promise.resolve(null),
      api.contextosLeitura(estado.root).catch(() => null)
    ]);
    const runs = runsR?.ok ? runsR.data : [];
    const comEvidencia = runs.filter((r) => r.estado === 'EXECUTADO' || r.estado === 'CONCLUIDO').length;
    const telas = seguras(docsDados && docsDados.telasDoMenu);
    const aprovados = lista.contextos.filter((c) => c.estado === 'APROVADO').length;
    // Uma única forma de contar em toda a matriz: número + substantivo; sem número, um traço — nunca "disponível".
    const n = (v, um, varios) => Number.isFinite(v) ? v + ' ' + (v === 1 ? um : varios) : '—';
    const contagem = (r, pega) => { if (!r?.ok) return null; const d = pega(r.data); return Array.isArray(d) ? d.length : Number.isFinite(d) ? d : null; };
    // Cada linha é uma fonte que uma ferramenta MCP realmente lê: desligada, a ferramenta recusa (ver recusarFonteParaMcp).
    const fontes = [
      { id: 'contextos', rotulo: 'Contextos aprovados', sub: 'Vai no prompt do chat e em contexto_projeto', cor: 'var(--acento)', ligada: lista.disponibilizarAoMcp, itens: n(aprovados, tr('aprovado'), tr('aprovados')), prompt: true, alterar: (v) => api.contextosMcp(estado.root, v) },
      { id: 'documentos', rotulo: 'Documentação', sub: 'Lida por documentos_buscar e documentos_ler', cor: '#b08cff', ligada: docsDados ? docsDados.disponibilizarDocumentosAoMcp : null, itens: n(contagem(docs, (d) => d.publicados), tr('página'), tr('páginas')), alterar: (v) => api.documentosMcp(estado.root, v) },
      { id: 'repositorio', rotulo: 'Repositório de testes', sub: 'Lido por consultar_repositorio e contexto_projeto', cor: 'var(--ok)', ligada: temEspaco ? !!lista.fontesExtras?.repositorio : null, itens: n(contagem(repoR, (d) => d.casos), tr('caso'), tr('casos')), alterar: (v) => api.contextosMcp(estado.root, v, 'repositorio') },
      { id: 'runs', rotulo: 'Runs', sub: 'Lidas por contexto_projeto e consultar_evidencias', cor: 'var(--aviso)', ligada: temEspaco ? !!lista.fontesExtras?.runs : null, itens: n(temEspaco ? runs.length : null, tr('run'), tr('runs')), alterar: (v) => api.contextosMcp(estado.root, v, 'runs') },
      { id: 'conversas', rotulo: 'Conversas', sub: 'Lidas por consultar_comunicacoes', cor: '#60a5fa', ligada: temEspaco ? !!lista.fontesExtras?.conversas : null, itens: n(contagem(conversasR, (d) => d), tr('mensagem'), tr('mensagens')), alterar: (v) => api.contextosMcp(estado.root, v, 'conversas') },
      { id: 'metricas', rotulo: 'Métricas', sub: 'Lidas por revisar_cobertura', cor: '#f59e0b', ligada: temEspaco ? !!lista.fontesExtras?.metricas : null, itens: n(temEspaco ? comEvidencia : null, tr('execução'), tr('execuções')), alterar: (v) => api.contextosMcp(estado.root, v, 'metricas') },
      { id: 'evidencias', rotulo: 'Evidências', sub: 'Lidas por consultar_evidencias', cor: '#ec4899', ligada: temEspaco ? !!lista.fontesExtras?.evidencias : null, itens: n(temEspaco ? comEvidencia : null, tr('job'), tr('jobs')), alterar: (v) => api.contextosMcp(estado.root, v, 'evidencias') },
      { id: 'tickets', rotulo: 'Tickets', sub: 'Lidos por consultar_servico (Jira)', cor: '#a78bfa', ligada: !!lista.fontesExtras?.tickets, itens: n(contagem(propostasR, (d) => d), tr('proposta'), tr('propostas')), alterar: (v) => api.contextosMcp(estado.root, v, 'tickets') }
    ];
    const destinos = lista.destinos || {};
    const matriz = h('div', { class: 'ds-matriz-caixa' });
    const telasLeitura = leituraR && leituraR.ok ? seguras(leituraR.data) : null;
    let linhasTelas = telasLeitura || [];
    function desenharMatriz() {
      const porId = {}; fontes.forEach((f) => { porId[f.id] = f; });
      // O que a IA leria numa tela hoje: o veto da tela em cima da chave de cada fonte. É o mesmo recorte que `leituraDaTela` faz no backend.
      const lidos = (t) => ({
        ctx: t.liberada && porId.contextos.ligada ? seguras(t.contextos).length : 0,
        pag: t.liberada && porId.documentos.ligada ? seguras(t.documentacao && t.documentacao.paginas).filter((p) => p.lida).length : 0
      });
      const itensDaTela = (q) => { const partes = []; if (q.ctx) partes.push(n(q.ctx, tr('aprovado'), tr('aprovados'))); if (q.pag) partes.push(n(q.pag, tr('página'), tr('páginas'))); return partes.join(' · ') || '—'; };
      // O prompt só leva contexto aprovado; página publicada chega ao agente pelo MCP. A linha da tela repete essa regra na conta, não no desenho.
      const algumDestinoLigado = (t) => DESTINOS.some(([dest]) => !!t.destinos?.[dest]);
      const motivoDaTela = (t, prompt, q) => !t.liberada ? tr('tela fora da leitura')
        : (!q.ctx && !q.pag) ? tr('nenhum contexto aprovado') + ' · ' + tr('sem página publicada')
        : (!q.ctx && prompt) ? tr('nenhum contexto aprovado')
        : tr('Nenhum destino marcado');
      // A mesma marca para as duas espécies de linha: mesma caixa, mesmo aviso ao recusar; o que muda é só o canal escrito.
      const celula = (fonte, [dest, rotulo]) => {
        if (!fonte.prompt && (dest === 'agentes' || dest === 'orquestrador')) return h('td', { class: 'ds-matriz-nd', title: tr('Chega aos agentes do Prumo pelo MCP interno.') }, '—');
        const marca = h('input', { type: 'checkbox', checked: !!fonte.ligada && destinos[fonte.id]?.[dest] !== false, disabled: fonte.ligada === null, 'data-fonte': fonte.id, 'data-destino': dest, 'aria-label': tr(fonte.rotulo) + ' → ' + tr(rotulo) });
        marca.onchange = async (e) => {
          const alvo = e.target.checked;
          // Sem a chave-mestra ligada não há o que chegar ao destino: ela vem primeiro, e é nela que a confirmação nativa mora.
          if (alvo && !fonte.ligada) {
            const mestra = await chamar(() => fonte.alterar(true));
            if (!mestra || mestra.canceled) { e.target.checked = !alvo; return; }
            fonte.ligada = true;
          }
          const r = await chamar(() => api.contextosMcp(estado.root, alvo, fonte.id, dest));
          if (!r || r.canceled) { e.target.checked = !alvo; return; }
          destinos[fonte.id] = { ...destinos[fonte.id], [dest]: alvo };
          if (typeof r.ligada === 'boolean') fonte.ligada = r.ligada;
          desenharMatriz();
        };
        return h('td', { class: 'ds-matriz-marca' }, marca);
      };
      // Linha de tela: as quatro marcas são a permissão da própria tela (o que `tela_ler` aceita); a conta diz o que ela guarda.
      const linhaTela = (t, i) => {
        const consultas = seguras(t.consultas);
        const q = lidos(t);
        const itens = itensDaTela(q);
        const dica = tr(t.rotulo) + ' — ' + (!t.liberada ? tr('tela fora da leitura') : consultas.length ? tr('Consultas MCP') + ': ' + consultas.join(', ') : tr('só documentação e contextos'));
        const celulaDaTela = ([dest, rotulo]) => {
          const prompt = dest === 'agentes' || dest === 'orquestrador';
          const lido = !!t.destinos?.[dest];
          // A marca é a permissão da tela; o que ela lê de fato é outra conta: o prompt só leva contexto aprovado e nada cruza com a fonte desligada.
          const vale = lido && itens !== '—' && (!prompt || !!q.ctx);
          const marca = h('input', { type: 'checkbox', checked: lido, 'data-destino': dest, 'aria-label': tr(t.rotulo) + ' → ' + tr(rotulo), title: vale ? itens : motivoDaTela(t, prompt, q) });
          marca.onchange = async (e) => {
            const alvo = e.target.checked; const r = await chamar(() => api.contextosTelaLiberar(estado.root, t.id, alvo, dest));
            if (!r || r.canceled) { e.target.checked = !alvo; return; }
            t.destinos = { ...t.destinos, [dest]: alvo };
            t.liberada = algumDestinoLigado(t);
            desenharMatriz();
          };
          return h('td', { class: 'ds-matriz-marca' }, marca);
        };
        const linha = h('tr', { 'data-tela': t.id, 'data-ligada': String(!!t.liberada), title: dica },
          h('td', { class: 'ds-matriz-fonte' }, h('strong', {}, tr(t.rotulo))), h('td', { class: 'ds-matriz-n' }, itens),
          DESTINOS.map((d) => celulaDaTela(d)));
        linha.style.setProperty('--faixa', corDaTela(t.id));
        return linha;
      };
      matriz.replaceChildren(h('div', { class: 'ds-tabela-caixa' }, h('table', { class: 'ds-matriz', id: 'ctx-matriz' },
        h('thead', {}, h('tr', {}, h('th', { class: 'ds-matriz-fonte' }, tr('Fonte')), h('th', {}, tr('Itens')),
          DESTINOS.map(([, rotulo, dica]) => h('th', { class: 'ds-matriz-dest', title: tr(dica) }, tr(rotulo))))),
        h('tbody', {}, [...fontes.map((fonte) => {
          const tr_ = h('tr', { 'data-fonte': fonte.id, 'data-ligada': String(!!fonte.ligada), title: tr(fonte.sub) }, h('td', { class: 'ds-matriz-fonte' }, h('strong', {}, tr(fonte.rotulo))),
            h('td', { class: 'ds-matriz-n' }, fonte.itens), DESTINOS.map((d) => celula(fonte, d)));
          tr_.style.setProperty('--faixa', fonte.cor); return tr_;
        }), ...linhasTelas.map(linhaTela)]))));
      if (!linhasTelas.length && !telasLeitura) matriz.append(h('div', { class: 'nota' }, tr('As telas não puderam ser lidas neste projeto.')));
    }
    desenharMatriz();

    // ---------- Botões de ação no topo (dentro do cabeçalho, antes da matriz) ----------
    const barra = DS.barra(
      DS.acao('Ver contextos', () => listaDeContextos(), { id: 'ctx-ver', icone: 'livro' }),
      DS.acao('Importar', () => importarContextos(), { id: 'ctx-importar', icone: 'subir' }),
      DS.acao('Criar contexto', () => formulario(), { id: 'ctx-novo', primaria: true, icone: 'mais' }));

    const cabecalho = h('section', { class: 'ds-fontes-ia', 'aria-labelledby': 'ds-fontes-t' },
      h('div', { class: 'ds-fontes-topo' }, h('h2', { id: 'ds-fontes-t' }, tr('O que os agentes podem ler')),
        DS.info([tr('Tudo vem desligado. Ligue a fonte e escolha quem pode ler: o texto (com segredos mascarados) vai no prompt do chat e nas ferramentas MCP e pode ser processado pelo provedor da IA. Rascunhos nunca saem do Prumo e nada de outro projeto é enviado.'),
          tr('Agentes e Orquestrador leem os contextos aprovados direto no prompt; documentação, repositório e runs chegam a eles pelo MCP interno.'),
          tr('Esta matriz é do projeto: uma marca aqui alcança todos os agentes. O que vale para um agente só fica nas permissões dele, na tela do agente.')], { id: 'ctx-alcance-sobre', rotulo: 'Até onde vale' }),
        barra), matriz);
    el.append(cabecalho);

    // ---------- Telas internas do mesmo modal ----------
    const voltar = () => h('button', { type: 'button', class: 'acao ds-ctx-voltar', id: 'ctx-voltar', onclick: () => void recarregar() }, '‹ ' + tr('Voltar aos contextos'));
    const abrirTela = (titulo, conteudo, subtitulo, tamanho = 'md') => DS.modal(titulo, conteudo, { tamanho, subtitulo: subtitulo ? [subtitulo] : undefined });

    // Aprovado é o estado do texto; chegar ou não a um agente é a matriz que decide. As duas coisas na mesma frase
    // dariam a entender que um contexto aprovado está sendo lido quando nenhum destino o leva.
    const rotuloDaTela = (id) => tr((telas.find((x) => x.id === id) || {}).rotulo || id);
    const avisoDeLeitura = (c) => {
      const mestra = fontes.find((f) => f.id === 'contextos');
      if (!mestra || !mestra.ligada) return DS.alerta([h('strong', {}, tr('Aprovado, mas nenhum agente lê este texto ainda.')), h('span', {}, tr('Ligue a fonte Contextos aprovados na matriz de leitura.'))], 'aviso');
      if (!DESTINOS.some(([dest]) => destinos.contextos?.[dest] !== false)) return DS.alerta([h('strong', {}, tr('Aprovado, mas nenhum destino está marcado para ler contextos.')), h('span', {}, tr('Marque quem deve ler na matriz de leitura.'))], 'aviso');
      const marcadas = seguras(c.telas);
      if (!marcadas.length) return null;
      const fora = marcadas.filter((id) => { const t = linhasTelas.find((x) => x.id === id); return t && !DESTINOS.some(([dest]) => !!t.destinos?.[dest]); });
      return fora.length === marcadas.length
        ? DS.alerta([h('strong', {}, tr('Aprovado, mas as telas marcadas estão fora da leitura.')), h('span', {}, marcadas.map(rotuloDaTela).join(' · '))], 'aviso')
        : null;
    };

    // ---------- Lista de contextos: planilha com seta em toda coluna ----------
    // Ordenar é decisão da pessoa, não do backend: a lista que chegou é ordenada aqui, e a escolha fica entre uma abertura e outra.
    const COLUNAS_DA_LISTA = [['estado', 'Estado'], ['titulo', 'Contexto'], ['tipo', 'Tipo'], ['versao', 'Versão'], ['atualizado', 'Atualizado']];
    // Na primeira clicada o texto sobe do A e o tempo desce do mais recente: é assim que ela lê uma planilha.
    const comecaDescendo = (k) => k === 'versao' || k === 'atualizado';
    const valorDaColuna = (c, k) => k === 'estado' ? (rotuloEstado[c.estado] || c.estado)
      : k === 'titulo' ? String(c.titulo || '') : k === 'tipo' ? rotuloDeTipo(c)
      : k === 'versao' ? Number(c.versao) || 0 : Date.parse(String(c.atualizadoEm || '')) || 0;

    async function listaDeContextos(aviso) {
      const f = estado.filtroCtx || (estado.filtroCtx = {});
      if (!f.ordem) f.ordem = 'atualizado';
      if (f.desc === undefined) f.desc = true;
      const lista = await chamar(() => api.contextosListar(estado.root, { tipo: f.tipo, estado: f.estado, busca: f.busca }));
      if (!lista) return;
      const contextoDaLista = seguras(lista.contextos);
      const campoBusca = DS.busca({ id: 'ctx-f-busca', placeholder: 'Buscar contexto', valor: f.busca || '', aoEnter: () => { f.busca = campoBusca.input.value || undefined; recarregar(); } });
      campoBusca.input.addEventListener('change', () => { f.busca = campoBusca.input.value || undefined; recarregar(); });
      const barra = DS.barra(campoBusca.no,
        DS.selecao({ id: 'ctx-f-tipo', rotulo: 'Tipo', opcoes: [['', 'Todos os tipos'], ...Object.entries(rotuloTipo)], valor: f.tipo || '', aoMudar: (v) => { f.tipo = v || undefined; recarregar(); } }),
        DS.selecao({ id: 'ctx-f-estado', rotulo: 'Estado', opcoes: [['', 'Todos os estados'], ...opcoesDeEstado], valor: f.estado || '', aoMudar: (v) => { f.estado = v || undefined; recarregar(); } }),
        DS.acao('Importar', () => importarContextos(), { id: 'ctx-importar-lista', icone: 'subir' }),
        DS.acao('Criar contexto', () => formulario(), { id: 'ctx-novo', primaria: true, icone: 'mais' }));
      // Uma célula por coluna, na mesma ordem do cabeçalho; a faixa de estado continua sendo a cor da linha.
      const linha = (c) => h('tr', { 'data-estado': c.estado },
        h('td', {}, selo(c.estado), c.integridade === 'ADULTERADO' ? h('div', { class: 'suave' }, 'ADULTERADO') : null),
        h('td', {}, h('button', { class: 'acao', 'data-id': c.id, onclick: () => detalhe(c.id) }, c.titulo), c.alertaDeInstrucao ? h('div', { class: 'suave' }, tr('contém texto que parece instrução')) : null),
        h('td', {}, rotuloDeTipo(c)),
        h('td', { class: 'num' }, 'v' + c.versao),
        h('td', {}, hora(c.atualizadoEm)));
      const cabeca = (k, rotulo) => h('th', { scope: 'col', class: k === 'versao' ? 'num' : null, 'aria-sort': f.ordem === k ? (f.desc ? 'descending' : 'ascending') : 'none' },
        h('button', { type: 'button', class: 'qs-ordenar', 'data-ordem': k, onclick: () => { f.desc = f.ordem === k ? !f.desc : comecaDescendo(k); f.ordem = k; desenhar('[data-ordem="' + k + '"]'); } },
          tr(rotulo), h('span', { class: 'qs-seta-ordem', 'aria-hidden': 'true' }, f.ordem === k ? (f.desc ? '↓' : '↑') : '↕')));
      const area = h('div', { class: 'ds-tabela-caixa ds-ctx-lista' });
      function desenhar(foco) {
        const itens = contextoDaLista.slice().sort((a, b) => {
          const x = valorDaColuna(a, f.ordem), y = valorDaColuna(b, f.ordem);
          const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { sensitivity: 'base' });
          return (r || String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt-BR', { sensitivity: 'base' })) * (f.desc ? -1 : 1);
        });
        if (!itens.length) {
          area.className = 'vazio ds-ctx-vazio';
          area.replaceChildren(h('strong', {}, lista.total ? tr('Nenhum contexto para estes filtros.') : tr('Este projeto ainda não tem contextos.')),
            h('span', { class: 'suave' }, lista.total ? tr('Limpe a busca ou os filtros para ver todos.') : tr('Registre o primeiro requisito, regra ou decisão: aprovado, os agentes deste projeto passam a usá-lo.')),
            lista.total ? h('button', { class: 'acao', type: 'button', onclick: () => { f.busca = f.tipo = f.estado = undefined; recarregar(); } }, tr('Limpar filtros'))
              : h('button', { class: 'acao primaria', type: 'button', onclick: () => formulario() }, tr('Criar o primeiro contexto')));
          return;
        }
        area.className = 'ds-tabela-caixa ds-ctx-lista';
        area.replaceChildren(h('table', { id: 'ctx-tabela', class: 'ds-matriz ds-ctx-tabela' },
          h('thead', {}, h('tr', {}, COLUNAS_DA_LISTA.map(([k, rotulo]) => cabeca(k, rotulo)))),
          h('tbody', {}, itens.map(linha))));
        if (foco) area.querySelector(foco)?.focus();
      }
      desenhar();
      const conteudo = h('div', {}, aviso || null, barra,
        (lista.problemas || []).length ? DS.alerta(tr('{n} arquivo(s) de contexto inválido(s) foram ignorados.', { n: lista.problemas.length }), 'aviso') : null, area);
      abrirTela(tr('Contextos do projeto'), conteudo, null, 'lg');
    }

    // Importar contextos de JSON: como toda porta de entrada deste projeto, o texto nasce em rascunho.
    // Aprovar em lote é escolha marcada na caixa, e é ela que autoriza o lote inteiro antes de escrever qualquer arquivo.
    function importarContextos() {
      const texto = h('textarea', { id: 'ctx-importar-texto', rows: 8, placeholder: tr('Cole aqui o JSON dos contextos') });
      const aprovar = h('input', { type: 'checkbox', id: 'ctx-importar-aprovar' });
      const saida = h('div', { class: 'inteiro', id: 'ctx-importar-saida', role: 'status', 'aria-live': 'polite' });
      const nomes = (l) => l.map((x) => x.titulo || x.id).join('; ');
      async function executar(json) {
        if (typeof api.contextosImportar !== 'function') { saida.replaceChildren(DS.alerta(tr('A importação ainda não está disponível neste Prumo.'), 'aviso')); return; }
        saida.replaceChildren(DS.carregando());
        const r = await chamar(() => api.contextosImportar(estado.root, { ...(json ? { texto: json } : {}), aprovar: aprovar.checked }));
        if (!r) {
          // O motivo já saiu no aviso de rodapé; o que falta aqui é o caminho de volta, não um beco sem saída.
          saida.replaceChildren(DS.alerta([h('b', {}, tr('A importação não terminou; nada foi gravado.')), h('span', {}, tr('O serviço do Prumo pode estar sem resposta: confira a internet e tente de novo.'))], 'falha'),
            h('div', { class: 'barra' }, DS.acao('Tentar de novo', () => void executar(texto.value.trim()), { id: 'ctx-importar-repetir', primaria: true })));
          return;
        }
        if (r.canceled) { saida.replaceChildren(DS.alerta(tr('Nada foi importado.'), 'aviso')); return; }
        const entrados = seguras(r.importados);
        const semDecisao = entrados.filter((i) => i.estado === 'RASCUNHO');
        const recusados = entrados.filter((i) => i.recusado);
        const total = Number.isFinite(r.total) ? r.total : entrados.length;
        const aviso = DS.alerta(tr('{n} contexto(s) importado(s) para este projeto.', { n: total }), 'ok');
        saida.replaceChildren(
          aviso,
          semDecisao.length ? DS.alerta([h('b', {}, tr('Ficaram em rascunho por não trazerem a decisão escrita:')), h('span', {}, nomes(semDecisao))], 'aviso') : null,
          recusados.length ? DS.alerta([h('b', {}, tr('Não entraram:')), ...recusados.map((i) => h('span', {}, (i.titulo || i.id) + ' — ' + i.recusado))], 'falha') : null,
          (r.problemas || []).length ? DS.alerta([h('b', {}, tr('Problemas na leitura:')), ...r.problemas.map((p) => h('span', {}, String(p)))], 'aviso') : null,
          // Um clique por item que entrou: abre a ficha dele, onde se aprova ou se edita o texto.
          entrados.length ? h('div', { class: 'barra' }, ...entrados.slice(0, 6).map((i) => DS.acao(tr('Ver {t}', { t: String(i.titulo || i.id).slice(0, 36) }), () => void detalhe(i.id), { id: 'ctx-importar-abrir-' + i.id, compacto: true }))) : null,
          h('div', { class: 'barra' }, DS.acao('Ver a lista de contextos', () => void listaDeContextos(aviso), { id: 'ctx-importar-ver', primaria: true })));
      }
      const form = h('form', { class: 'ds-form', onsubmit: (ev) => { ev.preventDefault(); void executar(texto.value.trim()); } },
        DS.campo(tr('JSON dos contextos'), texto, { inteiro: true, ajuda: h('code', {}, '[{ "titulo": "Só o papel Editor grava", "texto": "…", "tipo": "requisito" }]') }),
        h('div', { class: 'ds-opcoes inteiro' }, h('label', {}, aprovar, h('span', {}, tr('Aprovar automaticamente'))),
          h('small', { class: 'suave' }, tr('Desligado, tudo entra em rascunho: fica só no Prumo até você aprovar. Ligado, o texto aprovado vai para a IA nas perguntas deste projeto.'))),
        saida,
        h('div', { class: 'ds-form-acoes' },
          h('small', { class: 'ds-form-msg' }, tr('Só deste projeto. Não inclua senhas, tokens nem dados pessoais.')),
          DS.acao('Escolher arquivo .json', () => executar(''), { id: 'ctx-importar-arquivo' }),
          DS.acao('Importar o texto colado', () => executar(texto.value.trim()), { id: 'ctx-importar-texto-btn', primaria: true })));
      abrirTela(tr('Importar contextos'), h('div', { class: 'ds-ctx-form' }, form), tr('Cada item precisa de título e texto.'), 'lg');
      texto.focus();
    }

    // Criar / editar / substituir: o formulário é o design system da ferramenta, campo por campo.
    function formulario(atual, modo) { // modo: undefined (novo/editar) ou 'substituir'
      const v = atual || { tipo: 'requisito', titulo: '', texto: '' };

      // Descrição de cada tipo para ajudar a pessoa a escolher
      const descricaoTipo = {
        requisito: 'O que o sistema deve fazer. Ex.: "Só o papel Editor pode gravar alterações."',
        regra_negocio: 'Regra de domínio ou restrição de negócio. Ex.: "Pedido acima de R$ 10.000 exige aprovação gerencial."',
        criterio_aceite: 'Condição para considerar uma tarefa pronta. Ex.: "Todos os testes passam e cobertura ≥ 80%."',
        restricao_tecnica: 'Limitação técnica ou de infraestrutura. Ex.: "API externa tem limite de 100 req/min."',
        decisao: 'Decisão arquitetural ou de produto já tomada. Ex.: "Usar PostgreSQL em vez de MongoDB."',
        divergencia: 'Inconsistência entre fontes que precisa de decisão. Ex.: "Documento diz X, teste diz Y."',
        outro: 'O que a equipe precisar registrar e não cabe nos tipos de sempre: escreva o que é.'
      };

      const tipo = h('select', { id: 'ctx-tipo' }, opcoes(Object.fromEntries(Object.entries(rotuloTipo).map(([k, t]) => [k, k === 'outro' ? tr('Outro (escreva o que é)') : tr(t)])), v.tipo));
      const descricaoAtual = h('p', { class: 'ds-ctx-tipo-desc inteiro', id: 'ctx-tipo-desc' }, tr(descricaoTipo[v.tipo] || ''));
      tipo.addEventListener('change', () => { descricaoAtual.textContent = tr(descricaoTipo[tipo.value] || ''); validar(); });
      // O "outro" que a pessoa escreve vira o tipo do contexto: é ele que aparece na lista e na ficha.
      const tipoOutro = h('input', { id: 'ctx-tipo-outro', maxlength: 60, placeholder: tr('Ex.: Convenção de nomes das suítes') });
      const campoTipoOutro = DS.campo(tr('O que é este contexto'), tipoOutro, { inteiro: true, ajuda: tr('Entre 3 e 60 caracteres; é assim que o tipo aparece na lista.'), oculto: true });

      // O estado escolhido aqui é o estado que o contexto recebe na criação — nada de cair em rascunho sozinha.
      const comecaAprovado = !!atual && modo !== 'substituir' && atual.estadoRegistrado === 'APROVADO';
      const estadoCampo = DS.selecao({ id: 'ctx-estado', rotulo: 'Status', opcoes: [['RASCUNHO', rotuloEstado.RASCUNHO], ['APROVADO', rotuloEstado.APROVADO]], valor: comecaAprovado ? 'APROVADO' : 'RASCUNHO', aoMudar: () => validar() });
      const notaEstado = h('small', { class: 'suave' });

      const titulo = h('input', { id: 'ctx-titulo', value: v.titulo, maxlength: 200, placeholder: tr('Ex.: Só o papel Editor grava') });
      const texto = h('textarea', { id: 'ctx-texto', rows: 8, maxlength: 20000, placeholder: tr('Escreva o requisito, a regra ou a decisão como a equipe a entende.') }); texto.value = v.texto;
      const contador = h('small', { class: 'ds-ctx-dica ds-ctx-contador' });

      // Divergência: o achado e os lados que divergem
      const achado = h('textarea', { id: 'ctx-achado', rows: 3, maxlength: 4000, placeholder: tr('O que está inconsistente: cada fonte diz uma coisa.') }); achado.value = (v.divergencia && v.divergencia.achado) || '';
      const linhaDoLado = (f) => {
        const lado = h('select', { class: 'ctx-lado' }, opcoes(LADOS, f.lado));
        const ref = h('input', { class: 'ctx-lado-ref', value: f.referencia || '', maxlength: 500, placeholder: tr('ex.: docs/SEGURANCA.md ou TC-118') });
        const pilha = h('div', { class: 'barra ds-ctx-lado' }, lado, ref, h('button', { type: 'button', class: 'acao', title: tr('Tirar este lado'), onclick: () => { pilha.remove(); validar(); } }, '×'));
        // Validar ainda não existe nesta linha (é const logo abaixo): a chamada vem envolta, nunca por referência.
        [lado, ref].forEach((c) => ['input', 'change'].forEach((ev) => c.addEventListener(ev, () => validar())));
        return pilha;
      };
      const primeirosLados = seguras(v.divergencia && v.divergencia.fontes).length ? v.divergencia.fontes : [{ lado: 'documento', referencia: '' }, { lado: 'teste', referencia: '' }];
      const caixa = h('div', { class: 'ds-ctx-lados' }, ...primeirosLados.map(linhaDoLado));
      const lados = () => [...caixa.children].map((p) => ({ lado: p.querySelector('.ctx-lado').value, referencia: p.querySelector('.ctx-lado-ref').value.trim() })).filter((f) => f.referencia);
      const blocoDivergencia = h('div', { class: 'inteiro' }, DS.recolher(tr('O que diverge e onde'), h('div', { class: 'ds-ctx-divergencia' },
        DS.campo(tr('O que está inconsistente'), achado, { inteiro: true }), caixa,
        h('button', { type: 'button', class: 'acao', id: 'ctx-lado-novo', onclick: () => { if (caixa.children.length < limitesLados) { caixa.appendChild(linhaDoLado({ lado: 'outro', referencia: '' })); validar(); } } }, tr('Outro lado'))),
        { aberto: v.tipo === 'divergencia' }));

      // Telas do menu a que o contexto se aplica
      const marcadas = new Set(seguras(v.telas));
      const opcoesDeTela = telas;
      const chipsDeTelas = h('div', { class: 'ds-ctx-telas-marca' }, ...opcoesDeTela.map((t) => {
        const m = h('input', { type: 'checkbox', 'data-tela': t.id, checked: marcadas.has(t.id) });
        m.onchange = () => { if (m.checked) marcadas.add(t.id); else marcadas.delete(t.id); atualizarContadorTelas(); };
        return h('label', { class: 'ds-ctx-tela-opcao' }, m, h('span', {}, tr(t.rotulo)));
      }));
      const contadorTelas = h('small', { class: 'ds-ctx-dica' }, marcadas.size ? tr('{n} tela(s) marcada(s). Vale só nestas telas.', { n: marcadas.size }) : tr('Nenhuma marcada: vale para o projeto inteiro.'));
      function atualizarContadorTelas() { contadorTelas.textContent = marcadas.size ? tr('{n} tela(s) marcada(s). Vale só nestas telas.', { n: marcadas.size }) : tr('Nenhuma marcada: vale para o projeto inteiro.'); }
      const blocoTelas = h('div', { class: 'inteiro' }, DS.recolher(tr('Onde este contexto se aplica'), h('div', { class: 'ds-ctx-aplicacao' },
        h('p', { class: 'suave' }, tr('Marque as telas onde o agente deve usar este contexto. Se nenhuma estiver marcada, vale para o projeto todo.')),
        chipsDeTelas, contadorTelas), { aberto: !!marcadas.size }));

      // Análise com a IA do próprio agente: repetições e conflitos deste texto contra os contextos guardados.
      const saidaAnalise = h('div', { class: 'ds-ctx-ia-saida', role: 'status', 'aria-live': 'polite' });
      const analisar = DS.acao('Analisar repetições com a IA', () => void rodarAnalise(), { id: 'ctx-analisar-ia', titulo: 'Compara este texto com os contextos do projeto e aponta repetições e conflitos. Nada muda por conta própria.' });
      async function rodarAnalise() {
        const dados = lerDados();
        if (!dados) return;
        saidaAnalise.replaceChildren(DS.carregando());
        const r = await chamar(() => api.contextosAnalisar(estado.root, { ...(atual ? { id: atual.id } : {}), dados }));
        if (!r) { saidaAnalise.replaceChildren(DS.alerta(tr('A análise não terminou; nada foi alterado.'), 'aviso')); return; }
        // Sem IA respondendo não é erro de tela: é um aviso calmo, e a pessoa continua podendo salvar.
        if (r.recusado) { saidaAnalise.replaceChildren(DS.alerta(seguras(r.motivos).join('; ') || tr('A análise não terminou; nada foi alterado.'), 'aviso')); return; }
        if (!r.disponivel) { saidaAnalise.replaceChildren(DS.alerta(r.motivo === 'IA_FALHOU' ? tr('A IA conectada não respondeu desta vez; nada foi alterado.') : tr('Nenhuma IA conectada e autorizada neste Prumo: conecte uma em Agentes › IA.'), 'aviso')); return; }
        const achados = seguras(r.achados);
        if (!achados.length) { saidaAnalise.replaceChildren(DS.alerta(tr('Nada repetido e nada em conflito com os contextos deste projeto.'), 'ok')); return; }
        saidaAnalise.replaceChildren(...achados.map((a) => {
          const titulo = (lista.contextos.find((x) => x.id === a.id) || {}).titulo || String(a.id).slice(0, 8);
          const marcar = atual && a.id ? DS.acao('Marcar conflito com este', async () => {
            const x = await chamar(() => api.contextosConflito(estado.root, atual.id, a.id)); if (!x || x.canceled) return;
            avisar(tr('Conflito registrado: os dois contextos ficam sinalizados até a pessoa esclarecer.')); recarregar();
          }, { id: 'ctx-conflito-' + a.id, compacto: true }) : null;
          return DS.alerta([h('strong', {}, titulo), h('span', {}, tr(rotuloRelacao[a.relacao] || a.relacao) + (a.motivo ? ' — ' + a.motivo : '')), marcar], 'aviso', 'vinculo');
        }));
      }
      const blocoAnalise = h('div', { class: 'inteiro ds-ctx-ia' }, analisar, saidaAnalise);

      const lerDados = () => {
        const d = { tipo: tipo.value, titulo: titulo.value, texto: texto.value };
        if (tipo.value === 'outro') d.tipoOutro = tipoOutro.value.trim();
        if (marcadas.size) d.telas = [...marcadas];
        if (tipo.value === 'divergencia') d.divergencia = { achado: achado.value, fontes: lados() };
        return d;
      };
      const gravar = async () => {
        const dados = lerDados();
        const alvo = estadoCampo.value;
        const r = await chamar(() => api.contextosSalvar(estado.root, { ...(atual ? { id: atual.id } : {}), ...(modo === 'substituir' ? { substituir: true } : {}), estado: alvo, dados })); if (!r) return;
        // Aprovado pede a caixa nativa ANTES de gravar: um "não" não deixa rascunho nenhum no projeto.
        if (r.canceled) { avisar(tr('Nada foi gravado: a confirmação para aprovar foi cancelada.')); return; }
        // O que se diz aqui é o que aconteceu: aprovado não se anuncia como rascunho, nem rascunho como aprovado.
        if (r.recusado) { avisar(tr('Nada foi aprovado: {m}', { m: seguras(r.motivos).join('; ') || r.recusado }), true); return; }
        const aprovado = alvo === 'APROVADO';
        avisar(aprovado ? tr('Contexto aprovado: os agentes que o leem já respondem com ele.') : tr('Contexto salvo como rascunho.'));
        avisarNoChat([aprovado ? tr('Contexto "{t}" aprovado. Os agentes que leem o contexto passam a responder com ele.', { t: dados.titulo })
          : tr('{o} salvo como rascunho: "{t}".', { o: (rotuloDeTipo(dados) || '').toLowerCase(), t: dados.titulo })]);
        await recarregar();
      };
      const salvar = DS.acao('Salvar', () => gravar(), { id: 'ctx-salvar', primaria: true, desabilitado: true });
      const validar = () => {
        contador.textContent = texto.value.length + ' / 20000';
        blocoDivergencia.hidden = tipo.value !== 'divergencia';
        campoTipoOutro.hidden = tipo.value !== 'outro';
        const divergencia = tipo.value === 'divergencia';
        // Divergência se aprova na ficha, onde a decisão é escrita: aqui o seletor não oferece o atalho.
        const aprovada = estadoCampo.querySelector('[value="APROVADO"]');
        if (aprovada) aprovada.disabled = divergencia;
        if (divergencia && estadoCampo.value === 'APROVADO') estadoCampo.value = 'RASCUNHO';
        notaEstado.textContent = divergencia ? tr('Divergência: aprove na ficha do contexto, onde a decisão é escrita.')
          : estadoCampo.value === 'APROVADO' ? tr('Aprovado: os agentes que o leem já respondem com este texto.') : tr('Rascunho: fica só no Prumo e não vai para a IA.');
        const divergencePronta = !divergencia || (achado.value.trim().length >= 10 && lados().length >= 2);
        const outroPronto = tipo.value !== 'outro' || (tipoOutro.value.trim().length >= 3 && tipoOutro.value.trim().length <= 60);
        salvar.disabled = titulo.value.trim().length < 2 || texto.value.trim().length < 10 || !divergencePronta || !outroPronto;
        analisar.disabled = salvar.disabled;
      };
      [titulo, texto, achado, tipoOutro].forEach((c) => c.addEventListener('input', validar));
      estadoCampo.addEventListener('change', validar);
      validar();

      abrirTela(modo === 'substituir' ? tr('Nova versão do contexto') : atual ? tr('Editar contexto') : tr('Criar contexto'), h('div', { class: 'ds-ctx-form' },
        h('form', { class: 'ds-form', onsubmit: (ev) => { ev.preventDefault(); if (!salvar.disabled) void gravar(); } },
          DS.campo(tr('Tipo'), tipo),
          DS.campo(tr('Status'), estadoCampo, { ajuda: notaEstado }),
          descricaoAtual, campoTipoOutro,
          DS.campo(tr('Título'), titulo, { inteiro: true }),
          DS.campo(tr('Texto'), texto, { inteiro: true, ajuda: contador }),
          blocoDivergencia, blocoTelas, blocoAnalise,
          h('div', { class: 'ds-form-acoes' },
            h('small', { class: 'ds-form-msg' }, tr('Só deste projeto. Não inclua senhas, tokens nem dados pessoais.'), h('br'), tr('Para algo pessoal em todos os projetos, use o Cérebro do agente.')),
            DS.acao('Cancelar', () => void recarregar(), { id: 'ctx-cancelar' }), salvar))), null, 'lg');
      titulo.focus();
    }

    // Um canal para todos os estados: `{ id, estado, decisao | motivo }`. Cancelar a confirmação nativa
    // devolve `{ canceled }` e nada aconteceu — a ficha mostra o estado que está gravado, não o escolhido.
    async function mudarEstado(id, alvo, escrito) {
      const mudanca = { id, estado: alvo };
      if (escrito) { if (alvo === 'APROVADO') mudanca.decisao = escrito; else mudanca.motivo = escrito; }
      return chamar(() => api.contextosStatus(estado.root, mudanca));
    }

    async function detalhe(id) {
      const c = await chamar(() => api.contextosObter(estado.root, id)); if (!c) return;
      const outros = seguras(lista.contextos).filter((x) => x.id !== id && x.estado !== 'DESATUALIZADO');
      const sel = h('select', { id: 'ctx-outro', 'aria-label': tr('Marcar conflito com') }, h('option', { value: '' }, tr('Marcar conflito com…')), outros.map((x) => h('option', { value: x.id }, x.titulo + ' (v' + x.versao + ')')));
      const rotuloDeTela = (t) => tr((telas.find((x) => x.id === t) || {}).rotulo || t);
      const decisao = h('textarea', { id: 'ctx-decisao', rows: 2, maxlength: 4000, placeholder: tr('O que fica valendo como fluxo correto para os agentes.') }); decisao.value = (c.divergencia && c.divergencia.decisao) || '';
      const motivo = h('input', { id: 'ctx-rejeicao', maxlength: 500, placeholder: tr('Por que não? (opcional)') });
      // O estado escolhido é o que grava; a confirmação nativa do Prumo é que decide — cancelou, nada muda aqui.
      // O que o seletor mostra é o estado registrado: `CONFLITANTE` é derivado do conflito, nunca escolhido.
      const estadoGravado = ESTADOS_DE_ESCRITA.includes(c.estadoRegistrado) ? c.estadoRegistrado : 'RASCUNHO';
      const seletor = DS.selecao({ id: 'ctx-estado-ficha', rotulo: 'Status', opcoes: opcoesDeEstado, valor: estadoGravado, aoMudar: () => ajustarCampos() });
      const opcaoConflitante = seletor.querySelector('[value="CONFLITANTE"]');
      if (opcaoConflitante) opcaoConflitante.disabled = true;
      const notaStatus = h('small', { class: 'suave' }, tr('O estado escolhido é o que vale: aprovado vai para a IA, rascunho fica só no Prumo.'));
      const campoDecisao = DS.campo(tr('O que ficou decidido'), decisao, { inteiro: true, ajuda: tr('Aprovando, esta decisão passa a ser o fluxo correto para os agentes.'), oculto: true });
      const campoMotivo = DS.campo(tr('Por que não?'), motivo, { inteiro: true, ajuda: tr('Fica no histórico, junto do estado.'), oculto: true });
      function ajustarCampos() {
        campoDecisao.hidden = !(seletor.value === 'APROVADO' && c.tipo === 'divergencia');
        campoMotivo.hidden = seletor.value !== 'REJEITADO';
        // Estado igual ao que está gravado não é mudança: sem nada para confirmar, o botão fica parado e diz por quê.
        const mesmo = seletor.value === c.estadoRegistrado;
        aplicar.disabled = mesmo;
        notaStatus.textContent = mesmo ? tr('O contexto já está neste estado.')
          : seletor.value === 'APROVADO' ? tr('Aprovado: os agentes que o leem já respondem com este texto.')
            : seletor.value === 'RASCUNHO' ? tr('Rascunho: fica só no Prumo e não vai para a IA.')
              : tr('O estado escolhido é o que vale: aprovado vai para a IA, rascunho fica só no Prumo.');
      }
      const aplicar = DS.acao('Aplicar status', async () => {
        const alvo = seletor.value;
        const d = decisao.value.trim();
        if (alvo === 'APROVADO' && c.tipo === 'divergencia' && d.length < 5) { avisar(tr('Escreva o que ficou decidido: é a decisão, e não o achado, que passa a valer.'), true); return; }
        const escrito = alvo === 'APROVADO' ? d : alvo === 'REJEITADO' ? motivo.value.trim() : '';
        const r = await mudarEstado(id, alvo, escrito); if (!r) return;
        if (r.recusado) { avisar(r.recusado === 'CONTEXT_DECISION_REQUIRED' ? tr('Divergência só é aprovada com a decisão registrada.') : tr('Esta mudança de estado foi recusada: {m}', { m: seguras(r.motivos).join('; ') || r.recusado }), true); ajustarCampos(); return; }
        // Cancelada a confirmação nativa, nada aconteceu: o seletor volta a dizer o estado que está gravado.
        if (r.canceled) { seletor.value = estadoGravado; ajustarCampos(); return; }
        if (alvo === 'APROVADO') { avisarNoChat([tr('Contexto "{t}" aprovado. Os agentes que leem o contexto passam a responder com ele.', { t: c.titulo })]); avisar(tr('Contexto aprovado: os agentes que o leem já respondem com ele.')); }
        else if (alvo === 'REJEITADO') avisar(tr('Contexto rejeitado: ele não vai para a IA.'));
        else if (alvo === 'DESATUALIZADO') avisar(tr('Contexto marcado como desatualizado.'));
        else avisar(tr('Contexto salvo como rascunho.'));
        recarregar();
      }, { id: 'ctx-aplicar-status', primaria: true });
      ajustarCampos();
      const comConflito = c.estado === 'CONFLITANTE' || seguras(c.conflitaCom).length;
      const corpo = [voltar(),
        // Os fatos da ficha, em uma linha: nada de chave, nada de origem, nada de prova — o que existe é o que está aqui.
        DS.meta([['ID', h('code', {}, String(c.id).slice(0, 8))], ['Tipo', rotuloDeTipo(c)], ['Versão', 'v' + c.versao], ['Hash', h('code', {}, String(c.hash).slice(0, 12))],
          c.estado === 'APROVADO' && c.aprovadoPor ? ['Aprovado por', c.aprovadoPor] : null,
          c.estado === 'APROVADO' && c.aprovadoEm ? ['Aprovado em', hora(c.aprovadoEm)] : null,
          ['Telas', h('span', {}, seguras(c.telas).length ? seguras(c.telas).map(rotuloDeTela).join(' · ') : tr('Projeto inteiro'))],
          ['Atualizado', hora(c.atualizadoEm)]], { linha: true }),
        c.estado === 'APROVADO' ? avisoDeLeitura(c) : null,
        c.integridade === 'ADULTERADO' ? DS.alerta(tr('O histórico deste contexto foi alterado fora do Prumo: ele não vai para a IA e não pode ser aprovado.'), 'falha') : null,
        comConflito ? DS.alerta([h('strong', {}, tr('Conflito com:')), h('span', {}, seguras(c.conflitaCom).map((x) => (lista.contextos.find((y) => y.id === x) || { titulo: x }).titulo).join('; ') || tr('outro contexto marcado')),
          h('span', {}, tr('Esclareça e marque o superado como desatualizado: o Prumo não escolhe um lado.'))], 'aviso', 'vinculo') : null,
        c.estado === 'REJEITADO' ? DS.alerta([h('strong', {}, tr('Rejeitado por')), h('span', {}, (c.rejeitadoPor || '—') + ' · ' + hora(c.rejeitadoEm)), h('span', {}, tr('Não vai para a IA; editar devolve a rascunho.'))], 'falha') : null,
        DS.secao(tr('Texto'), DS.texto(c.texto)),
        c.divergencia ? DS.secao(tr('A divergência registrada'), [
          DS.bloco(tr('O que estava inconsistente'), DS.texto(c.divergencia.achado)),
          seguras(c.divergencia.fontes).length ? h('ul', { class: 'ds-lista' }, ...seguras(c.divergencia.fontes).map((f) => h('li', {}, tr(LADOS[f.lado] || f.lado) + ': ' + (f.referencia || '—')))) : null,
          c.estado === 'APROVADO' ? h('p', {}, h('b', {}, tr('Decisão de quem aprovou:')), ' ', c.divergencia.decisao || tr('— sem decisão registrada —')) : null]) : null,
        // Estado é escolha da pessoa, escrita por um canal só; o texto e a decisão andam juntos com ele.
        h('form', { class: 'ds-form', onsubmit: (ev) => { ev.preventDefault(); if (!aplicar.disabled) void aplicar.click(); } },
          DS.campo(tr('Status'), seletor, { ajuda: notaStatus }),
          campoDecisao, campoMotivo,
          h('div', { class: 'ds-form-acoes' }, aplicar)),
        h('div', { class: 'barra' },
          DS.acao('Editar', () => formulario(c), { id: 'ctx-editar', icone: 'editar' }),
          DS.acao('Substituir por nova versão', () => formulario(c, 'substituir'), { id: 'ctx-substituir', icone: 'ramo' }),
          sel,
          DS.acao('Registrar conflito', async () => { if (!sel.value) return avisar(tr('Escolha o outro contexto.'), true); const r = await chamar(() => api.contextosConflito(estado.root, id, sel.value)); if (r && !r.canceled) recarregar(); }, { id: 'ctx-registrar-conflito' }),
          comConflito ? DS.acao('Resolver conflito marcado', async () => { const r = await chamar(() => api.contextosConflito(estado.root, id)); if (r && !r.canceled) recarregar(); }, { id: 'ctx-resolver-conflito' }) : null,
          DS.acao('Excluir', async () => { const r = await chamar(() => api.contextosExcluir(estado.root, id)); if (r && !r.canceled) recarregar(); }, { id: 'ctx-excluir', classe: 'perigo', titulo: 'Tira o contexto do projeto e da leitura dos agentes.' })),
        DS.recolher(tr('Histórico de alterações'), DS.tabela({
          id: 'ctx-historico',
          colunas: ['Versão', 'Quando', 'Ação', 'Estado', 'Quem', 'Decisão ou motivo', 'Hash'],
          linhas: seguras(c.historico).slice().reverse().map((e) => {
            const celulas = [{ no: 'v' + e.versao, classe: 'num' }, hora(e.em), tr(rotuloAcao[e.acao] || e.acao), { no: selo(e.estado) }, e.por || '—', e.decisao || e.motivo || '—', { no: h('code', {}, String(e.conteudoHash).slice(0, 10)) }];
            return { attrs: { 'data-estado': e.estado }, celulas };
          })
        }), { aberto: true })];
      abrirTela(c.titulo, h('div', { class: 'ds-ctx-detalhe' }, corpo), selo(c.estado), 'lg');
    }
  }

  async function abrirContextos() {
    const alvo = h('div', { class: 'ds-contextos' }, DS.carregando());
    DS.modal(tr('Contextos do projeto'), alvo, { tamanho: 'lg', subtitulo: [h('span', {}, tr('Conhecimento particular DESTE projeto: não vale para os outros. Só texto aprovado vai para a IA.')), h('span', {}, tr('O que você liga aqui vale para TODOS os agentes do projeto. As permissões de um agente só, você ajusta clicando no agente.'))] });
    const el = h('div', {}); try { await montarContextos(el); } catch { el.replaceChildren(DS.estadoTela('erro', 'Não foi possível carregar esta seção.')); }
    alvo.replaceChildren(...el.childNodes);
  }
  const base = mostrar;
  mostrar = async function (aba) { if (aba === 'contextos') { if (estado.aba !== 'agentes') await base('agentes'); return abrirContextos(); } return base(aba); };
  /**
   * Botão "Contextos" da lista de Agentes. A lista se redesenha ao voltar de outra aba ou da ficha de um agente,
   * por isso quem desenha a lista pede o botão a cada vez (a tela de Agentes o chama em list()).
   * Só Admin edita os contextos; quem não é Admin os vê como neurônios no Cérebro.
   */
  function botaoDeContextos() {
    if (window.PrumoConta?.pode?.('administracao') === false) return null;
    const contagem = h('span', { class: 'ds-n' });
    const b = h('button', { type: 'button', class: 'acao', id: 'agentes-contextos', title: tr('Requisitos, regras e decisões do projeto que os agentes podem ler'), onclick: () => mostrar('contextos') }, DS.icone('livro'), tr('Contextos'), contagem);
    // A contagem chega depois, sem atrasar a renderização da tela.
    if (estado.root) chamarSemAviso(() => api.contextosListar(estado.root, {})).then((n) => {
      const l = Array.isArray(n?.contextos) ? n.contextos : [];
      if (l.length) contagem.textContent = tr('{a} de {t} aprovados', { a: l.filter((c) => c.estado === 'APROVADO').length, t: l.length });
    });
    return b;
  }
  window.PrumoBotaoDeContextos = botaoDeContextos;
  const agentes = abas.agentes;
  abas.agentes = async (el) => {
    await agentes(el);
    // Pasta vinculada (visão legada de clientes MCP) não tem a lista de agentes: o botão fica no topo da tela.
    if (el.querySelector('#agentes-contextos') || el.querySelector('#v36-agent-new')) return;
    const b = botaoDeContextos();
    if (b) el.prepend(h('div', { class: 'ds-barra ds-barra-solta' }, b));
  };
})();
