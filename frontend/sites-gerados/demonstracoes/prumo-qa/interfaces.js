'use strict';
// Integração isolada das telas aprovadas. Conteúdo importado é dado, nunca código.
(() => {
  const asset = (nome) => 'assets/agentes/' + nome;
  const button = (texto, fn, attrs = {}) => h('button', { type: 'button', class: 'acao', onclick: fn, ...attrs }, texto);
  const field = (rotulo, input) => h('label', { class: 'v36-field' }, h('span', {}, rotulo), input);
  const note = (texto) => h('p', { class: 'suave' }, texto);
  const previewNotice = 'Prévia local: não executa, não se conecta ao MCP e não altera as políticas do núcleo.';
  const palette = ['#7abaff', '#80ddda', '#bea1f8', '#ffba90', '#a7de82', '#ffa1bf', '#f2d38c', '#99b8ff'];
  const variants = [0, 2, 3, 4, 5, 1, 6, 7];
  // Retrato vivo: respiração e microviradas próprias, halo na cor do agente e varredura holográfica.
  // large: perfil e Cérebro; sem ele, o tamanho da lista. Movimento visual, sem articulação facial.
  function portrait(index, large = false) {
    const el = h('div', { class: 'v36-portrait' + (large ? ' large' : ''), 'data-motion': index % 6 },
      h('span', { class: 'v36-retrato-halo', 'aria-hidden': 'true' }),
      h('span', { class: 'v36-retrato-3d' }, h('img', { src: asset('avatar-' + variants[index % 8] + '.webp'), alt: '', draggable: false }), h('span', { class: 'v36-retrato-scan', 'aria-hidden': 'true' })));
    el.style.setProperty('--face-color', palette[index % 8]);
    el.style.setProperty('--face-duration', (5 + index * .47) + 's');
    el.style.setProperty('--face-delay', (-index * .67) + 's');
    return el;
  }
  // Campo neural decorativo: pontos, sinapses e, no Cérebro, conexões do rosto aos neurônios com impulsos.
  function neural(el, opcoes = {}) {
    const cv = h('canvas', { class: 'v36-neural', 'aria-hidden': 'true' }); el.prepend(cv);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)'); let connected = false; let pending = 0; let ultimo = 0;
    const n = opcoes.pontos || 70;
    const points = Array.from({ length: n }, (_, i) => ({ x: ((i * 73 + 17) % 997) / 997, y: ((i * 137 + 11) % 991) / 991, phase: i * 1.71, z: .4 + ((i * 29) % 10) / 16 }));
    const claro = () => !opcoes.escuro && (document.documentElement.dataset.tema === 'claro' || (document.documentElement.dataset.tema !== 'escuro' && matchMedia('(prefers-color-scheme: light)').matches));
    function draw(t) {
      if (cv.isConnected) connected = true;
      if (connected && !cv.isConnected) return;
      if (!cv.isConnected) { if (++pending < 10) requestAnimationFrame(draw); return; }
      if (document.hidden) { requestAnimationFrame(draw); return; }
      if (ultimo && t - ultimo < 32) { requestAnimationFrame(draw); return; } // 30 quadros por segundo bastam para o campo neural
      ultimo = t;
      const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, 1.5), ctx = cv.getContext('2d');
      if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
      const time = reduced.matches ? 0 : t * .00015, light = claro(); const base = light ? '43,98,184' : '120,175,255';
      const p = points.map((q) => ({ x: q.x * r.width + Math.sin(time + q.phase) * 14 * q.z, y: q.y * r.height + Math.cos(time * 1.2 + q.phase) * 11 * q.z, z: q.z }));
      ctx.lineWidth = .7;
      p.forEach((a, i) => { for (let j = i + 1; j < p.length; j++) { const dist = Math.hypot(a.x - p[j].x, a.y - p[j].y); if (dist < 140) { ctx.strokeStyle = `rgba(${base},${(1 - dist / 140) * (light ? .16 : .24)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(p[j].x, p[j].y); ctx.stroke(); } }
        ctx.fillStyle = `rgba(${light ? '43,98,184' : '160,205,255'},${(.3 + .35 * Math.sin(time * 3 + i)) * a.z})`; ctx.beginPath(); ctx.arc(a.x, a.y, i % 5 ? 1 : 2.1, 0, Math.PI * 2); ctx.fill(); });
      if (el.classList.contains('v36-brain')) {
        const face = el.querySelector('.v36-brain-face')?.getBoundingClientRect();
        if (face) el.querySelectorAll('.v36-neuron').forEach((node, i) => {
          const pto = node.querySelector('.v36-neuron-ponto') || node; const box = pto.getBoundingClientRect(); const fx = face.left + face.width / 2 - r.left, fy = face.top + face.height * .42 - r.top;
          const x2 = box.left + box.width / 2 - r.left, y2 = box.top + box.height / 2 - r.top, ang = Math.atan2(y2 - fy, x2 - fx), x1 = fx + Math.cos(ang) * face.width * .2, y1 = fy + Math.sin(ang) * face.height * .24; const cor = node.dataset.cor || '#76b5f2';
          const ativo = node.getAttribute('aria-pressed') === 'true';
          ctx.strokeStyle = cor + (ativo ? 'dd' : '77'); ctx.lineWidth = ativo ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(x1, y1); const mx = (x1 + x2) / 2; ctx.bezierCurveTo(mx, y1, mx, y2, x2, y2); ctx.stroke();
          for (const k0 of [0, .5]) { const k = reduced.matches ? .5 : (time * 2.4 + i * .17 + k0) % 1, u = 1 - k;
            const bx = u * u * u * x1 + 3 * u * u * k * mx + 3 * u * k * k * mx + k * k * k * x2, by = u * u * u * y1 + 3 * u * u * k * y1 + 3 * u * k * k * y2 + k * k * k * y2;
            ctx.fillStyle = cor; ctx.shadowColor = cor; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(bx, by, ativo ? 2.8 : 2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
        });
      }
      if (!reduced.matches) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  async function download(name, value, type = 'application/json') {
    const kind = type.startsWith('text/csv') ? 'metricas-csv' : name.includes('metricas') ? 'metricas-json' : 'agente';
    const r = await chamar(() => api.exportarTela(kind, value));
    if (r?.exported) avisar('Arquivo exportado.');
  }

  // ---------------- Ícones do protótipo aprovado ----------------
  const NS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, ...filhos) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v); for (const f of filhos.flat()) if (f) e.append(f); return e; }
  const R = (x, y, w, hh, rx) => ['rect', { x, y, width: w, height: hh, rx }];
  const C = (cx, cy, r) => ['circle', { cx, cy, r }];
  const D = (d) => ['path', { d }];
  const ICONES = {
    testes: [D('M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3')],
    agentes: [R(4, 8, 16, 12, 3), D('M12 8V4M9 14h.01M15 14h.01')],
    logs: [D('M4 6h16M4 12h16M4 18h10')],
    metricas: [D('M13 2 5 13h6l-1 9 9-13h-6l1-7Z')],
    historico: [D('M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2')],
    mais: [D('M12 5v14M5 12h14')],
    busca: [D('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4')],
    pessoa: [D('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c0-3.4 3.4-5.5 7.5-5.5s7.5 2.1 7.5 5.5')],
    mensagem: [D('M4 5h16v11H8l-4 4z')],
    engrenagem: [D('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'), D('M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z')],
    faisca: [D('m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z'), D('m19 16 .7 1.3L21 18l-1.3.7L19 20l-.7-1.3L17 18l1.3-.7L19 16Z')],
    enviar: [D('M12 19V5M5 12l7-7 7 7')],
    voz: [D('M11 5 6 9H3v6h3l5 4V5Z'), D('M15.5 8.5a5 5 0 0 1 0 7'), D('M18.5 5.5a9 9 0 0 1 0 13')],
    copiar: [R(9, 9, 11, 11, 2), D('M5 15V6a2 2 0 0 1 2-2h9')],
    microfone: [D('M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z'), D('M19 11a7 7 0 0 1-14 0M12 18v3')],
    fone: [D('M4 14v-2a8 8 0 0 1 16 0v2'), D('M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5Z')],
    clipe: [D('M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l8.57-8.57a4 4 0 1 1 5.66 5.66l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48')],
    escudo: [D('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z')],
    encaixar: [R(3, 4, 18, 16, 2), D('M14 4v16M8 12h3m-2-2 2 2-2 2')],
    soltar: [R(3, 4, 18, 16, 2), D('M14 4v16M19 12h-8m2-2-2 2 2 2')],
    fechar: [D('M6 6l12 12M18 6L6 18')],
    filtro: [D('M4 7h16M7 12h10M10 17h4'), C(8, 7, 2), C(16, 12, 2)],
    graficos: [D('M4 5h16M4 12h16M4 19h16M8 2v6M16 9v6M9 16v6')],
    baixar: [D('M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4')],
    documento: [D('M6 3h10l4 4v14H6zM15 3v5h5M9 13h8M9 17h6')],
    execucao: [C(12, 12, 9), D('m10 8 6 4-6 4z')],
    permissao: [D('m12 3 8 3v6c0 5-3 8-8 9-5-1-8-4-8-9V6z')],
    projeto: [D('M3 7h7l2 2h9v11H3z')],
    evidencia: [D('M6 3h10l4 4v14H6zM15 3v5h5M9 13h8M9 17h6')],
    revisao: [D('M4 7h16v12H4zM8 11h8M8 15h5')],
    agente: [R(4, 8, 16, 12, 3), D('M12 8V4M9 14h.01M15 14h.01')],
    voltar: [D('m9 14-5-5 5-5M4 9h11a5 5 0 0 1 0 10h-6')],
    pasta: [D('M3 6h6l2 3h10v11H3z'), D('M3 11h18')],
    lixeira: [D('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6')],
    polegarCima: [D('M14 9V5a3 3 0 0 0-3-3L7 11v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3Z'), D('M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3')],
    polegarBaixo: [D('M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3Z'), D('M17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3')]
  };
  function icone(nome, tam = 16) { return sv('svg', { class: 'v36-icone', viewBox: '0 0 24 24', width: tam, height: tam, 'aria-hidden': 'true', focusable: 'false' }, ICONES[nome].map(([t, a]) => sv(t, a))); }
  const alca = () => sv('svg', { class: 'v36-icone', viewBox: '0 0 14 30', width: 14, height: 30, 'aria-hidden': 'true' }, sv('path', { d: 'M5 10 2 15l3 5M9 10l3 5-3 5' }));
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const local = () => (PrumoI18n.idioma === 'en' ? 'en-US' : 'pt-BR');
  const diaIso = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const hms = (iso) => new Date(iso).toLocaleTimeString(local(), { hour12: false });
  // Todo detalhe abre no modal do Design System (cabeçalho, ×, rolagem e rodapé fixo); o conteúdo é montado por quem chama.
  function caixa(titulo, conteudo, { tamanho = 'md', subtitulo } = {}) {
    return DS.modal(titulo, conteudo, { tamanho, subtitulo });
  }

  // ---------------- Casca: tela atual, espaço reservado ao canto superior direito ----------------
  let telaAnterior = null;
  function medirTopo() { const t = document.querySelector('.topo-direita'); if (t) document.documentElement.style.setProperty('--v36-topo', Math.ceil(t.getBoundingClientRect().width + 34) + 'px'); }
  function marcarTela() {
    const aba = estado.aba; document.body.dataset.tela = aba; medirTopo(); if (aba !== 'agentes') document.querySelectorAll('.v36a-ceu').forEach((c) => c.remove());
    if (aba !== telaAnterior) { telaAnterior = aba; flutuante?.trocouTela(aba); }
  }

  // ---------------- Conversa do Orchestrator: um único DOM no Início e no painel ----------------
  // Nomes originais de fantasia; só mudam tom e ritmo de uma voz já instalada no Windows (sem imitar ninguém).
  const PERSONAGENS = {
    padrao: { nome: 'Voz normal', tom: 1, ritmo: 1 },
    narradora: { nome: 'Narradora', tom: 1.08, ritmo: 0.93 },
    robo: { nome: 'Robô', tom: 0.5, ritmo: 0.9 },
    crianca: { nome: 'Criança', tom: 1.75, ritmo: 1.1 },
    grave: { nome: 'Grave', tom: 0.6, ritmo: 0.92 },
    ligeira: { nome: 'Ligeira', tom: 1.1, ritmo: 1.35 },
    mago: { nome: 'Mago ancião', tom: 0.55, ritmo: 0.8 },
    aprendiz: { nome: 'Aprendiz de magia', tom: 1.45, ritmo: 1.15 },
    serpente: { nome: 'Serpente sutil', tom: 0.85, ritmo: 0.86 },
    regente: { nome: 'Regente do Norte', tom: 0.7, ritmo: 0.9 },
    rainha: { nome: 'Rainha do Gelo', tom: 1.18, ritmo: 0.92 },
    corvo: { nome: 'Corvo de três olhos', tom: 0.78, ritmo: 0.95 },
    dragao: { nome: 'Sopro de dragão', tom: 0.45, ritmo: 0.78 },
    heredeiro: { nome: 'Herdeiro do trono', tom: 1.0, ritmo: 1.05 }
  };
  const QUEM_FALA = { voce: 'Você', local: 'Prumo Orchestrator', claude: 'Claude Code', codex: 'Codex', copilot: 'GitHub Copilot', gemini: 'Gemini CLI', chatgpt: 'ChatGPT', mesa: 'Mesa de IAs' };
  /** Personagem que cada um usa enquanto a pessoa não escolher outro. */
  const PERSONAGEM_POR_QUEM = { local: 'mago', claude: 'regente', codex: 'serpente', copilot: 'corvo', gemini: 'rainha', chatgpt: 'heredeiro', mesa: 'dragao' };
  const vozDoChat = (() => {
    const CHAVE = 'prumo.voz';
    const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch { return {}; } };
    let prefs = { lerRespostas: false, vozes: {}, ...ler() }; prefs.vozes ||= {};
    const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch { /* preferência só desta sessão */ } };
    const temVoz = 'speechSynthesis' in window;
    const idioma = () => (PrumoI18n.idioma === 'en' ? 'en' : 'pt');
    const vozesDoSistema = () => (temVoz ? speechSynthesis.getVoices() : []);
    /** Voz escolhida para quem fala; sem escolha, a primeira do idioma da interface. */
    function vozDe(quem) { const nome = prefs.vozes[quem]?.voz; return vozesDoSistema().find((v) => v.name === nome) || vozesDoSistema().find((v) => v.lang.toLowerCase().startsWith(idioma())) || null; }
    /** Velocidade e tonalidade: o ajuste fino da pessoa vale sobre o do personagem. */
    const ajusteDe = (quem) => { const v = prefs.vozes[quem] || {}; const p = PERSONAGENS[v.personagem || PERSONAGEM_POR_QUEM[quem] || 'padrao'] || PERSONAGENS.padrao; return { tom: v.tom ?? p.tom, ritmo: v.ritmo ?? p.ritmo }; };
    const personagemDe = (quem) => prefs.vozes[quem]?.personagem || PERSONAGEM_POR_QUEM[quem] || 'padrao';
    let atual = null;
    /** Fala o texto com a voz e o personagem de quem fala; a promessa termina quando a fala acaba, é interrompida ou falha. */
    function falar(texto, quem = 'local') {
      if (!temVoz || !String(texto || '').trim()) return Promise.resolve();
      return new Promise((ok) => {
        try {
          const u = new SpeechSynthesisUtterance(String(texto)); const v = vozDe(quem); const p = ajusteDe(quem);
          if (v) u.voice = v; u.lang = v?.lang || (idioma() === 'en' ? 'en-US' : 'pt-BR'); u.pitch = p.tom; u.rate = p.ritmo;
          const fim = () => { clearTimeout(limite); if (atual === u) atual = null; ok(); };
          const limite = setTimeout(fim, 30000 + u.text.length * 90);
          u.onend = fim; u.onerror = fim; atual = u; speechSynthesis.speak(u);
        } catch { ok(); }
      });
    }
    const parar = () => { if (temVoz) speechSynthesis.cancel(); atual = null; };
    function definir(quem, campo, valor) { prefs.vozes[quem] = { ...prefs.vozes[quem], [campo]: valor || undefined }; salvar(); }
    function lerRespostas(ligado) { if (ligado === undefined) return !!prefs.lerRespostas; prefs.lerRespostas = !!ligado; salvar(); if (!ligado) parar(); return prefs.lerRespostas; }
    /** A voz do Prumo e a leitura em voz alta também ficam nas preferências gerais; as vozes de cada IA continuam nesta janela. */
    function sincronizarComPreferencias(ia = {}) {
      if (!ia || typeof ia !== 'object') return;
      if (typeof ia.voz === 'string' && ia.voz) definir('local', 'voz', ia.voz);
      if (typeof ia.vozPersonagem === 'string' && ia.vozPersonagem) definir('local', 'personagem', ia.vozPersonagem);
      if (typeof ia.vozRitmo === 'number') definir('local', 'ritmo', ia.vozRitmo);
      if (typeof ia.vozTom === 'number') definir('local', 'tom', ia.vozTom);
      if (typeof ia.lerRespostas === 'boolean') lerRespostas(ia.lerRespostas);
    }

    // ---------------- Microfone: grava, corta no silêncio e entrega fala mono de 16 kHz ----------------
    /** Grava uma fala. `silencioMs` > 0 encerra sozinho depois da pausa; `parar()` encerra na hora. Devolve { parar, pronto } e `pronto` resolve com o áudio (ou null se não houve fala). */
    async function gravar({ silencioMs = 0, maximoMs = 55000, aoNivel } = {}) {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      const contexto = new AudioContext({ sampleRate: 16000 }); const analisador = contexto.createAnalyser(); analisador.fftSize = 1024;
      contexto.createMediaStreamSource(fluxo).connect(analisador);
      const gravador = new MediaRecorder(fluxo); const pedacos = []; gravador.ondataavailable = (e) => { if (e.data.size) pedacos.push(e.data); };
      const amostra = new Float32Array(analisador.fftSize); let falou = false, tempoFalado = 0, ultimaFala = Date.now(); const inicio = Date.now();
      let encerrar; const pronto = new Promise((ok) => { encerrar = ok; });
      const medidor = setInterval(() => {
        analisador.getFloatTimeDomainData(amostra); const nivel = Math.sqrt(amostra.reduce((s, x) => s + x * x, 0) / amostra.length); aoNivel?.(nivel);
        if (nivel > 0.02) { tempoFalado += 100; ultimaFala = Date.now(); if (tempoFalado >= 400) falou = true; } // um estalo ou ruído curto não conta como fala
        if (Date.now() - inicio > maximoMs || (silencioMs && falou && Date.now() - ultimaFala > silencioMs) || (silencioMs && !falou && Date.now() - inicio > 12000)) parar();
      }, 100);
      function parar() { if (gravador.state !== 'inactive') gravador.stop(); }
      gravador.onstop = async () => {
        clearInterval(medidor); fluxo.getTracks().forEach((t) => t.stop());
        try { encerrar(falou ? Float32Array.from((await contexto.decodeAudioData(await new Blob(pedacos).arrayBuffer())).getChannelData(0)) : null); } catch { encerrar(null); } finally { void contexto.close(); }
      };
      gravador.start(); return { parar, pronto };
    }

    /** Transcrição local. Na primeira vez pede autorização para baixar o modelo; devolve null se a pessoa recusar. */
    async function transcrever(audio, aoEstado) {
      const e = await chamar(api.vozEstado); if (!e) return null;
      if (!e.pronto || !transcrever.quente) { aoEstado?.(e.pronto ? 'carregando' : 'baixando'); const p = await chamar(api.vozPreparar); if (!p || p.cancelado) return null; transcrever.quente = true; }
      aoEstado?.('transcrevendo');
      const r = await chamar(() => api.vozTranscrever(audio, idioma())); return r ? r.texto : null;
    }
    return { PERSONAGENS, temVoz, vozesDoSistema, vozDe, ajusteDe, definir, prefs: () => prefs, personagemDe, falar, parar, lerRespostas, sincronizarComPreferencias, gravar, transcrever, microfone: !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' };
  })();
  const TOPICOS = {
    tests: { rot: 'Meus testes', icone: 'testes', pergunta: 'execuções e falhas recentes', aba: 'execucoes', rota: 'Execuções' },
    agents: { rot: 'Agentes', icone: 'agentes', texto: 'Os agentes são as especializações do núcleo. Em Agentes você consulta cada uma e ajusta as permissões do projeto.', aba: 'agentes', rota: 'Agentes' },
    logs: { rot: 'Investigar logs', icone: 'logs', pergunta: 'erros e falhas', aba: 'logs', rota: 'Logs' },
    metrics: { rot: 'Métricas', icone: 'metricas', situacao: true, aba: 'metricas', rota: 'Métricas' },
    history: { rot: 'Logs', icone: 'historico', texto: 'Os Logs reúnem as atividades observadas pelo núcleo, ao vivo e com filtros.', aba: 'logs', rota: 'Logs' }
  };
  function topicoDe(q) {
    const x = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (/log|erro|falh|failure|trace/.test(x)) return 'logs'; if (/hist|aconteceu|atividade|timeline/.test(x)) return 'history';
    if (/metric|graf|chart|dashboard/.test(x)) return 'metrics'; if (/agente|agent|orquest|mcp/.test(x)) return 'agents';
    if (/teste|test|execu|run|pass|fail|block/.test(x)) return 'tests'; return null;
  }
  // Com quem a pessoa fala: o Orchestrator local (direto), uma IA externa autorizada (consulta o Prumo pelo MCP) ou a Mesa (2 ou mais dessas IAs conversando entre si, com o Orquestrador mediando).
  const INTERLOCUTORES = { local: { nome: 'Prumo Orchestrator', marca: 'P' }, claude: { nome: 'Claude Code', marca: 'C' }, codex: { nome: 'Codex', marca: 'X' }, copilot: { nome: 'GitHub Copilot', marca: 'G' }, gemini: { nome: 'Gemini CLI', marca: '✦' }, chatgpt: { nome: 'ChatGPT', marca: 'O' }, mesa: { nome: 'Mesa de IAs', marca: '⇄' } };
  const MODO_DO_INTERLOCUTOR = { LOCAL: 'local', CLAUDE: 'claude', CODEX: 'codex', COPILOT: 'copilot', GEMINI: 'gemini', CHATGPT: 'chatgpt', MESA: 'mesa' };
  /** Desenha o texto da resposta com markdown simples (negrito, código, listas, títulos, blocos e tabelas), sem HTML: tudo vira nós de texto. */
  function desenharTexto(el, texto) {
    const inline = (alvo, t) => { for (const parte of String(t).split(/(\*\*[^*]+\*\*|`[^`]+`)/)) { if (!parte) continue; if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) alvo.append(h('strong', {}, parte.slice(2, -2))); else if (parte.startsWith('`') && parte.endsWith('`') && parte.length > 2) alvo.append(h('code', {}, parte.slice(1, -1))); else alvo.append(parte); } };
    const linhas = String(texto).replace(/\r/g, '').split('\n'); const saida = []; let lista = null, bloco = null, paragrafo = null;
    const fecharLista = () => { lista = null; }; const fecharParagrafo = () => { paragrafo = null; };
    for (const linha of linhas) {
      if (/^\s*```/.test(linha)) { if (bloco) { bloco = null; } else { fecharLista(); fecharParagrafo(); bloco = h('pre', { class: 'v36c-codigo' }, h('code', {})); saida.push(bloco); } continue; }
      if (bloco) { bloco.firstChild.append(linha + '\n'); continue; }
      const item = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(linha);
      if (item) { fecharParagrafo(); const ordenada = !!item[1]; if (!lista || lista.tagName !== (ordenada ? 'OL' : 'UL')) { lista = h(ordenada ? 'ol' : 'ul', {}); saida.push(lista); } const li = h('li', {}); inline(li, item[2]); lista.append(li); continue; }
      if (/^\s*\|.*\|\s*$/.test(linha)) { fecharLista(); fecharParagrafo(); if (!/^[\s|:-]+$/.test(linha)) { const anterior = saida.at(-1); const tabela = anterior?.classList?.contains('v36c-tabela') ? anterior : h('div', { class: 'v36c-tabela' }); if (tabela !== anterior) saida.push(tabela); tabela.append(h('div', {}, ...linha.trim().replace(/^\||\|$/g, '').split('|').map((c) => { const celula = h('span', {}); inline(celula, c.trim()); return celula; }))); } continue; }
      const titulo = /^\s*#{1,4}\s+(.*)$/.exec(linha);
      if (titulo) { fecharLista(); fecharParagrafo(); const t = h('p', { class: 'v36c-subtitulo' }); inline(t, titulo[1]); saida.push(t); continue; }
      if (!linha.trim()) { fecharLista(); fecharParagrafo(); continue; }
      fecharLista(); if (!paragrafo) { paragrafo = h('p', {}); saida.push(paragrafo); } else paragrafo.append(h('br')); inline(paragrafo, linha.trim());
    }
    el.classList.add('md'); el.replaceChildren(...saida);
  }
  const conversa = (() => {
    let el = null, msgs, anunciador, entrada, enviar, emUso, seletorAgente, interlocutores, linhaConexao, interlocutor = 'local', rodapeTexto, fila = Promise.resolve(), primeira = true, projeto, versao = 0, roster = null, historico = [], pendente = null, chipPermissao, popPermissao, linhaAnexos, resumoPermissao = null, anexosPendentes = [];
    // ---------------- Histórico de conversas ----------------
    let botaoHistorico, painelHistorico, conversasDoHistorico = [], conversaSelecionada = null;
    const nomeIa = () => estado.prefs?.ia?.nome || 'Prumo';
    // Acompanha o fim da conversa, mas deixa em paz quem subiu para reler (só desce se já estava perto do fim ou se a pessoa acabou de enviar).
    const rolar = (forcar = false) => { if (forcar || msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 140) msgs.scrollTop = msgs.scrollHeight; };
    // Retrato do agente que responde: o robô com a aparência escolhida em Agentes (ou as iniciais, para agente pessoal), no começo da fala — como a foto da pessoa nas falas dela.
    let retratos = null, retratosDe = null;
    const carregarRetratos = () => {
      const id = idAtual(); if (retratos && retratosDe === id) return retratos; retratosDe = id;
      // Fixos: o robô de cada especialização com a aparência de Agentes. Pessoais (criados pela pessoa): vêm depois dos fixos, na mesma ordem da tela Agentes, com a aparência gravada no próprio agente.
      retratos = (async () => {
        try {
          const resposta = await api.agentesEstado(id); const e = resposta?.data ?? resposta; const fixos = e.especializacoes || [];
          const ordem = new Map(fixos.map((x, i) => [x.id, Number.isInteger(x.robo) ? x.robo : i])); const prefs = e.preferencias || {}; const temas = prefs.todos?.aparencia?.temas === 'desligado' ? 'desligado' : 'data';
          const aparencias = new Map(fixos.map((x) => [x.id, prefs[x.id]?.aparencia]));
          try { const p = await api.agentesPessoais(id); (p?.ok && Array.isArray(p.data) ? p.data : []).forEach((a, i) => { ordem.set(a.id, fixos.length + i); aparencias.set(a.id, a.aparencia); }); } catch { /* sem agentes pessoais agora */ }
          return { ordem, aparencias, temas };
        } catch { return { ordem: new Map(), aparencias: new Map(), temas: 'data' }; }
      })();
      return retratos;
    };
    /** Só a figura, sem moldura: a esfera com órbitas para o Prumo; o robô personalizado para os agentes; a inicial se nada disso estiver disponível. */
    function retratoDoAgente(agenteId, nome) {
      if (agenteId === 'orquestrador') { const orbe = h('span', { class: 'v36c-agente-ava v36c-agente-orbe', 'aria-hidden': 'true', 'data-agente': agenteId }, h('img', { src: asset('robo-original.png'), alt: '', draggable: 'false' })); PrumoOrbitas.anexar(orbe); return orbe; }
      const host = h('span', { class: 'v36c-agente-ava', 'aria-hidden': 'true', 'data-agente': agenteId });
      const iniciais = () => host.replaceChildren(String(nome || '?').trim().charAt(0).toUpperCase());
      void carregarRetratos().then(({ ordem, aparencias, temas }) => {
        const indice = ordem.get(agenteId);
        if (!Number.isInteger(indice) || typeof PrumoRobos === 'undefined') { iniciais(); return; }
        const visual = typeof AparenciaDosRobos !== 'undefined' ? AparenciaDosRobos.resolver(aparencias.get(agenteId), { temasDaConta: temas }) : undefined;
        if (!PrumoRobos.criar(host, indice, 'lista', msgs, visual)) { if (typeof portrait === 'function') host.append(portrait(indice, false)); else iniciais(); }
      });
      return host;
    }
    // Mudou a aparência de um agente em Agentes: o cache sai e os retratos que já estão na conversa trocam de visual na hora.
    window.addEventListener('prumo:agentes-atualizados', () => {
      retratos = null; if (!msgs) return;
      void carregarRetratos().then(({ aparencias, temas }) => {
        if (typeof PrumoRobos === 'undefined' || typeof AparenciaDosRobos === 'undefined') return;
        for (const host of msgs.querySelectorAll('.v36c-agente-ava.v36-robo')) void PrumoRobos.aplicar(host, AparenciaDosRobos.resolver(aparencias.get(host.dataset.agente), { temasDaConta: temas }));
      });
    });
    function bolha(quem, rotulo, ia = 'local', agente = null) {
      const texto = h('div', { class: 'v36c-texto' }); const meta = quem === 'prumo' && (primeira || rotulo);
      // Toda fala da pessoa mostra o nome e a foto dela (a guardada neste computador; sem foto, as iniciais).
      const eu = quem === 'voce' ? window.PrumoConta?.sessao?.()?.usuario : null;
      const quemFala = eu ? h('div', { class: 'v36c-meta v36c-meta-voce' }, h('span', { 'data-i18n-ignore': '' }, eu.nome || eu.login || tr('Você')), DS.avatar(eu, { classe: 'v36c-eu-ava' })) : null;
      const quemAgente = agente || { id: 'orquestrador', nome: nomeIa() };
      const cabecalho = meta ? h('div', { class: 'v36c-meta' + (ia === 'local' ? ' v36c-meta-agente' : '') }, ia === 'local' ? retratoDoAgente(quemAgente.id, quemAgente.nome) : null, ia !== 'local' ? h('span', { class: 'v36c-marca', 'data-ia': ia, 'aria-hidden': 'true' }, INTERLOCUTORES[ia].marca) : null, h('span', { class: 'v36c-meta-nome' }, rotulo || nomeIa())) : null;
      const m = h('article', { class: 'msg ' + quem + (meta ? ' primeira' : ''), 'data-ia': ia }, quemFala, cabecalho, texto);
      // Ouvir e copiar pertencem à mensagem, logo abaixo do texto, e agem só sobre ela.
      const acoes = h('div', { class: 'v36c-acoes' }, botaoOuvir(texto, quem === 'prumo' ? ia : 'voce'), botaoCopiar(texto));
      m.append(acoes); if (quem === 'prumo') primeira = false; msgs.append(m); return { m, texto };
    }
    function separarRegras(linhas) {
      const ehRegra = (l) => String(l).startsWith('Regra aprovada neste projeto');
      return { regras: linhas.filter(ehRegra), proprias: linhas.filter((l) => l && !ehRegra(l)) };
    }
    function recolherRegras(mensagem, regras) {
      const corpo = h('div', { class: 'v36c-texto md' }); desenharTexto(corpo, regras.join('\n\n'));
      mensagem?.append(h('details', { class: 'v36c-regras' }, h('summary', {}, tr('Regras do projeto consideradas ({n})', { n: regras.length })), corpo));
    }
    /** Atalhos abaixo da resposta (sugestões, fontes, avaliação) ficam todos numa única linha. */
    function linhaDaResposta() {
      const ultima = msgs.lastElementChild;
      if (ultima?.classList.contains('v36c-fontes')) return ultima;
      const linha = h('div', { class: 'v36c-fontes' }); msgs.append(linha); return linha;
    }
    function digitar(t, v, rotulo, ia, agente, semDigitacao) {
      if (v !== versao) return Promise.resolve();
      const { m, texto } = bolha('prumo', rotulo, ia, agente); texto.dataset.bruto = t; if (semDigitacao || reduzido() || ia !== 'local' || t.length > 400) { desenharTexto(texto, t); if (t.length > 500) m.scrollIntoView({ block: 'start', behavior: reduzido() ? 'auto' : 'smooth' }); else rolar(); return Promise.resolve(); }
      return new Promise((ok) => { m.classList.add('digitando'); let n = 0; const id = setInterval(() => { if (m.parentNode !== msgs) { clearInterval(id); ok(); return; } n += 2; texto.textContent = t.slice(0, n); rolar(); if (n >= t.length) { clearInterval(id); m.classList.remove('digitando'); desenharTexto(texto, t); ok(); } }, 18); });
    }
    function falar(linhas, fontes, proximos, rotulo, ia = 'local', agente = null, { semDigitacao = false } = {}) {
      const v = versao;
      fila = fila.then(async () => {
        // Uma resposta é uma fala só: as linhas viram parágrafos da mesma bolha, com um nome, um retrato e um par de botões.
        const { regras, proprias } = separarRegras(linhas);
        // As regras aprovadas continuam na resposta, mas depois do que o agente disse e recolhidas: a resposta vem primeiro.
        const fala = (proprias.length ? proprias : regras).join('\n\n'); if (fala) { await digitar(fala, v, rotulo, ia, agente, semDigitacao); if (v === versao) { anunciador.textContent = fala; await falarSeLigado(fala, ia); } }
        if (v === versao && proprias.length && regras.length) { recolherRegras(msgs.querySelector('article.prumo:last-of-type'), regras); rolar(); }
        if (v !== versao) return;
        const seguimentos = (proximos || []).filter((p) => p.pergunta).slice(0, 3);
        if (seguimentos.length) { const caixa = h('span', { class: 'v36c-fontes-grupo v36c-seguimentos', role: 'group', 'aria-label': tr('Sugestões para continuar') }, seguimentos.map((p) => h('button', { type: 'button', class: 'v36c-fonte', onclick: () => { caixa.remove(); void perguntar(p.pergunta); } }, p.rotulo))); linhaDaResposta().append(caixa); rolar(); }
        if (fontes?.length) { linhaDaResposta().append(...fontes.map((f) => h('button', { type: 'button', class: 'v36c-fonte', onclick: () => abrirTela(f.aba) }, f.rotulo, h('span', { 'aria-hidden': 'true' }, '↗')))); rolar(); }
      }).catch(() => {});
      return fila;
    }
    /** O texto some quando fica vazio: para a orquestração local começa sem fala (só os pontinhos) e troca quando a sondagem acha progresso real. */
    function ocupado() {
      const nomeOcupado = interlocutor === 'local' ? nomeIa() : INTERLOCUTORES[interlocutor].nome;
      const fala = h('small', { hidden: true });
      const m = h('div', { class: 'v36c-ocupado', role: 'status', 'data-ia': interlocutor, 'aria-label': tr('{nome} está escrevendo', { nome: nomeOcupado }) }, fala, h('span'), h('span'), h('span'));
      const atualizar = (texto) => { fala.textContent = texto || ''; fala.hidden = !texto; };
      if (interlocutor === 'mesa') atualizar(tr('As IAs estão conversando entre si; isso leva alguns minutos…'));
      // Mais de uma IA externa autorizada: o backend pode trocar de IA sem avisar se a escolhida não responder, então o texto não finge saber qual vai responder de fato.
      else if (interlocutor !== 'local') {
        const outrasDisponiveis = (roster?.provedores || []).filter((p) => p.disponivel && p.autorizado).length >= 2;
        atualizar(outrasDisponiveis ? tr('{nome} está consultando o Prumo… Se não responder, outra IA conectada tenta no lugar.', { nome: nomeOcupado }) : tr('{nome} está consultando o Prumo…', { nome: nomeOcupado }));
      }
      msgs.append(m); rolar();
      return { fim: () => m.remove(), atualizar };
    }
    /** Sondagem leve enquanto o Orchestrator consulta especialistas locais em sequência: sem isso o indicador fica mudo por segundos sem dizer quem está sendo consultado. */
    function sondarOrquestracaoLocal(espacoId, conversaDaPergunta, atualizar) {
      if (interlocutor !== 'local') return () => {};
      const inicio = Date.now();
      const nomeDoAgente = (id) => (roster?.agentes || []).find((a) => a.id === id)?.nome || id;
      const intervalo = setInterval(async () => {
        if (Date.now() - inicio < 1200) return; // uma consulta rápida nunca chega a pedir isto
        const r = await chamarSemAviso(() => api.agentesOrquestracoes(espacoId));
        const atual = (r?.orquestracoes || []).find((o) => o.conversaId === conversaDaPergunta && o.estado === 'EXECUTANDO');
        if (!atual?.emExecucao) return;
        const indice = atual.agentes.indexOf(atual.emExecucao);
        atualizar(tr('Consultando {agente}… ({n} de {total})', { agente: nomeDoAgente(atual.emExecucao), n: indice >= 0 ? indice + 1 : atual.etapas.length + 1, total: atual.agentes.length }));
      }, 1200);
      return () => clearInterval(intervalo);
    }
    function controlesResposta(r, pergunta) {
      const caixa = h('span', { class: 'v36c-fontes-grupo' }); const v = versao;
      for (const acao of r.acoes || []) caixa.append(h('button', { type: 'button', class: 'v36c-fonte', onclick: async (ev) => {
        const botao = ev.currentTarget; botao.disabled = true;
        const resultado = await chamar(() => api.conhecimentoDecidir(acao.id, acao.tipo === 'aprovar_conhecimento' ? 'APROVADO' : 'DESCARTADO'));
        if (resultado && v === versao) { caixa.querySelectorAll('[data-conhecimento="' + acao.id + '"]').forEach(b => b.remove()); avisar(acao.tipo === 'aprovar_conhecimento' ? 'Aprendizado aprovado.' : 'Aprendizado descartado.'); }
        else botao.disabled = false;
      }, 'data-conhecimento': acao.id }, acao.rotulo));
      if (r.atendimentoId) {
        const avaliar = async (valor) => {
          const resultado = await chamar(() => api.assistenteAvaliar(r.atendimentoId, valor)); if (!resultado || v !== versao) return;
          feedback.replaceChildren(h('span', {}, 'Avaliação registrada.'));
          if (valor === 'NAO_UTIL') {
            const correto = h('select', { 'aria-label': 'Agente mais adequado' }, h('option', { value: '' }, 'Corrigir roteamento…'), ...(roster?.agentes || []).filter(a => !a.pessoal).map(a => h('option', { value: a.id }, a.nome)));
            correto.addEventListener('change', async () => { if (!correto.value) return; const corrigido = await chamar(() => api.assistenteAvaliar(r.atendimentoId, 'NAO_UTIL', { agenteCorreto: correto.value, pergunta })); if (corrigido && v === versao) feedback.replaceChildren(h('span', {}, 'Agente corrigido; os termos foram aprendidos.')); });
            feedback.append(correto);
          }
        };
        const feedback = h('span', { class: 'v36c-fontes-grupo' },
          h('button', { type: 'button', class: 'v36c-fonte v36c-fonte-icone', title: tr('Útil'), 'aria-label': tr('Útil'), onclick: () => avaliar('UTIL') }, icone('polegarCima', 15)),
          h('button', { type: 'button', class: 'v36c-fonte v36c-fonte-icone', title: tr('Não ajudou'), 'aria-label': tr('Não ajudou'), onclick: () => avaliar('NAO_UTIL') }, icone('polegarBaixo', 15)));
        caixa.append(feedback);
      }
      if (caixa.childNodes.length) { linhaDaResposta().append(caixa); rolar(); }
    }
    // ---------------- Voz: ouvir cada mensagem, ditar pelo microfone e conversar só por áudio ----------------
    let botaoVoz, botaoConfig, painelConfig, botaoMic, botaoFone, botaoAnexo, painelVozes, linhaVoz, gravando = null, chamada = false;
    const lendo = () => chamada || vozDoChat.lerRespostas();
    /** Fala uma linha do chat quando a leitura automática ou a conversa por voz estão ligadas. */
    const falarSeLigado = (texto, quem) => (lendo() ? vozDoChat.falar(texto, quem) : Promise.resolve());
    function estadoVoz(fase) {
      if (!linhaVoz) return;
      const TEXTOS = { ouvindo: 'Ouvindo… fale agora.', baixando: 'Baixando o modelo de voz (só desta vez)…', carregando: 'Preparando o reconhecimento de voz…', transcrevendo: 'Transcrevendo o que você falou…', pensando: 'Pensando…', falando: 'Falando…' };
      linhaVoz.hidden = !fase; linhaVoz.dataset.fase = fase || ''; linhaVoz.querySelector('span').textContent = fase ? tr(TEXTOS[fase]) : '';
      linhaVoz.querySelector('button').hidden = !chamada;
      botaoMic?.setAttribute('aria-pressed', String(!chamada && fase === 'ouvindo')); botaoFone?.setAttribute('aria-pressed', String(chamada));
    }
    async function abrirMicrofone(opcoes) {
      if (!vozDoChat.microfone) { avisar(tr('Este computador não oferece microfone para o Prumo.'), true); return null; }
      try { return await vozDoChat.gravar(opcoes); } catch { avisar(tr('Não consegui usar o microfone. Confira se o Windows permite o microfone para o Prumo.'), true); return null; }
    }
    /** Microfone do campo: grava até você clicar de novo, transcreve no computador e deixa o texto no campo para você revisar e enviar. */
    async function ditar() {
      if (chamada) return;
      if (gravando) { gravando.parar(); return; }
      gravando = await abrirMicrofone(); if (!gravando) return; vozDoChat.parar(); estadoVoz('ouvindo');
      const audio = await gravando.pronto; gravando = null;
      if (!audio) { estadoVoz(null); avisar(tr('Não ouvi nenhuma fala.')); return; }
      const texto = await vozDoChat.transcrever(audio, estadoVoz); estadoVoz(null);
      if (!texto) { if (texto === '') avisar(tr('Não entendi o que foi dito.')); return; }
      const completo = (entrada.value ? entrada.value.trim() + ' ' : '') + texto;
      if (completo.length > 2000) avisar(tr('O texto transcrito ultrapassa o limite permitido de 2.000 caracteres e foi limitado.'), true);
      entrada.value = completo.slice(0, 2000); ajustarAltura(); entrada.focus({ preventScroll: true });
    }
    /** Só conversar: você fala, o Prumo transcreve no chat, responde por texto e voz, e volta a ouvir até você encerrar. */
    async function conversarPorVoz() {
      if (chamada) { chamada = false; gravando?.parar(); vozDoChat.parar(); estadoVoz(null); return; }
      if (gravando) return;
      chamada = true; estadoVoz('ouvindo');
      while (chamada) {
        gravando = await abrirMicrofone({ silencioMs: 1400 }); if (!gravando) break; estadoVoz('ouvindo');
        const audio = await gravando.pronto; gravando = null; if (!chamada) break; if (!audio) continue;
        const texto = await vozDoChat.transcrever(audio, estadoVoz); if (texto === null) break; if (!chamada) break;
        if (texto.length < 2) continue;
        estadoVoz('pensando'); await perguntar(texto); if (chamada) estadoVoz('ouvindo');
      }
      chamada = false; estadoVoz(null);
    }
    /** Botão de cada mensagem: ouve só aquela fala, com a voz e o personagem de quem a disse; clicar de novo para. */
    function botaoOuvir(texto, quem) {
      const b = h('button', { type: 'button', class: 'v36c-ouvir', 'aria-label': tr('Ouvir esta mensagem'), title: tr('Ouvir esta mensagem') }, icone('voz', 14));
      b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') { vozDoChat.parar(); return; } vozDoChat.parar(); b.setAttribute('aria-pressed', 'true'); void vozDoChat.falar(texto.classList.contains('md') ? texto.innerText : texto.textContent, quem).finally(() => b.setAttribute('aria-pressed', 'false')); });
      return b;
    }
    /** Copia a mensagem como texto simples (sem marcadores), como nos assistentes de hoje. */
    function botaoCopiar(texto) {
      const b = h('button', { type: 'button', class: 'v36c-ouvir v36c-copiar', 'aria-label': tr('Copiar mensagem'), title: tr('Copiar mensagem') }, icone('copiar', 14));
      b.addEventListener('click', async () => {
        const t = texto.classList.contains('md') ? texto.innerText : texto.textContent;
        try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea', { 'aria-hidden': 'true' }); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); } catch { /* sem área de transferência */ } a.remove(); }
        avisar(tr('Mensagem copiada.'));
      });
      return b;
    }
    function montarPainelDeVozes() {
      const quem = h('select', { id: 'voz-quem', 'aria-label': tr('Quem fala') }, Object.entries(QUEM_FALA).map(([id, nome]) => h('option', { value: id }, tr(nome))));
      const voz = h('select', { id: 'voz-voz', 'aria-label': tr('Voz') });
      const personagem = h('select', { id: 'voz-personagem', 'aria-label': tr('Personagem') }, Object.entries(PERSONAGENS).map(([id, p]) => h('option', { value: id }, tr(p.nome))));
      const ler = h('input', { type: 'checkbox', id: 'voz-ler', checked: vozDoChat.lerRespostas() });
      const preencherVozes = () => {
        const lista = vozDoChat.vozesDoSistema(); const atual = vozDoChat.prefs().vozes[quem.value]?.voz || '';
        voz.replaceChildren(h('option', { value: '' }, tr('Padrão do idioma')), ...lista.map((v) => h('option', { value: v.name }, v.name + ' · ' + v.lang))); voz.value = lista.some((v) => v.name === atual) ? atual : '';
        personagem.value = vozDoChat.personagemDe(quem.value);
      };
      const atualizar = () => { ler.checked = vozDoChat.lerRespostas(); preencherVozes(); };
      quem.addEventListener('change', preencherVozes); preencherVozes(); if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', preencherVozes);
      // A voz do Prumo e a leitura em voz alta também valem nas preferências gerais; as demais IAs continuam com a escolha desta janela.
      voz.addEventListener('change', () => { vozDoChat.definir(quem.value, 'voz', voz.value); if (quem.value === 'local') void salvarIaDoChat({ voz: voz.value || null }); });
      personagem.addEventListener('change', () => vozDoChat.definir(quem.value, 'personagem', personagem.value));
      ler.addEventListener('change', () => { vozDoChat.lerRespostas(ler.checked); botaoVoz.setAttribute('aria-pressed', String(ler.checked)); void salvarIaDoChat({ lerRespostas: ler.checked }); });
      const testar = h('button', { type: 'button', class: 'v36c-fonte' }, tr('Testar esta voz'));
      testar.addEventListener('click', () => { vozDoChat.parar(); void vozDoChat.falar(tr('Olá! Esta é a minha voz no Prumo.'), quem.value); });
      const padroes = Object.entries(PERSONAGEM_POR_QUEM).map(([id, chave]) => `${tr(QUEM_FALA[id])}: ${tr(PERSONAGENS[chave].nome)}`).join(' · ');
      painelVozes = h('section', { class: 'v36c-vozes', id: 'v36-vozes', role: 'dialog', 'aria-label': tr('Vozes e personagens'), hidden: true },
        h('label', { class: 'v36c-vozes-linha' }, ler, h('span', {}, tr('Ler as mensagens em voz alta'))),
        h('label', {}, h('span', {}, tr('Quem fala')), quem), h('label', {}, h('span', {}, tr('Voz')), voz), h('label', {}, h('span', {}, tr('Personagem')), personagem), testar,
        h('small', {}, tr('As vozes são as instaladas no Windows (Configurações › Hora e idioma › Fala). Os personagens mudam tom e ritmo da voz.')),
        h('small', {}, tr('Personagens padrão por IA: {lista}.', { lista: padroes })),
        h('small', {}, tr('A voz do Prumo e a leitura em voz alta também ficam nas preferências gerais.')));
      painelVozes.atualizar = atualizar;
      painelVozes.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); painelVozes.hidden = true; botaoVoz.setAttribute('aria-expanded', 'false'); botaoVoz.focus(); } });
      return painelVozes;
    }
    /** Grava um campo de preferencias.ia e mantém a cópia desta janela em dia. */
    async function salvarIaDoChat(parcial) {
      const r = await chamar(() => api.salvarPreferencias({ ia: parcial }));
      if (r) estado.prefs = { ...(estado.prefs || {}), ia: { ...(estado.prefs?.ia || {}), ...parcial } };
      return r;
    }
    /** Configurações do chat, no próprio chat: nome e estilo do assistente, como te chamar, quais IAs externas estão autorizadas e com quem falar. Cada campo grava na hora e diz que gravou. */
    function montarPainelDeConfiguracoes() {
      const status = h('small', { class: 'v36c-cfg-status', role: 'status', 'aria-live': 'polite' });
      const disse = (t) => { status.textContent = t; setTimeout(() => { if (status.textContent === t) status.textContent = ''; }, 4000); };
      const nome = h('input', { type: 'text', id: 'cfg-nome', maxlength: 30, value: nomeIa(), 'aria-label': tr('Nome do assistente') });
      const estilo = h('select', { id: 'cfg-estilo', 'aria-label': tr('Estilo das respostas') }, [['amigavel', 'Amigável'], ['direto', 'Direto'], ['tecnico', 'Técnico']].map(([v, r]) => h('option', { value: v }, tr(r))));
      estilo.value = estado.prefs?.ia?.estilo || 'amigavel';
      /** Escolha única em rádios do Design System; o select escondido continua sendo quem guarda o valor e grava. */
      const opcoesEmRadios = (select, nome, rotulo, detalhes = {}) => {
        const radios = [...select.options].map((o) => { const r = h('input', { type: 'radio', name: nome, value: o.value }); r.addEventListener('change', () => { select.value = o.value; select.dispatchEvent(new Event('change')); }); return [o, r]; });
        const grupo = h('div', { class: 'ds-opcoes', role: 'radiogroup', 'aria-label': rotulo }, radios.map(([o, r]) => h('label', { title: detalhes[o.value] ? tr(detalhes[o.value]) : null }, r, h('span', {}, o.textContent))));
        grupo.pintar = () => { for (const [o, r] of radios) r.checked = o.value === select.value; };
        grupo.pintar(); return grupo;
      };
      const interruptor = (controle, rotulo) => h('label', { class: 'v36a-interruptor' }, controle, h('span', { class: 'v36a-trilho', 'aria-hidden': 'true' }), h('span', {}, rotulo));
      const botoesDeEstilo = opcoesEmRadios(estilo, 'cfg-estilo-opcao', tr('Estilo das respostas'), { amigavel: 'Conversa leve', direto: 'Curto e objetivo', tecnico: 'Com detalhes' });
      const humor = h('select', { id: 'cfg-humor', 'aria-label': tr('Humor') }, [['serio', 'Sério'], ['leve', 'Leve'], ['piadas', 'Com piadas']].map(([v, r]) => h('option', { value: v }, tr(r))));
      humor.value = estado.prefs?.ia?.humor || 'serio';
      const botoesDeHumor = opcoesEmRadios(humor, 'cfg-humor-opcao', tr('Humor'), { serio: 'Só o assunto', leve: 'Um toque de bom humor', piadas: 'Termina com uma piada' });
      humor.addEventListener('change', () => void salvarIa({ humor: humor.value }, humor.value === 'serio' ? tr('Sem brincadeiras daqui para a frente.') : humor.value === 'leve' ? tr('Combinado: um toque de bom humor.') : tr('Combinado: vem piada de QA por aí.')));
      // Voz do agente: a voz instalada, o personagem e o ajuste fino de velocidade e tonalidade. Cada escolha toca uma amostra.
      const amostra = () => { vozDoChat.parar(); void vozDoChat.falar(tr('Oi! É assim que eu vou falar com você no Prumo.'), 'local'); };
      const vozDoAgente = h('select', { id: 'cfg-voz', 'aria-label': tr('Voz') });
      const personagemDoAgente = h('select', { id: 'cfg-personagem', 'aria-label': tr('Personagem') }, Object.entries(PERSONAGENS).map(([id, p]) => h('option', { value: id }, tr(p.nome))));
      vozDoAgente.addEventListener('change', () => { vozDoChat.definir('local', 'voz', vozDoAgente.value); void salvarIa({ voz: vozDoAgente.value || null }, tr('Voz escolhida.')); amostra(); });
      personagemDoAgente.addEventListener('change', () => { vozDoChat.definir('local', 'personagem', personagemDoAgente.value); vozDoChat.definir('local', 'ritmo', undefined); vozDoChat.definir('local', 'tom', undefined); void salvarIa({ vozPersonagem: personagemDoAgente.value, vozRitmo: null, vozTom: null }, tr('Personagem escolhido.')); pintarVoz(); amostra(); });
      const regua = (id, rotulo, min, max, ajuda, campo, chave) => {
        const faixa = h('input', { type: 'range', id, min, max, step: 0.05, class: 'v36c-cfg-faixa' });
        faixa.addEventListener('change', () => { const valor = Number(faixa.value); vozDoChat.definir('local', campo, valor); void salvarIa({ [chave]: valor }, tr('Voz ajustada.')); amostra(); });
        return { faixa, caixa: DS.campo(rotulo, faixa, { ajuda: tr(ajuda) }) };
      };
      const velocidade = regua('cfg-voz-ritmo', 'Velocidade da voz', 0.6, 1.6, 'De devagar a rápida', 'ritmo', 'vozRitmo');
      const tonalidade = regua('cfg-voz-tom', 'Tonalidade da voz', 0.5, 1.6, 'De grave a aguda', 'tom', 'vozTom');
      const lerEmVoz = h('input', { type: 'checkbox', id: 'cfg-voz-ler', checked: vozDoChat.lerRespostas() });
      lerEmVoz.addEventListener('change', () => { vozDoChat.lerRespostas(lerEmVoz.checked); botaoVoz?.setAttribute('aria-pressed', String(lerEmVoz.checked)); void salvarIa({ lerRespostas: lerEmVoz.checked }, lerEmVoz.checked ? tr('Vou ler as respostas em voz alta.') : tr('Leitura em voz alta desligada.')); });
      const pintarVoz = () => {
        const atual = vozDoChat.prefs().vozes.local?.voz || ''; const lista = vozDoChat.vozesDoSistema(); const doIdioma = (v) => (String(v.lang).toLowerCase().startsWith('pt') ? 0 : 1);
        const curta = (nome) => String(nome).replace(/^(Microsoft|Google)\s+/, '').replace(/\s+-\s+.*$/, '').replace(/\s+(Desktop|Online.*)$/, '');
        vozDoAgente.replaceChildren(h('option', { value: '' }, tr('Automática')), ...[...lista].sort((a, b) => doIdioma(a) - doIdioma(b)).map((v) => h('option', { value: v.name }, curta(v.name) + ' · ' + v.lang)));
        vozDoAgente.value = lista.some((v) => v.name === atual) ? atual : '';
        personagemDoAgente.value = vozDoChat.personagemDe('local');
        const ajuste = vozDoChat.ajusteDe('local'); velocidade.faixa.value = ajuste.ritmo; tonalidade.faixa.value = ajuste.tom; lerEmVoz.checked = vozDoChat.lerRespostas();
      };
      pintarVoz();
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener('voiceschanged', pintarVoz);
      const salvarIa = async (parcial, ok) => { const r = await salvarIaDoChat(parcial); if (r) disse(ok); return r; };
      nome.addEventListener('change', () => void salvarIa({ nome: nome.value.trim() || 'Prumo' }, tr('Nome salvo.')));
      estilo.addEventListener('change', () => void salvarIa({ estilo: estilo.value }, tr('Estilo salvo.')));
      const comoChamar = h('input', { type: 'text', id: 'cfg-chamar', maxlength: 30, 'aria-label': tr('Como chamar você') });
      const papel = h('select', { id: 'cfg-papel', 'aria-label': tr('Papel no time') }, [['', 'Não informado'], ['qa', 'QA'], ['dev', 'Desenvolvimento'], ['po', 'Produto (PO)'], ['analista', 'Análise de requisitos'], ['outro', 'Outro']].map(([v, r]) => h('option', { value: v }, tr(r))));
      const experiencia = h('select', { id: 'cfg-experiencia', 'aria-label': tr('Experiência') }, [['', 'Não informada'], ['iniciante', 'Iniciante'], ['intermediario', 'Intermediária'], ['avancado', 'Avançada']].map(([v, r]) => h('option', { value: v }, tr(r))));
      const foco = h('input', { type: 'text', id: 'cfg-foco', maxlength: 160, autocomplete: 'off', 'aria-label': tr('Foco de trabalho') });
      const compartilhar = h('input', { type: 'checkbox', id: 'cfg-compartilhar' });
      // Resumo de quem é a pessoa, na frase que os agentes têm para trabalhar.
      const resumo = h('p', { class: 'v36c-cfg-resumo' });
      const rotuloDe = (select) => [...select.options].find((o) => o.value && o.value === select.value)?.textContent || '';
      const pintarResumo = () => { const partes = [comoChamar.value.trim(), rotuloDe(papel), rotuloDe(experiencia), foco.value.trim() ? tr('foco em {foco}', { foco: foco.value.trim() }) : ''].filter(Boolean); resumo.textContent = partes.length ? partes.join(' · ') : tr('Conte quem é você para os agentes acertarem o nível da conversa.'); };
      pintarResumo();
      void chamar(() => api.perfilObter()).then((p) => { if (p) { comoChamar.value = p.comoChamar || ''; papel.value = p.papel || ''; experiencia.value = p.experiencia || ''; foco.value = p.foco || ''; compartilhar.checked = !!p.compartilharComIa; pintarResumo(); } });
      const salvarPerfilCampo = async (parcial, ok) => { const r = await chamar(() => api.perfilSalvar(parcial)); if (r) { disse(ok); pintarResumo(); } return r; };
      comoChamar.addEventListener('change', () => void salvarPerfilCampo({ comoChamar: comoChamar.value.trim() || null }, tr('Salvo. Vou te chamar assim.')));
      papel.addEventListener('change', () => void salvarPerfilCampo({ papel: papel.value || null }, tr('Papel salvo. As próximas respostas usam essa lente.')));
      experiencia.addEventListener('change', () => void salvarPerfilCampo({ experiencia: experiencia.value || null }, tr('Experiência salva. Vou ajustar o nível de detalhe.')));
      foco.addEventListener('change', () => void salvarPerfilCampo({ foco: foco.value.trim() || null }, tr('Foco salvo. Vou priorizar esse assunto nas respostas.')));
      compartilhar.addEventListener('change', async () => { const r = await chamar(() => api.perfilSalvar({ compartilharComIa: compartilhar.checked })); if (r) disse(compartilhar.checked ? tr('A IA externa passa a receber sua experiência, foco e conta.') : tr('A IA externa não recebe mais sua experiência, foco e conta.')); else compartilhar.checked = !compartilhar.checked; });
      const lista = h('div', { class: 'v36c-cfg-ias' });
      const falarCom = h('select', { id: 'cfg-falar', 'aria-label': tr('Falar com') });
      const desenhar = () => {
        const provedores = roster?.provedores || [];
        lista.replaceChildren(...(provedores.length ? provedores.map((p) => {
          const marca = h('input', { type: 'checkbox', checked: !!p.autorizado, disabled: (!p.encontrado && !p.viaApi) || p.desligadaPelaAdministracao, 'aria-label': tr('Autorizar {nome} no chat', { nome: p.nome }) });
          marca.addEventListener('change', async () => {
            const quer = marca.checked; const r = await chamar(() => api.iaDelegacao(p.id, quer));
            if (!r || r.canceled) { marca.checked = !quer; return; }
            await carregarRoster(); desenhar(); disse(quer ? tr('{nome} autorizado. Chame com @{id}.', { nome: p.nome, id: p.id }) : tr('{nome} desligado no chat.', { nome: p.nome }));
          });
          const situacao = p.desligadaPelaAdministracao ? tr('desligada pela Administração') : (!p.encontrado && !p.viaApi) ? tr('não encontrada neste computador') : p.autorizado ? tr('autorizada · chame com @{id}', { id: p.id }) : p.viaApi && !p.encontrado ? tr('conectada por API · não autorizada') : tr('instalada · não autorizada');
          return h('label', { class: 'v36c-vozes-linha' }, marca, h('span', {}, h('strong', {}, p.nome), ' · ' + situacao));
        }) : [h('small', {}, tr('Procurando as IAs instaladas…'))]));
        const ias = provedores.filter((p) => p.disponivel && p.autorizado);
        falarCom.replaceChildren(h('option', { value: 'local' }, INTERLOCUTORES.local.nome), ...ias.map((p) => h('option', { value: p.id }, INTERLOCUTORES[p.id]?.nome || p.nome)), ...(ias.length >= 2 ? [h('option', { value: 'mesa' }, tr('Mesa de IAs'))] : []));
        falarCom.value = [...falarCom.options].some((o) => o.value === interlocutor) ? interlocutor : 'local';
      };
      falarCom.addEventListener('change', () => { escolherInterlocutor(falarCom.value); disse(tr('Agora você fala com {nome}.', { nome: INTERLOCUTORES[falarCom.value]?.nome || tr('a Mesa') })); });
      const campoDeOpcoes = (rotulo, select, opcoes) => h('div', { class: 'ds-campo' }, h('span', {}, rotulo), select, opcoes);
      estilo.hidden = humor.hidden = true;
      const secoes = {
        personalidade: h('div', { class: 'v36c-cfg-secao', role: 'tabpanel' },
          DS.campo('Nome do assistente', nome),
          campoDeOpcoes(tr('Estilo das respostas'), estilo, botoesDeEstilo),
          campoDeOpcoes(tr('Humor'), humor, botoesDeHumor),
          h('h3', { class: 'ds-h' }, tr('Voz')),
          h('div', { class: 'v36c-cfg-grade' }, DS.campo('Voz', vozDoAgente), DS.campo('Personagem', personagemDoAgente), velocidade.caixa, tonalidade.caixa),
          h('div', { class: 'v36c-cfg-acoes' }, interruptor(lerEmVoz, tr('Ler as respostas em voz alta')), h('button', { type: 'button', class: 'acao compacto', id: 'cfg-voz-ouvir', onclick: () => amostra() }, icone('execucao', 14), tr('Ouvir')))),
        voce: h('div', { class: 'v36c-cfg-secao', role: 'tabpanel' },
          h('div', { class: 'v36c-cfg-resumo-linha' }, resumo, DS.info(tr('O Prumo local usa nome, papel, experiência e foco para adaptar as respostas. A IA externa só recebe experiência, foco e conta se você autorizar abaixo.'))),
          h('div', { class: 'v36c-cfg-grade' }, DS.campo('Como chamar você', comoChamar), DS.campo('Papel no time', papel), DS.campo('Experiência', experiencia), DS.campo('Foco de trabalho', foco)),
          interruptor(compartilhar, tr('Compartilhar experiência, foco e conta com a IA externa'))),
        ias: h('div', { class: 'v36c-cfg-secao', role: 'tabpanel' },
          h('div', { class: 'v36c-cfg-bloco' }, h('span', {}, tr('IAs externas (Claude Code, Codex, Copilot, Gemini)')), lista),
          DS.campo('Falar com', falarCom),
          h('small', {}, tr('Dica: comece a mensagem com @claude, @codex, @gemini, @chatgpt ou @mesa, ou escreva só o nome da IA, para chamá-la na hora. Tudo isto fica gravado neste computador.')))
      };
      const mostrarAba = (qual) => { for (const chave of Object.keys(secoes)) secoes[chave].hidden = chave !== qual; };
      const abas = DS.abas([['personalidade', 'Personalidade'], ['voce', 'Sobre você'], ['ias', 'IAs']], 'personalidade', mostrarAba, { rotulo: 'Configurações do chat', attr: 'data-aba' });
      const fecharConfig = () => { painelConfig.hidden = true; botaoConfig.setAttribute('aria-expanded', 'false'); botaoConfig.focus(); };
      painelConfig = h('section', { class: 'v36c-vozes v36c-config', id: 'v36-config', role: 'dialog', 'aria-label': tr('Configurações do chat'), hidden: true },
        h('div', { class: 'v36c-painel-topo' }, h('img', { class: 'v36c-cfg-robo', src: asset('robo-original.png'), alt: '', draggable: 'false' }),
          h('div', { class: 'v36c-painel-titulo' }, h('strong', {}, tr('Personalidade do agente')), h('small', {}, tr('Tudo é salvo na hora.'))),
          h('button', { type: 'button', class: 'v36c-painel-fechar', 'aria-label': tr('Fechar'), title: tr('Fechar'), onclick: fecharConfig }, icone('fechar', 16))),
        h('div', { class: 'v36c-cfg-abas' }, abas),
        h('div', { class: 'v36c-cfg-corpo' }, secoes.personalidade, secoes.voce, secoes.ias), status);
      mostrarAba('personalidade');
      painelConfig.voltarAoInicio = () => { abas.querySelector('[data-aba=personalidade]')?.click(); mostrarAba('personalidade'); }; painelConfig.redesenhar = desenhar; painelConfig.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fecharConfig(); } });
      desenhar(); return painelConfig;
    }
    async function alternarPainelDeConfiguracoes() {
      // Configurações têm muitos campos, vozes e preferências: montar apenas quando alguém as abre.
      if (painelConfig?.dataset.lazy === 'true') { const lugar = painelConfig; lugar.replaceWith(montarPainelDeConfiguracoes()); }
      const abrir = painelConfig.hidden; painelVozes.hidden = true; botaoVoz.setAttribute('aria-expanded', 'false');
      if (painelHistorico) { painelHistorico.hidden = true; botaoHistorico?.setAttribute('aria-expanded', 'false'); }
      painelConfig.hidden = !abrir; botaoConfig.setAttribute('aria-expanded', String(abrir));
      if (abrir) { painelConfig.voltarAoInicio(); painelConfig.redesenhar(); await carregarRoster(); painelConfig.redesenhar(); painelConfig.querySelector('input')?.focus(); }
    }
    function alternarPainelDeVozes() {
      if (painelHistorico) { painelHistorico.hidden = true; botaoHistorico?.setAttribute('aria-expanded', 'false'); }
      if (painelConfig) { painelConfig.hidden = true; botaoConfig?.setAttribute('aria-expanded', 'false'); }
      const abrir = painelVozes.hidden; if (abrir) painelVozes.atualizar?.();
      painelVozes.hidden = !abrir; botaoVoz.setAttribute('aria-expanded', String(abrir));
      if (abrir) painelVozes.querySelector('select')?.focus();
    }
    // ---------------- Histórico de conversas do chat ----------------
    /** Dias de calendário desde a data: conversa de ontem à noite é "Ontem", mesmo com menos de 24 horas. */
    function diasAtras(iso) {
      const d = new Date(iso); if (!iso || Number.isNaN(d.getTime())) return Infinity;
      const zerar = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
      return Math.round((zerar(new Date()) - zerar(d)) / 86400000);
    }
    function grupoDaConversa(iso) {
      const dias = diasAtras(iso);
      return dias <= 0 ? tr('Hoje') : dias === 1 ? tr('Ontem') : dias < 7 ? tr('Esta semana') : tr('Anteriores');
    }
    function quandoNaLista(iso) {
      if (!iso) return '';
      return diasAtras(iso) < 2 ? formatarHora(iso) : new Date(iso).toLocaleDateString() + ' · ' + formatarHora(iso);
    }
    function formatarHora(iso) {
      if (!iso) return '';
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    async function carregarHistorico() {
      const r = await chamar(() => api.historicoConversas(idAtual()));
      if (!r) return;
      conversasDoHistorico = r;
      pintarHistorico();
    }
    function pintarHistorico(filtro = painelHistorico?.querySelector('.v36c-hist-busca')?.value || '') {
      if (!painelHistorico) return;
      const lista = painelHistorico.querySelector('.v36c-hist-lista');
      if (!lista) return;
      painelHistorico.querySelector('.v36c-hist-limpar').disabled = !conversasDoHistorico.length;
      const filtradas = filtro ? conversasDoHistorico.filter(c => c.titulo.toLowerCase().includes(filtro.toLowerCase()) || c.agenteNome.toLowerCase().includes(filtro.toLowerCase())) : conversasDoHistorico;
      if (!filtradas.length) {
        lista.replaceChildren(h('div', { class: 'v36c-hist-vazio' }, icone(filtro ? 'busca' : 'mensagem', 28), h('span', {}, tr(filtro ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa ainda.'))));
        return;
      }
      const grupos = new Map();
      for (const c of filtradas) { const g = grupoDaConversa(c.ultimaMensagem); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(c); }
      lista.replaceChildren(...[...grupos].flatMap(([rotulo, conversas]) => [h('div', { class: 'v36c-hist-grupo' }, rotulo), ...conversas.map(itemDoHistorico)]));
    }
    function itemDoHistorico(c) {
      return h('div', { class: 'v36c-hist-item' + (c.arquivado ? ' arquivado' : ''), 'data-conversa': c.conversaId },
        h('button', { type: 'button', class: 'v36c-hist-item-corpo', onclick: () => void selecionarConversa(c.conversaId) },
          h('span', { class: 'v36c-hist-item-textos' },
            h('span', { class: 'v36c-hist-item-titulo' }, c.titulo.slice(0, 60) + (c.titulo.length > 60 ? '…' : '')),
            h('span', { class: 'v36c-hist-item-meta' },
              h('span', { class: 'v36c-hist-item-agente' }, c.agenteNome),
              h('span', { class: 'v36c-hist-item-data' }, quandoNaLista(c.ultimaMensagem)),
              h('span', { class: 'v36c-hist-item-total' }, tr('{n} msgs', { n: c.totalMensagens }))
            )
          )
        ),
        h('button', { type: 'button', class: 'v36c-hist-mais', 'aria-label': tr('Opções'), title: tr('Opções'), onclick: (e) => { e.stopPropagation(); void abrirMenuConversa(c, e.currentTarget); } }, '⋮')
      );
    }
    function abrirMenuConversa(c, botao) {
      const existente = painelHistorico?.querySelector('.v36c-hist-menu');
      if (existente) existente.remove();
      const menu = h('div', { class: 'v36c-hist-menu' },
        h('button', { type: 'button', onclick: () => { menu.remove(); void continuarConversa(c.conversaId); } }, tr('Continuar conversa')),
        h('button', { type: 'button', onclick: () => { menu.remove(); void arquivarConversaUI(c); } }, c.arquivado ? tr('Desarquivar') : tr('Arquivar')),
        h('button', { type: 'button', class: 'v36c-hist-menu-excluir', onclick: () => { menu.remove(); void excluirConversaUI(c.conversaId); } }, tr('Excluir'))
      );
      botao.parentNode.appendChild(menu);
      // Nos últimos itens não cabe para baixo: abre para cima, em vez de ficar cortado pela lista.
      const lista = painelHistorico.querySelector('.v36c-hist-lista');
      if (menu.getBoundingClientRect().bottom > lista.getBoundingClientRect().bottom) menu.classList.add('para-cima');
      const fechar = (e) => { if (!menu.contains(e.target) && e.target !== botao) { menu.remove(); document.removeEventListener('pointerdown', fechar); } };
      setTimeout(() => document.addEventListener('pointerdown', fechar), 0);
    }
    async function selecionarConversa(conversaId) {
      conversaSelecionada = conversaId;
      const detalhes = painelHistorico?.querySelector('.v36c-hist-detalhes');
      if (!detalhes) return;
      const msgs = await chamar(() => api.historicoMensagens(conversaId));
      if (conversaSelecionada !== conversaId) return;
      painelHistorico.classList.add('vendo-conversa');
      const barra = h('div', { class: 'v36c-hist-barra' },
        h('button', { type: 'button', class: 'v36c-hist-voltar', onclick: voltarParaLista }, icone('voltar', 15), h('span', {}, tr('Voltar'))),
        msgs?.length ? h('button', { type: 'button', class: 'v36c-hist-continuar', onclick: () => void continuarConversa(conversaId) }, tr('Continuar conversa')) : null);
      if (!msgs || !msgs.length) {
        detalhes.replaceChildren(barra, h('div', { class: 'v36c-hist-vazio' }, tr('Esta conversa não tem mensagens.')));
        return;
      }
      queueMicrotask(() => barra.querySelector('.v36c-hist-voltar')?.focus({ preventScroll: true }));
      detalhes.replaceChildren(barra, ...msgs.flatMap((m) => {
        const itens = [];
        if (m.pergunta) {
          itens.push(h('div', { class: 'v36c-hist-msg voce' },
            h('div', { class: 'v36c-hist-msg-meta' }, tr('Você'), h('span', {}, formatarHora(m.em))),
            h('div', { class: 'v36c-hist-msg-texto' }, m.pergunta)
          ));
        }
        if (m.linhas.length) {
          itens.push(h('div', { class: 'v36c-hist-msg prumo' },
            h('div', { class: 'v36c-hist-msg-meta' }, m.agente, h('span', {}, formatarHora(m.em))),
            h('div', { class: 'v36c-hist-msg-texto' }, m.linhas.join('\n'))
          ));
        }
        return itens;
      }));
    }
    function voltarParaLista() {
      conversaSelecionada = null;
      painelHistorico?.classList.remove('vendo-conversa');
      painelHistorico?.querySelector('.v36c-hist-detalhes')?.replaceChildren();
      painelHistorico?.querySelector('.v36c-hist-busca')?.focus({ preventScroll: true });
    }
    /** Retoma uma conversa gravada: redesenha tudo de uma vez, sem digitar, sem ler em voz alta e sem saudar de novo. */
    async function continuarConversa(idConversa) {
      const v = versao;
      const msgs_hist = await chamar(() => api.historicoMensagens(idConversa));
      if (v !== versao || !msgs_hist || !msgs_hist.length) return;
      reiniciar(false);
      conversaId = idConversa;
      historico = msgs_hist.filter(m => m.pergunta && m.linhas.length).slice(-6).map(m => ({
        pergunta: m.pergunta,
        agente: m.agente,
        resposta: m.linhas.join('\n').slice(0, 3000)
      }));
      el.dataset.conversou = '1';
      for (const m of msgs_hist) {
        if (m.pergunta) {
          const { texto } = bolha('voce', null);
          texto.textContent = m.pergunta;
        }
        if (m.linhas.length) {
          const ia = MODO_DO_INTERLOCUTOR[m.modo] || 'local';
          const nome = (roster?.agentes || []).find((a) => a.id === m.agente)?.nome || m.agente;
          const { m: mensagem, texto } = bolha('prumo', ia === 'local' ? nome : (INTERLOCUTORES[ia]?.nome || nome), ia, { id: m.agente, nome });
          const { regras, proprias } = separarRegras(m.linhas);
          texto.dataset.bruto = (proprias.length ? proprias : regras).join('\n\n'); desenharTexto(texto, texto.dataset.bruto);
          if (proprias.length && regras.length) recolherRegras(mensagem, regras);
        }
      }
      rolar(true);
      alternarPainelHistorico(false);
      entrada.focus({ preventScroll: true });
    }
    async function arquivarConversaUI(c) {
      if (c.arquivado) {
        avisar(tr('Conversas arquivadas não podem ser desarquivadas nesta versão.'));
        return;
      }
      const r = await chamar(() => api.historicoArquivar(c.conversaId));
      if (r?.arquivado) {
        c.arquivado = true;
        pintarHistorico();
        avisar(tr('Conversa arquivada.'));
      }
    }
    async function excluirConversaUI(conversaId) {
      const r = await chamar(() => api.historicoExcluir(conversaId));
      if (r?.excluido) {
        conversasDoHistorico = conversasDoHistorico.filter(c => c.conversaId !== conversaId);
        esquecerAoVivo(new Set([conversaId]));
        if (conversaSelecionada === conversaId) voltarParaLista();
        if (conversaDaTela() === conversaId) reiniciar();
        pintarHistorico();
        avisar(tr('Conversa excluída.'));
      }
    }
    /** Chat novo e limpo: a conversa anterior continua no histórico; só saem da tela as mensagens, o rascunho, os anexos e as sugestões. */
    function iniciarNovaConversa() {
      reiniciar();
      entrada.value = ''; ajustarAltura();
      anexosPendentes = []; pintarAnexos();
      alternarPainelHistorico(false);
      entrada.focus({ preventScroll: true });
    }
    /** Conversa excluída sai também do Painel de atividades, que guarda as recentes na memória desta janela. */
    function esquecerAoVivo(ids) {
      const lista = window.PrumoConversasAoVivo; if (!lista) return;
      for (let i = lista.length - 1; i >= 0; i--) if (ids.has(lista[i].conversaId)) lista.splice(i, 1);
    }
    async function excluirTodasAsConversasUI() {
      const r = await chamar(() => api.historicoExcluirTodas(idAtual()));
      if (!r?.excluido) return;
      esquecerAoVivo(new Set([...conversasDoHistorico.map((c) => c.conversaId), conversaId]));
      conversasDoHistorico = [];
      reiniciar();
      voltarParaLista();
      pintarHistorico();
      avisar(r.total === 1 ? tr('Conversa excluída.') : tr('{n} conversas excluídas.', { n: r.total }));
    }
    function montarPainelHistorico() {
      const nova = h('button', { type: 'button', class: 'v36c-hist-nova', 'aria-label': tr('Nova conversa'), title: tr('Nova conversa'), onclick: iniciarNovaConversa }, icone('mais', 18));
      const limpar = h('button', { type: 'button', class: 'v36c-hist-limpar', disabled: true, 'aria-label': tr('Excluir todas as conversas'), title: tr('Excluir todas as conversas'), onclick: () => void excluirTodasAsConversasUI() }, icone('lixeira', 16));
      const fechar = h('button', { type: 'button', class: 'v36c-painel-fechar', 'aria-label': tr('Fechar histórico'), title: tr('Fechar histórico'), onclick: () => { alternarPainelHistorico(false); botaoHistorico?.focus(); } }, icone('fechar', 16));
      const titulo = h('div', { class: 'v36c-painel-topo' }, h('span', { class: 'v36c-painel-icone', 'aria-hidden': 'true' }, icone('historico', 18)), h('div', { class: 'v36c-painel-titulo' }, h('strong', {}, tr('Histórico de conversas')), h('small', {}, tr('Busque e retome uma conversa.'))), nova, limpar, fechar);
      const busca = h('label', { class: 'v36c-hist-busca-caixa' }, icone('busca', 15), h('input', { type: 'text', class: 'v36c-hist-busca', placeholder: tr('Buscar conversas...'), 'aria-label': tr('Buscar conversas'), oninput: (e) => pintarHistorico(e.target.value) }));
      const lista = h('div', { class: 'v36c-hist-lista' });
      const detalhes = h('div', { class: 'v36c-hist-detalhes' });
      painelHistorico = h('div', { class: 'v36c-hist', id: 'v36-historico', role: 'complementary', 'aria-label': tr('Histórico de conversas'), hidden: true },
        titulo, busca, lista, detalhes);
      painelHistorico.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); alternarPainelHistorico(false); botaoHistorico?.focus(); } });
      return painelHistorico;
    }
    function alternarPainelHistorico(abrir) {
      if (!painelHistorico) return;
      if (painelConfig) { painelConfig.hidden = true; botaoConfig?.setAttribute('aria-expanded', 'false'); }
      if (painelVozes) { painelVozes.hidden = true; botaoVoz?.setAttribute('aria-expanded', 'false'); }
      const deveAbrir = abrir ?? painelHistorico.hidden;
      painelHistorico.hidden = !deveAbrir;
      botaoHistorico?.setAttribute('aria-expanded', String(deveAbrir));
      if (deveAbrir) { voltarParaLista(); void carregarHistorico(); }
    }
    const TOPICO_AGENTE = { tests: 'qa-geral', agents: 'orquestrador', logs: 'investigacao-bugs', metrics: 'monitoramento', history: 'monitoramento' };
    async function carregarRoster() {
      const r = await chamar(() => api.assistenteAgentes(idAtual())); if (!r || !seletorAgente) return; roster = r;
      const atual = seletorAgente.value; const meus = r.agentes.filter((a) => a.pessoal); seletorAgente.replaceChildren(h('option', { value: '' }, tr('Agente automático')), ...r.agentes.filter((a) => !a.pessoal).map((a) => h('option', { value: a.id }, a.nome)), ...(meus.length ? [h('optgroup', { label: tr('Meus agentes') }, ...meus.map((a) => h('option', { value: a.id }, a.nome)))] : [])); seletorAgente.value = r.agentes.some((a) => a.id === atual) ? atual : '';
      // Sem ninguém escolhido ainda: na aba Agentes, com um agente aberto no Cérebro, o chat já fala com ele, não com o Orchestrator.
      const emFoco = window.PrumoAgenteEmFoco;
      if (!seletorAgente.value && estado.aba === 'agentes' && emFoco && emFoco !== 'orquestrador' && r.agentes.some((a) => a.id === emFoco)) seletorAgente.value = emFoco;
      const externos = r.provedores.filter((p) => p.disponivel && p.autorizado);
      if (interlocutor === 'mesa' ? externos.length < 2 : interlocutor !== 'local' && !externos.some((p) => p.id === interlocutor)) interlocutor = 'local';
      interlocutores.replaceChildren(...[{ id: 'local' }, ...externos, ...(externos.length >= 2 ? [{ id: 'mesa' }] : [])].map((p) => h('button', { type: 'button', class: 'v36c-interlocutor', role: 'radio', 'data-ia': p.id, 'aria-checked': String(p.id === interlocutor), title: INTERLOCUTORES[p.id].nome, onclick: () => escolherInterlocutor(p.id) }, h('span', { class: 'v36c-marca', 'data-ia': p.id, 'aria-hidden': 'true' }, INTERLOCUTORES[p.id].marca), h('span', {}, p.id === 'local' ? tr('Orchestrator') : p.id === 'mesa' ? tr('Mesa') : INTERLOCUTORES[p.id].nome))));
      mostrarConexao();
    }
    function mostrarConexao() {
      const p = roster?.provedores.find((x) => x.id === interlocutor); const ia = INTERLOCUTORES[interlocutor]; const temExterna = !!roster?.provedores.some((x) => x.disponivel && x.autorizado);
      linhaConexao.dataset.ia = interlocutor; linhaConexao.hidden = !temExterna;
      // As IAs externas não ficam fixas na barra: chamam-se com @ ou pela configuração. A escolha só aparece enquanto uma delas está ativa, para voltar ao Orchestrator.
      interlocutores.hidden = interlocutor === 'local';
      const n = (roster?.provedores || []).filter((x) => x.disponivel && x.autorizado).length;
      const mcpEstado = p?.mcpEstado || roster?.provedores[0]?.mcpEstado || 'SEM_PROJETO';
      const statusMcp = mcpEstado === 'SESSAO_AUTORIZADA' ? tr('sessão MCP autorizada · consultas disponíveis') : mcpEstado === 'SEM_SESSAO' ? tr('MCP pendente · entre no Prumo para autorizar a sessão') : tr('sem pasta de projeto vinculada · chat sem MCP');
      if (interlocutor === 'mesa') linhaConexao.replaceChildren(h('i', { 'aria-hidden': 'true' }), h('span', {}, tr('Mesa · {n} IAs · {status}', { n, status: statusMcp })));
      else linhaConexao.replaceChildren(h('i', { 'aria-hidden': 'true' }), h('span', {}, interlocutor === 'local' ? tr('{nome} · direto, com os dados deste computador', { nome: ia.nome }) : ia.nome + ' · ' + statusMcp));
      const iaDisponivel = (roster?.provedores || []).find((x) => x.disponivel && x.autorizado);
      entrada.placeholder = interlocutor === 'local' ? (iaDisponivel ? tr('Pergunte ao Prumo… ou @{ia} para falar direto', { ia: iaDisponivel.id }) : tr('Pergunte alguma coisa ao Prumo…')) : interlocutor === 'mesa' ? tr('Pergunte à Mesa de IAs…') : tr('Falar com {nome}…', { nome: ia.nome });
      rodapeTexto.textContent = interlocutor === 'mesa' ? tr('As IAs analisam e revisam pela própria conta; ações seguem as políticas do projeto e a colaboração fica no painel.') : interlocutor !== 'local' ? tr('{nome} responde e usa as ferramentas autorizadas do projeto; a colaboração fica no painel.', { nome: ia.nome }) : temExterna ? tr('QA e TI: pela IA conectada. Dados do projeto: só neste computador.') : tr('Sem IA conectada: respondo com a base offline de QA e os dados deste computador. Abra ⚙ para conectar o Claude ou o Codex.');
    }
    function escolherInterlocutor(id) {
      if (id === interlocutor) return; interlocutor = id;
      interlocutores.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ia === id)));
      mostrarConexao(); const nome = INTERLOCUTORES[id].nome;
      msgs.append(h('div', { class: 'v36c-troca', 'data-ia': id, role: 'status' }, h('span', { class: 'v36c-marca', 'data-ia': id, 'aria-hidden': 'true' }, INTERLOCUTORES[id].marca), id === 'local' ? tr('Você voltou a falar com o {nome}.', { nome }) : id === 'mesa' ? tr('Agora você está na Mesa: {n} IAs respondem, comentam as respostas umas das outras e o Orquestrador resume.', { n: roster.provedores.filter((x) => x.disponivel && x.autorizado).length }) : tr('Agora você está falando com {nome}.', { nome }))); rolar(); entrada.focus({ preventScroll: true });
    }
    // ---------------- Permission level: a discrete chip next to the bar, with a popover where the person can switch levels at any time ----------------
    /** Same rule as always: only the person changes the level, and only if their role allows managing agents. */
    const podeMudarPermissao = () => !!window.PrumoConta?.pode?.('agentes') && !window.PrumoConta?.soVer?.('agentes');
    /** Channel with no arguments: no function on the bridge, no session, or error, the chip shows Manual — the backend default and the fallback for any failure. */
    async function atualizarPermissao() {
      const r = typeof api?.nivelPermissao === 'function' ? await chamarSemAviso(() => api.nivelPermissao()) : null;
      resumoPermissao = r && ['AUTOMATICO', 'PERGUNTAR_E_GRAVAR', 'MANUAL', 'FULL'].includes(r.nivel) ? r : null;
      pintarPermissao();
    }
    function pintarPermissao() {
      if (!chipPermissao) return;
      const nivel = resumoPermissao?.nivel || 'MANUAL';
      chipPermissao.dataset.nivel = nivel;
      const rotulos = { AUTOMATICO: tr('Automático'), PERGUNTAR_E_GRAVAR: tr('Perguntar e gravar'), MANUAL: tr('Manual'), FULL: tr('Full acesso') };
      chipPermissao.replaceChildren(icone('escudo', 14), h('span', {}, rotulos[nivel] || tr('Manual')));
      chipPermissao.setAttribute('aria-label', tr('Permissão dos agentes: {nivel}. Abra para mudar.', { nivel: rotulos[nivel] || tr('Manual') }));
      if (!popPermissao.hidden) { conteudoDoPop(); posicionarPopPermissao(); }
    }
    function conteudoDoPop() {
      const nivel = resumoPermissao?.nivel || 'MANUAL';
      const pode = podeMudarPermissao();
      const permissoesGravadas = resumoPermissao?.permissoesGravadas || 0;

      // O desenho vem do registro compartilhado de ícones (exportar-e-icones): emoji na interface não é ícone desenhado.
      const opcoes = [
        { id: 'AUTOMATICO', icone: 'metricas', titulo: tr('Automático'), desc: tr('Permissões gravadas rodam sem perguntar') },
        { id: 'PERGUNTAR_E_GRAVAR', icone: 'baixar', titulo: tr('Perguntar e gravar'), desc: tr('Pergunta uma vez, depois automático') },
        { id: 'MANUAL', icone: 'escudo', titulo: tr('Manual'), desc: tr('Sempre pergunta antes de agir') },
        { id: 'FULL', icone: 'soltar', titulo: tr('Full acesso'), desc: tr('Nunca pergunta (revogável)') }
      ];

      // Escolher um nível só altera a prévia. O canal do núcleo é chamado após "Aplicar".
      const pendente = popPermissao.dataset.nivelPendente || nivel;
      const marcarPendente = (id) => {
        popPermissao.dataset.nivelPendente = id;
        for (const linha of popPermissao.querySelectorAll('.v36c-pop-op')) {
          const ativa = linha.dataset.nivel === id;
          linha.classList.toggle('selecionado', ativa);
          linha.querySelector('input').checked = ativa;
        }
        const aplicar = popPermissao.querySelector('#chat-permissao-aplicar');
        if (aplicar) aplicar.disabled = !pode || id === nivel;
      };
      const opcao = (op) => {
        const selecionado = op.id === pendente;
        return h('label', { class: 'v36c-pop-op' + (selecionado ? ' selecionado' : ''), 'data-nivel': op.id },
          h('input', { type: 'radio', name: 'v36-permissao', value: op.id, checked: selecionado, disabled: !pode, onchange: () => marcarPendente(op.id) }),
          h('span', { class: 'v36c-pop-op-icone' }, icone(op.icone, 18)),
          h('span', { class: 'v36c-pop-op-texto' }, h('strong', {}, op.titulo), h('small', {}, op.desc)));
      };
      const fechar = () => void abrirPopPermissao(false);
      const titulo = h('div', { class: 'v36c-pop-cabecalho' },
        h('div', { class: 'v36c-pop-emblema', 'aria-hidden': 'true' }, icone('escudo', 22)),
        h('div', { class: 'v36c-pop-cab-texto' },
          h('strong', {}, tr('Nível de permissão')),
          h('span', {}, tr('Defina como o Prumo pode agir neste projeto'))),
        h('button', { type: 'button', class: 'v36c-pop-fechar', 'aria-label': tr('Fechar'),
          title: tr('Fechar'), onclick: fechar }, DS.icone('fechar')));
      const rodapeAcoes = h('div', { class: 'v36c-pop-acoes' },
        pode && nivel === 'FULL' ? h('button', { type: 'button', class: 'v36c-pop-botao-revogar',
          onclick: () => void escolherNivel('MANUAL') }, DS.icone('sair'), tr('Revogar acesso')) : null,
        h('button', { type: 'button', id: 'chat-permissao-aplicar', class: 'v36c-pop-aplicar',
          disabled: !pode || pendente === nivel,
          onclick: () => void escolherNivel(popPermissao.dataset.nivelPendente || nivel) },
          DS.icone('ok'), tr('Aplicar')));
      popPermissao.replaceChildren(
        titulo,
        h('div', { class: 'v36c-pop-opcoes', role: 'radiogroup', 'aria-label': tr('Nível de permissão') }, ...opcoes.map(opcao)),
        nivel === 'FULL' && resumoPermissao?.validoAte ? h('div', { class: 'v36c-pop-info' }, DS.icone('relogio'), tr('Válido até {data} · {n} ações restantes', { data: new Date(resumoPermissao.validoAte).toLocaleDateString(), n: resumoPermissao.acoesRestantes })) : null,
        (nivel === 'AUTOMATICO' || nivel === 'PERGUNTAR_E_GRAVAR') && permissoesGravadas > 0 ? h('div', { class: 'v36c-pop-info' }, tr('{n} permissões gravadas', { n: permissoesGravadas })) : null,
        h('div', { class: 'v36c-pop-rodape' }, tr('Produção, publicações e credenciais sempre pedem aceite.')),
        rodapeAcoes
      );
    }
    /** O seletor fica na janela, não dentro do composer (que pode ser menor ou recortado).
     * A posição acompanha a entrada do chat tanto no menu expandido quanto no recolhido. */
    function posicionarPopPermissao() {
      if (!popPermissao || popPermissao.hidden || !chipPermissao?.isConnected) return;
      const margem = 12;
      const gatilho = chipPermissao.getBoundingClientRect();
      const largura = Math.min(600, window.innerWidth - margem * 2);
      popPermissao.style.width = largura + 'px';
      popPermissao.style.maxHeight = Math.max(150, window.innerHeight - margem * 2) + 'px';
      const altura = popPermissao.getBoundingClientRect().height;
      const x = Math.max(margem, Math.min(gatilho.left + (gatilho.width - largura) / 2, window.innerWidth - largura - margem));
      const acima = gatilho.top - altura - 10;
      const abaixo = gatilho.bottom + 10;
      const preferido = acima >= margem ? acima : abaixo + altura <= window.innerHeight - margem
        ? abaixo : margem;
      const y = Math.max(margem, Math.min(preferido, window.innerHeight - altura - margem));
      popPermissao.style.left = Math.round(x) + 'px';
      popPermissao.style.top = Math.round(y) + 'px';
    }
    async function abrirPopPermissao(abrir) {
      if (abrir && popPermissao.parentNode !== document.body) document.body.append(popPermissao);
      if (abrir) popPermissao.dataset.nivelPendente = resumoPermissao?.nivel || 'MANUAL';
      else delete popPermissao.dataset.nivelPendente;
      popPermissao.hidden = !abrir;
      chipPermissao.setAttribute('aria-expanded', String(abrir));
      el?.classList.toggle('v36c-permissao-aberta', abrir);
      if (abrir) {
        // Mantém as autorizações no núcleo: nenhuma mudança é enviada antes de Aplicar.
        conteudoDoPop();
        posicionarPopPermissao();
        (popPermissao.querySelector('input:not(:disabled)') || popPermissao).focus({ preventScroll: true });
        await atualizarPermissao();
        if (!popPermissao.hidden) {
          popPermissao.dataset.nivelPendente = resumoPermissao?.nivel || 'MANUAL';
          conteudoDoPop();
          posicionarPopPermissao();
          (popPermissao.querySelector('input:not(:disabled)') || popPermissao).focus({ preventScroll: true });
        }
      }
    }
    /** The person's action in the popover: Full opens the native box in the core (only there); going back to Manual does not open a box — the safe path. */
    async function escolherNivel(nivel) {
      const nivelAtual = resumoPermissao?.nivel || 'MANUAL';
      if (nivel === nivelAtual) { void abrirPopPermissao(false); return; }
      // Cada nível tem o seu canal: FULL concede (a caixa nativa abre só no núcleo), MANUAL revoga — o caminho seguro, sem caixa — e os dois do meio gravam a preferência.
      const resposta = nivel === 'FULL' ? await chamar(() => api.concederModoFull()) : nivel === 'MANUAL' ? await chamar(() => api.revogarModoFull()) : await chamar(() => api.mudarNivelPermissao(nivel));
      if (nivel === 'FULL') {
        if (resposta?.concedido) {
          resumoPermissao = resposta;
          pintarPermissao();
          avisar(tr('Modo Full ativado para os agentes deste computador.'));
        } else if (resposta?.canceled) {
          avisar(tr('Você recusou: nada mudou.'));
        } else {
          avisar(tr('O Modo Full não foi ativado.') + ' ' + textoErro(resposta?.motivo), true);
        }
      } else if (nivel === 'MANUAL') {
        if (resposta?.revogado) {
          resumoPermissao = resposta;
          pintarPermissao();
          avisar(tr('Modo Full revogado. Agentes voltaram a pedir aceite.'));
        }
      } else if (resposta?.mudado) {
        resumoPermissao = resposta;
        pintarPermissao();
        avisar(tr('Nível alterado para {nivel}.', { nivel: nivel === 'PERGUNTAR_E_GRAVAR' ? tr('Perguntar e gravar') : tr('Automático') }));
      }
      void abrirPopPermissao(false);
    }
    // ---------------- Attachments: files from the machine that the person brings into the conversation ----------------
    function tamanhoLegivel(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n + ' B'; }
    function pintarAnexos() {
      linhaAnexos.replaceChildren(...anexosPendentes.map((a, i) => h('span', { class: 'v36c-anexo-chip' }, icone('clipe', 12), h('span', {}, a.nome), h('small', {}, tamanhoLegivel(a.tamanho)), h('button', { type: 'button', 'aria-label': tr('Remover anexo {nome}', { nome: a.nome }), onclick: () => { anexosPendentes.splice(i, 1); pintarAnexos(); } }, '\u00D7'))));
      linhaAnexos.hidden = !anexosPendentes.length;
    }
    async function escolherAnexos() {
      const r = typeof api?.anexoEscolher === 'function' ? await chamar(() => api.anexoEscolher()) : null;
      if (!r || r.canceled || !(r.anexos || []).length) return;
      for (const a of r.anexos) { if (anexosPendentes.length >= 5) break; anexosPendentes.push(a); }
      pintarAnexos();
    }
    /** Orchestrator trace in the chat: which specialists the Orchestrator consulted for this response, and how each one ended up — the same record the activity panel shows in the terminal. */
    function tracoDaOrquestracao(r) {
      const orq = r?.orquestracao; const agentes = orq?.agentes || [];
      if (!agentes.length) return null;
      const estadoDe = (id) => (orq.etapas || []).find((e) => e.agente === id)?.estado || null;
      return h('div', { class: 'v36c-traco', role: 'status', 'aria-label': tr('Especialistas consultados pelo Orchestrator') },
        h('span', { class: 'v36c-traco-titulo' }, tr('Orchestrator →')),
        ...agentes.map((ag) => { const est = estadoDe(ag); return h('span', { class: 'v36c-traco-agente', ...(est ? { 'data-estado': est } : {}) }, h('i', { 'aria-hidden': 'true' }), ag, est ? h('small', {}, tr(est)) : null); }));
    }
    const uuidValido = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
    const idAtual = () => uuidValido(estado.espaco?.id) ? estado.espaco.id : null;
    async function saudar() {
      const v = versao; const abertura = await chamar(() => api.assistenteAbertura(idAtual())); if (v !== versao || !abertura) return;
      // A saudação é a primeira coisa que a pessoa vê: chega já formatada, sem o efeito de digitação que mostra o texto cru antes de ajustar.
      pendente = abertura.pendente; void falar(abertura.linhas, null, null, null, 'local', null, { semDigitacao: true });
    }
    let conversaId = crypto.randomUUID();
    const conversaDaTela = () => conversaId;
    function reiniciar(saudacao = true) { conversaId = crypto.randomUUID(); el.classList.remove('conversando'); versao++; primeira = true; fila = Promise.resolve(); historico = []; pendente = null; delete el.dataset.conversou; msgs.replaceChildren(); projeto = idAtual(); emUso.hidden = true; emUso.replaceChildren(); vozDoChat.parar(); enviar.disabled = false; if (saudacao) void saudar(); }
    function sincronizar() { if (!el) return; void carregarRoster(); void atualizarPermissao(); entrada.setAttribute('aria-label', tr('Mensagem para o Prumo')); mostrarConexao(); if (projeto !== idAtual()) void reiniciar(); }
    function ajustarAltura() { entrada.style.height = 'auto'; entrada.style.height = Math.min(125, entrada.scrollHeight) + 'px'; }
    /** "@qa-geral ...", "@claude ...", "@mesa ...", "fale com o claude ...", "peça ao claude para ..." ou só o nome ("claude") escolhem quem responde, sem botão fixo; vale até outra menção ("@orquestrador" volta ao automático). */
    function aplicarMencao(q) {
      const m = /^@([\w-]+)\s*/.exec(q) || /^(?:fal(?:e|ar)|chame|chamar|converse|conversar)\s+com\s+(?:o\s+|a\s+)?@?([\w-]+)[\s,:.!?]*/i.exec(q) || /^(?:pe(?:ça|ca|de|dir)|manda(?:r)?|diga)\s+(?:para|pra|ao|à|a)\s+(?:o\s+|a\s+)?@?([\w-]+)\s*(?:(?:para|pra|que)\s+)?/i.exec(q) || /^([\w-]+)[.!?]*$/.exec(q); if (!m) return q;
      const chave = m[1].toLowerCase(); const semAcento = (x) => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
      const externo = (roster?.provedores || []).find((p) => p.id === chave && p.disponivel && p.autorizado);
      const agente = (roster?.agentes || []).find((a) => a.id === chave || (a.pessoal ? a.apelido === chave : semAcento(a.nome) === chave));
      if (externo || (chave === 'mesa' && interlocutor !== 'mesa' && (roster?.provedores || []).filter((p) => p.disponivel && p.autorizado).length >= 2)) { if (interlocutor !== chave) escolherInterlocutor(chave); }
      else if (chave === 'orquestrador' || chave === 'prumo' || chave === 'auto') { if (interlocutor !== 'local') escolherInterlocutor('local'); seletorAgente.value = ''; }
      else if (agente) seletorAgente.value = agente.id;
      else return q;
      return q.slice(m[0].length);
    }
    /** Chip do agente que acabou de responder (e da IA externa, se foi ela): aparece com o uso e troca quando o agente muda. */
    function mostrarEmUso(r, ia) {
      // O nome de quem responde já está no título da mensagem: o chip só aparece quando o Orchestrator aciona mais de um agente (ou a Mesa), e some logo depois.
      const nomes = r.orquestracao || r.mesa ? [r.agente?.nome, ia !== 'local' ? INTERLOCUTORES[ia]?.nome : null].filter(Boolean) : [];
      clearTimeout(mostrarEmUso.t); if (nomes.length) mostrarEmUso.t = setTimeout(() => { emUso.hidden = true; emUso.replaceChildren(); }, 8000);
      emUso.replaceChildren(...nomes.map((n) => h('span', { class: 'v36c-uso', 'data-ia': ia }, h('i', { 'aria-hidden': 'true' }), n)));
      emUso.hidden = !nomes.length;
    }
    /** Etapa em andamento para o Painel de atividades: enquanto o agente ou a IA externa responde, o painel já mostra quem está trabalhando. Só na memória desta janela. */
    function iniciarAoVivo(pergunta, agenteId, em = new Date().toISOString()) {
      const lista = (window.PrumoConversasAoVivo ||= []); const ag = (roster?.agentes || []).find((a) => a.id === agenteId);
      // O painel mostra a etapa já no envio: provedor escolhido, agente e a sessão MCP que a ponte declarou neste computador.
      const mcpEstado = (roster?.provedores || []).find((p) => p.id === interlocutor)?.mcpEstado || (roster?.provedores || [])[0]?.mcpEstado || null;
      const item = { id: 'cursando-' + Date.now() + '-' + lista.length, em, inicio: em, fim: null, agente: ag?.id || 'orquestrador', agenteNome: ag?.nome || 'Prumo Orchestrator', pergunta, linhas: [], modo: interlocutor.toUpperCase(), provedor: interlocutor, mcpEstado, mcp: null, orquestracao: null, rota: [], duracaoMs: null, fontes: [], orquestrou: 0, emCurso: true, conversaId, passos: null };
      lista.push(item); return item.id;
    }
    function encerrarAoVivo(id) { const lista = window.PrumoConversasAoVivo; const i = id && lista ? lista.findIndex((x) => x.id === id) : -1; if (i >= 0) lista.splice(i, 1); }
    /** Conversa de agora para o Painel de atividades: fica na memória desta janela por 10 minutos e, ao terminar, o texto também é gravado no histórico (Logs). */
    function publicarAoVivo(r, pergunta, ia, idConversa = conversaId, inicio = null, extras = {}) {
      const lista = (window.PrumoConversasAoVivo ||= []); const fim = new Date().toISOString();
      // O que cada IA fez, na ordem: quem recebeu o pedido, quem consultou o projeto e quem respondeu (IA externa, quando houve).
      const passos = extras.passos || [
        { em: inicio || fim, tom: 'info', titulo: 'Prumo Orchestrator', texto: tr('recebeu o pedido e acionou {a}.', { a: r.agente?.nome || 'Prumo Orchestrator' }) },
        ...(r.orquestracao?.agentes || []).map((ag) => ({ em: fim, tom: 'info', titulo: 'Orchestrator → ' + ag, texto: tr('consultou o projeto') })),
        ...(ia !== 'local' && INTERLOCUTORES[ia] ? [{ em: fim, tom: 'info', titulo: INTERLOCUTORES[ia].nome, texto: tr('respondeu à consulta do chat') }] : [])];
      lista.push({ id: 'vivo-' + Date.now() + '-' + lista.length, em: fim, inicio: inicio || fim, fim, emCurso: false, agente: r.agente?.id || 'orquestrador', agenteNome: r.agente?.nome || 'Prumo Orchestrator', pergunta, conversaId: idConversa,
        linhas: (r.mesa ? [...r.mesa.ias.flatMap((x) => x.linhas), ...r.mesa.resumo] : r.linhas || []).slice(0, 12), modo: String(r.modo || 'LOCAL'), provedor: ia, fontes: (r.fontes || []).map((x) => x.rotulo), orquestrou: r.orquestracao?.agentes?.length || 0,
        // Dados técnicos que o backend devolveu: é o que o painel e o modal mostram como "como esta resposta foi feita".
        mcp: r.mcp || null, rota: (r.rota || []).slice(0, 3).map((z) => ({ agente: z.agente, nome: z.nome, pontos: z.pontos, aprendidos: z.aprendidos || 0, termos: (z.casou || []).slice(0, 4).map((c) => c.termo) })),
        duracaoMs: inicio ? Math.max(0, Date.parse(fim) - Date.parse(inicio)) : null,
        orquestracao: r.orquestracao ? { id: r.orquestracao.id, agentes: r.orquestracao.agentes || [], estado: r.orquestracao.estado, duracaoMs: r.orquestracao.duracaoMs,
          etapas: (r.orquestracao.etapas || []).map((e) => ({ agente: e.agente, estado: e.estado, inicio: e.inicio, fim: e.fim, duracaoMs: e.duracaoMs, fontes: (e.fontes || []).slice(0, 4), fatos: (e.fatos || []).slice(0, 4), erro: e.erro || null })) } : null,
        orquestracaoId: r.orquestracao?.id || null, mesa: r.mesa ? r.mesa.ias.map((x) => ({ nome: x.nome, provedor: x.provedor, linhas: x.linhas.slice(0, 6) })) : null, passos });
      while (lista.length > 30 || (lista[0] && Date.now() - Date.parse(lista[0].em) > 600000)) lista.shift();
    }
    async function perguntar(q, topico) {
      q = String(q || '').trim();
      if (q.length > 2000) {
        avisar(tr('A instrução tem {n} caracteres e ultrapassa o limite permitido de 2.000 caracteres. Reduza ou divida o texto antes de enviar.', { n: q.length }), true);
        return;
      }
      const digitado = q; q = aplicarMencao(q); if (digitado && !q) { entrada.value = ''; ajustarAltura(); return; } if ((q.length < 2 && !anexosPendentes.length) || enviar.disabled) return;
      sincronizar(); const v = versao; const { texto } = bolha('voce'); texto.textContent = q || anexosPendentes.map((a) => '📎 ' + a.nome).join(', '); el.classList.add('conversando'); rolar(true); vozDoChat.parar(); msgs.querySelectorAll('.v36c-seguimentos').forEach((e) => e.remove()); if (!chamada) void falarSeLigado(q, 'voce'); entrada.value = ''; ajustarAltura();
      enviar.disabled = true; const id = idAtual(); const conversaDaPergunta = conversaId; const { fim, atualizar } = ocupado(); const pararSondagem = sondarOrquestracaoLocal(id, conversaDaPergunta, atualizar); const iniciadoEm = new Date().toISOString(); let emCursoId = null;
      try {
        // Pedidos que a tela aberta sabe cumprir (ex.: IDE: "abrir app.ts", "criar arquivo src/x.ts") são feitos ali, sem passar pelo assistente.
        const naTela = await window.PrumoAcoesDaTela?.(q);
        if (naTela) {
          fim();
          const feitoEm = new Date().toISOString();
          // A ação da tela também entra no painel e no histórico: o que foi pedido e o que foi feito, no mesmo horário do chat.
          const passos = [{ em: feitoEm, tom: 'ok', titulo: tr('Ação na tela'), texto: naTela.linhas.join(' ') }];
          publicarAoVivo({ agente: { id: 'orquestrador', nome: 'Prumo Orchestrator' }, linhas: naTela.linhas, modo: 'LOCAL', fontes: [], mesa: null }, q, 'local', conversaDaPergunta, iniciadoEm, { passos });
          void api.conversasRegistrar({ espacoId: id, conversaId: conversaDaPergunta, agente: 'orquestrador', modo: 'LOCAL', pergunta: q, linhas: naTela.linhas, passos, inicio: iniciadoEm, fim: feitoEm });
          await falar(naTela.linhas, null, null, tr('Orquestrador') + ' · ' + tr('na tela'), 'local'); return;
        }
        const t = topico || topicoDe(q); const T = TOPICOS[t];
        // A memória fica apenas nesta janela e é isolada ao trocar de projeto.
        const agenteFixo = seletorAgente.value || (topico ? TOPICO_AGENTE[topico] : null) || null;
        const pergunta = topico && T?.pergunta ? T.pergunta : q;
        const memoria = historico.length ? historico : pendente ? [{ pergunta: '', agente: 'orquestrador', pendente }] : [];
        window.dispatchEvent(new CustomEvent('prumo:pergunta-no-chat', { detail: { pergunta } })); // O Cérebro aberto acende os neurônios que esta pergunta usa.
        emCursoId = iniciarAoVivo(pergunta, agenteFixo, iniciadoEm);
        const anexosEnviados = anexosPendentes;
        const anexosDoEnvio = anexosPendentes.length ? anexosPendentes.map((a) => ({ nome: a.nome, tipo: a.tipo, texto: a.texto ?? null, ...(a.texto ? {} : { caminho: a.caminho }) })) : null;
        const r = await chamar(() => api.assistenteConversar(id, pergunta, { conversaId: conversaDaPergunta, agente: agenteFixo, provedor: interlocutor, primeira: !el.dataset.conversou, historico: memoria, ...(anexosDoEnvio ? { anexos: anexosDoEnvio } : {}) }));
        if (anexosPendentes === anexosEnviados) { anexosPendentes = []; pintarAnexos(); }
        fim(); if (v !== versao) return;
        if (idAtual() !== id) { reiniciar(); return; }
        if (!r) return; el.dataset.conversou = '1'; pendente = r.pendente;
        historico.push({ pergunta, agente: r.agente.id, pendente: r.pendente, resposta: (r.mesa ? r.mesa.resumo : r.linhas || []).join('\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, 3000) }); historico = historico.slice(-6);
        let fontes = r.fontes || []; if (T && !fontes.some((f) => f.aba === T.aba)) fontes = [...fontes, { rotulo: tr(T.rota), aba: T.aba }];
        const ia = MODO_DO_INTERLOCUTOR[r.modo] || 'local';
        if (r.aviso) avisar(r.aviso);
        // IA externa assina a resposta e o agente do Prumo vira contexto; local: o Orchestrator responde direto.
        const origem = r.mcp?.estado === 'CONFIRMADO'
          ? tr('MCP confirmado · {ferramentas}', { ferramentas: r.mcp.ferramentas.join(', ') })
          : r.mcp?.estado === 'NAO_NECESSARIO' ? tr('pergunta geral · MCP não necessário')
            : r.mcp?.estado === 'SEM_PROJETO' ? tr('MCP sem projeto vinculado')
              : r.mcp?.estado === 'NAO_CONFIRMADO' ? tr('MCP não confirmado') : tr('MCP disponível');
        const rotulo = ia === 'local' ? r.agente.nome + ' · ' + tr('local') : INTERLOCUTORES[ia].nome + ' · ' + origem + ' · ' + r.agente.nome;
        if (r.mesa) {
          // Mesa: cada IA aparece com a própria marca e cor; o resumo do Orquestrador vem depois, com a marca da mesa.
          for (const x of r.mesa.ias) if (v === versao) await falar(x.linhas, null, null, x.nome + ' · ' + origem, x.provedor);
          if (v === versao) await falar(r.mesa.resumo, fontes, r.proximos || [], tr('Orquestrador') + ' · ' + tr('resumo da mesa'), 'mesa');
        } else {
          await falar(r.linhas.length ? r.linhas : [tr('Não encontrei nada sobre isso nos dados locais deste projeto.')], fontes, r.proximos || [], rotulo + (r.orquestracao ? ' · ' + tr(r.orquestracao.agentes.length === 1 ? 'orquestrou {n} especialista' : 'orquestrou {n} especialistas', { n: r.orquestracao.agentes.length }) : ''), ia, r.agente);
        }
        if (v === versao) { const traco = tracoDaOrquestracao(r); if (traco) { const linha = msgs.lastElementChild; if (linha?.classList.contains('v36c-fontes')) msgs.insertBefore(traco, linha); else msgs.append(traco); rolar(); } controlesResposta(r, pergunta); mostrarEmUso(r, ia); rolar(); }
        publicarAoVivo(r, pergunta, ia, conversaDaPergunta, iniciadoEm);
      } catch { fim(); avisar(tr('Falha ao consultar o assistente local.'), true); } finally { pararSondagem(); encerrarAoVivo(emCursoId); if (v === versao) enviar.disabled = false; }
    }
    function montar() {
      if (el) return el;
      // A voz e a leitura em voz alta valem para todas as janelas: o que estiver só nesta janela sobe para as preferências gerais.
      const ia = estado.prefs?.ia || {};
      const vozDaJanela = vozDoChat.prefs().vozes.local?.voz;
      if (vozDoChat.lerRespostas() && !ia.lerRespostas) void salvarIaDoChat({ lerRespostas: true });
      if (!ia.voz && vozDaJanela) void salvarIaDoChat({ voz: vozDaJanela });
      vozDoChat.sincronizarComPreferencias({ voz: ia.voz || vozDaJanela, vozPersonagem: ia.vozPersonagem, vozRitmo: ia.vozRitmo, vozTom: ia.vozTom, lerRespostas: ia.lerRespostas || vozDoChat.lerRespostas() });
      // O histórico não é live region: anunciar cada mutação (bolha da própria pessoa, digitação caractere a caractere,
      // fontes, traço da orquestração) spamaria o leitor de tela. Só a resposta pronta do Prumo é anunciada, pelo anunciador abaixo.
      msgs = h('div', { class: 'v36c-msgs', id: 'chat-msgs', 'data-i18n-ignore': '' });
      anunciador = h('div', { class: 'v36-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
      entrada = h('textarea', { id: 'chat-input', rows: 1, maxlength: 2000, placeholder: tr('Pergunte alguma coisa ao Prumo…'), 'aria-label': tr('Mensagem para o Prumo'), autocomplete: 'off' });
      enviar = h('button', { type: 'submit', class: 'v36c-enviar', 'aria-label': tr('Enviar mensagem'), title: tr('Enviar mensagem') }, icone('enviar', 18));
      seletorAgente = h('select', { id: 'chat-agente', class: 'v36c-seletor', 'aria-label': tr('Agente que vai responder') }, h('option', { value: '' }, tr('Agente automático')));
      interlocutores = h('div', { id: 'chat-interlocutor', class: 'v36c-interlocutores', role: 'radiogroup', 'aria-label': tr('Com quem você quer falar') });
      chipPermissao = h('button', { type: 'button', class: 'v36c-permissao', id: 'chat-permissao', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => void abrirPopPermissao(popPermissao.hidden) }, icone('escudo', 14), h('span', {}, tr('Manual')));
      popPermissao = h('section', { id: 'chat-permissao-opcoes', class: 'v36c-permissao-pop', role: 'dialog', tabindex: -1, 'aria-label': tr('Permissão dos agentes neste computador'), hidden: true });
      chipPermissao.setAttribute('aria-controls', 'chat-permissao-opcoes');
      popPermissao.addEventListener('keydown', (e) => { if (e.key === 'Escape') { void abrirPopPermissao(false); chipPermissao.focus(); } });
      window.addEventListener('resize', posicionarPopPermissao);
      document.addEventListener('scroll', () => { if (!popPermissao.hidden) posicionarPopPermissao(); }, true);
      linhaAnexos = h('div', { class: 'v36c-anexos', role: 'status', 'aria-live': 'polite', hidden: true });
      botaoAnexo = h('button', { type: 'button', class: 'v36c-voz v36c-anexo', 'aria-label': tr('Anexar arquivo da máquina'), title: tr('Anexar arquivo da máquina'), onclick: () => void escolherAnexos() }, icone('clipe', 18));
      // O chip de permissão é o único seletor à vista: agente e IA ficam só para tecnologia assistiva (v36-sr), como sempre.
      const barraPermissao = h('div', { class: 'v36c-barra' }, chipPermissao);
      linhaConexao = h('div', { class: 'v36c-conexao', role: 'status', hidden: true });
      botaoMic = h('button', { type: 'button', class: 'v36c-voz v36c-mic', 'aria-pressed': 'false', 'aria-label': tr('Falar para escrever a mensagem'), title: tr('Falar para escrever a mensagem'), onclick: () => void ditar() }, icone('microfone', 18));
      botaoFone = h('button', { type: 'button', class: 'v36c-voz v36c-fone', 'aria-pressed': 'false', 'aria-label': tr('Conversar só por voz'), title: tr('Conversar só por voz'), onclick: () => void conversarPorVoz() }, icone('fone', 18));
      botaoVoz = h('button', { type: 'button', class: 'v36c-voz', 'aria-pressed': String(vozDoChat.lerRespostas()), 'aria-expanded': 'false', 'aria-controls': 'v36-vozes', 'aria-label': tr('Vozes e leitura em voz alta'), title: tr('Vozes e leitura em voz alta'), onclick: alternarPainelDeVozes }, icone('voz', 18));
      botaoConfig = h('button', { type: 'button', class: 'v36c-voz v36c-config-botao', 'aria-expanded': 'false', 'aria-controls': 'v36-config', 'aria-label': tr('Personalidade do agente e configurações do chat'), title: tr('Personalidade do agente e configurações do chat'), onclick: () => void alternarPainelDeConfiguracoes() }, icone('engrenagem', 18));
      botaoHistorico = h('button', { type: 'button', class: 'v36c-voz v36c-hist-botao', 'aria-expanded': 'false', 'aria-controls': 'v36-historico', 'aria-label': tr('Histórico de conversas'), title: tr('Histórico de conversas'), onclick: () => void alternarPainelHistorico() }, icone('historico', 18));
      const sairDaChamada = h('button', { type: 'button', class: 'v36c-fonte', hidden: true, onclick: () => void conversarPorVoz() }, tr('Encerrar conversa por voz'));
      linhaVoz = h('div', { class: 'v36c-voz-estado', role: 'status', 'aria-live': 'polite', hidden: true }, h('span', {}), sairDaChamada);
      const form = h('form', { id: 'chat-form', class: 'v36c-compor' }, h('span', { class: 'v36c-faisca', 'aria-hidden': 'true' }, icone('faisca', 16)), entrada, botaoAnexo, botaoMic, botaoFone, botaoVoz, enviar);
      let controlesLaterais;
      const botaoMais = h('button', { type: 'button', class: 'v36c-voz v36c-ctl-menu', 'aria-expanded': 'false', 'aria-controls': 'v36-controles-opcoes', 'aria-label': tr('Mais opções do chat'), title: tr('Mais opções do chat'), onclick: () => { const aberto = controlesLaterais.classList.toggle('aberto'); botaoMais.setAttribute('aria-expanded', String(aberto)); } }, h('span', { 'aria-hidden': 'true' }, '⋯'));
      const controlesOpcoes = h('div', { class: 'v36c-controles-opcoes', id: 'v36-controles-opcoes' }, botaoHistorico, botaoConfig);
      controlesOpcoes.addEventListener('click', () => { controlesLaterais.classList.remove('aberto'); botaoMais.setAttribute('aria-expanded', 'false'); });
      controlesLaterais = h('div', { class: 'v36c-controles-laterais' }, botaoMais, controlesOpcoes);
      // Agente em uso: aparece quando alguém responde e muda conforme o agente muda; nada fixo na tela.
      emUso = h('div', { class: 'v36c-em-uso', role: 'status', 'aria-live': 'polite', hidden: true });
      const orbita = h('div', { class: 'v36c-orbita', role: 'img', 'aria-label': tr('Prumo Orchestrator, esfera original com três órbitas') }, qc.campo(212, estadoOrb(estado.worker), ''));
      PrumoOrbitas.anexar(orbita);
      painelConfig = h('section', { class: 'v36c-vozes v36c-config', id: 'v36-config', role: 'dialog', 'aria-label': tr('Configurações do chat'), 'data-lazy': 'true', hidden: true });
      el = h('section', { class: 'v36c', id: 'v36-conversa', 'aria-label': tr('Conversa com o Prumo Orchestrator') },
        h('h1', { class: 'v36-sr' }, 'Prumo QA'),
        h('div', { class: 'v36c-topo' }, orbita), msgs, anunciador, controlesLaterais,
        h('div', { class: 'v36c-interacao' }, emUso),
        h('div', { class: 'v36c-compor-caixa' }, h('div', { class: 'v36c-compor-area' }, h('div', { class: 'v36-sr' }, interlocutores, linhaConexao, seletorAgente), barraPermissao, popPermissao, linhaAnexos, linhaVoz, montarPainelDeVozes(), painelConfig, montarPainelHistorico(), form), h('div', { class: 'v36c-rodape' }, rodapeTexto = h('span', {}, tr('Sem IA conectada: respondo com a base offline de QA e os dados deste computador. Abra ⚙ para conectar o Claude ou o Codex.')), h('span', {}, 'Enter envia · Shift+Enter quebra linha'))));
      form.addEventListener('submit', (e) => { e.preventDefault(); void perguntar(entrada.value); });
      document.addEventListener('pointerdown', (e) => {
        if (!popPermissao.hidden && !popPermissao.contains(e.target) && !chipPermissao.contains(e.target)) void abrirPopPermissao(false);
        if (painelHistorico && !painelHistorico.hidden && !painelHistorico.contains(e.target) && !botaoHistorico.contains(e.target)) alternarPainelHistorico(false);
        if (controlesLaterais && !controlesLaterais.contains(e.target)) { controlesLaterais.classList.remove('aberto'); botaoMais.setAttribute('aria-expanded', 'false'); }
      }, true);
      entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
      entrada.addEventListener('paste', (e) => {
        const colado = e.clipboardData?.getData?.('text') || '';
        const selecao = (entrada.selectionEnd || 0) - (entrada.selectionStart || 0);
        if (entrada.value.length - selecao + colado.length > 2000) {
          e.preventDefault();
          if (anexosPendentes.length >= 5) { avisar(tr('O texto colado ultrapassa o limite permitido de 2.000 caracteres e já há 5 anexos nesta mensagem. Remova um anexo ou divida o texto.'), true); return; }
          anexosPendentes.push({ nome: tr('texto colado') + '.txt', tipo: 'texto', texto: colado, tamanho: new TextEncoder().encode(colado).length });
          pintarAnexos();
          avisar(tr('O texto colado tem {n} caracteres e virou um anexo para não perder conteúdo.', { n: colado.length }));
        }
      });
      entrada.addEventListener('input', ajustarAltura);
      void reiniciar(); void carregarRoster();
      return el;
    }
    function contexto(texto) { void montar(); void sincronizar(); void falar([texto], null, null); }
    function focar() { setTimeout(() => entrada?.focus({ preventScroll: true }), 220); }
    function estadoOrbita() { el?.querySelectorAll('.qc-orb, .qc-campo').forEach((e) => { e.dataset.estado = estadoOrb(estado.worker); }); }
    /** Deixa um começo de pergunta no campo, sem enviar, para a pessoa completar (usado pelos menus das telas). */
    function preparar(texto) { void montar(); sincronizar(); entrada.value = String(texto || ''); ajustarAltura(); entrada.focus({ preventScroll: true }); entrada.setSelectionRange(entrada.value.length, entrada.value.length); }
    // Nota da tela: conta o que aconteceu (contexto aprovado, teste feito) sem chamar a IA nem pedir permissão a ninguém.
    return { montar, sincronizar, contexto, focar, estadoOrbita, perguntar, preparar, nota: (linhas, rotulo) => { if (el && msgs) void falar([].concat(linhas).filter(Boolean), null, [], rotulo || nomeIa(), 'local'); }, recarregar: () => { retratos = null; if (el) { void carregarRoster(); } } };
  })();
  function abrirTela(aba) { if (!document.body.classList.contains('v36-encaixado')) flutuante?.fechar(true); void mostrar(aba); }

  // ---------------- Orchestrator flutuante (robô original, balão contextual, painel e lateral) ----------------
  const DICAS = {
    metricas: ['Quer explorar um gráfico ou comparar períodos?', 'Posso te ajudar a interpretar estas métricas.'],
    logs: ['Precisa investigar uma falha nos logs?', 'Posso te ajudar a localizar a etapa com problema.'],
    testes: ['Quer entender os testes deste projeto?', 'Posso te orientar pelos cenários.'],
    agentes: ['Quer conhecer os agentes disponíveis?', 'Posso te explicar como configurá-los.'],
    conexoes: ['Quer revisar suas integrações?', 'Posso te orientar nas configurações de conexão.'],
    projetos: ['Quer explorar um projeto?', 'Posso te ajudar a navegar pelos projetos.'],
    tickets: ['Quer procurar um ticket?', 'Posso te mostrar por onde começar.']
  };
  let flutuante = null;
  function montarFlutuante() {
    const raiz = h('aside', { class: 'v36f', id: 'v36-float', 'aria-label': tr('Atalho do Prumo Orchestrator') });
    const dock = h('div', { class: 'v36f-dock', id: 'v36-float-dock' });
    const encaixe = h('button', { type: 'button', id: 'v36-chat-dock', class: 'v36f-ctl' });
    const fecharBtn = h('button', { type: 'button', id: 'v36-chat-close', class: 'v36f-ctl v36f-fechar', 'aria-label': tr('Fechar chat'), title: tr('Fechar chat') }, icone('fechar', 18));
    const alcaLateral = h('div', { class: 'v36f-grip', id: 'v36-side-grip', role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': tr('Ajustar largura do chat lateral'), title: tr('Arraste para ajustar a largura; use as setas do teclado') }, alca());
    const painel = h('section', { id: 'v36-float-panel', class: 'v36f-painel', hidden: true, role: 'dialog', 'aria-label': tr('Prumo Orchestrator, conversa compacta') }, h('div', { class: 'v36f-barra' }, encaixe, fecharBtn), dock, alcaLateral);
    const orbita = h('span', { class: 'v36f-orbita' }, h('span', { class: 'v36f-robo' }, h('img', { src: asset('robo-original.png'), alt: '', draggable: 'false' })), h('span', { class: 'v36f-alvo', 'aria-hidden': 'true' }));
    const botao = h('button', { type: 'button', id: 'v36-chat-open', class: 'v36f-botao', 'aria-label': tr('Abrir Prumo Orchestrator'), title: 'Prumo Orchestrator', 'aria-expanded': 'false', 'aria-controls': 'v36-float-panel' }, orbita);
    const dica = h('button', { type: 'button', class: 'v36f-dica', 'data-visible': 'false', 'aria-label': tr('Abrir sugestão do Prumo Orchestrator') });
    raiz.append(painel, botao, dica); document.body.append(raiz); PrumoOrbitas.anexar(orbita);
    const encaixado = () => document.body.classList.contains('v36-encaixado');
    function rotularEncaixe() {
      const lado = encaixado(); encaixe.replaceChildren(icone(lado ? 'soltar' : 'encaixar', 18));
      const dicaTxt = lado ? tr('Voltar para chat flutuante') : tr('Encaixar chat na lateral');
      encaixe.setAttribute('aria-label', dicaTxt); encaixe.title = dicaTxt; encaixe.setAttribute('aria-pressed', String(lado)); raiz.classList.toggle('lateral', lado);
    }
    function soltar() { document.body.classList.remove('v36-encaixado'); rotularEncaixe(); }
    let fechando = 0;
    function abrir() {
      if (estado.aba === 'inicio') return; clearTimeout(fechando); esconderDica();
      dock.append(conversa.montar()); conversa.sincronizar(); conversa.estadoOrbita();
      painel.classList.remove('fechando'); painel.hidden = false; raiz.classList.add('aberto'); document.body.classList.add('v36-painel-aberto'); botao.setAttribute('aria-expanded', 'true'); conversa.focar();
    }
    function fechar(imediato = false) {
      if (painel.hidden) { soltar(); return; }
      const devolverFoco = painel.contains(document.activeElement);
      const concluir = () => { painel.hidden = true; painel.classList.remove('fechando'); raiz.classList.remove('aberto'); document.body.classList.remove('v36-painel-aberto'); botao.setAttribute('aria-expanded', 'false'); soltar(); if (devolverFoco && estado.aba !== 'inicio') botao.focus(); };
      clearTimeout(fechando); if (imediato || reduzido()) concluir(); else { painel.classList.add('fechando'); fechando = setTimeout(concluir, 180); }
    }
    botao.addEventListener('click', () => (painel.hidden ? abrir() : fechar()));
    fecharBtn.addEventListener('click', () => fechar());
    encaixe.addEventListener('click', () => { if (painel.hidden) return; document.body.classList.toggle('v36-encaixado'); rotularEncaixe(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden && !document.querySelector('dialog[open]')) { e.preventDefault(); fechar(); } });
    // Largura da lateral: arrastar ou setas do teclado; limites relativos à janela.
    const limites = () => ({ min: Math.min(300, Math.round(innerWidth * .4)), max: Math.min(600, Math.round(innerWidth * .62)) });
    const larguraAtual = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--v36-lateral')) || 440;
    function ajustar(px) { const { min, max } = limites(); const w = Math.max(min, Math.min(max, Math.round(px))); document.documentElement.style.setProperty('--v36-lateral', w + 'px'); alcaLateral.setAttribute('aria-valuemin', min); alcaLateral.setAttribute('aria-valuemax', max); alcaLateral.setAttribute('aria-valuenow', w); }
    let arrastando = false;
    alcaLateral.addEventListener('pointerdown', (e) => { if (!encaixado() || innerWidth <= 840) return; arrastando = true; alcaLateral.classList.add('arrastando'); alcaLateral.setPointerCapture(e.pointerId); e.preventDefault(); });
    alcaLateral.addEventListener('pointermove', (e) => { if (arrastando) ajustar(innerWidth - e.clientX); });
    const fimArraste = () => { arrastando = false; alcaLateral.classList.remove('arrastando'); };
    alcaLateral.addEventListener('pointerup', fimArraste); alcaLateral.addEventListener('pointercancel', fimArraste); alcaLateral.addEventListener('lostpointercapture', fimArraste);
    alcaLateral.addEventListener('keydown', (e) => { if (encaixado() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); ajustar(larguraAtual() + (e.key === 'ArrowLeft' ? 20 : -20)); } });
    // Balão contextual: convida a conversar, sem afirmar leitura de dados.
    let n = 0, tMostrar = 0, tEsconder = 0;
    function esconderDica() { dica.dataset.visible = 'false'; clearTimeout(tEsconder); }
    // O balão guarda o texto já traduzido: ao trocar o idioma ele some em vez de ficar alguns segundos na língua anterior.
    window.addEventListener('prumo:idioma', () => { esconderDica(); dica.textContent = ''; });
    function mostrarDica() {
      const aba = estado.aba; if (aba === 'inicio' || !painel.hidden || document.hidden) return;
      const op = DICAS[aba] || ['Quer ajuda para explorar esta tela?', 'Posso te orientar nesta tela.'];
      dica.textContent = tr(op[n++ % op.length]);
      // 2.10.2: o balão só aparece onde não cobre nenhum controle da tela (ele já ocupa o lugar mesmo invisível).
      if (cobreControle()) return;
      dica.dataset.visible = 'true'; clearTimeout(tEsconder); tEsconder = setTimeout(esconderDica, 6400);
    }
    function cobreControle() {
      // Checar a geometria de cada botão força layout de toda a tela (inclusive tabelas e calendários).
      // Fazemos hit-test só na região coberta pelo balão; mantém a proteção sem varrer centenas de controles.
      const d = dica.getBoundingClientRect(), margem = 8;
      if (!d.width || !d.height) return false;
      const seletor = '#conteudo button, #conteudo a, #conteudo input, #conteudo select, #conteudo textarea, #conteudo summary, #conteudo [role=tab]';
      const esquerda = Math.max(0, d.left - margem), direita = Math.min(innerWidth - 1, d.right + margem);
      const alto = Math.max(0, d.top - margem), baixo = Math.min(innerHeight - 1, d.bottom + margem);
      if (direita < esquerda || baixo < alto) return false;
      for (let y = alto; y <= baixo; y += 16) {
        for (let x = esquerda; x <= direita; x += 20) {
          if (document.elementsFromPoint(x, y).some((el) => !dica.contains(el) && el.closest?.(seletor))) return true;
        }
      }
      return false;
    }
    // Se a tela rolar com o balão aberto, um controle pode passar por baixo dele: esconde.
    document.addEventListener('scroll', () => { if (dica.dataset.visible === 'true') esconderDica(); }, { capture: true, passive: true });
    dica.addEventListener('click', () => { const texto = dica.textContent; esconderDica(); abrir(); conversa.contexto(texto); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) esconderDica(); });
    setInterval(() => { if (dica.dataset.visible !== 'true') mostrarDica(); }, 15500);
    function trocouTela(aba) {
      esconderDica(); clearTimeout(tMostrar);
      if (aba === 'inicio') { fechar(true); return; }
      if (!painel.hidden && !encaixado()) fechar(true);
      tMostrar = setTimeout(mostrarDica, 1050);
    }
    rotularEncaixe();
    return { abrir, fechar, trocouTela };
  }

  // ---------------- Início ----------------
  abas.inicio = async (el) => {
    el.classList.add('v36-inicio');
    if (!estado.worker && typeof atualizarWorker === 'function') await atualizarWorker();
    flutuante?.fechar(true);
    const painel = conversa.montar();
    el.append(painel); conversa.estadoOrbita(); conversa.sincronizar();
  };

  // ---------------- Logs: terminal de eventos do núcleo ----------------
  // Mesma regra de nível do núcleo (atividades.ts): FAIL/ERROR = 50, BLOCKED = 40, demais = 30.
  const nivelDe = (s) => (s === 'ERROR' || s === 'FAIL' ? 'ERROR' : s === 'BLOCKED' ? 'WARN' : 'INFO');
  abas.logs = async (el) => {
    el.classList.add('v36l');
    const root = estado.root; const nomeProjeto = $('#projeto-atual')?.textContent || '';
    let eventos = [], aberto = null, assinatura = '';
    const busca = h('input', { type: 'search', id: 'v36-logs-busca', 'aria-label': tr('Buscar logs'), placeholder: tr('Buscar logs, código, operação ou ferramenta…'), autocomplete: 'off' });
    const fFerramenta = h('select', { id: 'v36-logs-ferramenta', 'aria-label': tr('Filtrar por ferramenta') }, h('option', { value: '' }, tr('Todas as ferramentas')));
    const fNivel = h('select', { id: 'v36-logs-nivel', 'aria-label': tr('Filtrar por nível') }, h('option', { value: '' }, tr('Níveis')), ['INFO', 'WARN', 'ERROR'].map((n) => h('option', { value: n }, n)));
    const fCliente = h('select', { id: 'v36-logs-cliente', 'aria-label': tr('Filtrar por cliente') }, h('option', { value: '' }, tr('Clientes')));
    const limpar = h('button', { type: 'button', class: 'v36l-mini', id: 'v36-logs-limpar', title: tr('Limpar filtros'), 'aria-label': tr('Limpar filtros') }, '↺');
    const corpo = h('div', { class: 'v36l-corpo', id: 'v36-terminal', role: 'log', 'aria-label': tr('Fluxo de eventos do núcleo') });
    const contador = h('span', { id: 'v36-logs-contador', role: 'status', 'aria-live': 'polite' }, tr('Aguardando registros…'));
    const seguir = h('input', { type: 'checkbox', id: 'acompanhar', checked: true });
    const status = h('span', { class: 'v36l-status' }, h('i'), h('span', {}, tr('REGISTROS LOCAIS')));
    const aviso = h('div', { class: 'v36l-aviso', hidden: true }, tr('Histórico parcial: registros inválidos excluídos.'));
    const janela = h('div', { class: 'v36l-janela' });
    const tema = h('button', { type: 'button', class: 'v36l-mini', title: tr('Alternar tema do terminal'), 'aria-label': tr('Alternar tema do terminal'), 'aria-pressed': 'false' }, '◐');
    tema.addEventListener('click', () => { const claro = getComputedStyle(janela).getPropertyValue('--t-bg').trim() === '#f5f8fc'; janela.classList.toggle('escuro', claro); janela.classList.toggle('claro', !claro); tema.setAttribute('aria-pressed', String(claro)); });
    const exportar = h('button', { type: 'button', class: 'v36l-mini', title: tr('Exportar registros'), disabled: !root }, '⇩ ', tr('Exportar'));
    exportar.addEventListener('click', async () => { const r = await chamar(() => api.exportarLogs(root)); if (r?.exported) avisar(tr('Logs exportados.')); });
    const remover = h('button', { type: 'button', class: 'v36l-mini', title: tr('Remover registros'), 'aria-label': tr('Remover registros'), disabled: !root }, DS.icone('lixeira'));
    remover.addEventListener('click', async () => { const r = await chamar(() => api.excluirDados('historico', root)); if (!r || r.canceled) return; eventos = []; assinatura = ''; desenhar(); avisar(tr('Logs removidos: {n} arquivo(s).', { n: r.deleted })); });
    const diagnostico = h('button', { type: 'button', id: 'ver-diagnostico' }, tr('Diagnóstico da interface'));
    diagnostico.addEventListener('click', async () => { const r = await chamar(api.diagnostico); if (!r) return; corpo.querySelector('.v36l-diagnostico')?.remove(); const painel = h('section', { class: 'v36l-diagnostico v36l-detalhe', 'aria-label': tr('Diagnóstico da interface') }, h('div', { class: 'v36l-detalhe-topo' }, h('span', {}, tr('Diagnóstico da interface'))), h('small', {}, tr('Metadados IPC, separados das métricas de QA.')), h('pre', {}, JSON.stringify(r.events, null, 2))); corpo.append(painel); painel.scrollIntoView({ block: 'nearest' }); });
    janela.append(
      h('div', { class: 'v36l-topo' }, h('span', { class: 'v36l-pontos', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', { class: 'v36l-caminho', 'data-i18n-ignore': '' }, 'prumo@local:~/logs ', h('strong', {}, '› ' + (root ? nomeProjeto : '—'))), status, h('div', { class: 'v36l-acoes' }, tema, exportar, remover)),
      h('div', { class: 'v36l-ferramentas' }, h('span', { class: 'v36l-prompt', 'aria-hidden': 'true' }, '❯'), busca, fFerramenta, fNivel, fCliente, limpar),
      corpo,
      h('div', { class: 'v36l-rodape' }, h('div', { class: 'v36l-led' }, h('i'), contador), h('div', { class: 'v36l-rodape-acoes' }, h('label', {}, seguir, h('span', {}, tr('Seguir saída'))), diagnostico)));
    el.append(h('h1', { class: 'v36-sr' }, 'Logs'), janela);
    const boot = (temLinhas) => temLinhas ? h('div', { class: 'v36l-boot' }, DS.info('Selecione uma linha para inspecionar seus metadados. Nenhum comando é executado nesta tela.', { rotulo: 'Como usar' })) : null;
    // Logs de conta são consultáveis mesmo sem projeto escolhido; QA depende de projeto vinculado.
    if (!root) aviso.textContent = tr('Sem projeto selecionado: exibindo apenas o histórico de ações da conta.');
    const chave = (e) => e.operationId + ':' + e.phase;
    // Aparelho e navegador só aparecem quando o runner do teste os declarou (reporter do Prumo); nada é inferido.
    const dispositivosDaExecucao = (x) => [...new Set((x?.resultado?.ambientes || []).map(a => [a.dispositivo || a.projeto, a.viewport].filter(Boolean).join(' · ')).filter(Boolean))].join(' | ');
    const navegadoresDaExecucao = (x) => [...new Set((x?.resultado?.ambientes || []).map(a => [a.navegador, a.versaoDoNavegador].filter(Boolean).join(' ')).filter(Boolean))].join(' | ');
    /** O que aconteceu, em português: a finalidade da operação registrada pelo núcleo, ou o resumo da execução do worker. */
    const POR_TIPO = { ALTERACAO: 'Alteração feita no Prumo: um cadastro, vínculo ou configuração mudou.', EXECUCAO: 'Execução iniciada pela interface.', CONSULTA_AGENTE: 'Consulta a um agente do Prumo.', SESSAO: 'Acesso à conta: entrada, saída ou verificação.', ORQUESTRACAO: 'Orquestração de agentes: o Orchestrator consultou especialistas.' };
    const descricaoDe = (e) => e.descricao || (e.auditoria ? tr(POR_TIPO[e.auditoria.tipo] || '') : '') || (e.execucao ? tr('Execução {t} da rotina {r}.', { t: e.execucao.tipo, r: e.execucao.rotina || '—' }) : '');
    function mensagem(e) {
      const d = descricaoDe(e);
      const partes = mensagemTecnica(e);
      return d ? [h('span', { class: 'v36l-desc' }, semTraducao(d)), ' — ', ...partes] : partes;
    }
    function mensagemTecnica(e) {
      if (e.conversa) return [h('span', {}, tr('Conversa registrada')), ' · ', semTraducao(e.conversa.modo + ' · ' + ms(e.durationMs))];
      if (e.auditoria) return [h('span', {}, tr('Ação auditada')), ' · ', semTraducao(e.state + ' · ' + e.auditoria.tipo + ' · ' + ms(e.durationMs))];
      if (e.execucao) return [h('span', {}, tr('Execução registrada')), ' · ', semTraducao(e.state + ' · ' + e.execucao.tipo)];
      return e.phase === 'start' ? [h('span', {}, tr('Operação iniciada')), ' · ', semTraducao(e.origin + '/' + e.client)] : [h('span', {}, tr('Operação encerrada')), ' · ', semTraducao([e.state, e.summary?.code, ms(e.durationMs)].filter(Boolean).join(' · '))];
    }
    function detalhe(e) {
      const campos = [...(descricaoDe(e) ? [['O que é', descricaoDe(e)]] : []), ['Horário completo', e.at], ['Operação / correlação', e.operationId], ['Fase', e.phase], ['Ferramenta', e.tool], ['Origem', e.origin], ['Cliente (declarado)', e.client], ['Estado', e.state], ['Duração', ms(e.durationMs)], ['Código', e.summary?.code || '—'], ['Evidência', e.summary?.evidenceJobId || '—'],
        ...(e.auditoria ? [['Tipo de ação', e.auditoria.tipo], ['Conta responsável', e.auditoria.usuarioId || 'Não informada'], ['Projeto', e.auditoria.espacoId || 'Não informado'], ['Ambiente', e.auditoria.ambiente || 'Não informado pelo executor'], ['Dispositivo', e.auditoria.dispositivo || 'Não informado pelo executor'], ['Navegador', e.auditoria.navegador || 'Não informado pelo executor']] : []),
        ...(e.conversa ? [['Agente', e.conversa.agente], ['Modo', e.conversa.modo], ['Conversa', e.conversa.conversaId || e.conversa.id], ['Início', e.conversa.inicio || e.conversa.em], ['Fim', e.conversa.fim || e.conversa.em],
          ['Pergunta', e.conversa.pergunta || '—'], ['Passos', (e.conversa.passos || []).map(p => (p.titulo ? p.titulo + ': ' : '') + (p.texto || '')).join('\n') || '—'], ['Resposta', (e.conversa.linhas || []).join('\n') || '—']] : []),
        ...(e.execucao ? [['Tipo de teste', e.execucao.tipo], ['Rotina', e.execucao.rotina || '—'], ['Ambiente', e.execucao.ambiente || 'Não informado pelo executor'], ['Dispositivo', dispositivosDaExecucao(e.execucao) || 'Não informado pelo executor'], ['Navegador', navegadoresDaExecucao(e.execucao) || 'Não informado pelo executor'], ['Resultado', e.execucao.resultado?.status || e.execucao.estado]] : [])];
      const ev = e.summary?.evidenceJobId;
      return h('div', { class: 'v36l-detalhe', role: 'region', 'aria-label': tr('Detalhes do log') },
        h('div', { class: 'v36l-detalhe-topo' }, '↳ ', h('span', {}, tr('Inspeção de evento')), ' · ', semTraducao('op-' + e.operationId.slice(0, 8))),
        h('dl', {}, campos.map(([k, v]) => h('div', {}, h('dt', {}, tr(k)), h('dd', { 'data-i18n-ignore': '' }, String(v))))),
        h('pre', {}, JSON.stringify(e.conversa || e.auditoria || e.execucao || e, null, 2)),
        h('small', {}, tr('Somente os metadados registrados pelo núcleo para esta operação.')),
        ev ? h('button', { type: 'button', class: 'v36l-mini', onclick: () => { estado.jobId = ev; void mostrar('evidencias'); } }, tr('Ver evidência')) : null);
    }
    function linha(e) {
      const nivel = nivelDe(e.state), ab = aberto === chave(e);
      const b = h('button', { type: 'button', class: 'v36l-linha v36-log-line', 'data-level': nivel, 'data-state': e.state, 'aria-expanded': String(ab), title: e.operationId },
        h('span', { class: 'v36l-hora' }, hms(e.at)), h('span', { class: 'v36l-nivel', 'data-level': nivel }, nivel), h('span', { class: 'v36l-op' }, 'op-' + e.operationId.slice(0, 6)),
        h('span', { class: 'v36l-fase' }, e.tool), h('span', { class: 'v36l-msg' }, ...mensagem(e)), h('span', { class: 'v36l-seta', 'aria-hidden': 'true' }, ab ? '⌃' : '⌄'));
      b.addEventListener('click', () => { aberto = ab ? null : chave(e); desenhar(); corpo.querySelector('[data-log="' + chave(e) + '"]')?.scrollIntoView({ block: 'nearest' }); });
      return h('div', { class: 'v36l-evento', 'data-log': chave(e) }, b, ab ? detalhe(e) : null);
    }
    function desenhar() {
      const q = busca.value.trim().toLowerCase();
      const linhas = eventos.filter((e) => (!fFerramenta.value || e.tool === fFerramenta.value) && (!fNivel.value || nivelDe(e.state) === fNivel.value) && (!fCliente.value || e.client === fCliente.value)
        && (!q || [e.operationId, e.tool, e.state, e.origin, e.client, e.phase, e.summary?.code, descricaoDe(e), e.conversa?.pergunta, (e.conversa?.linhas || []).join(' '), (e.conversa?.passos || []).map(p => p.texto).join(' ')].join(' ').toLowerCase().includes(q)));
      const diag = corpo.querySelector('.v36l-diagnostico'); corpo.replaceChildren(boot(linhas.length > 0), aviso, ...linhas.map(linha));
      if (!linhas.length) corpo.append(h('div', { class: 'v36l-vazio' }, eventos.length ? tr('Nenhum registro para estes filtros.') : tr('Nenhuma ação auditada nesta conta nem operação de QA neste projeto.')));
      if (diag) corpo.append(diag);
      const ops = new Set(linhas.map((e) => e.operationId)).size;
      contador.textContent = tr('{n} registros · {m} operações', { n: linhas.length, m: ops });
      if (seguir.checked && !aberto) corpo.scrollTop = corpo.scrollHeight;
    }
    function preencher(sel, valores) { const atual = sel.value; const primeiro = sel.options[0]; sel.replaceChildren(primeiro, ...valores.map((v) => h('option', { value: v }, v))); sel.value = valores.includes(atual) ? atual : ''; }
    async function carregar() {
      const idDoProjeto = estado.espaco?.id ?? null;
      const [r, diagnosticos, jobs, conversasDoProjeto, conversasDaConta] = await Promise.all([
        root ? chamarSemAviso(() => api.logs(root, { limit: 1000 })) : Promise.resolve(null),
        chamarSemAviso(() => api.diagnostico()),
        idDoProjeto ? chamarSemAviso(() => api.execucoes({ espacoId: idDoProjeto, limite: 200 })) : Promise.resolve(null),
        idDoProjeto ? chamarSemAviso(() => api.conversasListar(idDoProjeto, null)) : Promise.resolve(null),
        chamarSemAviso(() => api.conversasListar(null, null))
      ]);
      const conversas = [...(conversasDoProjeto || []), ...(conversasDaConta || [])].filter((c, i, lista) => lista.findIndex((x) => x.id === c.id) === i);
      if (estado.root !== root || estado.aba !== 'logs' || (!janela.isConnected && eventos.length)) return;
      const auditoria = diagnosticos?.auditoria;
      const registrosDeAcoes = (auditoria?.eventos || []).map(a => ({
        operationId: a.id, at: a.at, phase: 'end', tool: a.canal, state: a.estado, origin: 'INTERFACE',
        client: 'prumo', durationMs: a.duracaoMs, summary: { code: a.codigo }, auditoria: a, descricao: a.descricao
      }));
      const execucoes = (jobs?.execucoes || []).map(x => ({
        operationId: x.id, at: x.termino || x.terminadoEm || x.inicio || x.iniciadoEm || x.criadoEm,
        phase: 'end', tool: 'worker:' + x.tipo, state: x.resultado?.status || x.estado,
        origin: 'WORKER', client: 'prumo', durationMs: x.duracaoMs || 0,
        summary: { code: x.erro || null }, execucao: x
      })).filter(x => x.at);
      const registrosDeConversas = (conversas || []).filter(c => c.pergunta).map(c => ({
        operationId: 'conversa-' + (c.conversaId || c.id), at: c.fim || c.em, phase: 'end', tool: 'agente:' + c.agente, state: 'OK', origin: 'CHAT', client: 'prumo',
        durationMs: c.inicio && c.fim ? Math.max(0, Date.parse(c.fim) - Date.parse(c.inicio)) : 0, summary: { code: c.modo }, conversa: c,
        descricao: tr('Troca registrada no chat: ') + c.pergunta
      }));
      const novos = [...(r?.events || []), ...registrosDeAcoes, ...execucoes, ...registrosDeConversas].sort((a, b) => a.at.localeCompare(b.at) || (a.phase === 'start' ? -1 : 1));
      const ass = novos.length + '|' + (novos.at(-1) ? chave(novos.at(-1)) + novos.at(-1).at : '') + '|' + r?.complete + '|' + auditoria?.invalidos;
      if (ass === assinatura) return; assinatura = ass; eventos = novos;
      aviso.hidden = !!r?.complete && !auditoria?.invalidos || !root && !auditoria?.invalidos;
      if (!aviso.hidden && auditoria?.invalidos) aviso.textContent = tr('Auditoria parcial: há registros inválidos.');
      else if (!root) { aviso.hidden = false; aviso.textContent = tr('Sem projeto selecionado: apenas ações da conta.'); }
      preencher(fFerramenta, [...new Set(eventos.map((e) => e.tool))].sort((a, b) => String(a).localeCompare(String(b)))); preencher(fCliente, [...new Set(eventos.map((e) => e.client))].sort((a, b) => String(a).localeCompare(String(b)))); desenhar();
    }
    function acompanhar() { clearInterval(estado.timer); status.classList.toggle('vivo', seguir.checked); status.lastChild.textContent = seguir.checked ? tr('AO VIVO · REGISTROS LOCAIS') : tr('REGISTROS LOCAIS'); if (seguir.checked) estado.timer = setInterval(carregar, 2000); }
    busca.addEventListener('input', desenhar); [fFerramenta, fNivel, fCliente].forEach((c) => c.addEventListener('change', desenhar));
    limpar.addEventListener('click', () => { busca.value = ''; fFerramenta.value = ''; fNivel.value = ''; fCliente.value = ''; desenhar(); });
    seguir.addEventListener('change', () => { acompanhar(); if (seguir.checked) desenhar(); });
    await carregar(); if (!eventos.length) desenhar(); acompanhar();
  };
  const graficos = (() => {
    const tokens = () => { const c = getComputedStyle(document.documentElement); const g = (n, p) => c.getPropertyValue(n).trim() || p; return { texto: g('--texto', '#e8eefc'), suave: g('--suave', '#9aa8c2'), linha: g('--linha', '#26324a'), acento: g('--acento', '#6ea8ff'), fundo: g('--fundo', '#0b1020'), ok: g('--ok', '#54d39b'), aviso: g('--aviso', '#e8b84a'), falha: g('--falha', '#ff7b8c'), neutro: g('--neutro', '#9aa8c2') }; };
    /**
     * A cor de um item do gráfico vem do tema, lida na hora do desenho: quem chama passa o tom ("ok",
     * "aviso", "falha"), não um hex. O mapa fixo de antes pintava o verde do tema escuro sobre o tema
     * claro, e o número ficava com uma cor que a tela inteira desmentia.
     */
    const corDoItem = (t, item) => item.cor || t[item.tom] || t.acento;
    const alfa = (cor, a) => echarts.color.modifyAlpha(cor, a);
    const degrade = (cor, de = 0.55, ate = 1, horizontal = true) => new echarts.graphic.LinearGradient(0, 0, horizontal ? 1 : 0, horizontal ? 0 : 1, [{ offset: 0, color: alfa(cor, de) }, { offset: 1, color: alfa(cor, ate) }]);
    const fonte = () => getComputedStyle(document.documentElement).getPropertyValue('--fonte-ui').trim() || 'system-ui, sans-serif';
    const instancia = (host) => { const c = echarts.getInstanceByDom(host) || echarts.init(host, null, { renderer: 'canvas' }); c.resize(); return c; };
    const liberar = (host) => { echarts.getInstanceByDom(host)?.dispose(); };
    function vazio(host) { liberar(host); host.replaceChildren(h('div', { class: 'v36m-vazio' }, tr('Sem dados para estes filtros.'))); }
    /** Dica em elemento (não em texto com estilo embutido), para valer sob a política de segurança da janela. */
    const dica = (titulo, linhas) => h('div', { class: 'v36m-tip' }, h('b', {}, titulo), ...linhas.map(([cor, nome, valor]) => h('div', { class: 'v36m-tip-linha' }, h('i', { 'data-cor': '' }), h('span', {}, nome), h('b', {}, valor))));
    const pintarMarcadores = (no, cores) => { [...no.querySelectorAll('i[data-cor]')].forEach((i, k) => { i.style.background = cores[k]; }); return no; };
    const baseDaDica = (t) => ({ backgroundColor: 'transparent', borderWidth: 0, padding: 0, extraCssText: 'box-shadow:none;', textStyle: { color: t.texto, fontFamily: fonte() }, confine: true });
    const eixoTexto = (t) => ({ color: t.suave, fontSize: 11, fontFamily: fonte() });
    const reduzido = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // O canvas anima por conta própria: sob movimento reduzido a preferência é lida de novo a cada desenho.
    const animacao = () => reduzido() ? { animation: false } : { animation: true, animationDuration: 650, animationDurationUpdate: 350, animationEasing: 'cubicOut' };
    /** Para o leitor de tela o gráfico é uma imagem; sem descrição, ninguém lê os números que ele desenha. */
    const acessibilidade = (descricao) => ({ enabled: true, label: { description: descricao } });
    const resumo = (itens, sufixo = '') => itens.slice(0, 8).map((i) => `${i.rot}: ${i.n}${sufixo}`).join(', ') + (itens.length > 8 ? ' ' + tr('e mais {n} restante(s)', { n: itens.length - 8 }) : '');
    const descricaoDaSerie = (s, cats) => { const total = s.valores.reduce((a, b) => a + b, 0); const pico = Math.max(...s.valores); return tr('{nome}: total {total}, pico de {pico} em {dia}.', { nome: s.nome, total, pico, dia: cats[s.valores.indexOf(pico)] || '' }); };

    function linhaTempo(host, cats, series, tipo) {
      const W = host.clientWidth; if (!cats.length || W < 40) return vazio(host);
      const t = tokens(), c = instancia(host), muitos = cats.length > 14;
      const montar = (s, si) => {
        const cor = s.cor || t.acento, barra = si === 0 && tipo === 'bars';
        if (barra) return { name: s.nome, type: 'bar', data: s.valores, barMaxWidth: 26, itemStyle: { borderRadius: [5, 5, 0, 0], color: degrade(cor, 0.35, 1, false) }, emphasis: { itemStyle: { color: cor } } };
        return { name: s.nome, type: 'line', data: s.valores, smooth: 0.35, showSymbol: false, symbolSize: 7, sampling: 'lttb',
          lineStyle: s.tracejado ? { color: cor, width: 1.6, type: 'dashed' } : { color: cor, width: 3, shadowBlur: 14, shadowColor: alfa(cor, 0.55), shadowOffsetY: 4 },
          itemStyle: { color: cor, borderColor: t.fundo, borderWidth: 2 },
          areaStyle: si === 0 && tipo === 'area' ? { color: degrade(cor, 0.34, 0.02, false) } : undefined, emphasis: { focus: 'series' } };
      };
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Série no tempo com {n} ponto(s): {s}', { n: cats.length, s: series.map((x) => descricaoDaSerie(x, cats)).join(' ') })), textStyle: { fontFamily: fonte() },
        grid: { left: 8, right: 14, top: 16, bottom: muitos ? 34 : 6, containLabel: true },
        xAxis: { type: 'category', data: cats, boundaryGap: tipo === 'bars', axisLine: { lineStyle: { color: t.linha } }, axisTick: { show: false }, axisLabel: eixoTexto(t) },
        yAxis: { type: 'value', minInterval: 1, axisLabel: eixoTexto(t), splitLine: { lineStyle: { color: t.linha, type: 'dashed', opacity: 0.55 } } },
        dataZoom: [{ type: 'inside', throttle: 30 }, ...(muitos ? [{ type: 'slider', height: 14, bottom: 4, borderColor: 'transparent', backgroundColor: alfa(t.linha, 0.35), fillerColor: alfa(t.acento, 0.22), handleSize: 14, brushSelect: false, showDetail: false, dataBackground: { lineStyle: { opacity: 0 }, areaStyle: { opacity: 0 } } }] : [])],
        tooltip: { ...baseDaDica(t), trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: t.suave, type: 'dashed', width: 1 } },
          formatter: (ps) => { const lista = [].concat(ps); return pintarMarcadores(dica(lista[0].axisValueLabel, lista.map((p) => [p.color, p.seriesName, String(p.value)])), lista.map((p) => typeof p.color === 'string' ? p.color : t.acento)); } },
        series: series.map(montar) }, true);
    }

    function barras(host, itens, sufixo = '') {
      if (!itens.length || host.clientWidth < 40) return vazio(host);
      const t = tokens(), c = instancia(host);
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Barras: {itens}', { itens: resumo(itens, sufixo) })), textStyle: { fontFamily: fonte() },
        grid: { left: 8, right: 64, top: 8, bottom: 8, containLabel: true },
        xAxis: { type: 'value', show: false, max: (v) => Math.max(1, v.max) },
        yAxis: { type: 'category', inverse: true, data: itens.map((i) => i.rot), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { ...eixoTexto(t), color: t.texto, width: 130, overflow: 'truncate' } },
        tooltip: { ...baseDaDica(t), trigger: 'item', formatter: (p) => pintarMarcadores(dica(p.name, [[p.color, tr('Total'), p.value + sufixo]]), [corDoItem(t, itens[p.dataIndex])]) },
        series: [{ type: 'bar', barWidth: Math.max(8, Math.min(16, 150 / itens.length)), showBackground: true, backgroundStyle: { color: alfa(t.linha, 0.35), borderRadius: 8 },
          data: itens.map((i) => ({ value: i.n, itemStyle: { borderRadius: 8, color: degrade(corDoItem(t, i), 0.4, 1) } })),
          label: { show: true, position: 'right', fontWeight: 700, fontSize: 11, color: t.texto, formatter: (p) => p.value + sufixo }, emphasis: { itemStyle: { shadowBlur: 12, shadowColor: 'rgba(110,168,255,.35)' } } }] }, true);
    }

    function rosca(host, itens) {
      const total = itens.reduce((a, b) => a + b.n, 0); if (!total || host.clientWidth < 40) return vazio(host);
      const t = tokens(), c = instancia(host);
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Rosca: total {total}. {itens}', { total, itens: resumo(itens.filter((i) => i.n)) })), textStyle: { fontFamily: fonte() },
        title: { text: String(total), left: '31%', top: 'center', textAlign: 'center', textVerticalAlign: 'middle', textStyle: { color: t.texto, fontSize: 26, fontWeight: 700, fontFamily: fonte() } },
        legend: { orient: 'vertical', right: 6, top: 'center', icon: 'circle', itemWidth: 9, itemHeight: 9, itemGap: 9, textStyle: { color: t.suave, fontSize: 11, fontFamily: fonte() }, formatter: (nome) => `${nome}  ${itens.find((i) => i.rot === nome)?.n ?? ''}` },
        tooltip: { ...baseDaDica(t), trigger: 'item', formatter: (p) => pintarMarcadores(dica(p.name, [[p.color, tr('Total'), `${p.value} · ${Math.round(p.percent)}%`]]), [p.color]) },
        series: [{ type: 'pie', radius: ['58%', '84%'], center: ['31%', '50%'], padAngle: 3, avoidLabelOverlap: true, label: { show: false }, labelLine: { show: false },
          itemStyle: { borderRadius: 9, borderColor: t.fundo, borderWidth: 2 }, emphasis: { scaleSize: 6, itemStyle: { shadowBlur: 18, shadowColor: 'rgba(0,0,0,.4)' } },
          data: itens.filter((i) => i.n).map((i) => ({ name: i.rot, value: i.n, itemStyle: { color: corDoItem(t, i) } })) }] }, true);
    }

    function faixas(host, itens) {
      const total = itens.reduce((a, b) => a + b.n, 0); if (!total || host.clientWidth < 40) return vazio(host);
      const t = tokens(), c = instancia(host);
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Faixas: total {total}. {itens}', { total, itens: resumo(itens.filter((i) => i.n)) })), textStyle: { fontFamily: fonte() },
        grid: { left: 4, right: 4, top: '22%', height: 46, containLabel: false },
        xAxis: { type: 'value', show: false, max: total }, yAxis: { type: 'category', data: [''], show: false },
        legend: { bottom: 4, icon: 'circle', itemWidth: 9, itemHeight: 9, textStyle: { color: t.suave, fontSize: 11, fontFamily: fonte() } },
        tooltip: { ...baseDaDica(t), trigger: 'item', formatter: (p) => pintarMarcadores(dica(p.seriesName, [[p.color, tr('Total'), `${p.value} / ${total}`]]), [p.color]) },
        series: itens.filter((i) => i.n).map((i, k, todos) => ({ name: i.rot, type: 'bar', stack: 'total', data: [i.n], barWidth: 46,
          itemStyle: { color: degrade(corDoItem(t, i), 0.7, 1), borderRadius: k === 0 ? [10, 0, 0, 10] : k === todos.length - 1 ? [0, 10, 10, 0] : 0, borderColor: t.fundo, borderWidth: 1 },
          label: { show: i.n / total > 0.08, formatter: String(i.n), color: t.fundo, fontWeight: 700, fontSize: 11 }, emphasis: { focus: 'series' } })) }, true);
    }

    /** Mapa de calor de dia da semana por hora: mostra quando a atividade acontece. dados: [hora, dia, total]. */
    function calor(host, { dados, max, dias }) {
      if (!dados.length || host.clientWidth < 40) return vazio(host);
      const t = tokens(), c = instancia(host);
      const pico = dados.reduce((a, b) => (b[2] > a[2] ? b : a), dados[0]);
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Mapa de calor de dia da semana por hora. Pico: {dia} às {hora}h com {n} registro(s).', { dia: dias[pico[1]], hora: String(pico[0]).padStart(2, '0'), n: pico[2] })), textStyle: { fontFamily: fonte() },
        grid: { left: 8, right: 14, top: 8, bottom: 40, containLabel: true },
        xAxis: { type: 'category', data: Array.from({ length: 24 }, (_, h24) => String(h24).padStart(2, '0')), splitArea: { show: false }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { ...eixoTexto(t), interval: 1 } },
        yAxis: { type: 'category', data: dias, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: eixoTexto(t) },
        visualMap: { min: 0, max: Math.max(1, max), calculable: false, orient: 'horizontal', left: 'center', bottom: 2, itemWidth: 10, itemHeight: 120, textStyle: { color: t.suave, fontSize: 10 }, inRange: { color: [alfa(t.linha, 0.5), alfa(t.acento, 0.55), t.acento] } },
        tooltip: { ...baseDaDica(t), formatter: (p) => pintarMarcadores(dica(`${dias[p.value[1]]} · ${String(p.value[0]).padStart(2, '0')}h`, [[t.acento, tr('Atividades'), String(p.value[2])]]), [t.acento]) },
        series: [{ type: 'heatmap', data: dados, itemStyle: { borderRadius: 4, borderColor: t.fundo, borderWidth: 3 }, emphasis: { itemStyle: { shadowBlur: 10, shadowColor: alfa(t.acento, 0.6) } }, progressive: 1000 }] }, true);
    }

    /** Calendário de atividade por dia, no estilo de contribuições do GitHub. dados: [AAAA-MM-DD, total]. */
    function calendario(host, { de, ate, dados, max }) {
      if (host.clientWidth < 40) return vazio(host);
      const t = tokens(), c = instancia(host), idioma = PrumoI18n.idioma === 'en' ? 'en-US' : 'pt-BR';
      const nomeDoMes = (m) => new Date(2024, m - 1, 1).toLocaleDateString(idioma, { month: 'short' });
      const nomesDosDias = [0, 1, 2, 3, 4, 5, 6].map((d) => new Date(2024, 0, 7 + d).toLocaleDateString(idioma, { weekday: 'short' }));
      const ativos = dados.filter(([, n]) => n > 0), pico = ativos.reduce((a, b) => (b[1] > a[1] ? b : a), ativos[0]);
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Calendário de {de} até {ate}: {n} dia(s) com atividade.', { de, ate, n: ativos.length }) + (pico ? ' ' + tr('Pico: {dia} com {n} registro(s).', { dia: pico[0], n: pico[1] }) : '')), textStyle: { fontFamily: fonte() },
        visualMap: { min: 0, max: Math.max(1, max), show: false, inRange: { color: [alfa(t.linha, 0.5), alfa(t.acento, 0.5), t.acento] } },
        calendar: { range: [de, ate], left: 34, right: 10, top: 28, bottom: 8, cellSize: ['auto', 'auto'], itemStyle: { color: alfa(t.linha, 0.3), borderColor: t.fundo, borderWidth: 3, borderRadius: 4 }, splitLine: { show: false }, yearLabel: { show: false },
          dayLabel: { firstDay: 1, nameMap: nomesDosDias, color: t.suave, fontSize: 10 }, monthLabel: { nameMap: Array.from({ length: 12 }, (_, m) => nomeDoMes(m + 1)), color: t.suave, fontSize: 10 } },
        tooltip: { ...baseDaDica(t), formatter: (p) => pintarMarcadores(dica(p.value[0], [[t.acento, tr('Atividades'), String(p.value[1])]]), [t.acento]) },
        series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: dados, itemStyle: { borderRadius: 4 }, emphasis: { itemStyle: { shadowBlur: 10, shadowColor: alfa(t.acento, 0.6) } } }] }, true);
    }

    /**
     * Selo de qualidade: medidor com as bandas do Lighthouse (90+ verde, 50–89 laranja, abaixo vermelho),
     * a letra no centro e a nota embaixo. É a primeira coisa da tela, como no Overview do SonarQube.
     */
    function selo(host, { nota, letra, tom }) {
      if (host.clientWidth < 40) return vazio(host);
      const t = tokens(), c = instancia(host);
      const cor = t[tom] || t.aviso;
      c.setOption({ ...animacao(), aria: acessibilidade(tr('Selo de qualidade {letra}, nota {nota} de 100.', { letra, nota })), textStyle: { fontFamily: fonte() },
        series: [{ type: 'gauge', startAngle: 220, endAngle: -40, min: 0, max: 100, radius: '92%', center: ['50%', '56%'],
          progress: { show: true, width: 14, roundCap: true, itemStyle: { color: cor, shadowBlur: 12, shadowColor: alfa(cor, 0.5) } },
          axisLine: { lineStyle: { width: 14, color: [[0.5, alfa(t.linha, 0.85)], [0.9, alfa(t.linha, 0.85)], [1, alfa(t.linha, 0.85)]] } },
          axisTick: { distance: -18, splitNumber: 5, lineStyle: { color: t.linha, width: 1 } },
          splitLine: { distance: -20, length: 8, lineStyle: { color: t.linha, width: 2 } },
          axisLabel: { distance: 12, color: t.suave, fontSize: 9, fontFamily: fonte(), formatter: (v) => (v === 0 || v === 50 || v === 90 || v === 100 ? v : '') },
          pointer: { icon: 'circle', width: 8, height: 8, offsetCenter: [0, 0], show: false },
          anchor: { show: false }, title: { show: false },
          detail: { valueAnimation: true, offsetCenter: [0, '-8%'], fontSize: 30, fontWeight: 800, color: cor, fontFamily: fonte(), formatter: () => letra },
          data: [{ value: nota }] }] }, true);
    }

    return { linhaTempo, barras, rosca, faixas, calor, calendario, selo, liberar };
  })();
  // O painel Qualidade é um arquivo à parte do bundle das telas: sem este acesso, ele não tem como desenhar.
  window.graficos = graficos;
const PARECER_DA_EQUIPE = { BLOQUEADO: 'Bloqueado', COM_PENDENCIAS: 'Com pendências', SEM_BLOQUEIOS: 'Sem bloqueios' };
const MOTIVO_DA_AUSENCIA = {
  ARQUIVO_INVALIDO: 'O relatório da equipe de qualidade não é um arquivo comum.',
  JSON_QUEBRADO: 'O relatório da equipe de qualidade está com o JSON quebrado.',
  ESQUEMA_DIVERGENTE: 'O relatório da equipe de qualidade usa um formato que este aplicativo não conhece.',
  AINDA_NAO_RODOU: 'A equipe de qualidade ainda não rodou neste computador.'
};

/** Um número só é mostrado quando foi produzido pela leitura dos arquivos da árvore local. */
function inventarioDoCodigoDoPrumo(codigo) {
  if (!codigo) return [h('p', { class: 'qp-aviso' }, tr('Este relatório não contém a medição do código do Prumo. Execute novamente o gate de qualidade.'))];
  const estado = codigo.git.alteracoesPendentes === null ? tr('estado Git não verificado')
    : codigo.git.alteracoesPendentes ? tr('com alterações locais não commitadas') : tr('sem alterações locais');
  return [
    h('p', { class: 'qp-linha' }, h('strong', {}, semTraducao(milhar(codigo.arquivos))),
      ' ', tr('arquivos-fonte'), ' · ', h('strong', {}, semTraducao(milhar(codigo.linhas))),
      ' ', tr('linhas lidas'), ' · ', semTraducao(milhar(codigo.arquivosDeTeste)), ' ', tr('arquivos de testes')),
    h('p', { class: 'qp-origem' },
      tr('Fonte: repositório local, incluindo alterações ainda não commitadas.'),
      ' ', tr('Revisão Git:'), ' ', semTraducao(codigo.git.revisao ?? '—'), ' · ', estado,
      ' · ', tr('Leitura:'), ' ', semTraducao(new Date(codigo.geradoEm).toLocaleString())),
    h('ul', { class: 'qp-portoes' }, codigo.porArea.map(a =>
      h('li', {}, h('span', {}, semTraducao(a.area)),
        ' · ', semTraducao(milhar(a.arquivos)), ' ', tr('arquivos'),
        ' · ', semTraducao(milhar(a.linhas)), ' ', tr('linhas')))),
    h('p', { class: 'qp-origem' },
      tr('A contagem inclui linhas em branco e comentários; não é cobertura de testes nem execução.'),
      codigo.excluidos ? ' ' + tr('{n} fonte(s) não puderam ser lidas.', { n: milhar(codigo.excluidos) }) : '')
  ];
}

function visaoDoPrumo(leitura) {
  if (!leitura || leitura.disponivel !== true) {
    return [DS.estadoTela('bloqueado', 'Sem parecer do aplicativo ainda', MOTIVO_DA_AUSENCIA[leitura?.motivo] || MOTIVO_DA_AUSENCIA.AINDA_NAO_RODOU, [], { compacto: true }),
      h('p', { class: 'qp-aviso' }, tr('Rodar npm run qualidade no repositório do aplicativo gera o parecer; ele aparece aqui sem sair desta tela.'))];
  }
  const r = leitura.relatorio, g = leitura.grau, portoes = r.portoes || [];
  const tomDoParecer = { BLOQUEADO: 'falha', COM_PENDENCIAS: 'aviso', SEM_BLOQUEIOS: 'ok' }[r.parecer] || 'neutro';
  // O tom chega ao gráfico pelo nome, não por um hex copiado: é o tema (claro ou escuro) que dá a cor.
  const segmentos = g && g.disponivel === true ? g.segmentos.map((s) => ({ rot: tr(s.rotulo), n: s.nota, tom: s.tom || 'neutro' })) : [];
  const pendencias = [{ rot: tr('Altas'), n: r.resumo.ALTA, tom: 'falha' }, { rot: tr('Médias'), n: r.resumo.MEDIA, tom: 'aviso' }, { rot: tr('Baixas'), n: r.resumo.BAIXA, tom: 'neutro' }];
  const graves = r.achados.filter((a) => a.severidade !== 'BAIXA');
  // Uma regra repetida em vários lugares é uma decisão só: aparece uma vez, com a contagem.
  const grupos = [];
  for (const a of graves) { const x = grupos.find((y) => y.a.regra === a.regra && y.a.severidade === a.severidade); if (x) x.n++; else grupos.push({ a, n: 1 }); }
  grupos.sort((x, y) => ({ ALTA: 0, MEDIA: 1 }[x.a.severidade] ?? 2) - ({ ALTA: 0, MEDIA: 1 }[y.a.severidade] ?? 2) || y.n - x.n);
  return [
    h('div', { class: 'qp-topo' },
      g && g.disponivel === true ? h('div', { class: 'qp-nota-mini', 'data-tom': g.tom }, h('b', {}, semTraducao(g.letra)), h('span', {}, semTraducao(g.nota + '/100'))) : null,
      h('div', {}, h('strong', {}, tr(PARECER_DA_EQUIPE[r.parecer] || 'Sem parecer')),
        g && g.maisFraco ? h('p', {}, tr('ponto mais fraco: {r} ({n})', { r: tr(g.maisFraco.rotulo), n: g.maisFraco.nota })) : null,
        h('p', { class: 'qp-origem' }, tr('Parecer da equipe de qualidade sobre o próprio aplicativo, gerado em {quando}. Nada aqui executa.', { quando: hora(r.geradoEm) })))),
    g && g.disponivel !== true ? h('p', { class: 'qp-aviso', role: 'status' },
      tr('Nota do Prumo não calculada: {motivo}. O relatório parcial não é uma aprovação.', { motivo: g.evidenciasPendentes?.join('; ') || tr('faltam evidências de qualidade') })) : null,
    h('section', { class: 'qp-bloco' }, h('h3', { class: 'qp-subtitulo' }, tr('Código-fonte do Prumo')), ...inventarioDoCodigoDoPrumo(r.codigo)),
    h('div', { class: 'qp-graficos' }, segmentos.length ? graficoDaQualidade((a) => graficos.barras(a, segmentos)) : null, graficoDaQualidade((a) => graficos.rosca(a, pendencias))),
    h('h3', { class: 'qp-subtitulo' }, tr('Portões do repositório')),
    h('ul', { class: 'qp-portoes' }, portoes.map((p) => h('li', { 'data-status': p.status === 'PASS' ? 'ok' : 'falha' }, h('i', { 'aria-hidden': 'true' }), semTraducao(p.portao)))),
    graves.length ? h('details', { class: 'qp-mais' }, h('summary', {}, tr('Pendências de alta ou média gravidade'), ' ', semTraducao('(' + graves.length + ')')),
      h('ul', { class: 'qp-planas' }, grupos.map(({ a, n }) => h('li', { 'data-situacao': a.severidade === 'ALTA' ? 'falha' : 'atencao' },
        h('span', { class: 'qp-pontos', 'data-situacao': a.severidade === 'ALTA' ? 'falha' : 'atencao' }, semTraducao(String(n))),
        h('div', {}, h('strong', {}, semTraducao(a.regra)), h('p', {}, tr(a.acao))))))) : h('p', { class: 'qp-tudo-certo' }, tr('Nenhuma pendência de alta ou média gravidade.')),
  ];
}

window.visaoDoPrumo = visaoDoPrumo;
const VISOES_DA_QUALIDADE = [
  { id: 'codigo', rotulo: 'Código', icone: 'codigo', canal: 'qualidadeCodigo', frase: 'Como o código está escrito e organizado',
    dica: 'Lê o código do repositório local ou do clone do GitHub.', atualizar: 'Reler o código da pasta do projeto e medir de novo' },
  { id: 'testes', rotulo: 'Testes', icone: 'frasco', canal: 'qualidadeTestes', frase: 'Quanto e quão bem o projeto é testado',
    dica: 'Cenários, automação, runs e planejamento por release.', atualizar: 'Reler cenários, runs e defeitos gravados e medir de novo' },
  { id: 'prumo', rotulo: 'Prumo', icone: 'escudo', canal: 'metricasEquipe', frase: 'Saúde do próprio aplicativo',
    dica: 'Parecer da equipe de qualidade e Grau de Qualidade do aplicativo Prumo.', atualizar: 'Reler o último parecer da equipe de qualidade' }
];
const SITUACAO_DA_VERIFICACAO = { ok: ['ok', 'Bom'], atencao: ['aviso', 'Atenção'], falha: ['falha', 'Corrigir'], info: ['neutro', 'Informação'] };
const SITUACOES = ['falha', 'atencao', 'ok', 'info'];
const PROBLEMAS = ['falha', 'atencao'];
const BOAS = ['ok', 'info'];
const NOME_DA_SITUACAO = { falha: 'Corrigir', atencao: 'Atenção', ok: 'Bom', info: 'Informação' };

function lerVisaoDaQualidade() { try { const v = localStorage.getItem('prumo-qualidade-visao'); return VISOES_DA_QUALIDADE.some((x) => x.id === v) ? v : 'codigo'; } catch { return 'codigo'; } }

const TOM_DA_NOTA = (n) => (n >= 90 ? 'ok' : n >= 65 ? 'aviso' : 'falha');
const LETRA_DA_NOTA = (n) => (n >= 90 ? 'A' : n >= 80 ? 'B' : n >= 65 ? 'C' : n >= 50 ? 'D' : 'E');
/** Mesma regra do backend: cada falha e cada atenção tiram os pontos configurados no projeto; informação não pontua. */
const notaDoGrupo = (itens, pesos) => Math.max(0, 100 - itens.reduce((t, v) => t + (v.situacao === 'falha' ? pesos.falha : v.situacao === 'atencao' ? pesos.atencao : 0), 0));

const desdeEntao = (ms) => {
  const minutos = Math.round(Math.max(0, Number(ms) || 0) / 60000);
  if (minutos < 1) return tr('agora mesmo');
  if (minutos < 60) return tr('{n} min atrás', { n: minutos });
  const horas = Math.round(minutos / 60);
  if (horas < 24) return tr('{n} h atrás', { n: horas });
  return tr('{n} dia(s) atrás', { n: Math.round(horas / 24) });
};
const milhar = (n) => (typeof n === 'number' ? n.toLocaleString(local()) : String(n ?? '—'));

/** Uma medição por visão e projeto: a falha de rede do serviço de contas não apaga o que já foi lido nesta janela. */
let ultimaMedicao = { chave: '', dados: null };
const falhaDeIdentidade = (erro) => /IDENTITY_SERVICE_UNAVAILABLE/.test(String(erro ?? ''));

async function consultarMedicao(canal, espacoId, forcado) {
  try { const r = await api[canal](espacoId, forcado); return { ok: !!r?.ok, data: r?.data, erro: r?.error }; }
  catch (e) { return { ok: false, erro: String(e?.message || e) }; }
}

/** Gráfico da biblioteca das Métricas (ECharts), desenhado depois de entrar na tela e redesenhado quando o espaço muda. */
function graficoDaQualidade(desenhar, classe) {
  const area = h('div', { class: ['v36m-area', 'qp-grafico', classe].filter(Boolean).join(' ') });
  let quadro = 0; const redesenhar = () => { if (area.isConnected && area.clientWidth > 40) desenhar(area); };
  const ro = new ResizeObserver(() => { if (!area.isConnected) { ro.disconnect(); return; } cancelAnimationFrame(quadro); quadro = requestAnimationFrame(redesenhar); });
  requestAnimationFrame(() => { if (area.isConnected) ro.observe(area); redesenhar(); });
  return area;
}

/** Marca de aprovado/não aprovado sem seta: o símbolo vem com o estado no atributo, a cor fica no CSS. */
const marcaDeAprovacao = (aprovada) => h('span', { class: 'qp-marco', 'data-aprovada': String(!!aprovada), 'aria-hidden': 'true' }, DS.icone(aprovada ? 'ok' : 'fechar'));

const verificacoesDaLeitura = (r) => (r.verificacoes || []);
const contarSituacao = (r, situacao) => verificacoesDaLeitura(r).filter((v) => v.situacao === situacao).length;

/** Leituras guardadas antes das notas por grupo: só se refaz o grupo quando a leitura traz o teto da régua; sem ele, o selo do backend basta. */
function gruposDaLeitura(r) {
  if (r.grupos?.length) return r.grupos;
  if (typeof r.tetoComFalha !== 'number') return [];
  const pesos = r.pesos || { falha: 12, atencao: 5 };
  return [...new Set(verificacoesDaLeitura(r).map((v) => v.grupo))].map((grupo) => {
    const itens = verificacoesDaLeitura(r).filter((v) => v.grupo === grupo);
    const nota = itens.some((v) => v.situacao === 'falha') ? Math.min(notaDoGrupo(itens, pesos), r.tetoComFalha) : notaDoGrupo(itens, pesos);
    return { grupo, nota, letra: LETRA_DA_NOTA(nota), tom: TOM_DA_NOTA(nota),
      falhas: itens.filter((v) => v.situacao === 'falha').length, atencoes: itens.filter((v) => v.situacao === 'atencao').length, verificacoes: itens.length };
  });
}

/** 1. Selo: a nota do backend em forma de medidor, ao lado do veredito do portão com as três condições e a origem da leitura. */
function blocoDoSelo(r, visao) {
  const condicoes = r.portao?.condicoes || [];
  const veredito = r.portao ? r.portao.aprovada === true : null;
  const origem = visao === 'codigo'
    ? tr('Lido do código em {onde}: {a} arquivos, {l} linhas, {t} de teste.',
      { onde: r.origem === 'GITHUB' ? tr('repositório do GitHub (clone local)') : tr('pasta local'), a: milhar(r.arquivos), l: milhar(r.linhas), t: milhar(r.arquivosDeTeste) })
    : tr('Calculado dos {c} cenários, {r} runs e defeitos gravados neste computador.', { c: milhar(r.repositorio?.cenarios), r: milhar(r.runs?.total) });
  const fichas = visao === 'codigo'
    ? [['arquivos de código', milhar(r.arquivos)], ['linhas de código', milhar(r.linhas)], ['arquivos de teste', milhar(r.arquivosDeTeste)]]
    : [['cenários ativos', milhar(r.repositorio?.cenarios)], ['automatizados', milhar(r.repositorio?.automatizados)], ['runs', milhar(r.runs?.total)], ['aprovação atual', r.runs?.aprovacaoPct == null ? '—' : r.runs.aprovacaoPct + '%']];
  return h('div', { class: 'qp-selo', 'data-tom': r.tom },
    h('div', { class: 'qp-selo-grafico' }, graficoDaQualidade((a) => graficos.selo(a, { nota: r.nota, letra: r.letra, tom: r.tom }), 'qp-grafico-selo')),
    h('div', { class: 'qp-selo-texto' },
      veredito === null ? null : h('p', { class: 'qp-veredito', 'data-aprovada': String(veredito) },
        h('strong', {}, tr(veredito ? 'Portão de qualidade: aprovado' : 'Portão de qualidade: reprovado')),
        h('span', { class: 'qp-veredito-nota' }, h('b', { class: 'qp-veredito-letra', 'data-tom': r.tom }, semTraducao(r.letra)), h('span', { class: 'qp-veredito-numero' }, semTraducao(r.nota + '/100')))),
      condicoes.length ? h('ul', { class: 'qp-condicoes' }, condicoes.map((c) => h('li', { class: 'qp-cond', 'data-aprovada': String(!!c.aprovada) },
        marcaDeAprovacao(c.aprovada), h('span', { class: 'qp-cond-texto' }, semTraducao(c.texto)), h('span', { class: 'qp-cond-valor' }, semTraducao(String(c.valor)))))) : null,
      h('p', { class: 'qp-leitura' }, semTraducao(origem)),
      h('div', { class: 'qp-fichas' }, fichas.map(([rotulo, valor]) => h('div', { class: 'qp-ficha' }, h('b', {}, semTraducao(valor)), h('span', {}, tr(rotulo))))),
      r.seletor ? h('p', { class: 'qp-seletor' }, tr('Critério aplicado:'), ' ',
        h('span', { class: 'qp-seletor-nomes' }, (r.seletor.nomes || []).length
          ? r.seletor.nomes.map((n, i) => [i ? h('i', { 'aria-hidden': 'true' }, ' + ') : null, h('span', {}, tr(n))]).flat(Infinity)
          : h('span', {}, tr('Sem blocos'))),
        ' · ', h('span', { class: 'qp-seletor-grau' }, tr(r.seletor.grauNome || 'Recomendado')),
        h('button', { type: 'button', class: 'qp-link', onclick: () => window.abrirConfiguracaoDaQualidade?.(visao) }, tr('mudar'))) : null,
      r.vindoDaCache ? h('p', { class: 'qp-cache' }, DS.icone('relogio'), tr('Última leitura há {t}.', { t: desdeEntao(r.idadeDaMedicaoMs) })) : null,
      linhaDaVigilia(r)))
}

/** Uma linha só, sem card: a vigília do aplicativo relê o projeto e conta o que mudou entre varreduras. */
function linhaDaVigilia(r) {
  const v = r.vigilia;
  if (!v || !v.ativa) return null;
  const ultima = v.codigo || v.testes;
  return h('p', { class: 'qp-vigilia' }, DS.icone('olho'),
    h('span', {}, tr('Vigília de qualidade ativa')),
    ultima ? tr(' · última varredura {t}', { t: desdeEntao(Date.now() - Date.parse(ultima.ultimaVarreduraEm)) }) : '',
    ultima && (ultima.novos?.length || ultima.resolvidos?.length)
      ? h('span', { class: 'qp-vigilia-conta' },
        ultima.novos?.length ? h('b', { 'data-sentido': 'novo' }, tr('{n} novo(s)', { n: ultima.novos.length })) : null,
        ultima.resolvidos?.length ? h('b', { 'data-sentido': 'resolvido' }, tr('{n} resolvido(s)', { n: ultima.resolvidos.length })) : null)
      : null,
    h('small', {}, tr('mede e conta; quem aprova é você')));
}

/** 2. Nota por grupo: barras na cor do tom que o backend deu ao grupo, com a letra ao lado — é a letra que a pessoa lê. */
function blocoDosGrupos(r) {
  const grupos = gruposDaLeitura(r);
  if (!grupos.length) return null;
  return h('section', { class: 'qp-bloco' },
    h('h3', { class: 'qp-subtitulo' }, tr('Nota por grupo')),
    h('div', { class: 'qp-grupos' },
      graficoDaQualidade((a) => graficos.barras(a, grupos.map((g) => ({ rot: g.grupo, n: g.nota, tom: g.tom }))), 'qp-grafico-grupos'),
      h('ul', { class: 'qp-letras' }, grupos.map((g) => {
        const pilulas = [['falha', g.falhas], ['atencao', g.atencoes]].filter(([, n]) => n)
          .map(([k, n]) => h('span', { class: 'qp-g-pilula', 'data-situacao': k }, semTraducao(String(n)), ' ', tr(NOME_DA_SITUACAO[k])));
        return h('li', { class: 'qp-letra-linha', 'data-tom': g.tom },
          h('b', { class: 'qp-letra' }, semTraducao(g.letra)),
          h('span', { class: 'qp-letra-grupo' }, semTraducao(g.grupo)),
          h('span', { class: 'qp-letra-nota' }, semTraducao(g.nota + '/100')),
          h('span', { class: 'qp-letra-conta' }, pilulas.length ? pilulas : h('span', { class: 'qp-sem-pendencia' }, tr('sem pendência'))));
      }))));
}

/** 3. Distribuição: uma barra só, com a legenda em texto real — o número no centro de uma rosca já foi lido como "18 problemas". */
function blocoDaDistribuicao(r) {
  const total = verificacoesDaLeitura(r).length;
  if (!total) return null;
  const frase = { falha: tr('{n} para corrigir', { n: contarSituacao(r, 'falha') }), atencao: tr('{n} para observar', { n: contarSituacao(r, 'atencao') }),
    ok: tr('{n} boas', { n: contarSituacao(r, 'ok') }), info: tr('{n} só contexto', { n: contarSituacao(r, 'info') }) };
  const presentes = SITUACOES.filter((k) => contarSituacao(r, k));
  return h('section', { class: 'qp-bloco qp-distribuicao' },
    h('h3', { class: 'qp-subtitulo' }, tr('Distribuição das verificações'), h('span', { class: 'qp-contagem' }, String(total))),
    graficoDaQualidade((a) => graficos.faixas(a, SITUACOES.map((k) => ({ rot: tr(NOME_DA_SITUACAO[k]), n: contarSituacao(r, k), tom: SITUACAO_DA_VERIFICACAO[k][0] }))), 'qp-grafico-faixa'),
    h('p', { class: 'qp-legenda' }, presentes.flatMap((k, i) => (i ? [h('i', { 'aria-hidden': 'true' }, '·'), h('span', { 'data-situacao': k }, frase[k])] : [h('span', { 'data-situacao': k }, frase[k])]))));
}

/** Vai ao lugar do problema: arquivo:linha na IDE, ou a tela que resolve (cenário de teste) quando o problema não é um arquivo. */
function irParaOLugar(o, escolhido) {
  const espaco = escolhido || estado.espaco;
  if (o.arquivo) { if (espaco) { window.fecharPainelQualidade?.(); window.PrumoIDE?.abrirNoCodigo(espaco, o.arquivo, o.linha); } return; }
  const destino = o.destino;
  if (!destino?.tela) return;
  // Convenção da tela de Testes: a memória da tela abre o cenário local no editor ao chegar.
  if (destino.tela === 'testes' && destino.id && espaco && typeof memoriaDaTela === 'function') memoriaDaTela('testes', espaco.id).editor = { id: destino.id };
  window.fecharPainelQualidade?.();
  void mostrar(destino.tela);
}

function linhaDaOcorrencia(o, espaco, mostrarComo) {
  const lugar = o.arquivo ? o.arquivo + (o.linha != null ? ':' + o.linha : '') : (o.referencia || o.destino?.id || '—');
  const podeIr = !!o.arquivo || !!o.destino?.tela;
  const conteudo = [
    h('span', { class: 'qp-ocorrencia-lugar' }, semTraducao(lugar)),
    o.trecho ? h('code', { class: 'qp-ocorrencia-trecho' }, semTraducao(o.trecho)) : null,
    mostrarComo && o.como ? h('span', { class: 'qp-ocorrencia-como' }, semTraducao(o.como)) : null
  ];
  if (!podeIr) return h('li', { class: 'qp-ocorrencia' }, ...conteudo);
  return h('li', { class: 'qp-ocorrencia' },
    h('button', { type: 'button', class: 'qp-ocorrencia-ir', title: tr('Abrir este ponto'), 'aria-label': tr('Abrir {lugar}', { lugar }),
      onclick: () => irParaOLugar(o, espaco) }, ...conteudo, h('span', { class: 'qp-ocorrencia-ir-marco', 'aria-hidden': 'true' }, DS.icone(o.arquivo ? 'codigo' : 'editar'))));
}

/** 4. Problema: um cartão aberto por verificação em "corrigir" ou "atenção", com os lugares e o que fazer em cada um. */
function cartaoDoProblema(v, pesos, espaco) {
  const [tom, rotulo] = SITUACAO_DA_VERIFICACAO[v.situacao] || SITUACAO_DA_VERIFICACAO.atencao;
  const pontos = pesos[v.situacao === 'falha' ? 'falha' : 'atencao'] || 0;
  const ocorrencias = v.ocorrencias || [];
  /** O mesmo remédio em todas as linhas é dito uma vez: a lista precisa caber no olhar. */
  const remedios = new Set(ocorrencias.map((o) => o.como).filter(Boolean));
  const unico = remedios.size === 1 ? [...remedios][0] : null;
  return h('article', { class: 'qp-problema', 'data-situacao': v.situacao, id: 'qp-problema-' + v.id },
    h('div', { class: 'qp-problema-cabeca' },
      DS.chip(rotulo, tom),
      h('h4', { class: 'qp-problema-titulo' }, semTraducao(v.titulo)),
      h('span', { class: 'qp-problema-grupo' }, semTraducao(v.grupo)),
      pontos ? h('span', { class: 'qp-problema-pontos', 'data-situacao': v.situacao }, '−' + pontos) : null),
    h('p', { class: 'qp-problema-detalhe' }, semTraducao(v.detalhe)),
    ocorrencias.length ? h('ul', { class: 'qp-ocorrencias' }, ocorrencias.map((o) => linhaDaOcorrencia(o, espaco, !unico))) : null,
    unico ? h('p', { class: 'qp-problema-remedio' }, semTraducao(unico)) : null,
    v.sugestao ? h('p', { class: 'qp-problema-sugestao' }, tr('Como melhorar:'), ' ', semTraducao(v.sugestao)) : null);
}

function blocoDosProblemas(r, espaco) {
  const problemas = verificacoesDaLeitura(r).filter((v) => PROBLEMAS.includes(v.situacao))
    .sort((a, b) => (a.situacao === b.situacao ? 0 : a.situacao === 'falha' ? -1 : 1));
  return h('section', { class: 'qp-bloco qp-bloco-problemas' },
    h('h3', { class: 'qp-subtitulo' }, tr('O que está errado e como resolver'), problemas.length ? h('span', { class: 'qp-contagem' }, String(problemas.length)) : null),
    problemas.length ? h('div', { class: 'qp-problemas' }, problemas.map((v) => cartaoDoProblema(v, r.pesos || { falha: 12, atencao: 5 }, espaco)))
      : h('p', { class: 'qp-tudo-certo' }, tr('Nada a corrigir: todas as verificações passaram.')));
}

/** 5. O que está bom pode ficar recolhido: aqui a seta não esconde problema nenhum. */
function blocoDoQueEstaBom(r) {
  const boas = verificacoesDaLeitura(r).filter((v) => BOAS.includes(v.situacao));
  if (!boas.length) return null;
  return DS.recolher('O que está bom', h('ul', { class: 'qp-bons' }, boas.map((v) => {
    const [tom, rotulo] = SITUACAO_DA_VERIFICACAO[v.situacao];
    return h('li', { class: 'qp-bom', 'data-situacao': v.situacao }, DS.chip(rotulo, tom),
      h('strong', {}, semTraducao(v.titulo)), h('span', { class: 'qp-bom-grupo' }, semTraducao(v.grupo)), h('span', { class: 'qp-bom-detalhe' }, semTraducao(v.detalhe)));
  })), { aberto: false });
}

function linhaDoLugar(item, espaco, medida) {
  const lugar = item.arquivo + (item.linha != null ? ':' + item.linha : '');
  return h('li', { class: 'qp-onde-linha' },
    h('button', { type: 'button', class: 'qp-onde-lugar', title: tr('Abrir este ponto'), 'aria-label': tr('Abrir {lugar}', { lugar }), onclick: () => irParaOLugar(item, espaco) },
      semTraducao(lugar), h('span', { 'aria-hidden': 'true' }, DS.icone('codigo'))),
    h('span', { class: 'qp-onde-medida' }, semTraducao(medida)));
}

/** Contexto da medição, plano e curto: os arquivos por trás das verificações de tamanho e complexidade, ou o estado dos testes. */
function detalhesDaVisao(r, visao, espaco) {
  if (visao === 'codigo') {
    const blocos = [];
    if (r.porLinguagem?.length) blocos.push(h('p', { class: 'qp-linha' }, tr('Linguagens:'), ' ',
      semTraducao(r.porLinguagem.slice(0, 6).map((l) => `${l.linguagem} ${milhar(l.linhas)}`).join(' · '))));
    if (r.maioresArquivos?.length) blocos.push(h('div', { class: 'qp-onde' }, h('h4', { class: 'qp-onde-titulo' }, tr('Maiores arquivos')),
      h('ul', { class: 'qp-onde-lista' }, r.maioresArquivos.map((a) => linhaDoLugar(a, espaco, tr('{n} linhas', { n: milhar(a.linhas) }))))));
    if (r.maisComplexos?.length) blocos.push(h('div', { class: 'qp-onde' }, h('h4', { class: 'qp-onde-titulo' }, tr('Arquivos mais complexos (estimativa)')),
      h('ul', { class: 'qp-onde-lista' }, r.maisComplexos.map((a) => linhaDoLugar(a, espaco, tr('{n} decisões por 100 linhas', { n: a.decisoesPor100Linhas }))))));
    return blocos.length ? [h('section', { class: 'qp-bloco qp-bloco-onde' }, h('h3', { class: 'qp-subtitulo' }, tr('Onde a medição olhou')), ...blocos)] : [];
  }
  const blocos = [];
  if (r.runs?.instaveis?.length) blocos.push(h('div', { class: 'qp-onde' }, h('h4', { class: 'qp-onde-titulo' }, tr('Cenários instáveis')),
    h('ul', { class: 'qp-onde-lista' }, r.runs.instaveis.map((i) => h('li', { class: 'qp-onde-linha' }, h('span', { class: 'qp-onde-lugar' }, semTraducao(i.titulo)),
      h('span', { class: 'qp-onde-medida' }, tr('{n} mudanças de resultado', { n: i.alternancias })))))));
  if (r.releases?.length) blocos.push(h('div', { class: 'qp-onde' }, h('h4', { class: 'qp-onde-titulo' }, tr('Releases')),
    h('ul', { class: 'qp-onde-lista' }, r.releases.map((x) => h('li', { class: 'qp-onde-linha' }, h('span', { class: 'qp-onde-lugar' }, semTraducao(x.release)),
      h('span', { class: 'qp-onde-medida' }, semTraducao(`${x.parecer} — ${x.executados}/${x.planejados}`)))))));
  return blocos.length ? [h('section', { class: 'qp-bloco qp-bloco-onde' }, h('h3', { class: 'qp-subtitulo' }, tr('Onde a medição olhou')), ...blocos)] : [];
}

/** 6. Rodapé: o que ficou fora da medição e como a medição é feita. */
function rodapeDaMedicao(r) {
  const pastas = r.exclusoes?.pastas || [];
  return h('section', { class: 'qp-rodape' },
    r.truncado === true ? h('p', { class: 'qp-parcial' }, tr('Leitura parcial: este projeto tem mais arquivos do que esta medição percorre; o número vale para a parte lida.')) : null,
    r.exclusoes?.arquivos ? h('p', { class: 'qp-exclusoes' }, h('b', {}, tr('Fora da medição:')), ' ', tr('{n} arquivo(s).', { n: r.exclusoes.arquivos }),
      pastas.length ? h('span', { class: 'qp-exclusoes-pastas' }, ' ', semTraducao(pastas.map((p) => `${p.pasta}${p.arquivos ? ' (' + p.arquivos + ')' : ''}`).join(', '))) : null) : null,
    r.aviso ? h('p', { class: 'qp-aviso' }, DS.info(r.aviso, { rotulo: 'Como é medido' })) : null);
}

function visaoGeral(r, visao, { espaco = null, avisoDeRede = null } = {}) {
  return [
    avisoDeRede,
    blocoDoSelo(r, visao),
    blocoDosGrupos(r),
    blocoDaDistribuicao(r),
    blocoDosProblemas(r, espaco),
    blocoDoQueEstaBom(r),
    ...detalhesDaVisao(r, visao, espaco),
    rodapeDaMedicao(r)
  ].filter(Boolean);
}

function blocoDaQualidadeDoProjeto(espaco) {
  const corpo = h('div', { class: 'qp-corpo', 'aria-live': 'polite' });
  let visao = lerVisaoDaQualidade(), senha = 0;
  const alternador = h('div', { class: 'qp-visoes', role: 'group', 'aria-label': tr('Tipo de qualidade') });
  const quando = h('span', { class: 'qp-quando' });
  const botaoAtualizar = h('button', { type: 'button', class: 'v36-btn-icone qp-icone', onclick: () => void carregar(true) }, DS.icone('atualizar'));
  const rotuloConfigurar = () => (visao === 'prumo' ? tr('Configurar o Grau de Qualidade do Prumo') : tr('Configurar a qualidade deste projeto'));
  const botaoConfigurar = h('button', { type: 'button', class: 'v36-btn-icone qp-icone qp-configurar', title: rotuloConfigurar(), 'aria-label': rotuloConfigurar(),
    onclick: () => window.abrirConfiguracaoDaQualidade?.(visao) }, DS.icone('engrenagem'));
  const bloco = h('section', { class: 'v36m-secao largo qp', 'data-visao': visao },
    h('div', { class: 'v36m-cabeca' }, h('h2', { class: 'v36m-titulo' }, tr('Qualidade do projeto'), h('small', {}, semTraducao(espaco?.nome || ''))), h('div', { class: 'qp-acoes' }, quando, botaoAtualizar, botaoConfigurar)),
    alternador, corpo);

  const reler = () => void carregar(true);
  function exibir(r, { rede = false } = {}) {
    quando.textContent = tr('Medido às {h}', { h: hora(r.geradoEm) });
    const avisoDeRede = rede ? h('div', { class: 'qp-rede' }, DS.alerta([tr('a conferência da sessão falhou; mostrando a última medição'),
      DS.acao('Tentar de novo', reler, { compacto: true, icone: 'atualizar' })], 'aviso', 'info')) : null;
    corpo.replaceChildren(...visaoGeral(r, visao, { espaco, avisoDeRede }));
  }

  async function carregar(forcado = false) {
    const minha = ++senha; const def = VISOES_DA_QUALIDADE.find((x) => x.id === visao);
    bloco.dataset.visao = visao;
    for (const b of alternador.children) b.setAttribute('aria-pressed', String(b.dataset.visao === visao));
    botaoAtualizar.title = tr(def.atualizar); botaoAtualizar.setAttribute('aria-label', tr(def.atualizar)); botaoAtualizar.disabled = true; botaoAtualizar.classList.add('girando'); quando.textContent = '';
    botaoConfigurar.title = rotuloConfigurar(); botaoConfigurar.setAttribute('aria-label', rotuloConfigurar());
    const terminou = () => { botaoAtualizar.disabled = false; botaoAtualizar.classList.remove('girando'); };
    if (visao === 'prumo') {
      corpo.replaceChildren(DS.carregando('Lendo o parecer…'));
      const leitura = await chamarSemAviso(() => api.metricasEquipe());
      if (minha !== senha || !corpo.isConnected) return;
      terminou(); corpo.replaceChildren(...visaoDoPrumo(leitura)); return;
    }
    if (!espaco) { terminou(); corpo.replaceChildren(DS.estadoTela('bloqueado', 'Escolha um projeto para medir a qualidade', 'Esta pasta ainda não é um projeto de qualidade. Em Projetos, crie ou vincule o projeto.', [DS.acao('Abrir Projetos', () => mostrar('projetos'))], { compacto: true })); return; }
    corpo.replaceChildren(DS.carregando('Medindo…'));
    const chave = visao + ':' + espaco.id;
    const resposta = await consultarMedicao(def.canal, espaco.id, forcado);
    if (minha !== senha || !corpo.isConnected) return;
    terminou();
    if (resposta.ok && resposta.data?.disponivel) { ultimaMedicao = { chave, dados: resposta.data }; exibir(resposta.data); return; }
    if (resposta.ok) {
      const acao = visao === 'codigo' ? DS.acao('Abrir Projetos', () => mostrar('projetos')) : DS.acao('Abrir Testes', () => mostrar('testes'));
      corpo.replaceChildren(DS.estadoTela('bloqueado', visao === 'codigo' ? 'Não é possível validar o código deste projeto' : 'Ainda não há como medir os testes', semTraducao(resposta.data?.mensagem || '').textContent, [acao], { id: 'qualidade-indisponivel', compacto: true })); return;
    }
    // Rede do serviço de identidade não é defeito do projeto: a última leitura continua na tela, com o aviso.
    if (falhaDeIdentidade(resposta.erro) && ultimaMedicao.chave === chave && ultimaMedicao.dados) { exibir(ultimaMedicao.dados, { rede: true }); return; }
    corpo.replaceChildren(DS.estadoTela('erro', 'Não foi possível medir a qualidade',
      falhaDeIdentidade(resposta.erro) ? tr('o serviço de contas do Prumo não respondeu; a medição não foi refeita.') : tr('A consulta falhou. Tente de novo; se continuar, veja os Logs.'),
      [DS.acao('Tentar de novo', reler, { icone: 'atualizar' })], { id: 'qualidade-falha', compacto: true }));
  }
  for (const v of VISOES_DA_QUALIDADE) alternador.append(h('button', { type: 'button', class: 'qp-visao', 'data-visao': v.id, title: tr(v.dica), 'aria-label': tr(v.rotulo), 'aria-pressed': String(v.id === visao),
    onclick: () => { visao = v.id; try { localStorage.setItem('prumo-qualidade-visao', v.id); } catch { /* sem armazenamento */ } void carregar(); } },
    h('span', { class: 'qp-visao-icone' }, DS.icone(v.icone)), h('span', { class: 'qp-visao-texto' }, h('strong', {}, tr(v.rotulo)), h('small', {}, tr(v.frase)))));
  void carregar();
  return bloco;
}

window.blocoDaQualidadeDoProjeto = blocoDaQualidadeDoProjeto;
function painelDeConfiguracaoDaQualidade(espaco, visaoInicial, { aoSalvar, aoVoltar }) {
  const raiz = h('div', { class: 'qc' });
  let dados = null, cfg = null, salvo = null, previa = null, regua = null, visao = visaoInicial === 'testes' ? 'testes' : 'codigo';
  let selecao = { blocos: [], grau: 'recomendado' }, senha = 0, atraso = null, duasColunas = null, observador = null;
  let etiqueta, chips, grauCaixa, grauNota, sugestao, aplicar, avisoPrevia, corpoPrevia, desligadas, blocoRegua, botaoRestaurar;

  const ajuda = (texto) => DS.info(texto, { rotulo: 'Ajuda' });
  /** Qualquer mexida manual no formulário sai da régua do seletor: é isso que a etiqueta "Personalizado" diz. */
  const editou = () => { cfg.personalizado = true; atualizarEtiqueta(); sincronizarAplicar(); };
  const numero = (obj, chave, { min = 0, max = 100, sufixo = '', rotulo = chave } = {}) => {
    const entrada = h('input', { type: 'number', min, max, value: obj[chave], inputmode: 'numeric', 'aria-label': tr(rotulo) });
    entrada.addEventListener('input', () => { const v = Number(entrada.value); if (Number.isFinite(v)) { obj[chave] = Math.max(min, Math.min(max, v)); editou(); } });
    return sufixo ? h('span', { class: 'qc-com-sufixo' }, entrada, h('em', {}, sufixo)) : entrada;
  };
  const rotulado = (texto, controle) => h('label', { class: 'qc-num' }, h('small', {}, tr(texto)), controle);
  const linha = (titulo, explicacao, ...controles) => h('div', { class: 'qc-linha' }, h('div', { class: 'qc-rotulo' }, h('strong', {}, tr(titulo)), ajuda(explicacao)), h('div', { class: 'qc-controles' }, ...controles));
  /** Faixa de "menos é melhor": até o bom é verde, até o limite é atenção, acima é corrigir. O bom nunca fica acima do limite. */
  const faixaMenos = (obj, sufixo, max = 100) => {
    const caixas = {};
    const campo = (chave, rotulo) => {
      const entrada = h('input', { type: 'number', min: 0, max, value: obj[chave], inputmode: 'numeric', 'aria-label': tr(rotulo) });
      caixas[chave] = entrada;
      entrada.addEventListener('input', () => {
        const v = Number(entrada.value); if (!Number.isFinite(v)) return;
        obj[chave] = Math.max(0, Math.min(max, v));
        // O bom nunca pode passar do limite, porque salvar assim seria recusado pelo backend.
        if (obj.bom > obj.limite) { if (chave === 'bom') obj.limite = obj.bom; else obj.bom = obj.limite; caixas.bom.value = String(obj.bom); caixas.limite.value = String(obj.limite); }
        editou();
      });
      return sufixo ? h('span', { class: 'qc-com-sufixo' }, entrada, h('em', {}, sufixo)) : entrada;
    };
    return [rotulado('Bom até', campo('bom', 'Bom até')), rotulado('Atenção até', campo('limite', 'Atenção até'))];
  };
  /** Faixa de "mais é melhor": a partir do bom é verde, a partir do mínimo é atenção, abaixo é corrigir. O piso nunca fica acima da meta. */
  const faixaMais = (obj) => {
    const caixas = {};
    const campo = (chave, rotulo) => {
      const entrada = h('input', { type: 'number', min: 0, max: 100, value: obj[chave], inputmode: 'numeric', 'aria-label': tr(rotulo) });
      caixas[chave] = entrada;
      entrada.addEventListener('input', () => {
        const v = Number(entrada.value);
        if (!Number.isFinite(v)) return;
        obj[chave] = Math.max(0, Math.min(100, v));
        // Meta e piso: mexer em um arrasta o outro, porque salvar um piso acima da meta seria recusado pelo backend.
        if (obj.minimo > obj.bom) { obj.minimo = obj.bom; if (caixas.minimo.value !== undefined) caixas.minimo.value = String(obj.minimo); }
        editou();
      });
      return rotulado(rotulo, h('span', { class: 'qc-com-sufixo' }, entrada, h('em', {}, '%')));
    };
    return [campo('bom', 'Bom a partir de'), campo('minimo', 'Mínimo aceitável')];
  };
  const interruptor = (texto, marcado, aoMudar, explicacao) => {
    const caixa = h('input', { type: 'checkbox', checked: marcado });
    caixa.addEventListener('change', () => { aoMudar(caixa.checked); editou(); });
    return h('label', { class: 'qc-interruptor' }, caixa, h('span', { class: 'qc-trilho', 'aria-hidden': 'true' }), h('span', {}, tr(texto)), explicacao ? ajuda(explicacao) : null);
  };
  /** O corte de cada lista vem do backend (LIMITES_DAS_LISTAS): o que a tela deixa digitar é exatamente o que o salvar aceita. */
  const limiteDaLista = (chave) => (dados && dados.limites && dados.limites[chave]) || 40;
  const lista = (obj, chave, placeholder, rotulo = chave) => {
    const area = h('textarea', { rows: 3, placeholder, spellcheck: 'false', 'aria-label': tr(rotulo) }, (obj[chave] || []).join('\n'));
    area.addEventListener('input', () => { obj[chave] = area.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, limiteDaLista(chave)); editou(); });
    return area;
  };
  const secao = (titulo, resumo, ...filhos) => h('details', { class: 'qc-secao', open: true }, h('summary', {}, h('strong', {}, tr(titulo)), h('small', {}, tr(resumo))), ...filhos);

  const interruptoresDeVerificacao = (tipo) => {
    const alvo = cfg[tipo === 'codigo' ? 'codigo' : 'testes'];
    const grupos = new Map();
    for (const [id, titulo, grupo] of dados.catalogo[tipo]) grupos.set(grupo, [...(grupos.get(grupo) || []), [id, titulo]]);
    return secao('Verificações que valem', 'desligue o que não se aplica a este tipo de projeto; não conta na nota', ...[...grupos].map(([grupo, itens]) => h('div', { class: 'qc-grupo' }, h('b', {}, semTraducao(grupo)),
      h('div', { class: 'qc-interruptores' }, itens.map(([id, titulo]) => interruptor(titulo, !alvo.desligadas.includes(id), (ligado) => { alvo.desligadas = ligado ? alvo.desligadas.filter((x) => x !== id) : [...alvo.desligadas, id]; }))))));
  };
  const pontuacao = () => secao('Pontuação', 'quanto cada problema tira da nota de 100',
    linha('Pontos por verificação', 'Cada verificação em "Corrigir" tira os pontos da primeira caixa; cada "Atenção" tira os da segunda. Quanto menores, mais tolerante é a nota.',
      rotulado('Corrigir tira', numero(cfg.pesos, 'falha', { min: 1, max: 30, rotulo: 'Corrigir tira' })), rotulado('Atenção tira', numero(cfg.pesos, 'atencao', { min: 0, max: 15, rotulo: 'Atenção tira' }))));

  function formularioDoCodigo() {
    const c = cfg.codigo;
    return [
      secao('Tamanho e complexidade', 'arquivos longos e difíceis de ler',
        linha('Linhas por arquivo', 'Um arquivo acima deste número conta como grande. Arquitetura em camadas costuma aceitar menos; scripts de dados aceitam mais.', rotulado('Máximo', numero(c, 'limiteDeLinhas', { min: 50, max: 3000, rotulo: 'Máximo' }))),
        linha('Arquivos grandes aceitos', 'Percentual de arquivos grandes que ainda é considerado saudável.', ...faixaMenos(c.arquivosGrandesPct, '%')),
        linha('Decisões por 100 linhas', 'Estimativa de complexidade: conta if, for, case, catch, ternário e as condições combinadas dentro de um if. Um `a || b` sozinho é valor padrão, não decisão. Acima deste número o arquivo é considerado complexo.', rotulado('Limite por arquivo', numero(c, 'decisoesPor100Linhas', { min: 5, max: 300, rotulo: 'Limite por arquivo' }))),
        linha('Arquivos complexos aceitos', 'Percentual de arquivos complexos que ainda é considerado saudável.', ...faixaMenos(c.complexosPct, '%'))),
      secao('Repetição e pendências', 'duplicação, TODO e depuração esquecida',
        linha('Duplicação', 'Percentual de trechos repetidos em outro arquivo (estimativa).', ...faixaMenos(c.duplicacaoPct, '%')),
        linha('Pendências por mil linhas', 'TODO, FIXME, HACK e XXX por mil linhas de código. Em proporção, um projeto grande não é pior só por ser grande.', ...faixaMenos(c.pendencias, '/mil', 1000)),
        linha('Depuração por mil linhas', 'console.log e debugger por mil linhas no código de produção. Em back-end Node o log é o registro do serviço, então a régua costuma ser mais folgada.', ...faixaMenos(c.depuracao, '/mil', 1000))),
      secao('Testes e cobertura', 'quanto do código tem teste',
        linha('Arquivos de teste', 'Arquivos de teste em relação aos de código.', ...faixaMais(c.testesPct)),
        linha('Cobertura de linhas', 'Só vale quando o projeto já gera o relatório coverage-summary.json; o Prumo não roda os testes.', ...faixaMais(c.coberturaPct))),
      secao('O que este projeto exige', 'o que faltar vira atenção; o que não for exigido vira só informação',
        h('div', { class: 'qc-interruptores' }, [['readme', 'README'], ['licenca', 'Licença'], ['gitignore', '.gitignore'], ['ci', 'Integração contínua (CI)'], ['lockfile', 'Dependências travadas'], ['lint', 'Lint ou formatador'], ['tsEstrito', 'TypeScript estrito'], ['scriptDeTeste', 'Comando de teste']]
          .map(([chave, texto]) => interruptor(texto, c.exigir[chave], (v) => { c.exigir[chave] = v; })))),
      secao('Onde olhar', 'pastas e padrões próprios do seu projeto',
        linha('Pastas ignoradas', 'Uma por linha, a partir da raiz do projeto. Use * no meio, como packages/*/dist. Código gerado, dependências e dados não devem entrar na medição.', lista(c, 'ignorar', 'ios/Pods\nandroid/build\npackages/*/dist', 'Pastas ignoradas')),
        linha('Como reconhecer teste', 'Um trecho de caminho por linha. Além de .test, .spec e das pastas test e tests, estes trechos também identificam arquivos de teste (ex.: androidTest, UITests, spec_helpers).', lista(c, 'padroesDeTeste', 'androidTest\nUITests', 'Como reconhecer teste'))),
      interruptoresDeVerificacao('codigo'), pontuacao()
    ];
  }

  function formularioDosTestes() {
    const t = cfg.testes;
    return [
      secao('Repositório de cenários', 'o quanto os cenários estão bem escritos',
        linha('Ligados a um requisito', 'Percentual de cenários que dizem qual requisito verificam. Sem isso não dá para saber o que ficou sem teste.', ...faixaMais(t.rastreabilidadePct)),
        linha('Passos com resultado esperado', 'Percentual de cenários em que todo passo diz o que deve acontecer.', ...faixaMais(t.resultadoEsperadoPct)),
        linha('Com prioridade', 'Percentual de cenários com prioridade definida.', ...faixaMais(t.prioridadePct)),
        linha('Rascunhos parados', 'Percentual de cenários ainda em rascunho.', ...faixaMenos(t.rascunhosPct, '%'))),
      secao('Automação', 'o que roda sozinho e quão confiável é',
        linha('Cenários automatizados', 'Percentual de cenários automatizados. Em API costuma ser alto; em produto muito visual pode ser menor.', ...faixaMais(t.automacaoPct)),
        linha('Cenários instáveis', 'Quantidade de cenários que alternam entre passar e falhar, ou estão marcados como instáveis.', ...faixaMenos(t.instaveis, '', 1000))),
      secao('Runs', 'execução e resultado de verdade',
        linha('Cenários já executados', 'Percentual de cenários ativos com resultado em alguma run.', ...faixaMais(t.execucaoPct)),
        linha('Taxa de aprovação', 'Percentual de cenários executados que passaram no último resultado.', ...faixaMais(t.aprovacaoPct)),
        linha('Run parada', 'Quantos dias uma run preparada pode ficar sem execução.', rotulado('Dias', numero(t, 'diasRunParada', { min: 1, max: 365, rotulo: 'Dias' })))),
      secao('Planejamento', 'o que o plano de testes precisa ter',
        h('div', { class: 'qc-interruptores' }, interruptor('Exigir uma run de smoke e uma de regressão', t.exigirSmokeERegressao, (v) => { t.exigirSmokeERegressao = v; }, 'Desligue em projetos que não têm esse ciclo, como infraestrutura.'))),
      interruptoresDeVerificacao('testes'), pontuacao()
    ];
  }

  const nomeDoBloco = (id) => (dados.blocos.find((b) => b.id === id) || { nome: id }).nome;
  const titulosDasVerificacoes = () => new Map([].concat(dados.catalogo.codigo, dados.catalogo.testes).map(([id, titulo]) => [id, titulo]));
  const emFaixa = (f) => f.bom + ' / ' + f.limite;
  const emPct = (f) => f.bom + '% / ' + f.limite + '%';
  const emPctMinimo = (f) => f.bom + '% / ' + f.minimo + '%';
  /** As linhas da prévia: os números que a soma das partes escolhidas com o grau produz. */
  const MEDIDAS = [
    ['Linhas máximas por arquivo', (c) => String(c.codigo.limiteDeLinhas)],
    ['Decisões por 100 linhas', (c) => String(c.codigo.decisoesPor100Linhas)],
    ['Duplicação (boa / limite)', (c) => emPct(c.codigo.duplicacaoPct)],
    ['Pendências por mil linhas (boa / limite)', (c) => emFaixa(c.codigo.pendencias)],
    ['Depuração por mil linhas (boa / limite)', (c) => emFaixa(c.codigo.depuracao)],
    ['Arquivos de teste (bom / mínimo)', (c) => emPctMinimo(c.codigo.testesPct)],
    ['Cobertura de linhas (boa / mínima)', (c) => emPctMinimo(c.codigo.coberturaPct)],
    ['Cenários automatizados (bom / mínimo)', (c) => emPctMinimo(c.testes.automacaoPct)],
    ['Nota mínima do portão', (c) => String(c.portao.notaMinima)],
    ['Pontos por "corrigir"', (c) => String(c.pesos.falha)],
    ['Pontos por "observar"', (c) => String(c.pesos.atencao)]
  ];
  /** A régua inteira em uma linha, para saber se o formulário já é esta combinação. */
  const chaveDaRegua = (c) => [c.grau, [].concat(c.blocos || []).sort().join(','), JSON.stringify(c.codigo), JSON.stringify(c.testes), JSON.stringify(c.pesos), JSON.stringify(c.portao)].join('|');

  function atualizarEtiqueta() {
    if (!etiqueta || !cfg) return;
    etiqueta.textContent = cfg.personalizado ? tr('Personalizado') : tr('Sem ajuste manual');
  }

  /** Depois de um ajuste manual o formulário já não é a combinação do seletor, então "Aplicar" volta a ter o que fazer. */
  function sincronizarAplicar() {
    if (aplicar && cfg) aplicar.disabled = !previa || chaveDaRegua(cfg) === chaveDaRegua(previa);
  }

  function atualizarControles() {
    for (const chip of chips.children) chip.setAttribute('aria-pressed', String(selecao.blocos.includes(chip.dataset.bloco)));
    for (const botao of grauCaixa.children) { const ativo = botao.dataset.grau === selecao.grau; botao.setAttribute('aria-checked', String(ativo)); botao.tabIndex = ativo ? 0 : -1; }
    const grau = dados.graus.find((g) => g.id === selecao.grau) || dados.graus[1] || {};
    grauNota.replaceChildren(h('span', {}, tr(grau.descricao || '')), h('b', {}, tr('Nota mínima: {n}', { n: grau.notaMinima ?? '—' })));
    sincronizarAplicar();
    atualizarEtiqueta();
    desenharSugestao();
  }

  function alternarBloco(id) {
    selecao.blocos = selecao.blocos.includes(id) ? selecao.blocos.filter((x) => x !== id) : [].concat(selecao.blocos, [id]);
    atualizarControles();
    agendarPrevia();
  }

  function escolherGrau(id) {
    if (selecao.grau === id) return;
    selecao.grau = id;
    atualizarControles();
    agendarPrevia();
  }

  /** A pasta sugere blocos; nunca marca nada sozinha — a pessoa é quem usa a sugestão. */
  function desenharSugestao() {
    const ids = [].concat(dados.detectados || []).filter((id) => dados.blocos.some((b) => b.id === id));
    const projetoJaMontado = [].concat((salvo && salvo.blocos) || []).length > 0 || selecao.blocos.length > 0;
    if (!ids.length || projetoJaMontado) { sugestao.replaceChildren(); sugestao.hidden = true; return; }
    sugestao.hidden = false;
    sugestao.replaceChildren(
      h('div', { class: 'qse-sugestao-texto' }, h('span', {}, tr('A pasta do projeto sugere:')), ...ids.map((id) => h('b', { class: 'qse-tag' }, tr(nomeDoBloco(id))))),
      h('button', { type: 'button', class: 'qse-usar-sugestao', onclick: () => { selecao.blocos = ids.slice(); atualizarControles(); void buscarPrevia(); } }, tr('Usar sugestão')),
      dados.pasta ? h('small', { class: 'qse-pasta' }, semTraducao(dados.pasta)) : null);
  }

  function agendarPrevia() { clearTimeout(atraso); atraso = setTimeout(() => void buscarPrevia(), 250); }

  /** Prévia viva: a resposta vale só se for a última pedida; as atrasadas são descartadas. */
  async function buscarPrevia() {
    const minha = ++senha;
    avisoPrevia.hidden = false; avisoPrevia.textContent = tr('calculando a prévia…');
    const r = await chamarSemAviso(() => api.qualidadeProjetoObter(espaco.id, { blocos: selecao.blocos, grau: selecao.grau }));
    if (minha !== senha || !raiz.isConnected) return;
    if (!r) { avisoPrevia.textContent = tr('Não foi possível calcular a prévia; tente de novo.'); return; }
    avisoPrevia.textContent = ''; avisoPrevia.hidden = true;
    previa = r.configuracao;
    regua = r.regua ?? null;
    if (r.emVigor) salvo = r.emVigor;
    atualizarControles();
    renderizarPrevia();
  }

  function tabelaDePrevia(linhas) {
    return h('table', { class: 'qse-tabela' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('O que muda')), h('th', { scope: 'col' }, tr('salvo agora')), h('th', { scope: 'col' }, tr('com esta escolha')))),
      h('tbody', {}, linhas.map(([rotulo, antes, depois, mudou]) => h('tr', { class: mudou ? 'qse-mudou' : null },
        h('th', { scope: 'row' }, tr(rotulo)), h('td', { class: 'qse-antes' }, semTraducao(antes)), h('td', {}, semTraducao(depois))))));
  }

  /** Diagnóstico da régua: a comparação com o Recomendado responde "minha configuração está boa?". */
  function renderizarRegua() {
    if (!regua) { blocoRegua.replaceChildren(); blocoRegua.hidden = true; return; }
    const folgadas = regua.pontos.filter((p) => p.sentido === 'folgada');
    const apertadas = regua.pontos.filter((p) => p.sentido === 'apertada');
    blocoRegua.hidden = false;
    blocoRegua.replaceChildren(
      h('div', { class: 'qse-cab' }, h('strong', {}, tr('Sua régua comparada ao Recomendado')),
        h('b', { class: 'qse-veredito', 'data-sentido': regua.veredito },
          tr(regua.veredito === 'folgada' ? 'folgada em {n} ponto(s)' : regua.veredito === 'apertada' ? 'mais dura que o recomendado' : 'alinhada com o recomendado', { n: regua.folgadas ?? folgadas.length }))),
      regua.pontos.length
        ? h('ul', { class: 'qse-regua-lista' }, regua.pontos.map((p) => h('li', { 'data-sentido': p.sentido },
          h('span', {}, tr(p.rotulo)), h('code', {}, semTraducao(`${p.valor} · ${tr('recomendado')}: ${p.referencia}`)))))
        : h('p', { class: 'qse-suave' }, tr('Nada fora do que as ferramentas de mercado usam.')),
      ajuda('Um ponto "folgado" aceita mais do que o Recomendado; um ponto "apertado" cobra mais. Nenhuma das duas é errada por si: o que importa é você saber o que está aceitando.'));
  }

  function renderizarPrevia() {
    if (!previa) { corpoPrevia.replaceChildren(h('p', { class: 'qse-suave' }, tr('Escolhendo a régua…'))); desligadas.replaceChildren(); desligadas.hidden = true; return; }
    const linhas = MEDIDAS.map(([rotulo, pega]) => {
      const antes = salvo ? pega(salvo) : '—', depois = pega(previa);
      return [rotulo, antes, depois, antes !== depois];
    });
    const cortes = duasColunas ? Math.ceil(linhas.length / 2) : linhas.length;
    corpoPrevia.replaceChildren(...[linhas.slice(0, cortes), linhas.slice(cortes)].filter((g) => g.length).map(tabelaDePrevia));
    renderizarRegua();
    const fora = [].concat(previa.codigo.desligadas || [], previa.testes.desligadas || []).map((id) => titulosDasVerificacoes().get(id)).filter(Boolean);
    desligadas.hidden = fora.length === 0;
    desligadas.replaceChildren(h('span', {}, tr('Com esta escolha, estes itens não entram na nota:')), ...fora.map((t) => h('b', { class: 'qse-tag' }, semTraducao(t))));
  }

  /** O drawer é arrastável: a prévia divide as linhas em duas tabelas quando a largura comporta. */
  function observarLargura() {
    if (observador) observador.disconnect();
    let quadro = 0;
    const medir = () => { const duas = corpoPrevia.clientWidth >= 700; if (duas !== duasColunas) { duasColunas = duas; renderizarPrevia(); } };
    observador = new ResizeObserver(() => { if (!corpoPrevia.isConnected) { observador.disconnect(); return; } cancelAnimationFrame(quadro); quadro = requestAnimationFrame(medir); });
    requestAnimationFrame(() => { if (corpoPrevia.isConnected) { observador.observe(corpoPrevia); medir(); } });
  }

  function aplicarSelecao() {
    if (!previa) return;
    cfg = structuredClone(previa);
    cfg.personalizado = false;
    desenhar();
  }

  async function restaurar() {
    botaoRestaurar.disabled = true;
    const r = await chamarSemAviso(() => api.qualidadeProjetoObter(espaco.id, { blocos: [].concat(cfg.blocos || []), grau: cfg.grau || selecao.grau }));
    botaoRestaurar.disabled = false;
    if (!r) { avisar(tr('Não foi possível ler de novo a configuração deste projeto.'), true); return; }
    previa = r.configuracao;
    regua = r.regua ?? null;
    if (r.emVigor) salvo = r.emVigor;
    selecao = { blocos: [].concat(r.configuracao.blocos || []), grau: r.configuracao.grau || selecao.grau };
    cfg = structuredClone(r.configuracao);
    cfg.personalizado = false;
    desenhar();
  }

  function seletorDaRegua() {
    chips = h('div', { class: 'qse-chips', role: 'group', 'aria-label': tr('Partes da estrutura do projeto') },
      dados.blocos.map((b) => h('button', { type: 'button', class: 'qse-chip', 'data-bloco': b.id, title: tr(b.motivo || b.descricao), 'aria-pressed': String(selecao.blocos.includes(b.id)), onclick: () => alternarBloco(b.id) },
        h('span', { class: 'qse-chip-marca', 'aria-hidden': 'true' }),
        h('span', { class: 'qse-chip-texto' }, h('strong', {}, tr(b.nome)), h('small', {}, tr(b.descricao))))));
    grauCaixa = h('div', { class: 'qse-graus', role: 'radiogroup', 'aria-label': tr('Grau de exigência'),
      onkeydown: (e) => {
        const ids = dados.graus.map((g) => g.id), atual = ids.indexOf(selecao.grau);
        const alvo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (atual + 1) % ids.length
          : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (atual + ids.length - 1) % ids.length
            : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : -1;
        if (alvo < 0) return;
        e.preventDefault(); escolherGrau(ids[alvo]); grauCaixa.children[alvo].focus();
      } },
      dados.graus.map((g) => h('button', { type: 'button', class: 'qse-grau', role: 'radio', 'data-grau': g.id, title: g.descricao, 'aria-checked': String(g.id === selecao.grau), tabindex: g.id === selecao.grau ? '0' : '-1', onclick: () => escolherGrau(g.id) },
        tr(g.nome), h('i', {}, String(g.notaMinima)))));
    grauNota = h('p', { class: 'qse-grau-nota' });
    etiqueta = h('b', { class: 'qc-perfil-estado' });
    sugestao = h('div', { class: 'qse-sugestao', hidden: true });
    aplicar = h('button', { type: 'button', class: 'qse-aplicar', title: tr('Refazer o formulário com as partes e o grau marcados acima, descartando os ajustes manuais'), onclick: () => aplicarSelecao() }, tr('Aplicar esta combinação'));
    avisoPrevia = h('span', { class: 'qse-aviso-previa', role: 'status', 'aria-live': 'polite', hidden: true });
    return h('div', { class: 'qse' },
      h('div', { class: 'qse-cab' }, h('strong', {}, tr('De que partes é o seu projeto?')),
        ajuda('Marque o que existe na pasta: interface web, back-end, banco, aplicativos móveis, o que for. As partes se somam, não são categorias exclusivas. O grau dá a régua de partida e cada parte ajusta só o que é próprio dela, como o tamanho de arquivo de um notebook ou o que conta como teste em aplicativo móvel. Nada é salvo antes de você aplicar e depois salvar.'),
        h('span', { class: 'qse-espaco' }), etiqueta),
      sugestao, chips,
      h('div', { class: 'qse-graus-linha' }, h('div', { class: 'qse-graus-topo' }, h('strong', {}, tr('Grau de exigência')),
        ajuda('Essencial tolera mais e cobra o que costuma custar caro. Rigoroso quase não tolera e pesa mais cada problema, para código crítico. Recomendado é o meio-termo das ferramentas de mercado.'), grauCaixa), grauNota),
      h('div', { class: 'qse-acoes' }, aplicar, avisoPrevia));
  }

  function molduraDaPrevia() {
    corpoPrevia = h('div', { class: 'qse-previa-corpo' });
    desligadas = h('p', { class: 'qse-desligadas', hidden: true });
    blocoRegua = h('div', { class: 'qse-regua', hidden: true });
    return h('div', { class: 'qse-previa' },
      h('div', { class: 'qse-cab' }, h('strong', {}, tr('O que muda com esta escolha')),
        ajuda('A coluna "salvo agora" é a configuração em vigor neste projeto; "com esta escolha" é a régua que esta soma de partes e grau produziria. A prévia não muda nada no projeto nem grava nada.')),
      corpoPrevia, desligadas, blocoRegua);
  }

  function desenhar() {
    const abas = h('div', { class: 'qp-visoes', role: 'group', 'aria-label': tr('Configurar') }, VISOES_DA_QUALIDADE.filter(v => v.id !== 'prumo').map((v) => h('button', { type: 'button', class: 'qp-visao', 'data-visao': v.id, 'aria-pressed': String(v.id === visao),
      onclick: () => { visao = v.id; desenhar(); } }, h('span', { class: 'qp-visao-icone' }, DS.icone(v.icone)), h('span', { class: 'qp-visao-texto' }, h('strong', {}, tr(v.rotulo)), h('small', {}, v.id === 'codigo' ? tr('Regras para o código-fonte') : v.id === 'testes' ? tr('Regras para cenários, runs e automação') : tr('Como o próprio Prumo é medido pela equipe de qualidade'))))));
    const salvar = h('button', { type: 'button', class: 'primario', onclick: async () => {
      salvar.disabled = true;
      try { const r = await chamar(() => api.qualidadeProjetoSalvar(espaco.id, cfg)); if (r) { salvo = structuredClone(r.configuracao); avisar(tr('Configuração de qualidade do projeto salva. As próximas medições já usam estes valores.'), false); aoSalvar?.(r.configuracao); } } finally { salvar.disabled = false; }
    } }, tr('Salvar'));
    botaoRestaurar = h('button', { type: 'button', title: tr('Refazer a régua das partes e do grau deste formulário, descartando os ajustes manuais'), onclick: () => void restaurar() }, tr('Restaurar'));
    raiz.replaceChildren(
      h('div', { class: 'qc-topo' },
        h('div', {}, h('h3', {}, tr('Configurar a qualidade')), h('p', {}, tr('Monte a régua com as partes do seu projeto e o grau de exigência, veja o que muda e ajuste item por item só se quiser.')))),
      seletorDaRegua(), molduraDaPrevia(), abas,
      h('div', { class: 'qc-corpo' }, ...(visao === 'codigo' ? formularioDoCodigo() : formularioDosTestes())),
      h('div', { class: 'qc-rodape' }, botaoRestaurar, h('span', { class: 'qc-espaco' }), h('button', { type: 'button', onclick: () => aoVoltar?.() }, tr('Cancelar')), salvar));
    atualizarControles();
    renderizarPrevia();
    observarLargura();
  }

  (async () => {
    raiz.replaceChildren(DS.carregando('Carregando…'));
    const r = await chamarSemAviso(() => api.qualidadeProjetoObter(espaco.id));
    if (!r) { raiz.replaceChildren(DS.estadoTela('erro', 'Não foi possível abrir a configuração', 'Tente de novo; se continuar, veja os Logs.', [DS.acao('Voltar', () => aoVoltar?.())], { compacto: true })); return; }
    dados = r; cfg = structuredClone(r.configuracao); salvo = structuredClone(r.configuracao); regua = r.regua ?? null;
    selecao = { blocos: [].concat(cfg.blocos || []), grau: cfg.grau || 'recomendado' };
    desenhar();
    void buscarPrevia();
  })();
  return raiz;
}

window.painelDeConfiguracaoDaQualidade = painelDeConfiguracaoDaQualidade;

  // ---------------- Métricas ----------------
  const ALIAS = { smoke: 'Smoke', regressao: 'Regressão', 'validacao-ticket': 'Por ticket', 'consulta-jira': 'Consulta Jira', 'analise-mudancas': 'Mudanças', 'run-qase': 'Run Qase', k6: 'k6', 'acompanhamento-jira': 'Acompanhamento' };
  const FONTES = { prumo: 'Prumo local', mcp: 'MCP / CLI', jira: 'Jira', qase: 'Qase', github: 'GitHub', run: 'Runs de teste', repositorio: 'Repositório de cenários' };
  const ORIGEM_RUN = { EXECUCAO: 'RUN', MANUAL: 'DECLARADO' };
  const AMBIENTES = { local: 'Local', teste: 'Teste', homologacao: 'Homologação' };
  const RESULTADOS = ['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN', 'SKIPPED', 'INVALID'];
  const COR_RESULTADO = { PASS: '#54d39b', FAIL: '#ff7b8c', BLOCKED: '#e8b84a', NOT_RUN: '#9aa8c2', SKIPPED: '#b6bacc', INVALID: '#a78bfa' };
  const PALETA = ['#6ea8ff', '#54d39b', '#ff7b8c', '#e8b84a', '#a78bfa', '#4dc5d2', '#b6bacc', '#faab79'];
  const corDe = (rot, i) => COR_RESULTADO[rot] || PALETA[i % PALETA.length];
  const DEFS = {
    trend: { nome: 'Execuções ao longo do tempo', tipo: 'line', tipos: ['line', 'area', 'bars'], largo: true },
    result: { nome: 'Resultados de execução', tipo: 'donut', tipos: ['donut', 'bars', 'strip'] },
    routines: { nome: 'Tipos de rotina', tipo: 'bars', tipos: ['bars', 'donut', 'strip'] },
    reviews: { nome: 'Achados nas revisões', tipo: 'bars', tipos: ['bars', 'donut', 'strip'], nota: 'totais do núcleo' },
    sources: { nome: 'Fontes de atividade', tipo: 'donut', tipos: ['donut', 'bars', 'strip'] },
    environment: { nome: 'Ambientes', tipo: 'strip', tipos: ['strip', 'donut', 'bars'] },
    time: { nome: 'Duração por tipo', tipo: 'bars', tipos: ['bars', 'strip'], sufixo: ' ms' },
    jira: { nome: 'Consultas e publicações Jira', tipo: 'bars', tipos: ['bars', 'strip'] },
    catalog: { nome: 'Inventário do Repositório', tipo: 'bars', tipos: ['bars', 'donut', 'strip'], nota: 'estado atual; não usa o período' },
    automation: { nome: 'Automação dos cenários', tipo: 'donut', tipos: ['donut', 'bars', 'strip'], nota: 'estado atual do Repositório' },
    runState: { nome: 'Estado das runs', tipo: 'strip', tipos: ['strip', 'donut', 'bars'], nota: 'estado atual; não usa o período' },
    heat: { nome: 'Quando a atividade acontece', tipo: 'heat', tipos: ['heat'], nota: 'dia da semana por hora' },
    calendar: { nome: 'Calendário de atividade', tipo: 'calendar', tipos: ['calendar'], largo: true, nota: 'um quadrado por dia' }
  };
  const NOMES_TIPO = { line: 'Linha', area: 'Área', bars: 'Barras', donut: 'Rosca', strip: 'Faixas', heat: 'Mapa de calor', calendar: 'Calendário' };
  const ROTULO_AUTOMACAO = { manual: 'Manual', 'a-automatizar': 'A automatizar', automatizado: 'Automatizado' };
  const ROTULO_ESTADO_RUN = { PREPARADA: 'Preparada', CRIADA: 'Criada no Qase', EXECUTADA: 'Executada', PARCIAL: 'Parcial', PUBLICADA: 'Publicada' };
  function inventarioDoRepositorio(repositorio) {
    const casos = repositorio?.casos || [], suites = repositorio?.suites || [];
    const contar = (valores, rotulos) => Object.entries(valores.reduce((acc, valor) => { const chave = valor || 'nao-informado'; acc[chave] = (acc[chave] || 0) + 1; return acc; }, {}))
      .map(([chave, n], i) => ({ rot: tr(rotulos[chave] || 'Não informado'), n, cor: PALETA[i % PALETA.length] }));
    return {
      catalogo: [{ rot: tr('Cenários'), n: casos.length, cor: PALETA[0] }, { rot: tr('Suítes'), n: suites.length, cor: PALETA[4] }].filter((x) => x.n),
      automacao: contar(casos.map((c) => c.dados?.automacao), ROTULO_AUTOMACAO)
    };
  }
  function inventarioDasRuns(runs) {
    const contagens = (Array.isArray(runs) ? runs : []).reduce((acc, run) => { const chave = run.estado || 'nao-informado'; acc[chave] = (acc[chave] || 0) + 1; return acc; }, {});
    return Object.entries(contagens).map(([chave, n], i) => ({ rot: tr(ROTULO_ESTADO_RUN[chave] || 'Não informado'), n, cor: PALETA[i % PALETA.length] }));
  }
  function lerVista() {
    try { const p = JSON.parse(localStorage.getItem('prumo-v36-metricas') || 'null'); if (p && Array.isArray(p.vista)) { const ok = p.vista.filter((v) => DEFS[v.id] && DEFS[v.id].tipos.includes(v.tipo)); const faltam = Object.keys(DEFS).filter((id) => !ok.some((v) => v.id === id)).map((id) => ({ id, tipo: DEFS[id].tipo, on: false })); return { vista: [...ok, ...faltam], dias: [7, 30, 90].includes(p.dias) ? p.dias : 7 }; } } catch { /* sem preferência salva */ }
    return { vista: Object.keys(DEFS).map((id) => ({ id, tipo: DEFS[id].tipo, on: true })), dias: 30 };
  }
  const gravarVista = (p) => { try { localStorage.setItem('prumo-v36-metricas', JSON.stringify(p)); } catch { /* armazenamento indisponível */ } };
  abas.metricas = async (el) => {
    el.classList.add('v36m'); el.append(h('h1', { class: 'v36-sr' }, 'Métricas'));
    if (!estado.root) return el.append(semProjeto());
    const root = estado.root, espaco = estado.espaco;
    const [v, hist, execs, qual, repositorio, runs, agentesInfo] = await Promise.all([chamar(() => api.visao(root)), chamar(() => api.historico(root, { limit: 1000 })), espaco ? chamar(() => api.execucoes({ espacoId: espaco.id, limite: 500 })) : null, espaco ? chamar(() => api.metricasQualidade(espaco.id)) : null,
      espaco ? chamar(() => api.repositorioLocal(espaco.id)) : null, espaco ? chamar(() => api.runs(espaco.id)) : null, chamar(() => api.agentesEstado(espaco ? espaco.id : null))]);
    if (!v) { el.append(DS.estadoTela('erro', 'Não foi possível abrir as métricas', 'Confira a conexão com o serviço do Prumo e tente de novo.', [DS.acao('Tentar novamente', () => mostrar('metricas'), { icone: 'atualizar' })])); return; }
    const m = v.metrics;
    // Uma linha por registro real: execuções da agenda/manuais e operações MCP/CLI observadas pelo núcleo.
    const registros = [];
    for (const x of execs?.execucoes || []) { const st = x.resultado?.status || (x.estado === 'ERRO' ? 'ERRO_INFRA' : null); if (!st) continue;
      registros.push({ id: x.id, at: x.termino || x.inicio || x.slot || x.criadoEm, tipo: ALIAS[x.tipo] || x.tipo, status: st, fonte: x.tipo === 'consulta-jira' ? 'jira' : x.tipo === 'run-qase' ? 'qase' : x.tipo === 'analise-mudancas' ? 'github' : 'prumo', ambiente: x.ambiente || null, origem: x.origem, duracao: x.duracaoMs, ticket: x.ticket, jira: x.jira?.estado || null }); }
    // Resultados de cenário das runs (automação ou declarados). A execução que a agenda já contou não entra de novo: o backend a exclui.
    for (const x of qual?.registros || []) registros.push({ id: x.id, at: x.at, tipo: x.tipo, status: x.status, fonte: 'run', ambiente: x.ambiente, origem: ORIGEM_RUN[x.origem] || 'RUN', duracao: null, ticket: null, jira: null });
    for (const a of hist?.activities || []) { if (a.state === 'SEM_TERMINO_OBSERVADO') continue;
      registros.push({ id: a.operationId, at: a.at, tipo: a.tool, status: RESULTADOS.includes(a.state) ? a.state : a.state === 'ERROR' ? 'ERRO_INFRA' : 'INFO', fonte: 'mcp', ambiente: null, origem: a.origin, duracao: a.durationMs, ticket: null, jira: null }); }
    const pref = lerVista(); let dias = pref.dias, intervalo = null; const vista = pref.vista;
    const salvar = () => gravarVista({ vista, dias });
    // Barra
    const periodo = h('div', { class: 'v36m-periodo', role: 'group', 'aria-label': tr('Período') });
    const de = h('input', { type: 'date', id: 'v36-met-de' }), ate = h('input', { type: 'date', id: 'v36-met-ate' });
    const calendario = h('div', { class: 'v36m-calendario', hidden: true }, h('label', {}, tr('De'), de), h('label', {}, tr('Até'), ate), h('button', { type: 'button', onclick: () => { if (!de.value || !ate.value || de.value > ate.value) { avisar(tr('Escolha um período válido.'), true); return; } intervalo = [de.value, ate.value]; calendario.hidden = true; botaoCal.setAttribute('aria-expanded', 'false'); desenhar(); } }, tr('Aplicar período')));
    const botaoCal = h('button', { type: 'button', class: 'v36-btn-texto', 'aria-expanded': 'false', onclick: () => { calendario.hidden = !calendario.hidden; botaoCal.setAttribute('aria-expanded', String(!calendario.hidden)); } }, tr('Calendário'));
    const fFonte = h('select', { id: 'v36-met-fonte' }, h('option', { value: '' }, tr('Todas as fontes')), Object.entries(FONTES).map(([k, t]) => h('option', { value: k }, tr(t))));
    const fRes = h('select', { id: 'v36-met-resultado' }, h('option', { value: '' }, tr('Qualquer resultado')), [...RESULTADOS, 'INFO', 'ERRO_INFRA'].map((s) => h('option', { value: s }, s)));
    const fTipo = h('select', { id: 'v36-met-tipo' }, h('option', { value: '' }, tr('Todas as rotinas')), [...new Set(registros.map((r) => r.tipo))].sort((a, b) => String(a).localeCompare(String(b))).map((t) => h('option', { value: t }, t)));
    const fAmb = h('select', { id: 'v36-met-ambiente' }, h('option', { value: '' }, tr('Todos os ambientes')), Object.entries(AMBIENTES).map(([k, t]) => h('option', { value: k }, tr(t))));
    const fOri = h('select', { id: 'v36-met-execucao' }, h('option', { value: '' }, tr('Qualquer execução')), [['AGENDA', 'Agendada'], ['MANUAL', 'Manual'], ['MCP', 'MCP'], ['CLI', 'CLI'], ['RUN', 'Automação da run'], ['DECLARADO', 'Declarado pela pessoa']].map(([k, t]) => h('option', { value: k }, tr(t))));
    const fTicket = h('input', { type: 'search', id: 'v36-met-ticket', placeholder: 'SMART-1556', autocomplete: 'off' });
    const busca = h('input', { type: 'search', id: 'v36-met-busca', placeholder: tr('Tipo, resultado, ticket ou identificador…'), autocomplete: 'off' });
    const contagemFiltros = h('span', { class: 'v36-contagem' }), resumo = h('span', { id: 'v36-met-resumo' });
    const filtros = h('div', { class: 'v36-filtros', id: 'v36-met-filtros', hidden: true },
      h('label', {}, tr('Buscar atividade'), busca), h('label', {}, tr('Fonte da informação'), fFonte), h('label', {}, tr('Resultado'), fRes), h('label', {}, tr('Tipo de rotina'), fTipo),
      h('label', {}, tr('Ambiente'), fAmb), h('label', {}, tr('Execução'), fOri), h('label', {}, tr('Ticket / identificador'), fTicket), h('span'),
      h('div', { class: 'v36-filtros-acoes' }, resumo, h('button', { type: 'button', id: 'v36-met-limpar', onclick: () => { [busca, fFonte, fRes, fTipo, fAmb, fOri, fTicket].forEach((c) => { c.value = ''; }); desenhar(); } }, tr('Limpar filtros'))));
    const botaoFiltros = h('button', { type: 'button', class: 'v36-btn-texto', 'aria-expanded': 'false', 'aria-controls': 'v36-met-filtros', onclick: () => { filtros.hidden = !filtros.hidden; botaoFiltros.setAttribute('aria-expanded', String(!filtros.hidden)); } }, icone('filtro', 17), h('span', {}, tr('Filtros')), contagemFiltros);
    const escolhas = h('div', { class: 'v36m-escolhas' });
    const editor = h('div', { class: 'v36m-editor', id: 'v36-met-editor', hidden: true }, h('strong', {}, tr('Editar gráficos do relatório')), escolhas, h('p', {}, tr('Escolha, altere o formato e ordene os gráficos. Os filtros determinam os dados exibidos.')));
    const botaoEditor = h('button', { type: 'button', class: 'v36-btn-texto', 'aria-expanded': 'false', 'aria-controls': 'v36-met-editor', onclick: () => { editor.hidden = !editor.hidden; botaoEditor.setAttribute('aria-expanded', String(!editor.hidden)); } }, icone('graficos', 17), h('span', {}, tr('Editar gráficos')));
    const menu = h('div', { class: 'v36-menu', hidden: true, role: 'menu' });
    const fecharMenu = () => { menu.hidden = true; botaoExportar.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', fora); };
    // O ouvinte de clique fora existe só enquanto o menu está aberto: nada se acumula entre visitas à tela.
    const fora = (e) => { if (!menu.isConnected) { document.removeEventListener('click', fora); return; } if (!menu.contains(e.target)) fecharMenu(); };
    const botaoExportar = h('button', { type: 'button', class: 'v36-btn-icone', 'aria-label': tr('Exportar dados filtrados'), title: tr('Exportar dados filtrados'), 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: (e) => { e.stopPropagation(); if (menu.hidden) { menu.hidden = false; botaoExportar.setAttribute('aria-expanded', 'true'); document.addEventListener('click', fora); } else fecharMenu(); } }, icone('baixar', 17));
    const imprimir = h('button', { type: 'button', class: 'v36-btn-icone', 'aria-label': tr('Imprimir ou salvar em PDF'), title: tr('Imprimir ou salvar em PDF'), onclick: () => window.print() }, icone('documento', 17));
    const grade = h('div', { class: 'v36m-grade', id: 'v36-met-graficos' });
    el.append(DS.cabecalho({ titulo: 'Métricas' }), h('div', { class: 'v36m-barra' }, periodo, h('div', { class: 'v36m-periodo-caixa' }, botaoCal, calendario), h('span', { class: 'v36m-divisor', 'aria-hidden': 'true' }), botaoFiltros,
      h('div', { class: 'v36-direita' }, botaoEditor, botaoExportar, imprimir, menu)), filtros, editor,
      ...(m.complete ? [] : [h('div', { class: 'v36m-aviso' }, tr('Histórico parcial: registros inválidos ou truncados foram excluídos; os números são parciais.'))]),
      grade,
      h('p', { class: 'v36m-nota' }, DS.info('Os gráficos refletem os filtros selecionados. Uma consulta (INFO) não conta como teste PASS.', { rotulo: 'Sobre os gráficos' }), ' ',
        h('span', {}, tr('Última atividade:')), ' ', semTraducao(hora(m.lastActivity)), ' · ', h('span', {}, tr('Tokens e custos:')), ' ', semTraducao(String(m.providerMetrics)), ' · ', h('span', {}, tr('Última chamada MCP de:')), ' ', semTraducao(v.lastMcpClient || '—')),
      espaco ? secaoEvolucaoDosAgentes(espaco, agentesInfo) : null);
    // O período conta dias inteiros do calendário local, igual às datas desenhadas na linha e no calendário.
    function diaInicial() { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (dias - 1)); return diaIso(d); }
    function noPeriodo(at) { const d = diaIso(at); if (intervalo) return d >= intervalo[0] && d <= intervalo[1]; return d >= diaInicial() && d <= diaIso(Date.now()); }
    function filtrados() {
      const q = paraBusca(busca.value.trim()), tk = paraBusca(fTicket.value.trim());
      const ativos = [busca.value, fFonte.value, fRes.value, fTipo.value, fAmb.value, fOri.value, fTicket.value].filter(Boolean).length; contagemFiltros.textContent = ativos ? String(ativos) : '';
      const lista = registros.filter((r) => noPeriodo(r.at) && (!fFonte.value || r.fonte === fFonte.value) && (!fRes.value || r.status === fRes.value) && (!fTipo.value || r.tipo === fTipo.value) && (!fAmb.value || r.ambiente === fAmb.value) && (!fOri.value || r.origem === fOri.value)
        && (!tk || paraBusca(r.ticket || '').includes(tk)) && (!q || paraBusca([r.id, r.tipo, r.status, r.ticket, r.fonte].join(' ')).includes(q)));
      resumo.textContent = tr('{n} registros nos filtros atuais', { n: lista.length }); return lista;
    }
    const contar = (lista, f) => { const mp = new Map(); for (const r of lista) { const k = f(r); if (k != null) mp.set(k, (mp.get(k) || 0) + 1); } return [...mp].map(([rot, n], i) => ({ rot: String(rot), n, cor: corDe(String(rot), i) })); };
    function dados(id, lista) {
      if (id === 'trend') {
        const diasLista = []; if (intervalo) { for (let d = new Date(intervalo[0] + 'T12:00:00'); diaIso(d) <= intervalo[1] && diasLista.length < 366; d.setDate(d.getDate() + 1)) diasLista.push(diaIso(d)); }
        else { const hoje = new Date(); hoje.setHours(12, 0, 0, 0); for (let i = dias - 1; i >= 0; i--) { const d = new Date(hoje); d.setDate(d.getDate() - i); diasLista.push(diaIso(d)); } }
        const cats = diasLista.map((d) => new Date(d + 'T12:00:00').toLocaleDateString(local(), { day: '2-digit', month: '2-digit' }));
        const porDia = (f) => diasLista.map((d) => lista.filter((r) => diaIso(r.at) === d && f(r)).length);
        return { cats, series: [{ nome: tr('Execuções'), valores: porDia((r) => r.status !== 'INFO') }, { nome: tr('Consultas'), valores: porDia((r) => r.status === 'INFO'), tracejado: true, cor: '#a78bfa' }] };
      }
      if (id === 'result') return RESULTADOS.map((s) => ({ rot: s, n: lista.filter((r) => r.status === s).length, cor: COR_RESULTADO[s] })).filter((i) => i.n);
      if (id === 'routines') return contar(lista, (r) => r.tipo).sort((a, b) => b.n - a.n);
      if (id === 'reviews') return [['Achados', m.findings], ['Lacunas', m.gaps], ['Recomendações', m.recommendations], ['Redundâncias', m.candidateRedundancies]].map(([t, n], i) => ({ rot: tr(t), n: n || 0, cor: PALETA[i] })).filter((i) => i.n);
      if (id === 'sources') return contar(lista, (r) => tr(FONTES[r.fonte]));
      if (id === 'environment') return contar(lista.filter((r) => r.ambiente && r.status !== 'INFO'), (r) => tr(AMBIENTES[r.ambiente] || r.ambiente));
      if (id === 'time') { const mp = new Map(); for (const r of lista) if (r.status !== 'INFO' && typeof r.duracao === 'number') { const o = mp.get(r.tipo) || { s: 0, n: 0 }; o.s += r.duracao; o.n++; mp.set(r.tipo, o); } return [...mp].map(([rot, o], i) => ({ rot, n: Math.round(o.s / o.n), cor: PALETA[i % PALETA.length] })).sort((a, b) => b.n - a.n); }
      if (id === 'heat') {
        const grade = Array.from({ length: 7 }, () => Array(24).fill(0)); let max = 0;
        for (const r of lista) { const d = new Date(r.at); if (Number.isNaN(d.getTime())) continue; const dia = (d.getDay() + 6) % 7; max = Math.max(max, ++grade[dia][d.getHours()]); }
        const nomes = [0, 1, 2, 3, 4, 5, 6].map((k) => new Date(2024, 0, 1 + k).toLocaleDateString(local(), { weekday: 'short' }));
        return { dados: grade.flatMap((linha, dia) => linha.map((n, hora) => [hora, dia, n])), max, dias: nomes };
      }
      if (id === 'calendar') {
        const fim = intervalo ? intervalo[1] : diaIso(Date.now()); const inicio = intervalo ? intervalo[0] : diaInicial();
        const porDia = new Map(); for (const r of lista) { const k = diaIso(r.at); porDia.set(k, (porDia.get(k) || 0) + 1); }
        return { de: inicio, ate: fim, dados: [...porDia].filter(([k]) => k >= inicio && k <= fim), max: Math.max(1, ...porDia.values()) };
      }
      if (id === 'jira') return [['Consultas', lista.filter((r) => r.fonte === 'jira').length], ['Comentários publicados', lista.filter((r) => r.jira === 'PUBLICADO').length], ['Comentários pendentes', lista.filter((r) => ['PENDENTE', 'FALHA', 'PREPARADO'].includes(r.jira)).length]].map(([t, n], i) => ({ rot: tr(t), n, cor: PALETA[i] })).filter((i) => i.n);
      const fonteAceitaInventario = !fFonte.value || fFonte.value === 'repositorio';
      // O inventário se monta no ponto de exibição: o rótulo traduz junto com o resto da tela quando o idioma muda.
      if (id === 'catalog') return fonteAceitaInventario ? inventarioDoRepositorio(repositorio).catalogo : [];
      if (id === 'automation') return fonteAceitaInventario ? inventarioDoRepositorio(repositorio).automacao : [];
      if (id === 'runState') return !fFonte.value || fFonte.value === 'run' ? inventarioDasRuns(runs) : [];
      return [];
    }
    const observadores = [];
    function pintar(area, v, lista) {
      const d = DEFS[v.id], x = dados(v.id, lista);
      if (v.id === 'trend') { if (v.tipo === 'bars' || v.tipo === 'area' || v.tipo === 'line') graficos.linhaTempo(area, x.cats, x.series, v.tipo); return; }
      if (v.id === 'heat') { graficos.calor(area, x); return; } if (v.id === 'calendar') { graficos.calendario(area, x); return; }
      if (v.tipo === 'donut') graficos.rosca(area, x); else if (v.tipo === 'strip') graficos.faixas(area, x); else graficos.barras(area, x, d.sufixo || '');
    }
    function mover(id, delta) { const i = vista.findIndex((v) => v.id === id); const ativos = vista.filter((v) => v.on); const pos = ativos.findIndex((v) => v.id === id); const alvo = ativos[pos + delta]; if (!alvo) return; const j = vista.indexOf(alvo); [vista[i], vista[j]] = [vista[j], vista[i]]; salvar(); desenhar(); }
    let arrastado = null;
    function secao(v, lista) {
      const d = DEFS[v.id]; const area = h('div', { class: 'v36m-area' });
      const formato = h('select', { 'aria-label': tr('Formato de {grafico}', { grafico: tr(d.nome) }) }, d.tipos.map((k) => h('option', { value: k, selected: k === v.tipo }, tr(NOMES_TIPO[k]))));
      formato.addEventListener('change', () => { v.tipo = formato.value; salvar(); pintar(area, v, lista); });
      const s = h('article', { class: 'v36m-secao' + (d.largo ? ' largo' : ''), 'data-grafico': v.id },
        h('div', { class: 'v36m-cabeca' }, h('h2', { class: 'v36m-titulo' }, tr(d.nome), d.nota ? h('small', {}, tr(d.nota)) : null),
          h('div', { class: 'v36m-acoes' }, formato, h('button', { type: 'button', title: tr('Mover para cima'), 'aria-label': tr('Mover para cima'), onclick: () => mover(v.id, -1) }, '↑'), h('button', { type: 'button', title: tr('Mover para baixo'), 'aria-label': tr('Mover para baixo'), onclick: () => mover(v.id, 1) }, '↓'),
            h('button', { type: 'button', class: 'v36m-alca', draggable: 'true', title: tr('Arrastar para reorganizar'), 'aria-label': tr('Arrastar para reorganizar') }, '⠿'))), area);
      const alcaEl = s.querySelector('.v36m-alca');
      alcaEl.addEventListener('dragstart', (e) => { arrastado = v.id; s.classList.add('arrastando'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', v.id); });
      alcaEl.addEventListener('dragend', () => { arrastado = null; s.classList.remove('arrastando'); });
      s.addEventListener('dragover', (e) => { if (arrastado && arrastado !== v.id) e.preventDefault(); });
      s.addEventListener('drop', (e) => { e.preventDefault(); if (!arrastado || arrastado === v.id) return; const i = vista.findIndex((x) => x.id === arrastado), j = vista.findIndex((x) => x.id === v.id); const [item] = vista.splice(i, 1); vista.splice(j, 0, item); salvar(); desenhar(); });
      let quadro = 0; const ro = new ResizeObserver(() => { if (!area.isConnected) { graficos.liberar(area); ro.disconnect(); return; } cancelAnimationFrame(quadro); quadro = requestAnimationFrame(() => { if (area.isConnected) pintar(area, v, lista); }); }); ro.observe(area); observadores.push(ro);
      return s;
    }
    function desenhar() {
      periodo.replaceChildren(...[7, 30, 90].map((d) => h('button', { type: 'button', 'aria-pressed': String(!intervalo && dias === d), onclick: () => { dias = d; intervalo = null; salvar(); desenhar(); } }, tr('{n} dias', { n: d }))));
      botaoCal.setAttribute('aria-pressed', String(!!intervalo)); botaoCal.replaceChildren(h('span', {}, intervalo ? tr('Período: {de} a {ate}', { de: intervalo[0].split('-').reverse().join('/'), ate: intervalo[1].split('-').reverse().join('/') }) : tr('Calendário')));
      escolhas.replaceChildren(...vista.map((v) => h('label', {}, h('input', { type: 'checkbox', 'data-grafico': v.id, checked: v.on, onchange: (e) => { v.on = e.target.checked; salvar(); desenhar(); } }), h('span', {}, tr(DEFS[v.id].nome)))));
      const lista = filtrados(); observadores.splice(0).forEach((o) => o.disconnect());
      const ativos = vista.filter((v) => v.on);
      grade.replaceChildren(...(ativos.length ? ativos.map((v) => secao(v, lista)) : [h('div', { class: 'v36m-vazio' }, tr('Escolha pelo menos um gráfico em Editar gráficos.'))]));
      menu.replaceChildren(
        h('button', { type: 'button', role: 'menuitem', onclick: () => { fecharMenu(); void download('prumo-metricas-observadas.json', JSON.stringify({ fonte: 'registros-locais', periodo: intervalo || { dias }, complete: m.complete, registros: lista, inventario: { repositorio, runs } }, null, 2)); } }, tr('Exportar JSON')),
        h('button', { type: 'button', role: 'menuitem', onclick: () => { fecharMenu(); const cel = (x) => '"' + String(x ?? '').replaceAll('"', '""').replace(/^[\t\r\n ]*[=+@-]/, "'$&") + '"'; void download('prumo-metricas-observadas.csv', ['Horário,Tipo,Resultado,Fonte,Ambiente,Execução,Ticket,Duração (ms)', ...lista.map((r) => [r.at, r.tipo, r.status, r.fonte, r.ambiente, r.origem, r.ticket, r.duracao].map(cel).join(','))].join('\r\n'), 'text/csv;charset=utf-8'); } }, tr('Exportar CSV')));
    }
    [busca, fTicket].forEach((c) => c.addEventListener('input', desenhar)); [fFonte, fRes, fTipo, fAmb, fOri].forEach((c) => c.addEventListener('change', desenhar));
    desenhar();
  };

  // ---------------- Evolução dos Agentes ----------------
  const RANQUE_VEREDITO = { REPROVADO: 0, OBSERVACAO: 1, APROVADO: 2 };
  const ROTULO_VEREDITO_EVOLUCAO = { APROVADO: 'Aprovado', OBSERVACAO: 'Com ressalva', REPROVADO: 'Reprovado' };
  const ROTULO_EFEITO = { MELHORIA: 'Melhoria', ESTABILIDADE: 'Estabilidade', REGRESSAO: 'Regressão' };
  /**
   * Evolução por agente é consultada sob pedido (nunca junto do carregamento da tela) e nunca calcula
   * pontuação própria: mostra só o que as sondas e os ensinos reais do Instrutor já mediram e gravaram.
   */
  function secaoEvolucaoDosAgentes(espaco, agentesInfo) {
    const opcoes = (agentesInfo?.especializacoes || []).map((x) => ({ id: x.id, nome: agentesInfo?.preferencias?.[x.id]?.apelido || x.rotulo }));
    const area = h('div', { class: 'v36m-evolucao-area' }, h('p', { class: 'v36m-vazio' }, tr('Escolha um agente e consulte para ver a evolução medida.')));
    if (!opcoes.length) return h('article', { class: 'v36m-secao largo', id: 'v36-met-evolucao' },
      h('h2', { class: 'v36m-titulo' }, tr('Evolução dos Agentes')), h('p', { class: 'v36m-vazio' }, tr('Nenhum especialista disponível neste projeto.')));
    const selecao = h('select', { 'aria-label': tr('Agente') }, opcoes.map((o) => h('option', { value: o.id }, o.nome)));
    async function consultar() {
      const agente = selecao.value;
      area.replaceChildren(DS.carregando());
      const r = await chamar(() => api.agentesEvolucao(espaco.id, agente));
      if (!r) { area.replaceChildren(h('p', { class: 'v36m-vazio' }, tr('Não foi possível consultar a evolução: o canal não respondeu.'))); return; }
      const medicoes = r.medicoes || [];
      const sondas = medicoes.filter((m2) => m2.tipo === 'sonda');
      const ensinos = medicoes.filter((m2) => m2.tipo === 'ensino');
      if (!medicoes.length) { area.replaceChildren(h('p', { class: 'v36m-vazio' }, tr('Não medido: sonde este agente em Agentes › Cérebro › Instrutor para começar o histórico.'))); return; }
      const blocos = [];
      if (sondas.length >= 2) {
        const graf = h('div', { class: 'v36m-area' });
        blocos.push(h('div', {}, h('h3', {}, tr('Desempenho ao longo do tempo')), graf));
        const cats = sondas.map((s) => new Date(s.em).toLocaleDateString(local(), { day: '2-digit', month: '2-digit', year: '2-digit' }));
        graficos.linhaTempo(graf, cats, [{ nome: tr('Veredito da sonda'), valores: sondas.map((s) => RANQUE_VEREDITO[s.veredito]) }], 'line');
      } else blocos.push(h('p', { class: 'v36m-vazio' }, tr('Não medido: só uma sonda registrada ainda; o gráfico de evolução precisa de pelo menos duas.')));
      if (ensinos.length) {
        blocos.push(h('div', { class: 'v36m-enriquecimento' }, h('h3', {}, tr('Histórico de enriquecimento')),
          ...ensinos.map((e) => h('div', { class: 'v36m-enriquecimento-item', 'data-efeito': e.efeito || 'ESTABILIDADE' },
            h('span', { class: 'v36m-enriquecimento-data' }, semTraducao(hora(e.em))),
            h('span', {}, tr('{antes} → {depois}', { antes: ROTULO_VEREDITO_EVOLUCAO[e.eixos?.antes?.veredito] || '—', depois: ROTULO_VEREDITO_EVOLUCAO[e.eixos?.depois?.veredito] || '—' })),
            h('span', { 'data-tom': e.efeito === 'MELHORIA' ? 'ok' : e.efeito === 'REGRESSAO' ? 'falha' : null }, ROTULO_EFEITO[e.efeito] || tr('Não medido'))))));
      }
      area.replaceChildren(...blocos);
    }
    const botao = h('button', { type: 'button', class: 'v36-btn-texto', onclick: () => void consultar() }, tr('Consultar evolução'));
    return h('article', { class: 'v36m-secao largo', id: 'v36-met-evolucao' },
      h('div', { class: 'v36m-cabeca' }, h('h2', { class: 'v36m-titulo' }, tr('Evolução dos Agentes'),
        h('small', {}, tr('Capacidade base, contribuição do projeto e histórico real de enriquecimento — nunca pontuação inventada.'))),
        h('div', { class: 'v36m-acoes' }, selecao, botao)),
      area);
  }

  // Detalhes de atividade usados pelo painel de atividades dos Agentes.
  // Só dados e cálculo, sem tela: a escolha guardada é um conjunto de ids; id desconhecido (versão futura, arquivo antigo) vale como o padrão.
  // A ordem de ROSTOS, EXPRESSOES, ACESSORIOS e TEMAS é a das células de assets/agentes/robos-miniaturas.webp: mudou a lista, rode frontend/construcao/gerar-miniaturas-dos-robos.mjs.
  const AparenciaDosRobos = (() => {
    // codigo: o que o shader de robos.js entende. peca: desenha geometria (compila um programa próprio); sem peca, só muda a pintura dos olhos.
    const ROSTOS = [
      { id: 'original', nome: 'Original', codigo: 0 }, { id: 'iris-suave', nome: 'Íris suave', codigo: 1 }, { id: 'viseira', nome: 'Viseira', codigo: 2, peca: true },
      { id: 'monocular', nome: 'Monocular', codigo: 3, peca: true }, { id: 'sereno', nome: 'Sereno', codigo: 4 }, { id: 'foco', nome: 'Foco', codigo: 5 },
      { id: 'atento', nome: 'Atento', codigo: 6, peca: true }, { id: 'luminoso', nome: 'Luminoso', codigo: 7 }, { id: 'orbital', nome: 'Orbital', codigo: 8 },
      { id: 'estrela', nome: 'Olhos de estrela', codigo: 9 }, { id: 'coracao', nome: 'Olhos de coração', codigo: 10 }, { id: 'pixel', nome: 'Olhos de pixel', codigo: 11 },
      { id: 'felino', nome: 'Felino', codigo: 12 }, { id: 'oculos', nome: 'Óculos', codigo: 13, peca: true }, { id: 'oculos-escuros', nome: 'Óculos escuros', codigo: 14, peca: true },
      { id: 'bigode', nome: 'Bigode', codigo: 15, peca: true },
      { id: 'tapa-olho', nome: 'Tapa-olho', codigo: 16, peca: true }, { id: 'mascara', nome: 'Máscara', codigo: 17, peca: true }, { id: 'nariz-palhaco', nome: 'Nariz de palhaço', codigo: 18, peca: true },
      { id: 'cavanhaque', nome: 'Cavanhaque', codigo: 19, peca: true }, { id: 'oculos-quadrados', nome: 'Óculos quadrados', codigo: 20, peca: true }, { id: 'espiral', nome: 'Espiral', codigo: 21 },
      { id: 'losango', nome: 'Losango', codigo: 22 }, { id: 'cruz', nome: 'Cruz', codigo: 23 }, { id: 'solar', nome: 'Solar', codigo: 24 }, { id: 'lunar', nome: 'Lunar', codigo: 25 },
      { id: 'neon', nome: 'Anel neon', codigo: 26 }, { id: 'sonolento', nome: 'Sonolento', codigo: 27 }, { id: 'bravo', nome: 'Bravo', codigo: 28 }, { id: 'alegre', nome: 'Olhos alegres', codigo: 29 }, { id: 'bicolor', nome: 'Bicolor', codigo: 30 }
    ];
    // valor: [sobrancelha sobe, sobrancelha inclina, curva da boca].
    const EXPRESSOES = [
      { id: 'original', nome: 'Original', valor: [0, 0, 0] }, { id: 'sorriso-leve', nome: 'Sorriso leve', valor: [0, 0, 2.2] }, { id: 'tranquilo', nome: 'Tranquilo', valor: [.022, 0, .8] },
      { id: 'concentrado', nome: 'Concentrado', valor: [-.012, .26, -.6] }, { id: 'sorridente', nome: 'Sorridente', valor: [.012, 0, 4.2] }, { id: 'surpreso', nome: 'Surpreso', valor: [.045, 0, 0] },
      { id: 'preocupado', nome: 'Preocupado', valor: [.016, -.22, -1.1] },
      { id: 'alegre', nome: 'Alegre', valor: [.02, -.05, 3] }, { id: 'sonolento', nome: 'Sonolento', valor: [-.01, 0, .3] }, { id: 'zangado', nome: 'Zangado', valor: [-.02, .38, -1.2] }, { id: 'pensativo', nome: 'Pensativo', valor: [.01, .14, -.3] }, { id: 'confiante', nome: 'Confiante', valor: [.005, .1, 1.2] }
    ];
    const ACESSORIOS = [
      { id: 'nenhum', nome: 'Sem acessório', peca: 0 }, { id: 'antena', nome: 'Antena', peca: 7 }, { id: 'duas-antenas', nome: 'Duas antenas', peca: 8 }, { id: 'fones', nome: 'Fones', peca: 9 },
      { id: 'halo', nome: 'Halo de luz', peca: 10 }, { id: 'coroa', nome: 'Coroa', peca: 11 }, { id: 'bone', nome: 'Boné', peca: 12 }, { id: 'laco', nome: 'Laço', peca: 13 },
      { id: 'moicano', nome: 'Moicano', peca: 14 }, { id: 'orelhas-de-gato', nome: 'Orelhas de gato', peca: 15 }, { id: 'flor', nome: 'Flor', peca: 16 }, { id: 'tiara', nome: 'Tiara', peca: 17 },
      { id: 'capacete', nome: 'Capacete de obra', peca: 18 }, { id: 'capelo', nome: 'Capelo', peca: 19 },
      { id: 'cowboy', nome: 'Chapéu de cowboy', peca: 25 }, { id: 'boina', nome: 'Boina', peca: 26 }, { id: 'chef', nome: 'Chapéu de chef', peca: 27 }, { id: 'mago', nome: 'Chapéu de mago', peca: 28 }, { id: 'anel-orbital', nome: 'Anel orbital', peca: 29 },
      { id: 'chifres', nome: 'Chifres', peca: 30 }, { id: 'asas', nome: 'Asas', peca: 31 }, { id: 'louros', nome: 'Coroa de louros', peca: 32 }, { id: 'bandana', nome: 'Bandana', peca: 33 }, { id: 'viseira-sol', nome: 'Viseira de sol', peca: 34 },
      { id: 'orelhas-urso', nome: 'Orelhas de urso', peca: 35 }, { id: 'estrela', nome: 'Estrela', peca: 36 }, { id: 'nuvem', nome: 'Nuvem', peca: 37 }, { id: 'chapeu-festa', nome: 'Chapéu de festa', peca: 38 }, { id: 'gorro-la', nome: 'Gorro de lã', peca: 39 }
    ];
    const CORES = [
      { id: 'agente', nome: 'Do agente', valor: null }, { id: 'azul', nome: 'Azul', valor: 0x6ea8ff }, { id: 'turquesa', nome: 'Turquesa', valor: 0x52e0c4 }, { id: 'lilas', nome: 'Lilás', valor: 0xb38cff },
      { id: 'laranja', nome: 'Laranja', valor: 0xffa055 }, { id: 'verde', nome: 'Verde', valor: 0x7ee08a }, { id: 'ciano', nome: 'Ciano', valor: 0x6fd3ff }, { id: 'rosa', nome: 'Rosa', valor: 0xff6f9a },
      { id: 'dourado', nome: 'Dourado', valor: 0xf2c95b }, { id: 'lavanda', nome: 'Lavanda', valor: 0x9e92ff }, { id: 'coral', nome: 'Coral', valor: 0xff7a6b }, { id: 'esmeralda', nome: 'Esmeralda', valor: 0x22c98a },
      { id: 'vermelho', nome: 'Vermelho', valor: 0xef5a5f }, { id: 'magenta', nome: 'Magenta', valor: 0xe05ad6 },
      { id: 'indigo', nome: 'Índigo', valor: 0x6366f1 }, { id: 'menta', nome: 'Menta', valor: 0x8ef0c8 }, { id: 'pessego', nome: 'Pêssego', valor: 0xffbf9b }, { id: 'limao', nome: 'Limão', valor: 0xd4ee5e }, { id: 'ceu', nome: 'Céu', valor: 0x9fd8ff }, { id: 'uva', nome: 'Uva', valor: 0x8e4ec6 }, { id: 'bronze', nome: 'Bronze', valor: 0xc98a4b }, { id: 'gelo', nome: 'Gelo', valor: 0xdfeeff }
    ];
    const CASCOS = [
      { id: 'agente', nome: 'Do agente', valor: null }, { id: 'perolado', nome: 'Perolado', valor: 0xe8edf6 }, { id: 'prata', nome: 'Prata', valor: 0xd5e3ec }, { id: 'champanhe', nome: 'Champanhe', valor: 0xece1cc },
      { id: 'rose', nome: 'Rosé', valor: 0xf0d9dc }, { id: 'grafite', nome: 'Grafite', valor: 0x3b414d }, { id: 'noite', nome: 'Noite', valor: 0x1f2532 },
      { id: 'areia', nome: 'Areia', valor: 0xe3d3b4 }, { id: 'menta-clara', nome: 'Menta clara', valor: 0xcfeee0 }, { id: 'azul-bebe', nome: 'Azul-bebê', valor: 0xcfe2f7 }, { id: 'lilas-claro', nome: 'Lilás claro', valor: 0xe2d8f5 }, { id: 'chocolate', nome: 'Chocolate', valor: 0x3f2a22 }, { id: 'bordo', nome: 'Bordô', valor: 0x4a1a26 }, { id: 'petroleo', nome: 'Petróleo', valor: 0x123840 }
    ];
    // Trocar o robô inteiro: cada modelo é uma combinação pronta de luz e acabamento. Os 9 primeiros são as identidades de sempre.
    const ROBOS = [['azul', 'Azul', 'azul', 'perolado'], ['turquesa', 'Turquesa', 'turquesa', 'prata'], ['lilas-noturno', 'Lilás noturno', 'lilas', 'noite'], ['laranja-grafite', 'Laranja grafite', 'laranja', 'grafite'], ['verde', 'Verde', 'verde', 'prata'], ['ciano-noite', 'Ciano noite', 'ciano', 'noite'], ['rosa', 'Rosa', 'rosa', 'perolado'], ['dourado-grafite', 'Dourado grafite', 'dourado', 'grafite'], ['lavanda', 'Lavanda', 'lavanda', 'lilas-claro'],
      ['coral-areia', 'Coral areia', 'coral', 'areia'], ['esmeralda-petroleo', 'Esmeralda', 'esmeralda', 'petroleo'], ['rubi', 'Rubi', 'vermelho', 'bordo'], ['magenta-noite', 'Magenta noite', 'magenta', 'noite'], ['indigo', 'Índigo', 'indigo', 'azul-bebe'], ['menta', 'Menta', 'menta', 'menta-clara'], ['pessego', 'Pêssego', 'pessego', 'rose'],
      ['limao', 'Limão', 'limao', 'grafite'], ['ceu', 'Céu', 'ceu', 'azul-bebe'], ['uva', 'Uva', 'uva', 'chocolate'], ['bronze', 'Bronze', 'bronze', 'chocolate'], ['gelo', 'Gelo', 'gelo', 'perolado'], ['champanhe', 'Champanhe', 'dourado', 'champanhe'], ['petroleo', 'Petróleo', 'turquesa', 'petroleo'], ['bordo', 'Bordô', 'rosa', 'bordo']
    ].map(([id, nome, cor, casco]) => ({ id, nome, cor, casco }));
    const dia = (ano, mes, d) => new Date(ano, mes - 1, d);
    const somar = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    /** Páscoa pelo cálculo gregoriano; o Carnaval depende dela. */
    function pascoa(ano) {
      const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      return dia(ano, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
    }
    const segundoDomingo = (ano, mes) => { const primeiro = dia(ano, mes, 1); return somar(primeiro, ((7 - primeiro.getDay()) % 7) + 7); };
    const TEMAS = [
      { id: 'ano-novo', nome: 'Ano Novo', peca: 6, janela: (a) => [dia(a - 1, 12, 27), dia(a, 1, 2)] },
      { id: 'mulher', nome: 'Dia da Mulher', peca: 21, janela: (a) => [dia(a, 3, 8), dia(a, 3, 8)] },
      { id: 'trabalhador', nome: 'Dia do Trabalhador', peca: 18, janela: (a) => [dia(a, 5, 1), dia(a, 5, 1)] },
      { id: 'programador', nome: 'Dia do Programador', peca: 38, janela: (a) => [dia(a, 9, 13), dia(a, 9, 13)] },
      { id: 'carnaval', nome: 'Carnaval', peca: 5, janela: (a) => [somar(pascoa(a), -52), somar(pascoa(a), -46)] },
      { id: 'pascoa', nome: 'Páscoa', peca: 4, janela: (a) => [somar(pascoa(a), -7), somar(pascoa(a), 1)] },
      { id: 'maes', nome: 'Dia das Mães', peca: 21, janela: (a) => [somar(segundoDomingo(a, 5), -3), segundoDomingo(a, 5)] },
      // Namorados antes da Festa Junina: nos dias em que as duas valem, ganha a data mais curta.
      { id: 'namorados', nome: 'Dia dos Namorados', peca: 20, janela: (a) => [dia(a, 6, 10), dia(a, 6, 12)] },
      { id: 'junina', nome: 'Festa Junina', peca: 3, janela: (a) => [dia(a, 6, 1), dia(a, 6, 30)] },
      { id: 'pais', nome: 'Dia dos Pais', peca: 22, janela: (a) => [somar(segundoDomingo(a, 8), -3), segundoDomingo(a, 8)] },
      { id: 'independencia', nome: 'Independência', peca: 23, janela: (a) => [dia(a, 9, 1), dia(a, 9, 7)] },
      { id: 'testador', nome: 'Dia do Testador', peca: 18, janela: (a) => [dia(a, 9, 8), dia(a, 9, 10)] },
      { id: 'criancas', nome: 'Dia das Crianças', peca: 24, janela: (a) => [dia(a, 10, 8), dia(a, 10, 12)] },
      { id: 'halloween', nome: 'Halloween', peca: 2, janela: (a) => [dia(a, 10, 24), dia(a, 10, 31)] },
      { id: 'natal', nome: 'Natal', peca: 1, janela: (a) => [dia(a, 12, 15), dia(a, 12, 26)] }
    ];
    /** O tema do dia, ou null. A virada do Ano Novo pertence aos dois anos: olha a janela do próximo também. */
    function temaDaData(data) {
      const hoje = dia(data.getFullYear(), data.getMonth() + 1, data.getDate()), ano = hoje.getFullYear();
      return TEMAS.find((t) => [ano, ano + 1].some((a) => { const [ini, fim] = t.janela(a); return hoje >= ini && hoje <= fim; })) || null;
    }
    /** Próxima data em que o tema começa, a partir de hoje (inclusive): é o que a tela mostra ao lado de cada tema. */
    function proximaData(idDoTema, data) {
      const t = TEMAS.find((x) => x.id === idDoTema); if (!t) return null;
      const hoje = dia(data.getFullYear(), data.getMonth() + 1, data.getDate());
      return [0, 1, 2].map((n) => t.janela(hoje.getFullYear() + n)).find(([, fim]) => fim >= hoje)?.[0] || null;
    }
    const PADRAO = { rosto: 'original', expressao: 'original', acessorio: 'nenhum', cor: 'agente', casco: 'agente', temas: 'data' };
    const LISTAS = { rosto: ROSTOS, expressao: EXPRESSOES, acessorio: ACESSORIOS, cor: CORES, casco: CASCOS };
    const temaValido = (v) => v === 'data' || v === 'desligado' || TEMAS.some((t) => t.id === v);
    /** Sempre os seis campos, com o padrão no lugar do que faltar ou não existir mais. */
    function normalizar(ap) {
      const a = ap && typeof ap === 'object' ? ap : {}, saida = {};
      for (const [campo, lista] of Object.entries(LISTAS)) saida[campo] = lista.some((x) => x.id === a[campo]) ? a[campo] : PADRAO[campo];
      saida.temas = temaValido(a.temas) ? a.temas : PADRAO.temas;
      return saida;
    }
    /** O que vai para o arquivo: só o que difere do padrão. Vazio significa aparência original. */
    function compactar(ap) { const n = normalizar(ap); return Object.fromEntries(Object.entries(n).filter(([k, v]) => v !== PADRAO[k])); }
    /** Traduz a escolha para o robô. temasDaConta 'desligado' tira os temas automáticos; um tema escolhido à mão continua valendo. */
    function resolver(ap, { temasDaConta = 'data', data = new Date() } = {}) {
      const a = normalizar(ap), rosto = ROSTOS.find((x) => x.id === a.rosto), acessorio = ACESSORIOS.find((x) => x.id === a.acessorio);
      const tema = a.temas === 'desligado' ? null : a.temas === 'data' ? (temasDaConta === 'desligado' ? null : temaDaData(data)) : TEMAS.find((t) => t.id === a.temas);
      return { rosto: rosto.codigo, pecaRosto: rosto.peca ? rosto.codigo : 0, expressao: EXPRESSOES.find((x) => x.id === a.expressao).valor, acessorio: tema ? tema.peca : acessorio.peca,
        cor: CORES.find((x) => x.id === a.cor).valor, casco: CASCOS.find((x) => x.id === a.casco).valor, tema: tema ? tema.id : null };
    }
    /** Célula de cada opção na folha de miniaturas, na ordem do catálogo. */
    const MINIATURAS = [...ROBOS.map((x) => 'robo-' + x.id), ...ROSTOS.map((x) => 'rosto-' + x.id), ...EXPRESSOES.map((x) => 'expressao-' + x.id), ...ACESSORIOS.map((x) => 'acessorio-' + x.id), ...TEMAS.map((x) => 'tema-' + x.id)];
    return { ROBOS, ROSTOS, EXPRESSOES, ACESSORIOS, CORES, CASCOS, TEMAS, PADRAO, MINIATURAS, COLUNAS_DAS_MINIATURAS: 10, temaDaData, proximaData, normalizar, compactar, resolver };
  })();
  // A pessoa vê o resultado no robô grande ao lado, na hora; nada é gravado antes de confirmar o formulário.
  // O interruptor de temas da conta é a exceção: vale para todos os agentes e grava ao mudar.
  function campoDeAparencia({ inicial, temasDaConta, somenteLeitura, previa, aoMudar, aoMudarTemasDaConta }) {
    const A = AparenciaDosRobos;
    let atual = A.normalizar(inicial), parte = 'robo', contaDesligou = temasDaConta === 'desligado';
    const conteudo = h('div', { class: 'v36a-aparencia-opcoes' });
    const dataCurta = (d) => d ? d.toLocaleDateString(document.documentElement.lang || 'pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
    function miniatura(chave) {
      const celula = A.MINIATURAS.indexOf(chave), m = h('span', { class: 'v36a-aparencia-mini', 'aria-hidden': 'true' });
      m.style.setProperty('--coluna', String(celula % A.COLUNAS_DAS_MINIATURAS)); m.style.setProperty('--linha', String(Math.floor(celula / A.COLUNAS_DAS_MINIATURAS)));
      m.style.setProperty('--linhas', String(Math.ceil(A.MINIATURAS.length / A.COLUNAS_DAS_MINIATURAS))); m.style.setProperty('--colunas', String(A.COLUNAS_DAS_MINIATURAS));
      m.style.setProperty('background-image', 'url("' + asset('robos-miniaturas.webp') + '")');
      return m;
    }
    const escolher = (campo, id) => { atual = { ...atual, [campo]: id }; desenhar(); aoMudar(atual); };
    const opcao = (campo, x, chave) => h('button', { type: 'button', class: 'v36a-aparencia-opcao', disabled: somenteLeitura, 'data-aparencia': campo + ':' + x.id, 'aria-pressed': String(atual[campo] === x.id), onclick: () => escolher(campo, x.id) },
      miniatura(chave), h('span', {}, tr(x.nome)));
    /** Trocar o robô inteiro: um clique define luz e acabamento juntos. */
    const gradeDeRobos = () => h('div', { class: 'v36a-aparencia-grade', role: 'group', 'aria-label': tr('Robô') }, A.ROBOS.map((r) => h('button', { type: 'button', class: 'v36a-aparencia-opcao', disabled: somenteLeitura, 'data-aparencia': 'robo:' + r.id, 'aria-pressed': String(atual.cor === r.cor && atual.casco === r.casco), onclick: () => { atual = { ...atual, cor: r.cor, casco: r.casco }; desenhar(); aoMudar(atual); } }, miniatura('robo-' + r.id), h('span', {}, tr(r.nome)))));
    const grade = (campo, lista, prefixo) => h('div', { class: 'v36a-aparencia-grade', role: 'group', 'aria-label': tr(partes[parte]) }, lista.map((x) => opcao(campo, x, prefixo + x.id)));
    function amostras(campo, lista) {
      return h('div', { class: 'v36a-aparencia-cores', role: 'group', 'aria-label': tr(campo === 'cor' ? 'Cor da luz' : 'Acabamento') }, lista.map((x) => {
        const b = h('button', { type: 'button', class: 'v36a-aparencia-cor', disabled: somenteLeitura, 'data-aparencia': campo + ':' + x.id, 'aria-pressed': String(atual[campo] === x.id), onclick: () => escolher(campo, x.id) },
          h('i', { class: x.valor === null ? 'do-agente' : '', 'aria-hidden': 'true' }), h('span', {}, tr(x.nome)));
        if (x.valor !== null) b.style.setProperty('--amostra', '#' + x.valor.toString(16).padStart(6, '0'));
        return b;
      }));
    }
    function parteDasDatas() {
      const hoje = new Date(), tema = A.temaDaData(hoje);
      const modos = [['data', 'Pela data'], ['desligado', 'Sem temas']];
      const fixo = A.TEMAS.some((t) => t.id === atual.temas);
      const interruptor = h('input', { type: 'checkbox', id: 'v36-temas-da-conta', disabled: somenteLeitura, checked: !contaDesligou, onchange: (ev) => { contaDesligou = !ev.target.checked; aoMudarTemasDaConta(contaDesligou ? 'desligado' : 'data'); desenhar(); aoMudar(atual); } });
      const situacao = atual.temas === 'desligado' ? tr('Sem temas neste agente.')
        : fixo ? tr('Tema fixo: {tema}.', { tema: tr(A.TEMAS.find((t) => t.id === atual.temas).nome) })
          : contaDesligou ? tr('Temas automáticos desligados nos seus agentes.')
            : tema ? tr('Hoje: {tema}.', { tema: tr(tema.nome) }) : tr('Hoje sem tema.');
      return [
        h('label', { class: 'v36a-interruptor' }, interruptor, h('span', { class: 'v36a-trilho', 'aria-hidden': 'true' }), h('span', {}, tr('Temas em todos os meus agentes'))),
        h('div', { class: 'v36a-aparencia-modos', role: 'group', 'aria-label': tr('Temas deste agente') },
          modos.map(([id, nome]) => h('button', { type: 'button', class: 'v36a-aparencia-modo', disabled: somenteLeitura, 'data-aparencia': 'temas:' + id, 'aria-pressed': String(atual.temas === id), onclick: () => escolher('temas', id) }, tr(nome))),
          h('span', { class: 'v36a-aparencia-situacao', role: 'status', id: 'v36-aparencia-situacao' }, situacao)),
        h('div', { class: 'v36a-aparencia-grade', role: 'group', 'aria-label': tr('Escolher um tema fixo') }, A.TEMAS.map((t) => {
          const prox = A.proximaData(t.id, hoje), b = opcao('temas', t, 'tema-' + t.id);
          b.append(h('small', {}, prox ? dataCurta(prox) : '')); return b;
        }))
      ];
    }
    const partes = { robo: 'Robô', rosto: 'Rosto', expressao: 'Expressão', acessorio: 'Acessório', cor: 'Cor', datas: 'Datas' };
    const abas = h('div', { class: 'v36a-aparencia-abas', role: 'group', 'aria-label': tr('Partes da aparência') });
    function desenhar() {
      abas.replaceChildren(...Object.entries(partes).map(([id, nome]) => h('button', { type: 'button', class: 'v36a-aparencia-aba', 'data-aparencia-parte': id, 'aria-pressed': String(id === parte), onclick: () => { parte = id; desenhar(); } }, tr(nome))));
      const corpo = parte === 'robo' ? [gradeDeRobos()] : parte === 'rosto' ? [grade('rosto', A.ROSTOS, 'rosto-')]
        : parte === 'expressao' ? [grade('expressao', A.EXPRESSOES, 'expressao-')]
          : parte === 'acessorio' ? [grade('acessorio', A.ACESSORIOS, 'acessorio-')]
            : parte === 'cor' ? [h('h4', {}, tr('Cor da luz')), amostras('cor', A.CORES), h('h4', {}, tr('Acabamento')), amostras('casco', A.CASCOS)]
              : parteDasDatas();
      conteudo.replaceChildren(...corpo);
    }
    const restaurar = h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-aparencia-restaurar', disabled: somenteLeitura, onclick: () => { atual = A.normalizar({}); desenhar(); aoMudar(atual); } }, tr('Restaurar original'));
    const comparar = h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-aparencia-comparar', title: tr('Segure para ver como é sem personalização') }, tr('Segure: original'));
    const soltar = () => { if (comparar.dataset.segurando) { delete comparar.dataset.segurando; aoMudar(atual); } };
    comparar.addEventListener('pointerdown', () => { comparar.dataset.segurando = '1'; aoMudar(A.normalizar({ temas: 'desligado' })); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) comparar.addEventListener(ev, soltar);
    comparar.addEventListener('keydown', (ev) => { if ((ev.key === ' ' || ev.key === 'Enter') && !comparar.dataset.segurando) { ev.preventDefault(); comparar.dataset.segurando = '1'; aoMudar(A.normalizar({ temas: 'desligado' })); } });
    comparar.addEventListener('keyup', soltar);
    desenhar();
    return {
      el: h('div', { class: 'v36a-aparencia', id: 'v36-aparencia' }, h('div', { class: 'v36a-aparencia-principal' }, abas, conteudo, h('div', { class: 'v36a-aparencia-acoes' }, comparar, restaurar)), previa),
      valor: () => A.compactar(atual),
      definir: (ap) => { atual = A.normalizar(ap); desenhar(); aoMudar(atual); },
      temas: () => atual.temas,
      definirTemas: (valor) => { atual = { ...atual, temas: valor }; desenhar(); aoMudar(atual); }
    };
  }
  function painelDoInstrutor(deps) {
    const { espacoId, agentes, podeEnsinar, abrirChat, aoEnsinar } = deps;
    const EIXOS = [['rota', tr('Rota')], ['substancia', tr('Substância')], ['tom', tr('Tom')], ['cerebro', tr('Cérebro')]];
    const ROTULO_DO_VEREDITO = { APROVADO: tr('Aprovado'), OBSERVACAO: tr('Com ressalva'), REPROVADO: tr('Reprovado') };
    const ROTULO_DO_TIPO = { fato: tr('Fato'), procedimento: tr('Procedimento'), risco: tr('Risco'), glossario: tr('Glossário'), preferencia: tr('Preferência') };
    const ROTULO_DO_MEDIDO = { termos: tr('termos'), acertou: tr('acertou'), vazou: tr('vazou'), linhas: tr('linhas'), usados: tr('usados'), fontes: tr('fontes'), caracteres: tr('caracteres'), frases: tr('frases'), aprovados: tr('aprovados'), rascunhos: tr('rascunhos'), atendimentos: tr('atendimentos'), uteis: tr('úteis'), naoUteis: tr('não úteis') };
    const linhas = new Map(), abertas = new Set();
    let medidas = 0, pedido = 0;
    const corpo = h('div', { class: 'v36i-lista', id: 'v36-instrutor-lista', role: 'group', 'aria-label': tr('Sondas dos agentes') });
    const resumo = h('div', { class: 'v36i-resumo', role: 'status', 'aria-live': 'polite' }, tr('Nenhuma sondagem executada pelo Instrutor ainda.'));

    /** Lotes de oito: a taxa do canal é por chamada, e a pessoa vê cada linha aparecer em vez de esperar a varredura inteira. */
    async function sondar() {
      const meu = ++pedido;
      const ids = agentes.map((a) => a.id);
      medidas = 0;
      corpo.replaceChildren(...ids.map((id) => h('div', { class: 'v36i-linha v36i-esperando', 'data-agente': id }, h('span', { class: 'v36i-nome' }, nomeDoAgente(agentes, id)), h('span', { class: 'v36i-espera' }, tr('medindo…')))));
      resumo.replaceChildren(tr('Sondando {n} agentes com a resposta local do chat.', { n: ids.length }));
      for (let i = 0; i < ids.length; i += 8) {
        const r = await chamar(() => api.agentesSondar(espacoId, ids.slice(i, i + 8)));
        if (meu !== pedido) return;
        if (!r) { resumo.replaceChildren(tr('A sonda parou: o canal de sondagem não respondeu. As linhas medidas antes continuam na tela.')); return; }
        for (const linha of r.linhas) { linhas.set(linha.agente, linha); desenhar(linha); }
        medidas += r.linhas.length;
        mostrarResumo(r.resumo);
      }
    }

    function mostrarResumo(r) {
      resumo.replaceChildren(
        h('span', {}, tr('{n} de {t} agentes sondados', { n: medidas, t: agentes.length })),
        h('span', { 'data-tom': 'ok' }, tr('Aprovados: {n}', { n: r.aprovados })),
        h('span', {}, tr('Com ressalva: {n}', { n: r.observacoes })),
        h('span', { 'data-tom': 'falha' }, tr('Reprovados: {n}', { n: r.reprovados })),
        h('span', {}, tr('Taxa de resposta: {n}%', { n: r.taxaResposta })),
        h('span', {}, tr('Precisão: {n}%', { n: r.taxaPrecisao })),
        h('span', { class: 'v36i-nota' }, tr('Precisão conta a resposta que fala do assunto perguntado e nomeia a fonte.')));
    }

    const seloDoEixo = (eixo, rotulo, linha) => {
      const s = linha.sondas.find((x) => x.eixo === eixo);
      return h('span', { class: 'v36i-eixo', 'data-veredito': s?.veredito || 'SEM', title: (s?.motivos || []).join('\n') || tr('Sem achado neste eixo.') },
        h('b', {}, rotulo), h('i', {}, ROTULO_DO_VEREDITO[s?.veredito] || tr('sem medida')));
    };

    /** Uma linha por agente: nome, os quatro eixos e a ação de abrir. O veredito da linha é o pior dos eixos. */
    function desenhar(linha) {
      const el = h('div', { class: 'v36i-linha', 'data-agente': linha.agente, 'data-veredito': linha.veredito, 'data-aberta': String(abertas.has(linha.agente)) },
        h('button', { type: 'button', class: 'v36i-abrir', 'aria-expanded': String(abertas.has(linha.agente)), onclick: () => {
          abertas.has(linha.agente) ? abertas.delete(linha.agente) : abertas.add(linha.agente);
          el.dataset.aberta = String(abertas.has(linha.agente));
          el.querySelector('.v36i-abrir')?.setAttribute('aria-expanded', String(abertas.has(linha.agente)));
        } }, h('span', { class: 'v36i-nome' }, linha.nome), ...EIXOS.map(([eixo, rotulo]) => seloDoEixo(eixo, rotulo, linha))),
        h('div', { class: 'v36i-detalhe' }));
      preencherDetalhe(el, linha);
      const anterior = corpo.querySelector(`[data-agente="${CSS.escape(linha.agente)}"]`);
      anterior ? anterior.replaceWith(el) : corpo.append(el);
    }

    /** O detalhe é a prova: a pergunta usada, o motivo de cada eixo e os números que sustentam o veredito. */
    function preencherDetalhe(el, linha) {
      const d = el.querySelector('.v36i-detalhe');
      if (!d) return;
      if (!abertas.has(linha.agente)) { d.replaceChildren(); return; }
      d.replaceChildren(
        h('p', { class: 'v36i-pergunta' }, tr('Pergunta difícil: '), h('span', { 'data-i18n-ignore': '' }, linha.pergunta)),
        ...linha.sondas.filter((s) => s.motivos.length || s.eixo !== 'cerebro').map((s) => h('div', { class: 'v36i-achado', 'data-veredito': s.veredito },
          h('b', {}, EIXOS.find(([e]) => e === s.eixo)?.[1] || s.eixo),
          h('span', {}, s.motivos.length ? s.motivos.join(' ') : tr('Nada a apontar neste eixo.')),
          h('small', {}, Object.entries(s.medido).map(([k, v]) => `${ROTULO_DO_MEDIDO[k] || k}=${v}`).join(' · ')))),
        ensinoDe(linha));
    }

    const marcaProva = (ok, sim, nao) => h('span', { 'data-tom': ok ? 'ok' : 'falha' }, ok ? '✓' : '×', ' ', ok ? sim : nao);

    /** Ensinar pelo canal do Instrutor: grava, lê de volta, confere no rastro da pergunta e refaz a sonda para comparar. */
    function ensinoDe(linha) {
      if (!podeEnsinar(linha.agente)) return note(tr('Ensinar precisa de permissão para usar os agentes; a sonda continua disponível.'));
      const tipo = h('select', { 'aria-label': tr('Tipo do conhecimento') },
        ...Object.entries(ROTULO_DO_TIPO).map(([valor, rotulo]) => h('option', { value: valor, selected: valor === 'procedimento' }, rotulo)));
      const titulo = h('input', { maxlength: 120, placeholder: tr('Título curto, com as palavras da pergunta'), 'aria-label': tr('Título da aula') });
      const texto = h('textarea', { rows: 3, maxlength: 2000, placeholder: tr('O que este agente deve fazer e o que não deve fazer neste assunto'), 'aria-label': tr('Texto da aula') });
      const saida = h('div', { class: 'v36i-prova', role: 'status', 'aria-live': 'polite' });
      const btn = h('button', { type: 'button', class: 'v36a-primario', id: 'v36-instrutor-ensinar-' + linha.agente, onclick: async () => {
        if (titulo.value.trim().length < 2 || texto.value.trim().length < 2) { avisar(tr('Preencha o título e o texto da aula.'), true); return; }
        btn.disabled = true; saida.replaceChildren(DS.carregando());
        const r = await chamar(() => api.agentesInstruir({ espacoId, agente: linha.agente, tipo: tipo.value, titulo: titulo.value.trim(), texto: texto.value.trim(), pergunta: linha.pergunta }));
        btn.disabled = false;
        if (!r) { saida.replaceChildren(note(tr('O ensino não foi gravado: o canal do Instrutor não respondeu.'))); return; }
        aoEnsinar?.(linha.agente, r.conhecimento.titulo);
        saida.replaceChildren(
          h('div', { class: 'v36i-prova-linha' }, marcaProva(r.prova.salvo, tr('gravado e lido de volta no cérebro'), tr('não está no banco do agente'))),
          h('div', { class: 'v36i-prova-linha' }, marcaProva(r.prova.alcancou, tr('o rastro da pergunta alcança a aula'), tr('a pergunta não alcança esta aula'))),
          h('div', { class: 'v36i-prova-linha' }, marcaProva(r.prova.lidoNaResposta, tr('a resposta trouxe trecho da aula'), tr('a resposta não citou o texto ensinado'))),
          h('div', { class: 'v36i-prova-linha' }, tr('Veredito da resposta: antes {a}, depois {b}.', { a: ROTULO_DO_VEREDITO[r.antes.veredito] || r.antes.veredito, b: ROTULO_DO_VEREDITO[r.depois.veredito] || r.depois.veredito })),
          ...r.motivos.map((m) => h('p', { class: 'v36i-motivo' }, m)),
          r.depois.texto ? DS.recolher(tr('Resposta depois do ensino'), h('p', { 'data-i18n-ignore': '' }, r.depois.texto), { aberto: false }) : null);
        const relida = await chamar(() => api.agentesSondar(espacoId, [linha.agente]));
        if (relida?.linhas?.[0]) { linhas.set(relida.linhas[0].agente, relida.linhas[0]); desenhar(relida.linhas[0]); }
      } }, tr('Ensinar no cérebro e provar'));
      return h('div', { class: 'v36i-ensino' }, h('div', { class: 'v36i-ensino-campos' }, tipo, titulo, texto),
        h('div', { class: 'v36i-ensino-acoes' }, btn,
          h('button', { type: 'button', class: 'v36a-quieto', onclick: () => abrirChat?.(linha.agente, linha.pergunta) }, tr('Perguntar isto no chat'))), saida);
    }

    const sondarBtn = h('button', { type: 'button', class: 'v36a-primario', id: 'v36-instrutor-sondar', onclick: () => void sondar() }, tr('Sondar os agentes'));
    return h('div', { class: 'v36i', id: 'v36-instrutor' },
      h('div', { class: 'v36a-topo' },
        h('div', {}, h('h3', { class: 'v36a-titulo' }, tr('Sondagens e ensino'),
          DS.info(['Cada agente recebe uma pergunta difícil do domínio declarado dele e é medido em quatro eixos: quem responde, se responde o assunto, se responde como gente e o que tem aprovado no cérebro.',
            'A sonda usa o mesmo caminho do chat, com a resposta local: medida reprodutível, sem custo e sem enviar dado a uma IA externa.',
            'Ensinar aqui grava como conhecimento aprovado seu, lê de volta no banco do agente, confere se a pergunta alcança a aula e refaz a sonda para comparar antes e depois.']),
          note(tr('Sondar é leitura. Ensinar grava no seu cérebro de agente, e só você decide o texto da aula.')))),
        h('div', { class: 'v36a-acoes' }, sondarBtn)),
      resumo, corpo);
  }
  const nomeDoAgente = (agentes, id) => agentes.find((a) => a.id === id)?.nome || id;
  /** Registro bruto no formato do Design System: recolhido, em fonte mono, sem tradução. */
  const registroBruto = (valor, aberto = false) => DS.recolher('Registro bruto (JSON)', h('pre', { class: 'ds-codigo', 'data-i18n-ignore': '' }, JSON.stringify(valor, null, 2)), { aberto });
  const tomDoEstado = (estado) => DS.tom(String(estado || '').toUpperCase()) || '';
  const abrirLogsDoModal = () => { DS.fecharModal(); void mostrar('logs'); };
  function detalhesAtividade(a) { caixa(tr('Detalhes da atividade'), [note(tr('Origem observada no núcleo; identidade do cliente é declarada.')), registroBruto(a, true)]); }
  /** Número entre 0 e 1 para os efeitos visuais (meteoros); vem do gerador do navegador, não de Math.random. */
  const acaso = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

  // ---------------- Agentes: especializações oficiais e agentes pessoais com ferramentas de consulta local ----------------
  function readDrafts(id) { try { const a = JSON.parse(localStorage.getItem('prumo-v36-drafts-' + id) || '[]'); if (!Array.isArray(a) || a.length > 50) throw Error('Lista inválida'); return a.map(validateDraft); } catch { avisar('Prévias locais inválidas: não puderam ser carregadas.', true); return []; } }
  function validateDraft(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a) || Object.keys(a).some(k => !['version', 'id', 'nome', 'descricao', 'objetivo', 'instrucoes', 'ferramenta', 'palavras'].includes(k)) || a.version !== 1 || typeof a.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(a.id)) throw Error('Formato de prévia inválido.');
    for (const k of ['nome', 'descricao', 'objetivo', 'instrucoes']) if (typeof a[k] !== 'string' || a[k].length > (k === 'nome' ? 100 : 4000)) throw Error('Campo inválido: ' + k);
    if (!a.nome.trim() || !a.objetivo.trim() || !a.instrucoes.trim()) throw Error('Nome, objetivo e instruções são obrigatórios.');
    if (a.ferramenta && !['projeto', 'agenda', 'execucoes', 'tickets', 'integracoes', 'conhecimento'].includes(a.ferramenta)) throw Error('Ferramenta indisponível.');
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(a.descricao + a.objetivo + a.instrucoes) || /[\u0000-\u001f\u007f]/.test(a.nome)) throw Error('Texto com caracteres de controle.');
    const palavras = a.palavras === undefined ? [] : a.palavras;
    if (!Array.isArray(palavras) || palavras.length > 12 || palavras.some((p) => typeof p !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} -]{1,39}$/u.test(p.trim()))) throw Error('Palavras de roteamento: até 12, de 2 a 40 letras, números, espaço ou hífen.');
    return { version: 1, id: a.id, nome: a.nome.trim(), descricao: a.descricao, objetivo: a.objetivo.trim(), instrucoes: a.instrucoes.trim(), ferramenta: a.ferramenta || 'projeto', palavras: [...new Set(palavras.map((p) => p.trim().toLowerCase()))] };
  }
  /**
   * Agentes criados pela pessoa (2.17): ficam no núcleo, com dono; só o dono vê e edita, e os públicos as outras contas veem só para leitura.
   * As prévias antigas guardadas nesta janela (até a 2.16, visíveis a todas as contas) passam a ser privadas de quem abrir a tela primeiro.
   */
  async function carregarPessoais(id) {
    let antigas = []; try { antigas = localStorage.getItem('prumo-v36-drafts-' + id) ? readDrafts(id) : []; } catch { antigas = []; }
    if (antigas.length) { const r = await api.agentesPessoaisImportar(id, antigas.map(({ id: i, nome, descricao, objetivo, instrucoes }) => ({ id: i, nome, descricao, objetivo, instrucoes }))); if (r.ok) { try { localStorage.removeItem('prumo-v36-drafts-' + id); } catch { /* sem armazenamento */ } } }
    const r = await api.agentesPessoais(id);
    if (!r.ok || !Array.isArray(r.data)) throw Error('Não foi possível consultar os agentes pessoais.');
    return r.data.map((a) => ({ version: 1, ...a }));
  }
  const visibilidade = (x) => (x.meu === false ? tr('Público de {dono} · só leitura', { dono: x.dono || tr('outra conta') }) : x.publico ? tr('Seu · público') : tr('Seu · só você vê'));
  /** Como o agente é chamado no chat (@apelido); igual ao cálculo do núcleo: minúsculas, sem acento, letras, números e hífens. */
  const apelidoDoAgente = (nome) => String(nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const palavrasDoTexto = (t) => String(t || '').split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  const iconeCerebro = () => sv('svg', { class: 'v36-icone', viewBox: '0 0 24 24', width: 26, height: 26, 'aria-hidden': 'true' }, sv('path', { d: 'M12 18V5a3 3 0 0 0-5.7-1.3A4.5 4.5 0 0 0 4 10.5 4.4 4.4 0 0 0 5 17.5 3.5 3.5 0 0 0 12 18Z' }), sv('path', { d: 'M12 18V5a3 3 0 0 1 5.7-1.3A4.5 4.5 0 0 1 20 10.5a4.4 4.4 0 0 1-1 7A3.5 3.5 0 0 1 12 18Z' }), sv('path', { d: 'M8 9a3 3 0 0 1-3 3m3 2a3 3 0 0 0 3 3m5-8a3 3 0 0 0 3 3m-3 2a3 3 0 0 1-3 3' }));
  const iconeBusca = () => sv('svg', { class: 'v36-icone', viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': 'true' }, sv('circle', { cx: 10.5, cy: 10.5, r: 6.5 }), sv('path', { d: 'm15.5 15.5 4.5 4.5' }));
  // Céu profundo da tela Agentes: nebulosas lentas, estrelas em três profundidades e meteoros raros. Decorativo.
  function espaco(el) {
    document.querySelectorAll('.v36a-ceu').forEach((c) => c.remove()); const cv = h('canvas', { class: 'v36a-ceu', 'aria-hidden': 'true' }); document.body.append(cv);
    const ruido = (s) => { const x = Math.sin(s) * 43758.5453; return x - Math.floor(x); };
    const estrelas = Array.from({ length: 320 }, (_, i) => ({ x: ruido(i * 12.9898 + 1), y: ruido(i * 78.233 + 2), z: .15 + ruido(i * 3.17) ** 2 * .85, f: ruido(i * 9.71) * 6.28, cor: ruido(i * 5.3) }));
    const nebulas = [[.78, .16, '96,72,210', .20], [.16, .82, '24,128,176', .16], [.52, .52, '140,64,170', .08], [.94, .78, '40,90,200', .12]];
    let iniciado = false, meteoro = null, proximo = 4000, ultimoQuadro = 0;
    function quadro(t) {
      const naTela = document.body.dataset.tela === 'agentes'; if (naTela) iniciado = true; else if (iniciado || !cv.isConnected) { cv.remove(); return; } else { requestAnimationFrame(quadro); return; }
      if (document.hidden) { requestAnimationFrame(quadro); return; }
      if (ultimoQuadro && t - ultimoQuadro < 32) { requestAnimationFrame(quadro); return; } // 30 quadros por segundo bastam para um céu lento
      ultimoQuadro = t;
      const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5), ctx = cv.getContext('2d'), parado = reduzido(), tt = parado ? 0 : t;
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      const tema = document.documentElement.dataset.tema, claro = tema === 'claro' || (tema !== 'escuro' && matchMedia('(prefers-color-scheme: light)').matches);
      ctx.setTransform(d, 0, 0, d, 0, 0); const fundo = ctx.createLinearGradient(0, 0, 0, H); fundo.addColorStop(0, claro ? '#f4f7fd' : '#02040c'); fundo.addColorStop(1, claro ? '#e3eaf7' : '#060c1f'); ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, H);
      for (const [nx, ny, cor, a] of nebulas) { const x = (nx + Math.sin(tt * .00003 + nx * 9) * .03) * W, y = (ny + Math.cos(tt * .000025 + ny * 7) * .03) * H, r = Math.max(W, H) * .55; const g = ctx.createRadialGradient(x, y, 0, x, y, r); const aa = claro ? a * .7 : a; g.addColorStop(0, `rgba(${cor},${aa})`); g.addColorStop(.45, `rgba(${cor},${aa * .35})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      for (const s of estrelas) { const x = ((s.x * W - tt * .006 * s.z) % W + W) % W, y = s.y * H, brilho = .25 + .75 * Math.abs(Math.sin(tt * .0011 * (.4 + s.z) + s.f)), r = .35 + s.z * 1.35;
        ctx.fillStyle = claro ? (s.cor > .82 ? `rgba(110,80,200,${brilho * .7})` : s.cor > .65 ? `rgba(40,100,190,${brilho * .7})` : `rgba(30,50,90,${brilho * .55})`) : s.cor > .82 ? `rgba(190,170,255,${brilho})` : s.cor > .65 ? `rgba(150,205,255,${brilho})` : `rgba(235,242,255,${brilho * .9})`;
        if (s.z > .82) { ctx.shadowColor = claro ? 'rgba(60,110,200,.6)' : 'rgba(160,200,255,.9)'; ctx.shadowBlur = 8; } ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
      if (!parado) { if (!meteoro && t > proximo) meteoro = { x: acaso() * W * .8 + W * .2, y: acaso() * H * .4, ini: t }; if (meteoro) { const k = (t - meteoro.ini) / 900; if (k > 1) { meteoro = null; proximo = t + 7000 + acaso() * 9000; } else { const x = meteoro.x - k * 260, y = meteoro.y + k * 120, g = ctx.createLinearGradient(x, y, x + 90, y - 42); const mc = claro ? '40,90,180' : '220,235,255'; g.addColorStop(0, `rgba(${mc},${.85 * (1 - k)})`); g.addColorStop(1, `rgba(${mc},0)`); ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90, y - 42); ctx.stroke(); } } }
      if (!parado) requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
  }
  abas.agentes = async el => {
    el.classList.add('v36a'); espaco(el); el.append(h('h1', { class: 'v36-sr' }, 'Agentes'));
    // A tela nunca fica vazia: sem projeto, ou se o estado do projeto falhar, o Orchestrator local e o caminho para Projetos e Conexões continuam à mão.
    function disponivel(motivo, tentar = false) {
      const orbe = h('span', { class: 'v36a-orbe' }, h('img', { src: asset('robo-original.png'), alt: '' })); PrumoOrbitas.anexar(orbe);
      const orq = h('button', { type: 'button', class: 'v36a-astro v36a-astro-orq', id: 'v36-orquestrador-sempre', 'aria-label': tr('Conversar com o Prumo Orchestrator'), onclick: () => flutuante?.abrir() },
        h('span', { class: 'v36a-astro-figura' }, orbe), h('span', { class: 'v36a-astro-nome' }, 'Prumo Orchestrator'), h('span', { class: 'v36a-astro-sub' }, tr('Assistente local no Prumo')),
        h('span', { class: 'v36a-astro-estado' }, h('i', { class: 'ok' }), h('span', {}, tr('Local, com IA quando conectada'))));
      el.append(h('div', { class: 'v36a-constelacao', role: 'group', 'aria-label': tr('Agentes') }, orq), h('div', { class: 'v36a-sem' }, note(motivo)),
        h('div', { class: 'v36a-acoes' }, button(tr('Escolher projeto'), () => void mostrar('projetos'), { id: 'v36-agentes-projetos' }), button(tr('Abrir Conexões'), () => void abrirPainelDeConexoes(estado.espaco), { id: 'v36-agentes-conexoes' }),
          tentar ? button(tr('Tentar novamente'), () => void mostrar('agentes'), { id: 'v36-agentes-recarregar' }) : null));
    }
    const e = estado.espaco; if (!e) {
      disponivel(tr('Selecione um projeto para consultar as especializações e configurar permissões. Claude Code, Codex, Qase e Jira se conectam em Projetos.'));
      // Sem projeto selecionado (ou apenas pasta vinculada): permite ver requisitos de instalação e diagnóstico do MCP.
      const legacy = h('div'); await mostrarConfiguracaoMcp(legacy, { consultarSemProjeto: !estado.root }); legacy.querySelector('h1')?.remove(); el.append(legacy);
      return;
    }
    const s = await chamar(() => api.agentesEstado(e.id)); if (!s) { disponivel(tr('Não foi possível ler os agentes deste projeto agora. O Orchestrator local segue disponível; tente de novo em instantes.'), true); return; }
    let drafts;
    try { drafts = await carregarPessoais(e.id); }
    catch { disponivel(tr('Não foi possível consultar os agentes pessoais deste projeto. Nenhum agente foi alterado.'), true); return; }
    let activeTab = 'agents', painelVivo = null, barraUnica = null;
    /**
     * Barra única de "Salvar alterações" da tela inteira de Agentes: cada seção (Especializações,
     * Permissões dos agentes — esta dentro de cada agente) se registra com seu próprio
     * suja()/salvar()/descartar(); a barra soma todas, fica fixa na tela enquanto houver
     * pendência e vira o bloqueio de saída (window.PrumoGuardaDeSaida).
     */
    function criarBarraDeAlteracoes() {
      const secoes = new Map();
      const texto = h('span', { class: 'v36a-barra-salvar-texto' });
      const btnDescartar = h('button', { type: 'button', class: 'ia-mcp-secundario', onclick: () => void descartarTudo() }, tr('Descartar'));
      const btnSalvar = h('button', { type: 'button', class: 'v36a-primario', onclick: () => void salvarTudo() }, tr('Salvar alterações'));
      const barraEl = h('div', { class: 'v36a-barra-salvar', hidden: true, role: 'region', 'aria-label': tr('Alterações pendentes') },
        texto, h('div', { class: 'v36a-barra-salvar-acoes' }, btnDescartar, btnSalvar));
      const sujas = () => [...secoes.values()].filter(x => x.suja());
      function confirmarSaida() {
        return new Promise(resolve => {
          DS.modal(tr('Alterações não salvas'), [
            h('p', {}, tr('Esta tela tem alterações que ainda não foram salvas. Sair e descartar?')),
            DS.rodape(
              DS.acao(tr('Continuar editando'), () => { DS.fecharModal(); resolve(false); }, {}),
              DS.acao(tr('Sair e descartar'), () => { DS.fecharModal(); for (const x of sujas()) x.descartar?.(); atualizar(); resolve(true); }, { primaria: true }))
          ], { tamanho: 'sm' });
        });
      }
      function atualizar() {
        const lista = sujas();
        barraEl.hidden = !lista.length;
        texto.textContent = lista.length === 1 ? tr('{secao} tem alterações não salvas.', { secao: lista[0].titulo }) : tr('{n} áreas têm alterações não salvas.', { n: lista.length });
        window.PrumoGuardaDeSaida = lista.length ? confirmarSaida : null;
      }
      async function salvarTudo() {
        btnSalvar.disabled = true; btnDescartar.disabled = true;
        try {
          for (const x of sujas()) { const ok = await x.salvar(); if (!ok) { avisar(tr('Não foi possível salvar: {secao}.', { secao: x.titulo }), true); return; } }
          avisar(tr('Alterações salvas.'));
        } finally { btnSalvar.disabled = false; btnDescartar.disabled = false; atualizar(); }
      }
      async function descartarTudo() { for (const x of sujas()) x.descartar?.(); atualizar(); }
      return {
        elemento: barraEl,
        aoMudar: atualizar,
        registrar(id, def) { secoes.set(id, def); atualizar(); },
        limpar() { secoes.clear(); if (window.PrumoGuardaDeSaida === confirmarSaida) window.PrumoGuardaDeSaida = null; barraEl.remove(); }
      };
    }
    // Cada abertura do cérebro espera consultas; o número evita que uma resposta atrasada substitua a tela atual.
    let brainPedido = 0;
    const body = h('div', { id: 'v36-agents-body', class: 'v36a-corpo' });
    const tabs = h('div', { class: 'v36a-abas', role: 'group', 'aria-label': tr('Áreas de agentes') },
      h('button', { type: 'button', class: 'v36a-aba', 'data-agent-tab': 'agents', 'aria-pressed': 'true', onclick: () => showTab('agents') }, tr('Agentes')),
      h('button', { type: 'button', class: 'v36a-aba', 'data-agent-tab': 'policies', 'aria-pressed': 'false', onclick: () => showTab('policies') }, tr('IA')),
      h('button', { type: 'button', class: 'v36a-aba', 'data-agent-tab': 'activity', 'aria-pressed': 'false', onclick: () => showTab('activity') }, tr('Painel de atividades')));
    el.append(tabs, body);
    // Criada sob demanda, uma única vez por abertura da tela: sobrevive à troca de aba (o rascunho de
    // quem edita Especializações ou Permissões não pode sumir só porque a pessoa foi olhar outro agente).
    function barra() {
      if (!barraUnica) { barraUnica = criarBarraDeAlteracoes(); (body.parentElement || el).append(barraUnica.elemento); }
      return barraUnica;
    }
    const habilitada = (id) => s.configuracao.especializacoes.includes(id);
    const desligadaPelaAdmin = (id) => (s.desligadosPelaAdministracao || []).includes(id);
    /** Ligada para este agente nesta conta: a escolha da pessoa ou o padrão dele. Ação reservada à pessoa não se liga nem desliga. */
    /** Agente do Prumo: Admin. Agente pessoal: o dono, se o papel dele permite usar. */
    function podeEditarCerebro(x) { return x.preview ? x.meu !== false && !window.PrumoConta?.soVer?.('agentes') : window.PrumoConta?.pode?.('administracao') !== false; }
    /** Ensinar grava na própria conta (privado): qualquer conta autenticada que usa Agentes, não só Admin. Só VER não ensina. */
    function podeEnsinar(x) { const usa = window.PrumoConta?.pode?.('agentes') !== false && !window.PrumoConta?.soVer?.('agentes'); return x.preview ? x.meu !== false && usa : usa; }
    function ligadaNoAgente(x, c) {
      if (!c.editavel.length) return !!x.capacidades?.includes(c.id);
      const escolha = s.preferencias?.[x.id]?.permissoes?.[c.id];
      return typeof escolha === 'boolean' ? escolha : !!(x.permissoesPadrao || x.capacidades)?.includes(c.id);
    }
    const capsDe = (x) => s.matriz.filter(c => ligadaNoAgente(x, c));
    const rotuloDaEspecializacao = (id) => s.especializacoes.find(a => a.id === id)?.rotulo || id;
    function showTab(tab, ia = null) {
      if (window.PrumoGuardaDeSaida) {
        const sair = window.PrumoGuardaDeSaida;
        void sair().then(pode => { if (pode) showTab(tab, ia); });
        return;
      }
      activeTab = tab;
      if (tab !== 'activity') painelVivo?.parar();
      tabs.querySelectorAll('[data-agent-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.agentTab === tab)));
      if (tab === 'agents') void list();
      else if (tab === 'policies') policies(ia);
      else void activity();
    }
    function list() {
      brainPedido++;
      window.PrumoAgenteEmFoco = null;
      definirDetalheDaTrilha();
      const search = h('input', { type: 'search', 'aria-label': tr('Buscar agente'), placeholder: tr('Localizar agente'), oninput: render, autocomplete: 'off' });
      const lista = h('div', { class: 'v36a-constelacao', id: 'v36-agent-list', role: 'group', 'aria-label': tr('Agentes do projeto') }); const conta = h('span', { class: 'v36a-conta' });
      const somenteLeitura = !!window.PrumoConta?.soVer?.('agentes');
      const novo = h('button', { type: 'button', class: 'v36a-primario', id: 'v36-agent-new', disabled: somenteLeitura, title: somenteLeitura ? tr('Seu papel permite só consultar os agentes.') : '', onclick: () => detail({ version: 1, id: 'pessoal-' + crypto.randomUUID(), nome: '', descricao: '', objetivo: '', instrucoes: '', ferramenta: 'projeto', palavras: [], publico: false, meu: true, preview: true, index: drafts.length + s.especializacoes.length }, true) }, '+ ', tr('Novo agente pessoal'));
      const orbe = h('span', { class: 'v36a-orbe' }, h('img', { src: asset('robo-original.png'), alt: '' })); PrumoOrbitas.anexar(orbe);
      const orq = h('button', { type: 'button', class: 'v36a-astro v36a-astro-orq', id: 'v36-orquestrador-sempre', 'aria-label': tr('Abrir o cérebro do Prumo Orchestrator'), title: tr('Ver o conhecimento de todos os agentes'), onclick: () => void brainDoOrquestrador() },
        h('span', { class: 'v36a-astro-figura' }, orbe),
        h('span', { class: 'v36a-astro-nome' }, 'Prumo Orchestrator'), h('span', { class: 'v36a-astro-sub' }, tr('Cérebro com o conhecimento de todos os agentes')),
        h('span', { class: 'v36a-astro-estado' }, h('i', { class: 'ok' }), h('span', {}, tr('Local, com IA quando conectada'))));
      let clientes = [];
      // Só as IAs instaladas ou já ligadas ao Prumo aparecem entre os agentes; as outras ficam em IA e regras.
      if (estado.root) void chamar(() => api.conexoes(estado.root)).then((r) => { if (!r || !lista.isConnected) return; clientes = r.filter((c) => c.installed || c.state !== 'NAO_CONFIGURADO'); render(); });
      function astroCliente(c) {
        const nome = IAS_DO_MCP[c.client]?.nome || c.client;
        const usado = c.lastObserved ? tr('Última chamada: {quando}', { quando: hora(c.lastObserved.at) }) : tr('Nenhuma chamada observada');
        return h('button', { type: 'button', class: 'v36a-astro v36a-astro-cliente', 'data-cliente': c.client, 'aria-label': tr('Cliente MCP {nome}', { nome }), onclick: () => { showTab('policies', c.client); } },
          h('span', { class: 'v36a-astro-figura' }, iconeDaIa(c.client)), h('span', { class: 'v36a-astro-nome' }, nome), h('span', { class: 'v36a-astro-sub' }, tr('Somente neste computador')),
          h('span', { class: 'v36a-astro-estado' }, h('i', { class: c.state === 'UTILIZADO' || c.state === 'VALIDADO' ? 'ok' : c.state === 'ERRO' ? 'erro' : 'off' }), h('span', {}, selo(c.state))), h('span', { class: 'v36a-astro-sub' }, usado));
      }
      function render() {
        const q = search.value.trim().toLowerCase();
        const items = [...s.especializacoes.map((x, i) => ({ ...x, nome: s.preferencias?.[x.id]?.apelido || x.rotulo, index: Number.isInteger(x.robo) ? x.robo : i })), ...drafts.map((x, i) => ({ ...x, index: i + s.especializacoes.length, preview: true }))].filter(x => (x.nome + ' ' + (x.skill || '')).toLowerCase().includes(q));
        conta.textContent = String(items.length);
        lista.replaceChildren(...(!q || 'prumo orchestrator'.includes(q) ? [orq] : []), ...clientes.filter(c => !q || c.client.includes(q)).map(astroCliente), ...items.map((x, k) => {
          const ligado = x.preview ? null : habilitada(x.id); const caps = x.preview ? [] : capsDe(x);
          const astro = h('button', { type: 'button', class: 'v36a-astro', 'data-agent': x.id, title: tr('Configurar agente'), onclick: () => detail(x) });
          astro.style.setProperty('--face-color', corDaFace(x)); astro.style.setProperty('--atraso', (-k * 1.3) + 's');
          astro.append(figuraRobo(h('span', { class: 'v36a-astro-figura' }), x, 'lista', astro),
            h('span', { class: 'v36a-astro-nome', 'data-i18n-ignore': '' }, x.nome), h('span', { class: 'v36a-astro-sub' }, x.preview ? visibilidade(x) : ([x.profissao, x.especialidade].filter(Boolean).map(parte => tr(parte)).join(' — ') || x.skill)),
            h('span', { class: 'v36a-astro-estado' }, h('i', { class: x.preview ? '' : ligado && !s.preferencias?.[x.id]?.desligado ? 'ok' : 'off' }), h('span', {}, x.preview ? tr(x.meu === false ? 'Compartilhado · somente leitura' : 'Consulta local disponível') : s.preferencias?.[x.id]?.desligado ? tr('Desligada por mim') : ligado ? tr('Habilitada no projeto') : desligadaPelaAdmin(x.id) ? tr('Desligada pela Administração') : tr('Desabilitada no projeto')),
              x.preview ? null : h('span', { class: 'v36a-astro-caps' }, ' · ', tr('{n} capacidades', { n: caps.length }))));
          return astro; }));
        if (!lista.children.length) lista.append(h('div', { class: 'v36a-vazio' }, tr('Nenhum agente para esta busca.')));
      }
      // Caminho rápido para ligar/desligar um agente no projeto, sem abrir cada um. Mudar a permissão
      // de UM agente (o que ele pode fazer) continua só na ficha dele — veja abaDePermissoes() em detail(x).
      const doProjeto = h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-agentes-ativar-desativar', title: tr('Ligar ou desligar agentes neste projeto, sem abrir cada um'), onclick: () => {
        DS.modal(tr('Ativar e desativar agentes'), [painelRegrasDoProjeto()], { tamanho: 'lg' });
      } }, tr('Ativar e desativar agentes'));
      body.replaceChildren(
        h('div', { class: 'v36a-topo' }, h('div', {}, h('h2', { class: 'v36a-titulo' }, tr('Agentes'), ' ', conta, DS.info(['Especializações oficiais e agentes pessoais com consultas locais verificáveis.', 'Os agentes oficiais respeitam as políticas do projeto. Os pessoais consultam dados locais somente quando acionados; os robôs são apenas a identidade visual.'], { id: 'v36a-sobre' }))),
          h('div', { class: 'v36a-acoes' }, h('label', { class: 'v36a-busca' }, iconeBusca(), search), doProjeto, window.PrumoBotaoDeContextos?.(), novo)),
        lista);
      render();
    }
    // A aba IA só conecta a IA da pessoa (chave de API ou MCP). Regras e permissões são sobre
    // agentes, não sobre a IA: moraram aqui antes, agora ficam na aba Agentes (botões no topo da lista).
    // Sem título próprio: "Escolha uma IA", dentro de mostrarConfiguracaoMcp, já é o único título da página.
    function policies(ia = null) {
      brainPedido++;
      definirDetalheDaTrilha();
      const secConectar = h('section', { class: 'v36a-politicas-secao', id: 'v36-secao-conectar' });
      body.replaceChildren(h('div', { class: 'v36a-politicas', id: 'v36-agent-policies' }, secConectar));
      void mostrarConfiguracaoMcp(secConectar, { ia }).then(() => secConectar.querySelector('h1')?.remove());
      if (ia) secConectar.scrollIntoView?.({ behavior: reduzido() ? 'auto' : 'smooth', block: 'start' });
    }
    /** A conversa seleciona um agente real do elenco, sem criar outra página nem trocar o robô. */
    function conversarComAgente(id, pergunta = '') {
      window.PrumoAgenteEmFoco = id; flutuante?.abrir();
      const seletor = document.querySelector('#chat-agente');
      if (seletor) { seletor.value = id; if (seletor.value !== id) seletor.value = ''; }
      const campo = document.querySelector('#chat-input');
      if (campo && pergunta) { campo.value = String(pergunta).slice(0, 2000); campo.focus(); }
    }
    /** As sondas e o ensino são ferramentas do especialista Instrutor, dentro da ficha dele. */
    function ferramentasDoInstrutor() {
      const alvos = s.especializacoes.map((x) => ({ id: x.id, nome: s.preferencias?.[x.id]?.apelido || x.rotulo }));
      return painelDoInstrutor({
        espacoId: e.id,
        agentes: alvos,
        podeEnsinar: (id) => podeEnsinar({ id }),
        abrirChat: conversarComAgente,
        aoEnsinar: (id, titulo) => registrarMudanca(id, [titulo])
      });
    }
    // Especializações habilitadas no projeto; editável pelo Admin. Entra na barra única de salvar.
    // As permissões por capacidade (Permitido/Bloqueado/Exige autorização) ficam na ficha de cada
    // agente, aba "Permissões" — veja gradeDePermissoesDoProjeto().
    function legacyPolicies(barra) {
      const esp = new Set(s.configuracao.especializacoes);
      const podeAdministrar = !!window.PrumoConta?.pode?.('administracao');
      const contagem = h('span', { class: 'v36a-politicas-contagem', role: 'status', 'aria-live': 'polite' });
      const estaSuja = () => JSON.stringify([...esp].sort((a, b) => String(a).localeCompare(String(b)))) !== JSON.stringify([...s.configuracao.especializacoes].sort((a, b) => String(a).localeCompare(String(b))));
      function dirty() {
        contagem.textContent = tr('{n} de {total} habilitadas', { n: esp.size, total: s.especializacoes.length });
        barra.aoMudar();
      }
      async function salvarEspecializacoes() {
        const r = await chamar(() => api.agentesSalvar(e.id, [...esp], s.configuracao.politicas));
        if (!r || r.canceled) return false;
        s.configuracao = { ...s.configuracao, especializacoes: [...esp] };
        agentesAtualizados();
        return true;
      }
      function descartarEspecializacoes() {
        esp.clear(); for (const id of s.configuracao.especializacoes) esp.add(id);
        selecionadas.querySelectorAll('[data-esp]').forEach(i => { i.checked = esp.has(i.dataset.esp); });
        dirty();
      }
      if (podeAdministrar) barra.registrar('especializacoes', { titulo: tr('Ativar e desativar agentes'), suja: estaSuja, salvar: salvarEspecializacoes, descartar: descartarEspecializacoes });
      // Mesma ordem e mesmos nomes da lista de Agentes (apelido da pessoa, senão o rótulo oficial).
      const selecionadas = h('fieldset', { class: 'v36a-politicas-especializacoes' },
        h('div', { id: 'ag-especializacoes', class: 'v36a-esps' }, s.especializacoes.map(x => h('label', { class: 'v36a-check' }, h('input', { type: 'checkbox', 'data-esp': x.id, checked: esp.has(x.id), disabled: !podeAdministrar, onchange: ev => { ev.target.checked ? esp.add(x.id) : esp.delete(x.id); dirty(); } }), h('span', { 'data-i18n-ignore': '' }, s.preferencias?.[x.id]?.apelido || x.rotulo)))),
        contagem);
      dirty();
      return h('div', { class: 'v36a-politicas-regras', 'aria-label': tr('Ativar e desativar agentes') },
        h('div', { class: 'v36a-politicas-conteudo' },
          selecionadas));
    }
    // Permissões: uma linha por capacidade, agrupada pelo que ela é (ler, propor, executar, serviço, humana).
    // O que cada uma faz fica visível (explicacao); o motivo do estado continua sob demanda. O chip acompanha a escolha na hora.
    const nomesDePermissao = { PERMITIDO: 'Permitido', BLOQUEADO: 'Bloqueado', EXIGE_AUTORIZACAO: 'Exige autorização', SOMENTE_PESSOA: 'Somente pessoa' };
    const tons = { PERMITIDO: 'ok', EXIGE_AUTORIZACAO: 'aviso', BLOQUEADO: 'falha', SOMENTE_PESSOA: 'info' };
    const gruposDePermissao = { leitura: 'Ler do Prumo', proposta: 'Propor rascunho', execucao: 'Executar', servico: 'Serviços externos', pessoa: 'Só você na janela' };
    function policyTable(pol, change, caps, somenteLeitura = false) {
      const linha = (c) => {
        const atual = pol[c.id] ?? c.editavel[0];
        const efetivo = c.editavel.length ? atual : c.estado;
        const diferente = c.editavel.length && c.estado !== atual;
        return h('li', { class: 'v36a-cap', 'data-cap': c.id, 'data-estado': efetivo },
          h('div', { class: 'v36a-cap-info' },
            h('strong', {}, tr(c.rotulo)),
            DS.info([tr(c.explicacao || ''), tr(c.motivo)], { rotulo: tr('Sobre esta permissão') }),
            h('small', { class: 'ds-sub v36a-cap-o_que' }, tr(c.explicacao || '')),
            c.id === 'executar_testes' ? h('small', { class: 'ds-sub v36a-cap-alerta' }, tr('Cada execução exige autorização humana.')) : null),
          h('div', { class: 'v36a-cap-controle' },
            diferente ? h('small', { class: 'ds-sub v36a-cap-estado' }, tr('No projeto hoje: ') + tr(nomesDePermissao[c.estado] || c.estado)) : null,
            c.editavel.length
              ? h('select', { disabled: somenteLeitura, 'data-pol': c.id, 'data-estado': atual, 'aria-label': tr('Permissão: ') + tr(c.rotulo), onchange: ev => {
                  pol[c.id] = ev.target.value; ev.target.setAttribute?.('data-estado', ev.target.value);
                  change(); } },
                    c.editavel.map(v => h('option', { value: v, selected: atual === v }, tr(nomesDePermissao[v] || v))))
              : DS.chip(tr(nomesDePermissao[efetivo] || efetivo), tons[efetivo] || '')));
      };
      const itens = s.matriz.filter(c => !caps || caps.includes(c.id));
      const blocos = Object.keys(gruposDePermissao).map(g => [g, itens.filter(c => (c.grupo || 'leitura') === g)]).filter(([, l]) => l.length);
      return h('div', { class: 'v36a-matriz-grupos', id: caps ? null : 'ag-matriz' },
        ...blocos.map(([g, lista]) => h('section', { class: 'v36a-cap-grupo', 'data-grupo': g, 'aria-label': tr(gruposDePermissao[g]) },
          h('h4', {}, tr(gruposDePermissao[g])),
          h('ul', { class: 'ds-lista v36a-matriz', 'aria-label': tr(gruposDePermissao[g]) }, lista.map(linha)))));
    }
    // Grade de permissões do projeto (Admin edita; os demais só leem): estado único e persistente
    // enquanto a tela está aberta. Hoje só é alcançada de dentro da ficha de um agente (aba
    // "Permissões"); é a mesma política para todos, só repetida ali por falta de atalho central.
    let estadoPermissoesAdmin = null;
    function gradeDePermissoesDoProjeto() {
      if (!estadoPermissoesAdmin) {
        const pol = { ...s.configuracao.politicas };
        const podeAdministrar = !!window.PrumoConta?.pode?.('administracao');
        const editaveis = s.matriz.filter(c => c.editavel.length).map(c => c.id);
        const corpo = h('div', {});
        function redesenhar() { corpo.replaceChildren(policyTable(pol, () => barra().aoMudar(), editaveis, !podeAdministrar)); }
        async function salvar() {
          const r = await chamar(() => api.agentesSalvar(e.id, s.configuracao.especializacoes, pol));
          if (!r || r.canceled) return false;
          s.configuracao = { ...s.configuracao, politicas: pol };
          agentesAtualizados();
          return true;
        }
        function descartar() { for (const k of Object.keys(pol)) delete pol[k]; Object.assign(pol, s.configuracao.politicas); redesenhar(); }
        const estaSuja = () => JSON.stringify(pol) !== JSON.stringify(s.configuracao.politicas);
        if (podeAdministrar) barra().registrar('permissoes', { titulo: tr('Permissões dos agentes'), suja: estaSuja, salvar, descartar });
        redesenhar();
        estadoPermissoesAdmin = corpo;
      }
      return h('section', { class: 'v36a-politicas-grupo v36a-permissoes-admin', 'aria-label': tr('Permissões dos agentes') },
        h('div', { class: 'v36a-politicas-grupo-cab' }, h('h3', {}, tr('Permissões dos agentes')), h('p', {}, tr('O que as IAs podem fazer neste projeto.'))),
        estadoPermissoesAdmin);
    }
    // Painel aberto em modal a partir da lista de Agentes: montado uma única vez (como a grade acima)
    // para que fechar e reabrir o modal nunca perca um rascunho ainda não salvo. Só ligar/desligar;
    // permissão de UM agente fica na ficha dele (gradeDePermissoesDoProjeto, chamada em abaDePermissoes).
    let painelRegrasDoProjetoEl = null;
    function painelRegrasDoProjeto() { return painelRegrasDoProjetoEl ||= legacyPolicies(barra()); }
    const secao = (titulo, texto, ...campos) => h('section', { class: 'v36a-form-secao', 'aria-label': tr(titulo) + '. ' + tr(texto) }, h('div', { class: 'v36a-form-rotulo' }, h('h3', { title: tr(texto) }, tr(titulo))), h('div', { class: 'v36a-campos' }, ...campos));
    // Skills do agente (banco skills.db): só trechos APROVADOS vão para a IA externa; importado ou sugerido por IA espera a pessoa.
    function secaoSkills(x) {
      const lista = h('div', { class: 'v36a-skills', id: 'v36-skills-lista', 'aria-live': 'polite' }, note(tr('Carregando trechos da Skill…')));
      const titulo = h('input', { id: 'v36-skill-titulo', maxlength: 120, placeholder: tr('Ex.: Padrão de contrato da equipe') });
      const texto = h('textarea', { id: 'v36-skill-texto', rows: 4, maxlength: 4000, placeholder: tr('Instrução que a equipe quer que este agente siga') });
      const fonte = h('input', { id: 'v36-skill-fonte', maxlength: 300, placeholder: tr('Endereço do repositório de origem (opcional)') });
      const origemDe = (t) => t.origem === 'IMPORTADO' ? tr('Importado de {f} · {l}', { f: t.fonte, l: t.licenca }) : t.origem === 'IA' ? tr('Sugerido por IA') : t.origem === 'PESSOA' ? tr('Da equipe') : tr('Prumo');
      function item(t) {
        const acoes = [['APROVADO', 'Aprovar'], ['DESCARTADO', 'Descartar']].filter(([st]) => st !== t.estado)
          .map(([st, rot]) => button(tr(rot), async () => { if (await chamar(() => api.skillsDecidir(t.id, st))) void carregar(); }, { 'data-skill-acao': st }));
        return h('article', { class: 'v36a-skill', 'data-skill': t.id }, h('strong', {}, t.titulo), h('small', {}, origemDe(t) + ' · ' + tr(t.estado)),
          h('p', {}, t.texto.length > 280 ? t.texto.slice(0, 280) + '…' : t.texto), h('div', { class: 'v36a-skill-acoes' }, ...acoes));
      }
      async function carregar() {
        const trechos = await chamar(() => api.skillsListar({ especializacao: x.id })); if (!trechos) return;
        const conta = (st) => trechos.filter((t) => t.estado === st).length;
        const rascunhos = trechos.filter((t) => t.estado === 'RASCUNHO'), daEquipe = trechos.filter((t) => t.origem !== 'PRUMO' && t.estado === 'APROVADO');
        lista.replaceChildren(h('p', { class: 'v36a-skills-resumo', id: 'v36-skills-resumo' }, tr('{a} aprovados · {r} rascunhos · {d} descartados', { a: conta('APROVADO'), r: conta('RASCUNHO'), d: conta('DESCARTADO') })),
          ...(rascunhos.length ? [h('h4', {}, tr('Aguardando sua decisão')), ...rascunhos.map(item)] : []),
          ...(daEquipe.length ? [h('h4', {}, tr('Da equipe e importados')), ...daEquipe.map(item)] : []));
      }
      const acrescentar = button(tr('Acrescentar trecho'), async () => {
        if (titulo.value.trim().length < 2 || texto.value.trim().length < 2) { avisar(tr('Preencha título e texto do trecho.'), true); return; }
        const r = await chamar(() => api.skillsCriar({ especializacao: x.id, titulo: titulo.value, texto: texto.value })); if (!r) return;
        avisar(r.duplicado ? tr('Esse trecho já existia.') : tr('Trecho acrescentado e aprovado: vale só para você, em todos os seus projetos.')); titulo.value = ''; texto.value = ''; void carregar();
      }, { id: 'v36-skill-acrescentar' });
      const importar = button(tr('Importar pasta de Skill…'), async () => {
        const r = await chamar(() => api.skillsImportar(x.id, fonte.value.trim() || undefined)); if (!r || r.canceled) return;
        avisar(tr('{n} trecho(s) importado(s) como rascunho ({l}). Aprove cada um antes de ir para a IA.', { n: r.importados, l: r.licenca })); void carregar();
      }, { id: 'v36-skill-importar' });
      void carregar();
      const avisoGlobal = h('p', { class: 'v36a-aviso-global', id: 'v36-skills-escopo', role: 'note' }, h('strong', {}, tr('Só você, em todos os seus projetos.')), h('span', {}, tr('O que você acrescenta aqui fica na memória deste agente na sua conta e é usado em qualquer projeto seu; outras pessoas não veem. Para algo só deste projeto, use Agentes › Contextos.')));
      return secao('Skills', 'Só os trechos aprovados vão para a IA externa, escolhidos pela pergunta (até 8 KB). A importação aceita apenas licença aberta e entra como rascunho.',
        avisoGlobal, lista, field(tr('Título do trecho'), titulo), field(tr('Texto'), texto), h('div', { class: 'v36a-skill-acoes' }, acrescentar),
        field(tr('Origem da pasta importada'), fonte), h('div', { class: 'v36a-skill-acoes' }, importar));
    }
    // Ficha do agente em abas. Agente do Prumo: Aparência, Permissões e Skills (esta só edita quem administra). Agente da pessoa: Configuração, Aparência e Permissões.
    // O que ele sabe (escrever, importar, testar) fica no Cérebro; o que vale para todos, em IA e regras.
    function detail(x, isNew = false) {
      brainPedido++;
      definirDetalheDaTrilha([[x.nome || tr('Novo agente')]]);
      const alheio = x.preview && x.meu === false;
      const semEdicao = alheio || (x.preview && !!window.PrumoConta?.soVer?.('agentes'));
      const pref = s.preferencias?.[x.id] || { apelido: '', orientacao: '', desligado: false };
      const apelido = h('input', { id: 'v36-agent-apelido', maxlength: 80, value: pref.apelido || '', 'aria-label': tr('Apelido (opcional)'), placeholder: tr('Apelido (opcional)') });
      // Só vale para quem desligou: não tira o agente de ninguém, não é decisão da Administração.
      const desligadoPorMim = h('input', { type: 'checkbox', id: 'v36-agent-desligado-por-mim', checked: !!pref.desligado, onchange: () => sync() });
      const permissoes = { ...(pref.permissoes || {}) };
      const permissoesOrdenadas = () => JSON.stringify(Object.keys(permissoes).sort((a, b) => a.localeCompare(b)).map((k) => [k, permissoes[k]]));
      // Regra pessoal só deste agente, só na sua conta. Uma regra geral para todos foi removida: é o que Contextos já faz.
      const orientacao = h('textarea', { id: 'v36-agent-orientacao', rows: 3, maxlength: 1000, readonly: semEdicao, placeholder: tr('Ex.: priorize os riscos de negócio.'), oninput: () => sync() }, pref.orientacao || '');
      const ajusteOriginal = JSON.stringify({ apelido: pref.apelido || '', orientacao: pref.orientacao || '', desligado: !!pref.desligado, permissoes: permissoesOrdenadas() });
      // Em janela estreita o robô grande fica acima do formulário e some ao rolar: esta prévia (só visível nesse caso) mantém o resultado à vista.
      const previaDaAparencia = h('div', { class: 'v36a-aparencia-previa', 'aria-hidden': 'true' });
      // Agente público de outra pessoa mostra a aparência que ela escolheu, sem campo para mudar.
      const aparencia = alheio ? null : campoDeAparencia({ inicial: aparenciaDe(x), temasDaConta: temasDaConta(), somenteLeitura: semEdicao, previa: previaDaAparencia,
        aoMudar: (ap) => { void PrumoRobos.aplicar(retrato, visualDe(ap)); void PrumoRobos.aplicar(previaDaAparencia, visualDe(ap)); perfil.style.setProperty('--face-color', corDaFace(x, ap)); calendario.checked = aparencia.temas() !== 'desligado'; sync(); },
        aoMudarTemasDaConta: async (valor) => {
          const todos = s.preferencias?.todos || { apelido: '', orientacao: '' };
          s.preferencias = { ...s.preferencias, todos: { ...todos, aparencia: valor === 'desligado' ? { temas: 'desligado' } : {} } };
          if (await chamar(() => api.agentePreferenciasSalvar('todos', { apelido: todos.apelido || '', orientacao: todos.orientacao || '', aparencia: valor === 'desligado' ? { temas: 'desligado' } : {} }))) { agentesAtualizados(); avisar(valor === 'desligado' ? tr('Temas por data desligados nos seus agentes.') : tr('Temas por data ligados nos seus agentes.')); }
        } });
      // Marcado: nas datas comemorativas o agente veste a roupa da data sozinho e depois volta ao normal.
      const calendario = h('input', { type: 'checkbox', id: 'v36-agent-calendario', disabled: semEdicao, checked: AparenciaDosRobos.normalizar(aparenciaDe(x)).temas !== 'desligado', onchange: (ev) => aparencia?.definirTemas(ev.target.checked ? 'data' : 'desligado') });
      const botaoCalendario = h('label', { class: 'v36a-interruptor v36a-calendario' }, calendario, h('span', { class: 'v36a-trilho', 'aria-hidden': 'true' }), h('span', {}, tr('Roupa pelo calendário')), DS.info('Nas datas comemorativas do ano o agente veste uma roupa da data e depois volta ao normal.'));
      const aparenciaOriginal = JSON.stringify(AparenciaDosRobos.compactar(aparenciaDe(x)));
      const aparenciaAlterada = () => !!aparencia && JSON.stringify(aparencia.valor()) !== aparenciaOriginal;
      const ajusteAlterado = () => aparenciaAlterada() || JSON.stringify({ apelido: apelido.value.trim(), orientacao: orientacao.value.trim(), desligado: desligadoPorMim.checked, permissoes: permissoesOrdenadas() }) !== ajusteOriginal;
      const name = h('input', { id: 'v36-agent-name', value: x.nome, maxlength: 100, readonly: semEdicao, placeholder: tr('Ex.: Agente de regressão') });
      const publico = h('input', { type: 'checkbox', id: 'v36-agent-publico', checked: !!x.publico, disabled: semEdicao, onchange: () => sync() });
      const fontesDisponiveis = [['projeto', 'Resumo do projeto'], ['agenda', 'Agenda de rotinas do Prumo'], ['execucoes', 'Runs de teste locais'], ['tickets', 'Propostas locais'], ['integracoes', 'Integrações ligadas ao projeto'], ['conhecimento', 'Conhecimento aprovado do projeto']];
      const fontes = new Set(x.ferramentas || [x.ferramenta || 'projeto']);
      const fontesOrdenadas = () => fontesDisponiveis.map(([id]) => id).filter((id) => fontes.has(id));
      const fontesOriginais = JSON.stringify(fontesOrdenadas());
      const desc = h('textarea', { id: 'v36-agent-description', rows: 2, maxlength: 4000, readonly: semEdicao, placeholder: tr('Quando o Prumo deve sugerir este agente') }, x.descricao || '');
      const goal = h('textarea', { id: 'v36-agent-goal', rows: 3, maxlength: 4000, readonly: semEdicao, placeholder: tr('Ex.: revisar a cobertura de um ticket autorizado') }, x.objetivo || '');
      const instructions = h('textarea', { id: 'v36-agent-instructions', rows: 6, maxlength: 4000, readonly: semEdicao, placeholder: tr('Responsabilidades, regras de decisão, restrições e formato esperado') }, x.instrucoes || '');
      const palavrasCampo = h('input', { id: 'v36-agent-palavras', value: (x.palavras || []).join(', '), maxlength: 600, readonly: semEdicao, placeholder: tr('Ex.: rotinas, agenda diaria, smoke'), 'aria-describedby': 'v36-agent-palavras-ajuda' });
      const apelidoPrevia = h('span', { id: 'v36-agent-palavras-ajuda', 'data-i18n-ignore': '' });
      const mostrarApelido = () => { const a = apelidoDoAgente(name.value); apelidoPrevia.textContent = a ? tr('No chat: @{apelido}', { apelido: a }) : ''; };
      mostrarApelido(); name.addEventListener('input', mostrarApelido);
      // novalidate: campo obrigatório em aba escondida travaria o envio sem aviso; quem confere é validateDraft, que volta para a aba certa.
      const form = h('form', { class: 'v36-agent-form v36a-form', id: 'v36-agent-form', novalidate: true });
      const cancel = h('button', { type: 'button', id: 'v36-agent-cancel', 'aria-label': tr('Descartar alterações'), title: tr('Descartar alterações'), disabled: true, onclick: () => reset() }, '×');
      const save = h('button', { type: 'submit', form: 'v36-agent-form', id: 'v36-agent-save', 'aria-label': tr('Confirmar alterações'), title: tr('Confirmar alterações'), disabled: true }, '✓');
      const read = () => ({ version: 1, id: x.id, nome: name.value, descricao: desc.value, objetivo: goal.value, instrucoes: instructions.value, ferramenta: fontesOrdenadas()[0] || 'projeto', palavras: palavrasDoTexto(palavrasCampo.value) });
      const baseline = JSON.stringify(read());
      function changed() { return x.preview ? !semEdicao && (JSON.stringify(read()) !== baseline || publico.checked !== !!x.publico || aparenciaAlterada() || JSON.stringify(fontesOrdenadas()) !== fontesOriginais) : ajusteAlterado(); }
      function sync() { cancel.disabled = save.disabled = !changed(); rodape.classList.toggle('alterado', changed()); }
      function reset() { if (!x.preview) { detail(x); return; } name.value = x.nome; desc.value = x.descricao || ''; goal.value = x.objetivo || ''; instructions.value = x.instrucoes || ''; fontes.clear(); (x.ferramentas || [x.ferramenta || 'projeto']).forEach((f) => fontes.add(f)); desenharFontes(); palavrasCampo.value = (x.palavras || []).join(', '); mostrarApelido(); publico.checked = !!x.publico; aparencia?.definir(aparenciaDe(x)); sync(); }
      form.addEventListener('input', sync);
      form.addEventListener('submit', async ev => { ev.preventDefault(); if (!changed()) return;
        if (x.preview) { let data; try { data = validateDraft(read()); } catch (err) { abrirAba('configuracao'); avisar(err.message, true); return; }
          const aviso = publico.checked ? tr('Público: as outras contas deste computador veem este agente, só para leitura. Só você edita.') : tr('Privado: só você vê este agente.');
          const salvar = async () => {
            const r = await chamar(() => api.agentePessoalSalvar(e.id, { id: data.id, nome: data.nome, descricao: data.descricao, objetivo: data.objetivo, instrucoes: data.instrucoes, ferramenta: data.ferramenta, ferramentas: fontesOrdenadas(), palavras: data.palavras, publico: publico.checked, aparencia: aparencia.valor() })); if (!r) return; agentesAtualizados();
            const antes = linhasInstrucao(x.instrucoes); registrarMudanca(r.id, [...(data.nome !== x.nome || data.descricao !== (x.descricao || '') ? ['Identidade'] : []), ...(data.objetivo !== (x.objetivo || '') ? ['Objetivo'] : []), ...(JSON.stringify(data.palavras) !== JSON.stringify(x.palavras || []) ? ['Vocabulário'] : []), ...(publico.checked !== !!x.publico ? ['Visibilidade'] : []), ...(aparenciaAlterada() ? ['Aparência'] : []), ...linhasInstrucao(data.instrucoes).map((l, i) => antes.includes(l) ? null : tr('Instrução {n}', { n: i + 1 })).filter(Boolean)]);
            drafts = await carregarPessoais(e.id); DS.fecharModal(); void list();
          };
          DS.modal('Salvar agente?', [note(data.nome + ' · ' + aviso), DS.rodape(button(tr('Cancelar'), () => DS.fecharModal()), button(tr('Salvar agente'), salvar, { class: 'acao primaria', id: 'v36-agent-confirmar' }))], { tamanho: 'sm', subtitulo: [DS.chip('Confirmar alterações', 'aviso')] });
        } else {
          save.disabled = cancel.disabled = true;
          const pessoal = await chamar(() => api.agentePreferenciasSalvar(x.id, { apelido: apelido.value.trim(), orientacao: orientacao.value.trim(), desligado: desligadoPorMim.checked, aparencia: aparencia.valor(), permissoes }));
          if (!pessoal) { sync(); return; } agentesAtualizados();
          avisar(tr('Agente salvo para a sua conta.')); void mostrar('agentes');
        }
      });
      const barra = h('div', { class: 'v36a-barra' }, h('div', { class: 'v36a-barra-acoes' }));
      if (x.preview && !semEdicao) { const file = h('input', { type: 'file', accept: '.json,application/json', id: 'v36-agent-import', class: 'v36-sr', onchange: async ev => { const f = ev.target.files[0]; if (!f) return; try { if (f.size > 32768) throw Error('Arquivo excede 32 KiB.'); const d = validateDraft(JSON.parse(await f.text())); name.value = d.nome; desc.value = d.descricao; goal.value = d.objetivo; instructions.value = d.instrucoes; fontes.clear(); fontes.add(d.ferramenta); desenharFontes(); palavrasCampo.value = d.palavras.join(', '); mostrarApelido(); sync(); avisar('Configuração importada. Revise e confirme antes de salvar.'); } catch (err) { avisar('Importação recusada: ' + err.message, true); } ev.target.value = ''; } });
        barra.lastChild.append(h('label', { class: 'v36a-quieto', title: tr('A importação só preenche o formulário; revise antes de salvar.') }, '↥ ', h('span', {}, tr('Importar agente JSON')), file)); }
      // A exclusão fica visível no cabeçalho da ficha, não escondida entre Importar e Exportar.
      const excluirAgente = x.preview && !semEdicao && !isNew && drafts.some((a) => a.id === x.id)
        ? h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-agent-excluir', onclick: async () => {
          const r = await chamar(() => api.agentePessoalExcluir(x.id));
          if (!r || r.canceled || !r.excluido) return;
          avisar(tr('Agente excluído.'));
          drafts = await carregarPessoais(e.id);
          void list();
        } }, tr('Excluir agente')) : null;
      if (x.preview) barra.lastChild.append(h('button', { type: 'button', class: 'v36a-quieto', onclick: () => { try { void download('prumo-agente-' + x.id + '.json', JSON.stringify(validateDraft(read()), null, 2)); } catch (err) { avisar('Exportação recusada: ' + err.message, true); } } }, tr('Exportar JSON')));
      const retrato = h('div', { class: 'v36a-retrato-robo' });
      const nomeNoRobo = h('h2', { 'data-i18n-ignore': '' }, x.nome || tr('Novo agente'));
      name.addEventListener('input', () => { nomeNoRobo.textContent = name.value.trim() || tr('Novo agente'); });
      const perfil = h('aside', { class: 'v36a-perfil' }, h('div', { class: 'v36a-perfil-retrato' }, retrato),
        h('div', { class: 'v36a-perfil-info' }, nomeNoRobo,
          h('button', { type: 'button', class: 'v36a-cerebro-btn', id: 'v36-brain-open', 'aria-label': tr('Abrir cérebro do agente'), title: tr('Abrir o Cérebro: ensinar, importar e testar este agente'), disabled: isNew, onclick: () => brain(x) }, iconeCerebro())));
      perfil.style.setProperty('--face-color', corDaFace(x)); neural(perfil, { pontos: 46 });
      /** Permissões individuais do agente oficial. A trava confere no chat do Prumo; o teto continua sendo a regra do projeto. */
      function abaDePermissoes() {
        const ligada = (c) => permissoes[c.id] ?? ligadaNoAgente({ ...x, id: '' }, c);
        const padraoDe = (c) => ligadaNoAgente({ ...x, id: '' }, c);
        const linha = (c) => {
          const noProjeto = c.estado === 'BLOQUEADO';
          const ativo = !noProjeto && ligada(c);
          return h('li', { class: 'v36a-cap v36a-cap-agente', 'data-cap-agente': c.id },
            h('div', { class: 'v36a-cap-info' },
              h('strong', {}, tr(c.rotulo)),
              DS.info([tr(c.explicacao || ''), noProjeto ? tr('Bloqueada pela regra do projeto.') : c.estado === 'EXIGE_AUTORIZACAO' ? tr('Cada ação exige autorização.') : tr('Vale somente para este agente.')], { rotulo: tr('Sobre esta permissão') })),
            h('div', { class: 'v36a-cap-controle' },
              h('select', { 'data-permissao': c.id, 'aria-label': tr('Permissão do agente: {nome}', { nome: tr(c.rotulo) }), disabled: noProjeto,
                onchange: (ev) => { const habilitada = ev.target.value === 'PERMITIDO'; if (habilitada === padraoDe(c)) delete permissoes[c.id]; else permissoes[c.id] = habilitada; sync(); } },
                h('option', { value: 'PERMITIDO', selected: ativo }, tr('Permitido')),
                h('option', { value: 'BLOQUEADO', selected: !ativo }, tr('Bloqueado')))));
        };
        const itens = s.matriz.filter((c) => c.editavel.length);
        return [
          gradeDePermissoesDoProjeto(),
          h('div', { class: 'v36a-cap v36a-cap-agente v36a-permissoes-topo' },
            h('div', { class: 'v36a-cap-info' },
              h('strong', {}, tr('Este agente para minha conta')),
              DS.info([tr('Desliga o agente apenas para você; as permissões do projeto permanecem iguais.'), 'IAs conectadas por fora seguem as permissões do projeto.', 'Ações externas ainda exigem autorização humana.'], { id: 'v36a-permissoes-sobre', rotulo: tr('Até onde vale') })),
            h('div', { class: 'v36a-cap-controle' },
              h('div', { hidden: true }, desligadoPorMim),
              h('select', { id: 'v36-agent-estado-conta', 'aria-label': tr('Estado deste agente para minha conta'),
                onchange: (ev) => { desligadoPorMim.checked = ev.target.value === 'DESLIGADO'; sync(); } },
                h('option', { value: 'ATIVO', selected: !desligadoPorMim.checked }, tr('Ativo')),
                h('option', { value: 'DESLIGADO', selected: desligadoPorMim.checked }, tr('Desligado'))))),
          ...Object.keys(gruposDePermissao).map((g) => [g, itens.filter((c) => (c.grupo || 'leitura') === g)]).filter(([, l]) => l.length).map(([g, l]) => h('section', { class: 'v36a-permissoes-grupo v36a-cap-grupo', 'aria-label': tr(gruposDePermissao[g]) }, h('h4', {}, tr(gruposDePermissao[g])), h('ul', { class: 'ds-lista v36a-permissoes-lista' }, ...l.map(linha))))
        ];
      }
      const caixaDeFontes = h('div', { class: 'v36a-permissoes-grupo', role: 'group', 'aria-label': tr('O que este agente pode ler') });
      function desenharFontes() {
        caixaDeFontes.replaceChildren(h('h4', {}, tr('O que este agente pode ler')), ...fontesDisponiveis.map(([id, rotulo]) => h('label', { class: 'v36a-interruptor v36a-permissao' },
          h('input', { type: 'checkbox', 'data-fonte': id, disabled: semEdicao, checked: fontes.has(id), onchange: (ev) => { if (ev.target.checked) fontes.add(id); else fontes.delete(id); sync(); } }), h('span', { class: 'v36a-trilho', 'aria-hidden': 'true' }), h('span', {}, tr(rotulo)))));
      }
      desenharFontes();
      const podeAdministrar = !!window.PrumoConta?.pode?.('administracao');
      const paineis = x.preview
        ? [['configuracao', 'Configuração', [
            alheio ? note(tr('Agente público de {dono}: só quem criou edita.', { dono: x.dono || tr('outra conta') })) : null,
            alheio ? null : botaoCalendario, field(tr('Nome *'), name), field(tr('Descrição'), desc), field(tr('Palavras que chamam este agente'), palavrasCampo), h('p', { class: 'v36a-dica' }, apelidoPrevia), field(tr('Objetivo *'), goal), field(tr('Instruções *'), instructions),
            ...(!isNew && !alheio && drafts.some((a) => a.id === x.id) ? blocoDeConsulta(x) : [])]],
           ...(alheio ? [] : [['aparencia', 'Aparência', [aparencia.el]],
             ['permissoes', 'Permissões', [caixaDeFontes,
               h('section', { class: 'v36a-permissoes-grupo', 'aria-label': tr('Quem vê') }, h('h4', {}, tr('Quem vê'), DS.info('Agente pessoal só lê: não escreve, não executa e não usa serviços externos.')), h('label', { class: 'v36a-interruptor v36a-permissao' }, publico, h('span', { class: 'v36a-trilho', 'aria-hidden': 'true' }), h('span', {}, tr('Público para as outras contas'))))]]])]
        : [['aparencia', 'Aparência', [h('div', { class: 'v36a-aparencia-topo' }, apelido, botaoCalendario), field(tr('Sua regra para este agente'), orientacao), aparencia.el]], ['permissoes', 'Permissões', abaDePermissoes()],
          // Escrever e importar trechos de Skill: só quem administra (como na 2.23.1); os demais veem o aviso.
          ['skills', 'Skills', [podeAdministrar ? secaoSkills(x) : note(tr('Regras oficiais e Skills: somente o Admin pode editar.'))]],
          ...(x.id === 'instrutor-dos-agentes' ? [['sondagens', 'Sondar e ensinar', [ferramentasDoInstrutor()]]] : [])];
      const abas = h('div', { class: 'v36a-ficha-abas', role: 'tablist', 'aria-label': tr('Partes do agente') });
      const corpos = new Map(paineis.map(([id, , conteudo]) => [id, h('div', { class: 'v36a-ficha-painel', role: 'tabpanel', 'data-painel-agente': id }, ...conteudo)]));
      function abrirAba(id) {
        abas.replaceChildren(...paineis.map(([k, rotulo]) => h('button', { type: 'button', role: 'tab', class: 'v36a-ficha-aba', 'data-aba-agente': k, 'aria-selected': String(k === id), onclick: () => abrirAba(k) }, tr(rotulo))));
        for (const [k, el] of corpos) el.hidden = k !== id;
      }
      abrirAba(paineis[0][0]);
      // Importar, exportar e excluir ficam no fim da Configuração; confirmar e descartar, na linha das abas: sem faixa extra acima da ficha.
      if (barra.lastChild.children.length) corpos.get('configuracao')?.append(h('div', { class: 'v36a-aparencia-acoes' }, ...barra.lastChild.children));
      const rodape = h('div', { class: 'v36-form-actions v36a-commit' }, cancel, save);
      form.append(h('div', { class: 'v36a-ficha-cab' }, abas, excluirAgente, rodape), ...corpos.values());
      body.replaceChildren(h('div', { class: 'v36a-detalhe' }, perfil, form)); document.scrollingElement.scrollTop = 0; figuraRobo(retrato, x, 'perfil', perfil); if (aparencia) figuraRobo(previaDaAparencia, x, 'perfil');
    }
    /** Executa a consulta local do agente pessoal, com a origem de cada dado. */
    function blocoDeConsulta(x) {
      const resultado = h('div', { class: 'v36a-agente-resultado', id: 'v36-agent-resultado', role: 'status', 'aria-live': 'polite' });
      const consultar = button(tr('Executar consulta local'), async () => {
        consultar.disabled = true; resultado.replaceChildren(DS.carregando());
        const r = await api.agentePessoalConsultar(e.id, x.id);
        consultar.disabled = false;
        if (!r?.ok) { resultado.replaceChildren(note(tr('A consulta falhou; nenhum resultado foi inventado.'))); avisar(textoErro(r?.error || tr('Falha na consulta do agente.')), true); return; }
        resultado.replaceChildren(h('strong', {}, tr('Fonte local: ') + r.data.origem), ...r.data.linhas.map(l => h('p', {}, l)));
      }, { id: 'v36-agent-consultar' });
      return [consultar, resultado];
    }
    // Depois de ensinar, o Cérebro redesenha com o neurônio novo e o painel continua aberto para ensinar mais.
    let voltarAoEnsino = false;
    /** Ensinar o agente no próprio Cérebro: o que a pessoa escreve ou importa vira neurônio na hora e já vale para o teste logo abaixo. */
    function blocoDeEnsinar(x) {
      const LIMITE_POR_TRECHO = 1900, LIMITE_DE_TRECHOS = 20, LIMITE_DO_ARQUIVO = 64 * 1024;
      const titulo = h('input', { id: 'v36-ensinar-titulo', maxlength: 120, placeholder: tr('Ex.: Regra de frete grátis') });
      const texto = h('textarea', { id: 'v36-ensinar-texto', rows: 5, maxlength: 2000, placeholder: tr('Ex.: frete grátis acima de R$ 300, sem cumular com cupom.') });
      // Admin pode publicar para todas as contas; por padrão continua privado (a conta de quem ensina).
      const publicar = podeEditarCerebro(x) && !x.preview ? h('label', { class: 'v36a-ensinar-publico' }, h('input', { type: 'checkbox', id: 'v36-ensinar-publico' }), h('span', {}, tr('Publicar para todas as contas'))) : null;
      const alvo = () => (publicar?.querySelector('input')?.checked ? api.conhecimentoPublicoSalvar : api.conhecimentoCriar);
      async function ensinar(itens) {
        const titulos = [];
        for (const item of itens) { const r = await chamar(() => alvo()({ espacoId: e.id, agente: x.id, tipo: 'fato', titulo: item.titulo, texto: item.texto })); if (!r) break; titulos.push(item.titulo); }
        if (!titulos.length) return;
        registrarMudanca(x.id, titulos); avisar(tr('{n} novo(s) neurônio(s) em {nome}.', { n: titulos.length, nome: x.nome })); voltarAoEnsino = true; void brain(x);
      }
      /** Quebra por parágrafo para cada trecho caber no limite de um conhecimento. */
      function trechosDoArquivo(nome, conteudo) {
        const partes = []; let atual = '';
        for (const paragrafo of conteudo.split(/\n\s*\n/)) {
          for (let resto = paragrafo.trim(); resto;) {
            const cabe = LIMITE_POR_TRECHO - (atual ? atual.length + 2 : 0);
            if (resto.length <= cabe) { atual += (atual ? '\n\n' : '') + resto; resto = ''; }
            else if (atual) { partes.push(atual); atual = ''; }
            else { partes.push(resto.slice(0, LIMITE_POR_TRECHO)); resto = resto.slice(LIMITE_POR_TRECHO); }
          }
        }
        if (atual) partes.push(atual);
        const base = nome.replace(/\.[^.]+$/, '').slice(0, 100) || tr('Arquivo importado');
        return partes.map((t, i) => ({ titulo: partes.length > 1 ? base + ' (' + (i + 1) + ')' : base, texto: t }));
      }
      const previa = h('div', { class: 'v36a-ensinar-previa', hidden: true });
      /** Antes de gravar, mostra quantos neurônios a importação vira e o começo de cada trecho; só grava no Confirmar. */
      function mostrarPrevia(trechos, recusados) {
        previa.replaceChildren(
          h('strong', {}, tr('Vão virar {n} neurônio(s):', { n: trechos.length })),
          ...trechos.map((t) => h('div', { class: 'v36a-ensinar-previa-item' }, h('b', {}, t.titulo), h('span', {}, String(t.texto).slice(0, 160) + (t.texto.length > 160 ? '…' : '')))),
          recusados.length ? h('p', { class: 'suave' }, tr('Ficaram de fora: ') + recusados.join(', ')) : null,
          h('div', { class: 'v36a-ensinar-acoes' }, h('button', { type: 'button', class: 'v36a-primario', id: 'v36-ensinar-confirmar', onclick: () => { previa.hidden = true; previa.replaceChildren(); void ensinar(trechos); } }, tr('Confirmar importação')),
            h('button', { type: 'button', class: 'v36a-quieto', onclick: () => { previa.hidden = true; previa.replaceChildren(); } }, tr('Cancelar'))));
        previa.hidden = false; previa.scrollIntoView({ block: 'nearest' });
      }
      const arquivo = h('input', { type: 'file', accept: '.txt,.md,text/plain,text/markdown', id: 'v36-ensinar-arquivo', class: 'v36-sr', multiple: true, onchange: async (ev) => {
        const arquivos = [...ev.target.files]; ev.target.value = ''; if (!arquivos.length) return;
        const trechos = [], recusados = [];
        for (const f of arquivos) {
          if (f.size > LIMITE_DO_ARQUIVO) { recusados.push(f.name + ' · ' + tr('acima de 64 KB')); continue; }
          const partes = trechosDoArquivo(f.name, (await f.text()).trim());
          if (!partes.length) { recusados.push(f.name + ' · ' + tr('vazio')); continue; }
          trechos.push(...partes);
        }
        if (trechos.length > LIMITE_DE_TRECHOS) { avisar(tr('{n} neurônios dariam a importação; o limite é {max}. Divida em partes menores.', { n: trechos.length, max: LIMITE_DE_TRECHOS }), true); return; }
        if (!trechos.length) { avisar(recusados.length ? tr('Nenhum arquivo entrou: ') + recusados.join(', ') : tr('Arquivo vazio.'), true); return; }
        mostrarPrevia(trechos, recusados);
      } });
      const contador = h('small', { class: 'v36a-ensinar-contagem', 'data-i18n-ignore': '' }, '0/2000');
      texto.addEventListener('input', () => { contador.textContent = texto.value.length + '/2000'; });
      return h('form', { class: 'v36a-ensinar', id: 'v36-ensinar', onsubmit: (ev) => {
        ev.preventDefault(); const t = titulo.value.trim(), c = texto.value.trim();
        if (t.length < 2 || c.length < 2) { avisar(tr('Preencha o título e o texto.'), true); return; }
        void ensinar([{ titulo: t, texto: c }]);
      } }, h('h4', {}, tr('Ensinar este agente'), DS.info('Aqui você ensina o agente a agir com especialização no seu projeto: como revisar, o que priorizar, o que provar. Regras e contexto do produto ficam na tela de Contexto; a documentação viva fica em Documentos. Conteúdo é dado: não dá novas permissões.')),
        field(tr('Título'), titulo), field(tr('O que este agente precisa saber'), texto), contador,
        h('div', { class: 'v36a-ensinar-acoes' },
          h('button', { type: 'submit', class: 'v36a-primario', id: 'v36-ensinar-salvar' }, tr('Ensinar')),
          h('label', { class: 'v36a-quieto v36a-ensinar-importar', for: 'v36-ensinar-arquivo', id: 'v36-ensinar-importar', title: tr('Escolha vários arquivos de uma vez; cada um vira neurônio.') }, DS.icone('subir'), h('span', {}, tr('Importar arquivos')), arquivo)),
        previa, publicar);
    }
    // O que mudou em cada agente desde o último salvamento (só neste computador), para destacar no Cérebro.
    const chaveMudancas = 'prumo-v36-mudancas-' + e.id;
    const lerMudancas = () => { try { const m = JSON.parse(localStorage.getItem(chaveMudancas) || '{}'); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch { return {}; } };
    function registrarMudanca(id, chaves) { if (!chaves.length) return; try { const m = lerMudancas(); m[id] = { em: new Date().toISOString(), chaves: chaves.slice(0, 60) }; localStorage.setItem(chaveMudancas, JSON.stringify(m)); } catch { /* armazenamento indisponível */ } }
    const linhasInstrucao = (texto) => String(texto || '').split(/\n+|(?<=[.;!?])\s+/).map(l => l.trim()).filter(Boolean).slice(0, 24);
    /** Avisa o chat (Início e painel flutuante) que a aparência de algum agente mudou, para os retratos acompanharem na hora. */
    const agentesAtualizados = () => window.dispatchEvent(new CustomEvent('prumo:agentes-atualizados'));
    function temasDaConta() { return s.preferencias?.todos?.aparencia?.temas === 'desligado' ? 'desligado' : 'data'; }
    function aparenciaDe(x) { return x.preview ? x.aparencia : s.preferencias?.[x.id]?.aparencia; }
    function visualDe(ap) { return AparenciaDosRobos.resolver(ap, { temasDaConta: temasDaConta() }); }
    /** Halo e detalhes da tela acompanham a cor de luz escolhida; sem escolha, a identidade do agente. */
    function corDaFace(x, ap = aparenciaDe(x)) { const cor = visualDe(ap).cor; return cor !== null ? '#' + cor.toString(16).padStart(6, '0') : x.id === 'ui-ux' ? '#9e92ff' : palette[x.index % 8]; }
    function figuraRobo(host, x, modo, area) { if (!PrumoRobos.criar(host, x.index, modo, area, visualDe(aparenciaDe(x)))) host.append(portrait(x.index, modo !== 'lista')); return host; }
    const bolinha = (cor) => { const i = h('i'); i.style.background = cor; return i; };
    /** Junta, por agente, todo o conhecimento e todos os trechos de Skill; sem agente é o conhecimento geral. */
    function gruposDoConhecimento(conhecimentos, trechos) {
      const grupos = new Map();
      for (const c of conhecimentos || []) { const k = c.agente || ''; if (!grupos.has(k)) grupos.set(k, { saberes: [], trechos: [] }); grupos.get(k).saberes.push(c); }
      for (const t of trechos || []) { const k = t.especializacao || ''; if (!grupos.has(k)) grupos.set(k, { saberes: [], trechos: [] }); grupos.get(k).trechos.push(t); }
      return grupos;
    }
    // Cérebro do Orchestrator: todo o conhecimento dos agentes (geral e de cada especialização) e todos os trechos de Skill num só lugar.
    function brainDoOrquestrador() { return brain({ id: 'orquestrador', nome: 'Prumo Orchestrator', rotulo: 'Prumo Orchestrator', skill: null, capacidades: [], index: 0 }, true); }
    async function brain(x, agregado = false) {
      const pedido = ++brainPedido;
      // Enquanto o Cérebro deste agente está na tela, o chat lateral fala com ele por padrão, sem precisar de @menção.
      window.PrumoAgenteEmFoco = x.id;
      definirDetalheDaTrilha([[x.nome, () => agregado ? list() : detail(x)], ['Cérebro']]);
      const caps = agregado ? [] : capsDe(x); const mudou = lerMudancas()[x.id];
      const tema = document.documentElement.dataset.tema, claroTema = tema === 'claro' || (tema !== 'escuro' && matchMedia('(prefers-color-scheme: light)').matches);
      // Tons claros no escuro e tons fortes no claro, para ponto, linha e legenda terem contraste nos dois temas.
      const C = claroTema ? { base: '#2f6fd6', cap: '#0f8a72', ctx: '#7a4fd6', inst: '#1d86b8', conv: '#c25a17', saber: '#0f8a72', skill: '#9a6a00', voc: '#b8336f' }
        : { base: '#7cb6ff', cap: '#52e0c4', ctx: '#b38cff', inst: '#7ad7ff', conv: '#ff9f6b', saber: '#52e0c4', skill: '#f2c977', voc: '#ff9fc8' };
      const corMudou = claroTema ? '#b07800' : '#ffc65a';
      const GRUPOS = { base: ['Identidade', C.base], voc: ['Vocabulário', C.voc], cap: ['Capacidade', C.cap], ctx: ['Contexto do projeto', C.ctx], inst: ['Instrução', C.inst], saber: ['Conhecimento', C.saber], skill: ['Trecho de Skill', C.skill], conv: ['Atendimento', C.conv] };
      // O quadradinho do neurônio fala com a pessoa: estado e origem em português, nunca o código cru do banco.
      const legivel = { PERMITIDO: tr('Permitido'), BLOQUEADO: tr('Bloqueado'), EXIGE_AUTORIZACAO: tr('Exige autorização'), SOMENTE_PESSOA: tr('Só você'), APROVADO: tr('Aprovado'), RASCUNHO: tr('Rascunho'), DESCARTADO: tr('Descartado'), CONFLITANTE: tr('Conflitante'), DESATUALIZADO: tr('Desatualizado'), REJEITADO: tr('Rejeitado'), PRUMO: 'Prumo', PESSOA: tr('Da equipe'), IMPORTADO: tr('Importado'), IA: tr('Sugerido por IA'), LOCAL: tr('dados locais'), DOCUMENTO: tr('documento'), CONVERSA: tr('Conversa') };
      const tiposDeContexto = { requisito: tr('Requisito'), regra_negocio: tr('Regra de negócio'), criterio_aceite: tr('Critério de aceite'), restricao_tecnica: tr('Restrição técnica'), decisao: tr('Decisão'), divergencia: tr('Divergência') };
      const comoLegivel = (v) => legivel[v] || v || '—';
      // O inspetor do neurônio mostra campos nomeados e o texto do ponto. JSON cru não é informação para a pessoa ler.
      const rotulosDeCampo = { nome: 'Nome', descricao: 'Descrição', id: 'Identificador', rotulo: 'Rótulo', habilitada: 'Habilitada no projeto', titulo: 'Título', tipo: 'Tipo', estado: 'Estado', origem: 'Origem' };
      const valorDeCampo = (v) => v === true ? tr('Sim') : v === false ? tr('Não') : String(v);
      const camposDoNeuronio = (nr) => {
        const v = nr.v;
        if (!v || typeof v === 'string' || Array.isArray(v)) return [];
        if (nr.g === 'cap') return [['Permissão', comoLegivel(v.estado)], ['O que faz', v.explicacao || '—'], ['Por quê', v.motivo || '—'], ['Ferramenta MCP', v.ferramenta || tr('nenhuma')]];
        if (nr.g === 'saber') return [['Estado', comoLegivel(v.estado)], ['Origem', comoLegivel(v.origem)], ['Tipo', v.tipo || '—'], ['Vale para', v.agente ? rotuloDaEspecializacao(v.agente) : tr('todos os agentes')]];
        if (nr.g === 'skill') return [['Estado', comoLegivel(v.estado)], ['Origem', comoLegivel(v.origem)], ['Fonte', v.fonte || tr('Prumo')], ['Licença', v.licenca || tr('Prumo')]];
        if (nr.g === 'ctx') return [['Tipo', tiposDeContexto[v.tipo] || v.tipo], ['Estado', comoLegivel(v.estado)], ['Identificador', v.id || '—']];
        if (nr.g === 'conv') return [['Quem respondeu', comoLegivel(v.modo)], ['Estilo', v.estilo || '—'], ['Quando', hora(v.em)], ['Fontes', (v.fontes || []).join(', ') || tr('nenhuma')]];
        return Object.entries(v).filter(([, val]) => val !== undefined && val !== null && val !== '').map(([chave, val]) => [tr(rotulosDeCampo[chave] || chave), valorDeCampo(val)]);
      };
      const textoDoNeuronio = (nr) => {
        const v = nr.v;
        if (typeof v === 'string') return v;
        if (Array.isArray(v)) return v.join(', ');
        if (nr.g === 'saber' || nr.g === 'skill') return String(v.texto || '');
        if (nr.g === 'conv') return [(v.pergunta ? tr('Pergunta: ') + v.pergunta : ''), (v.resposta || []).join('\n')].filter(Boolean).join('\n\n');
        return '';
      };
      const neuronios = x.preview
        ? [{ id: 'identidade', t: 'Identidade', r: x.nome, v: { nome: x.nome, descricao: x.descricao }, g: 'base' }, { id: 'objetivo', t: 'Objetivo', r: x.objetivo, v: x.objetivo, g: 'base' }, ...linhasInstrucao(x.instrucoes).map((l, i) => ({ id: 'inst:' + i, t: tr('Instrução {n}', { n: i + 1 }), r: l, v: l, g: 'inst' })), { id: 'estado', t: 'Estado', r: tr('Prévia local · sem execução'), v: previewNotice, g: 'base' }]
        : agregado
          ? [{ id: 'identidade', t: 'Identidade', r: x.rotulo, v: { id: 'orquestrador', rotulo: x.rotulo }, g: 'base' }]
          : [{ id: 'identidade', t: 'Identidade', r: x.rotulo, v: { id: x.id, rotulo: x.rotulo }, g: 'base' }, { id: 'skill', t: 'Skill', r: tr('instrução oficial deste agente'), v: x.skill, g: 'base' }, { id: 'disponibilidade', t: 'Disponibilidade', r: habilitada(x.id) ? tr('Habilitada no projeto') : tr('Desabilitada no projeto'), v: { habilitada: habilitada(x.id) }, g: 'base' }, ...caps.map(c => ({ id: 'cap:' + c.id, t: c.rotulo, r: comoLegivel(c.estado), v: c, g: 'cap' }))];
      // Contextos aprovados que a especialização pode ler (capacidade de contexto permitida no projeto).
      const ctxCap = caps.find(c => c.id === 'consultar_contexto');
      if (!x.preview && ctxCap && ctxCap.estado === 'PERMITIDO' && estado.root) {
        const r = await chamar(() => api.contextosListar(estado.root, {})); if (pedido !== brainPedido || estado.aba !== 'agentes') return;
        for (const c of (r?.contextos || []).filter(c => c.estado === 'APROVADO').slice(0, 40)) neuronios.push({ id: 'ctx:' + c.id, t: c.titulo, r: (tiposDeContexto[c.tipo] || c.tipo) + ' · ' + comoLegivel(c.estado), v: { id: c.id, titulo: c.titulo, tipo: c.tipo, estado: c.estado }, g: 'ctx' });
      }
      if (!x.preview && agregado) {
        // Todo o conhecimento dos agentes: geral (sem agente) e o de cada especialização, mais todos os trechos de Skill, inclusive rascunhos.
        const [roster, conhecimentos, trechos] = await Promise.all([chamar(() => api.assistenteAgentes(e.id)), chamar(() => api.conhecimentoListar(e.id, {})), chamar(() => api.skillsListar({ estados: ['RASCUNHO', 'APROVADO'] }))]);
        if (pedido !== brainPedido || estado.aba !== 'agentes') return;
        const nomeDe = (id) => (id ? (roster?.agentes?.find((a) => a.id === id)?.nome || id) : tr('Geral'));
        // Um nó por agente: o anel continua legível e cada nó abre tudo o que aquele agente sabe, com aprovar/descartar.
        for (const [id, g] of gruposDoConhecimento(conhecimentos, trechos)) neuronios.push({ id: 'agente:' + (id || 'geral'), t: nomeDe(id), r: tr('{c} conhecimentos · {s} trechos', { c: g.saberes.length, s: g.trechos.length }), v: { itens: [...g.saberes.map((item) => ({ tipo: 'saber', item })), ...g.trechos.map((item) => ({ tipo: 'skill', item }))] }, g: g.saberes.length ? 'saber' : 'skill' });
      } else if (!x.preview) {
        // Tudo o que o agente sabe: vocabulário de roteamento, termos aprendidos, conhecimentos, todos os trechos de Skill e atendimentos.
        const [roster, vocab, conhecimentos, trechos, conv] = await Promise.all([chamar(() => api.assistenteAgentes(e.id)), chamar(() => api.conhecimentoVocabulario(x.id)), chamar(() => api.conhecimentoListar(e.id, { agente: x.id })), chamar(() => api.skillsListar({ especializacao: x.id, estados: ['RASCUNHO', 'APROVADO'] })), chamar(() => api.conversasListar(e.id, x.id))]);
        if (pedido !== brainPedido || estado.aba !== 'agentes') return;
        const palavras = roster?.agentes?.find((a) => a.id === x.id)?.palavras || [];
        if (palavras.length) neuronios.push({ id: 'palavras', t: tr('Palavras de roteamento'), r: tr('{n} palavras', { n: palavras.length }), v: palavras.join(', '), g: 'voc' });
        if (vocab?.length) neuronios.push({ id: 'aprendidos', t: tr('Termos aprendidos'), r: tr('{n} termos', { n: vocab.length }), v: vocab, g: 'voc' });
        for (const c of conhecimentos || []) neuronios.push({ id: c.id, t: c.titulo, r: comoLegivel(c.estado) + ' · ' + comoLegivel(c.origem), v: c, g: 'saber' });
        for (const t of (trechos || []).slice(0, 40)) neuronios.push({ id: t.id, t: t.titulo, r: comoLegivel(t.origem) + ' · ' + comoLegivel(t.estado), v: t, g: 'skill' });
        // Atendimentos recentes têm metadados; conversas antigas podem conter texto.
        for (const c of (conv || []).slice(0, 12)) neuronios.push({ id: 'conv:' + c.id, t: c.semTexto ? 'Atendimento · ' + (c.avaliacao || 'Sem avaliação') : '“' + c.pergunta.slice(0, 38) + (c.pergunta.length > 38 ? '…”' : '”'), r: comoLegivel(c.modo) + ' · ' + hora(c.em), v: { pergunta: c.pergunta, resposta: c.linhas, fontes: c.fontes.map((f) => f.rotulo), modo: c.modo, estilo: c.estilo, em: c.em }, g: 'conv' });
      }
      if (x.preview && x.meu !== false) {
        const conhecimentos = await chamar(() => api.conhecimentoListar(e.id, { agente: x.id, somenteDoAgente: true })); if (pedido !== brainPedido || estado.aba !== 'agentes') return;
        for (const c of conhecimentos || []) neuronios.push({ id: c.id, t: c.titulo, r: comoLegivel(c.estado) + ' · ' + comoLegivel(c.origem), v: c, g: 'saber' });
      }
      const inspect = h('section', { class: 'v36-brain-inspect', 'aria-live': 'polite' });
      // Em janela estreita o inspetor fica abaixo do anel; trazê-lo à vista ao abrir um ponto, sem animação (rolagem suave trava em janelas sem composição).
      const mostrarInspetor = () => { if (matchMedia('(max-width:1100px)').matches) inspect.scrollIntoView({ block: 'nearest' }); };
      /** Editar o neurônio que a pessoa ensinou: o mesmo formulário do ensino, já preenchido com o que está gravado. */
      function formDeEdicao(item, cor, recarregar) {
        const t = h('input', { id: 'v36-editar-titulo', maxlength: 120, value: item.titulo, placeholder: tr('Ex.: Regra de frete grátis') });
        const c = h('textarea', { id: 'v36-editar-texto', rows: 5, maxlength: 2000, placeholder: tr('Ex.: frete grátis acima de R$ 300, sem cumular com cupom.') }, item.texto);
        const salvar = async () => { const tt = t.value.trim(), cc = c.value.trim(); if (tt.length < 2 || cc.length < 2) { avisar(tr('Preencha o título e o texto.'), true); return; } const resultado = await chamar(() => api.conhecimentoEditar(item.id, tt, cc)); if (resultado) { registrarMudanca(x.id, [tt]); recarregar(); } };
        inspect.replaceChildren(h('div', { class: 'v36a-insp-grupo' }, bolinha(cor), tr(GRUPOS.saber[0])),
          h('form', { class: 'v36a-ensinar', onsubmit: (ev) => { ev.preventDefault(); void salvar(); } }, h('h4', {}, tr('Editar neurônio')),
            field(tr('Título'), t), field(tr('O que este agente precisa saber'), c),
            h('div', { class: 'v36a-ensinar-acoes' }, h('button', { type: 'submit', class: 'v36a-primario', id: 'v36-editar-salvar' }, tr('Salvar')),
              h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-editar-cancelar', onclick: () => recarregar() }, tr('Cancelar')))));
        t.focus();
      }
      /** Editar e apagar só do que a pessoa ensinou (PESSOA); o conteúdo oficial continua com a curadoria de aprovar/descartar. */
      const acoesDeEnsino = (item, cor, recarregar) => !podeEnsinar(x) || item.origem !== 'PESSOA' ? []
        : [h('button', { type: 'button', class: 'v36c-fonte', 'data-editar-conhecimento': item.id, onclick: () => formDeEdicao(item, cor, recarregar) }, DS.icone('editar'), h('span', {}, tr('Editar'))),
           h('button', { type: 'button', class: 'v36c-fonte v36c-apagar', 'data-apagar-conhecimento': item.id, onclick: async () => { const resultado = await chamar(() => api.conhecimentoApagar(item.id)); if (resultado && !resultado.canceled) recarregar(); } }, DS.icone('lixeira'), h('span', {}, tr('Apagar')))];
      // Linha pública = o que o Admin publicou no banco público da instalação: origem PRUMO, mas id não é dos seeds embarcados (prumo:*).
      const ehPublico = (item) => item.origem === 'PRUMO' && !String(item.id).startsWith('prumo:');
      /** Corrigir linha pública: mesmo formulário do ensino, mas grava no banco público pelo canal do Admin (publicoSalvar com id). */
      function formDeEdicaoPublico(item, cor, recarregar) {
        const t = h('input', { id: 'v36-editar-titulo', maxlength: 120, value: item.titulo, placeholder: tr('Ex.: Regra de frete grátis') });
        const c = h('textarea', { id: 'v36-editar-texto', rows: 5, maxlength: 2000, placeholder: tr('Ex.: frete grátis acima de R$ 300, sem cumular com cupom.') }, item.texto);
        const salvar = async () => { const tt = t.value.trim(), cc = c.value.trim(); if (tt.length < 2 || cc.length < 2) { avisar(tr('Preencha o título e o texto.'), true); return; } const resultado = await chamar(() => api.conhecimentoPublicoSalvar({ id: item.id, espacoId: e.id, agente: item.agente, tipo: item.tipo, titulo: tt, texto: cc })); if (resultado) { registrarMudanca(x.id, [tt]); recarregar(); } };
        inspect.replaceChildren(h('div', { class: 'v36a-insp-grupo' }, bolinha(cor), tr(GRUPOS.saber[0]), h('span', { class: 'v36a-insp-mudou' }, tr('Conhecimento público'))),
          h('form', { class: 'v36a-ensinar', onsubmit: (ev) => { ev.preventDefault(); void salvar(); } }, h('h4', {}, tr('Editar neurônio')),
            field(tr('Título'), t), field(tr('O que este agente precisa saber'), c),
            h('div', { class: 'v36a-ensinar-acoes' }, h('button', { type: 'submit', class: 'v36a-primario', id: 'v36-editar-publico-salvar' }, tr('Salvar')),
              h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-editar-cancelar', onclick: () => recarregar() }, tr('Cancelar')))));
        t.focus();
      }
      /** Curadoria do Admin sobre a linha pública: corrigir e apagar pelos canais públicos; nunca decide (o banco de conta não tem essa linha). */
      const acoesDeCuradoriaPublica = (item, cor, recarregar) => !podeEditarCerebro(x) || !ehPublico(item) ? []
        : [h('button', { type: 'button', class: 'v36c-fonte', 'data-editar-publico': item.id, onclick: () => formDeEdicaoPublico(item, cor, recarregar) }, DS.icone('editar'), h('span', {}, tr('Editar'))),
           h('button', { type: 'button', class: 'v36c-fonte v36c-apagar', 'data-apagar-publico': item.id, onclick: async () => { const resultado = await chamar(() => api.conhecimentoPublicoApagar(item.id)); if (resultado && !resultado.canceled) recarregar(); } }, DS.icone('lixeira'), h('span', {}, tr('Apagar')))];
      // O quadradinho mede o espaço que tem do seu lado do anel: sem isso, o ponto encostado na borda tem a informação cortada.
      const ajustarRotulos = () => {
        const limite = campo.getBoundingClientRect();
        for (const b of anel.querySelectorAll('.v36-neuron')) {
          const q = b.getBoundingClientRect();
          const espaco = b.classList.contains('esq') ? q.left - limite.left : limite.right - q.right;
          b.style.setProperty('--rotulo-max', Math.max(90, Math.round(espaco) - 14) + 'px');
        }
      };
      const campo = h('div', { class: 'v36a-campo-neural' }); const anel = h('div', { class: 'v36a-anel' });
      const face = h('div', { class: 'v36-brain-face' }); const stage = h('div', { class: 'v36-stage v36-brain v36a-cerebro' });
      // Os grupos ficam juntos no anel (setores), na ordem da legenda, para a ramificação ser legível.
      const ordem = Object.keys(GRUPOS); neuronios.sort((a, b) => ordem.indexOf(a.g) - ordem.indexOf(b.g));
      const n = neuronios.length, aneis = n > 66 ? 4 : n > 36 ? 3 : n > 16 ? 2 : 1;
      neuronios.forEach((nr, i) => {
        // Cada ponto tem o seu ângulo, e os anéis se alternam: quanto mais conhecimento, mais anéis, em vez de apertar todos em dois.
        // Fase própria por neurônio (sem Math.random, para o layout continuar estável entre renderizações): não parecem contas enfiadas num fio.
        const fase = (i * .6180339887) % 1, fase2 = (i * .4142135624 + .5) % 1;
        // Os neurônios são do cérebro, não do robô: mesmo o anel de dentro fica longe dele, com um vão em volta.
        const nivel = aneis > 1 ? [aneis - 1, 0, aneis - 2, 1][i % aneis] / (aneis - 1) : 1;
        const a = -Math.PI / 2 + i / Math.max(1, n) * Math.PI * 2,
          rx = 33 + nivel * 15 + (fase2 - .5) * 1.2, ry = 39 + nivel * 9 + (fase - .5) * 1.2;
        const lado = Math.cos(a) < 0 ? 'esq' : 'dir', cor = GRUPOS[nr.g][1], alterado = mudou?.chaves?.includes(nr.t);
        const b = h('button', { type: 'button', class: 'v36-neuron ' + lado + (alterado ? ' mudou' : ''), 'data-neuron': nr.t, 'data-id': nr.id, 'data-cor': alterado ? corMudou : cor, 'aria-pressed': 'false', 'aria-label': nr.t + ': ' + String(nr.r || '') },
          h('span', { class: 'v36-neuron-ponto', 'aria-hidden': 'true' }), h('span', { class: 'v36-neuron-rotulo' }, h('strong', {}, nr.t), h('small', { 'data-i18n-ignore': '' }, String(nr.r || '—'))));
        b.style.left = (50 + Math.cos(a) * rx) + '%'; b.style.top = (50 + Math.sin(a) * ry) + '%'; b.style.setProperty('--cor', alterado ? corMudou : cor); b.style.setProperty('--atraso', (-i * .37) + 's');
        b.style.setProperty('--flut-dur', (6.2 + fase * 4.6).toFixed(2) + 's');
        b.style.setProperty('--flut-dx', (2.4 + fase * 3.2).toFixed(1) + 'px');
        b.style.setProperty('--flut-dy', (2.4 + (1 - fase) * 3.2).toFixed(1) + 'px');
        b.addEventListener('click', () => {
          const selecionado = b.getAttribute('aria-pressed') === 'true';
          anel.querySelectorAll('.v36-neuron').forEach(o => o.setAttribute('aria-pressed', String(!selecionado && o === b)));
          if (selecionado) { inspect.replaceChildren(); return; }
          abrirPainel('neuronio');
          if (nr.v?.itens) {
            const decidir = (tipo, item, estado) => h('button', { type: 'button', class: 'v36c-fonte', onclick: async () => { const resultado = await chamar(() => tipo === 'saber' ? api.conhecimentoDecidir(item.id, estado) : api.skillsDecidir(item.id, estado)); if (resultado) void brainDoOrquestrador(); } }, estado === 'APROVADO' ? tr('Aprovar') : tr('Descartar'));
            inspect.replaceChildren(h('div', { class: 'v36a-insp-grupo' }, bolinha(cor), tr(GRUPOS[nr.g][0])), h('h3', {}, nr.t),
              h('p', { class: 'v36a-dica' }, tr('Aprovado passa a valer para todos os agentes; descartado nunca entra no prompt.')),
              ...nr.v.itens.map(({ tipo, item }) => h('div', { class: 'v36a-insp-item' },
                h('strong', {}, item.titulo), h('small', {}, tr(tipo === 'saber' ? 'Conhecimento' : 'Trecho de Skill'), ' · ', comoLegivel(item.origem), ' · ', comoLegivel(item.estado)),
                h('p', {}, String(item.texto || '').slice(0, 400)),
                h('div', { class: 'v36a-insp-acoes' },
                  item.estado !== 'APROVADO' && podeEditarCerebro(x) ? decidir(tipo, item, 'APROVADO') : null,
                  item.estado !== 'DESCARTADO' && podeEditarCerebro(x) ? decidir(tipo, item, 'DESCARTADO') : null,
                  tipo === 'saber' ? acoesDeEnsino(item, cor, () => void brainDoOrquestrador()) : null))));
            mostrarInspetor(); return;
          }
          const campos = camposDoNeuronio(nr), texto = textoDoNeuronio(nr);
          inspect.replaceChildren(h('div', { class: 'v36a-insp-grupo' }, bolinha(cor), tr(GRUPOS[nr.g][0]), alterado ? h('span', { class: 'v36a-insp-mudou' }, tr('Alterado em {quando}', { quando: hora(mudou.em) })) : null), h('h3', {}, nr.t),
            campos.length ? DS.meta(campos, { linha: true }) : null,
            texto ? h('pre', { class: 'v36a-insp-texto' }, texto) : campos.length ? null : h('p', { class: 'suave' }, tr('Este ponto não tem texto para ler.')));
          const acoes = [];
          if (nr.g === 'saber' && podeEditarCerebro(x) && !ehPublico(nr.v) && nr.v.origem !== 'PESSOA') for (const [estado, rotulo] of [['APROVADO', tr('Aprovar')], ['DESCARTADO', tr('Descartar')]]) if (nr.v.estado !== estado) acoes.push(h('button', { type: 'button', class: 'v36c-fonte', onclick: async () => { const resultado = await chamar(() => api.conhecimentoDecidir(nr.v.id, estado)); if (resultado) void brain(x); } }, rotulo));
          if (nr.g === 'saber') acoes.push(...acoesDeEnsino(nr.v, cor, () => void brain(x)), ...acoesDeCuradoriaPublica(nr.v, cor, () => void brain(x)));
          if (nr.g === 'skill' && podeEditarCerebro(x)) for (const [estado, rotulo] of [['APROVADO', tr('Aprovar')], ['DESCARTADO', tr('Descartar')]]) if (nr.v.estado !== estado) acoes.push(h('button', { type: 'button', class: 'v36c-fonte', onclick: async () => { const resultado = await chamar(() => api.skillsDecidir(nr.v.id, estado)); if (resultado) void brain(x); } }, rotulo));
          if (acoes.length) inspect.append(h('div', { class: 'v36a-insp-acoes' }, acoes));
          mostrarInspetor();
        });
        anel.append(b);
      });
      campo.append(face, anel);
      // Clicar fora de um ponto recolhe sua etiqueta; o inspetor permanece disponível.
      stage.addEventListener('click', ev => {
        if (ev.target.closest('.v36-neuron, .v36a-sim-acesos')) return;
        anel.querySelectorAll('.v36-neuron[aria-pressed=true]').forEach(o => o.setAttribute('aria-pressed', 'false'));
      });
      const legenda = h('div', { class: 'v36a-legenda-neural' }, ...Object.entries(GRUPOS).filter(([g]) => neuronios.some(nr => nr.g === g)).map(([, [t, cor]]) => h('span', {}, bolinha(cor), tr(t))), mudou ? h('span', {}, bolinha(corMudou), tr('Alterado no último salvamento')) : null);
      // Testar é pelo chat flutuante, de verdade: a cada pergunta feita nele, os neurônios que essa resposta usa acendem no anel.
      async function acenderPelaPergunta(ev) {
        if (!stage.isConnected) { window.removeEventListener('prumo:pergunta-no-chat', acenderPelaPergunta); return; }
        const r = await chamar(() => api.agentesRastrear(e.id, String(ev.detail?.pergunta || '').slice(0, 500), x.id === 'orquestrador' ? null : x.id)); if (!r || !stage.isConnected) return;
        const minha = r.rota.find((z) => z.agente === x.id), participa = !!r.foco && (r.foco.responderia || !!r.orquestracao?.includes(x.id));
        const acesos = new Set([...(r.foco?.skill.usados || []), ...(r.foco?.conhecimentos || []).map((c) => c.id), ...(participa ? ['identidade'] : []), ...(minha?.casou.length ? ['palavras'] : []), ...(minha?.aprendidos ? ['aprendidos'] : [])]);
        // No agregado os nós são grupos de agente: acende os agentes que responderiam ou participariam da orquestração.
        if (agregado) for (const id of [...(r.orquestracao || []), r.escolhido?.id]) if (id) acesos.add('agente:' + id);
        campo.classList.add('v36a-simulando'); anel.querySelectorAll('.v36-neuron').forEach((o) => o.classList.toggle('aceso', acesos.has(o.dataset.id)));
      }
      window.addEventListener('prumo:pergunta-no-chat', acenderPelaPergunta);
      /** Abre o chat flutuante já falando com este agente, para testar o que acabou de ser ensinado. */
      function testarNoChat() {
        window.PrumoAgenteEmFoco = x.id; if (painelAtual() === 'neuronio') abrirPainel(null); flutuante?.abrir();
        const seletor = document.querySelector('#chat-agente');
        if (seletor) { seletor.value = x.id; if (seletor.value !== x.id) seletor.value = ''; }
      }
      // Fechado, o anel usa a tela inteira; aberto, o painel de ensinar fica por cima, sem espremer os neurônios.
      const corpoDoCerebro = h('div', { class: 'v36a-cerebro-corpo' });
      const painelAtual = () => corpoDoCerebro.dataset.painel || null;
      function abrirPainel(modo) { corpoDoCerebro.classList.toggle('painel-aberto', !!modo); corpoDoCerebro.dataset.painel = modo || ''; }
      stage.append(h('div', { class: 'v36a-cerebro-topo' }, DS.info(agregado ? 'Cada ponto reúne o que um agente sabe: conhecimentos gerais e do agente e todos os trechos de Skill, inclusive rascunhos. Aprovar ou descartar aqui vale para todos.' : 'Cada ponto é um conhecimento configurado deste agente. Selecione um para consultar. Isso não representa memória aprendida automaticamente.'),
        h('span', {}, agregado ? tr('{n} agentes', { n: neuronios.length - 1 }) : tr('{n} conhecimentos', { n: neuronios.length })),
        agregado ? button(tr('Conversar com o Orchestrator'), () => flutuante?.abrir(), { id: 'v36-orquestrador-conversar', class: 'v36a-quieto' }) : null,
        !agregado && podeEnsinar(x) ? h('button', { type: 'button', class: 'v36a-quieto', id: 'v36-cerebro-ensinar', onclick: () => abrirPainel(painelAtual() === 'ensinar' ? null : 'ensinar') }, tr('Ensinar')) : null,
        !agregado ? h('button', { type: 'button', class: 'v36a-primario', id: 'v36-cerebro-testar', onclick: testarNoChat }, tr('Testar')) : null),
        corpoDoCerebro);
      const painelDoCerebro = h('aside', { class: 'v36a-cerebro-lado', 'aria-label': tr('Ensinar este agente') },
          h('button', { type: 'button', class: 'v36a-quieto v36a-cerebro-fechar', id: 'v36-cerebro-fechar', 'aria-label': tr('Fechar'), onclick: () => abrirPainel(null) }, '×'),
          h('div', { class: 'v36a-cerebro-ensino' }, !agregado && podeEnsinar(x) ? blocoDeEnsinar(x) : null), inspect);
      corpoDoCerebro.append(campo, painelDoCerebro, legenda);
      if (voltarAoEnsino) { voltarAoEnsino = false; abrirPainel('ensinar'); }
      if (pedido !== brainPedido) return;
      stage.style.setProperty('--face-color', corDaFace(x)); neural(stage, { pontos: 110 });
      body.replaceChildren(stage); document.scrollingElement.scrollTop = 0; figuraRobo(face, x, 'cerebro', campo);
      ajustarRotulos();
    }
    /** Hora curta de um registro; vazio quando a data não é válida. */
    const horaCurta = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
    const slugDoTerminal = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'prumo';
    /** Uma linha do terminal: hora, ator e mensagem. As notas ficam em segunda linha, discretas. */
    function linhaDoTerminal({ hora, ator, papel, texto, notas, tom }) {
      const n = (notas || []).filter(Boolean);
      return h('div', { class: 'conv-term-linha', 'data-tom': tom || null },
        h('span', { class: 'conv-term-hora', 'data-i18n-ignore': '' }, hora || ''),
        h('span', { class: 'conv-term-ator', 'data-papel': papel || null, 'data-i18n-ignore': '' }, ator || '·'),
        h('span', { class: 'conv-term-msg', 'data-i18n-ignore': '' }, texto || '', n.length ? h('small', {}, n.join(' · ')) : null));
    }
    /** Variáveis do registro no formato chave=valor de um terminal. Só entram as que existem. */
    function envDoTerminal(pares) {
      return h('div', { class: 'conv-term-env', 'data-i18n-ignore': '' }, ...pares.filter(([, v]) => v != null && v !== '' && v !== 0).map(([k, v]) => h('div', {}, h('b', {}, k + '='), String(v))));
    }
    /** Janela de terminal: barra de título, corpo rolável e cursor piscando enquanto houver atividade. */
    function janelaDoTerminal({ nome, sub, estado, tom, linhas, vivo, fechar }) {
      return h('section', { class: 'conv-term', 'aria-label': tr('Terminal de registros') },
        h('div', { class: 'conv-term-topo' },
          h('span', { class: 'conv-term-luzes', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
          h('strong', { class: 'conv-term-nome', 'data-i18n-ignore': '' }, nome),
          sub ? h('span', { class: 'conv-term-sub', 'data-i18n-ignore': '' }, sub) : null,
          estado ? h('span', { class: 'conv-term-estado', 'data-tom': tom || null, 'data-i18n-ignore': '' }, estado) : null,
          fechar ? h('button', { type: 'button', class: 'conv-term-fechar', 'aria-label': tr('Fechar'), title: tr('Fechar'), onclick: fechar }, '×') : null),
        h('div', { class: 'conv-term-corpo', role: 'log', 'aria-live': 'polite' }, ...linhas),
        vivo ? h('div', { class: 'conv-term-prompt', 'aria-hidden': 'true' }, h('span', {}, '$'), h('span', { class: 'conv-term-cursor' })) : null);
    }
    /** Modal da conversa: terminal ao vivo com o caminho real (Pessoa → Orchestrator → agentes → IA → resposta) e as
        mensagens trocadas entre o Orchestrator e cada especialista, montadas só com os campos do registro. */
    function modalDaConversa(c, agentes = [], contexto = {}) {
      const inicio = c.inicio || c.em;
      const limite = 300000;
      const nomeDe = (id) => s.especializacoes?.find?.((x) => x.id === id)?.rotulo || agentes.find?.((x) => x.id === id)?.nome || id;
      const nomeDaIA = (modo) => ({ CLAUDE: 'Claude Code', CODEX: 'Codex', COPILOT: 'GitHub Copilot', GEMINI: 'Gemini CLI', MESA: tr('Mesa de IAs'), LOCAL: 'Prumo' })[String(modo || '').toUpperCase()] || modo;
      const duracao = (n) => (n == null ? '' : n < 1000 ? Math.round(n) + ' ms' : (n / 1000).toFixed(1) + ' s');
      const dadosDoPainel = contexto || {};
      const provedoresDoPainel = dadosDoPainel.provedores || [];
      const orquestracoesDoPainel = dadosDoPainel.orquestracoes || [];
      const nomeModo = (m) => ({ CLAUDE: 'Claude Code', CODEX: 'Codex', COPILOT: 'GitHub Copilot', GEMINI: 'Gemini CLI', MESA: tr('Mesa de IAs'), LOCAL: tr('resposta local') })[String(m || '').toUpperCase()] || m || tr('não registrado');
      const ehExterno = (m) => { const x = String(m || '').toUpperCase(); return !!x && x !== 'LOCAL' && x !== 'MESA'; };
      const orquestracaoDe = (x) => x?.orquestracao || orquestracoesDoPainel.find((o) => o.id === x?.orquestracaoId || (x?.conversaId && o.conversaId === x?.conversaId)) || null;
      const configuracaoDe = (m) => provedoresDoPainel.find((p) => p.id === String(m || '').toLowerCase()) || null;
      let atual = { ...c, inicio: c.inicio || c.em }; let orquestracao = orquestracaoDe(c); let vivo = !!c.emCurso; let ausenteDesde = 0; let timer = null;
      const terminal = h('div', { id: 'conv-terminal' });
      /** Linhas do registro: variáveis técnicas e o tráfego entre os agentes, em ordem de tempo. */
      function linhasDoTerminal() {
        const modo = String(atual.modo || '').toUpperCase();
        const externo = ehExterno(modo);
        const cfg = configuracaoDe(modo);
        const orq = orquestracao || orquestracaoDe(atual);
        const alvo = atual.agenteNome || nomeDe(atual.agente);
        const mcp = atual.mcp?.estado || atual.mcpEstado || (cfg ? cfg.mcpEstado : null);
        const ferramentas = atual.mcp?.ferramentas || [];
        const etapas = orq?.etapas || [];
        const agentesDasEtapas = etapas.map((e) => nomeDe(e.agente));
        const fontes = (atual.fontes || []).map((f) => typeof f === 'string' ? f : f.rotulo).filter(Boolean);
        const dt = atual.duracaoMs ?? (atual.fim ? Date.parse(atual.fim) - Date.parse(atual.inicio || atual.em) : null);
        const linhas = [
          h('div', { class: 'conv-term-cmd', 'data-i18n-ignore': '' }, '$ prumo conversa ' + slugDoTerminal(atual.conversaId ? 'conversa-' + atual.conversaId : 'atendimento-' + (atual.id || '')) + ' --tecnico'),
          envDoTerminal([
            ['modo', nomeModo(modo)],
            ['agente', alvo],
            ['ia', externo ? nomeDaIA(modo) : modo === 'MESA' ? tr('Mesa de IAs') : tr('nenhuma')],
            ['mcp', mcp || tr('não informada')],
            ['ferramentas', ferramentas.join(', ')],
            ['especialistas', agentesDasEtapas.length || atual.orquestrou || 0],
            ['rota', (atual.rota || []).map((r) => (r.nome || nomeDe(r.agente)) + (r.pontos != null ? ' (' + r.pontos + ' pts)' : '')).join(', ')],
            ['fontes', fontes.join(', ')],
            ['duracao', dt != null ? duracao(dt) : tr('em andamento')],
            ['avaliacao', atual.avaliacao || tr('não avaliada')]
          ]),
          h('div', { class: 'conv-term-secao', 'data-i18n-ignore': '' }, tr('tráfego entre agentes'))
        ];
        const ev = [];
        const push = (em, o) => ev.push({ em: em || atual.inicio || atual.em, ...o });
        push(atual.inicio || atual.em, { ator: tr('Pessoa'), papel: 'pessoa', texto: atual.pergunta || tr('Atendimento sem texto persistido') });
        push(orq?.em || atual.inicio || atual.em, { ator: 'Orchestrator', papel: 'orquestrador', texto: atual.agente === 'orquestrador' ? tr('assumiu a resposta com os dados do projeto') : tr('escolheu {agente} no roteamento', { agente: alvo }),
          notas: (atual.rota || []).slice(0, 3).map((r) => (r.nome || nomeDe(r.agente)) + (r.pontos != null ? ' ' + r.pontos + ' pts' : '')) });
        // Cada etapa é uma consulta real: o Orchestrator pede e o especialista responde com fatos, fontes e tempo.
        for (const et of etapas) {
          const nome = nomeDe(et.agente);
          push(et.inicio, { ator: 'Orchestrator → ' + nome, papel: 'orquestrador', texto: tr('pedido de consulta'), notas: [et.ordem ? tr('etapa {n}', { n: et.ordem }) : '', et.estado ? tr(et.estado) : ''] });
          if (et.fim) push(et.fim, { ator: nome + ' → Orchestrator', papel: 'agente', texto: (et.fatos || []).join(' · ') || (et.erro ? tr('falha: {erro}', { erro: et.erro }) : tr('resposta registrada')),
            notas: [et.estado ? tr(et.estado) : '', duracao(et.duracaoMs), ...(et.fontes || []).slice(0, 3)], tom: et.estado === 'FALHOU' ? 'falha' : et.estado === 'CONCLUIDA' ? 'ok' : 'aviso' });
        }
        // Sem orquestração gravada, a delegação ao agente escolhido ainda é uma conversa: pedido e resposta.
        if (!orq && atual.agente && atual.agente !== 'orquestrador') {
          push(atual.inicio || atual.em, { ator: 'Orchestrator → ' + alvo, papel: 'orquestrador', texto: tr('pedido de resposta'), notas: [tr('roteamento')] });
          if (!atual.emCurso) push(atual.fim || atual.em, { ator: alvo + ' → Orchestrator', papel: 'agente', texto: tr('resposta registrada'), notas: [duracao(atual.duracaoMs)], tom: 'ok' });
        }
        for (const p of atual.passos || []) push(p.em, { ator: p.titulo || tr('sistema'), papel: 'sistema', texto: p.texto, notas: p.notas, tom: p.tom });
        if (externo) push(atual.emCurso ? new Date().toISOString() : (atual.fim || atual.em), { ator: nomeDaIA(modo), papel: 'ia', texto: atual.emCurso ? tr('consultando o projeto e respondendo…') : tr('resposta externa registrada'), notas: atual.provedor ? ['provedor=' + atual.provedor] : [], tom: atual.emCurso ? 'aviso' : null });
        if (modo === 'MESA') for (const x of atual.mesa || []) push(x.fim || atual.fim || atual.em, { ator: x.nome || nomeDaIA(x.provedor), papel: 'mesa', texto: (x.linhas || []).join(' ') || tr('Sem texto gravado') });
        if ((atual.linhas || []).length && !atual.emCurso) push(atual.fim || atual.em, { ator: alvo, papel: 'resposta', texto: atual.linhas.join('\n'), notas: [duracao(atual.duracaoMs), atual.orquestrou ? tr(atual.orquestrou === 1 ? 'orquestrou {n} especialista' : 'orquestrou {n} especialistas', { n: atual.orquestrou }) : ''], tom: 'ok' });
        ev.sort((a, b) => String(a.em).localeCompare(String(b.em)));
        for (const x of ev) linhas.push(linhaDoTerminal({ hora: horaCurta(x.em), ator: x.ator, papel: x.papel, texto: x.texto, notas: x.notas, tom: x.tom }));
        if (atual.emCurso) {
          const daVez = orq?.estado === 'EXECUTANDO' && orq.emExecucao ? nomeDe(orq.emExecucao) : alvo;
          linhas.push(linhaDoTerminal({ hora: horaCurta(new Date().toISOString()), ator: tr('agora'), papel: 'sistema', texto: tr('{agente} trabalhando; o painel acompanha em tempo real.', { agente: daVez }), tom: 'aviso' }));
        }
        return linhas;
      }
      function desenhar() {
        const modo = String(atual.modo || '').toUpperCase();
        const dt = atual.duracaoMs ?? (atual.fim ? Date.parse(atual.fim) - Date.parse(atual.inicio || atual.em) : null);
        terminal.replaceChildren(janelaDoTerminal({
          nome: 'prumo@orchestrator:~/conversas/' + slugDoTerminal(atual.conversaId ? 'conversa-' + atual.conversaId : 'atendimento-' + (atual.id || '')),
          sub: [nomeModo(modo), dt != null ? duracao(dt) : ''].filter(Boolean).join(' · '),
          estado: vivo ? tr('EM EXECUÇÃO') : tr('ENCERRADA'),
          tom: vivo ? 'aviso' : 'ok',
          linhas: linhasDoTerminal(),
          vivo,
          fechar: () => DS.fecharModal()
        }));
      }
      async function atualizar() {
        if (!corpo.isConnected) { encerrar(); return; }
        const lista = (window.PrumoConversasAoVivo || []).filter((x) => x.conversaId && x.conversaId === c.conversaId);
        const concluida = lista.find((x) => !x.emCurso);
        const emCursoAgora = lista.find((x) => x.emCurso);
        if (concluida) { atual = concluida; vivo = false; }
        else if (vivo) {
          // A cada segundo o modal recebe o que a janela do chat sabe agora: etapa, MCP, rota e duração.
          if (emCursoAgora) { atual = { ...atual, ...emCursoAgora, emCurso: true }; ausenteDesde = 0; }
          else if (!ausenteDesde) ausenteDesde = Date.now();
          else if (Date.now() - ausenteDesde > 15000 || Date.now() - inicio > limite) { vivo = false; atual = { ...c, emCurso: false, linhas: [] }; }
        }
        const r = await chamarSemAviso(() => api.agentesOrquestracoes(e.id));
        if (!corpo.isConnected) { encerrar(); return; }
        const listaOrq = r?.orquestracoes || [];
        orquestracao = orquestracaoDe(atual) || (c.orquestracaoId && listaOrq.find((o) => o.id === c.orquestracaoId)) || (c.conversaId && listaOrq.find((o) => o.conversaId === c.conversaId)) || null;
        desenhar();
        if (!vivo) encerrar();
      }
      function encerrar() { if (timer) clearInterval(timer); timer = null; }
      // Só o terminal: sem cartão branco, nota, JSON ou rodapé ao redor.
      const corpo = DS.modal((c.semTexto ? tr('Atendimento · ') : tr('Conversa · ')) + (c.agenteNome || c.agente), [terminal], { tamanho: 'md', semCasca: true });
      if (!corpo) return;
      desenhar();
      if (vivo) {
        timer = setInterval(() => { void atualizar(); }, 1000);
        void atualizar();
      } else {
        void chamarSemAviso(() => api.agentesOrquestracoes(e.id)).then((r) => {
          if (!corpo.isConnected) return;
          const listaOrq = r?.orquestracoes || [];
          orquestracao = (c.orquestracaoId && listaOrq.find((o) => o.id === c.orquestracaoId)) || (c.conversaId && listaOrq.find((o) => o.conversaId === c.conversaId)) || null;
          desenhar();
        });
      }
    }
    // Painel de atividades (v41): canvas com janelas de terminal ligadas pelos registros locais, atualizado ao vivo.
    async function activity() {
      brainPedido++;
      painelVivo?.parar();
      const host = h('div', { class: 'v36a-painel' });
      body.replaceChildren(host);
      let agentesDoPainel = [], dadosDoPainel = {};
      let conversasDoHistorico = [], historicoAtualizadoEm = 0;
      painelVivo = PrumoPainelAtividades.montar(host, {
        reduzido, ativo: () => activeTab === 'activity' && estado.aba === 'agentes' && estado.espaco?.id === e.id,
        // O recado do processo principal é do projeto; fora dele, o painel deste projeto não pinta nada.
        espacoId: () => e.id,
        aoAtualizar: dados => { dadosDoPainel = dados; agentesDoPainel = dados.agentes || agentesDoPainel; },
        carregar: async () => {
          const root = estado.root;
          const [hist, roster, execs, diagnosticos, sistema] = await Promise.all([root ? chamarSemAviso(() => api.historico(root, { limit: 1000 })) : null, chamarSemAviso(() => api.assistenteAgentes(e.id)), chamarSemAviso(() => api.execucoes({ espacoId: e.id, limite: 200 })), chamarSemAviso(() => api.agentesOrquestracoes(e.id)), chamarSemAviso(() => api.diagnostico())]);
          const agentes = roster?.agentes || [];
          const agora = Date.now();
          const investigacaoAtiva = (diagnosticos?.orquestracoes || []).some(o => o.estado === 'EXECUTANDO')
            || (execs?.execucoes || []).some(x => x.estado === 'EXECUTANDO');
          // O estado ao vivo não pode esperar dezenas de consultas de histórico: etapas locais podem terminar antes do próximo polling.
          if (!investigacaoAtiva || agora - historicoAtualizadoEm >= 10000) {
            const conversas = (await Promise.all(agentes.filter(a => !a.pessoal).map(a => chamarSemAviso(() => api.conversasListar(e.id, a.id)).then(l => (l || []).map(c => ({ ...c, fontes: (c.fontes || []).map(f => typeof f === 'string' ? f : f.rotulo), agenteNome: a.nome })))))).flat();
            conversasDoHistorico = conversas;
            historicoAtualizadoEm = agora;
          }
          const conversas = conversasDoHistorico.map(c => ({ ...c, fontes: [...(c.fontes || [])] }));
          // Conversas de agora, com o texto que acabou de passar pelo chat (só na memória desta janela): completam o registro gravado e não duplicam a mesma conversa.
          for (const v of window.PrumoConversasAoVivo || []) {
            const gravada = (v.conversaId && conversas.find(c => c.conversaId === v.conversaId)) || conversas.find(c => c.agente === v.agente && Math.abs(Date.parse(c.em) - Date.parse(v.em)) < 20000 && c.semTexto);
            if (gravada) {
              if (gravada.semTexto) Object.assign(gravada, { pergunta: v.pergunta, linhas: v.linhas, semTexto: false, orquestrou: v.orquestrou, conversaId: v.conversaId, orquestracaoId: v.orquestracaoId, mesa: v.mesa, inicio: v.inicio, fim: v.fim, passos: v.passos });
              if (v.emCurso) gravada.emCurso = true;
              // Dados técnicos da memória desta janela completam o registro gravado: modo, provedor, MCP, rota, orquestração e duração.
              for (const campo of ['provedor', 'mcp', 'rota', 'orquestracao', 'duracaoMs', 'mcpEstado']) if (v[campo] != null) gravada[campo] = v[campo];
              if (!gravada.passos?.length && v.passos?.length) gravada.passos = v.passos;
            } else if (!conversas.some(c => c.id === v.id || (v.conversaId && c.conversaId === v.conversaId))) conversas.push({ ...v, semTexto: false });
          }
          const avisos = [!hist ? tr('Histórico do núcleo indisponível.') : null, hist && !hist.complete ? tr('Histórico parcial: registros inválidos excluídos.') : null, !execs ? tr('Execuções indisponíveis.') : null].filter(Boolean);
          return { atividades: hist?.activities || [], conversas, colaboracao: diagnosticos?.colaboracao, auditoria: (sistema?.auditoria?.eventos || []).filter(x => !e.id || !x.espacoId || x.espacoId === e.id), agentes, provedores: roster?.provedores || [], execucoes: execs?.execucoes || [], orquestracoes: diagnosticos?.orquestracoes || [], totalExecucoes: execs?.total, avisos };
        },
        abrirAtividade: detalhesAtividade,
        abrirDiagnostico: ({ registro, etapa, agente }) => caixa(tr('Investigação: ') + agente, [
          note(tr('Execução observada. O Prumo não assume testes realizados nem correções que não constem do registro.')),
          DS.meta([['Operação', tr('diagnóstico local somente leitura')], ['Início', etapa?.inicio || registro.em], ['Fim', etapa?.fim || tr('Em andamento')], ['Estado', etapa?.estado || registro.estado],
            ['Fontes', etapa?.fontes?.join(', ') || tr('Não registradas')], ['Plataforma', tr('consulta local (não é execução de teste de dispositivo)')], ['Dispositivo', tr('não informado pelo executor')], ['Navegador', tr('não informado pelo executor')], ['Falha', etapa?.erro]], { linha: true }),
          (etapa?.fatos || []).length ? DS.bloco('Fatos registrados', h('ul', { class: 'ds-lista' }, etapa.fatos.slice(0, 12).map(f => h('li', { 'data-i18n-ignore': '' }, f)))) : null,
          registroBruto({ registro, etapa }),
          DS.rodape(button(tr('Abrir Logs'), abrirLogsDoModal))], { subtitulo: [DS.chip(etapa?.estado || registro.estado, tomDoEstado(etapa?.estado || registro.estado))] }),
        // Clicar num terminal: o mesmo formato de terminal, com o cabeçalho técnico e o registro em ordem.
        abrirTerminal: (f) => {
          const itens = f.detalhes?.length ? f.detalhes : (f.linhas || []).map(l => ({ hora: l.hora, tipo: 'acao', quem: '', texto: l.texto, estado: l.estado, notas: [l.extra].filter(Boolean) }));
          const t = f.tecnico, ms = (n) => n == null ? '' : n < 1000 ? Math.round(n) + ' ms' : (n / 1000).toFixed(1) + ' s';
          const linhas = [h('div', { class: 'conv-term-cmd', 'data-i18n-ignore': '' }, '$ prumo tty ' + slugDoTerminal(f.titulo) + ' --registros')];
          if (t) linhas.push(envDoTerminal([
            ['modo', t.modo], ['agente', t.agente], ['ia', t.ia], ['mcp', t.mcp], ['ferramentas', t.ferramentas.join(', ')],
            ['especialistas', t.etapas || 0], ['duracao', t.duracaoMs != null ? ms(t.duracaoMs) : ''], ['fontes', t.fontes.join(', ')],
            ['fluxo', (f.fluxo || []).map(e => e.nome).join(' → ')]
          ]));
          if (itens.length) {
            linhas.push(h('div', { class: 'conv-term-secao', 'data-i18n-ignore': '' }, tr('registro')));
            for (const it of itens) {
              const tom = tomDoEstado(it.estado);
              linhas.push(linhaDoTerminal({ hora: it.hora, ator: it.quem || tr('sistema'), papel: it.quem ? null : 'sistema', texto: it.texto,
                notas: [it.estado ? tr(it.estado) : '', ...(it.notas || [])], tom: ['ok', 'falha', 'aviso'].includes(tom) ? tom : null }));
            }
          } else linhas.push(linhaDoTerminal({ ator: tr('sistema'), papel: 'sistema', texto: tr('Ainda não há registro neste terminal.') }));
          DS.modal(tr('Terminal: ') + f.titulo, [
            janelaDoTerminal({ nome: 'prumo@' + slugDoTerminal(f.titulo), sub: f.sub || '', estado: f.vivo ? tr('ATIVO') : tr('ENCERRADO'), tom: f.vivo ? 'aviso' : 'ok', linhas, vivo: !!f.vivo, fechar: () => DS.fecharModal() })],
            { tamanho: 'md', semCasca: true });
        },
        // Clicar num agente: terminal com o histórico dele e as conversas reais com o Orchestrator e os outros agentes.
        abrirAgente: (ag, d) => {
          const nomeDe = id => (d.agentes.find(x => x.id === id)?.nome) || id;
          const hora = iso => iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
          const data = iso => iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
          const nomeFonte = x => typeof x === 'string' ? x : x.rotulo;
          const conversas = (d.conversas || []).filter(x => x.agente === ag.id);
          const msDuracao = (n) => n == null ? '' : n < 1000 ? Math.round(n) + ' ms' : (n / 1000).toFixed(1) + ' s';
          const participacoes = (d.orquestracoes || []).filter(o => o.agentes.includes(ag.id) || o.emExecucao === ag.id || o.responsavel === ag.id);
          const eventos = [];
          for (const c of conversas) {
            eventos.push({ em: c.em, ator: tr('Pessoa'), papel: 'pessoa', texto: c.semTexto ? tr('Atendimento sem texto persistido') : c.pergunta,
              notas: [data(c.em), c.modo === 'LOCAL' ? tr('resposta local') : c.modo === 'MESA' ? tr('mesa de IAs') : c.modo, c.fontes?.length ? tr('fontes: {f}', { f: c.fontes.map(nomeFonte).join(', ') }) : '', c.avaliacao ? tr('avaliação: {a}', { a: c.avaliacao }) : ''] });
            eventos.push({ em: c.fim || c.em, ator: nomeDe(ag.id), papel: 'agente', texto: c.semTexto ? tr('Sem resposta gravada') : ((c.linhas || []).join(' ') || tr('Sem resposta gravada')),
              notas: [tr('conversa {id}', { id: c.id }), c.semTexto ? tr('só metadados') : ''] });
          }
          const investigacoes = [];
          for (const o of (d.orquestracoes || [])) {
            const et = o.etapas.find(x => x.agente === ag.id), outros = o.agentes.filter(id => id !== ag.id);
            if (!et && o.emExecucao !== ag.id) continue;
            investigacoes.push(o);
            eventos.push({ em: et?.inicio || o.em, ator: 'Orchestrator → ' + nomeDe(ag.id), papel: 'orquestrador', texto: tr('pedido de consulta'),
              notas: [et ? tr(et.estado) : tr('Em análise'), et?.ordem ? tr('etapa {n}', { n: et.ordem }) : '', outros.length ? tr('na mesma investigação: {a}', { a: outros.map(nomeDe).join(', ') }) : ''] });
            if (et?.fim) eventos.push({ em: et.fim, ator: nomeDe(ag.id) + ' → Orchestrator', papel: 'agente', texto: (et.fatos || []).join(' · ') || (et.erro ? tr('falha: {erro}', { erro: et.erro }) : tr('resposta registrada')),
              notas: [tr(et.estado), msDuracao(et.duracaoMs), et.fontes?.length ? tr('fontes: {f}', { f: et.fontes.join(', ') }) : ''], tom: et.erro ? 'falha' : tomDoEstado(et.estado) === 'ok' ? 'ok' : 'aviso' });
          }
          // Participação sem etapa (por exemplo, o Orchestrator que assumiu a investigação) também é comunicação registrada.
          for (const o of participacoes) {
            if (o.etapas.some(x => x.agente === ag.id) || o.emExecucao === ag.id) continue;
            eventos.push({ em: o.em, ator: 'Orchestrator → ' + nomeDe(ag.id), papel: 'orquestrador', texto: o.responsavel === ag.id ? tr('assumiu a orquestração') : tr('pedido de consulta'), notas: [tr(o.estado), o.agentes.map(nomeDe).join(' → ')] });
          }
          eventos.sort((a, b) => String(a.em).localeCompare(String(b.em)));
          const trabalhando = d.ativos?.idsDosAgentes?.includes(ag.id);
          const linhas = [
            h('div', { class: 'conv-term-cmd', 'data-i18n-ignore': '' }, '$ prumo agente ' + slugDoTerminal(ag.id) + ' --registros'),
            envDoTerminal([['conversas', conversas.length], ['investigacoes', investigacoes.length], ['orquestracoes', participacoes.length],
              ['nao_uteis', conversas.filter(c => c.avaliacao === 'NAO_UTIL').length], ['estado', trabalhando ? tr('trabalhando agora') : tr('livre')]]),
            h('div', { class: 'conv-term-secao', 'data-i18n-ignore': '' }, tr('conversas e investigações'))
          ];
          if (!eventos.length) linhas.push(linhaDoTerminal({ ator: tr('sistema'), papel: 'sistema', texto: tr('Sem registros deste agente. Pergunte a ele na tela Início ou rode um diagnóstico.') }));
          for (const e of eventos) linhas.push(linhaDoTerminal({ hora: hora(e.em), ator: e.ator, papel: e.papel, texto: e.texto, notas: e.notas, tom: e.tom }));
          if (trabalhando) linhas.push(linhaDoTerminal({ hora: hora(new Date().toISOString()), ator: tr('agora'), papel: 'sistema', texto: tr('trabalhando; o painel acompanha em tempo real.'), tom: 'aviso' }));
          DS.modal(tr('Agente: ') + (ag.id === 'orquestrador' ? tr('Guia do sistema') : ag.nome), [
            janelaDoTerminal({ nome: 'prumo@agentes/' + slugDoTerminal(ag.id), sub: trabalhando ? tr('trabalhando agora') : tr('livre'), estado: trabalhando ? tr('EM EXECUÇÃO') : tr('LIVRE'), tom: trabalhando ? 'aviso' : 'ok', linhas, vivo: !!trabalhando, fechar: () => DS.fecharModal() })],
            { tamanho: 'md', semCasca: true });
        },
        abrirConversa: (c) => modalDaConversa(c, agentesDoPainel, dadosDoPainel),
        abrirExecucao: (x) => {
          // Aparelho e navegador vêm do que o runner declarou em resultado.ambientes; sem registro, o modal diz isso.
          const ambientes = x.resultado?.ambientes || [];
          const dispositivos = [...new Set(ambientes.map(a => a.dispositivo || a.projeto).filter(Boolean))];
          const navegadores = [...new Set(ambientes.map(a => [a.navegador, a.versaoDoNavegador].filter(Boolean).join(' ')).filter(Boolean))];
          const telas = [...new Set(ambientes.map(a => [a.viewport, a.plataforma].filter(Boolean).join(' · ')).filter(Boolean))];
          return caixa(tr('Execução {r}', { r: x.rotina }), [note(tr('Registro real do worker. Evidências e logs completos ficam em Testes › Runs.')),
            DS.meta([['Estado', x.resultado?.status || x.estado], ['Tipo', x.tipo], ['Ambiente', x.ambiente || tr('Não informado pelo executor')],
              ['Dispositivo', dispositivos.join(', ') || tr('não informado pelo executor')], ['Navegador', navegadores.join(', ') || tr('não informado pelo executor')],
              ...(telas.length ? [['Tela e plataforma', telas.join(' | ')]] : []),
              ['Início', x.inicio || x.iniciadoEm], ['Fim', x.termino || x.terminadoEm || tr('Em andamento')]], { linha: true }),
            registroBruto(x),
            DS.rodape(button(tr('Abrir Runs'), () => { DS.fecharModal(); void mostrar('runs'); }))], { subtitulo: [DS.chip(x.resultado?.status || x.estado, tomDoEstado(x.resultado?.status || x.estado))] });
        },
        abrirTela: (aba) => mostrar(aba)
      });
      // A central de eventos da janela (frontend/compartilhado/workerDaJanela.js) entrega aqui o estado gravado agora:
      // é o painel montado quem decide se ele está em cena e de que projeto é o registro.
      window.PrumoPainelAoVivo = (aviso) => painelVivo?.avanco(aviso);
    }
    void list();
  };

  // ---------------- Ajustes: Sistema (tema, idioma, cor) e Assistente (nome, estilo, voz, IA externa) ----------------
function montarPainelConfiguracoes() {
  const caixa = $('#controles');
  if (!caixa || caixa.querySelector('.ajustes-raiz')) return;
  const usuario = window.PrumoConta?.sessao?.()?.usuario;
  const conta = caixa.querySelector('[data-ajuste-conta]');
  const aparencia = [...caixa.children].filter(no => no !== conta);
  const fechar = () => {
    caixa.hidden = true;
    document.getElementById('ajustes')?.setAttribute('aria-expanded', 'false');
  };
  const abrirConta = () => { fechar(); window.PrumoConta?.abrirMinhaConta?.(); };
  const abrirPermissoes = () => {
    fechar();
    const gatilho = document.getElementById('chat-permissao');
    if (!gatilho?.isConnected) {
      avisar(tr('Abra o assistente para configurar as permissões dos agentes.'), true);
      return;
    }
    gatilho.click(); // A mesma janela de permissões do Orchestrator, com o aceite do núcleo.
  };
  const perfil = usuario ? h('button', {
    type: 'button', class: 'ajustes-avatar-botao', id: 'ajustes-avatar',
    'aria-label': tr('Minha conta'), title: tr('Minha conta'), onclick: abrirConta
  }, DS.avatar(usuario, { classe: 'ajustes-avatar-foto' })) : null;
  caixa.replaceChildren(h('div', { class: 'ajustes-raiz' },
    h('div', { class: 'ajustes-cab' },
      h('div', { class: 'ajustes-cab-inicio' },
        h('div', { class: 'ajustes-cab-icone', 'aria-hidden': 'true' }, DS.icone('engrenagem')),
        h('div', { class: 'ajustes-cab-titulos' },
          h('strong', {}, tr('Configurações')),
          h('span', { class: 'suave' }, tr('Seu espaço, do seu jeito.')))),
      h('div', { class: 'ajustes-cab-acoes' }, perfil,
        h('button', { type: 'button', class: 'ajustes-fechar',
          'aria-label': tr('Fechar'), title: tr('Fechar'), onclick: fechar }, DS.icone('fechar')))),
    h('div', { class: 'ajustes-conteudo' },
      h('section', { class: 'ajuste-secao ajuste-painel', 'data-painel': 'aparencia' },
        h('h3', { class: 'ajuste-titulo' }, tr('Aparência')), ...aparencia),
      conta ? h('section', { class: 'ajuste-secao ajuste-painel ajuste-conta-secao', 'data-painel': 'conta' },
        h('h3', { class: 'ajuste-titulo' }, tr('Conta')), conta) : null,
      usuario && window.PrumoConta?.pode?.('agentes') ?
        h('section', { class: 'ajuste-secao ajuste-painel ajuste-agentes-secao', 'data-painel': 'agentes' },
          h('h3', { class: 'ajuste-titulo' }, tr('Agentes')),
          h('button', { type: 'button', class: 'ajustes-abrir-permissoes', id: 'ajustes-permissoes', onclick: abrirPermissoes },
            h('span', { class: 'ajustes-permissoes-icone', 'aria-hidden': 'true' }, DS.icone('escudo')),
            h('span', { class: 'ajustes-permissoes-texto' },
              h('strong', {}, tr('Nível de permissão')),
              h('small', {}, tr('Defina como os agentes podem agir no projeto.'))),
            h('span', { class: 'ajustes-permissoes-seta', 'aria-hidden': 'true' }, DS.icone('seta')))) : null
    )
  ));
}

if (typeof montarControles === 'function') {
  const base = montarControles;
  montarControles = function () { base(); montarPainelConfiguracoes(); };
}
const corDoAvatar = nome => { let h = 0; for (const c of String(nome || '?')) h = (h * 31 + c.codePointAt(0)) % 5; return h + 1; };
/** Iniciais de um nome, para o avatar colorido de fallback. */
const iniciaisDeNome = nome => (String(nome || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('') || '?').toUpperCase();
/** Avatares públicos ({mime, base64}) por id de pessoa, montados a partir de api.chatUsuarios pelo fórum e pelos modais. */
const avataresCompartilhados = new Map();
const registrarAvatares = pessoas => { for (const p of Array.isArray(pessoas) ? pessoas : []) if (p && typeof p.id !== 'undefined') avataresCompartilhados.set(String(p.id), p.avatar || null); };
/** Blob URLs das fotos compartilhadas, com cache para o poller não recriar a cada render (chave: mime+tamanho+fim do base64). */
const urlsDeAvatar = new Map();
function urlDoAvatar(a) {
  const k = String(a.mime || '') + ':' + String(a.base64 || '').length + ':' + String(a.base64 || '').slice(-24);
  if (!urlsDeAvatar.has(k)) {
    try {
      const bin = atob(a.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      urlsDeAvatar.set(k, URL.createObjectURL(new Blob([bytes], { type: a.mime || 'image/png' })));
    } catch { return null; }
  }
  return urlsDeAvatar.get(k);
}
/**
 * Avatar de uma pessoa: foto compartilhada pelo backend quando existe; senão o avatar local do DS
 * (só quando a pessoa tem login/e-mail); senão iniciais coloridas. Sem URL.createObjectURL
 * (ambiente de teste), a foto degrada para as iniciais.
 */
const avatarDe = (pessoaBruta, classeBase) => {
  // A própria pessoa usa a foto guardada neste computador (figurinha, modelo ou imagem), mesmo sem tê-la compartilhado com o time.
  const eu = window.PrumoConta?.sessao?.()?.usuario;
  const ehEu = !!eu && !!pessoaBruta && typeof pessoaBruta === 'object' && pessoaBruta.id !== undefined && pessoaBruta.id !== null && String(pessoaBruta.id) === String(eu.id);
  const pessoa = ehEu ? { ...pessoaBruta, login: eu.login, email: eu.email, avatar: eu.avatar || pessoaBruta.avatar } : pessoaBruta;
  const nome = String((pessoa && typeof pessoa === 'object' ? pessoa.nome : pessoa) || '?');
  const base = classeBase || 'pr-chat-ava';
  const cor = ' pr-ava-' + corDoAvatar(nome);
  const foto = (pessoa && typeof pessoa === 'object' && (pessoa.avatar || (pessoa.id !== undefined && pessoa.id !== null && avataresCompartilhados.get(String(pessoa.id))))) || null;
  if (foto && typeof foto === 'object' && typeof foto.base64 === 'string' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = urlDoAvatar(foto);
    if (url) return h('span', { class: base + cor + ' com-foto', 'aria-hidden': 'true', 'data-i18n-ignore': '' }, h('img', { src: url, alt: '', draggable: 'false' }));
  }
  if (typeof DS.avatar === 'function' && pessoa && typeof pessoa === 'object' && (pessoa.login || pessoa.email))
    return DS.avatar(pessoa, { classe: base + cor });
  return h('span', { class: base + cor, 'aria-hidden': 'true', 'data-i18n-ignore': '' }, iniciaisDeNome(nome));
};
/** Texto de UI escrito por um agente: mostra o placeholder e troca pelo texto natural quando a resposta chega. */
const textoUi = (chave, placeholder, contexto) => {
  const no = h('span', { 'data-i18n-ignore': '' }, tr(placeholder));
  try {
    const promessa = api.uiTexto?.(chave, contexto);
    if (promessa && typeof promessa.then === 'function') void promessa.then(r => {
      const t = r?.data?.texto;
      if (t && no.isConnected) no.textContent = t;
    }).catch(() => {});
  } catch { /* o serviço de textos é opcional: o placeholder permanece */ }
  return no;
};
/** O fórum pede a troca para a aba de chat com uma conversa pendente; o escopo de abas.conversas registra o resolvedor. */
let abrirConversaPendente = null;
let trocarParaChat = null;
// Link de convite: o recado do processo principal chega aqui antes de o chat estar montado. A pendência é consumida
// na montagem (`montarChat`) e entregue direto quando o chat já está na tela.
let abrirConvitePendente = null;
let entregarConviteAoChat = null;
// Tickets usa esta porta para levar quem abriu o chamado para uma conversa privada:
// abre a direta, guarda a conversa como pendente e quem chama troca de aba — ao montar, o chat consome a pendência.
window.PrumoConversas = {
  chamarParaConversa: async (usuarioId) => {
    const r = await api.chatAbrirdireta(usuarioId).catch(() => ({ ok: false }));
    if (!r?.ok) return { ok: false, codigo: typeof r?.error === 'string' ? r.error : r?.error?.code || null };
    abrirConversaPendente = r.data?.id || null;
    return { ok: true, conversaId: abrirConversaPendente };
  },
  /** O id do convite que um link trouxe. Só aceita uuid; o que a pessoa pode ver e fazer é decidido no backend. */
  conviteDoLink: (conviteId) => {
    const id = String(conviteId || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return { ok: false, codigo: 'INVALID_ARGUMENTS' };
    abrirConvitePendente = id;
    entregarConviteAoChat?.(id);
    return { ok: true, conviteId: id };
  },
};
/** Vazio compacto no lugar do cartão grande: ícone, título, uma frase e, quando faz sentido, ações. */
const vazioConversas = ({ id, titulo, texto, acoes = [] }) => h('div', { class: 'pr-conv-vazio', id },
  h('span', { class: 'pr-conv-vazio-ic', 'aria-hidden': 'true' }, DS.icone('mensagem')),
  h('strong', {}, tr(titulo)),
  h('p', {}, typeof texto === 'string' ? tr(texto) : texto),
  acoes.filter(Boolean).length ? h('div', { class: 'pr-conv-vazio-acoes' }, ...acoes.filter(Boolean)) : null);
/** Contagem com singular e plural corretos: "1 comentário", "3 comentários". */
const contar = (n, singular, plural) => tr(n === 1 ? singular : plural, { n });

/** Trechos em linha do fórum: **negrito**, *itálico*, __sublinhado__, ~~tachado~~ e `código`, sempre como nós de texto criados por h(). */
const nosInlineDoForum = (texto) => {
  const fatia = String(texto ?? ''), nos = [];
  const marca = /(\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|`[^`\n]+`)/g;
  let ultimo = 0;
  for (const achado of fatia.matchAll(marca)) {
    if (achado.index > ultimo) nos.push(fatia.slice(ultimo, achado.index));
    const trecho = achado[0];
    if (trecho.startsWith('**')) nos.push(h('strong', {}, trecho.slice(2, -2)));
    else if (trecho.startsWith('__')) nos.push(h('u', {}, trecho.slice(2, -2)));
    else if (trecho.startsWith('~~')) nos.push(h('s', {}, trecho.slice(2, -2)));
    else if (trecho.startsWith('`')) nos.push(h('code', { class: 'pr-forum-codigo' }, trecho.slice(1, -1)));
    else nos.push(h('em', {}, trecho.slice(1, -1)));
    ultimo = achado.index + trecho.length;
  }
  if (ultimo < fatia.length) nos.push(fatia.slice(ultimo));
  return nos;
};
/** Blocos do fórum: parágrafos por linha, listas com "- ", citação com "> ", título com "# ", sem interpretar HTML. */
const textoFormatado = (texto) => {
  const blocos = [];
  let lista = null;
  const fecharLista = () => { if (lista) { blocos.push(lista); lista = null; } };
  for (const linha of String(texto ?? '').split('\n')) {
    const item = /^\s*[-*]\s+(.*)$/.exec(linha);
    if (item) {
      if (!lista) lista = h('ul', { class: 'pr-forum-lista' });
      lista.append(h('li', {}, ...nosInlineDoForum(item[1])));
      continue;
    }
    fecharLista();
    const citacao = /^\s*>\s?(.*)$/.exec(linha);
    if (citacao) { blocos.push(h('blockquote', { class: 'pr-forum-citacao' }, ...nosInlineDoForum(citacao[1]))); continue; }
    const titulo = /^#\s+(.*)$/.exec(linha);
    if (titulo) { blocos.push(h('h4', { class: 'pr-forum-titulo' }, ...nosInlineDoForum(titulo[1]))); continue; }
    if (!linha.trim()) { blocos.push(h('p', { class: 'pr-forum-linha-vazia' })); continue; }
    blocos.push(h('p', {}, ...nosInlineDoForum(linha)));
  }
  fecharLista();
  return blocos;
};
/** Marcas do editor: envolve a seleção ou prefixa a linha, devolvendo o texto e a nova seleção (testável sem DOM real). */
const formatarSelecao = (valor, inicio, fim, marca) => {
  const texto = String(valor ?? '');
  const de = Math.max(0, Math.min(Number(inicio) || 0, texto.length));
  const ate = Math.max(de, Math.min(Number(fim) || de, texto.length));
  const selecionado = texto.slice(de, ate);
  if (marca === '- ' || marca === '> ' || marca === '# ') {
    const inicioDaLinha = texto.lastIndexOf('\n', Math.max(0, de - 1)) + 1;
    return { texto: texto.slice(0, inicioDaLinha) + marca + texto.slice(inicioDaLinha), inicio: de + marca.length, fim: ate + marca.length };
  }
  return { texto: texto.slice(0, de) + marca + selecionado + marca + texto.slice(ate), inicio: de + marca.length, fim: ate + marca.length };
};

// O histórico é um log que se atualiza sozinho; a pessoa não pode perder a posição de leitura por causa do poll.
const historicoLongeDoFim = new WeakSet();
const vigiarFim = (el) => el.addEventListener('scroll', () => {
  const longe = el.scrollHeight - el.scrollTop - (el.clientHeight || 0) > 120;
  longe ? historicoLongeDoFim.add(el) : historicoLongeDoFim.delete(el);
});
const colarNoFim = (el) => { if (!historicoLongeDoFim.has(el)) el.scrollTop = el.scrollHeight; };

/** Conversas: o chat reúne o canal aberto do projeto, os grupos e as diretas; o fórum fica na aba ao lado. */
abas.conversas = async el => {
  if (!window.PrumoConta?.pode?.('conversas')) {
    el.append(DS.estadoTela('bloqueado', 'Sem acesso a Conversas', 'Seu papel não tem permissão para acessar Conversas. Peça acesso à Administração.', [], { id: 'conv-bloqueado' }));
    return;
  }
  const somenteLeitura = !!window.PrumoConta?.soVer?.('conversas');

  const painel = h('div', { id: 'conv-painel' });
  const montadores = {
    chat: c => montarChat(c, somenteLeitura),
    forum: c => montarForum(c, somenteLeitura),
  };
  // A seção é montada depois da consulta; falha vira um estado na própria área, com nova tentativa que a limpa antes de remontar.
  async function abrirSecao(k) {
    painel.replaceChildren();
    try { await montadores[k](painel); } catch {
      painel.replaceChildren(DS.estadoTela('erro', 'Não foi possível carregar esta seção', 'A consulta falhou e o motivo apareceu no aviso. Nada foi alterado.', [DS.acao('Tentar de novo', () => abrirSecao(k), { icone: 'atualizar' })], { id: 'conv-falha-' + k }));
    }
  }
  const nav = DS.abas(
    [['chat', 'Chat'], ['forum', 'Fórum']],
    'chat',
    abrirSecao,
    { id: 'conv-abas', rotulo: tr('Seções de Conversas'), painel },
  );
  // O fórum pede a troca para o chat por aqui (ex.: "Enviar mensagem" num post); o chat abre a conversa pendente ao montar.
  trocarParaChat = async () => {
    const abaChat = typeof nav.querySelector === 'function' ? nav.querySelector('[data-aba-ds="chat"]') : null;
    if (abaChat) abaChat.click(); else await abrirSecao('chat');
  };

  el.append(
    h('h1', { class: 'v36-sr' }, tr('Conversas')),
    somenteLeitura ? DS.notaPermissao('Modo somente leitura: seu papel permite consultar as conversas.') : null,
    nav,
    painel,
  );
  await montadores.chat(painel);
};

/** Chat unificado: canal aberto do projeto (comunidade), grupos e diretas no mesmo rail, com o fórum em outra aba. */
const montarChat = async (el, somenteLeitura) => {
  const projeto = estado.espaco;
  const LIMITE_TEXTO = 12000, LIMITE_NOME = 100, LIMITE_ANEXO = 700 * 1024, LIMITE_CONVERSAS = 100;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // Só estes valores viram atributo ou tom de chip; qualquer outro vindo do disco é descartado.
  const TIPOS = { PEDIDO: ['Pedido', 'info'], PROGRESSO: ['Progresso', 'info'], PERGUNTA: ['Pergunta', 'aviso'], IDEIA: ['Ideia', null], RESPOSTA: ['Resposta', 'ok'], CONCLUSAO: ['Conclusão', 'ok'], BLOQUEIO: ['Bloqueio', 'falha'] };
  const ORIGENS = { HUMANO: 'Pessoa', IA: 'IA', SISTEMA: 'Prumo' };
  // Figurinhas fixas; o backend só aceita estes ids. Os memes vêm primeiro e as clássicas ficam no fim, para as mensagens antigas continuarem válidas.
  const FIGURINHAS = {
    'na-minha-maquina': ['💻', 'Na minha máquina funciona'], 'culpa-do-cache': ['🧹', 'Culpado: o cache'],
    'nao-reproduzo': ['🤷', 'Não reproduzo'], 'bug-de-ambiente': ['🌡️', 'É bug de ambiente'],
    'calma-e-feature': ['🤡', 'Calma, é feature'], 'deploy-na-sexta': ['🧨', 'Deploy na sexta'],
    'ja-era': ['💀', 'Já era'], 'confia': ['🫡', 'Confia'],
    'cafe-primeiro': ['☕', 'Café primeiro'], 'ta-passando': ['🫠', 'Tá passando'],
    'so-falta-o-qa': ['🕵️', 'Só falta o QA'], 'mock-enganou': ['🎭', 'O mock enganou'],
    'bora-validar': ['🚀', 'Bora validar'], 'deu-pass': ['🎉', 'Deu PASS'], 'tudo-certo': ['💙', 'Tudo certo'],
    'olha-isso': ['👀', 'Olha isso'], 'bug-encontrado': ['🐛', 'Bug encontrado'], 'alvo': ['🎯', 'No alvo'],
  };
  const minhaId = String(window.PrumoConta?.sessao?.()?.usuario?.id || '');
  const meuNome = String(window.PrumoConta?.sessao?.()?.usuario?.nome || '');
  const canalDisponivel = !!projeto?.id;

  let conversas = [], mensagensCanal = [], mensagensPrivadas = [], selecionado = null, truncadoPrivado = false;
  // Páginas publicadas no canal de documentação vinculado ao canal aberto: { conversaId, canalId, projetoId, paginas[] }.
  let documentosDoCanal = null;
  // Convites de canal privado pendentes endereçados a mim; não depende de somenteLeitura (é nível de conta, não de tela).
  let meusConvites = [];
  let filtro = '', filtroTipo = 'TUDO', invalidasCanal = 0, erroCanal = '', erroPrivado = '';
  let poller = null, consultaMensagens = 0, assinaturaHistorico = '', gravando = false;

  const texto = (v, max) => String(v ?? '').slice(0, max);
  const dataDe = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? null : d; };
  const horaDe = iso => { const d = dataDe(iso); return d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''; };
  const idSelecionado = () => (selecionado?.tipo === 'PRIVADA' ? selecionado.id : null);
  const conversaSelecionada = () => conversas.find(c => c.id === idSelecionado()) || null;
  const nomeDaConversa = c => c.tipo === 'DIRETA' ? (c.membrosNomes?.[0] || 'Pessoa') : (c.nome || (c.tipo === 'CANAL' ? tr('Canal') : tr('Grupo')));
  /** O rótulo que distingue as conversas na lista: um canal diz se está aberto a todos ou só a convidados. */
  const rotuloDaConversa = c => (c.tipo === 'CANAL' ? (c.visibilidade === 'PUB' ? tr('Canal público') : tr('Canal privado')) : c.tipo === 'GRUPO' ? tr('Grupo') : tr('Direta'));
  const placeholderDoCampo = () => !selecionado ? tr('Escolha uma conversa para escrever') : selecionado.tipo === 'CANAL' ? tr('Escreva para o projeto') : tr('Escreva uma mensagem');

  /** As APIs do chat são opcionais no contrato da janela: sem elas a seção segue vazia em vez de quebrar. */
  async function chamar(nome, ...args) {
    if (typeof api[nome] !== 'function') return null;
    try { return await api[nome](...args); } catch (error) { return { ok: false, error }; }
  }

  /**
   * Nível de permissão dos agentes, uma linha curta acima do campo de mensagem: quem envia precisa saber se cada
   * ação do agente ainda pede o aceite na janela do Windows ou se o Modo Full está ligado. Só leitura — mudar o nível
   * é feito no Início, pela caixa nativa. Canal indisponível ou falha: a linha diz Manual, o padrão e o reserva.
   */
  async function atualizarNivel() {
    const resposta = await chamar('nivelPermissao');
    const resumo = resposta?.ok ? resposta.data : null;
    const full = resumo?.nivel === 'FULL';
    const frase = typeof resumo?.rotulo === 'string' ? resumo.rotulo.trim().slice(0, 200) : '';
    nivel.setAttribute('title', frase);
    nivel.setAttribute('aria-label', frase || tr('Nível de permissão dos agentes'));
    nivel.replaceChildren(DS.chip(full ? 'Modo Full' : 'Manual', full ? 'aviso' : null), frase ? h('span', { class: 'pr-chat-nivel-frase' }, tr(frase)) : null);
  }

  const historico = h('div', { class: 'pr-conv-historico', id: 'chat-historico', role: 'log', 'aria-live': 'polite', 'aria-label': tr('Mensagens da conversa'), tabindex: '0' });
  vigiarFim(historico);
  const lista = h('div', { class: 'pr-conv-lista', role: 'group', 'aria-label': tr('Conversas') });
  const filtros = h('div', { class: 'pr-conv-filtros', role: 'group', 'aria-label': tr('Filtrar por tipo') });
  const busca = DS.busca({ id: 'chat-busca', placeholder: tr('Buscar conversa'), rotulo: tr('Buscar conversas') });
  const cabeca = h('div', { class: 'pr-conv-cabeca' });
  const aviso = h('div', { class: 'pr-conv-aviso' });
  const campo = h('textarea', { id: 'chat-mensagem', maxlength: String(LIMITE_TEXTO), rows: '2', placeholder: tr('Escolha uma conversa para escrever'), 'aria-label': tr('Mensagem') });
  const arquivoInput = h('input', { type: 'file', id: 'chat-arquivo', class: 'pr-chat-oculto' });
  const nivel = h('div', { class: 'pr-chat-nivel', id: 'chat-nivel-permissao', role: 'status', 'aria-live': 'polite' });
  const lateral = h('aside', { class: 'pr-conv-lateral', id: 'chat-lateral', 'aria-label': tr('Conversas') });
  const tela = h('section', { class: 'pr-conv-tela pr-conv-chat', 'aria-label': tr('Chat') });

  const btnRailAbrir = h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova pr-conv-rail-abrir', id: 'conv-rail-abrir', title: tr('Mostrar lista'), 'aria-label': tr('Mostrar lista'), 'aria-controls': 'chat-lateral', hidden: true, onclick: () => alternarRail(true) }, DS.icone('seta'));
  const btnRailFechar = h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova pr-conv-rail-fechar', id: 'conv-rail-fechar', title: tr('Recolher lista'), 'aria-label': tr('Recolher lista'), 'aria-expanded': 'true', onclick: () => alternarRail(false) }, DS.icone('seta'));
  const nova = h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova', id: 'conv-nova', title: tr('Nova conversa'), 'aria-label': tr('Nova conversa'), disabled: somenteLeitura, onclick: () => abrirNovaConversa('pessoa') }, DS.icone('mais'));
  const contagemConvites = h('span', { class: 'pr-conv-qtd', id: 'conv-convites-contagem', hidden: true });
  const btnConvites = h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova pr-conv-acao-contador', id: 'conv-convites-botao', title: tr('Convites recebidos'), 'aria-label': tr('Convites recebidos'), onclick: () => abrirMeusConvites() }, DS.icone('pessoa'), contagemConvites);
  const btnEnviar = DS.acao('Enviar', () => enviarTextoAtual(), { id: 'chat-enviar', primaria: true, icone: 'mensagem', classe: 'pr-chat-enviar', desabilitado: somenteLeitura });

  // O seletor de figurinhas é um popover acima da barra; fechado, não ocupa a altura do compositor.
  const figPicker = h('div', { class: 'pr-chat-figpop', id: 'chat-fig-picker', role: 'menu', 'aria-label': tr('Figurinhas'), hidden: true },
    ...Object.entries(FIGURINHAS).map(([id, f]) => h('button', { type: 'button', class: 'pr-chat-pessoa', role: 'menuitem', onclick: () => void escolherFigurinha(id) },
      h('span', { class: 'pr-chat-fig-emoji', 'data-i18n-ignore': '', 'aria-hidden': 'true' }, f[0]),
      h('span', {}, h('b', { 'data-i18n-ignore': '' }, f[1]), h('small', {}, tr('Figurinha'))))));

  let aoEscolherArquivo = null;
  arquivoInput.addEventListener('change', () => { const f = arquivoInput.files?.[0]; arquivoInput.value = ''; if (f && aoEscolherArquivo) aoEscolherArquivo(f); });

  const blobParaBase64 = blob => new Promise((resolver, falhar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(String(leitor.result).split(',')[1] || '');
    leitor.onerror = () => falhar(leitor.error || new Error('Falha ao ler o arquivo.'));
    leitor.readAsDataURL(blob);
  });
  const arquivoParaAnexo = async (f, mime) => {
    if (f.size > LIMITE_ANEXO) { avisar(tr('Anexo acima de 700 KB; escolha um arquivo menor.'), true); return null; }
    const dados = await blobParaBase64(f);
    return { nome: String(f.name || 'arquivo').slice(0, 120), mime: mime || f.type || 'application/octet-stream', tamanho: f.size, dados };
  };

  /** Aceita só mensagens do canal bem formadas: conversa e id são UUID, tipo e origem conhecidos; o resto some da tela. */
  const KINDS = ['TEXTO', 'FIGURINHA', 'AUDIO', 'ARQUIVO', 'RUN'];
  const MIMES_DE_ANEXO = /^(audio\/|image\/|application\/|text\/)/;
  function confiavel(m) {
    if (!m || typeof m !== 'object' || typeof m.conversaId !== 'string' || !UUID.test(m.conversaId) || typeof m.id !== 'string' || !UUID.test(m.id)) return null;
    if (!Object.hasOwn(TIPOS, m.tipo) || !Object.hasOwn(ORIGENS, m.autor?.tipo) || !dataDe(m.em)) return null;
    const figurinha = typeof m.figurinha === 'string' && Object.hasOwn(FIGURINHAS, m.figurinha) ? m.figurinha : null;
    const a = m.anexo;
    const anexo = a && typeof a === 'object' && typeof a.dados === 'string' && a.dados && typeof a.nome === 'string' && a.nome && MIMES_DE_ANEXO.test(String(a.mime || ''))
      ? { nome: texto(a.nome, 120), mime: texto(a.mime, 80), tamanho: Number(a.tamanho) || 0, dados: a.dados } : null;
    const r = m.run;
    const run = r && typeof r === 'object' && UUID.test(String(r.runId || '')) && typeof r.titulo === 'string' && r.titulo
      ? { espacoId: texto(r.espacoId, 40), runId: texto(r.runId, 40), titulo: texto(r.titulo, 120), resumo: texto(r.resumo, 2000) } : null;
    const corpoPorKind = { FIGURINHA: figurinha, AUDIO: anexo && /^audio\//.test(anexo.mime), ARQUIVO: anexo && !/^audio\//.test(anexo.mime), RUN: run };
    const kind = KINDS.includes(m.kind) ? m.kind : 'TEXTO';
    // O kind declarado tem de trazer o próprio corpo: figurinha sem id conhecido é registro malformado, não mensagem vazia.
    if (kind !== 'TEXTO' && !corpoPorKind[kind]) return null;
    return {
      id: m.id, conversaId: m.conversaId, em: m.em, tipo: m.tipo, origem: m.autor.tipo,
      autor: texto(m.autor.nome, LIMITE_NOME) || 'Participante', destinatario: texto(m.destinatario, 80),
      kind, figurinha, anexo, run, texto: texto(m.texto, LIMITE_TEXTO),
    };
  }

  async function carregarConversas(silencioso = false) {
    const r = await chamar('chatConversas');
    if (!r) { conversas = []; return true; }
    if (!r.ok) { window.PrumoConta?.tratarErro?.(r?.error); if (!silencioso) avisar(textoErro(r?.error), true); return false; }
    conversas = (Array.isArray(r.data) ? r.data : []).filter(c => c && typeof c.id === 'string').slice(0, LIMITE_CONVERSAS);
    return true;
  }

  /** Diretório da instalação (id → nome), carregado uma vez para mostrar quem criou cada grupo. */
  let diretorioDePessoas = null, diretorioTentado = false;
  async function carregarDiretorio() {
    if (diretorioDePessoas || diretorioTentado) return diretorioDePessoas;
    diretorioTentado = true;
    const r = await chamar('chatUsuarios', '');
    if (r?.ok && Array.isArray(r.data)) {
      registrarAvatares(r.data);
      diretorioDePessoas = new Map(r.data.map(p => [String(p.id), String(p.nome || '')]));
    }
    return diretorioDePessoas;
  }
  const nomeDaPessoa = id => (!id ? 'Pessoa' : String(id) === minhaId ? tr('Você') : diretorioDePessoas?.get(String(id)) || 'Pessoa');

  /** Convites pendentes endereçados a mim, em qualquer canal: carrega sozinho, independente da conversa aberta. */
  async function carregarMeusConvites() {
    const r = await chamar('chatMeusconvites');
    meusConvites = r?.ok && Array.isArray(r.data) ? r.data : [];
    atualizarBadgeConvites();
  }
  function atualizarBadgeConvites() {
    const n = meusConvites.length;
    contagemConvites.hidden = !n;
    contagemConvites.textContent = String(n);
    btnConvites.title = n ? contar(n, '1 convite pendente', '{n} convites pendentes') : tr('Convites recebidos');
    btnConvites.setAttribute('aria-label', btnConvites.title);
  }
  /** Aceitar ou recusar um convite de canal: a pessoa convidada é a única que pode responder, e só enquanto pendente. */
  function abrirMeusConvites() {
    const lista = h('div', { class: 'pr-chat-pessoas', id: 'conv-meus-convites-lista' });
    function pintar() {
      lista.replaceChildren();
      if (!meusConvites.length) { lista.append(h('p', { class: 'pr-conv-nada' }, tr('Nenhum convite pendente.'))); return; }
      for (const c of meusConvites) {
        const validade = dataDe(c.expiraEm);
        lista.append(h('div', { class: 'pr-chat-pessoa', id: 'convite-' + c.id },
          avatarDe({ nome: c.convidadoPorNome, id: c.convidadoPor }, 'pr-chat-ava'),
          h('span', {},
            h('b', { 'data-i18n-ignore': '' }, c.convidadoPorNome),
            h('small', { 'data-i18n-ignore': '' }, c.natureza === 'grupo' ? tr('convidou você para o grupo "{nome}"', { nome: c.canalNome }) : tr('convidou você para o canal "{nome}"', { nome: c.canalNome })),
            validade ? h('small', { class: 'suave' }, tr('Válido até {data}', { data: validade.toLocaleDateString() })) : null),
          h('span', { class: 'pr-chat-acoes-msg' },
            DS.acao('Recusar', () => void responder(c, 'RECUSADO'), { id: 'convite-' + c.id + '-recusar', compacto: true }),
            DS.acao('Aceitar', () => void responder(c, 'ACEITO'), { id: 'convite-' + c.id + '-aceitar', primaria: true, compacto: true }))));
      }
    }
    async function responder(c, resposta) {
      const r = await chamar('chatConviteresponder', c.id, resposta);
      if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      await carregarMeusConvites();
      pintar();
      if (resposta === 'ACEITO') { await carregarConversas(true); desenharLista(); avisar(c.natureza === 'grupo' ? tr('Convite aceito: você entrou no grupo.') : tr('Convite aceito: você entrou no canal.')); }
      else avisar(tr('Convite recusado.'));
    }
    pintar();
    DS.modal(tr('Convites recebidos'), [lista], { tamanho: 'sm' });
  }
  /**
   * O convite que chegou por link. A conversa, quem convidou e a validade vêm do backend, já conferidos contra a
   * sessão: quem não foi convidado recebe uma recusa e não vê nada daqui. Aceitar e recusar são o mesmo caminho da
   * caixa de convites — nada neste fluxo entra na conversa sem a resposta da pessoa.
   */
  async function abrirConviteDoLink(conviteId) {
    const r = await chamar('chatConviteabrir', conviteId);
    if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
    const c = r.data || {};
    const validade = dataDe(c.expiraEm);
    if (c.estado !== 'PENDENTE') {
      // Link reutilizado: o convite já teve destino. Dizer o estado real é melhor do que abrir uma caixa sem saída.
      if (c.jaParticipo) { await selecionarDoConvite(c); return; }
      avisar(c.estado === 'EXPIRADO' ? tr('Este convite expirou: peça um novo a quem convidou.')
        : c.estado === 'CANCELADO' ? tr('Este convite foi cancelado por quem convidou.')
          : tr('Este convite já foi respondido.'), true);
      return;
    }
    const corpo = h('div', { class: 'pr-chat-pessoas', id: 'conv-convite-link-corpo' },
      avatarDe({ nome: c.convidadoPorNome, id: c.convidadoPor }, 'pr-chat-ava'),
      h('span', {},
        h('b', { 'data-i18n-ignore': '' }, c.convidadoPorNome),
        h('small', { 'data-i18n-ignore': '' }, c.natureza === 'grupo' ? tr('convidou você para o grupo "{nome}"', { nome: c.conversaNome }) : tr('convidou você para o canal "{nome}"', { nome: c.conversaNome })),
        validade ? h('small', { class: 'suave' }, tr('Válido até {data}', { data: validade.toLocaleDateString() })) : null,
        h('small', {}, tr('Aceitar libera esta conversa; ler e escrever dependem da sua permissão em Conversas.'))),
      h('span', { class: 'pr-chat-acoes-msg' },
        DS.acao('Recusar', () => void responderConviteDoLink(c, 'RECUSADO'), { id: 'conv-convite-link-recusar', compacto: true }),
        DS.acao('Aceitar', () => void responderConviteDoLink(c, 'ACEITO'), { id: 'conv-convite-link-aceitar', primaria: true, compacto: true })));
    DS.modal(c.natureza === 'grupo' ? tr('Convite para o grupo') : tr('Convite para o canal'), [corpo], { tamanho: 'sm' });
  }
  /** Responder o convite do link: o aceite é o que abre a conversa, e a tela vai direto nela. */
  async function responderConviteDoLink(c, resposta) {
    const r = await chamar('chatConviteresponder', c.conviteId, resposta);
    DS.fecharModal();
    if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
    await carregarMeusConvites();
    await carregarConversas(true);
    if (resposta === 'RECUSADO') { desenharLista(); avisar(tr('Convite recusado.')); return; }
    await selecionarDoConvite(c);
    avisar(c.natureza === 'grupo' ? tr('Convite aceito: você entrou no grupo.') : tr('Convite aceito: você entrou no canal.'));
  }
  /** Depois de aceitar (ou ao reabrir o link de quem já participa), a conversa entra na tela. */
  async function selecionarDoConvite(c) {
    desenharLista();
    if (!conversas.some(x => x.id === c.conversaId)) return;
    selecionado = { tipo: 'PRIVADA', id: c.conversaId };
    desenhar();
    await carregarMensagensPrivadas();
  }
  /** Convidar com confirmação, acompanhar o estado de cada convite e remover membro: só quem criou o canal ou o grupo gerencia. */
  function gerenciarConvitesDoCanal(c) {
    let convitesDoCanal = [];
    const emGrupo = c.tipo === 'GRUPO';
    const ROTULO_ESTADO = { PENDENTE: ['Pendente', 'aviso'], ACEITO: ['Aceito', 'ok'], RECUSADO: ['Recusado', null], CANCELADO: ['Cancelado', null], EXPIRADO: ['Expirado', null] };
    const listaConvites = h('div', { class: 'pr-chat-pessoas', id: 'conv-gerir-convites-lista' });
    const listaMembros = h('div', { class: 'pr-chat-pessoas', id: 'conv-gerir-membros-lista' });
    const busca = DS.busca({ id: 'conv-convidar-busca', placeholder: tr('Nome, login ou e-mail'), rotulo: tr('Buscar pessoa para convidar') });
    const resultados = h('div', { class: 'pr-chat-pessoas', id: 'conv-convidar-resultados' });

    async function carregarConvites() {
      const r = await chamar('chatCanalconvites', c.id);
      convitesDoCanal = r?.ok && Array.isArray(r.data) ? r.data : [];
      pintarConvites();
    }
    function pintarConvites() {
      listaConvites.replaceChildren();
      if (!convitesDoCanal.length) { listaConvites.append(h('p', { class: 'pr-conv-nada' }, tr('Nenhum convite enviado ainda.'))); return; }
      for (const cv of convitesDoCanal) {
        const [rotulo, tom] = ROTULO_ESTADO[cv.estado] || [cv.estado, null];
        const validade = dataDe(cv.expiraEm);
        const acoesConvite = [];
        if (cv.estado === 'PENDENTE') {
          // O link abre o Prumo da pessoa convidada já neste convite; sem sessão na conta certa, o backend recusa.
          acoesConvite.push(DS.acao('Copiar link', async () => {
            try { await navigator.clipboard.writeText(cv.link || cv.id); avisar(tr('Link copiado: abre o Prumo dela neste convite, só para esta pessoa e só até a validade.')); }
            catch { avisar(tr('Não foi possível copiar; envie o convite por aqui mesmo.'), true); }
          }, { id: 'convite-canal-' + cv.id + '-copiar', compacto: true }));
          acoesConvite.push(DS.acao('Cancelar', async () => {
            const r = await chamar('chatConvitecancelar', cv.id);
            if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
            await carregarConvites();
          }, { id: 'convite-canal-' + cv.id + '-cancelar', compacto: true }));
        }
        listaConvites.append(h('div', { class: 'pr-chat-pessoa', id: 'convite-canal-' + cv.id },
          avatarDe({ nome: cv.convidadoNome, id: cv.convidadoId }, 'pr-chat-ava'),
          h('span', {},
            h('b', { 'data-i18n-ignore': '' }, cv.convidadoNome),
            h('small', {}, DS.chip(rotulo, tom)),
            validade ? h('small', { class: 'suave' }, tr('Até {data}', { data: validade.toLocaleDateString() })) : null),
          acoesConvite.length ? h('span', { class: 'pr-chat-acoes-msg' }, ...acoesConvite) : null));
      }
    }
    async function pintarMembros() {
      listaMembros.replaceChildren();
      const r = await chamar('chatUsuarios', '');
      const porId = new Map((r?.ok && Array.isArray(r.data) ? r.data : []).map(p => [p.id, p]));
      const membros = (c.membros || []).filter(id => id !== minhaId);
      if (!membros.length) { listaMembros.append(h('p', { class: 'pr-conv-nada' }, emGrupo ? tr('Só você está neste grupo.') : tr('Só você está neste canal.'))); return; }
      for (const id of membros) {
        const p = porId.get(id) || { id, nome: nomeDaPessoa(id) };
        listaMembros.append(h('div', { class: 'pr-chat-pessoa', id: 'membro-' + id },
          avatarDe(p, 'pr-chat-ava'),
          h('span', {}, h('b', { 'data-i18n-ignore': '' }, p.nome)),
          DS.acao('Remover', async () => {
            const r2 = await chamar('chatCanalremovermembro', c.id, id);
            if (!r2?.ok) { window.PrumoConta?.tratarErro?.(r2?.error); avisar(textoErro(r2?.error), true); return; }
            c.membros = r2.data.membros;
            await pintarMembros();
            await carregarConversas(true); desenharCabeca();
            avisar(emGrupo ? tr('Pessoa removida do grupo.') : tr('Pessoa removida do canal.'));
          }, { id: 'membro-' + id + '-remover', compacto: true, icone: 'lixeira' })));
      }
    }
    let temporizador = null, consultaPessoas = 0;
    const procurar = async () => {
      const consulta = ++consultaPessoas;
      const r = await chamar('chatUsuarios', busca.input.value.trim());
      // A busca vazia disparada ao abrir a aba pode responder depois de uma busca já digitada e sobrescrever
      // o resultado certo com a lista inteira; só a última consulta pintada vale.
      if (consulta !== consultaPessoas) return;
      const pessoas = (r?.ok && Array.isArray(r.data) ? r.data : [])
        .filter(p => p && p.id !== minhaId && p.nome && !c.membros.includes(p.id) && !convitesDoCanal.some(cv => cv.convidadoId === p.id && cv.estado === 'PENDENTE'));
      registrarAvatares(pessoas);
      resultados.replaceChildren(...pessoas.map(p => h('button', { type: 'button', class: 'pr-chat-pessoa', onclick: async () => {
        const r2 = await chamar('chatCanalconvite', c.id, p.id);
        if (!r2?.ok) { window.PrumoConta?.tratarErro?.(r2?.error); avisar(textoErro(r2?.error), true); return; }
        busca.input.value = ''; resultados.replaceChildren();
        await carregarConvites();
        avisar(tr('Convite enviado: a pessoa precisa aceitar para entrar.'));
      } }, avatarDe(p, 'pr-chat-ava'), h('span', {}, h('b', { 'data-i18n-ignore': '' }, p.nome), h('small', { 'data-i18n-ignore': '' }, p.email || p.login || '')))));
      if (!pessoas.length) resultados.append(h('p', { class: 'pr-conv-nada' }, tr('Nenhuma pessoa encontrada.')));
    };
    busca.input.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(procurar, 250); });

    const [abasModal, area] = DS.abasModal([
      ['convidar', 'Convidar', null, async () => { void procurar(); return [h('div', { class: 'pr-conv-modal-form' }, h('p', { class: 'ds-desc' }, tr('A pessoa recebe um convite pendente e só entra depois de aceitar.')), busca.no, resultados)]; }],
      ['convites', 'Convites', null, async () => { await carregarConvites(); return [listaConvites]; }],
      ['membros', 'Membros', null, async () => { await pintarMembros(); return [listaMembros]; }],
    ], 'convidar');
    DS.modal(emGrupo ? tr('Convites e membros do grupo') : tr('Convites e membros do canal'), [abasModal, area], { tamanho: 'sm' });
  }

  async function carregarCanal({ silencioso = false } = {}) {
    if (!canalDisponivel) return true;
    const r = await chamar('conversasMensagens', projeto.id);
    if (!r) { mensagensCanal = []; return true; }
    if (!r.ok || !Array.isArray(r.data?.mensagens)) {
      window.PrumoConta?.tratarErro?.(r?.error);
      erroCanal = textoErro(r?.error);
      if (!silencioso) avisar(erroCanal, true);
      return false;
    }
    const lidas = r.data.mensagens.map(confiavel);
    mensagensCanal = lidas.filter(Boolean).sort((a, b) => a.em.localeCompare(b.em));
    invalidasCanal = lidas.length - mensagensCanal.length + (Number(r.data.invalidas) || 0);
    erroCanal = '';
    aviso.replaceChildren(invalidasCanal ? DS.alerta(tr('{n} registro(s) inválido(s) foram ignorados.', { n: invalidasCanal }), 'aviso') : '');
    return true;
  }

  async function carregarMensagensPrivadas(silencioso = false) {
    const id = idSelecionado(); const consulta = ++consultaMensagens;
    if (!id) { mensagensPrivadas = []; assinaturaHistorico = ''; desenharHistorico(); return true; }
    const r = await chamar('chatMensagens', id);
    if (consulta !== consultaMensagens || id !== idSelecionado() || !historico.isConnected) return false;
    if (!r) { mensagensPrivadas = []; assinaturaHistorico = ''; desenharHistorico(); return true; }
    if (!r.ok) {
      window.PrumoConta?.tratarErro?.(r?.error);
      erroPrivado = textoErro(r?.error);
      if (!silencioso) { avisar(erroPrivado, true); assinaturaHistorico = ''; desenharHistorico(); }
      return false;
    }
    erroPrivado = '';
    mensagensPrivadas = Array.isArray(r.data?.mensagens) ? r.data.mensagens : [];
    truncadoPrivado = !!r.data?.truncado;
    desenharHistorico();
    return true;
  }

  async function enviarCanal(corpo) {
    if (!projeto?.id) return false;
    // O canal é uma comunidade única: as mensagens novas continuam no último fio do projeto, e a tela as lê como um feed só.
    const conversaId = mensagensCanal.at(-1)?.conversaId || crypto.randomUUID();
    const r = await chamar('conversasEnviar', { espacoId: projeto.id, conversaId, destinatario: 'Equipe', tipo: 'IDEIA', ...corpo });
    if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return false; }
    if (corpo.texto) campo.value = '';
    await carregarCanal();
    desenhar();
    campo.focus?.();
    return true;
  }

  async function enviarPrivado(corpo) {
    const id = idSelecionado();
    if (!id) return false;
    const r = await chamar('chatEnviar', { conversaId: id, ...corpo });
    if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return false; }
    if (corpo.texto) campo.value = '';
    await carregarConversas(true);
    desenharLista(); desenharCabeca();
    await carregarMensagensPrivadas();
    return true;
  }

  /** Para onde o compositor manda agora: o canal aberto do projeto ou a conversa escolhida no rail; sem destino, nada sai. */
  function destinoDoEnvio() {
    if (selecionado?.tipo === 'CANAL') return projeto?.id ? 'canal' : null;
    if (selecionado?.tipo === 'PRIVADA') return idSelecionado();
    return null;
  }

  /** Único caminho de envio da tela: texto, figurinha, anexo, áudio e run valem no canal do projeto e na conversa privada. */
  async function enviar(corpo) {
    if (somenteLeitura) { avisar(tr('Seu papel permite somente visualizar Conversas.'), true); return false; }
    if (!destinoDoEnvio()) { avisar(tr('Abra uma conversa à esquerda para enviar.'), true); return false; }
    return selecionado?.tipo === 'CANAL' ? enviarCanal(corpo) : enviarPrivado(corpo);
  }

  async function enviarTextoAtual() {
    const corpo = campo.value.trim();
    if (!corpo) { avisar(tr('Escreva uma mensagem antes de enviar.'), true); return; }
    await enviar({ texto: corpo });
  }

  // Áudio gravado no microfone do computador.
  let midiaStream = null, gravador = null, geracaoAudio = 0, preparandoAudio = false;
  function descartarGravacao() {
    geracaoAudio++; preparandoAudio = false; gravando = false;
    if (gravador) { gravador.onstop = null; try { if (gravador.state !== 'inactive') gravador.stop(); } catch { /* já encerrado */ } }
    midiaStream?.getTracks().forEach(pista => pista.stop());
    midiaStream = null; gravador = null;
    btnAudio.replaceChildren(DS.icone('pulso'), ' ' + tr('Áudio'));
    campo.placeholder = placeholderDoCampo();
  }
  const btnAudio = DS.acao('Áudio', () => { if (gravando) pararGravacao(); else void iniciarGravacao(); }, { id: 'chat-audio', icone: 'pulso', desabilitado: somenteLeitura });
  async function iniciarGravacao() {
    if (somenteLeitura || !destinoDoEnvio()) { avisar(tr('Abra uma conversa à esquerda para enviar.'), true); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { avisar(tr('Gravação de áudio não disponível neste ambiente.'), true); return; }
    if (preparandoAudio || gravando) return;
    preparandoAudio = true; const geracao = ++geracaoAudio; const destino = destinoDoEnvio();
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { if (geracao === geracaoAudio) { preparandoAudio = false; avisar(tr('Não foi possível acessar o microfone neste computador.'), true); } return; }
    if (geracao !== geracaoAudio || !historico.isConnected || destino !== destinoDoEnvio()) { stream.getTracks().forEach(pista => pista.stop()); if (geracao === geracaoAudio) preparandoAudio = false; return; }
    preparandoAudio = false; midiaStream = stream;
    const partes = [];
    try {
      const recorder = new MediaRecorder(stream); gravador = recorder;
      recorder.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(pista => pista.stop());
        if (geracao !== geracaoAudio || !historico.isConnected || destino !== destinoDoEnvio()) return;
        const blob = new Blob(partes, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;
        const anexo = await arquivoParaAnexo(new File([blob], 'audio-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.webm', { type: blob.type }));
        if (anexo && geracao === geracaoAudio && historico.isConnected && destino === destinoDoEnvio()) await enviar({ anexo });
      };
      recorder.start();
    } catch {
      descartarGravacao(); avisar(tr('Não foi possível acessar o microfone neste computador.'), true); return;
    }
    gravando = true;
    btnAudio.textContent = '';
    btnAudio.append(DS.icone('pausa'), document.createTextNode(' ' + tr('Parar áudio')));
    campo.placeholder = tr('Gravando áudio… clique em Parar áudio para enviar.');
  }
  function pararGravacao() {
    gravando = false;
    btnAudio.replaceChildren(DS.icone('pulso'), document.createTextNode(' ' + tr('Áudio')));
    campo.placeholder = placeholderDoCampo();
    try { gravador?.stop(); } catch { /* já parado */ }
  }

  // Edição em linha da própria mensagem: uma por vez, sem sair do histórico.
  let mensagemEmEdicao = null;

  function conteudoDe(m) {
    if (m.kind === 'FIGURINHA') {
      const f = FIGURINHAS[m.figurinha] || ['✨', 'Figurinha'];
      return h('div', { class: 'pr-chat-fig' },
        h('span', { 'data-i18n-ignore': '', 'aria-hidden': 'true' }, f[0]),
        h('span', {}, h('b', { 'data-i18n-ignore': '' }, f[1]), h('small', {}, tr('Figurinha'))));
    }
    if (m.kind === 'AUDIO' && m.anexo) {
      const url = 'data:' + m.anexo.mime + ';base64,' + m.anexo.dados;
      return h('div', { class: 'pr-chat-anexo' },
        h('audio', { controls: true, preload: 'metadata', src: url }),
        m.texto ? h('p', { class: 'pr-chat-texto', 'data-i18n-ignore': '' }, m.texto) : null);
    }
    if (m.kind === 'ARQUIVO' && m.anexo) {
      const url = 'data:' + m.anexo.mime + ';base64,' + m.anexo.dados;
      const link = h('a', { href: url, download: m.anexo.nome }, m.anexo.nome);
      return h('div', { class: 'pr-chat-anexo' },
        /^image\//.test(m.anexo.mime) ? h('img', { src: url, alt: m.anexo.nome }) : null,
        h('div', {}, h('span', { class: 'pr-chat-meta' }, DS.icone('arquivo'), link), m.texto ? h('p', { class: 'pr-chat-texto', 'data-i18n-ignore': '' }, m.texto) : null));
    }
    if (m.kind === 'RUN' && m.run) {
      return h('div', { class: 'pr-chat-run' },
        h('b', { 'data-i18n-ignore': '' }, '🧪 ' + m.run.titulo),
        h('p', { 'data-i18n-ignore': '' }, m.run.resumo),
        m.texto ? h('p', { 'data-i18n-ignore': '' }, m.texto) : null);
    }
    return h('p', { class: 'pr-chat-texto', 'data-i18n-ignore': '' }, m.texto || '');
  }

  function mensagemDoCanal(m) {
    const minha = m.origem === 'HUMANO' && !!meuNome && m.autor === meuNome;
    const [rotuloTipo, tomTipo] = TIPOS[m.tipo];
    return h('article', { class: 'pr-conv-msg', 'data-origem': m.origem, 'data-minha': minha ? 'sim' : null },
      avatarDe({ nome: m.autor }, 'pr-conv-ava'),
      h('div', { class: 'pr-conv-balao' },
        h('div', { class: 'pr-conv-meta' },
          h('strong', { 'data-i18n-ignore': '' }, m.autor),
          DS.chip(ORIGENS[m.origem], m.origem === 'IA' ? 'info' : null),
          DS.chip(rotuloTipo, tomTipo),
          h('time', { datetime: m.em }, horaDe(m.em))),
        // A mensagem de texto do canal mantém a classe própria da tela; figurinha, áudio, anexo e run usam o mesmo corpo do chat.
        m.kind === 'TEXTO' ? h('p', { class: 'pr-conv-texto', 'data-i18n-ignore': '' }, m.texto) : conteudoDe(m)));
  }

  function editorDaMensagem(m) {
    const editor = h('textarea', { id: 'chat-editar-' + m.id, class: 'pr-chat-editar', rows: '2', maxlength: String(LIMITE_TEXTO), 'aria-label': tr('Editar mensagem') });
    editor.value = String(m.texto || '');
    editor.disabled = somenteLeitura;
    editor.focus?.();
    editor.addEventListener?.('keydown', e => {
      if (e.key === 'Escape') { mensagemEmEdicao = null; desenharHistorico(); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void salvarEdicao(m, editor); }
    });
    const salvar = DS.acao('Salvar', () => salvarEdicao(m, editor), { id: 'chat-editar-salvar', primaria: true });
    const cancelar = DS.acao('Cancelar', () => { mensagemEmEdicao = null; desenharHistorico(); }, { id: 'chat-editar-cancelar' });
    return h('div', { class: 'pr-chat-editar-area' }, editor, h('div', { class: 'pr-chat-editar-acoes' }, cancelar, salvar));
  }

  async function salvarEdicao(m, editor) {
    const novo = String(editor.value || '').trim();
    if (!novo) { avisar(tr('Escreva a mensagem antes de salvar.'), true); return false; }
    if (novo === String(m.texto || '').trim()) { mensagemEmEdicao = null; desenharHistorico(); return true; }
    const r = await chamar('chatMensagemeditar', idSelecionado(), m.id, novo);
    if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return false; }
    mensagemEmEdicao = null;
    await carregarMensagensPrivadas();
    return true;
  }

  function confirmarRemocaoDaMensagem(m) {
    const confirmar = DS.acao('Remover mensagem', async () => {
      const r = await chamar('chatMensagemapagar', idSelecionado(), m.id);
      if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      await carregarMensagensPrivadas();
    }, { id: 'chat-remover-confirmar', primaria: true, icone: 'lixeira' });
    DS.modal(tr('Remover esta mensagem?'), [
      h('p', { class: 'ds-desc' }, tr('O conteúdo sai para todas as pessoas e fica no histórico o marcador "Mensagem removida". As outras mensagens não mudam.')),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'chat-remover-cancelar' }), confirmar),
    ]);
  }

  function mensagemPrivada(m) {
    const minha = !!minhaId && m.autor?.id === minhaId;
    const removida = !!m.apagadaEm;
    const acoes = minha && !somenteLeitura && !removida && mensagemEmEdicao !== m.id
      ? h('span', { class: 'pr-chat-acoes-msg' },
          m.kind === 'TEXTO' ? h('button', { type: 'button', class: 'ds-icone-btn pr-chat-acao-msg', id: 'chat-editar-' + m.id + '-botao', title: tr('Editar mensagem'), 'aria-label': tr('Editar mensagem'),
            onclick: () => { mensagemEmEdicao = m.id; desenharHistorico(); } }, DS.icone('editar')) : null,
          h('button', { type: 'button', class: 'ds-icone-btn pr-chat-acao-msg', id: 'chat-apagar-' + m.id, title: tr('Remover mensagem'), 'aria-label': tr('Remover mensagem'),
            onclick: () => confirmarRemocaoDaMensagem(m) }, DS.icone('lixeira')))
      : null;
    return h('article', { class: 'pr-chat-msg', 'data-minha': minha ? 'sim' : null, 'data-removida': removida ? 'sim' : null },
      avatarDe(m.autor, 'pr-chat-ava'),
      h('div', { class: 'pr-chat-corpo' },
        h('div', { class: 'pr-chat-meta' },
          h('strong', { 'data-i18n-ignore': '' }, minha ? tr('Você') : String(m.autor?.nome || 'Pessoa')),
          h('time', { datetime: m.em }, horaDe(m.em)),
          !removida && m.editadoEm ? h('span', { class: 'pr-chat-editada' }, tr('editada')) : null,
          acoes),
        removida ? h('p', { class: 'pr-chat-removida' }, tr('Mensagem removida'))
          : mensagemEmEdicao === m.id ? editorDaMensagem(m) : conteudoDe(m)));
  }

  function vazioDoChat() {
    if (selecionado?.tipo === 'CANAL') return vazioConversas({ id: 'chat-vazio', titulo: tr('Nenhuma mensagem no canal'), texto: tr('Publique a primeira mensagem para o projeto.') });
    if (selecionado?.tipo === 'PRIVADA') return vazioConversas({ id: 'chat-vazio', titulo: tr('Nenhuma mensagem ainda'), texto: tr('Escreva a primeira mensagem abaixo.') });
    return vazioConversas({
      id: 'chat-vazio', titulo: tr('Escolha uma conversa'), texto: tr('Selecione uma conversa à esquerda ou comece uma nova.'),
      acoes: [
        DS.acao('Conversa direta', () => abrirNovaConversa('pessoa'), { id: 'chat-vazio-direta', icone: 'pessoa', desabilitado: somenteLeitura }),
        DS.acao('Criar grupo', () => abrirNovaConversa('grupo'), { id: 'chat-vazio-grupo', icone: 'mais', primaria: true, desabilitado: somenteLeitura }),
      ],
    });
  }

  function desenharHistorico() {
    const itens = selecionado?.tipo === 'CANAL' ? mensagensCanal : selecionado?.tipo === 'PRIVADA' ? mensagensPrivadas : [];
    const assinatura = (selecionado?.tipo || 'nenhum') + '|' + (idSelecionado() || '') + '|' + mensagemEmEdicao
      + '|' + itens.map(m => [m.id, m.kind || 'TEXTO', m.editadoEm || '', m.apagadaEm || '', String(m.texto || '').length].join(',')).join('|')
      + '|' + (selecionado?.tipo === 'CANAL' ? erroCanal : erroPrivado) + '|' + (selecionado?.tipo === 'PRIVADA' && truncadoPrivado);
    if (assinatura === assinaturaHistorico) return;
    assinaturaHistorico = assinatura;
    historico.replaceChildren();
    const erro = selecionado?.tipo === 'CANAL' ? erroCanal : selecionado?.tipo === 'PRIVADA' ? erroPrivado : '';
    if (erro && !itens.length) {
      historico.append(DS.estadoTela('erro', 'Não foi possível consultar as mensagens', erro, [DS.acao('Tentar de novo', () => { void recarregarSelecionado(); }, { compacto: true, icone: 'atualizar' })], { compacto: true, id: 'conv-erro' }));
      return;
    }
    if (!itens.length) { historico.append(vazioDoChat()); return; }
    if (selecionado?.tipo === 'PRIVADA' && truncadoPrivado) historico.append(DS.alerta(tr('Mostrando só as últimas 200 mensagens; o início desta conversa não aparece aqui.'), 'aviso'));
    let dia = '';
    for (const m of itens) {
      const d = dataDe(m.em)?.toLocaleDateString(undefined, { day: '2-digit', month: 'long', year: 'numeric' }) || '';
      if (d && d !== dia) { dia = d; historico.append(h('div', { class: 'pr-conv-dia', role: 'separator' }, h('span', { 'data-i18n-ignore': '' }, d))); }
      historico.append(selecionado?.tipo === 'CANAL' ? mensagemDoCanal(m) : mensagemPrivada(m));
    }
    colarNoFim(historico);
  }

  const horaDaLista = iso => { const d = dataDe(iso); if (!d) return ''; const agora = new Date(); return d.toDateString() === agora.toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: '2-digit', month: '2-digit' }); };

  function itemCanal() {
    if (!canalDisponivel) return null;
    if (filtroTipo !== 'TUDO' && filtroTipo !== 'CANAL') return null;
    const q = paraBusca(filtro);
    if (q && !paraBusca(tr('Canal do projeto') + ' ' + (projeto.nome || '') + ' comunidade aberto').includes(q)) return null;
    const qtd = mensagensCanal.length;
    return h('button', { type: 'button', class: 'pr-conv-item' + (selecionado?.tipo === 'CANAL' ? ' selecionada' : ''), id: 'conv-item-canal', 'aria-current': selecionado?.tipo === 'CANAL' ? 'true' : null, onclick: () => selecionarCanal() },
      h('span', { class: 'pr-conv-item-ava canal', 'aria-hidden': 'true' }, DS.icone('globo')),
      h('span', { class: 'pr-conv-item-corpo' },
        h('span', { class: 'pr-conv-item-titulo' }, tr('Canal do projeto')),
        h('span', { class: 'pr-conv-item-sub' },
          DS.chip('Aberto', 'ok'),
          h('span', { class: 'pr-conv-item-texto', 'data-i18n-ignore': '' }, projeto.nome || tr('Comunidade')),
          qtd ? h('span', { class: 'pr-conv-qtd', 'aria-label': contar(qtd, '1 mensagem', '{n} mensagens') }, String(qtd)) : null)));
  }

  function itemPrivado(c) {
    const nome = nomeDaConversa(c);
    const grupo = c.tipo === 'GRUPO';
    const canal = c.tipo === 'CANAL';
    // Em grupo e em canal muita pessoa escreve: sem o autor na frente, a prévia não diz quem falou.
    const previa = c.previa ? (c.previa.autor === meuNome ? tr('Você') + ': ' : !grupo && !canal ? '' : c.previa.autor + ': ') + c.previa.texto : tr('Sem mensagens ainda');
    return h('button', { type: 'button', class: 'pr-conv-item' + (c.id === idSelecionado() ? ' selecionada' : ''), 'aria-current': c.id === idSelecionado() ? 'true' : null, 'data-conversa': c.id, onclick: () => void abrirConversa(c.id) },
      avatarDe({ nome, id: grupo || canal ? undefined : c.membros?.[0] }, 'pr-conv-item-ava'),
      h('span', { class: 'pr-conv-item-corpo' },
        h('span', { class: 'pr-conv-item-linha' },
          h('span', { class: 'pr-conv-item-titulo', 'data-i18n-ignore': '' }, nome),
          h('time', { class: 'pr-conv-item-hora', datetime: c.previa?.em || c.criadoEm || '' }, horaDaLista(c.previa?.em || c.criadoEm))),
        h('span', { class: 'pr-conv-item-sub' },
          DS.chip(rotuloDaConversa(c), canal ? 'ok' : grupo ? null : 'info'),
          h('span', { class: 'pr-conv-item-texto', 'data-i18n-ignore': '' }, previa))));
  }

  function desenharLista() {
    const q = paraBusca(filtro);
    const visiveis = conversas.filter(c => !q || paraBusca(nomeDaConversa(c) + ' ' + (c.membrosNomes || []).join(' ')).includes(q));
    lista.replaceChildren();
    const canal = itemCanal();
    if (canal) lista.append(h('div', { class: 'pr-conv-secao' }, h('span', {}, tr('Canal aberto'))), canal);
    if (filtroTipo === 'CANAL' && !canalDisponivel) lista.append(h('p', { class: 'pr-conv-nada' }, tr('Selecione um projeto para abrir o canal.')));
    // Público e privado convivem no mesmo rail, mas cada conversa leva a própria tag: Canal, Grupo ou Direta.
    const chaveDoTipo = { CANAL: 'CANAIS', GRUPO: 'GRUPOS', DIRETA: 'DIRETAS' };
    for (const [rotulo, tipo] of [['Canais', 'CANAL'], ['Grupos', 'GRUPO'], ['Diretas', 'DIRETA']]) {
      if (filtroTipo !== 'TUDO' && filtroTipo !== chaveDoTipo[tipo]) continue;
      const itens = visiveis.filter(c => c.tipo === tipo);
      if (!itens.length) continue;
      lista.append(h('div', { class: 'pr-conv-secao' }, h('span', {}, tr(rotulo)), h('span', { class: 'pr-conv-secao-n' }, String(itens.length))));
      for (const c of itens) lista.append(itemPrivado(c));
    }
    if (!lista.children.length) lista.append(h('p', { class: 'pr-conv-nada' }, tr(filtro ? 'Nenhuma conversa corresponde ao filtro.' : canalDisponivel ? 'Nenhuma conversa privada ainda.' : 'Nenhuma conversa ainda.')));
  }

  function desenharFiltros() {
    // 'Aberto' é o canal do projeto (seção única da tela); 'Canais' são os canais criados pelas pessoas.
    const opcoes = [['TUDO', 'Tudo'], ['CANAL', 'Aberto'], ['CANAIS', 'Canais'], ['GRUPOS', 'Grupos'], ['DIRETAS', 'Diretas']];
    filtros.replaceChildren(...opcoes.map(([k, rotulo]) => h('button', { type: 'button', class: 'pr-conv-filtro', id: 'conv-filtro-' + k.toLowerCase(), 'aria-pressed': String(filtroTipo === k), onclick: () => { filtroTipo = k; desenharFiltros(); desenharLista(); } }, tr(rotulo))));
  }

  function desenharCabeca() {
    cabeca.replaceChildren(btnRailAbrir);
    if (selecionado?.tipo === 'CANAL') {
      const pessoas = new Set(mensagensCanal.map(m => m.autor));
      cabeca.append(
        h('span', { class: 'pr-conv-ava canal', 'aria-hidden': 'true' }, DS.icone('globo')),
        h('div', { class: 'pr-conv-cabeca-info' },
          h('span', { class: 'pr-conv-eyebrow' }, tr('Canal aberto')),
          h('strong', {}, tr('Canal do projeto')),
          h('span', { class: 'suave' }, semTraducao(projeto?.nome || 'Projeto'), ' · ', mensagensCanal.length ? contar(mensagensCanal.length, '1 mensagem', '{n} mensagens') + ' · ' + contar(pessoas.size, '1 participante', '{n} participantes') : tr('Comunidade aberta a quem tem acesso ao projeto'))));
      return;
    }
    const c = conversaSelecionada();
    if (!c) {
      cabeca.append(
        h('span', { class: 'pr-conv-cabeca-ic', 'aria-hidden': 'true' }, DS.icone('mensagem')),
        h('div', { class: 'pr-conv-cabeca-info' }, h('strong', {}, tr('Chat')), h('span', { class: 'suave' }, tr('Escolha uma conversa ou crie um grupo'))));
      return;
    }
    const nome = nomeDaConversa(c);
    const criador = (c.tipo === 'GRUPO' || c.tipo === 'CANAL') && c.criadoPor ? String(c.criadoPor) : '';
    if (criador && criador !== minhaId && !diretorioDePessoas && !diretorioTentado) void carregarDiretorio().then(() => { if (historico.isConnected && conversaSelecionada()?.id === c.id) desenharCabeca(); });
    cabeca.append(
      avatarDe({ nome, id: c.tipo === 'DIRETA' ? c.membros?.[0] : undefined }, 'pr-conv-ava'),
      h('div', { class: 'pr-conv-cabeca-info' },
        h('span', { class: 'pr-conv-eyebrow' }, tr(c.tipo === 'CANAL' ? 'Canal' : c.tipo === 'GRUPO' ? 'Grupo' : 'Conversa direta')),
        h('strong', { 'data-i18n-ignore': '' }, nome),
        h('span', { class: 'suave' }, c.tipo === 'CANAL'
          ? (criador ? tr('Criado por {nome}', { nome: nomeDaPessoa(criador) }) + ' · ' : '') + contar(Array.isArray(c.membros) ? c.membros.length : 0, '1 convidado', '{n} convidados') + ' · ' + (c.visibilidade === 'PUB' ? tr('Aberto a quem tem o projeto') : tr('Só quem foi convidado escreve'))
          : c.tipo === 'GRUPO'
            ? (criador ? tr('Criado por {nome}', { nome: nomeDaPessoa(criador) }) + ' · ' : '') + contar(Array.isArray(c.membros) ? c.membros.length : 0, '1 participante', '{n} participantes')
            : (c.projetoId ? tr('Vinculada ao projeto') : tr('Privada entre as pessoas')))),
      acoesDaConversa(c, criador));
  }

  function compartilharCanal(c) {
    const novos = new Map();
    const busca = DS.busca({ id: 'conv-compartilhar-busca', placeholder: tr('Nome, login ou e-mail'), rotulo: tr('Buscar pessoa para convidar') });
    const resultados = h('div', { class: 'pr-chat-pessoas', id: 'conv-compartilhar-resultados' });
    const escolhidos = h('div', { class: 'ds-chips', id: 'conv-compartilhar-escolhidos' });
    const pintar = () => escolhidos.replaceChildren(...[...novos].map(([id, pessoa]) => h('button', { type: 'button', class: 'ds-chip', title: tr('Tirar convite'), onclick: () => { novos.delete(id); pintar(); } }, pessoa.nome + ' ×')));
    let temporizador = null, consultaPessoas = 0;
    const procurar = async () => {
      const consulta = ++consultaPessoas;
      const r = await chamar('chatUsuarios', busca.input.value.trim());
      // Sem isto, a busca vazia do modal (disparada ao abrir) pode responder depois da busca já digitada e
      // sobrescrever o resultado certo com a lista inteira — mesma guarda de carregarMensagensPrivadas.
      if (consulta !== consultaPessoas) return;
      const pessoas = (r?.ok && Array.isArray(r.data) ? r.data : []).filter(p => p && p.id !== minhaId && p.nome && !c.membros.includes(p.id));
      registrarAvatares(pessoas);
      resultados.replaceChildren(...pessoas.map(p => h('button', { type: 'button', class: 'pr-chat-pessoa', onclick: () => { novos.set(p.id, p); busca.input.value = ''; resultados.replaceChildren(); pintar(); } }, avatarDe(p, 'pr-chat-ava'), h('span', {}, h('b', { 'data-i18n-ignore': '' }, p.nome), h('small', { 'data-i18n-ignore': '' }, p.email || p.login || '')))));
      if (!pessoas.length) resultados.append(h('p', { class: 'pr-conv-nada' }, tr('Nenhuma pessoa encontrada.')));
    };
    busca.input.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(procurar, 250); });
    const enviar = DS.acao('Enviar convite', async () => {
      if (!novos.size) { avisar(tr('Selecione ao menos uma pessoa.'), true); return; }
      const r = await chamar('chatCanalconvidar', c.id, [...novos.keys()]);
      if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      const enviados = (r.data?.convites ?? []).length;
      const repetidos = (r.data?.ignorados ?? []).length;
      DS.fecharModal(); await carregarConversas(true); desenhar();
      // Ninguém entrou por esta ação: o que saiu daqui foi convite pendente, e só a pessoa aceita ou recusa.
      if (enviados) avisar(contar(enviados, 'Convite enviado: a pessoa precisa aceitar para entrar.', '{n} convites enviados: cada pessoa precisa aceitar para entrar.'));
      else avisar(tr('Nenhum convite novo: estas pessoas já participam ou já têm convite pendente.'), true);
      if (enviados && repetidos) avisar(contar(repetidos, '1 pessoa já participava ou já tinha convite pendente.', '{n} pessoas já participavam ou já tinham convite pendente.'));
    }, { id: 'conv-compartilhar-enviar', primaria: true, icone: 'pessoa' });
    DS.modal(tr('Compartilhar canal privado'), [
      h('p', { class: 'ds-desc' }, tr('Busque pelo nome, login ou e-mail. A pessoa recebe um convite pendente e só entra no canal depois de aceitar.')),
      busca.no, resultados, escolhidos,
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'conv-compartilhar-cancelar' }), enviar),
    ], { tamanho: 'sm' });
    void procurar();
  }

  /** Responsável pela conversa: quem criou o grupo ou o canal apaga para todas as pessoas; o resto remove da própria lista. */
  function acoesDaConversa(c, criador) {
    if (somenteLeitura || !c) return null;
    const dono = criador && criador === minhaId;
    const canal = c.tipo === 'CANAL';
    const acoes = [];
    // O atalho de documentos só entra com página publicada no canal: sem publicação, ele abriria uma tela vazia.
    if (canal && documentosDoCanal?.conversaId === c.id && documentosDoCanal.paginas.length) {
      const total = documentosDoCanal.paginas.length;
      acoes.push(h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova pr-conv-acao-contador', id: 'conv-documentos-canal',
        title: contar(total, 'Abrir {n} documento publicado neste canal', 'Abrir {n} documentos publicados neste canal'), 'aria-label': tr('Abrir os documentos publicados neste canal'),
        onclick: () => abrirDocumentosDoCanal(c) }, DS.icone('livro'), h('span', { class: 'pr-conv-qtd' }, String(total))));
    }
    if (canal && dono && c.visibilidade === 'PRIV') {
      acoes.push(h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova', id: 'conv-compartilhar-canal', title: tr('Compartilhar canal privado'), 'aria-label': tr('Compartilhar canal privado'), onclick: () => compartilharCanal(c) }, DS.icone('pessoa')));
    }
    // Canal privado e grupo seguem a mesma regra de entrada: convite pendente, resposta de quem recebe, acesso depois.
    if (dono && (canal || c.tipo === 'GRUPO')) {
      const rotulo = c.tipo === 'GRUPO' ? tr('Convites e membros do grupo') : tr('Convites e membros do canal');
      acoes.push(h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova', id: 'conv-convites-canal', title: rotulo, 'aria-label': rotulo, onclick: () => gerenciarConvitesDoCanal(c) }, DS.icone('vinculo')));
    }
    if (canal && dono) {
      acoes.push(h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova', id: 'conv-renomear-canal',
        title: tr('Renomear canal'), 'aria-label': tr('Renomear canal'), onclick: () => renomearCanalDaTela(c) }, DS.icone('editar')));
    }
    const apagar = dono && canal ? tr('Apagar canal para todas as pessoas') : dono ? tr('Apagar grupo para todas as pessoas') : tr('Remover conversa da minha lista');
    acoes.push(h('button', { type: 'button', class: 'ds-icone-btn pr-conv-nova', id: dono ? (canal ? 'conv-apagar-canal' : 'conv-apagar-grupo') : 'conv-remover-conversa',
      title: apagar, 'aria-label': apagar,
      onclick: () => (dono ? (canal ? confirmarApagarCanal(c) : confirmarApagarGrupo(c)) : confirmarRemoverConversa(c)) }, DS.icone('lixeira')));
    return h('div', { class: 'pr-conv-cabeca-acoes' }, ...acoes);
  }

  /** Depois de remover uma conversa, a seleção volta para o que ainda existe: o canal aberto ou a primeira conversa restante. */
  function reescolherConversa() {
    if (canalDisponivel) return { tipo: 'CANAL' };
    const primeira = conversas[0];
    return primeira ? { tipo: 'PRIVADA', id: primeira.id } : null;
  }

  function confirmarRemoverConversa(c) {
    const confirmar = DS.acao('Remover da minha lista', async () => {
      const r = await chamar('chatConversaocultar', c.id);
      if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      mensagensPrivadas = []; assinaturaHistorico = ''; mensagemEmEdicao = null;
      await carregarConversas(true);
      selecionado = reescolherConversa();
      desenhar();
      if (selecionado?.tipo === 'PRIVADA') await carregarMensagensPrivadas();
    }, { id: 'conv-remover-confirmar', primaria: true, icone: 'lixeira' });
    DS.modal(tr('Remover esta conversa?'), [
      h('p', { class: 'ds-desc' }, tr('Ela sai da sua lista; as outras pessoas continuam vendo a conversa e as mensagens. Falar de novo com a pessoa traz a conversa de volta.')),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'conv-remover-cancelar' }), confirmar),
    ]);
  }

  function confirmarApagarGrupo(c) {
    const confirmar = DS.acao('Apagar grupo', async () => {
      const r = await chamar('chatGrupoapagar', c.id);
      if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      mensagensPrivadas = []; assinaturaHistorico = ''; mensagemEmEdicao = null;
      await carregarConversas(true);
      selecionado = reescolherConversa();
      desenhar();
      if (selecionado?.tipo === 'PRIVADA') await carregarMensagensPrivadas();
      avisar(tr('Grupo apagado para todas as pessoas.'));
    }, { id: 'conv-apagar-grupo-confirmar', primaria: true, icone: 'lixeira' });
    DS.modal(tr('Apagar este grupo para todas as pessoas?'), [
      h('p', { class: 'ds-desc' }, tr('Você criou este grupo, então pode apagá-lo. As mensagens somem para todas as pessoas e não há como desfazer.')),
      h('p', { class: 'ds-desc' }, contar(Array.isArray(c.membros) ? c.membros.length : 0, '1 pessoa participava', '{n} pessoas participavam')),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'conv-apagar-grupo-cancelar' }), confirmar),
    ]);
  }

  function confirmarApagarCanal(c) {
    const confirmar = DS.acao('Apagar canal', async () => {
      const r = await chamar('chatGrupoapagar', c.id);
      if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      mensagensPrivadas = []; assinaturaHistorico = ''; mensagemEmEdicao = null; documentosDoCanal = null;
      await carregarConversas(true);
      selecionado = reescolherConversa();
      desenhar();
      if (selecionado?.tipo === 'PRIVADA') await carregarMensagensPrivadas();
      avisar(tr('Canal apagado para todas as pessoas.'));
    }, { id: 'conv-apagar-canal-confirmar', primaria: true, icone: 'lixeira' });
    DS.modal(tr('Apagar este canal para todas as pessoas?'), [
      h('p', { class: 'ds-desc' }, tr('Você criou este canal, então pode apagá-lo. As mensagens somem para todas as pessoas e não há como desfazer.')),
      h('p', { class: 'ds-desc' }, tr('As páginas publicadas na documentação do projeto continuam lá: o que sai é só o canal de conversa.')),
      contar(Array.isArray(c.membros) ? c.membros.length : 0, '1 pessoa participava', '{n} pessoas participavam'),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'conv-apagar-canal-cancelar' }), confirmar),
    ]);
  }

  function renomearCanalDaTela(c) {
    const entrada = h('input', { type: 'text', id: 'conv-renomear-canal-valor', maxlength: '80', value: String(c.nome || '') });
    const salvar = DS.acao('Salvar nome', async () => {
      const nome = entrada.value.trim();
      if (nome.length < 2) { avisar(tr('Dê um nome ao canal.'), true); return; }
      const r = await chamar('chatCanalrenomear', c.id, nome);
      if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      await carregarConversas(true);
      desenhar();
      avisar(tr('Canal renomeado.'));
    }, { id: 'conv-renomear-canal-salvar', primaria: true });
    DS.modal(tr('Renomear canal'), [
      h('p', { class: 'ds-desc' }, tr('O nome novo aparece para todas as pessoas na lista de conversas e no canal de documentação do projeto.')),
      DS.campo(tr('Nome do canal'), entrada, { id: 'conv-renomear-canal-campo' }),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'conv-renomear-canal-cancelar' }), salvar),
    ]);
    entrada.focus?.();
  }

  /** O botão de documentos pergunta ao backend quantas páginas o canal já tem: só com publicação ele existe na cabeçalho. */
  async function consultarDocumentosDoCanal(c) {
    const r = await chamar('chatCanaldocumentos', c.id);
    documentosDoCanal = r?.ok && r.data ? { conversaId: c.id, canalId: r.data.canalId ?? null, nome: r.data.nome ?? null, projetoId: r.data.projetoId ?? null, paginas: Array.isArray(r.data.paginas) ? r.data.paginas : [] } : null;
    return documentosDoCanal;
  }

  async function abrirDocumentosDoCanal(c) {
    const info = documentosDoCanal?.conversaId === c.id ? documentosDoCanal : await consultarDocumentosDoCanal(c);
    if (!info?.canalId || !info.projetoId) { avisar(tr('Este canal ainda não tem documentos publicados.'), true); return; }
    const r = await chamar('espacos');
    const espacos = r?.ok && Array.isArray(r.data) ? r.data : [];
    const alvo = espacos.find(e => e.id === info.projetoId);
    if (!alvo) { avisar(tr('O projeto deste canal não está mais disponível.'), true); return; }
    if (estado.espaco?.id !== alvo.id) {
      estado.espaco = alvo; estado.projetoSelecionadoId = alvo.id; estado.root = alvo.raizContextos; estado.jobId = undefined;
      if (typeof salvarRaiz === 'function') salvarRaiz();
    }
    // Mesmo caminho do menu de escopos da tela Documentos: trocar de canal fecha a página aberta, para não deixar texto de fora na tela.
    estado.docEscopo = info.canalId; estado.docAberto = null; estado.docEdit = null;
    void window.mostrar?.('documentos');
  }

  function atualizarComposer() {
    // O mesmo compositor vale para o canal do projeto e para a conversa privada: as ferramentas aparecem nos dois.
    const destino = destinoDoEnvio();
    campo.disabled = somenteLeitura || !destino;
    if (!gravando) campo.placeholder = placeholderDoCampo();
    btnEnviar.disabled = somenteLeitura || !destino;
    ferramentas.hidden = !destino;
    if (!destino) fecharFigurinhas();
  }

  function desenhar() { desenharLista(); desenharCabeca(); atualizarComposer(); desenharHistorico(); }

  async function recarregarSelecionado(silencioso = false) {
    if (selecionado?.tipo === 'CANAL') { await carregarCanal({ silencioso }); desenhar(); return true; }
    if (selecionado?.tipo === 'PRIVADA') return carregarMensagensPrivadas(silencioso);
    return true;
  }

  function selecionarCanal() {
    if (!canalDisponivel) return;
    if (selecionado?.tipo !== 'CANAL') { descartarGravacao(); mensagensPrivadas = []; }
    selecionado = { tipo: 'CANAL' };
    assinaturaHistorico = '';
    desenhar();
    if (erroCanal && !mensagensCanal.length) void carregarCanal({ silencioso: true }).then(() => desenhar());
    historico.focus?.();
  }

  async function abrirConversa(id) {
    if (!id) return;
    if (idSelecionado() !== id) { descartarGravacao(); mensagensPrivadas = []; erroPrivado = ''; }
    selecionado = { tipo: 'PRIVADA', id };
    assinaturaHistorico = '';
    desenhar();
    await carregarMensagensPrivadas();
    // Um canal pode ter páginas publicadas: a contagem vem do backend e decide o botão de documentos do cabeçalho.
    const conversa = conversaSelecionada();
    if (conversa?.tipo === 'CANAL' && documentosDoCanal?.conversaId !== id) {
      await consultarDocumentosDoCanal(conversa);
      if (historico.isConnected && idSelecionado() === id) desenharCabeca();
    }
    historico.focus?.();
  }

  function alternarRail(aberto) {
    lateral.hidden = !aberto;
    btnRailAbrir.hidden = aberto;
    tela.className = 'pr-conv-tela pr-conv-chat' + (aberto ? '' : ' pr-conv-chat-recolhido');
    if (aberto) busca.input.focus?.(); else btnRailAbrir.focus?.();
  }

  function alternarFigurinhas() {
    figPicker.hidden = !figPicker.hidden;
    btnFig.setAttribute('aria-expanded', String(!figPicker.hidden));
  }
  function fecharFigurinhas() {
    if (figPicker.hidden) return;
    figPicker.hidden = true;
    btnFig.setAttribute('aria-expanded', 'false');
  }
  async function escolherFigurinha(id) {
    fecharFigurinhas();
    await enviar({ figurinha: id });
  }

  function abrirNovaConversa(abaInicial = 'pessoa') {
    if (somenteLeitura) return;
    // A mesma lupa abre uma direta; a segunda aba cria um grupo — os dois jeitos de conversar em privado, num modal só.
    const painelPessoa = async () => {
      let temporizador = null, consultaPessoas = 0;
      const entrada = DS.busca({ id: 'conv-nova-busca', placeholder: tr('Nome, login ou e-mail'), rotulo: tr('Buscar pessoa') });
      const resultados = h('div', { class: 'pr-chat-pessoas', id: 'conv-nova-pessoas' });
      const procurar = async () => {
        const consulta = ++consultaPessoas;
        const r = await chamar('chatUsuarios', entrada.input.value.trim());
        // A busca vazia disparada ao abrir o modal pode responder depois de uma busca já digitada e sobrescrever
        // o resultado certo com a lista inteira; só a última consulta pintada vale.
        if (consulta !== consultaPessoas) return;
        const pessoas = (r?.ok && Array.isArray(r.data) ? r.data : []).filter(p => p && p.id !== minhaId && p.nome);
        registrarAvatares(pessoas);
        resultados.replaceChildren(...pessoas.map(p => h('button', { type: 'button', class: 'pr-chat-pessoa', onclick: () => void abrirDiretaCom(p) },
          avatarDe(p, 'pr-chat-ava'),
          h('span', {}, h('b', { 'data-i18n-ignore': '' }, p.nome), h('small', { 'data-i18n-ignore': '' }, p.email || p.login || '')))));
        if (!pessoas.length) resultados.replaceChildren(h('p', { class: 'pr-conv-nada' }, tr('Nenhuma pessoa encontrada.')));
      };
      entrada.input.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(procurar, 250); });
      void procurar();
      return [h('div', { class: 'pr-conv-modal-form' }, entrada.no, resultados)];
    };
    /** As pessoas ativas da instalação em caixas de seleção: grupo e canal escolhem participantes do mesmo jeito. */
    const listaDeParticipantes = (pessoasNo, escolhidos, rotuloPessoas) => void (async () => {
      const r = await chamar('chatUsuarios', '');
      const pessoas = (r?.ok && Array.isArray(r.data) ? r.data : []).filter(p => p && p.id !== minhaId && p.nome);
      registrarAvatares(pessoas);
      rotuloPessoas.textContent = tr('Pessoas disponíveis ({n})', { n: pessoas.length });
      pessoasNo.replaceChildren(...pessoas.map(p => {
        const caixa = h('input', { type: 'checkbox', 'data-pessoa': p.id });
        caixa.addEventListener('change', () => { caixa.checked ? escolhidos.add(p.id) : escolhidos.delete(p.id); });
        return h('label', { class: 'pr-chat-pessoa' },
          caixa,
          avatarDe(p, 'pr-chat-ava'),
          h('span', {}, h('b', { 'data-i18n-ignore': '' }, p.nome), h('small', { 'data-i18n-ignore': '' }, p.email || p.login || '')));
      }));
      if (!pessoas.length) pessoasNo.replaceChildren(h('p', { class: 'pr-conv-nada' }, tr('Nenhuma pessoa disponível para convidar.')));
    })();
    const botaoSelecionarTodas = (pessoasNo, escolhidos, id) => DS.acao('Selecionar todas as pessoas', () => {
      for (const caixa of pessoasNo.querySelectorAll('input[type="checkbox"]')) {
        caixa.checked = true;
        escolhidos.add(caixa.getAttribute('data-pessoa') || '');
      }
    }, { id, compacto: true });
    const painelGrupo = async () => {
      const nome = h('input', { type: 'text', id: 'chat-grupo-nome', maxlength: '80', placeholder: tr('Ex.: Equipe de QA'), autocomplete: 'off' });
      const pessoasNo = h('div', { class: 'pr-chat-pessoas', id: 'chat-grupo-pessoas' });
      const escolhidos = new Set();
      const todos = botaoSelecionarTodas(pessoasNo, escolhidos, 'chat-grupo-todos');
      const rotuloPessoas = h('span', { class: 'pr-conv-modal-legenda' }, tr('Participantes'));
      listaDeParticipantes(pessoasNo, escolhidos, rotuloPessoas);
      const criar = DS.acao('Criar grupo', async () => {
        if (nome.value.trim().length < 2) { avisar(tr('Dê um nome ao grupo.'), true); nome.focus(); return; }
        if (!escolhidos.size) { avisar(tr('Escolha ao menos uma pessoa para o grupo.'), true); return; }
        const r = await chamar('chatGrupocriar', nome.value.trim(), [...escolhidos], estado.espaco?.id ?? null);
        if (!r?.ok || !r.data?.id) { avisar(textoErro(r?.error), true); return; }
        DS.fecharModal(); await carregarConversas(true); await abrirConversa(r.data.id);
      }, { id: 'chat-grupo-criar', primaria: true, icone: 'mais' });
      return [
        h('div', { class: 'pr-conv-modal-form' },
          DS.campo(tr('Nome do grupo'), nome, { id: 'chat-grupo-nome' }),
          h('p', { class: 'pr-conv-modal-contexto' }, DS.icone('cadeado'), tr('Conversa privada para convidados')),
          h('div', { class: 'pr-conv-modal-participantes' },
            h('div', { class: 'pr-conv-modal-participantes-cab' }, rotuloPessoas, todos),
            pessoasNo)),
        DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'chat-grupo-cancelar' }), criar),
      ];
    };
    // Canal: conversa de muitas pessoas em torno do projeto, aberta a quem tem o projeto ou só a convidados.
    const painelCanal = async () => {
      const nome = h('input', { type: 'text', id: 'chat-canal-nome', maxlength: '80', placeholder: tr('Ex.: Releases, Produto, Suporte'), autocomplete: 'off' });
      // Select mantido para os contratos já existentes; as opções visuais controlam o mesmo valor.
      const vis = h('select', { id: 'chat-canal-vis', class: 'pr-conv-modal-vis-nativa', tabindex: '-1', 'aria-hidden': 'true' },
        h('option', { value: 'PUB' }, tr('Público — qualquer pessoa com o projeto entra')),
        h('option', { value: 'PRIV' }, tr('Privado — só quem foi convidado')));
      const publico = h('input', { type: 'radio', name: 'chat-canal-acesso', value: 'PUB', checked: true });
      const privado = h('input', { type: 'radio', name: 'chat-canal-acesso', value: 'PRIV' });
      const pessoasNo = h('div', { class: 'pr-chat-pessoas', id: 'chat-canal-pessoas' });
      const escolhidos = new Set();
      const todos = botaoSelecionarTodas(pessoasNo, escolhidos, 'chat-canal-todos');
      const rotuloPessoas = h('span', { class: 'pr-conv-modal-legenda' }, tr('Pessoas disponíveis'));
      listaDeParticipantes(pessoasNo, escolhidos, rotuloPessoas);
      const convites = h('details', { class: 'pr-conv-modal-convites', id: 'chat-canal-convites' },
        h('summary', {}, DS.icone('pessoa'), h('span', { id: 'chat-canal-convites-titulo' }, tr('Convidar pessoas (opcional)'))),
        h('div', { class: 'pr-conv-modal-participantes' },
          h('div', { class: 'pr-conv-modal-participantes-cab' }, rotuloPessoas, todos),
          pessoasNo));
      const atualizarAcesso = () => {
        const somenteConvidados = privado.checked;
        vis.value = somenteConvidados ? 'PRIV' : 'PUB';
        convites.open = somenteConvidados;
        const titulo = convites.querySelector('#chat-canal-convites-titulo');
        if (titulo) titulo.textContent = tr(somenteConvidados ? 'Escolha quem pode entrar' : 'Convidar pessoas (opcional)');
      };
      publico.addEventListener('change', atualizarAcesso);
      privado.addEventListener('change', atualizarAcesso);
      const criar = DS.acao('Criar canal', async () => {
        if (nome.value.trim().length < 2) { avisar(tr('Dê um nome ao canal.'), true); nome.focus(); return; }
        const visibilidade = vis.value === 'PRIV' ? 'PRIV' : 'PUB';
        if (visibilidade === 'PRIV' && !escolhidos.size) { convites.open = true; avisar(tr('Escolha ao menos uma pessoa para o canal privado.'), true); return; }
        const r = await chamar('chatCanalcriar', { nome: nome.value.trim(), visibilidade, membros: [...escolhidos], projetoId: estado.espaco?.id ?? null });
        if (!r?.ok || !r.data?.id) { avisar(textoErro(r?.error), true); return; }
        DS.fecharModal(); await carregarConversas(true); await abrirConversa(r.data.id);
      }, { id: 'chat-canal-criar', primaria: true, icone: 'mais' });
      return [
        h('div', { class: 'pr-conv-modal-form' },
          DS.campo(tr('Nome do canal'), nome, { id: 'chat-canal-nome' }),
          h('div', { class: 'pr-conv-modal-legenda' }, tr('Quem pode participar?')),
          h('div', { class: 'pr-conv-modal-acessos', role: 'radiogroup', 'aria-label': tr('Quem pode participar?') },
            h('label', { class: 'pr-conv-modal-acesso' }, publico, DS.icone('globo'),
              h('span', {}, h('b', {}, tr('Público')), h('small', {}, tr('Pessoas do projeto')))),
            h('label', { class: 'pr-conv-modal-acesso' }, privado, DS.icone('cadeado'),
              h('span', {}, h('b', {}, tr('Privado')), h('small', {}, tr('Somente convidados'))))),
          vis,
          convites,
          h('div', { class: 'pr-conv-modal-contexto' }, DS.icone('vinculo'),
            h('span', {}, estado.espaco?.id
              ? [tr('Projeto: '), h('strong', { 'data-i18n-ignore': '' }, estado.espaco.nome || tr('Projeto selecionado'))]
              : tr('Canal independente, sem projeto')),
            estado.espaco?.id ? h('span', { class: 'pr-conv-modal-texto-curto', title: tr('O canal também aparece nos Documentos do projeto.') }, tr('Também em Documentos')) : null)),
        DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'chat-canal-cancelar' }), criar),
      ];
    };
    const [abasDoModal, area] = DS.abasModal([['pessoa', 'Pessoa', null, painelPessoa], ['grupo', 'Grupo', null, painelGrupo], ['canal', 'Canal', null, painelCanal]], abaInicial);
    DS.modal(tr('Nova conversa'), [abasDoModal, area], { tamanho: 'sm' });
  }

  async function abrirDiretaCom(p) {
    const aberta = await chamar('chatAbrirdireta', p.id);
    const id = aberta?.ok ? aberta.data?.id : null;
    if (!id) { avisar(textoErro(aberta?.error) || tr('Não foi possível abrir a conversa.'), true); return; }
    DS.fecharModal();
    await carregarConversas(true);
    await abrirConversa(id);
  }

  const btnFig = DS.acao('Figurinha', alternarFigurinhas, { id: 'chat-fig', desabilitado: somenteLeitura });
  btnFig.setAttribute('aria-haspopup', 'menu');
  btnFig.setAttribute('aria-expanded', 'false');
  btnFig.setAttribute('aria-controls', 'chat-fig-picker');
  const btnAnexo = DS.acao('Anexar', () => { aoEscolherArquivo = async f => { const anexo = await arquivoParaAnexo(f); if (anexo) await enviar({ anexo }); }; arquivoInput.click(); }, { id: 'chat-anexo', icone: 'clipe', desabilitado: somenteLeitura });
  const btnRun = DS.acao('Compartilhar run', () => {
    const espaco = estado.espaco;
    if (!espaco?.id) { avisar(tr('Selecione um projeto para compartilhar uma run.'), true); return; }
    const runsNo = h('div', { class: 'pr-chat-pessoas' });
    DS.modal(tr('Compartilhar run'), [h('p', { class: 'ds-desc' }, tr('Envie o resumo de uma execução deste projeto para esta conversa.')), runsNo]);
    void (async () => {
      const r = await chamar('runs', espaco.id);
      const runs = r?.ok && Array.isArray(r.data) ? r.data : [];
      if (!runs.length) { runsNo.replaceChildren(h('p', { class: 'pr-conv-nada' }, tr('Nenhuma run neste projeto ainda.'))); return; }
      runsNo.replaceChildren(...runs.slice(0, 20).map(run => {
        const contagens = { PASS: 0, FAIL: 0, BLOCKED: 0 };
        for (const c of run.casos || []) { const s = c.resultado?.status; if (s === 'PASS' || s === 'FAIL' || s === 'BLOCKED') contagens[s]++; }
        const resumo = run.estado + ' · ' + (run.casos?.length || 0) + ' casos · ' + contagens.PASS + ' PASS · ' + contagens.FAIL + ' FAIL · ' + contagens.BLOCKED + ' BLOCKED';
        return h('button', { type: 'button', class: 'pr-chat-pessoa',
          onclick: async () => { if (await enviar({ run: { espacoId: espaco.id, runId: run.id, titulo: run.titulo, resumo } })) DS.fecharModal(); } },
          h('span', { class: 'pr-chat-fig-emoji', 'data-i18n-ignore': '', 'aria-hidden': 'true' }, '🧪'),
          h('span', {}, h('b', { 'data-i18n-ignore': '' }, run.titulo), h('small', { 'data-i18n-ignore': '' }, resumo)));
      }));
    })();
  }, { id: 'chat-run', icone: 'play', desabilitado: somenteLeitura });

  const ferramentas = h('div', { class: 'pr-chat-acoes', id: 'chat-ferramentas' }, btnAnexo, btnFig, btnAudio, btnRun);

  // Quem escreve precisa ver o nível na hora de enviar: focar o campo do chat relê o canal, sem esperar a próxima troca de aba.
  campo.addEventListener('focus', () => void atualizarNivel());
  campo.addEventListener?.('keydown', e => {
    if (e.key === 'Escape') { fecharFigurinhas(); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); btnEnviar.click(); }
  });
  busca.input.addEventListener?.('input', () => { filtro = busca.input.value; desenharLista(); });

  // Atualiza sozinho enquanto o chat está na tela (canal, lista e conversa aberta).
  function iniciarPoller() {
    pararPoller();
    poller = setInterval(async () => {
      if (!historico.isConnected) { pararPoller(); observadorDaSecao?.disconnect(); return; }
      if (await carregarConversas(true)) {
        if (idSelecionado() && !conversas.some(c => c.id === idSelecionado())) {
          selecionado = canalDisponivel ? { tipo: 'CANAL' } : null;
          mensagensPrivadas = []; assinaturaHistorico = '';
          desenhar();
        } else { desenharLista(); desenharCabeca(); }
      }
      await carregarCanal({ silencioso: true });
      if (selecionado?.tipo === 'CANAL') { desenharLista(); desenharCabeca(); desenharHistorico(); }
      else if (selecionado?.tipo === 'PRIVADA') await carregarMensagensPrivadas(true);
      await carregarMeusConvites();
    }, 5000);
  }
  function pararPoller() { if (poller) { clearInterval(poller); poller = null; } descartarGravacao(); }

  desenharFiltros();
  lateral.append(
    h('div', { class: 'pr-conv-rail-topo' },
      h('div', { class: 'pr-conv-rail-titulo' }, h('strong', {}, tr('Chat')), h('small', {}, tr('Canal, grupos e diretas'))),
      h('div', { class: 'pr-conv-rail-acoes-topo' }, btnRailFechar, btnConvites, nova)),
    filtros,
    busca.no,
    lista);
  tela.append(
    lateral,
    h('div', { class: 'pr-conv-principal' },
      h('header', { class: 'pr-conv-principal-topo', id: 'chat-topo' }, cabeca),
      historico,
      h('div', { class: 'pr-chat-composer' },
        nivel,
        DS.campo(tr('Mensagem'), campo, { id: 'chat-mensagem', inteiro: true }),
        h('div', { class: 'pr-chat-barra' }, ferramentas, btnEnviar, figPicker),
        arquivoInput)));
  el.append(aviso, tela);

  await Promise.all([carregarConversas(), carregarCanal(), atualizarNivel()]);
  await carregarMeusConvites();
  // O recado do link pode chegar antes desta montagem: a pendência fica guardada e é consumida agora.
  entregarConviteAoChat = conviteId => { abrirConvitePendente = null; void abrirConviteDoLink(conviteId); };
  const conviteDoLinkPendente = abrirConvitePendente; abrirConvitePendente = null;
  if (abrirConversaPendente) {
    const pendente = abrirConversaPendente; abrirConversaPendente = null;
    selecionado = { tipo: 'PRIVADA', id: pendente };
  } else if (canalDisponivel) {
    selecionado = { tipo: 'CANAL' };
  } else if (conversas.length) {
    selecionado = { tipo: 'PRIVADA', id: conversas[0].id };
  }
  desenhar();
  if (selecionado?.tipo === 'PRIVADA') await carregarMensagensPrivadas();
  if (conviteDoLinkPendente) await abrirConviteDoLink(conviteDoLinkPendente);
  iniciarPoller();

  // A troca de tela/aba encerra o microfone sem enviar o áudio que estava sendo gravado.
  let esteveNaTela = false;
  const observadorDaSecao = typeof MutationObserver === 'function' ? new MutationObserver(() => {
    if (historico.isConnected) esteveNaTela = true;
    else if (esteveNaTela) { pararPoller(); observadorDaSecao.disconnect(); }
  }) : null;
  observadorDaSecao?.observe(document.body, { childList: true, subtree: true });
};

/** Fórum público global da instalação: posts sobre qualidade e desenvolvimento, com assuntos, formatação leve, câmera, comentários, curtidas, reposts e análise sob demanda dos agentes. */
const montarForum = async (el, somenteLeitura) => {
  const LIMITE_ANEXO = 700 * 1024;
  const ASSUNTOS = ['Testes', 'Bug', 'Dica', 'Pergunta', 'Release'];
  const minhaId = String(window.PrumoConta?.sessao?.()?.usuario?.id || '');
  const meuNome = String(window.PrumoConta?.sessao?.()?.usuario?.nome || '');
  let posts = [], poller = null, analisando = new Set(), assinaturaFeed = null, avataresCarregados = false;
  let filtroAssunto = '', camera = null, postEmEdicao = null, comentarioEmEdicao = null;
  let mençõesAtivas = []; // { tipo: 'projeto'|'usuario', id, nome, url? }

  const feed = h('div', { class: 'pr-conv-lista pr-forum-feed', role: 'feed', 'aria-label': tr('Posts do fórum') });
  const campo = h('textarea', { id: 'forum-texto', class: 'pr-forum-campo', maxlength: '8000', rows: '4', 'aria-label': tr('Novo post'), placeholder: tr('Compartilhe o que está testando, desenvolvendo ou aprendendo sobre qualidade… Use @ para mencionar projetos ou pessoas') });
  const assuntoInput = h('input', { id: 'forum-assunto', class: 'pr-forum-assunto-campo', type: 'text', maxlength: '40', placeholder: tr('Assunto do post (opcional)'), 'aria-label': tr('Assunto do post') });
  const chipsAssunto = h('div', { class: 'pr-forum-chips', role: 'group', 'aria-label': tr('Assuntos sugeridos') });
  const filtros = h('div', { class: 'pr-forum-filtros', id: 'forum-filtros', role: 'group', 'aria-label': tr('Filtrar o feed por assunto') });
  const publicacao = h('div', { class: 'pr-forum-publicar' });
  const aviso = h('div', { class: 'pr-conv-aviso' });
  const anexosEscolhidos = [];
  const anexosNo = h('div', { class: 'pr-forum-anexos' });
  const arquivoInput = h('input', { type: 'file', id: 'forum-anexo', class: 'pr-chat-oculto' });
  const fotoInput = h('input', { type: 'file', id: 'forum-foto-arquivo', class: 'pr-chat-oculto', accept: 'image/*' });
  const capturaInput = h('input', { type: 'file', id: 'forum-captura', class: 'pr-chat-oculto', accept: 'image/*', capture: 'environment' });
  const mençõesContainer = h('div', { class: 'pr-forum-menções' });
  const popoverMenções = h('div', { class: 'pr-forum-popover-menções', hidden: '' });
  let btnExpandir = null;
  let buscaTexto = '', buscaAutorId = '', buscaData = '';

  // Busca do fórum: palavra/assunto/pessoa em texto livre, autor específico e data, para achar postagens antigas sem depender de rolagem.
  const { input: buscaTextoInput, no: buscaCampo } = DS.busca({ id: 'forum-busca-texto', placeholder: tr('Buscar por palavra, assunto ou pessoa…'), rotulo: tr('Buscar posts') });
  const buscaAutorSelect = h('select', { id: 'forum-busca-autor', class: 'pr-forum-busca-select', 'aria-label': tr('Filtrar por pessoa') });
  const buscaDataInput = h('input', { type: 'date', id: 'forum-busca-data', class: 'pr-forum-busca-data', 'aria-label': tr('Filtrar por data') });
  const buscaLimpar = h('button', { type: 'button', id: 'forum-busca-limpar', class: 'pr-forum-busca-limpar', hidden: '', onclick: () => {
    buscaTexto = ''; buscaAutorId = ''; buscaData = '';
    buscaTextoInput.value = ''; buscaAutorSelect.value = ''; buscaDataInput.value = '';
    desenharFeed();
  } }, tr('Limpar busca'));
  const busca = h('div', { class: 'pr-forum-busca', role: 'search', 'aria-label': tr('Buscar no fórum') }, buscaCampo, buscaAutorSelect, buscaDataInput, buscaLimpar);
  buscaTextoInput.addEventListener('input', () => { buscaTexto = buscaTextoInput.value; desenharFeed(); });
  buscaAutorSelect.addEventListener('change', () => { buscaAutorId = buscaAutorSelect.value; desenharFeed(); });
  buscaDataInput.addEventListener('change', () => { buscaData = buscaDataInput.value; desenharFeed(); });

  function expandir() {
    publicacao.setAttribute('class', 'pr-forum-publicar expandido');
    btnExpandir?.setAttribute('aria-expanded', 'true');
    if (!somenteLeitura) campo.focus?.();
  }
  function recolher() {
    publicacao.setAttribute('class', 'pr-forum-publicar');
    btnExpandir?.setAttribute('aria-expanded', 'false');
  }

  const desenharAnexos = () => {
    anexosNo.replaceChildren(...anexosEscolhidos.map((a, i) => {
      const ehImagem = /^image\//.test(a.mime || '');
      const remover = h('button', { type: 'button', class: 'pr-forum-anexo-remover', onclick: () => { anexosEscolhidos.splice(i, 1); desenharAnexos(); } }, DS.icone('fechar'));
      if (ehImagem && a.dados) {
        const url = 'data:' + a.mime + ';base64,' + a.dados;
        return h('div', { class: 'pr-forum-anexo-imagem' },
          h('img', { src: url, alt: a.nome, draggable: 'false' }),
          remover);
      }
      return h('div', { class: 'pr-forum-anexo-arquivo' },
        h('div', { class: 'pr-forum-anexo-arquivo-info' }, DS.icone('arquivo'), h('span', {}, a.nome)),
        remover);
    }));
  };
  function adicionarAnexo(arquivo, nomeSugerido) {
    if (!arquivo) return;
    expandir();
    if (anexosEscolhidos.length >= 3) { avisar(tr('Máximo de 3 anexos por post.'), true); return; }
    if (arquivo.size > LIMITE_ANEXO) { avisar(tr('Anexo acima de 700 KB; escolha um arquivo menor.'), true); return; }
    const leitor = new FileReader();
    leitor.onload = () => {
      anexosEscolhidos.push({ nome: String(nomeSugerido || arquivo.name || 'arquivo').slice(0, 120), mime: arquivo.type || 'application/octet-stream', tamanho: arquivo.size, dados: String(leitor.result).split(',')[1] || '' });
      desenharAnexos();
    };
    leitor.readAsDataURL(arquivo);
  }
  const escolherArquivo = input => { const f = input.files?.[0]; input.value = ''; adicionarAnexo(f); };
  arquivoInput.addEventListener('change', () => escolherArquivo(arquivoInput));
  fotoInput.addEventListener('change', () => escolherArquivo(fotoInput));
  capturaInput.addEventListener('change', () => escolherArquivo(capturaInput));

  function pintarChipsAssunto() {
    const atual = assuntoInput.value.trim().toLocaleLowerCase('pt-BR');
    chipsAssunto.replaceChildren(...ASSUNTOS.map(a => h('button', {
      type: 'button', class: 'pr-forum-chip', 'aria-pressed': String(atual === a.toLocaleLowerCase('pt-BR')),
      onclick: () => { assuntoInput.value = a; pintarChipsAssunto(); },
    }, tr(a))));
  }
  assuntoInput.addEventListener('input', pintarChipsAssunto);

  // Sistema de menções: detecta @ e mostra popover com sugestões de projetos e usuários.
  let popoverAberto = false;
  async function detectarMenções() {
    const texto = campo.value;
    const cursor = campo.selectionStart || 0;
    const antesDoCursor = texto.slice(0, cursor);
    const match = /@([a-zA-Z0-9_-]*)$/.exec(antesDoCursor);
    if (!match) { popoverMenções.hidden = true; popoverAberto = false; return; }
    const busca = match[1].toLowerCase();
    // Buscar projetos e usuários
    const sugestoes = [];
    try {
      const [projetos, usuarios] = await Promise.all([
        api.projetos?.().catch(() => []),
        api.chatUsuarios?.(busca).catch(() => ({ ok: true, data: [] })),
      ]);
      if (Array.isArray(projetos)) {
        for (const p of projetos) {
          const nome = String(p.nome || '').toLowerCase();
          if (!busca || nome.includes(busca)) {
            sugestoes.push({ tipo: 'projeto', id: p.id, nome: p.nome, canal: p.canalId, github: p.github, jira: p.jira });
          }
        }
      }
      if (usuarios?.ok && Array.isArray(usuarios.data)) {
        for (const u of usuarios.data) {
          const nome = String(u.nome || '').toLowerCase();
          if (!busca || nome.includes(busca)) {
            sugestoes.push({ tipo: 'usuario', id: u.id, nome: u.nome });
          }
        }
      }
    } catch { /* falha silenciosa */ }
    if (sugestoes.length === 0) { popoverMenções.hidden = true; popoverAberto = false; return; }
    popoverMenções.replaceChildren(
      ...sugestoes.slice(0, 8).map(s => {
        const icone = s.tipo === 'projeto' ? DS.icone('pasta') : DS.icone('pessoa');
        const sub = s.tipo === 'projeto' ? (s.canal ? 'Com canal' : s.github ? 'GitHub' : s.jira ? 'Jira' : 'Projeto') : 'Usuário';
        return h('button', {
          type: 'button', class: 'pr-forum-popover-item',
          onclick: () => inserirMenção(s),
        }, icone, h('div', { class: 'pr-forum-popover-item-info' }, h('strong', {}, s.nome), h('small', {}, sub)));
      })
    );
    popoverMenções.hidden = false;
    popoverAberto = true;
  }
  function inserirMenção(m) {
    const texto = campo.value;
    const cursor = campo.selectionStart || 0;
    const antes = texto.slice(0, cursor);
    const depois = texto.slice(cursor);
    const novoAntes = antes.replace(/@[a-zA-Z0-9_-]*$/, '@' + m.nome + ' ');
    campo.value = novoAntes + depois;
    const novaPos = novoAntes.length;
    if (typeof campo.setSelectionRange === 'function') campo.setSelectionRange(novaPos, novaPos);
    popoverMenções.hidden = true;
    popoverAberto = false;
    mençõesAtivas.push(m);
    desenharMenções();
    campo.focus?.();
  }
  function desenharMenções() {
    mençõesContainer.replaceChildren(...mençõesAtivas.map((m, i) => {
      const remover = h('button', { type: 'button', class: 'pr-forum-menção-remover', onclick: () => { mençõesAtivas.splice(i, 1); desenharMenções(); } }, '×');
      const icone = m.tipo === 'projeto' ? DS.icone('pasta') : DS.icone('pessoa');
      return h('span', { class: 'pr-forum-menção' }, icone, h('span', {}, m.nome), remover);
    }));
  }
  campo.addEventListener('input', detectarMenções);
  campo.addEventListener('keyup', e => { if (e.key === 'Escape' && popoverAberto) { popoverMenções.hidden = true; popoverAberto = false; } });

  function assuntosDoFeed() {
    return [...new Set(posts.map(p => String(p.assunto || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  function desenharFiltros() {
    const lista = assuntosDoFeed();
    filtros.hidden = lista.length === 0;
    if (!lista.length) { filtros.replaceChildren(); return; }
    const chip = (valor, rotulo) => h('button', {
      type: 'button', class: 'pr-forum-filtro', 'aria-pressed': String(filtroAssunto === valor),
      onclick: () => { filtroAssunto = valor; desenharFeed(); },
    }, rotulo);
    filtros.replaceChildren(chip('', tr('Todos')), ...lista.map(a => chip(a, tr(a))));
  }

  function pararCamera() {
    try { camera?.getTracks?.().forEach(t => t.stop?.()); } catch { /* a câmera já pode ter sido encerrada */ }
    camera = null;
  }
  async function tirarFoto(video) {
    if (typeof document.createElement !== 'function') return;
    const largura = Number(video.videoWidth) || 1280, altura = Number(video.videoHeight) || 720;
    const tela = document.createElement('canvas');
    tela.width = largura; tela.height = altura;
    const contexto = tela.getContext?.('2d');
    if (!contexto) { avisar(tr('Não foi possível capturar a foto.'), true); return; }
    contexto.drawImage(video, 0, 0, largura, altura);
    const foto = await new Promise(resolve => tela.toBlob(resolve, 'image/jpeg', .82));
    if (!foto) { avisar(tr('Não foi possível capturar a foto.'), true); return; }
    if (foto.size > LIMITE_ANEXO) { avisar(tr('A foto ficou acima de 700 KB; enquadre mais perto ou use uma resolução menor.'), true); return; }
    adicionarAnexo(foto, 'foto-' + Date.now() + '.jpg');
    pararCamera();
    DS.fecharModal();
  }
  function abrirCamera() {
    if (somenteLeitura) return;
    expandir();
    const video = h('video', { class: 'pr-forum-camera-video', autoplay: '', playsinline: '', muted: '' });
    const dica = h('p', { class: 'ds-desc' }, tr('Permita o uso da câmera para tirar a foto.'));
    const tirar = DS.acao('Tirar foto', () => void tirarFoto(video), { id: 'forum-camera-tirar', primaria: true, icone: 'imagem' });
    const doCelular = DS.acao('Usar a câmera do celular', () => capturaInput.click(), { id: 'forum-camera-celular', icone: 'subir' });
    DS.modal(tr('Tirar foto'), [
      h('div', { class: 'pr-forum-camera' }, video, dica),
      h('p', { class: 'ds-desc' }, tr('A foto entra como anexo do post; nada é enviado antes de publicar.')),
      DS.rodape(doCelular, tirar),
    ]);
    const dialogo = typeof document.getElementById === 'function' ? document.getElementById('qualidade-dialog') : null;
    dialogo?.addEventListener('close', pararCamera, { once: true });
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav?.mediaDevices?.getUserMedia) {
      tirar.disabled = true;
      dica.textContent = tr('A câmera não está disponível neste computador. Use a câmera do celular ou anexe uma foto.');
      return;
    }
    nav.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(stream => {
      camera = stream;
      video.srcObject = stream;
      const iniciar = () => { try { void video.play(); } catch { /* prévia estática até o próximo quadro */ } };
      if (typeof video.addEventListener === 'function') video.addEventListener('loadedmetadata', iniciar, { once: true });
      else iniciar();
      dica.textContent = tr('Enquadre o que quer mostrar e toque em Tirar foto.');
    }).catch(() => {
      tirar.disabled = true;
      dica.textContent = tr('Não foi possível abrir a câmera. Verifique a permissão ou use a câmera do celular.');
    });
  }

  async function carregar(silencioso = false) {
    const r = await api.forumListar().catch(erro => ({ ok: false, error: erro }));
    if (!r || !r.ok) { window.PrumoConta?.tratarErro?.(r?.error); if (!silencioso) avisar(textoErro(r?.error), true); return false; }
    posts = Array.isArray(r.data?.posts) ? r.data.posts : [];
    if (filtroAssunto && !posts.some(p => String(p.assunto || '') === filtroAssunto)) filtroAssunto = '';
    // Autores do fórum trazem só id/nome: o mapa id→avatar vem de chatUsuarios (pessoas da instalação), uma vez por seção.
    if (!avataresCarregados && typeof api.chatUsuarios === 'function') {
      const ru = await api.chatUsuarios('').catch(() => null);
      if (ru?.ok && Array.isArray(ru.data)) registrarAvatares(ru.data);
      avataresCarregados = true;
    }
    // Sem mudança real, não recria o feed: isso apagava o comentário em digitação e a rolagem a cada 8 s.
    const assinatura = posts.map(p => [p.id, p.em, p.texto?.length || 0, p.assunto || '', (p.comentarios || []).map(c => [c.id, c.texto?.length || 0, c.editadoEm || '', c.apagadoEm || ''].join(',')).join(';'), (p.curtidas || []).length, (p.reposts || []).length, p.analise?.em || '', p.repostDe?.texto?.length || 0, p.editadoEm || '', p.apagadoEm || ''].join(':')).join('|');
    if (assinatura !== assinaturaFeed) { assinaturaFeed = assinatura; desenharFeed(); }
    return true;
  }

  function anexoNo(a) {
    const url = 'data:' + a.mime + ';base64,' + a.dados;
    return /^image\//.test(a.mime)
      ? h('img', { src: url, alt: a.nome, loading: 'lazy' })
      : h('a', { href: url, download: a.nome }, a.nome);
  }

  function editorDoPost(p) {
    const editor = h('textarea', { id: 'forum-editar-' + p.id, class: 'pr-forum-campo', rows: '4', maxlength: '8000', 'aria-label': tr('Editar post') });
    editor.value = String(p.texto || '');
    editor.disabled = somenteLeitura;
    editor.focus?.();
    editor.addEventListener?.('keydown', e => {
      if (e.key === 'Escape') { postEmEdicao = null; desenharFeed(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void salvarEdicaoDoPost(p, editor); }
    });
    const editorAssunto = h('input', { type: 'text', class: 'pr-forum-assunto-campo', maxlength: '40', placeholder: tr('Assunto (opcional)'), 'aria-label': tr('Assunto do post') });
    editorAssunto.value = String(p.assunto || '');
    const salvar = DS.acao('Salvar', () => salvarEdicaoDoPost(p, editor, editorAssunto), { id: 'forum-editar-salvar', primaria: true });
    const cancelar = DS.acao('Cancelar', () => { postEmEdicao = null; desenharFeed(); }, { id: 'forum-editar-cancelar' });
    return h('div', { class: 'pr-forum-editar-area' },
      editor,
      h('div', { class: 'pr-forum-assunto-linha' }, h('span', { class: 'pr-forum-secao' }, tr('Assunto')), editorAssunto),
      h('div', { class: 'pr-forum-editar-acoes' }, cancelar, salvar));
  }

  async function salvarEdicaoDoPost(p, editor, editorAssunto) {
    const novoTexto = String(editor.value || '').trim();
    const novoAssunto = editorAssunto ? String(editorAssunto.value || '').trim() : (p.assunto || '');
    if (!novoTexto && !p.repostDe) { avisar(tr('Escreva o post antes de salvar.'), true); return false; }
    if (novoTexto === String(p.texto || '').trim() && novoAssunto === String(p.assunto || '').trim()) { postEmEdicao = null; desenharFeed(); return true; }
    const r = await api.forumEditar(p.id, novoTexto, novoAssunto || undefined).catch(erro => ({ ok: false, error: erro }));
    if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return false; }
    postEmEdicao = null;
    assinaturaFeed = null;
    await carregar();
    return true;
  }

  function confirmarRemocaoDoPost(p) {
    const confirmar = DS.acao('Remover post', async () => {
      const r = await api.forumApagar(p.id).catch(erro => ({ ok: false, error: erro }));
      if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      assinaturaFeed = null;
      await carregar();
    }, { id: 'forum-apagar-confirmar', primaria: true, icone: 'lixeira' });
    DS.modal(tr('Remover este post?'), [
      h('p', { class: 'ds-desc' }, tr('O post some do fórum para todo mundo, com comentários, curtidas e análises. O conteúdo fica só como evidência interna.')),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'forum-apagar-cancelar' }), confirmar),
    ]);
  }

  function editorDoComentario(postId, c) {
    const editor = h('textarea', { id: 'forum-editar-comentario-' + c.id, class: 'pr-forum-coment-editor', rows: '2', maxlength: '2000', 'aria-label': tr('Editar comentário') });
    editor.value = String(c.texto || '');
    editor.disabled = somenteLeitura;
    editor.focus?.();
    editor.addEventListener?.('keydown', e => {
      if (e.key === 'Escape') { comentarioEmEdicao = null; desenharFeed(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void salvarEdicaoDoComentario(postId, c, editor); }
    });
    const salvar = DS.acao('Salvar', () => salvarEdicaoDoComentario(postId, c, editor), { id: 'forum-coment-editar-salvar', primaria: true, compacto: true });
    const cancelar = DS.acao('Cancelar', () => { comentarioEmEdicao = null; desenharFeed(); }, { id: 'forum-coment-editar-cancelar', compacto: true });
    return h('div', { class: 'pr-forum-coment-editar' }, editor, h('div', { class: 'pr-forum-coment-editar-acoes' }, cancelar, salvar));
  }

  async function salvarEdicaoDoComentario(postId, c, editor) {
    const novoTexto = String(editor.value || '').trim();
    if (!novoTexto) { avisar(tr('Escreva o comentário antes de salvar.'), true); return false; }
    if (novoTexto === String(c.texto || '').trim()) { comentarioEmEdicao = null; desenharFeed(); return true; }
    const r = await api.forumComentarioEditar(postId, c.id, novoTexto).catch(erro => ({ ok: false, error: erro }));
    if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return false; }
    comentarioEmEdicao = null;
    assinaturaFeed = null;
    await carregar();
    return true;
  }

  function confirmarRemocaoDoComentario(postId, c) {
    const confirmar = DS.acao('Remover comentário', async () => {
      const r = await api.forumComentarioApagar(postId, c.id).catch(erro => ({ ok: false, error: erro }));
      if (!r?.ok) { window.PrumoConta?.tratarErro?.(r?.error); avisar(textoErro(r?.error), true); return; }
      DS.fecharModal();
      assinaturaFeed = null;
      await carregar();
    }, { id: 'forum-coment-apagar-confirmar', primaria: true, icone: 'lixeira' });
    DS.modal(tr('Remover este comentário?'), [
      h('p', { class: 'ds-desc' }, tr('O conteúdo do comentário é apagado e fica a marca "Comentário removido".')),
      DS.rodape(DS.acao('Cancelar', () => DS.fecharModal(), { id: 'forum-coment-apagar-cancelar' }), confirmar),
    ]);
  }

  function postNo(p) {
    const comentarios = Array.isArray(p.comentarios) ? p.comentarios : [];
    const comentario = h('input', { id: 'forum-comentario-' + p.id, type: 'text', maxlength: '2000', placeholder: tr('Escreva um comentário…'), 'aria-label': tr('Comentar') });
    const btnComentar = DS.acao('Comentar', async () => {
      const texto = comentario.value.trim();
      if (!texto) { avisar(tr('Escreva um comentário antes de enviar.'), true); return; }
      const r = await api.forumComentar(p.id, texto).catch(erro => ({ ok: false, error: erro }));
      if (!r?.ok) { avisar(textoErro(r?.error), true); return; }
      await carregar();
    }, { compacto: true, icone: 'mensagem', desabilitado: somenteLeitura });
    comentario.addEventListener?.('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); btnComentar.click(); } });

    const btnAnalisar = DS.acao(p.analise ? 'Analisar de novo' : 'Analisar', async () => {
      analisando.add(p.id); desenharFeed();
      const r = await api.forumAnalisar(p.id).catch(erro => ({ ok: false, error: erro }));
      analisando.delete(p.id);
      if (!r?.ok) { avisar(textoErro(r?.error), true); desenharFeed(); return; }
      await carregar();
    }, { compacto: true, icone: 'ajustes', desabilitado: somenteLeitura || analisando.has(p.id) });

    // Curtir: toggle otimista na hora; a resposta devolve o post e reconcilia contagem e estado.
    const curtidas = Array.isArray(p.curtidas) ? p.curtidas : [];
    let nCurtidas = curtidas.length;
    let curti = !!minhaId && curtidas.some(c => c && String(c.autorId || '') === minhaId);
    const contadorCurtidas = h('span', { class: 'pr-forum-contador', 'data-i18n-ignore': '' }, String(nCurtidas));
    const btnCurtir = h('button', { type: 'button', class: 'pr-forum-acao' + (curti ? ' ativa' : ''), 'aria-pressed': String(curti), disabled: !!somenteLeitura,
      onclick: async () => {
        curti = !curti; nCurtidas += curti ? 1 : -1; pintarCurtida();
        const r = await api.forumCurtir(p.id).catch(erro => ({ ok: false, error: erro }));
        if (!r?.ok) {
          curti = !curti; nCurtidas += curti ? 1 : -1; pintarCurtida();
          avisar(textoErro(r?.error), true);
          return;
        }
        const volta = Array.isArray(r.data?.curtidas) ? r.data.curtidas : null;
        if (volta) {
          nCurtidas = volta.length;
          curti = !!minhaId && volta.some(c => c && String(c.autorId || '') === minhaId);
          pintarCurtida();
        }
      } },
      DS.icone('curtir'), tr('Curtir'), contadorCurtidas);
    const pintarCurtida = () => {
      btnCurtir.className = 'pr-forum-acao' + (curti ? ' ativa' : '');
      btnCurtir.setAttribute('aria-pressed', String(curti));
      contadorCurtidas.textContent = String(nCurtidas);
    };
    const btnAcaoComentar = h('button', { type: 'button', class: 'pr-forum-acao', onclick: () => comentario.focus() },
      DS.icone('mensagem'), tr('Comentar'), h('span', { class: 'pr-forum-contador', 'data-i18n-ignore': '' }, String(comentarios.length)));

    // Repostar: modal com comentário opcional; o feed recarrega e o repost aparece no topo.
    const abrirRepost = () => {
      const textoRepost = h('textarea', { id: 'forum-repost-texto', rows: '3', maxlength: '2000', placeholder: tr('Adicione um comentário (opcional)'), 'aria-label': tr('Adicione um comentário (opcional)') });
      const confirmar = DS.acao('Repostar', async () => {
        const r = await api.forumRepostar(p.id, textoRepost.value.trim() || undefined).catch(erro => ({ ok: false, error: erro }));
        if (!r?.ok) { avisar(textoErro(r?.error), true); return; }
        DS.fecharModal();
        await carregar();
      }, { id: 'forum-repost-confirmar', primaria: true, icone: 'repostar' });
      DS.modal(tr('Repostar'), [h('p', { class: 'ds-desc' }, tr('Compartilhe este post no fórum com a sua rede.')), textoRepost, DS.rodape(confirmar)]);
      textoRepost.focus();
    };
    const btnRepostar = h('button', { type: 'button', class: 'pr-forum-acao', disabled: !!somenteLeitura, onclick: abrirRepost },
      DS.icone('repostar'), tr('Repostar'));

    // CTA de conversa direta com o autor do post (some no próprio post).
    const conversarCom = async () => {
      const r = await api.chatAbrirdireta(p.autor.id).catch(erro => ({ ok: false, error: erro }));
      if (!r?.ok) { avisar(textoErro(r?.error), true); return; }
      abrirConversaPendente = r.data?.id || null;
      if (typeof trocarParaChat === 'function') await trocarParaChat();
    };
    const btnMensagem = (p.autor?.id && p.autor.id !== minhaId)
      ? h('button', { type: 'button', class: 'pr-forum-msg', onclick: conversarCom }, DS.icone('mensagem'), tr('Enviar mensagem'))
      : null;

    const autorNome = p.autor.id === minhaId ? meuNome || p.autor.nome : p.autor.nome;
    const quando = new Date(p.em).toLocaleString([], { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const repostDe = p.repostDe && typeof p.repostDe === 'object' ? p.repostDe : null;
    const assunto = String(p.assunto || '').trim();
    const minha = p.autor.id === minhaId;
    const acoesPost = minha && !somenteLeitura && postEmEdicao !== p.id
      ? h('span', { class: 'pr-forum-acoes-post' },
          h('button', { type: 'button', class: 'ds-icone-btn pr-forum-acao-post', id: 'forum-editar-' + p.id + '-botao', title: tr('Editar post'), 'aria-label': tr('Editar post'),
            onclick: () => { postEmEdicao = p.id; desenharFeed(); } }, DS.icone('editar')),
          h('button', { type: 'button', class: 'ds-icone-btn pr-forum-acao-post', id: 'forum-apagar-' + p.id, title: tr('Remover post'), 'aria-label': tr('Remover post'),
            onclick: () => confirmarRemocaoDoPost(p) }, DS.icone('lixeira')))
      : null;

    return h('article', { class: 'pr-forum-post', 'aria-label': tr('Post do fórum'), 'data-minha': minha ? 'sim' : null },
      h('header', { class: 'pr-forum-post-topo' },
        avatarDe(p.autor, 'pr-chat-ava'),
        h('div', { class: 'pr-forum-autor' },
          h('strong', { 'data-i18n-ignore': '' }, autorNome),
          h('time', { class: 'pr-forum-quando', datetime: p.em }, quando),
          p.editadoEm ? h('span', { class: 'pr-forum-editada' }, tr('editada')) : null,
          assunto ? h('button', { type: 'button', class: 'pr-forum-assunto', title: tr('Filtrar por este assunto'), onclick: () => { filtroAssunto = assunto; desenharFeed(); } }, tr(assunto)) : null),
        acoesPost,
        btnMensagem),
      postEmEdicao === p.id ? editorDoPost(p) : h('div', {},
        repostDe ? h('div', { class: 'pr-forum-repost' },
          h('div', { class: 'pr-forum-repost-topo' }, DS.icone('repostar'),
            h('span', {}, h('span', { 'data-i18n-ignore': '' }, autorNome), ' ', tr('republicou'))),
          h('div', { class: 'pr-forum-repost-card' },
            h('strong', { 'data-i18n-ignore': '' }, String(repostDe.autor?.nome || tr('Pessoa'))),
            h('p', { 'data-i18n-ignore': '' }, String(repostDe.texto || '').slice(0, 280)))) : null,
        p.texto ? h('div', { class: 'pr-forum-texto', 'data-i18n-ignore': '' }, ...textoFormatado(p.texto)) : null,
        p.anexos?.length ? h('div', { class: 'pr-forum-anexos' }, p.anexos.map(anexoNo)) : null),
      postEmEdicao === p.id ? null : h('div', {},
        p.analise ? h('div', { class: 'pr-forum-analise' },
          h('div', { class: 'pr-forum-analise-topo' }, DS.icone('ajustes'), h('strong', {}, tr('Análise do agente')), semTraducao(p.analise.agenteNome),
            h('time', { class: 'pr-forum-quando', datetime: p.analise.em }, new Date(p.analise.em).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))),
          h('p', { 'data-i18n-ignore': '' }, p.analise.texto)) : null,
        h('div', { class: 'pr-forum-acoes' }, btnCurtir, btnAcaoComentar, btnRepostar, btnAnalisar, analisando.has(p.id) ? h('span', { class: 'suave' }, tr('Analisando…')) : null),
        comentarios.length ? h('div', { class: 'pr-forum-comentario-novo' },
          h('span', { class: 'pr-forum-secao' }, contar(comentarios.length, '1 comentário', '{n} comentários')),
          ...comentarios.map(c => {
            const cMinha = c.autor.id === minhaId;
            const cRemovida = !!c.apagadoEm;
            const cAcoes = cMinha && !somenteLeitura && !cRemovida && comentarioEmEdicao !== c.id
              ? h('span', { class: 'pr-forum-coment-acoes' },
                  h('button', { type: 'button', class: 'ds-link pr-forum-coment-acao', id: 'forum-coment-editar-' + c.id, title: tr('Editar comentário'), 'aria-label': tr('Editar comentário'),
                    onclick: () => { comentarioEmEdicao = c.id; desenharFeed(); } }, DS.icone('editar')),
                  h('button', { type: 'button', class: 'ds-link pr-forum-coment-acao', id: 'forum-coment-apagar-' + c.id, title: tr('Remover comentário'), 'aria-label': tr('Remover comentário'),
                    onclick: () => confirmarRemocaoDoComentario(p.id, c) }, DS.icone('lixeira')))
              : null;
            return h('div', { class: 'pr-forum-coment' + (cRemovida ? ' pr-forum-coment-removido' : ''), 'data-minha': cMinha ? 'sim' : null },
              avatarDe(c.autor, 'pr-chat-ava'),
              h('div', { class: 'pr-forum-coment-corpo' },
                h('span', { class: 'pr-forum-coment-meta' },
                  h('strong', { 'data-i18n-ignore': '' }, cMinha ? tr('Você') : c.autor.nome), ' ',
                  h('time', { class: 'pr-forum-quando', datetime: c.em }, new Date(c.em).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })),
                  !cRemovida && c.editadoEm ? h('span', { class: 'pr-forum-editada' }, tr('editada')) : null,
                  cAcoes),
                cRemovida ? h('div', { class: 'pr-forum-coment-removida' }, tr('Comentário removido'))
                  : comentarioEmEdicao === c.id ? editorDoComentario(p.id, c)
                    : h('div', { class: 'pr-forum-coment-texto', 'data-i18n-ignore': '' }, ...textoFormatado(c.texto))));
          })) : null,
        somenteLeitura ? null : h('div', { class: 'pr-forum-comentar' },
          DS.campo(tr('Comentar'), comentario, { id: 'forum-comentario-' + p.id }), btnComentar)));
  }

  /* Quem já postou ou comentou no feed carregado: alimenta o seletor de pessoa da busca. */
  function participantesDoFeed() {
    const participantes = new Map();
    for (const p of posts) {
      if (p.autor?.id) participantes.set(String(p.autor.id), p.autor.nome);
      for (const c of Array.isArray(p.comentarios) ? p.comentarios : []) { if (c?.autor?.id) participantes.set(String(c.autor.id), c.autor.nome); }
    }
    return [...participantes.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  }

  function postCorresponde(p) {
    if (buscaAutorId && String(p.autor?.id || '') !== buscaAutorId) return false;
    if (buscaData && new Date(p.em).toISOString().slice(0, 10) !== buscaData) return false;
    const termo = buscaTexto.trim().toLocaleLowerCase('pt-BR');
    if (termo) {
      const alvo = [p.texto, p.assunto, p.autor?.nome].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
      if (!alvo.includes(termo)) return false;
    }
    return true;
  }

  function desenharFeed() {
    const buscaAtiva = !!(buscaTexto.trim() || buscaAutorId || buscaData);
    // Post removido some do feed de todo mundo: a marca "Post removido" só existe como evidência no backend, ninguém precisa ver que algo foi apagado.
    let visiveis = posts.filter(p => !p.apagadoEm);
    if (filtroAssunto) visiveis = visiveis.filter(p => String(p.assunto || '') === filtroAssunto);
    if (buscaAtiva) visiveis = visiveis.filter(postCorresponde);
    feed.replaceChildren();
    if (!visiveis.length) {
      feed.append(vazioConversas(buscaAtiva
        ? { id: 'forum-vazio', titulo: tr('Nenhum post encontrado'), texto: tr('Tente outra palavra, pessoa ou data.') }
        : filtroAssunto
          ? { id: 'forum-vazio', titulo: tr('Nenhum post com este assunto'), texto: tr('Escolha outro assunto ou publique o primeiro sobre ele.') }
          : { id: 'forum-vazio', titulo: tr('Nenhum post ainda'), texto: tr('Seja a primeira pessoa a compartilhar algo sobre qualidade, testes ou desenvolvimento.') }));
    } else {
      for (const p of visiveis) feed.append(postNo(p));
    }
    desenharFiltros();
    desenharBusca();
  }

  /* Seletor de pessoa reflete quem está no feed carregado; o restante da busca não depende de redesenho. */
  function desenharBusca() {
    const selecionado = buscaAutorSelect.value || buscaAutorId;
    buscaAutorSelect.replaceChildren(
      h('option', { value: '' }, tr('Todas as pessoas')),
      ...participantesDoFeed().map(([id, nome]) => h('option', { value: id }, id === minhaId ? meuNome || nome : nome)));
    buscaAutorSelect.value = selecionado;
    buscaLimpar.hidden = !(buscaTexto.trim() || buscaAutorId || buscaData);
  }

  const publicar = DS.acao('Publicar', async () => {
    const texto = campo.value.trim();
    if (!texto) { avisar(tr('Escreva o post antes de publicar.'), true); expandir(); return; }
    const assunto = assuntoInput.value.trim();
    const r = await api.forumPublicar(texto, anexosEscolhidos.length ? [...anexosEscolhidos] : undefined, assunto || undefined).catch(erro => ({ ok: false, error: erro }));
    if (!r?.ok) { avisar(textoErro(r?.error), true); return; }
    campo.value = ''; assuntoInput.value = ''; anexosEscolhidos.length = 0; desenharAnexos(); pintarChipsAssunto();
    filtroAssunto = ''; recolher();
    assinaturaFeed = null;
    await carregar();
  }, { id: 'forum-publicar', primaria: true, icone: 'mensagem', desabilitado: somenteLeitura });
  const cancelar = DS.acao('Cancelar', recolher, { id: 'forum-cancelar' });
  if (somenteLeitura) { campo.disabled = true; assuntoInput.disabled = true; }

  // Botões de ação rápida como ícones (estilo LinkedIn/Facebook).
  const iconeBtn = (rotulo, icone, fn, id) => h('button', {
    type: 'button', class: 'pr-forum-icone-acao', id: id || null, title: tr(rotulo), 'aria-label': tr(rotulo),
    disabled: !!somenteLeitura,
    onclick: () => { expandir(); fn(); },
  }, DS.icone(icone), h('span', {}, tr(rotulo)));
  const anexarBtn = iconeBtn('Anexar arquivo', 'clipe', () => arquivoInput.click(), 'forum-anexar');
  const fotoBtn = iconeBtn('Adicionar foto', 'imagem', () => fotoInput.click(), 'forum-foto');
  const cameraBtn2 = iconeBtn('Tirar foto', 'imagem', () => { expandir(); abrirCamera(); }, 'forum-camera');

  // Barra de formatação compacta.
  const formato = (rotulo, texto, marca) => h('button', {
    type: 'button', class: 'pr-forum-formato-btn', title: rotulo, 'aria-label': rotulo,
    onmousedown: evento => evento.preventDefault?.(),
    onclick: () => {
      const valor = String(campo.value ?? '');
      const inicio = typeof campo.selectionStart === 'number' ? campo.selectionStart : valor.length;
      const fim = typeof campo.selectionEnd === 'number' ? campo.selectionEnd : inicio;
      const resultado = formatarSelecao(valor, inicio, fim, marca);
      campo.value = resultado.texto;
      if (typeof campo.setSelectionRange === 'function') campo.setSelectionRange(resultado.inicio, resultado.fim);
      campo.focus?.();
    },
  }, texto);

  // Linha do compositor: avatar + placeholder clicável (estilo LinkedIn).
  const linhaCompositor = h('div', { class: 'pr-forum-compositor-linha' },
    avatarDe({ id: minhaId, nome: meuNome }, 'pr-chat-ava'),
    h('div', { class: 'pr-forum-compositor-placeholder' },
      h('strong', {}, tr('Comece uma publicação')),
      h('small', {}, somenteLeitura ? tr('Conte o que está testando, desenvolvendo ou aprendendo.') : textoUi('forum.compositor', 'Conte o que está testando, desenvolvendo ou aprendendo.', { projeto: String(estado.espaco?.nome || '') }))));

  // Editor expandido: textarea sem borda, chips de assunto, formatação, anexos.
  const editor = h('div', { class: 'pr-forum-editor' },
    campo,
    mençõesContainer,
    popoverMenções,
    h('div', { class: 'pr-forum-assunto-linha' },
      h('span', { class: 'pr-forum-secao' }, tr('Assunto')),
      assuntoInput,
      chipsAssunto),
    anexosNo,
    h('div', { class: 'pr-forum-formato', role: 'toolbar', 'aria-label': tr('Formatação do texto') },
      formato(tr('Negrito'), 'B', '**'),
      formato(tr('Itálico'), 'I', '*'),
      formato(tr('Sublinhado'), 'U', '__'),
      formato(tr('Tachado'), 'S', '~~'),
      formato(tr('Código'), '</>', '`'),
      formato(tr('Título'), 'H', '# '),
      formato(tr('Lista'), tr('Lista'), '- '),
      formato(tr('Citação'), tr('Citação'), '> '),
      h('span', { class: 'pr-forum-formato-dica' }, tr('**negrito**, *itálico*, __sublinhado__, `código`'))));

  // Barra de ações inferior (sempre visível, estilo LinkedIn).
  const barraAcoes = h('div', { class: 'pr-forum-barra-acoes' },
    h('div', { class: 'pr-forum-acoes-rapidas' }, fotoBtn, anexarBtn, cameraBtn2),
    h('div', { class: 'pr-forum-acoes-enviar' }, cancelar, publicar));

  btnExpandir = h('button', { type: 'button', id: 'forum-expandir', class: 'pr-forum-expandir', 'aria-expanded': 'false', disabled: !!somenteLeitura, onclick: expandir }, tr('No que você está trabalhando?'));
  publicacao.append(
    linhaCompositor,
    btnExpandir,
    editor,
    barraAcoes,
    arquivoInput,
    fotoInput,
    capturaInput);
  pintarChipsAssunto();

  function iniciarPoller() {
    pararPoller();
    poller = setInterval(async () => { if (!feed.isConnected) { pararPoller(); return; } await carregar(true); }, 8000);
  }
  function pararPoller() { if (poller) { clearInterval(poller); poller = null; } }

  el.append(
    aviso,
    h('section', { class: 'pr-conv-tela pr-conv-forum', 'aria-label': tr('Fórum') },
      h('div', { class: 'pr-forum-wrap', role: 'region', 'aria-label': tr('Feed do fórum'), tabindex: '0' },
        h('header', { class: 'pr-forum-topo' },
          h('div', { class: 'pr-conv-rail-titulo' },
            h('strong', {}, tr('Fórum')),
            h('small', {}, tr('Público para toda a instalação · qualidade, testes e desenvolvimento')))),
        somenteLeitura ? null : publicacao,
        busca,
        h('div', { class: 'pr-forum-feed-topo' },
          h('span', { class: 'pr-forum-secao' }, tr('Publicações recentes')),
          filtros),
        feed)),
  );

  await carregar();
  iniciarPoller();
};
  for (const id of ['inicio', 'metricas', 'logs', 'agentes']) {
    const render = abas[id]; abas[id] = async el => { await render(el); const wrapper = h('section', { class: el.className }, ...el.childNodes); el.replaceChildren(wrapper); };
  }
  function iniciar() {
    flutuante = montarFlutuante();
    // Telas pedem ajuda ao Orquestrador pelo mesmo robô flutuante: abre a conversa e deixa o começo da pergunta no campo.
    // `nota` é o avesso: a tela conta o que fez (contexto aprovado, permissão alterada) e a conversa mostra, sem chamar a IA.
    window.PrumoOrquestrador = Object.freeze({ preparar: (texto) => { flutuante.abrir(); conversa.preparar(texto); }, abrir: () => flutuante.abrir(), nota: (linhas, rotulo) => conversa.nota(linhas, rotulo) });
    new MutationObserver(marcarTela).observe($('#conteudo'), { childList: true });
    const topo = document.querySelector('.topo-direita'); if (topo) new ResizeObserver(medirTopo).observe(topo);
    marcarTela();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true }); else iniciar();
})();
