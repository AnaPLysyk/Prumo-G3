'use strict';
/** Agendamentos: o calendário (mês, semana e dia) com rotinas e itens da agenda. É a tela Agendamentos inteira; carrega depois dos painéis. */
Object.assign(window.PrumoAgenda, (() => {
  const A = window.PrumoAgenda;
  const { pad, idiomaData, somarDias, chaveDia, dataDaChave, minutosDe, maiuscula, segundaDe, nomeDoMes, diaSemanaCurto, rotuloDoFuso, TIPOS, FILTROS, ico, eventoDoItem, eventosDaRotina, ordenar } = A;
  const VISOES = [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']];
  const H0 = 8, H1 = 20, MIN_VISIVEIS = (H1 - H0) * 60, LARGURA_DO_MAIS = 30, LIMITE_DE_HORARIOS = 300;
  let desmontarAnterior = null; // a tela é redesenhada (mostrar) sem aviso: o calendário anterior solta camada, relógio e atalhos
  const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  /** Dias exibidos e janela consultada: mês = 5 ou 6 semanas (segunda a domingo), semana = 7 dias, dia = 1. */
  function diasDaVisao(visao, ref) {
    const primeiro = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const semanas = visao === 'mes' ? Math.ceil(((primeiro.getDay() + 6) % 7 + new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate()) / 7) : 1;
    const inicio = visao === 'dia' ? ref : segundaDe(visao === 'mes' ? primeiro : ref);
    const dias = Array.from({ length: visao === 'mes' ? semanas * 7 : visao === 'semana' ? 7 : 1 }, (_, i) => somarDias(inicio, i));
    return { dias, semanas };
  }
  function titulos(visao, ref, dias) {
    const abrev = (d) => nomeDoMes(d).slice(0, 3);
    if (visao === 'mes') return { sobre: tr('SEU TEMPO, EM CONTEXTO'), nome: maiuscula(nomeDoMes(ref)), ano: String(ref.getFullYear()) };
    if (visao === 'dia') return { sobre: ref.toLocaleDateString(idiomaData(), { weekday: 'long' }).toUpperCase(), nome: String(ref.getDate()), ano: `${nomeDoMes(ref)} ${ref.getFullYear()}` };
    return { sobre: tr('PLANEJAMENTO SEMANAL'), nome: maiuscula(`${pad(dias[0].getDate())} ${abrev(dias[0])} — ${pad(dias[6].getDate())} ${abrev(dias[6])}`), ano: String(dias[6].getFullYear()) };
  }
  const entrada = (ev, abrir) => h('button', { type: 'button', class: 'ag-entrada', 'data-tipo': ev.tipo, 'data-pausada': ev.estado === 'PAUSADA' ? '1' : null, 'data-concluido': ev.estado === 'CONCLUIDO' ? '1' : null, title: `${ev.inicio} — ${ev.titulo}`, 'aria-label': `${ev.inicio} ${ev.titulo}, ${tr(TIPOS[ev.tipo].rotulo)}`, onclick: (e) => abrir(ev, e.currentTarget) },
    h('span', { class: 'ag-entrada-nome' }, ev.titulo), h('span', { class: 'ag-entrada-hora' }, `${ev.inicio.slice(0, 2)}h`));

  function mes(dias, ref, semanas, porDia, cabem, ctx) {
    const agora = chaveDia(new Date());
    const indiceInicial = Math.max(0, dias.findIndex((d) => chaveDia(d) === agora));
    const celulas = dias.map((d, i) => {
      const k = chaveDia(d); const lista = porDia.get(k) || []; const limite = lista.length <= cabem.todos ? lista.length : Math.min(3, cabem.comMais);
      const legivel = d.toLocaleDateString(idiomaData(), { dateStyle: 'long' });
      return h('section', { class: 'ag-data', 'data-fora': d.getMonth() !== ref.getMonth() ? '1' : null, 'data-hoje': k === agora ? '1' : null, 'aria-label': legivel, onclick: (e) => { if (!e.target.closest('button')) ctx.abrirDia(k); } },
        h('div', { class: 'ag-data-topo' }, h('button', { type: 'button', class: 'ag-numero-dia', 'data-i': i, tabindex: i === indiceInicial ? 0 : -1, 'aria-label': tr('Abrir {dia}', { dia: legivel }), onclick: (e) => ctx.abrirDia(k, e.currentTarget) }, String(d.getDate())),
          h('button', { type: 'button', class: 'ag-mais-dia', title: tr('Criar neste dia'), 'aria-label': tr('Adicionar em {dia}', { dia: legivel }), onclick: () => ctx.novoItem({ data: k }) }, ico('plus', 13))),
        h('div', { class: 'ag-data-conteudo' }, lista.slice(0, limite).map((ev) => entrada(ev, ctx.abrirEvento)), lista.length > limite ? h('button', { type: 'button', class: 'ag-excesso', onclick: (e) => ctx.abrirDia(k, e.currentTarget) }, tr('+{n} atividades', { n: lista.length - limite })) : null));
    });
    const grade = h('div', { class: 'ag-grade-mes' }, celulas); grade.style.setProperty('--weeks', String(semanas));
    // Teclado: mesmo roving-tabindex da visão Semana/Dia (linhaDoTempo), aqui por dia em vez de por hora. ←/→ andam um
    // dia, ↑/↓ andam uma semana (7 dias), sem sair da grade.
    grade.addEventListener('focusin', (e) => { if (e.target.classList.contains('ag-numero-dia')) { for (const b of grade.querySelectorAll('.ag-numero-dia[tabindex="0"]')) b.tabIndex = -1; e.target.tabIndex = 0; } });
    grade.addEventListener('keydown', (e) => {
      const s = e.target.closest?.('.ag-numero-dia'); const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!s || !passo) return;
      const alvo = grade.querySelector(`.ag-numero-dia[data-i="${+s.dataset.i + passo}"]`); if (alvo) { e.preventDefault(); alvo.focus(); }
    });
    return [h('div', { class: 'ag-dias-semana' }, dias.slice(0, 7).map((d, i) => h('div', { class: i > 4 ? 'fim' : null }, diaSemanaCurto(d)))), grade];
  }

  /** Eventos de um dia em faixas lado a lado (até `maximo`); o que não couber vira "+N". Minutos contados a partir das 08h. */
  function faixas(lista, maximo) {
    const saida = []; let grupo = [], pistas = [], fim = -1, extra = 0, iniGrupo = 0;
    const fechar = () => { for (const o of grupo) { o.faixas = pistas.length + (extra ? 1 : 0); o.comMais = !!extra; } if (extra) saida.push({ extra, ini: iniGrupo, faixa: pistas.length, faixas: pistas.length + 1 }); grupo = []; pistas = []; fim = -1; extra = 0; };
    for (const ev of lista) {
      const ini = Math.max(minutosDe(ev.inicio), H0 * 60) - H0 * 60; const dur = Math.max(30, Math.min(minutosDe(ev.fim), H1 * 60) - H0 * 60 - ini); const fimEv = Math.min(ini + dur, MIN_VISIVEIS);
      if (ini >= fim) fechar();
      if (!grupo.length && !extra) iniGrupo = ini;
      let f = pistas.findIndex((e) => e <= ini); if (f < 0 && pistas.length < maximo) { f = pistas.length; pistas.push(0); }
      if (f < 0) { extra++; continue; }
      pistas[f] = fimEv; fim = Math.max(fim, fimEv); const o = { ev, ini, fimEv, faixa: f }; grupo.push(o); saida.push(o);
    }
    fechar(); return saida;
  }
  const posicao = (no, ini, fim, faixa, faixas_, comMais) => {
    const util = comMais ? `(100% - ${LARGURA_DO_MAIS}px)` : '100%'; const n = comMais ? faixas_ - 1 : faixas_;
    no.style.setProperty('top', `${(ini / MIN_VISIVEIS) * 100}%`); no.style.setProperty('height', `${Math.max(((fim - ini) / MIN_VISIVEIS) * 100, 4)}%`);
    no.style.setProperty('left', `calc(5px + (${util} - 10px) * ${faixa / n})`); no.style.setProperty('width', `calc((${util} - 10px) / ${n})`);
  };
  function linhaDoTempo(dias, porDia, visao, ctx) {
    const agora = new Date(); const hojeK = chaveDia(agora); const maximo = visao === 'dia' ? 4 : 1;
    const cabecalho = h('div', { class: 'ag-tempo-topo' }, dias.map((d) => h('button', { type: 'button', class: 'ag-tempo-dia', 'data-hoje': chaveDia(d) === hojeK ? '1' : null, 'aria-label': d.toLocaleDateString(idiomaData(), { dateStyle: 'full' }), onclick: (e) => ctx.abrirDia(chaveDia(d), e.currentTarget) }, h('small', {}, diaSemanaCurto(d)), h('b', {}, String(d.getDate())))));
    const dentro = (ev) => minutosDe(ev.inicio) < H1 * 60 && minutosDe(ev.fim) > H0 * 60;
    const fora = (antes) => {
      const por = dias.map((d) => (porDia.get(chaveDia(d)) || []).filter((ev) => (antes ? minutosDe(ev.fim) <= H0 * 60 : minutosDe(ev.inicio) >= H1 * 60)));
      if (!por.some((l) => l.length)) return null; const hh = `${pad(antes ? H0 : H1)}h`;
      const texto = (n) => tr(antes ? '{n} antes das {h}' : '{n} depois das {h}', { n, h: hh });
      return h('div', { class: 'ag-fora', 'data-lado': antes ? 'antes' : 'depois' }, h('span', { class: 'ag-fora-rotulo' }, `${antes ? '<' : '>'}${hh}`), por.map((l, i) => h('div', { class: 'ag-fora-dia' }, visao === 'dia' ? l.map((ev) => entrada(ev, ctx.abrirEvento))
        : l.length ? h('button', { type: 'button', class: 'ag-fora-chip', title: l.map((ev) => `${ev.inicio} ${ev.titulo}`).join('\n'), 'aria-label': `${texto(l.length)}: ${l.map((ev) => ev.titulo).join(', ')}`, onclick: (e) => ctx.abrirDia(chaveDia(dias[i]), e.currentTarget) }, texto(l.length)) : null)));
    };
    const faixasDoDia = dias.map((d, c) => {
      const k = chaveDia(d); const raia = h('div', { class: 'ag-raia', 'data-hoje': k === hojeK ? '1' : null, 'aria-label': tr('Horários {dia}', { dia: k }) });
      const horas = h('div', { class: 'ag-raia-horas' }, Array.from({ length: H1 - H0 }, (_, i) => { const hr = i + H0; const t = tr('Nova rotina em {quando}', { quando: `${d.toLocaleDateString(idiomaData(), { dateStyle: 'long' })} ${pad(hr)}:00` }); return h('button', { type: 'button', class: 'ag-hora-livre', tabindex: c === 0 && i === 0 ? 0 : -1, 'data-c': c, 'data-h': hr, title: t, 'aria-label': t, onclick: () => ctx.novoItem({ data: k, inicio: `${pad(hr)}:00` }) }); }));
      raia.append(horas);
      for (const o of faixas((porDia.get(k) || []).filter(dentro), maximo)) {
        if (o.extra) { const b = h('button', { type: 'button', class: 'ag-mais-horario', 'aria-label': tr('{n} rotinas a mais neste horário', { n: o.extra }), title: tr('{n} rotinas a mais neste horário', { n: o.extra }), onclick: (e) => ctx.abrirDia(k, e.currentTarget) }, `+${o.extra}`); b.style.setProperty('top', `${(o.ini / MIN_VISIVEIS) * 100}%`); b.style.setProperty('height', `${(30 / MIN_VISIVEIS) * 100}%`); raia.append(b); continue; }
        const { ev } = o; const b = h('button', { type: 'button', class: 'ag-evento', 'data-tipo': ev.tipo, 'data-pausada': ev.estado === 'PAUSADA' ? '1' : null, 'data-concluido': ev.estado === 'CONCLUIDO' ? '1' : null, title: ev.titulo, onclick: (e) => ctx.abrirEvento(ev, e.currentTarget) },
          h('b', {}, ev.titulo), h('span', {}, ev.origem === 'item' ? `${ev.inicio}–${ev.fim}` : ev.inicio));
        posicao(b, o.ini, o.fimEv, o.faixa, o.faixas, o.comMais); raia.append(b);
      }
      return raia;
    });
    const principal = h('div', { class: 'ag-tempo-principal' }, h('div', { class: 'ag-horas' }, Array.from({ length: H1 - H0 }, (_, i) => h('div', { class: 'ag-hora' }, `${pad(i + H0)}:00`))), h('div', { class: 'ag-raias' }, faixasDoDia));
    const min = agora.getHours() * 60 + agora.getMinutes() - H0 * 60;
    if (dias.some((d) => chaveDia(d) === hojeK) && min >= 0 && min < MIN_VISIVEIS) { const l = h('span', { class: 'ag-agora', 'aria-hidden': 'true' }); l.style.setProperty('top', `${(min / MIN_VISIVEIS) * 100}%`); principal.append(l); }
    const raiz = h('div', { class: 'ag-tempo' }, cabecalho, fora(true), principal, fora(false));
    for (const alvo of [cabecalho, principal.querySelector('.ag-raias')]) alvo.style.setProperty('--cols', String(dias.length));
    // Teclado: um horário vazio no Tab; as setas percorrem dias e horas.
    raiz.addEventListener('focusin', (e) => { if (e.target.classList.contains('ag-hora-livre')) { for (const b of raiz.querySelectorAll('.ag-hora-livre[tabindex="0"]')) b.tabIndex = -1; e.target.tabIndex = 0; } });
    raiz.addEventListener('keydown', (e) => {
      const s = e.target.closest?.('.ag-hora-livre'); const p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!s || !p) return;
      const alvo = raiz.querySelector(`.ag-hora-livre[data-c="${+s.dataset.c + p[0]}"][data-h="${+s.dataset.h + p[1]}"]`); if (alvo) { e.preventDefault(); alvo.focus(); }
    });
    return raiz;
  }

  /** ligacoes: funções da tela de rotinas que o calendário aciona. trabalhador: estado do worker. */
  function calendarioDaAgenda(el, espacos, mem, recarregar, ligacoes, trabalhador) {
    mem.visao = VISOES.some(([k]) => k === mem.visao) ? mem.visao : 'mes'; mem.ref ||= chaveDia(new Date()); mem.filtro = FILTROS.some(([k]) => k === mem.filtro) ? mem.filtro : 'all'; mem.busca ||= '';
    let eventos = [], visiveis = [], janela = null, senha = 0, excedeu = false, pausado = !!trabalhador?.pausado;
    desmontarAnterior?.();
    const camada = A.criarCamada(() => document.querySelector('#agenda-novo'));
    const nomeDoEspaco = (id) => espacos.find((e) => e.id === id)?.nome || '—';
    const ctx = { camada, espacos, ligacoes, nomeDoEspaco, eventosDoDia: (k) => visiveis.filter((e) => e.data === k), atualizar: () => carregar(),
      abrirDia: (k, origem) => A.painelDoDia(ctx, k, origem), abrirEvento: (ev, origem) => (ev.origem === 'item' ? A.detalhesDoItem(ctx, ev, origem) : A.detalhesDaRotina(ctx, ev, origem)),
      abrirItem: (item) => A.detalhesDoItem(ctx, eventoDoItem(item)), editarRotina: (r) => ligacoes.abrirFormulario(espacos, r, recarregar), abrirRotinaCompleta: (r) => ligacoes.abrirRotina(r, espacos, recarregar),
      novoItem: (o = {}) => formulario(o) };
    function escolherRotina(tipo, data, inicio) {
      if (!espacos.length) { camada.avisar(tr('Testes e agentes precisam de um projeto. Crie um em Projetos.'), { rotulo: 'Ir para Projetos', fn: () => mostrar('projetos') }); return; }
      camada.fecharPainel(false); ligacoes.abrirFormulario(espacos, null, recarregar, { quando: `${data}T${inicio}`, tipo: tipo === 'qa' ? 'smoke' : 'orquestracao-agentes' });
    }
    function escolherTesteQA(data, inicio) {
      camada.abrirPainel(tr('TESTE DE QA'),
        h('div', { class: 'ag-painel-miolo ag-escolha-qa' },
          h('h2', {}, tr('Como será o teste?')),
          h('p', { class: 'ag-dica' }, tr('Um teste manual é um compromisso na agenda. Uma automação só executa uma capability declarada no projeto.')),
          h('button', { type: 'button', class: 'ag-primario', id: 'agenda-teste-manual',
            onclick: () => formulario({ tipo: 'manual', data, inicio }) }, tr('Planejar teste manual')),
          h('button', { type: 'button', class: 'ag-discreto', id: 'agenda-teste-automatico',
            onclick: () => escolherRotina('qa', data, inicio) }, tr('Agendar execução automatizada'))));
    }
    function formulario({ tipo = 'meeting', data = chaveDia(dataDaChave(mem.ref)), inicio = '09:00', existente = null }) {
      if (tipo === 'qa' && !existente) return escolherTesteQA(data, inicio);
      if (tipo === 'agent' && !existente) return escolherRotina(tipo, data, inicio);
      camada.abrirPainel(tr(existente ? 'EDITAR AGENDAMENTO' : 'NOVO AGENDAMENTO'), A.formularioDeItem({ camada, espacos, existente, tipo, data, inicio, espacoPadrao: estado.espaco?.id || '', aoCancelar: () => camada.fecharPainel(), aoEscolherRotina: escolherRotina,
        aoSalvar: async (item, editou, convidar) => { mem.ref = item.data; carregar(); ctx.abrirItem(item); camada.avisar(tr(editou ? 'Agendamento atualizado.' : 'Agendamento criado.')); if (convidar && (await chamar(() => api.agendaConvite(item.id)))) camada.avisar(tr('Convite aberto no seu programa de e-mail. Confirme o envio por lá.')); } }));
    }
    const icone = (nome, rotulo, fn, id) => h('button', { type: 'button', class: 'ag-icone', id, title: tr(rotulo), 'aria-label': tr(rotulo), onclick: fn }, ico(nome, 17));
    const rotuloMes = h('div', { class: 'ag-sobre' }); const titulo = h('h1', { class: 'ag-titulo-mes', 'aria-live': 'polite' });
    const passo = (n) => { const r = dataDaChave(mem.ref); return mem.visao === 'mes' ? new Date(r.getFullYear(), r.getMonth() + n, 1) : somarDias(r, n * (mem.visao === 'semana' ? 7 : 1)); };
    const ir = (d) => { mem.ref = chaveDia(d); carregar(); };
    const vistas = h('div', { class: 'ag-vistas', role: 'group', 'aria-label': tr('Visualização') }, VISOES.map(([k, t]) => h('button', { type: 'button', 'data-vista': k, 'aria-pressed': String(mem.visao === k), class: mem.visao === k ? 'ativa' : null, onclick: () => { mem.visao = k; for (const b of vistas.children) { b.classList.toggle('ativa', b.dataset.vista === k); b.setAttribute('aria-pressed', String(b.dataset.vista === k)); } carregar(); } }, tr(t))));
    const novo = h('button', { type: 'button', class: 'ag-criar', id: 'agenda-novo', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: tr('Criar agendamento'), 'aria-label': tr('Criar agendamento'), onclick: () => camada.abrirMenu(novo, (t) => (t === 'agent' ? escolherRotina(t, chaveDia(dataDaChave(mem.ref)), '09:00') : t === 'qa' ? escolherTesteQA(chaveDia(dataDaChave(mem.ref)), '09:00') : formulario({ tipo: t }))) }, ico('plus', 17), h('span', { class: 'ag-criar-texto' }, tr('Novo')));
    const filtros = h('div', { class: 'ag-filtros', role: 'group', 'aria-label': tr('Filtrar por tipo') }, FILTROS.map(([k, t]) => h('button', { type: 'button', class: 'ag-filtro' + (mem.filtro === k ? ' ativo' : ''), 'data-filtro': k, 'aria-pressed': String(mem.filtro === k), onclick: () => { mem.filtro = k; for (const b of filtros.children) { b.classList.toggle('ativo', b.dataset.filtro === k); b.setAttribute('aria-pressed', String(b.dataset.filtro === k)); } pintar(); } }, h('i', { class: 'ag-ponto' }), tr(t))));
    const busca = h('input', { id: 'agenda-busca', type: 'search', placeholder: tr('Pesquisar'), 'aria-label': tr('Pesquisar'), value: mem.busca }); busca.addEventListener('input', () => { mem.busca = busca.value.trim(); pintar(); });
    const pausa = icone(pausado ? 'play' : 'pause', pausado ? 'Retomar todos os agendamentos' : 'Pausar todos os agendamentos', async () => { if (await chamar(() => api.workerPausa(!pausado))) recarregar(); }, 'agenda-pausa'); pausa.setAttribute('aria-pressed', String(pausado));
    const aviso = h('p', { class: 'ag-nota', hidden: true }, tr('Algumas rotinas por intervalo mostram só os primeiros horários.'));
    const palco = h('div', { class: 'ag-palco', id: 'agenda-palco', role: 'region', 'aria-label': tr('Calendário interativo') });
    const raiz = h('div', { class: 'ag-tela', id: 'agenda-calendario' },
      h('div', { class: 'ag-topo' }, h('div', { class: 'ag-heroi' }, h('div', {}, rotuloMes, titulo), h('div', { class: 'ag-ferramentas' }, h('div', { class: 'ag-setas' }, icone('chevronLeft', 'Período anterior', () => ir(passo(-1)), 'agenda-anterior'), h('button', { type: 'button', class: 'ag-hoje', id: 'agenda-hoje', onclick: () => ir(hoje()) }, tr('Hoje')), icone('chevronRight', 'Próximo período', () => ir(passo(1)), 'agenda-proximo')), vistas, novo))),
      h('div', { class: 'ag-subbarra' }, filtros, h('div', { class: 'ag-barra-direita' }, h('label', { class: 'ag-busca', title: tr('Pesquisar') }, ico('search', 14), busca), pausa, h('span', { class: 'ag-fuso' }, rotuloDoFuso()))), palco, aviso);
    el.append(raiz);
    function pintar() {
      if (!janela) return; const { dias, ref, semanas } = janela; const q = mem.busca.toLocaleLowerCase(idiomaData());
      // Só o projeto em exibição (e os itens pessoais, sem projeto); sem projeto selecionado, mostra tudo.
      const doProjeto = (e) => !estado.espaco || !e.bruto.espacoId || e.bruto.espacoId === estado.espaco.id;
      visiveis = eventos.filter((e) => doProjeto(e) && (mem.filtro === 'all' || TIPOS[e.tipo].grupo === mem.filtro) && (!q || `${e.titulo} ${e.descricao} ${e.bruto.espacoId ? nomeDoEspaco(e.bruto.espacoId) : ''} ${tr(TIPOS[e.tipo].rotulo)}`.toLocaleLowerCase(idiomaData()).includes(q)));
      const porDia = new Map(); for (const e of visiveis) { if (!porDia.has(e.data)) porDia.set(e.data, []); porDia.get(e.data).push(e); }
      const t = titulos(mem.visao, ref, dias); rotuloMes.textContent = t.sobre; titulo.replaceChildren(`${t.nome} `, h('em', {}, t.ano));
      const compacto = matchMedia('(max-height: 750px)').matches; const passo = compacto ? 23 : 26; const area = (palco.clientHeight - (compacto ? 32 : 41)) / semanas - (compacto ? 35 : 46); // altura útil da célula
      const cabem = { todos: Math.max(1, Math.floor((area + 3) / passo)), comMais: Math.max(1, Math.floor((area - 20 + 3) / passo)) };
      palco.replaceChildren(...(mem.visao === 'mes' ? mes(dias, ref, semanas, porDia, cabem, ctx) : [linhaDoTempo(dias, porDia, mem.visao, ctx)])); aviso.hidden = !excedeu;
    }
    async function carregar() {
      const minha = ++senha; const ref = dataDaChave(mem.ref); const { dias, semanas } = diasDaVisao(mem.visao, ref);
      const de = dias[0], ate = dias[dias.length - 1]; const iso = (d, h24) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (h24 ? 1 : 0)); x.setSeconds(h24 ? 0 : -1); return A.isoComDesvio(x); };
      const [rotinas, itens] = await Promise.all([espacos.length ? chamar(() => api.agendaListar(undefined, iso(de, false), iso(ate, true))) : [], chamar(() => api.agendaItens(undefined, chaveDia(de), chaveDia(ate)))]);
      if (minha !== senha) return; if (!rotinas || !itens) { janela = null; eventos = []; palco.replaceChildren(DS.falhaConsulta('agenda')); return; }
      excedeu = rotinas.some((r) => (r.horarios || []).length >= LIMITE_DE_HORARIOS);
      eventos = ordenar([...itens.map(eventoDoItem), ...rotinas.flatMap(eventosDaRotina)]); janela = { dias, ref, semanas }; pintar();
    }
    // Lembrete visual: com a tela aberta, item com lembrete e horário igual ao de agora gera um aviso (uma vez por item e horário).
    const avisados = new Set();
    const lembrar = async () => {
      if (!raiz.isConnected) { desmontarAnterior?.(); return; }
      const agora = new Date(); const dia = chaveDia(agora); const hhmm = `${pad(agora.getHours())}:${pad(agora.getMinutes())}`;
      for (const it of (await chamarSemAviso(() => api.agendaItens(undefined, dia, dia))) || []) { const k = `${it.id}:${it.data}:${it.inicio}`; if (it.lembrete && it.estado === 'PLANEJADO' && it.data === dia && it.inicio === hhmm && !avisados.has(k)) { avisados.add(k); camada.avisar(`${tr('Agora')} · ${it.titulo}`); } }
    };
    const relogio = setInterval(lembrar, 15000);
    function atalho(e) { // N: novo agendamento, fora de campos de texto e de diálogos.
      if (!raiz.isConnected || e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) return;
      e.preventDefault(); formulario({});
    }
    document.addEventListener('keydown', atalho);
    let ro = null; desmontarAnterior = () => { clearInterval(relogio); document.removeEventListener('keydown', atalho); ro?.disconnect(); camada.destruir(); desmontarAnterior = null; };
    if (typeof ResizeObserver === 'function') { let l = 0, a = 0; ro = new ResizeObserver(() => { if (!palco.isConnected) { return; } if (palco.clientWidth !== l || palco.clientHeight !== a) { l = palco.clientWidth; a = palco.clientHeight; pintar(); } }); ro.observe(palco); }
    carregar();
    // Entrada pelo catálogo Testes › Fluxos de QA: abrir uma única vez a configuração editável.
    const fluxoPendente = A.fluxoPendente; delete A.fluxoPendente;
    if (fluxoPendente) {
      requestAnimationFrame(() => { if (raiz.isConnected && fluxoPendente.acao === 'editar') ligacoes.abrirFluxoSalvo(espacos, fluxoPendente.fluxo || { espacoId: fluxoPendente.espacoId }, recarregar); else if (raiz.isConnected && fluxoPendente.fluxo) ligacoes.abrirFormulario(espacos, null, recarregar, { tipo: 'orquestracao-agentes', modoTela: true, nome: fluxoPendente.fluxo.nome, fluxoVisual: fluxoPendente.fluxo.fluxoVisual }); });
      return;
    }
    const modeloPendente = A.MODELOS_DE_FLUXO.find(m => m.id === A.modeloPendente);
    delete A.modeloPendente;
    if (modeloPendente) {
      if (!espacos.length) camada.avisar(tr('Crie ou selecione um projeto antes de configurar um fluxo.'));
      else {
        // A rota Testes -> Agenda termina de inserir a tela depois deste método.
        // Abrir antes disso procuraria um canvas ainda desconectado do DOM.
        const abrirAoMontar = (tentativa = 0) => {
          if (raiz.isConnected && document.getElementById('agenda-calendario') === raiz) {
            ligacoes.abrirFormulario(espacos, null, recarregar, { modeloId: modeloPendente.id, tipo: modeloPendente.tipo });
          } else if (tentativa < 20) {
            requestAnimationFrame(() => abrirAoMontar(tentativa + 1));
          }
        };
        requestAnimationFrame(() => abrirAoMontar());
      }
    }
  }
  return { calendarioDaAgenda, desmontarCalendario: () => desmontarAnterior?.() };
})());
