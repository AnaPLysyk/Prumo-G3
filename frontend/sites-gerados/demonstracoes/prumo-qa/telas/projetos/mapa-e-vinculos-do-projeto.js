/** Exibe o mapa de serviços, vínculos, pastas e ações da tela Projetos. */
'use strict';

/** Conexões do projeto, contadas como o mapa do projeto conta: Jira, Qase e GitHub ligados (não desligados) mais a pasta local; o Manual é intrínseco e não entra. */
function resumoDasConexoes(p) {
  const nomes = { jira: 'Jira', qase: 'Qase', github: 'GitHub' };
  const vinculos = p.vinculos || [];
  const ativas = vinculos.filter(v => !v.desligado).map(v => nomes[v.servico] || v.servico);
  if (p.pastaLocal) ativas.push('Pasta local');
  const desligadas = vinculos.filter(v => v.desligado).length;
  const n = ativas.length;
  return (n ? n + (n === 1 ? ' conexão' : ' conexões') + ' · ' + ativas.join(', ') : 'Sem conexões')
    + (desligadas ? ' · ' + desligadas + (desligadas === 1 ? ' desligada' : ' desligadas') : '');
}

const AJUDA_DO_MODO = {
  jira: 'Só ver: o Prumo e os agentes apenas leem o Jira. Integrado: você publica os defeitos e melhorias que abriu no Jira, comenta resultados, anexa evidências e muda o status, tudo com os agentes e sempre com a sua confirmação.',
  qase: 'Só ver: o Prumo e os agentes apenas leem o Qase. Integrado: criar casos, defeitos e runs e publicar resultados no Qase, sempre com a sua confirmação.',
  github: 'Só ver: o Prumo e os agentes apenas leem o repositório. Integrado: criar issues e branches, gravar testes e abrir Pull Request em rascunho, além de enviar o código e executar workflows, sempre com a sua confirmação. Nenhum token extra é pedido aqui; o token de leitura só é preciso para o CI/CD do canal público (IDE › Pipelines CI/CD).'
};

/** Desenha vínculos do projeto com comandos isolados por serviço, sem misturar repositórios. */
function montarFluxoProjeto(espaco, abrirConexao, escrita = null) {
  const vinculo = servico => (espaco.vinculos || []).find(v => v.servico === servico);
  const atualizar = fn => async () => { const r = await chamar(fn); if (r && !r.canceled) void mostrar('projetos'); };
  // A confirmação do Windows tem "Cancelar" como padrão: se a pessoa só apertar Enter, nada é gravado. Avisa e relê o estado real para a tela não sugerir o contrário.
  const alterarEscrita = async (servico, integrar) => {
    const r = await chamar(() => api.escritaHabilitar(espaco.id, servico, integrar));
    if (r?.canceled) avisar(tr('Alteração cancelada: o modo do {servico} continua como estava. Confirme na janela do Windows para integrar.', { servico: servico[0].toUpperCase() + servico.slice(1) }), true);
    void mostrar('projetos');
  };
  const origens = [{
    servico: 'manual', nome: 'Manual / Prumo', vinculado: espaco.manualAtivo !== false,
    estado: espaco.manualAtivo === false ? 'Desativado' : 'Disponível',
    detalhe: espaco.manualAtivo === false ? 'Criação de casos e tickets locais suspensa; registros antigos preservados' : 'Casos, propostas e tickets locais',
    acoes: [[espaco.manualAtivo === false ? 'Ativar manual' : 'Desativar manual', atualizar(() => api.espacoManual(espaco.id, espaco.manualAtivo === false))]]
  }];
  for (const servico of ['jira', 'qase', 'github']) {
    const v = vinculo(servico);
    const nome = { jira: 'Jira · gestão', qase: 'Qase · qualidade', github: 'GitHub · código' }[servico];
    origens.push({
      servico, nome, vinculado: !!v, desligado: !!v?.desligado, estado: v?.estado || 'Não vinculado',
      // Dois modos por ligação: só ver (nada vai ao serviço) ou integrado (publicar, comentar e editar com os agentes, sempre com a sua confirmação).
      modo: v && !v.desligado ? { integrado: !!escrita?.[servico], aoAlterar: integrar => alterarEscrita(servico, integrar), ajuda: AJUDA_DO_MODO[servico] } : null,
      detalhe: v ? v.recurso.chave + ' · ' + (escrita?.[servico] ? tr('integrado') : tr('só leitura')) + (escrita?.capacidades?.[servico]?.escrita === 'nao' ? ' · ' + tr('o token salvo só lê') : '') : 'Escolha um projeto da conta conectada',
      acoes: v ? [
        // Desligar agora impede consultas e escrita também no backend (não só a cor do cabo).
        [v.desligado ? 'Ligar' : 'Desligar', atualizar(() => api.servicoAlternar(espaco.id, servico, !!v.desligado))],
        // "Verificar" não muda nada visível no mapa (só reconfirma o vínculo): sem aviso próprio, o clique parecia não fazer nada.
        ...(v.desligado ? [] : [['Verificar', async () => { const r = await chamar(() => api.servicoConferir(espaco.id, servico)); if (r && !r.canceled) { avisar(tr('Conexão de {servico} verificada.', { servico: servico[0].toUpperCase() + servico.slice(1) })); void mostrar('projetos'); } }]]),
        ['Remover', atualizar(() => api.servicoDesvincular(espaco.id, servico))],
        ...(servico === 'github' ? [['Usar clone na IDE', () => window.PrumoCodigo.origem(espaco)]] : []),
        ...(servico === 'github' && window.PrumoGuiaCiCd && v.recurso.chave.toLowerCase() === window.PrumoGuiaCiCd.CANAL_PUBLICO.toLowerCase() && !v.desligado ? [['CI/CD gratuito', () => window.PrumoGuiaCiCd.abrirDoProjeto(espaco)]] : [])
      ] : [['Conectar', () => abrirConexao(servico)]]
    });
  }
  origens.push({
    servico: 'local', nome: 'Pasta local', vinculado: !!espaco.pastaLocal,
    estado: espaco.pastaLocal ? 'Vinculada' : 'Não vinculada',
    detalhe: espaco.pastaLocal || 'Código e arquivos deste computador',
    acoes: [[espaco.pastaLocal ? 'Trocar pasta' : 'Escolher pasta',
      atualizar(() => api.espacoPasta(espaco.id))], [espaco.pastaLocal ? 'Código e publicação' : 'Criar projeto do zero', () => window.PrumoCodigo.origem(espaco)]]
  });
  return DS.fluxoProjeto({
    nome: espaco.nome, descricao: espaco.descricao, codigo: espaco.id,
    selecionado: estado.espaco?.id === espaco.id, servicos: origens,
    abrirConexao
  });
}

/** Abre a configuração de serviços no escopo do projeto, sem mudar vínculos dos demais. */
function abrirPainelDeConexoes() {
  // Usado pelos atalhos de Agentes: a configuração aparece sobre a bancada de Projetos.
  (estado.sub ||= {}).projetos = 'conexoes';
  return mostrar('projetos');
}

/** Projetos: uma bancada por vez; as bolhas abrem o painel de conexão. */
function montarSecaoProjeto(espaco, projetos, escrita = null) {
  const shell = h('section', { class: 'ds-proj-workspace', 'data-espaco': espaco.id });
  const sobreposicao = h('div', { class: 'ds-proj-sobreposicao', id: 'projeto-painel', hidden: true });
  const conteudo = h('div', { class: 'ds-proj-painel-corpo' });
  const titulo = h('h2', { id: 'projeto-painel-titulo', tabindex: '-1' });
  const trilhaDoPainel = h('div', { class: 'ds-proj-trilha' });
  // O painel ocupa o lugar da bancada (CSS): foco vai para o título ao abrir e volta para quem abriu ao fechar.
  let origemDoFoco = null;
  const fechar = () => { sobreposicao.hidden = true; conteudo.replaceChildren(); origemDoFoco?.focus?.(); origemDoFoco = null; };
  sobreposicao.append(h('div', { class: 'ds-proj-painel', role: 'region', 'aria-labelledby': 'projeto-painel-titulo' },
    h('header', { class: 'ds-proj-painel-cab' }, h('div', { class: 'ds-proj-painel-titulos' }, trilhaDoPainel, titulo),
      h('button', { type: 'button', class: 'ds-proj-fechar', 'aria-label': 'Fechar painel e voltar à bancada', onclick: fechar }, 'Fechar ×')),
    conteudo));
  function abrirPainel(rotulo, { trilha = true } = {}) {
    if (sobreposicao.hidden) origemDoFoco = document.activeElement;
    titulo.textContent = rotulo;
    // Trilha: de qualquer painel dá para voltar ao mapa do projeto.
    trilhaDoPainel.replaceChildren(...(trilha && DS.trilha ? [DS.trilha([['Projetos', fechar]], { semAtual: false })] : []));
    conteudo.replaceChildren();
    sobreposicao.hidden = false;
    conteudo.scrollTo?.(0, 0);
    titulo.focus?.();
    return conteudo;
  }
  function abrirConexao(servico) {
    if (servico === 'local') {
      const area = abrirPainel('Pasta local');
      area.append(h('p', { class: 'ds-sub' }, 'Escolha uma pasta deste computador para trabalhar com o código do projeto.'),
        DS.acao('Escolher pasta', async () => { const r=await chamar(() => api.espacoPasta(espaco.id)); if(r && !r.canceled) void mostrar('projetos'); }));
      return;
    }
    if (servico === 'manual') { abrirFormularioProjeto(abrirPainel('Editar dados do projeto'), espaco, fechar); return; }
    const area = abrirPainel('Conexão com ' + ({ jira:'Jira', qase:'Qase', github:'GitHub' }[servico] || servico));
    const corpo = h('div', { class: 'repos-github ds-proj-painel-recursos' });
    area.append(DS.abas([['recursos', 'Projetos disponíveis'], ['contas', 'Contas e permissões']], 'recursos', k => (k === 'recursos' ? recursos() : gerenciar()), { rotulo: 'Conexão', id: 'projeto-abas', painel: corpo }), corpo);
    function recursos() { void abrirProjetosDaOrigem(corpo, servico, espaco, conectar); }
    function conectar() {
      corpo.replaceChildren();
      void mostrarConexoesDoProjeto(corpo, espaco, servico, { soFormulario: true, aoConectar: () => { avisar('Conta conectada.'); recursos(); }, aoCancelar: recursos });
    }
    async function gerenciar() {
      const destino = h('div');
      corpo.replaceChildren(DS.carregando('Consultando contas...'));
      await mostrarConexoesDoProjeto(destino, espaco, servico);
      corpo.replaceChildren(destino);
    }
    recursos();
  }
  function trocar() {
    const area = abrirPainel('Trocar projeto');
    area.append(h('p', { class:'ds-sub' }, 'Escolha o projeto que deseja usar. As conexões de um não alteram as do outro.'),
      h('div', { class:'ds-proj-opcoes' }, projetos.map(p =>
        h('button', { type:'button', class:'ds-proj-opcao', 'data-projeto':p.id,
          'aria-current': p.id === espaco.id ? 'true' : 'false',
          onclick: () => { fechar(); void escolherEspaco(p); } },
          h('strong', {}, p.nome), h('span', { class:'ds-proj-opcao-resumo' }, (p.id===espaco.id ? 'Projeto atual · ' : '') + resumoDasConexoes(p))))),
      DS.acao('Criar outro projeto', () => abrirFormularioProjeto(abrirPainel('Novo projeto manual'), null, fechar), { id:'projeto-criar-troca', primaria:true }));
  }
  /** Portão de importação: de onde vem e, depois, criar um projeto novo ou vincular a um existente. Nunca decide sozinho. */
  function escolherImportacao() {
    const raiz = [['Projetos', fechar], ['Importar', escolherImportacao]];
    const area = abrirPainel('De onde vem?');
    area.append(
      h('div', { class:'cx-passo-linha' }, h('span', { class:'cx-fala' }, 'Escolha a origem e depois decida onde ela entra.'),
        infoCx('Cada projeto do Prumo acompanha um único destino por ferramenta. Importar cria um projeto novo (só com a conexão escolhida) ou vincula ao projeto que você indicar.')),
      h('div', { class:'ds-proj-origens' }, [['qase','Qase'],['jira','Jira'],['github','GitHub']].map(([servico, nome]) =>
        DS.acao(nome, () => {
          const abrirLista = () => abrirProjetosDaOrigem(abrirPainel('Escolher no ' + nome, { trilha: false }), servico, null, autorizar, raiz);
          const autorizar = () => {
            const areaConta = abrirPainel('Conectar o ' + nome, { trilha: false });
            void mostrarConexoesDoProjeto(areaConta, null, servico, { soFormulario:true, aoConectar:() => { avisar('Conta conectada.'); void abrirLista(); }, aoCancelar:abrirLista });
          };
          void abrirLista();
        }, { id:'espaco-importar-'+servico, compacto:true })).concat([
        DS.acao('Pasta do computador', () => importarPasta(abrirPainel('Pasta do computador', { trilha: false }), raiz), { id:'espaco-importar-pasta', compacto:true }),
        DS.acao('Projeto manual', () => abrirFormularioProjeto(abrirPainel('Projeto manual'), null, fechar), { id:'espaco-importar-manual', compacto:true })])));
  }
  /** Pasta local: um projeto novo com a pasta ou a pasta de um projeto que ainda não tem uma (a mesma pasta nunca fica em dois projetos). */
  function importarPasta(area, raiz) {
    const semPasta = (projetos || []).filter(p => !p.pastaLocal);
    const nomeNovo = h('input', { type: 'text', id: 'importar-pasta-nome', placeholder: 'Nome do projeto', maxlength: 80, 'aria-label': 'Nome do projeto novo' });
    area.replaceChildren(
      DS.trilha ? DS.trilha([...raiz, ['Pasta do computador']], { semAtual: false }) : null,
      h('div', { class:'cx-passo-linha' }, h('h2', {}, 'Onde entra a pasta?'),
        infoCx('A pasta precisa ter (ou ganhar) o qa.project.json. A mesma pasta não fica em dois projetos.')),
      h('div', { class:'proj-decisao' },
        h('section', { class:'proj-decisao-bloco' }, h('strong', {}, 'Projeto novo'), h('span', { class:'suave' }, 'Cria o projeto e abre a escolha da pasta. Se você cancelar, ele fica sem pasta e dá para escolher depois.'),
          nomeNovo,
          primaria(botao('Criar projeto e escolher a pasta', async () => {
            const nomeDoProjeto = nomeNovo.value.trim();
            if (!nomeDoProjeto) { avisar('Dê um nome ao projeto novo.', true); nomeNovo.focus?.(); return; }
            const novo = await chamar(() => api.espacoCriar({ nome: nomeDoProjeto, descricao: '' }));
            if (!novo) return;
            const r = await chamar(() => api.espacoPasta(novo.id));
            if (!r || r.canceled) avisar('Projeto criado sem pasta. Escolha a pasta quando quiser, em Pasta local.');
            void escolherEspaco(novo);
          }, 'importar-pasta-nova'))),
        h('section', { class:'proj-decisao-bloco' }, h('strong', {}, 'Projeto que já existe'),
          semPasta.length
            ? h('ul', { class:'ds-lista proj-vinculos' }, semPasta.map(p => h('li', { class:'proj-vinculo' }, h('span', { class:'cx-item-nome' }, p.nome),
                botao('Escolher pasta', async () => { const r = await chamar(() => api.espacoPasta(p.id)); if (r && !r.canceled) void escolherEspaco(p); }, 'importar-pasta-' + p.id))))
            : h('span', { class:'suave' }, 'Todos os projetos já têm pasta.'))));
  }
  /** Excluir retira apenas o cadastro; nenhum diretório do computador ou serviço remoto é apagado. */
  async function excluirProjetoAtual() {
    const resultado = await chamar(() => api.espacoExcluir(espaco.id));
    if (!resultado || resultado.canceled || !resultado.excluido) return;
    const restantes = await chamar(api.espacos);
    const proximo = restantes?.[0] || null;
    estado.espaco = proximo;
    estado.root = proximo?.raizContextos || null;
    estado.jobId = undefined;
    estado.projetoNome = proximo?.nome || '';
    salvarRaiz();
    if (typeof atualizarMenuDoProjeto === 'function') atualizarMenuDoProjeto(proximo);
    const rotulo = document.getElementById?.('projeto-atual');
    if (rotulo) rotulo.textContent = proximo?.nome || 'Nenhum projeto';
    avisar('Projeto excluído do Prumo. Arquivos e evidências locais foram preservados.');
    void mostrar('projetos');
  }
  const ferramenta = h('div', { class:'ds-proj-workspace-topo' },
    h('div', { class:'ds-proj-contexto' },
      h('span', { class:'ds-proj-legenda' }, 'PROJETO EM EXIBIÇÃO'),
      h('button', { type:'button', class:'ds-proj-trocar', id:'projetos-trocar', onclick:trocar }, espaco.nome, ' ▾')),
    (() => {
      const soVer = !!window.PrumoConta?.soVer?.('projetos');
      const motivo = soVer ? 'Seu papel só permite ver projetos.' : null;
      return h('div', { class:'ds-proj-atalhos' },
        DS.acao('Novo projeto', () => abrirFormularioProjeto(abrirPainel('Novo projeto manual'), null, fechar), { id:'espaco-novo', primaria:true, desabilitado: soVer, titulo: motivo }),
        DS.acao('Importar', escolherImportacao, { id:'projeto-importar', compacto:true, desabilitado: soVer, titulo: motivo }),
        DS.acao('Editar', () => abrirFormularioProjeto(abrirPainel('Editar projeto'), espaco, fechar), { id:'projeto-editar', compacto:true, desabilitado: soVer, titulo: motivo }),
        soVer ? null : DS.acao('Excluir projeto', excluirProjetoAtual, { id:'projeto-excluir', compacto:true }));
    })());
  shell.append(ferramenta,
    montarFluxoProjeto(espaco, abrirConexao, escrita),
    h('div', { class:'ds-proj-workspace-rodape' },
      h('span', {}, 'Cada conexão pertence a este projeto.')),
    sobreposicao);
  shell.addEventListener('keydown', ev => { if(ev.key==='Escape' && !sobreposicao.hidden){ev.stopPropagation();fechar();} });
  // Pedido vindo do menu ("Criar projeto"): abre o formulário direto, sem mais um clique.
  if (estado.sub?.projetos === 'novo') { delete estado.sub.projetos; setTimeout(() => abrirFormularioProjeto(abrirPainel('Novo projeto manual'), null, fechar)); }
  // Projeto recém-criado sem repositório: pede a pasta local ou o repositório do GitHub.
  if (estado.sub?.projetos === 'repositorio') {
    delete estado.sub.projetos;
    if (!espaco.pastaLocal && !(espaco.vinculos || []).some(v => v.servico === 'github')) setTimeout(() => {
      const area = abrirPainel('Escolha o repositório do projeto');
      area.append(h('p', { class: 'ds-sub' }, 'Com o repositório, os agentes analisam o código e já começam a trabalhar nele, seja desenvolvimento ou automação.'),
        h('div', { class: 'ds-proj-atalhos' },
          DS.acao('Criar projeto do zero', () => window.PrumoCodigo.criar(espaco), { id: 'repositorio-criar' }),
          DS.acao('Escolher pasta deste computador', async () => { const r = await chamar(() => api.espacoPasta(espaco.id)); if (r && !r.canceled) mostrar('projetos'); }, { id: 'repositorio-pasta', primaria: true }),
          DS.acao('Vincular repositório do GitHub', () => abrirConexao('github'), { id: 'repositorio-github' })));
    });
  }
  // Atalhos de fora (Agentes, notificações, Suporte, rota "conexoes") pedem a configuração de serviços: o painel abre sobre a bancada.
  if (estado.sub?.projetos === 'conexoes') {
    delete estado.sub.projetos;
    setTimeout(() => { void mostrarConexoesDoProjeto(abrirPainel('Contas e permissões deste projeto'), espaco); });
  }
  return shell;
}

