'use strict';
/** Agendamentos: base compartilhada do calendário (datas, tipos visuais, ícones e eventos unificados). Carrega antes dos demais arquivos do calendário. */
window.PrumoAgenda = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  const idiomaData = () => (typeof PrumoI18n !== 'undefined' && PrumoI18n.idioma === 'en' ? 'en-US' : 'pt-BR');
  const somarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const chaveDia = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dataDaChave = (c) => { const [a, m, d] = String(c || '').split('-').map(Number); return a && m && d ? new Date(a, m - 1, d) : new Date(); };
  const isoComDesvio = (d) => { const o = -d.getTimezoneOffset(), n = Math.abs(o); return `${chaveDia(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${o >= 0 ? '+' : '-'}${pad(Math.floor(n / 60))}:${pad(n % 60)}`; };
  const minutosDe = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
  const hhmmDe = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  /** Segunda-feira da semana de d (a grade do calendário começa na segunda). */
  const segundaDe = (d) => somarDias(d, -((d.getDay() + 6) % 7));
  const nomeDoMes = (d) => d.toLocaleDateString(idiomaData(), { month: 'long' });
  const diaSemanaCurto = (d) => d.toLocaleDateString(idiomaData(), { weekday: 'short' }).replace('.', '').toUpperCase();
  const diaMes = (chave) => { const d = dataDaChave(chave); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
  const dataLonga = (chave) => { const d = dataDaChave(chave); return d.toLocaleDateString(idiomaData(), { dateStyle: 'long' }); };
  const rotuloDoFuso = () => { const o = -new Date().getTimezoneOffset(), n = Math.abs(o); return `GMT${o >= 0 ? '+' : '−'}${Math.floor(n / 60)}${n % 60 ? ':' + pad(n % 60) : ''}`; };
  const horasDeCarga = (testes, minutos, reserva) => (testes * minutos * (1 + reserva / 100)) / 60;

  /** Tipos visuais. A cor vem do CSS (data-tipo); o grupo alimenta os filtros da barra. */
  const TIPOS = {
    meeting: { rotulo: 'Reunião', icone: 'video', grupo: 'meeting', aba: 'Reunião' },
    note: { rotulo: 'Nota', icone: 'note', grupo: 'meeting', aba: 'Nota' },
    qa: { rotulo: 'Teste de QA', icone: 'layers', grupo: 'qa', aba: 'Teste' },
    manual: { rotulo: 'Teste manual', icone: 'layers', grupo: 'qa', aba: 'Teste manual' },
    agent: { rotulo: 'Agente', icone: 'bot', grupo: 'agent', aba: 'Agente' },
    release: { rotulo: 'Release', icone: 'flag', grupo: 'release', aba: 'Release' }
  };
  const TIPO_DO_ITEM = { reuniao: 'meeting', nota: 'note', release: 'release', teste_manual: 'manual' };
  const TIPO_DO_ITEM_NO_BACKEND = { meeting: 'reuniao', note: 'nota', release: 'release', manual: 'teste_manual' };
  const TIPO_DA_ROTINA = { 'consulta-jira': 'agent', 'analise-mudancas': 'agent', 'acompanhamento-jira': 'agent', 'orquestracao-agentes': 'agent', smoke: 'qa', regressao: 'qa', 'validacao-ticket': 'qa', k6: 'qa', 'run-qase': 'qa' };
  const FILTROS = [['all', 'Tudo'], ['meeting', 'Agenda'], ['qa', 'Testes'], ['agent', 'Agentes'], ['release', 'Releases']];
  /** Modelos editáveis para agendamento e catálogo de Testes. Nenhum modelo concede escrita externa. */
  const MODELOS_DE_FLUXO = Object.freeze([
  {
    "id": "personalizado",
    "nome": "Personalizado",
    "tipo": "orquestracao-agentes",
    "descricao": "Monte suas etapas, escolha especialistas e escreva instruções próprias.",
    "agentes": [],
    "instrucao": ""
  },
  {
    "id": "ui-acessibilidade",
    "nome": "Interface, UX e acessibilidade",
    "tipo": "orquestracao-agentes",
    "descricao": "Revisão de clareza, Design System, teclado, contraste e responsividade.",
    "agentes": [
      "ui-ux",
      "design-system-e-interface",
      "acessibilidade"
    ],
    "instrucao": "Analise o uso do sistema por iniciantes, clareza dos fluxos, textos, Design System, foco, teclado, contraste e zoom. Para cada achado informe evidência, impacto e teste de aceite. Não alegue conformidade WCAG sem evidência."
  },
  {
    "id": "cobertura-testes",
    "nome": "Cobertura e casos de teste",
    "tipo": "orquestracao-agentes",
    "descricao": "Identifique lacunas e prepare sugestões de casos para revisão.",
    "agentes": [
      "requisitos",
      "qa-geral",
      "playwright",
      "api-rest"
    ],
    "instrucao": "Revise requisitos, riscos e cobertura de UI e API. Sugira cenários, dados, passos e resultados esperados, distinguindo proposta de teste executado. Não publique casos automaticamente."
  },
  {
    "id": "investigar-defeitos",
    "nome": "Investigar falhas e tickets",
    "tipo": "orquestracao-agentes",
    "descricao": "Investigue evidências e prepare propostas de tickets, sem publicação automática.",
    "agentes": [
      "qa-geral",
      "investigacao-bugs",
      "rastreabilidade"
    ],
    "instrucao": "Investigue FAIL/BLOCKED, evidências, passos de reprodução e vínculos com tickets. Sugira rascunhos de defeito para revisão. Não afirme que publicou em Jira ou outra integração."
  },
  {
    "id": "qualidade-continua",
    "nome": "Qualidade contínua",
    "tipo": "orquestracao-agentes",
    "descricao": "Diagnóstico periódico de QA, regressão, acessibilidade e riscos.",
    "agentes": [
      "qa-geral",
      "regressao",
      "acessibilidade",
      "impacto-de-testes",
      "release-e-qualidade"
    ],
    "instrucao": "Analise métricas, histórico de regressões, acessibilidade e riscos de release. Diferencie dados reais, hipótese e teste pendente; não contabilize consultas como execuções."
  },
  {
    "id": "integracoes-api",
    "nome": "APIs e integrações",
    "tipo": "orquestracao-agentes",
    "descricao": "Revise contratos de integração e proponha casos e tickets.",
    "agentes": [
      "api-rest",
      "rastreabilidade",
      "investigacao-bugs"
    ],
    "instrucao": "Inspecione integrações autorizadas e seus contratos, testes positivos e negativos, autenticação e rastreabilidade. Proponha casos e tickets, sem afirmar escrita externa não realizada."
  },
  {
    "id": "revisao-pr",
    "nome": "Revisar Pull Request",
    "tipo": "orquestracao-agentes",
    "descricao": "Avalie arquitetura, código, riscos e requisitos de um PR antes dos testes.",
    "agentes": ["revisao-de-codigo-e-testabilidade", "engenharia-frontend", "engenharia-backend", "seguranca-aplicacoes"],
    "instrucao": "Consulte as alterações e evidências disponíveis do repositório. Revise legibilidade, arquitetura, riscos, contratos e critérios de aceite; indique testes recomendados e propostas de correção. Não alegue que modificou arquivos, criou commits, PRs ou tickets sem execução comprovada."
  },
  {
    "id": "planejar-implementacao",
    "nome": "Planejar implementação",
    "tipo": "orquestracao-agentes",
    "descricao": "Transforme um requisito em proposta técnica, tarefas e estratégia de testes.",
    "agentes": ["requisitos", "arquitetura-de-software", "engenharia-frontend", "engenharia-backend", "especificacao-de-casos-de-teste"],
    "instrucao": "Analise o requisito e o contexto do projeto. Proponha plano de implementação, componentes afetados, riscos, estratégia de testes e critérios de aceite; diferencie plano de alteração executada e não afirme alteração de código sem evidência."
  },
  {
    "id": "smoke",
    "nome": "Smoke automatizado",
    "tipo": "smoke",
    "descricao": "Executa capability declarada e autorizada, com evidências.",
    "agentes": [],
    "instrucao": ""
  },
  {
    "id": "regressao",
    "nome": "Regressão automatizada",
    "tipo": "regressao",
    "descricao": "Executa automação autorizada do projeto e registra resultados.",
    "agentes": [],
    "instrucao": ""
  },
  {
    "id": "qase",
    "nome": "Run do Qase",
    "tipo": "run-qase",
    "descricao": "Executa uma run existente; publicação de resultados é opcional.",
    "agentes": [],
    "instrucao": ""
  },
  {
    "id": "performance",
    "nome": "Carga controlada com k6",
    "tipo": "k6",
    "descricao": "Executa k6 com limites de carga em ambiente permitido.",
    "agentes": [],
    "instrucao": ""
  }
]);
  const DURACAO_DA_ROTINA = 30; // minutos só para desenhar o bloco: a rotina não tem duração conhecida

  const CAMINHOS = {
    chevronLeft: '<path d="m15 18-6-6 6-6"/>', chevronRight: '<path d="m9 18 6-6-6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', video: '<rect x="3" y="5" width="12" height="14" rx="3"/><path d="m15 10 6-4v12l-6-4"/>',
    note: '<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h6"/>', bot: '<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 3v4M9 13h.01M15 13h.01M9 17h6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>', flag: '<path d="M5 21V5M5 5c4-3 7 3 11 0v11c-4 3-7-3-11 0"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>', edit: '<path d="m16 4 4 4-12 12H4v-4L16 4Z"/><path d="m14 6 4 4"/>',
    trash: '<path d="M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6M14 11v6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 8 9 6 9-6"/>', check: '<path d="m4 12 5 5L20 6"/>', bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="m7 4 14 8-14 8V4Z"/>',
    sparkle: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.2.7 3.5 2.6 3.5 5.5"/>', shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/>', expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
    branch: '<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="15" r="2.2"/><path d="M6 8.2V15M6 8.2a6 6 0 0 0 6 6h3.8"/>', grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>', minus: '<path d="M5 12h14"/>'
  };
  /** Ícone SVG (traço de 1,65) montado pelo DOM: nenhum texto externo entra como HTML. */
  function ico(nome, tamanho = 16) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of [['width', tamanho], ['height', tamanho], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.65'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) s.setAttribute(k, v);
    // Os desenhos são texto fixo deste arquivo (nunca dados); o DOMParser evita innerHTML.
    const molde = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${CAMINHOS[nome] || CAMINHOS.calendar}</svg>`, 'image/svg+xml');
    for (const no of molde.documentElement.childNodes) s.append(document.importNode(no, true));
    return s;
  }

  /** Item do backend (reunião, nota, release) -> evento do calendário. */
  const eventoDoItem = (it) => ({ origem: 'item', id: it.id, tipo: TIPO_DO_ITEM[it.tipo] || 'note', titulo: it.titulo, descricao: it.descricao || '', data: it.data, inicio: it.inicio, fim: it.fim, estado: it.estado, bruto: it });
  /** Cada horário de uma rotina vira um evento; o fim só existe para o desenho do bloco. O horário que já executou
   *  recebe o estado 'CONCLUIDO' do próprio calendário — é o pino visual que diferencia o fluxo executado do que ainda
   *  vai rodar, e vem do backend (a fila, não a rotina), por isso continuar existindo depois de reagendar. */
  function eventosDaRotina(r) {
    const rodados = new Set(r.executados || []);
    return (r.horarios || []).map((iso) => {
      const d = new Date(iso); const ini = d.getHours() * 60 + d.getMinutes();
      return { origem: 'rotina', id: `${r.id}@${iso}`, rotinaId: r.id, tipo: TIPO_DA_ROTINA[r.tipo] || 'agent', titulo: r.nome, descricao: '', data: chaveDia(d), inicio: hhmmDe(ini), fim: hhmmDe(Math.min(ini + DURACAO_DA_ROTINA, 23 * 60 + 59)), estado: rodados.has(iso) ? 'CONCLUIDO' : r.estado, bruto: r, quando: d };
    });
  }
  const ordenar = (lista) => lista.sort((a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio) || a.titulo.localeCompare(b.titulo));
  // Só os tipos 'qa' (smoke/regressão/validação/k6/run-qase) chamam executarValidacao/executarK6 no worker. Desde a
  // regra da pessoa (2026-11-15), o "Executar agora" consome a permissão dada ao agendar quando ela ainda é vigente
  // para este escopo — prometer autenticação do sistema nesse caso seria uma mentira na tela. A caixa nativa só vem
  // quando não há autorização vigente (ausente, expirada, revogada, esgotada ou escopo mudado).
  const avisoDeExecucao = (r) => {
    const tipo = r && typeof r === 'object' ? r.tipo : r;
    if (TIPO_DA_ROTINA[tipo] !== 'qa') return tr('Rotina enfileirada.');
    const coberta = !!(r && typeof r === 'object' && (r.autorizacoes || []).some((a) => a.estado === 'VIGENTE'));
    return coberta ? tr('Rotina enfileirada. Roda com a permissão que você deu ao agendar.') : tr('Rotina enfileirada. Testes pedem a sua autenticação do sistema.');
  };
  /** Dados do formulário/backend a partir de um item existente (para duplicar, concluir e desfazer exclusão). */
  function dadosDoItem(it, mudancas = {}) {
    const d = { tipo: it.tipo, titulo: it.titulo, descricao: it.descricao || '', data: it.data, inicio: it.inicio, fim: it.fim, espacoId: it.espacoId ?? null, lembrete: !!it.lembrete, estado: it.estado || 'PLANEJADO', ...mudancas };
    if (it.link) d.link = it.link; if (it.release && d.tipo === 'release') d.release = { ...it.release }; if (it.reuniao && d.tipo === 'reuniao') d.reuniao = { modo: it.reuniao.modo, participantes: [...it.reuniao.participantes] };
    return d;
  }
  return { isoComDesvio, pad, idiomaData, somarDias, chaveDia, dataDaChave, minutosDe, hhmmDe, maiuscula, segundaDe, nomeDoMes, diaSemanaCurto, diaMes, dataLonga, rotuloDoFuso, horasDeCarga, TIPOS, TIPO_DO_ITEM, TIPO_DO_ITEM_NO_BACKEND, FILTROS, MODELOS_DE_FLUXO, DURACAO_DA_ROTINA, ico, eventoDoItem, eventosDaRotina, ordenar, dadosDoItem, avisoDeExecucao };
})();
