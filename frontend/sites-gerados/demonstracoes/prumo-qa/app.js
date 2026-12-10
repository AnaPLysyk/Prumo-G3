'use strict';
// Camada de apresentação. Não calcula métricas nem classifica resultados: só exibe o que o núcleo devolve.
// Todo texto entra no DOM por textContent (nunca innerHTML).
const api = window.prumo;
const $ = (s) => document.querySelector(s);

// Segurança: protege campos críticos do estado contra mutações não autorizadas.
const _estadoBase = { aba: 'inicio', root: null, projetoSelecionadoId: null, timer: null, jobId: undefined, ajudaAlvo: null, aviso: null, prefs: null };
const _camposCriticos = ['usuario', 'root', 'espaco', 'projetoSelecionadoId'];
const _logSeguranca = [];
const estado = new Proxy(_estadoBase, {
  set(alvo, prop, valor) {
    if (_camposCriticos.includes(prop) && alvo[prop] !== undefined && valor !== alvo[prop]) {
      const stack = new Error().stack || '';
      const fonteOk = /app\.js|conta\.js|autenticacao\.js|projetos\.js|runtime/.test(stack);
      if (!fonteOk) {
        console.warn(`[SEGURANÇA] Bloqueada alteração não autorizada de '${prop}'`);
        _logSeguranca.push({ t: Date.now(), prop, de: alvo[prop], para: valor, ok: false });
        if (_logSeguranca.length > 100) _logSeguranca.shift();
        return true;
      }
      _logSeguranca.push({ t: Date.now(), prop, de: alvo[prop], para: valor, ok: true });
      if (_logSeguranca.length > 100) _logSeguranca.shift();
    }
    alvo[prop] = valor;
    return true;
  }
});
window._logSeguranca = _logSeguranca;

// No DOM, append(null) escreve o texto "null". Nas telas, null/undefined/false sempre significam "nada a mostrar".
for (const P of [Element.prototype, DocumentFragment.prototype]) for (const m of ['append', 'prepend', 'replaceChildren']) { const original = P[m]; P[m] = function (...nos) { return original.apply(this, nos.filter((n) => n != null && n !== false)); }; }
function h(tag, attrs, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) el.append(f.nodeType ? f : document.createTextNode(String(f)));
  return el;
}
const rotulosSelo = { VALIDO: 'VÁLIDO', NAO_CONFIGURADO: 'NÃO CONFIGURADO', NAO_APLICAVEL: 'NÃO APLICÁVEL', ERRO_INFRA: 'ERRO DE INFRAESTRUTURA', EXECUTANDO: 'EXECUTANDO', INDISPONIVEL: 'CONSULTA NÃO CONCLUÍDA', LIMITE_DE_TAXA: 'LIMITE DE CONSULTAS', RESPOSTA_INVALIDA: 'RESPOSTA INVÁLIDA', SEM_RELEASE: 'SEM RELEASE', ATUALIZADO: 'ATUALIZADO', ATUALIZACAO_DISPONIVEL: 'ATUALIZAÇÃO DISPONÍVEL' };
const selo = (s) => h('span', { class: 'estado ' + s }, rotulosSelo[s] || s.replaceAll('_', ' '));
const hora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');
const ms = (n) => (n === null || n === undefined ? 'indisponível' : Math.round(n * 10) / 10 + ' ms');
// Nome, título ou código que não deve ser traduzido para o inglês.
const semTraducao = (texto) => h('span', { 'data-i18n-ignore': '' }, texto);
// Texto sem acentos e em minúsculas, para comparar buscas.
const paraBusca = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Duração de uma execução (Testes › Runs e histórico das rotinas em Agendamentos).
const duracaoDaExecucao = (n) => (n === null || n === undefined ? '—' : n < 1000 ? n + ' ms' : Math.round(n / 100) / 10 + ' s');
// Estado da tela que sobrevive à troca de aba (aba interna, filtros), por tela e projeto.
const memoriaDaTela = (tela, id) => ((estado.ds ||= {})[tela + ':' + id] ||= {});

/**
 * 2.11: o aviso aparece embaixo, centralizado na área de conteúdo, e some sozinho (4 s; erro fica até ser fechado; clique fecha antes).
 * Não cobre nada fixo: desvia do robô e do painel do chat, reserva espaço no fim da página e, com um modal aberto,
 * entra no fim do próprio modal (no fluxo, empurrando o conteúdo) em vez de flutuar por cima dele.
 */
function avisar(msg, erro) {
  const el = $('#aviso'); clearTimeout(avisar.t); delete el.dataset.contas;
  // Erro interrompe a leitura (role=alert) e continua na tela: quem não viu na hora ainda consegue ler e fechar.
  el.setAttribute('role', erro ? 'alert' : 'status');
  el.setAttribute('aria-live', erro ? 'assertive' : 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.className = erro ? 'erro' : ''; el.onclick = () => esconderAviso(el);
  el.hidden = false;
  // Aviso de falha é desenhado em três partes: o que aconteceu em destaque, o que a pessoa faz e o nome da rotina.
  // Os textos já chegam traduzidos de falaDaFalha; o código técnico do evento fica no histórico da rotina, não aqui.
  if (msg && typeof msg === 'object') {
    el.classList.add('aviso-falha');
    el.replaceChildren(DS.icone('alerta'), h('span', { class: 'aviso-corpo' },
      h('strong', {}, msg.titulo), h('span', { class: 'aviso-texto' }, msg.texto), msg.nome ? h('small', { class: 'aviso-rotina' }, msg.nome) : null));
  } else el.textContent = msg;
  posicionarAviso(el);
  if (!erro) avisar.t = setTimeout(() => esconderAviso(el), 4000);
}
function esconderAviso(el) {
  clearTimeout(avisar.t); el.hidden = true; el.textContent = ''; document.body.classList.remove('com-aviso');
  if (el.parentElement !== document.body) document.body.append(el);
}
// O aviso só fechava com clique: teclado alcança ele aqui e fecha com Enter, Espaço ou Esc.
const avisoDaJanela = $('#aviso');
avisoDaJanela.tabIndex = 0;
avisoDaJanela.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); esconderAviso(avisoDaJanela); } });
function posicionarAviso(el) {
  const visivel = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
  const modal = [...document.querySelectorAll('dialog[open]')].pop();
  // Com um <dialog> aberto (camada nativa "top layer"), um filho do body nunca aparece por cima
  // dele, então o aviso precisa morar dentro do diálogo — mas continua flutuando (position: fixed),
  // nunca entra no fluxo do conteúdo: não empurra nada, não abre vão, não vira parte de formulário.
  // Embaixo e centralizado na tela inteira do Prumo (não no cartão nem em qualquer outra área):
  // o próprio CSS de #aviso já faz isso (position: fixed; left: 50%), então só remove estilo preso.
  if (modal) { if (el.parentElement !== modal) modal.append(el); el.removeAttribute('style'); el.style.bottom = '4px'; document.body.classList.remove('com-aviso'); return; }
  if (el.parentElement !== document.body) document.body.append(el);
  const area = $('#conteudo').getBoundingClientRect(); const esquerda = Math.max(area.left, 0); let direita = Math.min(area.right, innerWidth);
  const painel = document.querySelector('.v36f-painel'); if (visivel(painel)) direita = Math.min(direita, painel.getBoundingClientRect().left - 12);
  const centro = (esquerda + direita) / 2; let largura = Math.min(520, direita - esquerda - 24); let baixo = 16;
  const robo = document.querySelector('.v36f-botao');
  if (visivel(robo)) {
    const r = robo.getBoundingClientRect(); const livre = 2 * (r.left - 12 - centro);
    if (livre >= 220) largura = Math.min(largura, livre); else baixo = Math.max(baixo, innerHeight - r.top + 8);
  }
  Object.assign(el.style, { left: Math.round(centro) + 'px', bottom: Math.round(baixo) + 'px', maxWidth: Math.max(200, Math.floor(largura)) + 'px' });
  document.body.style.setProperty('--aviso-reserva', Math.ceil(el.getBoundingClientRect().height + baixo + 16) + 'px'); document.body.classList.add('com-aviso');
}
/** Chamada ao núcleo; erros viram aviso, nunca exceção solta. Sessão encerrada abre a tela de entrada em vez de repetir avisos. */
async function chamar(fn) {
  const r = await fn();
  if (!r.ok) {
    if (window.PrumoConta?.tratarErro(r.error)) return null;
    if (/IDENTITY_SERVICE_UNAVAILABLE/.test(String(r.error || ''))) { avisarContasIndisponivel(); return null; }
    avisar(textoErro(r.error), true); return null;
  }
  return r.data;
}
/**
 * Serviço de contas fora do ar: o bloqueio continua (a sessão só vale depois de confirmada), mas a pessoa vê UM aviso claro em vez de um erro por tela.
 * Nada é guardado: a cada 5 s uma consulta de verdade passa pela confirmação da sessão (a falha nunca fica em cache no processo principal) e,
 * só quando ela responde, o aviso some e a tela é refeita com dados novos. Uma tela com alterações pendentes não é recarregada.
 */
let esperandoContas = false;
function avisarContasIndisponivel() {
  const aviso = $('#aviso');
  avisar(tr('O serviço de contas do Prumo não respondeu. Por segurança, as telas ficam pausadas até ele voltar. O Prumo tenta de novo sozinho a cada 5 segundos.') + ' (código IDENTITY_SERVICE_UNAVAILABLE)', true);
  aviso.dataset.contas = '1';
  if (esperandoContas) return;
  esperandoContas = true;
  const conferir = async () => {
    let r = null;
    try { r = await api.notificacoes(); } catch { /* sem resposta: continua esperando */ }
    if (r && !r.ok && /IDENTITY_SERVICE_UNAVAILABLE/.test(String(r.error || ''))) { setTimeout(conferir, 5000); return; }
    esperandoContas = false;
    if (aviso.dataset.contas) { delete aviso.dataset.contas; esconderAviso(aviso); }
    if (r && !r.ok) { window.PrumoConta?.tratarErro(r.error); return; }
    avisar(tr('O serviço de contas voltou.'));
    // A promessa da linha 114 vale para as duas guardas: PrumoGuardaDeSaida (a tela que devolve uma função) e a
    // superfície de edição declarada (data-edicao-em-curso, o editor visual de fluxo). Sem a segunda, o retorno do
    // serviço de contas refazia a aba ~5 s depois de a pessoa trocar o idioma e deitava o rascunho fora do mesmo jeito.
    if (!window.PrumoGuardaDeSaida && !superficieDeEdicao() && estado.aba) void mostrar(estado.aba);
  };
  setTimeout(conferir, 5000);
}
/** Como chamar(), mas sem aviso: qualquer falha vira null (para painéis que mostram o próprio estado vazio). */
/** Diz ao aplicativo qual projeto está em exibição (só quando muda): a ponte MCP barra agentes conectados a outro projeto. */
let ultimoProjetoInformado;
function informarProjetoAtivo(id) {
  if (id === ultimoProjetoInformado || typeof api.projetoAtivo !== 'function') return;
  ultimoProjetoInformado = id;
  chamarSemAviso(() => api.projetoAtivo(id));
}
async function chamarSemAviso(fn) { try { const r = await fn(); return r && r.ok ? r.data : null; } catch { return null; } }
/** 2.10.2: explicação primeiro, código técnico só como detalhe no fim ("CODIGO: texto" → "Texto (código CODIGO)"). */
const TEXTO_DO_CODIGO = {
  SERVICE_NOT_FOUND: 'O serviço não achou o que foi pedido. Confira o projeto ou o repositório ligado.',
  SERVICE_PERMISSION: 'A conta conectada não tem permissão para isso.',
  CREDENTIAL_INVALID_OR_EXPIRED: 'O token não vale mais. Conecte de novo em Projetos.',
  CREDENTIAL_UNAVAILABLE: 'Não há conexão ativa para este serviço. Conecte em Projetos.',
  SERVICE_RATE_LIMIT: 'O serviço pediu uma pausa. Tente de novo em alguns minutos.',
  SERVICE_TIMEOUT: 'O serviço demorou demais para responder.',
  SERVICE_UNAVAILABLE: 'O serviço está fora do ar agora.',
  IA_API_AUTH_FAILED: 'O provedor recusou a chave. Use uma chave de API criada na plataforma do provedor (não o login da assinatura nem o token da CLI) e confira se a conta tem crédito. Nada foi salvo.',
  IA_API_UNAVAILABLE: 'Não consegui falar com o provedor agora. Confira a internet e tente de novo. Nada foi salvo.',
  IA_API_RATE_LIMIT: 'O provedor pediu uma pausa. Tente de novo em alguns minutos. Nada foi salvo.',
  IA_API_KEY_INVALID: 'A chave tem formato inválido (espaço, quebra de linha ou tamanho). Cole só a chave, sem aspas.',
  CREDENTIAL_PROTECTION_UNAVAILABLE: 'O cofre do sistema não está disponível neste computador, então a chave não pode ser guardada.',
  LOCAL_CASE_LIMIT: 'O Prumo guarda até 5.000 cenários por projeto. Remova algum para criar outro.',
  LOCAL_SUITE_LIMIT: 'O Prumo guarda até 500 suítes. Remova alguma para criar outra.',
  LOCAL_CASE_NOT_FOUND: 'Este cenário não existe mais (talvez já tenha sido removido).',
  MANUAL_DISABLED: 'O módulo Manual/Prumo está desligado neste projeto. Ligue em Projetos para escrever cenários.',
  // IDE e terminal: o texto vem antes do código.
  IDE_ARQUIVO_ALTERADO: 'O arquivo mudou fora do Prumo depois de aberto. Feche a aba e abra de novo antes de salvar, para não apagar a mudança.',
  IDE_ARQUIVO_EXISTENTE: 'Já existe um arquivo com esse nome. Abra-o pelo explorador para editar.',
  IDE_CAMINHO_INVALIDO: 'Esse caminho não vale: use um caminho dentro da pasta do projeto, sem "..", sem pastas internas do Git e sem arquivos de credenciais.',
  IDE_SEGREDO_PROTEGIDO: 'O arquivo parece ter um segredo e o Prumo não o edita. Mexa nele em outro editor.',
  IDE_CONTEUDO_INVALIDO: 'O conteúdo é grande demais (limite de 300 KB) ou não é texto.',
  IDE_SEM_REPOSITORIO: 'Este projeto não tem pasta local. Vincule uma pasta ou traga o repositório do GitHub.',
  IDE_ATALHO_RECUSADO: 'O caminho passa por um atalho (link simbólico), que o Prumo não segue por segurança.',
  IDE_FORA_DO_REPOSITORIO: 'Esse caminho sai da pasta do projeto, então foi recusado.',
  TERMINAL_COMANDO_VAZIO: 'Digite um comando.',
  TERMINAL_COMANDO_LONGO: 'O comando passa de 1.000 caracteres.',
  TERMINAL_COMANDO_INVALIDO: 'O comando precisa ser de uma linha só, sem caracteres de controle.',
  TERMINAL_COMANDO_DESCONHECIDO: 'Esse comando já saiu da memória do Prumo, que guarda a saída por 10 minutos.',
  CODE_SCOPE_CHANGED: 'O projeto ou a pasta mudou enquanto você confirmava. Faça de novo.',
  CODE_BUSY: 'Já há uma operação de código neste projeto. Espere terminar.',
  IDENTITY_SERVICE_UNAVAILABLE: 'O serviço de contas do Prumo não respondeu. Confira a internet e tente de novo em instantes.',
  SESSION_CHANGED: 'A sessão mudou enquanto você fazia isso. Entre de novo e repita.',
  INTEGRATION_RATE_LIMIT: 'Muitas tentativas seguidas. Espere um pouco e tente de novo.',
  INTEGRATION_INVALID: 'O serviço recusou o pedido. Confira os dados e tente de novo.',
  INTEGRATION_NOT_CONFIGURED: 'Esta conexão ainda não está configurada no serviço do Prumo.',
  HEALTH_UNAVAILABLE: 'Não consegui verificar o estado do serviço de contas agora.',
  LOGIN_METHOD_DISABLED: 'Esse jeito de entrar por código não está disponível. Use e-mail e senha.',
  IMAGE_URL_INVALID: 'O link da imagem não é válido.',
  IMAGE_URL_BLOCKED: 'Este link de imagem não é permitido.',
  IMAGE_URL_UNAVAILABLE: 'Não consegui baixar a imagem deste link.',
  IMAGE_URL_UNSUPPORTED: 'Esse tipo de arquivo não é aceito como imagem.',
  IMAGE_URL_TOO_LARGE: 'A imagem é grande demais.',
  EMAIL_ADDRESS_INVALID: 'O endereço de e-mail não é válido.',
  PERMISSION_DENIED: 'O seu papel não permite esta ação.',
  ACCOUNT_NOT_FOUND: 'Essa conta não existe mais.',
  LAST_ADMIN: 'Precisa sobrar pelo menos uma pessoa Admin.',
  ROLE_NOT_FOUND: 'Esse papel não existe mais.',
  ACCOUNT_STATE_INVALID: 'A conta não está num estado que permita isso.',
  SELF_DISABLE: 'Você não pode desativar a própria conta.',
  SELF_DEMOTE: 'Você não pode tirar o próprio acesso de Admin.',
  USE_MY_ACCOUNT: 'Para mexer na sua própria conta, use as configurações da conta.',
  SELF_DELETE: 'Você não pode excluir a própria conta por aqui.',
  ACCOUNT_ACTIVE: 'A conta está ativa. Desative antes de continuar.',
  ROLE_NAME_INVALID: 'O nome do papel não é válido.',
  ROLE_NAME_TAKEN: 'Já existe um papel com esse nome.',
  ROLE_FIXED: 'Este papel é fixo e não pode ser alterado.',
  ROLE_IN_USE: 'Há contas usando este papel. Troque o papel delas antes.',
  SIGNUP_ROLE_FORBIDDEN: 'Este papel não pode ser usado no cadastro.',
  AGENT_UNKNOWN: 'Esse agente não existe.',
  AGENT_PROFILE_UNKNOWN: 'Esse perfil de agente não existe.',
  AUTH_VALIDITY_INVALID: 'A validade da autorização não é válida.',
  AUTH_USES_INVALID: 'O limite de usos da autorização não é válido.',
  HUMAN_APPROVAL_REQUIRED: 'A ação precisa da sua aprovação na janela do Windows e ela não foi dada.',
  AUTH_LIMIT: 'O limite de autorizações guardadas foi atingido (300). Revogue ou espere vencer alguma.',
  SCHEDULE_NOT_FOUND: 'Essa rotina agendada não existe mais.',
  AUTH_NOT_FOUND: 'Essa autorização não existe mais.',
  JOB_NOT_FOUND: 'Essa execução não existe mais.',
  QUEUE_FULL: 'A fila de execuções está cheia (200 pendentes). Espere terminar algumas.',
  QUEUE_ALREADY_ACTIVE: 'Esta rotina já tem uma execução pendente ou em andamento.',
  SCHEDULE_LIMIT: 'O limite de rotinas agendadas foi atingido.',
  SCHEDULE_IN_THE_PAST: 'A data e a hora já passaram. Escolha um horário futuro.',
  SCHEDULE_PROJECT_IMMUTABLE: 'O projeto de uma rotina não pode ser trocado depois de criada.',
  AGENDA_ITEM_NOT_FOUND: 'Esse item da agenda não existe mais.',
  AGENDA_ITEM_LIMIT: 'O limite de itens da agenda foi atingido.',
  WORKER_ALREADY_RUNNING: 'A bandeja de execuções já está rodando.',
  AGENT_DISABLED: 'A Administração desligou este agente.',
  EXTERNAL_AI_DISABLED: 'A Administração desligou o uso de IA externa nesta instalação.',
  JIRA_DESCRIPTION_MISSING: 'Faltou a descrição do ticket do Jira.',
  AGENT_NOT_FOUND: 'Esse agente não existe mais.',
  AGENT_ID_RESERVED: 'Esse identificador é reservado.',
  AGENT_NAME_INVALID: 'O nome do agente não é válido.',
  AGENT_NAME_RESERVED: 'Esse nome é reservado.',
  AGENT_NAME_DUPLICATE: 'Já existe um agente com esse nome.',
  AGENT_LIMIT: 'O limite de agentes pessoais foi atingido.',
  AGENT_SPECIALIZATION_UNKNOWN: 'Essa especialização não existe.',
  AGENT_CAPABILITY_UNKNOWN: 'Essa capacidade não existe.',
  AGENT_POLICY_NOT_ALLOWED: 'Essa política não pode ser definida para este agente.',
  POLICY_BLOCKED: 'A política deste projeto bloqueia esta ação.',
  COLLABORATION_LIMIT: 'O painel de mensagens chegou ao limite (1.000). Apague mensagens antigas do projeto.',
  CHAT_LIMIT: 'O limite de mensagens desta conversa foi atingido.',
  CHAT_NOT_FOUND: 'Essa conversa não existe mais.',
  CHAT_FORBIDDEN: 'Você não pode fazer isso nesta conversa.',
  FORUM_LIMIT: 'O limite de publicações do fórum foi atingido.',
  POST_NOT_FOUND: 'Essa publicação não existe mais.',
  USER_NOT_FOUND: 'Essa pessoa não foi encontrada.',
  NO_VERIFIED_RELEASE: 'Ainda não há uma versão verificada para instalar.',
  UPDATE_BUSY: 'Já há uma atualização em andamento.',
  UPDATE_UNSUPPORTED: 'Este sistema não instala atualizações pelo aplicativo.',
  UPDATE_DEV_MODE: 'No modo de desenvolvimento o aplicativo não se atualiza.',
  UPDATE_DOWNLOAD_FAILED: 'Não foi possível baixar a atualização. Nada foi instalado.',
  UPDATE_CHANGED: 'A atualização mudou depois da consulta. Verifique as atualizações de novo.',
  UPDATE_DESTINATION_FORBIDDEN: 'O destino do download não é permitido.',
  UPDATE_HASH_MISMATCH: 'O arquivo baixado não confere com o SHA-256 informado e foi descartado.',
  UPDATE_HASH_MISSING: 'Esta versão não traz o SHA-256 para conferir o arquivo.',
  LOCAL_DATA_INVALID: 'Um arquivo de dados do Prumo está inválido.',
  LOCAL_DATA_LIMIT: 'Um arquivo de dados do Prumo passou do limite de tamanho.',
  PREFERENCES_UNREADABLE: 'Não consegui ler as suas preferências.',
  USER_SCOPE_INVALID: 'A conta atual não é válida para ler estes dados. Entre de novo.',
  WORKSPACE_NOT_FOUND: 'Esse projeto não existe mais.',
  LINKS_INVALID: 'Os vínculos do projeto estão inválidos. Corrija ou remova o arquivo vinculos.json.',
  CREDENTIAL_INVALID: 'A credencial informada não é válida.',
  EXPORT_FORMAT_INVALID: 'Esse formato de exportação não existe.',
  NO_WORKSPACE: 'Nenhum projeto está aberto.',
  MCP_SESSION_REQUIRED: 'A IA precisa de uma sessão ativa do Prumo.',
  MCP_SESSION_CHANGED: 'A sessão do Prumo mudou. Reconecte a IA.',
  MCP_AUTH_REQUIRED: 'A conexão com a IA precisa de autorização.',
  MCP_UNAUTHORIZED: 'A conexão com a IA não está autorizada.',
  MCP_HTTPS_REQUIRED: 'A conexão remota exige HTTPS.',
  MCP_IDE_HOMOLOG_ONLY: 'Editar pela IDE por MCP só funciona em homologação.',
  MCP_REMOTE_CONTRACT_FORBIDDEN: 'Esta ação não é permitida numa conexão remota.',
  MCP_ARGUMENT_INVALID: 'A IA enviou um pedido com dados inválidos.',
  COMPUTER_DISABLED: 'O controle supervisionado do computador está desligado.',
  COMPUTER_BUSY: 'Já há uma ação no computador em andamento.',
  COMPUTER_WINDOW_UNAVAILABLE: 'A janela do Prumo não está disponível.',
  COMPUTER_SESSION_CHANGED: 'A sessão mudou durante a ação. Ela foi cancelada.',
  COMPUTER_APPROVAL_DENIED: 'A ação foi negada na janela de confirmação.',
  COMPUTER_ACTION_INVALID: 'Essa ação no computador não é válida.',
  COMPUTER_CAPTURE_EMPTY: 'A captura de tela veio vazia.',
  COMPUTER_CAPTURE_TOO_LARGE: 'A captura de tela ficou grande demais.',
  COMPUTER_COORDINATES_OUTSIDE_WINDOW: 'O ponto está fora da janela do Prumo.',
  COMPUTER_SENSITIVE_FIELD_BLOCKED: 'Este campo é sensível e a IA não pode preenchê-lo.',
  IPC_SENDER_REJECTED: 'O pedido foi recusado por segurança.',
  SESSION_EXPIRED: 'Sua sessão terminou. Entre de novo para continuar.',
  SESSION_REQUIRED: 'Entre com a sua conta do Prumo para continuar.',
  LOGIN_INVALID: 'E-mail ou senha incorretos, ou e-mail ainda não confirmado.',
  LOGIN_RATE_LIMIT: 'Muitas tentativas seguidas. Espere um minuto e tente de novo.',
  LOGIN_IN_PROGRESS: 'Já há uma entrada em andamento. Espere terminar antes de tentar outra vez.',
  ACCOUNT_DISABLED: 'Esta conta está desativada. Procure a Administração.',
  PASSWORD_INVALID: 'A senha atual não confere.',
  PASSWORD_WEAK: 'A senha nova é fraca demais. Use pelo menos 10 caracteres, com letras e números.',
  IDENTITY_INVALID: 'Não foi possível confirmar quem você é. Entre de novo ou fale com o suporte.',
  IDENTITY_NOT_CONFIGURED: 'O serviço de contas ainda não foi configurado pela equipe do Prumo.',
  IDENTITY_ADMIN_MISMATCH: 'Esta conta precisa ser autorizada como Admin pelo serviço de contas.',
  INVALID_ARGUMENTS: 'Os dados enviados não são válidos. Confira os campos e tente de novo.',
  LOCAL_FILE_INVALID: 'Um arquivo de dados deste computador está inválido. Veja os Logs ou peça ajuda ao suporte.',
  SERVICE_RESPONSE_INVALID: 'O serviço respondeu algo inesperado. Tente de novo em instantes.',
  SERVICE_SCOPE_CHANGED: 'A conexão mudou enquanto você fazia isso. Confira e repita.',
  RESOURCE_NOT_AUTHORIZED: 'Este recurso não foi autorizado para a conta conectada. Revise as permissões e conecte de novo.',
  CONNECTION_NOT_FOUND: 'Essa conexão não existe mais. Confira em Projetos.',
  CONNECTION_DUPLICATE: 'Essa conexão já existe neste projeto.',
  CONNECTION_LIMIT: 'O limite de conexões deste projeto foi atingido. Remova alguma para adicionar outra.',
  CONNECTION_INSPECTION_FAILED: 'Não foi possível conferir a conexão agora. Tente de novo em instantes.',
  INTEGRATION_LIMIT: 'O limite de integrações foi atingido. Remova uma para adicionar outra.',
  PROJECT_BINDING_CHANGED: 'O vínculo do projeto mudou enquanto você fazia isso. Confira e repita.',
  WORKSPACE_LIMIT: 'O limite de projetos foi atingido. Remova algum para criar outro.',
  WORKSPACE_LINK_EXISTS: 'Este projeto já está ligado a esse recurso.',
  WORKSPACE_LINK_NOT_FOUND: 'Esse vínculo não existe mais. Confira em Projetos.',
  WORKSPACE_LOCAL_CONTRACT_INVALID: 'O arquivo de configuração do projeto está inválido. Corrija-o ou escolha a pasta de novo.',
  PROJECT_FOLDER_NAME_INVALID: 'Esse nome de pasta não pode ser usado. Evite barras e caracteres especiais.',
  PROJECT_ALREADY_HAS_FOLDER: 'Este projeto já tem uma pasta ligada.',
  GITHUB_NOT_LINKED: 'Este projeto ainda não está ligado a um repositório do GitHub. Ligue em Projetos.',
  GITHUB_ACCOUNT_REQUIRED: 'Conecte uma conta do GitHub em Projetos para continuar.',
  GITHUB_ACCOUNT_INVALID: 'A conta do GitHub não é válida. Conecte de novo em Projetos.',
  GITHUB_ACCOUNT_MISMATCH: 'A conta do GitHub conectada não é a dona do repositório. Conecte a conta certa.',
  GITHUB_WINDOWS_AUTH_FAILED: 'O Windows não conseguiu confirmar o acesso ao GitHub. Entre de novo no GitHub e tente outra vez.',
  GITHUB_WINDOWS_CREDENTIAL_UNAVAILABLE: 'Não há credencial do GitHub salva no Windows. Entre no GitHub pelo Git do Windows ou conecte em Projetos.',
  WRITE_NOT_ENABLED: 'A escrita não está liberada para esta conexão. Libere em Projetos para continuar.',
  CODE_WITHOUT_FILES: 'Não há arquivos para enviar neste projeto.',
  CODE_REMOTE_CHANGED: 'O repositório mudou enquanto você enviava. Atualize e envie de novo.',
  CODE_REMOTE_INCOMPLETE: 'O GitHub devolveu uma resposta incompleta. Nada foi enviado; tente de novo.',
  CODE_BLOB_NOT_CONFIRMED: 'O GitHub não confirmou o envio de um arquivo. Nada foi publicado; tente de novo.',
  CODE_TREE_NOT_CONFIRMED: 'O GitHub não confirmou a estrutura das pastas. Nada foi publicado; tente de novo.',
  CODE_REPOSITORY_NOT_CONFIRMED: 'O GitHub não confirmou a criação do repositório. Confira no GitHub antes de tentar de novo.',
  CODE_DEFAULT_BRANCH_BLOCKED: 'A branch principal está protegida. Publique em outra branch e abra um pull request.',
  IDE_ARQUIVO_BINARIO: 'Este arquivo não é de texto e não abre no editor.',
  IDE_ARQUIVO_INDISPONIVEL: 'Não foi possível abrir este arquivo. Ele pode ter sido movido ou apagado.',
  IDE_PASTA_INDISPONIVEL: 'Não foi possível abrir esta pasta. Ela pode ter sido movida ou apagada.',
  IA_API_KEY_MISSING: 'Falta a chave de acesso da IA. Cadastre em Agentes › Conexões.',
  IA_API_MODEL_INVALID: 'O modelo de IA escolhido não está disponível. Escolha outro.',
  IA_API_RESPONSE_INVALID: 'A IA devolveu uma resposta que o Prumo não entendeu. Tente de novo.',
  IA_API_RESPONSE_LIMIT: 'A resposta da IA passou do tamanho permitido. Peça algo menor.',
  IA_PROVIDER_INVALID: 'Esse provedor de IA não é aceito. Escolha um da lista.',
  JIRA_EMAIL_REQUIRED: 'Informe o e-mail da conta do Jira.',
  JIRA_SITE_REQUIRED: 'Informe o endereço do site do Jira.',
  JIRA_FIELD_NOT_AVAILABLE: 'O Jira deste projeto não aceita um dos campos enviados. Revise o tipo de item.',
  JIRA_TICKET_REQUIRED: 'Escolha o ticket do Jira antes de continuar.',
  JIRA_COMMENT_NOT_APPLICABLE: 'Este resultado não permite comentar no Jira.',
  QASE_NOT_LINKED: 'Este projeto ainda não está ligado ao Qase. Ligue em Projetos.',
  QASE_PREVIEW_EXPIRED: 'A prévia da importação venceu. Faça a prévia de novo.',
  QASE_PROJECT_AMBIGUOUS: 'Há mais de um projeto do Qase com esse nome. Escolha um da lista.',
  QASE_PROJECT_LIMIT: 'O limite de projetos do Qase por importação foi atingido. Importe em partes.',
  LOCAL_SUITE_NOT_FOUND: 'Essa suíte não existe mais.',
  LOCAL_SUITE_SCOPE: 'Essa suíte pertence a outro projeto.',
  LOCAL_SUITE_CYCLE: 'Uma suíte não pode ficar dentro dela mesma. Escolha outro lugar.',
  LOCAL_CASE_SCOPE: 'Esse caso pertence a outro projeto.',
  TEST_FILE_INVALID: 'Este arquivo de teste não é válido.',
  PASTA_AUSENTE: 'Escolha a pasta do projeto primeiro, em Projetos.',
  RUN_NOT_FOUND: 'Essa run não existe mais.',
  RUN_ALREADY_STORED: 'Essa run já foi guardada.',
  RUN_ALREADY_CREATED: 'Essa run já foi criada no Qase.',
  RUN_BLOCKS_LIMIT: 'O limite de blocos desta run foi atingido.',
  RUN_BLOCK_MISSING: 'Um bloco desta run não foi encontrado. Atualize a tela.',
  RUN_CASE_NOT_FOUND: 'Esse caso não faz parte da run.',
  RUN_PROJECT_MISMATCH: 'Essa run é de outro projeto. Troque de projeto e tente de novo.',
  RUN_TITLE_REQUIRED: 'Dê um título para a run.',
  RUN_WITHOUT_CASES: 'Escolha pelo menos um caso para a run.',
  MANUAL_COMMENT_REQUIRED: 'Escreva um comentário para registrar este resultado.',
  MANUAL_STATUS_INVALID: 'Esse resultado não é válido. Escolha um da lista.',
  HUMAN_CONFIRMATION_REQUIRED: 'Falta a sua confirmação para continuar.',
  PUBLISH_NOT_REQUESTED: 'A publicação não foi pedida. Peça a publicação para continuar.',
  PROPOSAL_NOT_FOUND: 'Essa proposta não existe mais.',
  PROPOSAL_CLOSED: 'Essa proposta já foi decidida.',
  PROPOSAL_LIMIT: 'O limite de propostas foi atingido. Decida algumas antes de criar outras.',
  SUPPORT_INVALID: 'Confira os campos do chamado e tente de novo.',
  TRACE_DUPLICATE: 'Esse vínculo já existe.',
  TRACE_LINK_SCOPE: 'Esse vínculo é de outro projeto.',
  TRACE_LOCAL_REFERENCE_INVALID: 'A referência local desse vínculo não é válida.',
  TRACE_NOT_FOUND: 'Esse vínculo não existe mais.',
  CHATGPT_TUNNEL_SESSION_CHANGED: 'A sessão mudou enquanto o túnel era preparado. Tente de novo.',
  CHATGPT_TUNNEL_STOP_FAILED: 'Não foi possível parar o túnel. Feche o aplicativo e abra de novo.',
  NOT_USED: 'Esta opção não está disponível.'
};
const TEXTO_DO_ERRO_DO_SISTEMA = {
  ENOENT: 'O arquivo ou a pasta não foi encontrado. Ele pode ter sido movido ou apagado.',
  EACCES: 'O Windows não deixou o Prumo acessar esse arquivo ou pasta. Confira as permissões.',
  EPERM: 'O Windows não permitiu esta operação nesse arquivo ou pasta. Confira as permissões ou feche o programa que o usa.',
  EBUSY: 'O arquivo está em uso por outro programa. Feche-o e tente de novo.',
  EEXIST: 'Já existe um arquivo ou pasta com esse nome.',
  ENOSPC: 'Não há espaço livre no disco. Libere espaço e tente de novo.',
  ENOTEMPTY: 'A pasta não está vazia.',
  ETIMEDOUT: 'O serviço demorou demais para responder. Tente de novo em instantes.',
  ECONNREFUSED: 'Não foi possível conectar ao serviço. Confira a internet e tente de novo.',
  ECONNRESET: 'A conexão com o serviço caiu. Tente de novo em instantes.',
  ENOTFOUND: 'Não foi possível encontrar o endereço do serviço. Confira a internet e tente de novo.'
};
function textoErro(erro) {
  const bruto = String(erro || '').trim();
  if (TEXTO_DO_CODIGO[bruto]) return TEXTO_DO_CODIGO[bruto] + ' (código ' + bruto + ')';
  // Código sem texto próprio: nunca aparece sozinho no aviso; diz o que fazer e guarda o código como detalhe.
  if (/^[A-Z][A-Z0-9_]{2,63}$/.test(bruto)) return 'Não foi possível concluir. Tente de novo; se continuar, veja os Logs. (código ' + bruto + ')';
  const m = /^([A-Z][A-Z0-9_]{2,63}):\s*([\s\S]+)$/.exec(String(erro || ''));
  // Erro do sistema (ENOENT, EACCES...) chega em inglês técnico e com o caminho do arquivo: vira frase clara e o detalhe fica nos Logs.
  if (m && TEXTO_DO_ERRO_DO_SISTEMA[m[1]]) return TEXTO_DO_ERRO_DO_SISTEMA[m[1]] + ' (código ' + m[1] + ')';
  if (!m) return String(erro || 'Falha sem detalhe.');
  const texto = m[2].trim(); return texto.charAt(0).toUpperCase() + texto.slice(1) + ' (código ' + m[1] + ')';
}
function semProjeto() {
  return h('div', { class: 'vazio' }, 'Nenhum projeto selecionado. Em ', h('strong', {}, 'Projetos'), ', vincule uma pasta com qa.project.json ou adicione o projeto de demonstração.');
}

const abas = {};

function salvarRaiz() { if (estado.espaco && estado.espaco.raizContextos !== estado.root) estado.espaco = null; estado.projetoSelecionadoId = estado.espaco?.id || null; try { if (estado.root) localStorage.setItem('raiz', estado.root); else localStorage.removeItem('raiz'); if (estado.espaco) localStorage.setItem('espaco', estado.espaco.id); else localStorage.removeItem('espaco'); } catch { /* sem armazenamento: ignora */ } }
// 2.13: Execuções e Rastreabilidade deixaram de ser telas; viram subabas de Testes (Runs e Vínculos). Os nomes antigos continuam abrindo o lugar novo.
const rotasVirtuais = { conexoes: ['projetos', 'conexoes'], runs: ['testes', 'runs'], execucoes: ['testes', 'runs'], automacoes: ['ide', 'pipelines'], vinculos: ['testes', 'repositorio'], rastreabilidade: ['testes', 'repositorio'], codigo: ['ide', 'codigo'] };
async function mostrar(aba) {
  // Tela com alterações pendentes (ex.: IA e regras) pode registrar aqui um guarda que pergunta
  // antes de descartar; limpo pelo próprio guarda quando a pessoa confirma a saída ou salva tudo.
  if (typeof window !== 'undefined' && window.PrumoGuardaDeSaida) { if (!await window.PrumoGuardaDeSaida()) return; window.PrumoGuardaDeSaida = null; }
  if (rotasVirtuais[aba]) { const [pai, sub] = rotasVirtuais[aba]; (estado.sub ||= {})[pai] = sub; aba = pai; }
  // Erro de outra tela não deve continuar cobrindo a nova: sucesso recém-criado continua visível.
  const aviso = $('#aviso');
  if (estado.aba !== aba && aviso && !aviso.hidden && aviso.classList.contains('erro')) esconderAviso(aviso);
  clearInterval(estado.timer); estado.aba = aba;
  if (typeof registrarTela === 'function') registrarTela(aba);
  for (const b of document.querySelectorAll('#nav button[data-aba]')) { if (b.dataset.aba === aba) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  // Corrida de navegação: cada renderização usa um token e constrói num contêiner separado; só a mais recente é anexada.
  // Sem isso, duas trocas rápidas de aba escreviam no mesmo elemento e misturavam conteúdos ou duplicavam ids.
  const token = (estado.render = (estado.render || 0) + 1); const el = document.createElement('div');
  const [locais, espacos] = await Promise.all([chamar(api.projetos), chamar(api.espacos)]);
  // Consulta que falhou não prova que o projeto sumiu: só descarta a seleção quando as duas listas vieram.
  const consultou = !!locais && !!espacos;
  // Seleção por ID evita mistura de projetos que tenham a mesma raiz (ou nenhuma raiz).
  if (espacos) {
    const id = estado.espaco?.id || estado.projetoSelecionadoId;
    estado.espaco = (id ? espacos.find(e => e.id === id) : null)
      || (!id && estado.root ? espacos.find(e => e.raizContextos === estado.root || e.pastaLocal === estado.root) : null)
      || null;
    estado.projetoSelecionadoId = estado.espaco?.id || null;
    if (typeof informarProjetoAtivo === "function") informarProjetoAtivo(estado.projetoSelecionadoId);
  }
  const nome =estado.espaco || locais?.find((p) => p.root === estado.root);
  if (token !== estado.render) return;
  if (estado.root && !nome && consultou) estado.root = null;
  // 2.10.2: um só nome de projeto atual para lateral, Suporte e Projetos (inclusive pasta com contrato local, como a demonstração).
  if (nome || consultou) {
    estado.projetoNome = nome ? (nome.nome || nome.name || nome.id) : null;
    estado.projetoLegado = !!nome && !estado.espaco;
    const atual = estado.projetoNome || 'nenhum selecionado';
    const atualEl = $('#projeto-atual'); atualEl.textContent = atual; atualEl.title = atual;
    const seletor = $('#projeto-botao');
    if (seletor?.setAttribute) seletor.setAttribute('aria-label', 'Contexto ativo: ' + atual + '. Trocar projeto');
  }
  if (typeof atualizarMenuDoProjeto === 'function') atualizarMenuDoProjeto(estado.espaco);
  try { await abas[aba](el); } catch (erro) {
    console.error("Falha ao carregar a seção " + aba + ":", erro?.stack || erro);
    if (token !== estado.render) return;
    // Uma tela parcialmente montada não deve substituir o conteúdo por uma área incompleta.
    el.replaceChildren(DS.estadoTela('erro', 'Não foi possível abrir esta tela', 'A seção falhou ao carregar. Tente novamente.',
      [DS.acao('Tentar novamente', () => mostrar(aba), { icone: 'atualizar' })], { id: 'tela-falha-carregamento' }));
    avisar('Falha ao carregar a seção.', true);
  }
  if (token !== estado.render) return;
  const conteudo = $('#conteudo');
  conteudo.replaceChildren(...el.childNodes);
  // A trilha só existe da segunda tela em diante; o conteúdo declarado é a prova de que ESTA renderização (não a anterior) terminou.
  conteudo.dataset.telaRenderizada = aba;
  // Troca de tela: o foco ficava no botão do menu (ou caía no <body>) e quem usa teclado ou leitor de tela não
  // percebia a mudança. Se a própria tela não pôs o foco em algo novo, ele começa no título da seção.
  const ativo = document.activeElement;
  if (!ativo || ativo === document.body || ativo === document.documentElement || !conteudo.contains(ativo)) {
    const tituloDaTela = conteudo.querySelector('h1') || conteudo;
    if (tituloDaTela !== conteudo && !tituloDaTela.hasAttribute('tabindex')) tituloDaTela.setAttribute('tabindex', '-1');
    tituloDaTela.focus?.({ preventScroll: true });
  }
  if (typeof desenharTrilha === 'function') desenharTrilha();
  if (typeof montarSeletorProjeto === 'function') montarSeletorProjeto(espacos, locais);
}

let demoMontado=false;
window.PRUMO_DEMO_MONTAR=async function(rota){
  document.body.classList.remove('com-entrada');
  if(!demoMontado){
    demoMontado=true;
    try { estado.root = localStorage.getItem('raiz'); estado.projetoSelecionadoId = localStorage.getItem('espaco'); } catch {}
    for (const b of document.querySelectorAll('#nav button[data-aba]')) b.addEventListener('click', () => mostrar(b.dataset.aba));
    iniciarMenu();
    iniciarNotificacoes();
    window.addEventListener('beforeunload', (ev) => { if (window.PrumoGuardaDeSaida) { ev.preventDefault(); ev.returnValue = ''; } });
    void iniciarAgenda().catch(e=>console.warn('Agenda demo:',e?.message||e));
  }
  await mostrar(rota || window.PrumoConta?.telaInicial?.() || 'inicio');
};
(async () => {
  // Espera todos os scripts da página terminarem de executar antes de montar a primeira tela.
  if (document.readyState === 'loading') await new Promise((ok) => document.addEventListener('DOMContentLoaded', ok, { once: true }));
  const info = await chamar(api.info); if (info) $('#versao').textContent = 'v' + info.version;
  // 2.11: com o login ligado, nada mais carrega antes de a pessoa entrar (a tela de entrada recarrega a janela ao concluir).
  if (window.PrumoConta && !(await window.PrumoConta.iniciar())) return;
  await window.PRUMO_DEMO_MONTAR();
})();
