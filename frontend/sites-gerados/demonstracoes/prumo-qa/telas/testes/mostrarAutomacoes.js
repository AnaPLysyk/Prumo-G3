'use strict';
/** Abre o executor das automações em um modal (botão compacto da barra de Pipelines). */
async function abrirExecutor(espaco) {
  const a = await chamar(() => api.espacoAutomacoes(espaco.id)); if (!a) return;
  const alvo = h('div', { class: 'ds-form' }); secaoExecutor(alvo, espaco, a);
  DS.modal('Executor das automações', [alvo], { tamanho: 'md' });
}

/** Executor das automações: outro projeto do Prumo (ex.: o Prumo QA Lab) que roda, para este, só as capacidades liberadas. */
function secaoExecutor(el, espaco, a) {
  const x = a.executor; const recarregar = () => { DS.fecharModal(); void mostrar('testes'); };
  const remover = async () => { const r = await chamar(() => api.espacoExecutor(espaco.id, null)); if (r && !r.canceled) { avisar(tr('Executor removido.')); recarregar(); } };
  const escolher = async () => {
    const outros = ((await chamar(() => api.espacos())) || []).filter((o) => o.id !== espaco.id && o.pastaLocal);
    if (!outros.length) { avisar(tr('Nenhum outro projeto com pasta de automação vinculada.'), true); return; }
    const projeto = h('select', { id: 'executor-projeto' }, outros.map((o) => h('option', { value: o.id, selected: o.id === x?.espacoId }, o.nome)));
    const caixas = h('div', { class: 'ds-form', id: 'executor-capacidades' });
    const carregar = async () => {
      const dados = await chamar(() => api.espacoAutomacoes(projeto.value)); const lista = dados?.capacidades || [];
      caixas.replaceChildren(...(lista.length ? lista.map((c) => h('label', { class: 'opcao linha' }, h('input', { type: 'checkbox', value: c, checked: projeto.value === x?.espacoId && x.capacidades.includes(c) }), ' ', h('code', {}, c))) : [h('p', { class: 'suave' }, tr('Este projeto não declara capacidades no qa.project.json.'))]));
    };
    projeto.addEventListener('change', carregar); await carregar();
    DS.modal('Executor das automações', [
      h('form', { class: 'ds-form', onsubmit: (ev) => ev.preventDefault() }, DS.campo('Projeto executor', projeto), DS.campo('Capacidades liberadas', caixas)),
      DS.info('O executor roda só as capacidades marcadas, com o contrato dele e a autorização nativa de cada execução. Os resultados voltam para as runs deste projeto; os dados do executor não se misturam com os seus.'),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal()), DS.acao('Associar executor', async () => {
        const capacidades = [...caixas.querySelectorAll('input:checked')].map((i) => i.value); if (!capacidades.length) { avisar(tr('Marque ao menos uma capacidade.'), true); return; }
        const r = await chamar(() => api.espacoExecutor(espaco.id, { espacoId: projeto.value, capacidades }));
        if (r && !r.canceled) { avisar(tr('Executor associado.')); recarregar(); }
      }, { id: 'executor-salvar', primaria: true }))], { tamanho: 'md' });
  };
  el.append(
    x ? h('div', { class: 'proj-chips', id: 'executor-atual' }, h('span', { class: 'chip-servico' }, x.nome), x.capacidades.map((c) => h('span', { class: 'chip-servico' }, c)), x.estado !== 'INTEGRADO' ? h('span', { class: 'chip-servico' }, tr('Indisponível')) : null)
      : h('p', { class: 'suave' }, tr('Este projeto executa as automações da própria pasta.')),
    h('div', { class: 'ds-cab-acoes' }, DS.acao(x ? 'Alterar executor' : 'Escolher executor…', escolher, { id: 'executor-escolher', compacto: true }), x ? DS.acao('Remover executor', remover, { id: 'executor-remover', compacto: true }) : null));
}

/** Automações do projeto em Testes › Pipelines: contrato local, consultas ao GitHub, execuções de CI e proposta de testes em branch prumo/. */
async function montarAutomacoes(el) {
  el.append(h('h1',{},'Automações'));const espaco=estado.espaco;
  if(!espaco)el.append(faltaEspaco());
  else{
    const a=await chamar(()=>api.espacoAutomacoes(espaco.id));if(a)el.append(h('h2',{},'Contrato local'),h('div',{class:'proj-chips'},h('span',{class:'chip-servico'},a.pastaLocal?'Pasta vinculada':'Sem pasta local'),h('span',{class:'chip-servico'},'k6 '+(a.k6Disponivel?'disponível':'não encontrado')),(a.frameworks||[]).map(f=>h('span',{class:'chip-servico'},f))),a.pastaLocal?h('p',{class:'suave'},a.pastaLocal):null,(a.capacidades||[]).length?h('ul',{},a.capacidades.map(c=>h('li',{},h('code',{},c)))):h('p',{class:'suave'},'Nenhuma automação declarada.'));
    await consultaManual(el,'github',{repositorio:'Repositório',branches:'Branches',commits:'Commits',prs:'Pull requests',pr:'Detalhe do PR',verificacoes:'Check runs de um commit (SHA completo)'});
  }
  const e = semProjetoServico(el, 'github'); if (!e) return; const perm = await escritaDoProjeto(e); const on = !!perm.github; const saida = h('div', { id: 'gh-saida' });
  const ciCx = h('div', { id: 'gh-ci' }); el.append(h('h2', {}, 'Execuções de CI (GitHub Actions)'), botao('Carregar execuções', async () => {
    const r = await chamar(() => api.servicoConsultar(e.id, 'github', 'workflows', { limite: 15 })); if (!r) return;
    const concl = (c) => selo(c === 'success' ? 'PASS' : c === 'failure' ? 'FAIL' : (c || 'NOT_RUN').toUpperCase());
    const jobs = async (w) => { const x = await chamar(() => api.servicoConsultar(e.id, 'github', 'jobs', {}, String(w.id))); if (!x) return; ciCx.append(h('div', { class: 'nota' }, x.dados.map(y => h('p', {}, y.nome + ' · ' + y.estado + ' · ' + (y.conclusao || '—') + ' · ' + y.etapas.filter(s2 => s2.conclusao === 'failure').map(s2 => 'falhou: ' + s2.nome).join(', '))))); };
    const linha = (w) => h('tr', {}, h('td', {}, String(w.numero ?? w.id)), h('td', {}, w.nome || ''), h('td', {}, w.branch || ''), h('td', {}, w.estado || ''), h('td', {}, concl(w.conclusao)), h('td', {}, botao('Jobs', () => jobs(w))));
    const tabela = h('div', { class: 'rolagem' }, h('table', { id: 'gh-ci-tabela' }, h('thead', {}, h('tr', {}, ['#', 'Workflow', 'Branch', 'Estado', 'Conclusão', ''].map(t => h('th', {}, t)))), h('tbody', {}, r.dados.map(linha))));
    ciCx.replaceChildren(r.dados.length ? tabela : h('div', { class: 'vazio' }, 'Nenhuma execução retornada.'),
      h('p', { class: 'suave' }, 'Logs e artefatos: use o link da execução no GitHub.'));
  }, 'gh-ci-carregar'), ciCx);
  const branch = campoPlataforma('Branch de trabalho (prumo/...)', { id: 'gh-branch', value: 'prumo/novos-testes', maxlength: 80 }); const caminho = campoPlataforma('Arquivo de teste (ex.: tests/login.spec.ts)', { id: 'gh-caminho', maxlength: 300 }); const conteudo = campoTexto('Conteúdo do arquivo', 'gh-conteudo', { rows: 8, maxlength: 262144 }); const msg = campoPlataforma('Mensagem do commit', { id: 'gh-msg', maxlength: 200, value: 'test: propor cenário' }); const pr = campoPlataforma('Título do Pull Request', { id: 'gh-pr', maxlength: 200 });
  el.append(h('h2', {}, 'Propor testes no repositório'), h('p', { class: 'suave' }, 'Escreve só em prumo/…, nunca na principal. PR nasce como rascunho.'), avisoEscrita('github', on), h('div', { class: 'formulario' }, branch.no,
    botao('Criar branch…', async () => { saida.replaceChildren(painelResultado(await executarOperacao(e, 'github.criar_branch', { nome: branch.input.value })) || ''); }, 'gh-criar-branch'), caminho.no, conteudo.no, msg.no,
    botao('Gravar arquivo no branch…', async () => { saida.replaceChildren(painelResultado(await executarOperacao(e, 'github.commitar_arquivo', { branch: branch.input.value, caminho: caminho.input.value, conteudo: conteudo.input.value, mensagem: msg.input.value })) || ''); }, 'gh-commit'), pr.no,
    botao('Abrir Pull Request (rascunho)…', async () => { saida.replaceChildren(painelResultado(await executarOperacao(e, 'github.abrir_pr', { branch: branch.input.value, titulo: pr.input.value, corpo: 'Proposto pelo Prumo QA para revisão.' })) || ''); }, 'gh-pr-abrir'), saida));
}


/** Componentes compartilhados das subabas de Testes: rótulos de tipo, barra de seções e cabeçalho sem título. */
// ---------------- Testes: IDE, Repositório, Runs e Planos ----------------
const nomesTipo = { unitario: 'Unitário', integracao: 'Integração', funcional: 'Funcional', regressao: 'Regressão', smoke: 'Smoke', desempenho: 'Desempenho', acessibilidade: 'Acessibilidade', indefinido: 'Indefinido' };
/** Navegação por abas com semântica de tablist: setas, Home e End movem o foco e trocam a seção. */
const barraSub = (pai, itens, atual, painelId) => {
  // Trocar de seção remonta a tela inteira e destrói a aba clicada; sem devolver o foco à aba nova, as setas param de funcionar.
  const ativar = async (k) => {
    (estado.sub ||= {})[pai] = k;
    await mostrar(pai);
    const nova = document.querySelector?.('.segmentos.sub[role="tablist"] [data-sub="' + k + '"]');
    if (nova && nova !== document.activeElement) nova.focus();
  };
  const nav = h('div', { class: 'segmentos sub', role: 'tablist', 'aria-label': 'Seção' }, itens.map(([k, t]) => h('button', { type: 'button', role: 'tab', 'data-sub': k, 'aria-selected': String(k === atual), tabindex: k === atual ? 0 : -1, ...(painelId ? { 'aria-controls': painelId } : {}), onclick: () => { void ativar(k); } }, t)));
  nav.addEventListener('keydown', (ev) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(ev.key)) return;
    const bs = [...nav.querySelectorAll('[role="tab"]')]; const i = bs.indexOf(document.activeElement); if (i < 0) return;
    ev.preventDefault();
    const j = ev.key === 'Home' ? 0 : ev.key === 'End' ? bs.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    bs[j].focus(); bs[j].click();
  });
  return nav;
};
const semTitulo = (no) => { no.querySelector('h1')?.remove(); return no; };
