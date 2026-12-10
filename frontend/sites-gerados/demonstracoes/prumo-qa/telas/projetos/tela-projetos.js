'use strict';
/** Tela Projetos: seleção, cadastro, repositórios, vínculos e pastas locais. */
/** Projetos: guarda o projeto escolhido e abre a tela solicitada sem copiar sua lógica. */
function escolherEspaco(espaco, destino = 'projetos') {
  estado.espaco = espaco;
  estado.root = espaco.raizContextos;
  salvarRaiz();

  if (destino === 'testes') {
    (estado.sub ||= {}).testes = 'repositorio';
  }
  estado.jobId = undefined;
  return mostrar(destino);
}

/** Projetos: cria ou edita o cadastro manual; nenhuma integração é configurada neste formulário. */
/** Formulário curto de projeto: Enter salva e Cancelar devolve a pessoa de onde veio (não deixa área vazia). */
function abrirFormularioProjeto(formulario, espaco, aoCancelar = () => formulario.replaceChildren()) {
  const enviarComEnter = ev => { if (ev.key === 'Enter') { ev.preventDefault(); salvar.click(); } };
  const nome = campoPlataforma('Nome', {
    id: 'espaco-nome',
    maxlength: 200,
    required: true,
    autocomplete: 'off',
    value: espaco?.nome || '',
    onkeydown: enviarComEnter
  });
  const descricao = campoPlataforma('Descrição (opcional)', {
    id: 'espaco-descricao',
    maxlength: 1000,
    autocomplete: 'off',
    value: espaco?.descricao || '',
    onkeydown: enviarComEnter
  });
  const erroNome = h("p", { id: "espaco-nome-erro", class: "cx-erro", role: "alert", hidden: true });
  nome.input.oninput = () => { erroNome.hidden = true; nome.input.removeAttribute("aria-invalid"); };
  const salvar = botao(espaco ? 'Salvar projeto' : 'Criar projeto', async () => {
    if (!nome.input.value.trim()) { erroNome.textContent = tr("Informe o nome do projeto."); erroNome.hidden = false; nome.input.setAttribute("aria-invalid", "true"); nome.input.setAttribute("aria-describedby", "espaco-nome-erro"); nome.input.focus(); return; }
    const dados = { nome: nome.input.value.trim(), descricao: descricao.input.value.trim() };
    const resultado = await chamar(() => espaco
      ? api.espacoEditar(espaco.id, dados)
      : api.espacoCriar(dados)
    );
    if (!resultado) return;
    // Projeto manual funciona imediatamente. Pasta ou GitHub são opcionais e podem ser ligados na bancada.
    escolherEspaco(resultado);
  }, 'espaco-salvar');
  salvar.classList?.add('primaria');

  formulario.replaceChildren(h('div', { class: 'ds-proj-form' },
    formulario.closest?.('.ds-proj-painel') ? null : h('h2', {}, espaco ? 'Editar projeto' : 'Novo projeto'),
    nome.no,
    erroNome,
    descricao.no,
    h('div', { class: 'ds-proj-form-acoes' }, salvar, botao('Cancelar', aoCancelar))
  ));

  nome.input.focus();
}

/** Projetos: importa cada recurso como espaço independente; vincular a outro projeto é uma ação separada. */
function abrirProjetosDaOrigem(painel, servico, espaco = null, autorizar = null, raiz = null) {
  // `raiz`: migalhas de pão até aqui (por exemplo Projetos › Importar), só no fluxo de importação.
  const rotulo = { jira: 'Jira', qase: 'Qase', github: 'GitHub' }[servico] || servico;
  /** Trilha dentro do próprio painel (Importar › GitHub › Destino); só no fluxo de importação, onde `raiz` diz de onde a pessoa veio. */
  const trilha = (...atuais) => raiz && DS.trilha ? DS.trilha([...raiz, ...atuais], { semAtual: false }) : null;
  /** Enquanto o serviço responde (1 a 4 s), trava os botões do painel e diz o que está acontecendo; devolve quem destrava se a ação falhar. */
  function ocupar(texto) {
    const botoes = [...(painel.querySelectorAll?.('button:not([disabled])') || [])];
    for (const b of botoes) b.disabled = true;
    const nota = h('p', { class: 'suave', role: 'status' }, texto);
    painel.prepend?.(nota);
    return () => { for (const b of botoes) b.disabled = false; nota.remove(); };
  }
  async function selecionarRecurso(conta, recursoDaLista, trazer = false, alvo = espaco) {
    // A lista acrescenta `usadoPor` só para a tela; o contrato e a conferência do núcleo exigem o recurso exatamente como o serviço o devolveu.
    const { usadoPor: _usadoPor, ...recurso } = recursoDaLista;
    const liberar = ocupar(alvo ? 'Vinculando ' + recurso.chave + ' a ' + alvo.nome + '…' : 'Importando ' + recurso.chave + '…');
    const resultado = await chamar(() => alvo
      ? api.projetosVincular(alvo.id, conta.id, recurso)
      : api.projetosImportar(conta.id, recurso));
    if (!resultado || resultado.canceled) return liberar();
    if (alvo && trazer) {
      const copia = await chamar(() => api.espacoTrazer(alvo.id));
      if (!copia || copia.canceled) return liberar();
    }
    // Vinculou a um projeto que já existia: abre esse projeto. Criou um novo: abre o novo (só com esta conexão).
    if (alvo && alvo.id !== espaco?.id) escolherEspaco(alvo);
    else if (alvo) mostrar('projetos');
    else if (resultado.projeto) escolherEspaco(resultado.projeto);
    else mostrar('projetos');
  }
  /** Importar não escolhe o destino sozinho: ou cria um projeto novo (que nasce só com esta conexão) ou vincula a um projeto que já existe e ainda não tem este serviço. */
  async function decidirDestino(conta, recurso, voltarLista) {
    const existentes = await chamar(api.espacos);
    // Sem a lista, não dá para saber se o recurso já pertence a outro projeto: nada é criado por engano.
    if (!existentes) return;
    // Sem outro projeto para vincular, não há o que decidir: o recurso vira o projeto novo direto.
    if (!existentes.length) return selecionarRecurso(conta, recurso);
    const nomeDe = servico === 'github' ? 'repositório ' : 'projeto ';
    const linhas = existentes.map(p => {
      const jaTem = (p.vinculos || []).some(v => v.servico === servico);
      return h('li', { class: 'proj-vinculo' }, h('span', { class: 'cx-item-nome' }, p.nome),
        jaTem ? chipCx('já tem ' + rotulo, 'aviso') : botao('Vincular aqui', () => selecionarRecurso(conta, recurso, false, p), 'importar-vincular-' + p.id));
    });
    painel.replaceChildren(
      trilha([rotulo, voltarLista], ['Destino']),
      h('div', { class: 'cx-passo-linha' }, h('h2', {}, 'Onde entra ' + nomeDe + recurso.chave + '?'),
        infoCx('Cada projeto do Prumo acompanha um único ' + (servico === 'github' ? 'repositório' : 'projeto de ' + rotulo) + '. Um projeto novo começa só com esta conexão: nada vem de outros projetos, e o resto você conecta depois.')),
      h('div', { class: 'proj-decisao' },
        h('section', { class: 'proj-decisao-bloco' }, h('strong', {}, 'Projeto novo'), h('span', { class: 'suave' }, 'Nasce só com ' + rotulo + ' ' + recurso.chave + '.'),
          primaria(botao('Criar projeto', () => selecionarRecurso(conta, recurso), 'importar-criar'))),
        h('section', { class: 'proj-decisao-bloco' }, h('strong', {}, 'Projeto que já existe'),
          linhas.length ? h('ul', { class: 'ds-lista proj-vinculos' }, linhas) : h('span', { class: 'suave' }, 'Ainda não há outros projetos.'))));
  }
  async function paginaDaConta(conta, pagina = { offset: 0, limite: 50 }) {
    painel.replaceChildren(DS.carregando('Consultando projetos no ' + rotulo + '...'));
    const dados = await chamar(() => api.projetosRecursos(conta.id, pagina));
    if (!dados) {
      painel.replaceChildren(DS.estadoTela('erro', 'Falha na consulta de ' + rotulo, 'A conexão não retornou os projetos. Nenhum cadastro foi alterado.', [DS.acao('Tentar novamente', () => paginaDaConta(conta, pagina))]));
      return;
    }
    const recursos = dados.recursos || [];
    const textos = new Map();
    const linhas = recursos.map(recurso => {
      // Cada projeto, repositório ou pasta fica em um só projeto do Prumo: o que já está em outro aparece marcado, sem botão de vincular.
      const dono = recurso.usadoPor || null;
      const aqui = !!dono && !!espaco && dono.id === espaco.id;
      const li = h('li', { class: 'proj-vinculo' },
        DS.origem(servico, recurso.nome),
        h('span', { class: 'ds-sub' }, recurso.chave + ' · ' + recurso.instancia),
        dono ? chipCx(aqui ? 'já é deste projeto' : 'já está em ' + dono.nome, aqui ? 'ok' : 'aviso') : null,
        dono
          ? (aqui ? null : botao('Abrir ' + dono.nome, async () => { const todos = await chamar(api.espacos); const p = (todos || []).find(x => x.id === dono.id); if (p) escolherEspaco(p); }))
          : botao(espaco ? 'Escolher este' : 'Escolher', () => espaco ? selecionarRecurso(conta, recurso) : decidirDestino(conta, recurso, () => paginaDaConta(conta, pagina))),
        !dono && espaco && servico === 'github'
          ? botao('Vincular e trazer para este computador', () => selecionarRecurso(conta, recurso, true))
          : null
      );
      textos.set(li, paraBusca(recurso.nome + ' ' + recurso.chave));
      return li;
    });
    const lista = h('ul', { class: 'ds-lista proj-vinculos' }, linhas);
    const semResultado = h('p', { class: 'ds-sub', hidden: true }, 'Nenhum projeto corresponde à busca.');
    const busca = recursos.length > 5 ? DS.busca({ id: 'projetos-origem-busca', placeholder: 'Buscar por nome ou código', rotulo: 'Buscar projetos do ' + rotulo }) : null;
    if (busca) busca.input.addEventListener('input', () => {
      const termo = paraBusca(busca.input.value.trim());
      let achou = 0;
      for (const li of linhas) { li.hidden = !!termo && !textos.get(li).includes(termo); if (!li.hidden) achou++; }
      semResultado.hidden = achou > 0;
    });
    painel.replaceChildren(
      trilha([rotulo]),
      h('div', { class: 'cx-passo-linha' },
        h('h2', {}, espaco
          ? (servico === 'github' ? 'Qual repositório este Prumo vai acompanhar?' : 'Qual projeto do ' + rotulo + ' este Prumo vai acompanhar?')
          : (servico === 'github' ? 'Qual repositório você quer trazer?' : 'Qual projeto do ' + rotulo + ' você quer trazer?')),
        infoCx(espaco
          ? 'Cada projeto do Prumo acompanha um único ' + (servico === 'github' ? 'repositório' : 'projeto de ' + rotulo) + '. Este vínculo vale só para ' + espaco.nome + ' e nada é unido por semelhança de nome.'
          : 'Depois de escolher, você decide: criar um projeto novo (só com esta conexão) ou vincular a um projeto que já existe. Nada é associado automaticamente.')),
      busca ? busca.no : null,
      recursos.length ? lista : DS.estadoTela('vazio', 'Nenhum projeto disponível nesta conta.', null, [], { compacto: true }),
      semResultado,
      dados.proxima !== null
        ? h('div', { class: 'barra-acoes proj-vinculos-paginas' }, botao('Próxima página', () => paginaDaConta(conta, { offset: dados.proxima, limite: 50 })))
        : null
    );
  }
  return (async () => {
    const contas = await chamar(api.servicos);
    if (!contas) { painel.replaceChildren(DS.estadoTela('erro', 'Não foi possível consultar as conexões.')); return; }
    const ativas = contas.filter(c => c.servico === servico && c.ativa);
    if (!ativas.length) {
      painel.replaceChildren(
        DS.estadoTela('vazio', 'Nenhuma conta do ' + rotulo + ' conectada', 'Conecte uma conta do ' + rotulo + ' para ver os projetos dela. Nada é importado nem vinculado sem a sua escolha.', [DS.acao('Conectar conta do ' + rotulo, () => autorizar ? autorizar() : abrirPainelDeConexoes(espaco), { primaria: true })])
      );
      return;
    }
    if (ativas.length === 1) return paginaDaConta(ativas[0]);
    painel.replaceChildren(h('h2', {}, 'Escolha a conexão ' + rotulo),
      ...ativas.map(conta => botao(conta.nome, () => paginaDaConta(conta))));
  })();
}
