'use strict';
/** Motor sonoro das notificações: assinaturas originais sintetizadas na hora, sem arquivo e sem biblioteca. */

/**
 * Assinaturas sonoras originais: cada personagem tem um timbre e um contorno próprios, sintetizados na hora.
 * Nenhuma delas é uma melodia de filme ou de jogo — o que dá o caráter é a onda, o intervalo e o ritmo dos ataques.
 * env: ataque/decay em segundos e pico relativo ao teto de ganho; camadas: mais de uma onda soando junto.
 */
const SONS = {
  classico: { nome: 'Clássico', familia: 'sinos', tipo: 'sine', notas: [[660, 0], [880, 0.14]] },
  magia: { nome: 'Cristais de magia', familia: 'sinos', tipo: 'sine', notas: [[1047, 0], [1319, 0.09], [988, 0.18], [1568, 0.27]], env: { ataque: 0.01, decade: 0.2, pico: 0.85 } },
  gelo: { nome: 'Sino de gelo', familia: 'sinos', tipo: 'sine', notas: [[2093, 0], [1760, 0.09], [1319, 0.2]], env: { ataque: 0.005, decade: 0.3, pico: 0.55 } },
  mago: { nome: 'Badalo do mago', familia: 'sinos', tipo: 'sine', notas: [[196, 0], [247, 0.12], [392, 0.25]], env: { ataque: 0.03, decade: 0.35, pico: 0.9 } },
  dragao: { nome: 'Asas de dragão', familia: 'criaturas', tipo: 'sawtooth', notas: [[147, 0], [220, 0.16], [196, 0.3], [294, 0.44]], env: { ataque: 0.05, decade: 0.22, pico: 0.6 } },
  serpente: { nome: 'Passo de serpente', familia: 'criaturas', tipo: 'triangle', notas: [[622, 0], [587, 0.07], [554, 0.14], [466, 0.22]], env: { ataque: 0.06, decade: 0.16, pico: 0.5 } },
  ligeira: { nome: 'Vento ligeiro', familia: 'criaturas', tipo: 'triangle', notas: [[659, 0], [988, 0.045], [784, 0.09], [1175, 0.135], [988, 0.18], [1319, 0.225]], env: { ataque: 0.003, decade: 0.1, pico: 0.55 } },
  herdeiro: {
    nome: 'Corneta do herdeiro', familia: 'criaturas', tipo: 'sawtooth', notas: [[294, 0], [440, 0.12], [587, 0.24], [440, 0.36]],
    camadas: [{ tipo: 'sawtooth', notas: [[294, 0], [440, 0.12], [587, 0.24], [440, 0.36]] }, { tipo: 'sine', notas: [[147, 0], [220, 0.12], [294, 0.24], [220, 0.36]] }],
    env: { ataque: 0.04, decade: 0.3, pico: 0.55 }
  },
  arcade: { nome: 'Arcade', familia: 'fliperama', tipo: 'square', notas: [[523, 0], [1047, 0.08], [784, 0.16], [1568, 0.24]], env: { ataque: 0.005, decade: 0.1, pico: 0.7 } },
  corvo: { nome: 'Grazido do corvo', familia: 'fliperama', tipo: 'square', notas: [[880, 0], [880, 0.055], [659, 0.15]], env: { ataque: 0.005, decade: 0.08, pico: 0.6 } },
  aprendiz: { nome: 'Centelha do aprendiz', familia: 'fliperama', tipo: 'square', notas: [[587, 0], [880, 0.045], [784, 0.09], [1175, 0.135], [1568, 0.18]], env: { ataque: 0.005, decade: 0.09, pico: 0.65 } },
  robo: { nome: 'Bip do robô', familia: 'fliperama', tipo: 'square', notas: [[988, 0], [988, 0.05], [1175, 0.13], [1175, 0.18]], env: { ataque: 0.003, decade: 0.06, pico: 0.5 } },
  voz: { nome: 'Voz do sistema', familia: 'fala', tipo: 'voz', notas: [] }
};
const FAMILIAS_DOS_SONS = [['sinos', 'Sinos e cristais'], ['criaturas', 'Criaturas e vento'], ['fliperama', 'Fliperama'], ['fala', 'Fala']];
/** Camadas que realmente tocam: um som sem `camadas` é uma camada só, com a própria onda e as próprias notas. */
const camadasDoSom = (som) => som.camadas || [{ tipo: som.tipo, notas: som.notas }];
/** Altura de cada barra do desenho: vem da frequência da nota, então o desenho é a partitura, não enfeite. */
const barrasDoSom = (som) => som.notas.map(([f]) => (f < 260 ? 1 : f < 550 ? 2 : f < 1000 ? 3 : f < 1500 ? 4 : 5));

let contextoDeAudio = null;
/** Um único contexto de áudio para o aplicativo inteiro: o navegador limita quantos existem e um contexto novo pode nascer suspenso. */
function audioParaTocar() {
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null;
  if (!contextoDeAudio || contextoDeAudio.state === 'closed') contextoDeAudio = new Ctx();
  if (contextoDeAudio.state === 'suspended') contextoDeAudio.resume().catch(() => {});
  return contextoDeAudio;
}
/** Tons curtos (≈0,4 s) sintetizados na hora. Falha de áudio nunca atrapalha o uso: devolve false e segue. */
function tocarSom(escolha, volume) {
  try {
    const prefs = estado.prefs || {};
    const nome = escolha || prefs.notificacoes?.som || 'classico';
    const nivel = volume === undefined ? (prefs.notificacoes?.volume ?? 40) : Number(volume);
    if (!(nivel > 0)) return false;
    const pico = Math.min(100, Math.max(0, nivel)) / 100 * 0.3;
    if (nome === 'voz') {
      if (!('speechSynthesis' in window)) return false;
      const idioma = PrumoI18n.idioma === 'en' ? 'en' : 'pt';
      const u = new SpeechSynthesisUtterance(tr('Você tem uma nova notificação no Prumo.'));
      const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(idioma));
      if (v) u.voice = v; u.lang = v?.lang || (idioma === 'en' ? 'en-US' : 'pt-BR'); u.volume = Math.min(1, pico / 0.3);
      speechSynthesis.speak(u);
      window.__prumoSom = (window.__prumoSom || 0) + 1; // contador observável pelos testes automatizados
      return true;
    }
    const som = SONS[nome] || SONS.classico;
    const ctx = audioParaTocar(); if (!ctx) return false;
    const env = { ataque: 0.02, decade: 0.14, pico: 1, ...som.env };
    const camadas = camadasDoSom(som);
    const fim = Math.max(0, ...camadas.flatMap((c) => c.notas.map((n) => n[1]))) + env.decade + 0.02;
    const t0 = ctx.currentTime + 0.05;
    for (const camada of camadas) for (const [freq, atraso] of camada.notas) {
      const osc = ctx.createOscillator(); const ganho = ctx.createGain();
      osc.type = camada.tipo; osc.frequency.value = freq;
      const picoDaNota = pico * env.pico / camadas.length;
      ganho.gain.setValueAtTime(0.0001, t0 + atraso);
      ganho.gain.exponentialRampToValueAtTime(picoDaNota, t0 + atraso + env.ataque);
      ganho.gain.exponentialRampToValueAtTime(0.0001, t0 + atraso + env.decade);
      osc.connect(ganho).connect(ctx.destination); osc.start(t0 + atraso); osc.stop(t0 + atraso + env.decade + 0.02);
    }
    window.__prumoSom = (window.__prumoSom || 0) + 1;
    window.__prumoAudio = () => ({ estado: ctx.state, tempo: +ctx.currentTime.toFixed(2), nota: fim });
    return true;
  } catch { return false; /* sem áudio: ignora */ }
}
