'use strict';
/** Notificações: sino de atualizações, som e estado de novas versões, e a fala humana das falhas do worker. */
const resumoNotas = (notas) => (notas || '').split(/\r?\n/).map((l) => l.replace(/^[-*#>\s]+/, '').replace(/[`*]/g, '').trim()).filter((l) => l.length > 3).slice(0, 3);

/** Categoria → rótulo, tela de destino, tela que dá o direito de acompanhar o assunto e glifo do Design System. */
const CATEGORIAS = [
  ['tickets', 'Tickets', 'tickets', 'tickets', 'codigo'],
  ['runs', 'Runs e testes', 'testes', 'testes', 'play'],
  ['conexoes', 'Conexões', 'conexoes', 'projetos', 'vinculo'],
  ['projetos', 'Projetos', 'projetos', 'projetos', 'pasta'],
  ['agendamentos', 'Agendamentos', 'agenda', 'agenda', 'relogio'],
  ['agentes', 'Agentes', 'agentes', 'agentes', 'pessoa'],
  ['conversas', 'Conversas', 'conversas', 'conversas', 'mensagem'],
  ['suporte', 'Suporte', 'suporte', 'suporte', 'info']
];
const ROTULO_DA_CATEGORIA = Object.fromEntries(CATEGORIAS.map(([id, rotulo]) => [id, rotulo]));
const GLIFO_DA_CATEGORIA = Object.fromEntries(CATEGORIAS.map(([id, , , , glifo]) => [id, glifo]));

// ---------------- A fala humana de uma falha ----------------
// O evento do worker é o registro do núcleo: status, código e motivo técnico. É assim que ele precisa ficar no
// histórico, na evidência e na rotina. Na tela, "BLOCKED: HUMAN_APPROVAL_REQUIRED: LOGON_ERROR_1326" não diz o que
// fazer. Aqui o mesmo evento vira duas frases — o que aconteceu, em destaque, e o que a pessoa faz em seguida.
// Regra do mapa: a mais específica primeiro, porque HUMAN_APPROVAL_REQUIRED cobre a senha recusada e o cancelamento.
const FALHAS_CONHECIDAS = [
  { re: /LOGON_ERROR_1326/, titulo: 'A senha do Windows não foi aceita', texto: 'A permissão para executar não foi confirmada. Confira a senha da sua conta do Windows e peça a execução de novo.' },
  { re: /CREDUI_ERROR_1223/, titulo: 'A janela de permissão foi cancelada', texto: 'Nada foi executado porque a confirmação foi cancelada. Peça a execução de novo quando quiser rodar.' },
  { re: /APPROVAL_TIMEOUT/, titulo: 'A janela de permissão ficou sem resposta', texto: 'A confirmação de segurança expirou antes de você responder. Peça a execução de novo.' },
  { re: /BROKER_UNAVAILABLE|APPROVAL_UNAVAILABLE/, titulo: 'A janela de permissão não abriu', texto: 'O Windows não mostrou a caixa de confirmação. Feche o Prumo, abra de novo e peça a execução outra vez.' },
  { re: /Consentimento cancelado, indisponível, inválido ou expirado/, titulo: 'A permissão não chegou até o fim', texto: 'A confirmação foi fechada antes de valer. Abra a rotina em Agendamentos e renove a permissão.' },
  { re: /HUMAN_APPROVAL_REQUIRED/, titulo: 'Falta a sua permissão para executar', texto: 'A permissão dada ao agendar não vale mais: o projeto ou o comando mudou, ou o prazo terminou. Abra a rotina em Agendamentos, na área Autorização, e renove.' },
  { re: /SCOPE_CHANGED/, titulo: 'O projeto mudou durante a execução', texto: 'Algo do projeto ou do comando mudou depois da sua confirmação, e o Prumo parou antes de executar. Peça a execução de novo.' },
  { re: /POLICY_BLOCKED/, titulo: 'O projeto não permite esta execução', texto: 'As regras deste projeto bloqueiam o que a rotina pede. Revise o comando da automação em Projetos.' },
  { re: /PROJECT_FOLDER_REQUIRED/, titulo: 'Falta a pasta da automação', texto: 'Esta rotina executa testes e precisa de uma pasta de automação ligada ao projeto. Escolha a pasta em Projetos e salve a rotina.' },
  // Códigos que aparecem ao SALVAR a rotina: a permissão é concedida junto com o agendamento, então é aqui que a
  // pessoa precisa saber o que falta — o texto bruto do núcleo vai para o console e fica no histórico da rotina.
  { re: /RUNTIME_MISSING/, titulo: 'Falta o programa de teste de desempenho', texto: 'A rotina de desempenho precisa do k6 instalado no computador. Instale o k6 ou escolha outro tipo de rotina e salve de novo.' },
  { re: /NO_VERIFIED_LINK/, titulo: 'A rotina ainda não tem testes para executar', texto: 'Nenhuma automação do projeto está ligada a esta rotina. Vincule a automação em Testes e salve a rotina de novo.' },
  { re: /AUTH_LIMIT/, titulo: 'Há permissões demais guardadas', texto: 'O Prumo chegou ao limite de permissões de execução neste computador. Revogue permissões antigas na área Autorização da rotina e salve de novo.' },
  { re: /AUTH_USES_INVALID|AUTH_VALIDITY_INVALID/, titulo: 'O prazo da permissão está fora do permitido', texto: 'Ajuste os dias de validade e o número de execuções permitidas na área Autorização e salve a rotina de novo.' },
  { re: /INVALID_MANIFEST/, titulo: 'O contrato do projeto está inválido', texto: 'O arquivo que declara o que este projeto pode executar não é válido. Abra o projeto em Projetos, corrija o contrato e salve a rotina de novo.' },
  { re: /ROOT_REQUIRED/, titulo: 'O projeto não tem pasta ligada', texto: 'Escolha a pasta do projeto em Projetos antes de agendar uma execução.' },
  { re: /PRECONDITION_MISSING/, titulo: 'Falta um dado para executar', texto: 'O comando da automação pede algo que não está disponível. Confira os requisitos do comando em Projetos.' },
  { re: /SERVICES_UNAVAILABLE/, titulo: 'As conexões do projeto não responderam', texto: 'O Prumo não conseguiu falar com o serviço ligado a este projeto. Confira a conexão em Projetos e tente de novo.' },
  { re: /Falha de infraestrutura/, titulo: 'Um serviço externo falhou', texto: 'A execução parou por causa de um serviço externo. O Prumo tenta de novo sozinho enquanto houver tentativa.' },
  { re: /interrompida ao encerrar o Prumo/, titulo: 'A execução foi interrompida', texto: 'O Prumo foi fechado enquanto a rotina rodava. Abra de novo e execute quando quiser.' },
  { re: /interrompidas recuperadas|tinha parado e foi reiniciado/, titulo: 'As rotinas voltaram a funcionar', texto: 'O Prumo parou com uma execução em andamento. O histórico foi preservado e os horários continuam valendo.' },
  // Medido no worker: os dois caminhos que emitem PUBLICACAO_JIRA_FALHOU escrevem "Jira" com maiúscula ("Comentário
  // no Jira não publicado (…)" e "…comentário no Jira não publicado (…)"). Escrita sem /i, esta regra não disparava em
  // nenhum dos dois e o aviso caía no texto genérico por tipo — que estava sem par em inglês.
  { re: /comentário no jira não publicado/i, titulo: 'O resultado não chegou ao Jira', texto: 'O resultado continua salvo no Prumo. Abra a rotina em Agendamentos e publique o comentário de novo.' }
];
// Sem código reconhecido: o tipo do evento já diz se a rotina rodou e falhou ou se nem começou.
const FALHA_POR_EVENTO = {
  EXECUCAO_FALHOU: { titulo: 'A rotina terminou com falhas', texto: 'Os testes rodaram e nem tudo passou. Abra a rotina em Agendamentos para ver os casos que falharam.' },
  EXECUCAO_BLOQUEADA: { titulo: 'A rotina não executou', texto: 'Faltou uma condição para o Prumo iniciar a execução. Abra a rotina em Agendamentos para ver o que falta.' },
  PUBLICACAO_JIRA_FALHOU: { titulo: 'O resultado não chegou ao Jira', texto: 'O resultado continua salvo no Prumo. Abra a rotina em Agendamentos e publique de novo.' },
  WORKER_INTERROMPIDO: { titulo: 'O Prumo retomou as rotinas', texto: 'O serviço de horários foi interrompido e reaberto. Confira a última execução de cada rotina.' }
};
const FALHA_SEM_MAPA = { titulo: 'Algo não deu certo', texto: 'Abra a rotina em Agendamentos para ver o que aconteceu e tentar de novo.' };
/** Código técnico no meio do texto: é o sinal de que aquilo ainda não é frase de pessoa. O resto já está legível. */
const temCodigoTecnico = (s) => /(^|[^\w])[A-Z][A-Z0-9_]{4,}(?![\w])/.test(String(s || ''));
/**
 * Evento do worker — ou a notificação que ele gerou — em linguagem da pessoa.
 * `nome` é o da rotina: dado da pessoa, por isso não passa por tradução nem entra no mapa.
 */
function falaDaFalha(ev) {
  const bruto = String((ev && ev.detalhe) || '');
  const f = FALHAS_CONHECIDAS.find((x) => x.re.test(bruto)) || FALHA_POR_EVENTO[String((ev && ev.tipo) || '')] || null;
  const frase = f || FALHA_SEM_MAPA;
  // `reconhecida` diz a quem chama se o mapa conhecia esta falha. Quem tem uma frase própria melhor (o formulário de
  // agendamento, por exemplo) usa a sua e manda o código bruto para o log; a tela nunca mostra código.
  return { titulo: tr(frase.titulo), texto: tr(frase.texto), nome: String((ev && ev.nome) || ''), reconhecida: !!f };
}
/** Notificação de agendamento que ainda é registro técnico (não frase): só essas entram na reescrita. */
const falaDaNotificacao = (n) => (n && n.categoria === 'agendamentos' && temCodigoTecnico(n.detalhe) ? falaDaFalha({ detalhe: n.detalhe, nome: n.titulo }) : null);

function desenharSino(aviso) {
  const sino = $('#sino'); const ponto = $('#sino-ponto'); const dica = $('#sino-dica');
  estado.aviso = aviso && aviso.indicador ? aviso : null;
  const temNovidade = !!estado.aviso || central.naoLidas > 0;
  ponto.hidden = !temNovidade; sino.classList.toggle('novo', temNovidade);
  sino.setAttribute('aria-label', estado.aviso ? 'Atualizações do Prumo QA: versão ' + estado.aviso.versao + ' disponível'
    : central.naoLidas > 0 ? tr('Notificações: {n} não lidas', { n: central.naoLidas }) : tr('Notificações'));
  const itens = estado.aviso ? resumoNotas(estado.aviso.notas) : [];
  // A caixa pendurada no sino conta a mesma coisa que o sino: nada de número parado em texto velho.
  const contagem = $('#not-contagem');
  if (contagem) contagem.textContent = central.naoLidas ? tr('{n} não lidas', { n: central.naoLidas }) : tr('Tudo lido');
  const marcar = $('#notificacoes-marcar-todas');
  if (marcar) marcar.disabled = !central.naoLidas;
  const remover = $('#notificacoes-remover-todas');
  if (remover) remover.disabled = !central.itens.length;
  dica.replaceChildren(...(estado.aviso
    ? [h('p', {}, h('strong', {}, 'Versão ' + estado.aviso.versao + ' disponível')), itens.length ? h('ul', {}, itens.map((i) => h('li', {}, i))) : null,
       h('p', { class: 'suave' }, 'Clique para ver as notas completas (correções, segurança e compatibilidade). Nada é baixado nem instalado automaticamente.')]
    : [h('p', {}, central.naoLidas > 0 ? tr('Notificações: {n} não lidas', { n: central.naoLidas }) : tr('Nenhuma notificação por aqui.')),
       h('p', { class: 'suave' }, 'Clique para abrir as notificações. Botão direito abre as configurações.')]));
}
async function atualizarSino() { const r = await chamar(api.preferencias); if (r) { estado.prefs = r.preferencias; desenharSino(r.aviso); } return r; }
function ligarSino() {
  const sino = $('#sino'); const dica = $('#sino-dica'); let preso = false;
  const mostrarDica = () => { dica.hidden = false; }; const esconder = () => { if (!preso) dica.hidden = true; };
  sino.addEventListener('mouseenter', mostrarDica); sino.addEventListener('mouseleave', esconder); sino.addEventListener('focus', mostrarDica); sino.addEventListener('blur', esconder);
  sino.addEventListener('keydown', (e) => { if (e.key === 'Escape') { preso = false; dica.hidden = true; } });
  sino.addEventListener('click', async () => {
    dica.hidden = true;
    // Versão nova tem prioridade: o clique continua levando ao caminho de conferir e instalar.
    if (estado.aviso) { await chamar(() => api.marcarVisualizada(estado.aviso.versao)); await atualizarSino(); estado.ajudaAlvo = 'atualizacoes'; mostrar('ajuda'); return; }
    // Clicar de novo no sino fecha a caixa, como em qualquer painel ancorado.
    if (central.caixa && !central.caixa.hidden) { fecharCaixaDoSino(); return; }
    abrirCentralNotificacoes('lista');
  });
  sino.addEventListener('contextmenu', (e) => { e.preventDefault(); dica.hidden = true; fecharCaixaDoSino(); abrirCentralNotificacoes('config'); });
}
/** Aplica o resultado de uma verificação: atualiza o sino e toca o som no máximo uma vez por versão (decidido e gravado pelo núcleo). */
async function aplicarNotificacao(r) {
  if (!r || !r.notificacao) return; const n = r.notificacao;
  await atualizarSino(); if (n.tocarSom) tocarSom();
}

// ---------------- Central de notificações desta conta ----------------
const central = { itens: [], naoLidas: 0, visto: carregarVistas(), consulta: null, filtro: 'todas', caixa: null };
const CHAVE_VISTAS = 'prumo.notificacoes.vistas';
function carregarVistas() { try { return new Set(JSON.parse(localStorage.getItem(CHAVE_VISTAS) || '[]')); } catch { return new Set(); } }
function guardarVistas() {
  try { localStorage.setItem(CHAVE_VISTAS, JSON.stringify([...central.visto].slice(-400))); } catch { /* sem armazenamento: só esta sessão */ }
}
const horaDaNotificacao = (iso) => { try { return new Date(iso).toLocaleString(PrumoI18n.idioma === 'en' ? 'en-GB' : 'pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const GRUPOS_DO_TEMPO = ['Hoje', 'Ontem', 'Mais antigas'];
/** O dia faz parte da leitura: "há 3 horas" e "ontem às 9h" são perguntas diferentes para quem tria. */
function grupoDoTempo(iso) {
  const quando = new Date(iso);
  if (Number.isNaN(quando.getTime())) return GRUPOS_DO_TEMPO[2];
  const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((meiaNoite(new Date()) - meiaNoite(quando)) / 86400000);
  return dias <= 0 ? GRUPOS_DO_TEMPO[0] : dias === 1 ? GRUPOS_DO_TEMPO[1] : GRUPOS_DO_TEMPO[2];
}
function brasao(categoria) {
  return h('span', { class: 'not-brasao', 'data-categoria': categoria || 'suporte', 'aria-hidden': 'true' }, DS.icone(GLIFO_DA_CATEGORIA[categoria] || 'info'));
}
function linhaNotificacao(e) {
  // Linha de agendamento com registro técnico: o nome da rotina fica em destaque e o código vira a frase curta.
  // A lista é uma linha só (texto com reticências), então o que fazer continua no aviso e na rotina.
  const frase = falaDaNotificacao(e);
  return h('button', {
    type: 'button', class: 'not-item', 'data-lida': e.lida ? 'sim' : 'nao', 'data-categoria': e.categoria,
    id: 'notificacao-' + e.id, onclick: () => { void abrirDestinoNotificacao(e); }
  },
    brasao(e.categoria),
    h('span', { class: 'not-item-corpo' },
      h('strong', {}, e.titulo),
      (frase ? frase.titulo : e.detalhe) ? h('span', { class: 'not-item-detalhe' }, frase ? frase.titulo : e.detalhe) : null,
      h('small', { class: 'not-item-meta' }, (ROTULO_DA_CATEGORIA[e.categoria] || e.categoria) + ' · ' + horaDaNotificacao(e.at))));
}
function preencherListaNotificacoes(caixa) {
  if (!caixa) return;
  const visiveis = (central.filtro === 'nao-lidas' ? central.itens.filter((i) => !i.lida) : central.itens).slice(0, 60);
  if (!visiveis.length) {
    caixa.replaceChildren(DS.estadoTela('vazio', tr('Nenhuma notificação por aqui.'),
      central.filtro === 'nao-lidas' && central.itens.length ? tr('Tudo o que chegou já foi lido.') : tr('Marque o que deseja receber em Configurações. Só novos eventos das categorias escolhidas aparecem aqui.')));
    return;
  }
  const nodos = [];
  for (const grupo of GRUPOS_DO_TEMPO) {
    const doDia = visiveis.filter((i) => grupoDoTempo(i.at) === grupo);
    if (!doDia.length) continue;
    nodos.push(h('p', { class: 'not-grupo', 'data-grupo': grupo }, tr(grupo)), h('div', { class: 'not-grupo-itens' }, ...doDia.map(linhaNotificacao)));
  }
  caixa.replaceChildren(...nodos);
}
/** Consulta as notificações deste computador; só avisa e toca o que a pessoa ainda não viu. */
async function consultarNotificacoes() {
  if (!window.PrumoConta?.sessao()?.usuario) return null;
  const r = await chamarSemAviso(() => api.notificacoes()); if (!r) return null;
  central.itens = r.itens || []; central.naoLidas = r.naoLidas || 0;
  const novas = central.itens.filter((i) => !central.visto.has(i.id));
  if (novas.length) {
    novas.forEach((i) => central.visto.add(i.id)); guardarVistas();
    const prefs = estado.prefs || {};
    // Uma falha de agendamento chega duas vezes (ponte do worker e central). Quem fala dela é a ponte, com a frase
    // inteira e o que fazer; aqui a notificação só conta, para o mesmo erro não pipocar duas vezes na tela.
    const fala = novas.length === 1 ? falaDaNotificacao(novas[0]) : null;
    if (!prefs.silenciar && !fala) avisar(novas.length > 1 ? tr('{n} novas notificações', { n: novas.length }) : novas[0].titulo + (novas[0].detalhe ? '. ' + novas[0].detalhe : ''));
    if (prefs.som !== false && !prefs.silenciar) tocarSom();
  }
  // O sino acompanha a contagem mesmo sem novidade: desmarcar uma categoria muda quantas pendentes existem.
  desenharSino(estado.aviso);
  preencherListaNotificacoes(document.querySelector('#lista-notificacoes'));
  return r;
}
async function marcarNotificacoes(ids) {
  const r = await chamarSemAviso(() => api.lerNotificacoes(ids)); if (!r) return;
  central.itens = r.itens || central.itens; central.naoLidas = r.naoLidas || 0;
  desenharSino(estado.aviso); preencherListaNotificacoes(document.querySelector('#lista-notificacoes'));
}
async function removerNotificacoes() {
  const r = await chamar(() => api.removerNotificacoes()); if (!r || r.canceled) return;
  central.itens = r.itens || []; central.naoLidas = r.naoLidas || 0;
  central.visto = new Set(); guardarVistas();
  desenharSino(estado.aviso); preencherListaNotificacoes(document.querySelector('#lista-notificacoes'));
  avisar(tr('Notificações removidas.'));
}
/** Clique na notificação: seleciona o projeto, marca como lida, fecha a caixa e abre a tela do assunto. */
async function abrirDestinoNotificacao(e) {
  await marcarNotificacoes([e.id]);
  if (e.espacoId) {
    const espacos = (await chamar(() => api.espacos())) || [];
    const escolhido = espacos.find((e2) => e2.id === e.espacoId);
    if (!escolhido) { avisar(tr('O projeto desta notificação não está mais disponível.'), true); return; }
    if (estado.espaco?.id !== escolhido.id) {
      estado.espaco = escolhido; estado.projetoSelecionadoId = escolhido.id; estado.root = escolhido.raizContextos; estado.jobId = undefined;
      if (typeof salvarRaiz === 'function') salvarRaiz();
    }
  }
  fecharCaixaDoSino();
  await mostrar(e.destino);
}
/** Cartões de escolha do som: o desenho de barras é a própria sequência de notas, então cada opção se distingue antes de ouvir. */
function cartaoDeSom(id, som, escolhido, aoEscolher) {
  return h('button', { type: 'button', class: 'not-som', id: 'notificacao-som-' + id, 'aria-pressed': String(id === escolhido), 'data-familia': som.familia, onclick: () => aoEscolher(id) },
    som.notas.length ? h('span', { class: 'not-bars', 'aria-hidden': 'true' }, ...barrasDoSom(som).map((a) => h('i', { 'data-alto': String(a) }))) : h('span', { class: 'not-bars', 'aria-hidden': 'true' }, DS.icone('pessoa')),
    h('span', { class: 'not-som-nome' }, tr(som.nome)));
}
function animarCartaoDoSom(id) {
  const no = document.querySelector('#notificacao-som-' + id); if (!no) return;
  const som = SONS[id]; const dur = ((som.notas.at(-1)?.[1] ?? 0) + (som.env?.decade ?? 0.14)) * 1000 + 150;
  no.classList.add('tocando'); setTimeout(() => no.classList.remove('tocando'), dur);
}
function montarAjustesDaCaixa() {
  const prefs = estado.prefs || {}; const config = prefs.notificacoes || { categorias: {}, som: 'classico', volume: 40 };
  const cartoes = CATEGORIAS.map(([id, rotulo, , tela]) => {
    const entrada = h('input', { type: 'checkbox', id: 'notificar-' + id, checked: !!config.categorias?.[id] });
    const permitido = !window.PrumoConta || window.PrumoConta.pode(tela);
    if (!permitido) entrada.disabled = true;
    const espera = central.itens.filter((i) => i.categoria === id && !i.lida).length;
    return h('label', { class: 'not-opcao', 'data-categoria': id, 'data-sem-acesso': permitido ? null : '' },
      brasao(id),
      h('span', { class: 'not-opcao-corpo' }, h('b', {}, tr(rotulo)),
        h('small', { class: 'suave' }, !permitido ? tr('Sem acesso') : espera === 1 ? tr('1 não lida') : espera ? tr('{n} não lidas', { n: espera }) : tr('Nada esperando.'))),
      entrada);
  });
  let escolha = SONS[config.som] ? config.som : 'classico';
  const pintarSelecao = () => { for (const id of Object.keys(SONS)) document.querySelector('#notificacao-som-' + id)?.setAttribute('aria-pressed', String(id === escolha)); };
  const escolher = (id) => { escolha = id; pintarSelecao(); };
  const grupos = FAMILIAS_DOS_SONS.map(([familia, rotulo]) => h('div', { class: 'not-som-grupo', 'data-familia': familia },
    h('p', { class: 'not-som-rotulo' }, tr(rotulo)),
    h('div', { class: 'not-som-lista' }, ...Object.entries(SONS).filter(([, s]) => s.familia === familia).map(([id, s]) => cartaoDeSom(id, s, escolha, escolher)))));
  const somLigado = h('input', { type: 'checkbox', id: 'notificacao-som-ligado', checked: prefs.som !== false });
  const silenciar = h('input', { type: 'checkbox', id: 'notificacao-silenciar', checked: !!prefs.silenciar });
  const valor = h('span', { class: 'not-volume-valor', id: 'notificacao-volume-valor' }, String(config.volume ?? 40));
  const volume = h('input', { type: 'range', id: 'notificacao-volume', min: '0', max: '100', step: '5', value: String(config.volume ?? 40), oninput: () => { valor.textContent = volume.value; } });
  const previa = h('button', { type: 'button', class: 'not-previa', id: 'notificacao-previa', 'aria-label': tr('Ouvir prévia'), title: tr('Ouvir prévia'), onclick: () => {
    const ok = tocarSom(escolha, Number(volume.value));
    if (ok && SONS[escolha]?.notas.length) animarCartaoDoSom(escolha);
    avisar(ok ? tr('Prévia reproduzida. Ajuste o volume se necessário.') : tr('Som indisponível ou volume zero. Para voz, é necessária uma voz local do sistema.'), !ok);
  } }, DS.icone('play'));
  const salvar = h('button', { type: 'button', class: 'acao primario', id: 'notificacoes-salvar', onclick: async () => {
    const categorias = Object.fromEntries(CATEGORIAS.map(([id]) => [id, !!document.querySelector('#notificar-' + id)?.checked]));
    const r = await chamar(() => api.salvarPreferencias({
      som: !!somLigado.checked, silenciar: !!silenciar.checked,
      notificacoes: { categorias, som: escolha, volume: Number(volume.value) }
    }));
    if (!r) return;
    await atualizarSino(); await consultarNotificacoes();
    avisar(tr('Configurações de notificações salvas.'));
  } }, tr('Salvar configurações'));
  return [
    h('div', { class: 'not-scroll', id: 'not-scroll-config' },
      h('section', { class: 'not-bloco' }, h('p', { class: 'not-bloco-titulo' }, tr('O que notificar')), h('div', { class: 'not-grade' }, ...cartoes)),
      h('section', { class: 'not-bloco' },
        h('p', { class: 'not-bloco-titulo' }, tr('Som da notificação')),
        h('label', { class: 'not-ligado' }, somLigado, h('span', {}, tr('Reproduzir som nas notificações'))),
        h('label', { class: 'not-ligado' }, silenciar, h('span', {}, tr('Não interromper: guardar no histórico, sem som nem aviso na tela'))),
        ...grupos,
        h('div', { class: 'not-volume' }, volume, valor, previa),
        h('p', { class: 'not-nota' }, tr('Sons originais de fantasia e arcade. A voz usa uma voz local do sistema, sem imitar personagens.')),
        h('p', { class: 'not-nota' }, tr('Só eventos observados pelo Prumo, com o aplicativo aberto.')))),
    h('footer', { class: 'not-rodape' }, salvar)
  ];
}
/** A caixa pendurada no sino: lista e ajustes são duas vistas do mesmo painel, com um único jeito de fechar. */
let vistasDaCaixa = null;
function montarCaixaDoSino() {
  const marcarTodas = h('button', { type: 'button', class: 'acao compacto', id: 'notificacoes-marcar-todas', onclick: async () => {
    await marcarNotificacoes(central.itens.filter((i) => !i.lida).map((i) => i.id).slice(0, 200));
  } }, tr('Marcar todas como lidas'));
  const removerTodas = h('button', { type: 'button', class: 'acao compacto perigo', id: 'notificacoes-remover-todas', 'aria-label': tr('Remover todas'), title: tr('Remover todas'), onclick: async () => {
    await removerNotificacoes();
  } }, DS.icone('lixeira'));
  const lista = h('div', { class: 'not-lista', id: 'lista-notificacoes' });
  const filtros = h('div', { class: 'not-filtros', role: 'group', 'aria-label': tr('Filtrar') },
    h('button', { type: 'button', class: 'not-filtro', id: 'not-filtro-todas', 'aria-pressed': 'true', onclick: () => filtrarCaixa('todas') }, tr('Todas')),
    h('button', { type: 'button', class: 'not-filtro', id: 'not-filtro-nao-lidas', 'aria-pressed': 'false', onclick: () => filtrarCaixa('nao-lidas') }, tr('Não lidas')));
  const vistaLista = h('div', { class: 'not-view', 'data-view': 'lista' }, filtros, lista,
    h('footer', { class: 'not-rodape' }, marcarTodas, removerTodas,
      h('button', { type: 'button', class: 'not-link', id: 'notificacoes-ajustes', onclick: () => trocarVistaDaCaixa('config') }, tr('Ajustes'))));
  const vistaConfig = h('div', { class: 'not-view', 'data-view': 'config', hidden: true }, ...montarAjustesDaCaixa());
  vistasDaCaixa = { lista: vistaLista, config: vistaConfig };
  return h('section', { class: 'not-caixa', 'data-view': 'lista', role: 'dialog', 'aria-label': tr('Notificações'), tabindex: '-1', hidden: true },
    h('header', { class: 'not-cab' },
      h('button', { type: 'button', class: 'not-voltar', id: 'not-voltar', hidden: true, 'aria-label': tr('Voltar para as notificações'), onclick: () => trocarVistaDaCaixa('lista') }, DS.icone('seta')),
      h('h2', { id: 'not-titulo' }, tr('Notificações')),
      h('span', { class: 'not-contagem', id: 'not-contagem' }),
      h('button', { type: 'button', class: 'not-fechar', id: 'not-fechar', 'aria-label': tr('Fechar'), onclick: () => fecharCaixaDoSino() }, DS.icone('fechar'))),
    vistaLista, vistaConfig);
}
function trocarVistaDaCaixa(vista) {
  if (!vistasDaCaixa || !central.caixa) return;
  for (const chave of Object.keys(vistasDaCaixa)) vistasDaCaixa[chave].hidden = chave !== vista;
  central.caixa.setAttribute('data-view', vista);
  $('#not-titulo').textContent = vista === 'config' ? tr('Ajustes de notificação') : tr('Notificações');
  $('#not-voltar').hidden = vista !== 'config';
  $('#not-contagem').hidden = vista === 'config';
}
function filtrarCaixa(filtro) {
  central.filtro = filtro;
  for (const id of ['not-filtro-todas', 'not-filtro-nao-lidas']) { const no = $('#' + id); if (no) no.setAttribute('aria-pressed', String(id === 'not-filtro-' + filtro)); }
  preencherListaNotificacoes($('#lista-notificacoes'));
}
function abrirCaixaDoSino() {
  if (!central.caixa) { central.caixa = montarCaixaDoSino(); $('#sino').parentElement.append(central.caixa); }
  central.caixa.hidden = false;
  $('#sino-dica').hidden = true;
  document.addEventListener('click', fecharAoClicarFora, true);
  document.addEventListener('keydown', fecharComEscape, true);
  filtrarCaixa(central.filtro);
  central.caixa.focus();
  void consultarNotificacoes();
}
function fecharCaixaDoSino() {
  if (!central.caixa || central.caixa.hidden) return;
  central.caixa.hidden = true;
  document.removeEventListener('click', fecharAoClicarFora, true);
  document.removeEventListener('keydown', fecharComEscape, true);
}
function fecharComEscape(e) { if (e.key !== 'Escape') return; fecharCaixaDoSino(); $('#sino')?.focus?.(); }
function fecharAoClicarFora(e) {
  if (central.caixa?.hidden) return;
  if (central.caixa.contains(e.target) || $('#sino').contains(e.target)) return;
  fecharCaixaDoSino();
}
/** Sino: "lista" mostra as notificações; "config" abre a mesma caixa já na vista de ajustes. */
function abrirCentralNotificacoes(aba = 'lista') {
  abrirCaixaDoSino();
  trocarVistaDaCaixa(aba === 'config' ? 'config' : 'lista');
}
async function iniciarNotificacoes() {
  // 2.10.1: a consulta automática (ao abrir e a cada 6 horas) é feita pelo processo principal e chega como evento;
  // aqui só se desenha o aviso já conhecido, que funciona offline.
  await atualizarSino(); ligarSino();
  await consultarNotificacoes();
  if (!central.consulta) central.consulta = setInterval(() => { void consultarNotificacoes(); }, 3000);
}
