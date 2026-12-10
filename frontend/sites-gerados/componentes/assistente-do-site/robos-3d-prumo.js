'use strict';
// Robôs 3D dos agentes, gerados no próprio aplicativo com Three.js local (sem rede, sem imagens de terceiros).
// Um único renderizador WebGL desenha os robôs visíveis e copia cada quadro para o canvas do agente.
// Apresentação apenas: o movimento é visual e não indica execução. Movimento reduzido desenha um quadro parado.
window.PrumoRobos = window.PrumoRobos || (() => {
  const T = window.THREE; if (!T) return { criar: () => null };
  // Uma identidade por especialização; prévias locais reaproveitam a lista em ciclo.
  const VARIANTES = [
    { cor: 0x6ea8ff, casco: 0xe8edf6, visor: 'faixa', orelha: 'disco', crista: false, antena: false },
    { cor: 0x52e0c4, casco: 0xd5e3ec, visor: 'olhos', orelha: 'aleta', crista: true, antena: false },
    { cor: 0xb38cff, casco: 0x2c3240, visor: 'faixa', orelha: 'disco', crista: false, antena: true },
    { cor: 0xffa055, casco: 0x3b414d, visor: 'monocular', orelha: 'aleta', crista: false, antena: false },
    { cor: 0x7ee08a, casco: 0xe2e8ee, visor: 'olhos', orelha: 'disco', crista: true, antena: true },
    { cor: 0x6fd3ff, casco: 0x1f2532, visor: 'olhos', orelha: 'nenhuma', crista: true, antena: false },
    { cor: 0xff6f9a, casco: 0xedf0f5, visor: 'faixa', orelha: 'aleta', crista: false, antena: true },
    { cor: 0xf2c95b, casco: 0x2b303b, visor: 'monocular', orelha: 'disco', crista: true, antena: false },
    { cor: 0x9e92ff, casco: 0xe9e7f4, visor: 'olhos', orelha: 'aleta', crista: false, antena: true } // UI e UX: identidade lilás, robô 3D próprio
  ];
  const ENQUADRAMENTO = { lista: { fov: 25, z: 8.4, y: .1 }, perfil: { fov: 25, z: 7.4, y: -.05 }, cerebro: { fov: 27, z: 9, y: .1 } };
  // Enfeite alto recua um pouco a câmera para caber no quadro: [recuo, subida], pelo código do enfeite.
  const FOLGA_DO_ENFEITE = { 1: [.6, .14], 2: [1.5, .3], 3: [.5, .1], 4: [1.3, .28], 5: [.8, .16], 6: [.6, .12], 7: [.5, .1], 8: [.5, .1], 9: [.2, .05], 10: [.6, .12], 11: [.3, .06], 12: [.3, .06], 13: [.2, .04], 14: [.3, .06], 15: [.5, .1], 16: [.1, .02], 17: [.2, .04], 18: [.5, .1], 19: [.5, .1], 20: [.8, .16], 21: [.25, .05], 22: [.45, .09], 23: [.6, .12], 24: [.5, .1], 25: [.5, .1], 26: [.2, .04], 27: [.8, .16], 28: [1.7, .34], 29: [.3, .05], 30: [.6, .12], 31: [.5, .05], 32: [.1, .02], 33: [.1, .02], 34: [.1, .02], 35: [.3, .06], 36: [.7, .14], 37: [.8, .16], 38: [.8, .16], 39: [.5, .1] };
  let renderer = null, falhou = false, ambiente = null;
  function obterRenderer() {
    if (renderer || falhou) return renderer;
    // Sem WebGL (máquina virtual, GPU bloqueada, Linux sem aceleração) o Three.js escreve erro no console antes de falhar:
    // sonda antes e cai direto no retrato estático de quem chama.
    const sonda = document.createElement('canvas'), gl = sonda.getContext('webgl2') || sonda.getContext('webgl');
    if (!gl) { falhou = true; return null; }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
      // Ambiente de estúdio para reflexos do metal: gradiente frio com dois painéis de luz.
      const cena = new T.Scene(); const ceu = new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true }));
      const pos = ceu.geometry.attributes.position, cores = []; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 20; const c = new T.Color().setRGB(.05 + .25 * Math.max(0, y), .08 + .3 * Math.max(0, y), .16 + .45 * Math.max(0, y)); cores.push(c.r, c.g, c.b); }
      ceu.geometry.setAttribute('color', new T.Float32BufferAttribute(cores, 3)); cena.add(ceu);
      for (const [x, y, z, w, h, cor] of [[6, 5, 6, 6, 3, 0xffffff], [-7, 2, -3, 3, 6, 0x88aaff], [0, -6, 4, 8, 1, 0x553388]]) { const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: cor, side: T.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); cena.add(p); }
      const pm = new T.PMREMGenerator(renderer); ambiente = pm.fromScene(cena, .04).texture; pm.dispose();
    } catch { falhou = true; renderer = null; }
    return renderer;
  }
  // Androide por raymarching: a mesma cabeça humana descrita por campo de distância, agora como casco sólido
  // (placas brilhantes, emendas, olhos/viseira acesos, LED na têmpora, pescoço segmentado). Sem fundo.
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const FRAG = `
    precision highp float;
    uniform vec2 uRes, uOlhar; uniform float uTempo, uPisca, uVisor, uFov, uCamZ, uCamY; uniform mat3 uRotC, uRotT; uniform vec3 uCor, uCasco, uMetal, uExpr; uniform float uRosto;
    varying vec2 vUv;
    const vec3 PIVO = vec3(0.0, -0.55, 0.0);
    float sdE(vec3 p, vec3 r){ float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
    float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
    float smax(float a, float b, float k){ return -smin(-a, -b, k); }
    float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
    const vec3 OLHO = vec3(0.245, 0.162, 0.655);
    float cabeca(vec3 p){
      vec3 q = vec3(abs(p.x), p.y, p.z);
      float d = sdE(p - vec3(0.0, 0.3, -0.06), vec3(0.73, 0.86, 0.86));
      d = smin(d, sdE(q - vec3(0.33, -0.38, 0.1), vec3(0.22, 0.24, 0.32)), 0.22);
      d = smin(d, sdE(p - vec3(0.0, -0.56, 0.32), vec3(0.2, 0.15, 0.2)), 0.18);
      d = smin(d, sdE(q - vec3(0.37, -0.05, 0.43), vec3(0.2, 0.15, 0.22)), 0.16);
      d = smin(d, sdE(p - vec3(0.0, 0.34, 0.6), vec3(0.5, 0.09, 0.17)), 0.1);
      d = smax(d, -sdE(q - vec3(0.25, 0.165, 0.73), vec3(0.125, 0.07, 0.1)), 0.05);
      d = min(d, length(q - OLHO) - 0.066);
      d = smin(d, sdE(q - vec3(0.245, 0.236 + uExpr.x + uExpr.y * (q.x - 0.245), 0.682), vec3(0.1, 0.03, 0.066)), 0.022);
      d = smin(d, sdE(q - vec3(0.245, 0.094, 0.686), vec3(0.09, 0.018, 0.05)), 0.018);
      d = smin(d, sdCap(p, vec3(0.0, 0.15, 0.76), vec3(0.0, -0.04, 0.86), 0.034), 0.07);
      d = smin(d, length(p - vec3(0.0, -0.075, 0.845)) - 0.05, 0.06);
      vec3 boca = p; boca.y -= uExpr.z * p.x * p.x;
      d = smin(d, sdE(boca - vec3(0.0, -0.29, 0.752), vec3(0.13, 0.022, 0.05)), 0.05);
      d = smin(d, sdE(boca - vec3(0.0, -0.35, 0.736), vec3(0.11, 0.026, 0.05)), 0.05);
      d = smin(d, sdE(q - vec3(0.72, 0.1, -0.03), vec3(0.05, 0.17, 0.17)), 0.04);
      return d;
    }
        // Peças e pinturas opcionais: tudo em coordenadas locais da cabeça, por isso acompanha giro, inclinação e respiração.
    // PECA_R e PECA_A são definidos na compilação: cada programa leva só a peça em uso. Com os dois em 0, o laço é o do robô sem enfeite;
    // juntar todas as peças num programa só faz a primeira compilação no Windows passar de 2 s para mais de 25 s.
    bool R(float n){ return abs(uRosto - n) < 0.5; }
#if PECA_R > 0 || PECA_A > 0
    float sdRC(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 ba = b - a; float h = clamp(dot(p - a, ba) / dot(ba, ba), 0.0, 1.0); return (length(p - a - ba * h) - mix(r1, r2, h)) * 0.8; }
    float sdAnel(vec3 p, vec2 raio, float esp){ float l = (length(p.xz / raio) - 1.0) * min(raio.x, raio.y); return length(vec2(l, p.y)) - esp; }
    float sdArco(vec3 p, vec2 raio, float esp){ float l = (length(p.xy / raio) - 1.0) * min(raio.x, raio.y); return length(vec2(l, p.z)) - esp; }
    float sdCil(vec3 p, float r, float h){ vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
    float sdCaixa(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
    float sdPena(vec3 p, vec3 base, float ang, float comp){ vec3 r = p - base; float c = cos(ang), s = sin(ang); r.xy = vec2(c * r.x - s * r.y, s * r.x + c * r.y); r.y -= comp; return sdE(r, vec3(0.105, comp, 0.035)); }
    float aba(vec3 p, float y, float raio, float caida){ vec3 r = vec3(p.x, p.y - y, (p.z + 0.08) * 0.94); float l = length(r.xz); r.y += caida * l * l; return (sdCil(r, raio, 0.012) - 0.014) * 0.85; }
    vec3 acharatada(vec3 p){ return vec3(p.x, p.y, (p.z + 0.08) * 0.84 - 0.08); }
    float sdCoracao(vec3 p, vec3 c, float t){ vec3 r = p - c; r.x = abs(r.x); float d = smin(length(r - vec3(0.5, 0.25, 0.0) * t) - 0.58 * t, sdRC(r, vec3(0.42, 0.2, 0.0) * t, vec3(0.0, -0.95, 0.0) * t, 0.42 * t, 0.03 * t), 0.08 * t); return d; }
    float sdFlor(vec3 p, vec3 c, float t){ vec3 f = p - c; float a = mod(atan(f.y, f.x) + 0.6283, 1.2566) - 0.6283, l = length(f.xy); vec3 g = vec3(cos(a) * l, sin(a) * l, f.z); return min(sdE(g - vec3(0.085, 0.0, 0.0) * t, vec3(0.075, 0.055, 0.03) * t), length(f) - 0.04 * t); }

    // Peças do rosto; os demais rostos só mudam a pintura dos olhos, sem custo no laço.
    float rostoPeca(vec3 p){
      vec3 q = vec3(abs(p.x), p.y, p.z);
#if PECA_R == 2
      vec3 v = p - vec3(0.0, 0.185, 0.73); v.z += 0.75 * p.x * p.x; return sdE(v, vec3(0.62, 0.165, 0.17)) * 0.75;
#elif PECA_R == 3
      vec3 r = p - vec3(0.245, 0.165, 0.775); r.z += 0.5 * r.x; return (length(vec2(length(r.xy) - 0.125, r.z)) - 0.021) * 0.85;
#elif PECA_R == 6
      return sdCap(q, vec3(0.12, 0.3, 0.825), vec3(0.38, 0.285, 0.725), 0.017);
#elif PECA_R == 13 || PECA_R == 14
      vec3 r = q - vec3(0.245, 0.165, 0.79); r.z += 0.45 * r.x;
#if PECA_R == 13
      float lente = (length(vec2(length(r.xy) - 0.135, r.z)) - 0.016) * 0.85;
#else
      float lente = sdE(r, vec3(0.155, 0.115, 0.024)) * 0.7;
#endif
      return min(min(lente, sdCap(p, vec3(-0.12, 0.2, 0.84), vec3(0.12, 0.2, 0.84), 0.014)), sdCap(q, vec3(0.385, 0.19, 0.72), vec3(0.72, 0.17, 0.2), 0.012));
#elif PECA_R == 15
      return smin(sdCap(q, vec3(0.0, -0.17, 0.84), vec3(0.11, -0.185, 0.815), 0.03), sdCap(q, vec3(0.11, -0.185, 0.815), vec3(0.23, -0.15, 0.69), 0.014), 0.05);
#elif PECA_R == 16
      vec3 r = p - vec3(0.245, 0.165, 0.775); r.z += 0.4 * r.x;
      return min(sdE(r, vec3(0.15, 0.125, 0.03)) * 0.7, min(sdCap(p, vec3(0.38, 0.22, 0.7), vec3(0.72, 0.34, 0.15), 0.012), sdCap(p, vec3(0.12, 0.25, 0.83), vec3(-0.55, 0.47, 0.5), 0.012)));
#elif PECA_R == 17
      vec3 v = p - vec3(0.0, 0.18, 0.72); v.z += 0.75 * p.x * p.x;
      return max(sdE(v, vec3(0.62, 0.19, 0.12)) * 0.75, 0.095 - length(q - vec3(0.245, 0.165, 0.72)));
#elif PECA_R == 18
      return length(p - vec3(0.0, -0.075, 0.885)) - 0.085;
#elif PECA_R == 19
      return sdE(p - vec3(0.0, -0.53, 0.56), vec3(0.1, 0.12, 0.09)) * 0.8;
#elif PECA_R == 20
      vec3 r = q - vec3(0.245, 0.165, 0.79); r.z += 0.45 * r.x;
      return min(min(sdCaixa(r, vec3(0.135, 0.085, 0.012)) - 0.016, sdCap(p, vec3(-0.12, 0.2, 0.84), vec3(0.12, 0.2, 0.84), 0.014)), sdCap(q, vec3(0.385, 0.19, 0.72), vec3(0.72, 0.17, 0.2), 0.012));
#else
      return 9.0;
#endif
    }
    // Enfeites, pelo código do catálogo (frontend/agentes/aparencia-dos-robos.parte.js).
    float acess(vec3 p){
      vec3 q = vec3(abs(p.x), p.y, p.z);
#if PECA_A == 1
      float d = sdAnel(p - vec3(0.0, 0.9, -0.08), vec2(0.56, 0.66), 0.085); vec3 e = acharatada(p);
      d = min(d, smin(sdRC(e, vec3(0.0, 0.93, -0.08), vec3(0.1, 1.28, -0.16), 0.55, 0.24), sdRC(e, vec3(0.1, 1.28, -0.16), vec3(0.42, 1.3, -0.2), 0.24, 0.05), 0.06));
      return min(d, length(p - vec3(0.46, 1.24, -0.2)) - 0.095);
#elif PECA_A == 2
      vec3 e = acharatada(p);
      return min(aba(p, 0.92, 1.0, 0.05), smin(sdRC(e, vec3(0.0, 0.92, -0.08), vec3(0.03, 1.38, -0.12), 0.56, 0.24), sdRC(e, vec3(0.03, 1.38, -0.12), vec3(0.2, 1.78, -0.22), 0.24, 0.02), 0.05));
#elif PECA_A == 3
      return min(aba(p, 0.92, 0.98, 0.09), sdE(p - vec3(0.0, 1.0, -0.08), vec3(0.56, 0.36, 0.66)));
#elif PECA_A == 4
      vec3 f = vec3(q.x, q.y, (q.z + 0.12) * 1.9);
      float d = smin(sdRC(f, vec3(0.22, 0.95, 0.0), vec3(0.34, 1.45, 0.0), 0.085, 0.11), sdRC(f, vec3(0.34, 1.45, 0.0), vec3(0.3, 1.72, 0.0), 0.11, 0.04), 0.05) * 0.6;
      return min(d, max(sdArco(p - vec3(0.0, 0.3, -0.12), vec2(0.76, 0.9), 0.035), 0.4 - p.y));
#elif PECA_A == 5
      float d = max(sdArco(p - vec3(0.0, 0.3, 0.18), vec2(0.71, 0.84), 0.03), 0.55 - p.y);
      d = min(d, sdPena(p, vec3(0.0, 1.05, 0.2), 0.0, 0.3)); d = min(d, sdPena(q, vec3(0.17, 1.02, 0.2), 0.34, 0.27));
      d = min(d, sdPena(q, vec3(0.33, 0.94, 0.18), 0.7, 0.24)); d = min(d, sdPena(q, vec3(0.47, 0.8, 0.14), 1.05, 0.2));
      return min(d, length(p - vec3(0.0, 1.13, 0.22)) - 0.055);
#elif PECA_A == 6 || PECA_A == 23
      vec3 e = acharatada(p); return min(aba(p, 0.9, 0.74, 0.0), sdCil(e - vec3(0.0, 1.18, -0.08), 0.5, 0.31) - 0.012);
#elif PECA_A == 7
      return min(sdCap(p, vec3(0.0, 1.12, -0.08), vec3(0.0, 1.42, -0.08), 0.016), length(p - vec3(0.0, 1.45, -0.08)) - 0.045);
#elif PECA_A == 8
      return min(sdCap(q, vec3(0.24, 1.05, -0.06), vec3(0.37, 1.4, -0.06), 0.014), length(q - vec3(0.38, 1.42, -0.06)) - 0.038);
#elif PECA_A == 9
      return min(max(sdArco(p - vec3(0.0, 0.1, -0.03), vec2(0.8, 1.1), 0.03), 0.1 - p.y), sdE(q - vec3(0.76, 0.1, -0.03), vec3(0.075, 0.2, 0.2)));
#elif PECA_A == 10
      return sdAnel(p - vec3(0.0, 1.38, -0.08), vec2(0.46, 0.46), 0.022);
#elif PECA_A == 11
      vec3 r = p - vec3(0.0, 0.98, -0.08); float a = atan(r.x, r.z) * 8.0 / 6.2832; float topo = 0.08 + 0.17 * (1.0 - 2.0 * abs(fract(a) - 0.5));
      return max(abs(length(r.xz / vec2(0.5, 0.58)) - 1.0) * 0.5 - 0.016, max(r.y - topo, -r.y)) * 0.6;
#elif PECA_A == 12
      float copa = max(sdE(p - vec3(0.0, 0.94, -0.08), vec3(0.6, 0.34, 0.7)), 0.83 - p.y);
      return min(copa, sdE(p - vec3(0.0, 0.86, 0.66), vec3(0.42, 0.028, 0.36)) * 0.7);
#elif PECA_A == 13
      vec3 l = vec3(abs(p.x - 0.36), p.y - 1.02, p.z - 0.12);
      return min(sdE(l - vec3(0.13, 0.0, 0.0), vec3(0.14, 0.09, 0.05)) * 0.8, length(l) - 0.045);
#elif PECA_A == 14
      float a = abs(fract((p.z + 0.9) * 3.4) - 0.5) * 0.1;
      return sdE(p - vec3(0.0, 1.02 + a, -0.1), vec3(0.055, 0.42, 0.74)) * 0.7;
#elif PECA_A == 15
      vec3 f = vec3(q.x, q.y, (q.z + 0.05) * 1.7);
      return sdRC(f, vec3(0.38, 0.9, 0.0), vec3(0.5, 1.34, 0.0), 0.17, 0.012) * 0.6;
#elif PECA_A == 16
      return sdFlor(p, vec3(0.44, 0.92, 0.2), 1.25);
#elif PECA_A == 17
      float d = max(sdArco(p - vec3(0.0, 0.3, 0.1), vec2(0.73, 0.86), 0.022), 0.55 - p.y);
      d = min(d, length(p - vec3(0.0, 1.22, 0.14)) - 0.06); d = min(d, length(q - vec3(0.2, 1.17, 0.14)) - 0.04);
      return min(d, length(q - vec3(0.38, 1.04, 0.13)) - 0.032);
#elif PECA_A == 18
      float copa = max(sdE(p - vec3(0.0, 0.9, -0.08), vec3(0.65, 0.42, 0.76)), 0.82 - p.y);
      return min(min(copa, aba(p, 0.84, 0.8, 0.02)), sdE(p - vec3(0.0, 1.28, -0.08), vec3(0.09, 0.06, 0.48)) * 0.8);
#elif PECA_A == 19
      vec3 t = p - vec3(0.0, 1.26, -0.08); float c = 0.7071; t.xz = vec2(c * t.x - c * t.z, c * t.x + c * t.z);
      float d = min(sdCaixa(t, vec3(0.56, 0.014, 0.56)), max(sdE(p - vec3(0.0, 1.0, -0.08), vec3(0.56, 0.3, 0.66)), 0.86 - p.y));
      d = min(d, sdCap(p, vec3(0.0, 1.29, -0.08), vec3(0.42, 1.2, -0.08), 0.008));
      return min(d, sdCap(p, vec3(0.42, 1.2, -0.08), vec3(0.45, 0.92, -0.05), 0.022));
#elif PECA_A == 20
      float d = min(sdCap(q, vec3(0.24, 1.05, -0.06), vec3(0.36, 1.33, -0.06), 0.012), max(sdArco(p - vec3(0.0, 0.3, -0.06), vec2(0.76, 0.9), 0.024), 0.5 - p.y));
      return min(d, sdCoracao(vec3(q.x, q.y, q.z * 1.0), vec3(0.37, 1.42, -0.06), 0.13));
#elif PECA_A == 21
      vec3 r = p - vec3(0.0, 0.9, -0.08); float a = mod(atan(r.x, r.z) + 0.3491, 0.6981) - 0.3491, l = length(r.xz / vec2(0.88, 1.0));
      return min(length(vec3(sin(a) * l, r.y, cos(a) * l) - vec3(0.0, 0.0, 0.63)) - 0.105, sdAnel(r, vec2(0.56, 0.64), 0.03));
#elif PECA_A == 22
      return min(aba(p, 0.9, 0.78, 0.04), sdE(p - vec3(0.0, 0.98, -0.08), vec3(0.54, 0.4, 0.64)));
#elif PECA_A == 24
      float d = max(sdE(p - vec3(0.0, 0.96, -0.08), vec3(0.58, 0.3, 0.68)), 0.82 - p.y);
      d = min(d, sdCap(p, vec3(0.0, 1.2, -0.08), vec3(0.0, 1.34, -0.08), 0.018));
      float c = cos(uTempo * 3.0), s = sin(uTempo * 3.0); vec3 h = p - vec3(0.0, 1.35, -0.08); h.xz = vec2(c * h.x - s * h.z, s * h.x + c * h.z);
      return min(d, sdE(vec3(abs(h.x) - 0.22, h.y, h.z), vec3(0.22, 0.016, 0.06)) * 0.8);
#elif PECA_A == 25
      return min(aba(p, 0.96, 1.08, -0.1), sdE(p - vec3(0.0, 1.12, -0.08), vec3(0.52, 0.36, 0.62)));
#elif PECA_A == 26
      return min(sdE(p - vec3(0.08, 1.05, -0.1), vec3(0.74, 0.17, 0.78)) * 0.8, sdCap(p, vec3(0.08, 1.2, -0.1), vec3(0.08, 1.28, -0.1), 0.02));
#elif PECA_A == 27
      vec3 e = acharatada(p); return smin(sdCil(e - vec3(0.0, 1.0, -0.08), 0.53, 0.1) - 0.01, sdE(p - vec3(0.0, 1.3, -0.08), vec3(0.66, 0.26, 0.72)), 0.05);
#elif PECA_A == 28
      vec3 e = acharatada(p);
      return min(aba(p, 0.92, 0.9, 0.04), smin(sdRC(e, vec3(0.0, 0.92, -0.08), vec3(-0.03, 1.42, -0.1), 0.56, 0.22), sdRC(e, vec3(-0.03, 1.42, -0.1), vec3(-0.22, 1.86, -0.2), 0.22, 0.015), 0.05));
#elif PECA_A == 29
      vec3 r = p - vec3(0.0, 0.62, -0.06); float c = cos(0.34), s = sin(0.34); r.xy = vec2(c * r.x - s * r.y, s * r.x + c * r.y); return sdAnel(r, vec2(1.02, 1.02), 0.018);
#elif PECA_A == 30
      return smin(sdRC(q, vec3(0.33, 0.96, 0.1), vec3(0.52, 1.2, 0.15), 0.09, 0.05), sdRC(q, vec3(0.52, 1.2, 0.15), vec3(0.48, 1.47, 0.1), 0.05, 0.008), 0.03);
#elif PECA_A == 31
      float d = min(sdPena(q, vec3(0.68, 0.3, -0.25), -1.05, 0.34), sdPena(q, vec3(0.68, 0.18, -0.25), -1.45, 0.3));
      return min(d, sdPena(q, vec3(0.68, 0.06, -0.25), -1.85, 0.24));
#elif PECA_A == 32
      vec3 r = p - vec3(0.0, 0.84, -0.08); float a = mod(atan(r.x, r.z) + 0.2244, 0.4488) - 0.2244, l = length(r.xz / vec2(0.88, 1.0));
      return sdE(vec3(sin(a) * l, r.y - 0.03, cos(a) * l) - vec3(0.0, 0.0, 0.68), vec3(0.06, 0.035, 0.1)) * 0.7;
#elif PECA_A == 33 || PECA_A == 34
      vec3 r = p - vec3(0.0, 0.72, -0.06); float l = (length(r.xz / vec2(0.66, 0.79)) - 1.0) * 0.66; float d = max(abs(l) - 0.014, abs(r.y) - 0.085);
#if PECA_A == 33
      return min(d * 0.8, sdE(p - vec3(0.0, 0.72, -0.86), vec3(0.09, 0.07, 0.05)));
#else
      return min(d * 0.8, sdE(p - vec3(0.0, 0.68, 0.82), vec3(0.48, 0.02, 0.3)) * 0.7);
#endif
#elif PECA_A == 35
      return length(q - vec3(0.47, 1.02, -0.06)) - 0.17;
#elif PECA_A == 36
      vec3 r = p - vec3(0.0, 1.43, -0.08); float g = uTempo * 0.8, c = cos(g), s = sin(g); r.xz = vec2(c * r.x - s * r.z, s * r.x + c * r.z);
      return max(length(r.xy) - (0.125 + 0.06 * cos(atan(r.y, r.x) * 5.0 - 1.5708)), abs(r.z) - 0.03) * 0.6;
#elif PECA_A == 37
      float d = smin(length(p - vec3(0.0, 1.5, -0.08)) - 0.17, length(q - vec3(0.2, 1.45, -0.08)) - 0.13, 0.05);
      return smin(d, length(q - vec3(0.36, 1.42, -0.08)) - 0.09, 0.04);
#elif PECA_A == 38
      return min(sdRC(p, vec3(0.1, 1.0, -0.02), vec3(0.24, 1.5, -0.02), 0.27, 0.015), length(p - vec3(0.25, 1.53, -0.02)) - 0.05);
#elif PECA_A == 39
      float d = max(sdE(p - vec3(0.0, 0.92, -0.08), vec3(0.63, 0.42, 0.74)), 0.8 - p.y);
      return min(d, length(p - vec3(0.0, 1.38, -0.08)) - 0.105);
#else
      return 9.0;
#endif
    }
    float pecas(vec3 p){ return min(rostoPeca(p), acess(p)); }
    void materialPeca(vec3 p, inout vec3 cor, inout float metal, inout float fosco, inout vec3 emi){
      vec3 q = vec3(abs(p.x), p.y, p.z); vec3 ouro = vec3(0.8, 0.52, 0.14); float raio = length(p.xz + vec2(0.0, 0.08));
      if (rostoPeca(p) < acess(p)) {
#if PECA_R == 2
        cor = vec3(0.02, 0.025, 0.04); metal = 0.7; fosco = 0.0; emi = uCor * (0.03 + exp(-pow((p.y - 0.18) / 0.012, 2.0)) * (0.3 + 1.2 * exp(-pow((p.x - uOlhar.x * 0.3) / 0.12, 2.0)))) * (1.0 - uPisca);
#elif PECA_R == 3
        cor = uMetal * 1.4; metal = 0.9; fosco = 0.0; emi = uCor * 0.25;
#elif PECA_R == 6
        cor = uCor * 0.4; metal = 0.2; fosco = 0.0; emi = uCor * 1.15 * (1.0 - uPisca * 0.7);
#elif PECA_R == 13
        cor = vec3(0.03, 0.035, 0.05); metal = 0.8; fosco = 0.1; emi = uCor * 0.08;
#elif PECA_R == 14
        cor = vec3(0.012, 0.014, 0.02); metal = 0.25; fosco = 0.0;
#elif PECA_R == 15
        cor = vec3(0.05, 0.035, 0.025); metal = 0.1; fosco = 1.0;
#elif PECA_R == 16
        cor = vec3(0.02, 0.02, 0.025); metal = 0.15; fosco = 1.0;
#elif PECA_R == 17
        cor = uCor * 0.4; metal = 0.5; fosco = 0.2; emi = uCor * 0.08;
#elif PECA_R == 18
        cor = vec3(0.75, 0.04, 0.05); metal = 0.1; fosco = 0.3;
#elif PECA_R == 19
        cor = vec3(0.05, 0.035, 0.025); metal = 0.05; fosco = 1.0;
#elif PECA_R == 20
        cor = vec3(0.012, 0.012, 0.018); metal = 0.3; fosco = 0.0;
#endif
        return;
      }
#if PECA_A == 1
      bool branco = p.y < 0.99 || length(p - vec3(0.46, 1.24, -0.2)) < 0.11; cor = branco ? vec3(0.9, 0.9, 0.92) : vec3(0.42, 0.012, 0.02); metal = 0.03; fosco = 1.0;
#elif PECA_A == 2
      bool fita = p.y > 0.97 && p.y < 1.07 && raio < 0.72; cor = fita ? uCor * 0.75 : vec3(0.05, 0.022, 0.1); metal = fita ? 0.5 : 0.1; fosco = 1.0; if (fita) emi = uCor * 0.14;
#elif PECA_A == 3
      bool fita = p.y > 0.93 && p.y < 1.03 && raio < 0.7; float xadrez = step(0.0, sin(atan(p.x, p.z + 0.08) * 30.0)) == step(0.0, sin(p.y * 62.0)) ? 1.0 : 0.0; cor = fita ? mix(vec3(0.05, 0.16, 0.5), vec3(0.85, 0.8, 0.7), xadrez) : vec3(0.66, 0.46, 0.17) * (0.82 + 0.18 * sin(raio * 90.0 + p.y * 60.0)); metal = 0.03; fosco = 1.0;
#elif PECA_A == 4
      bool arco = sdArco(p - vec3(0.0, 0.3, -0.12), vec2(0.76, 0.9), 0.035) < 0.012; bool dentro = !arco && q.z > -0.09 && abs(q.x - mix(0.22, 0.33, clamp((q.y - 0.95) / 0.5, 0.0, 1.0))) < 0.06; cor = arco ? uCor * 0.7 : dentro ? vec3(0.85, 0.36, 0.5) : vec3(0.88, 0.85, 0.9); metal = arco ? 0.6 : 0.03; fosco = arco ? 0.0 : 1.0;
#elif PECA_A == 5
      bool joia = length(p - vec3(0.0, 1.13, 0.22)) < 0.065; if (joia || sdArco(p - vec3(0.0, 0.3, 0.18), vec2(0.71, 0.84), 0.03) < 0.012) { cor = ouro; metal = 0.85; fosco = 0.0; if (joia) emi = vec3(0.9, 0.2, 0.55) * 0.5; } else { float t = clamp(q.x / 0.8, 0.0, 1.0); cor = mix(vec3(0.75, 0.08, 0.42), mix(vec3(0.05, 0.6, 0.55), vec3(0.9, 0.62, 0.08), smoothstep(0.45, 0.9, t)), smoothstep(0.1, 0.45, t)); metal = 0.05; fosco = 1.0; }
#elif PECA_A == 6
      bool fita = p.y > 0.94 && p.y < 1.04 && raio < 0.66; cor = fita ? ouro : vec3(0.025, 0.025, 0.035); metal = fita ? 0.9 : 0.12; fosco = fita ? 0.1 : 0.7;
#elif PECA_A == 23
      bool fita = p.y > 0.94 && p.y < 1.06 && raio < 0.66; cor = fita ? vec3(0.9, 0.68, 0.05) : vec3(0.015, 0.3, 0.12); metal = fita ? 0.6 : 0.1; fosco = fita ? 0.2 : 0.8;
#elif PECA_A == 7 || PECA_A == 8
      bool ponta = p.y > 1.38; cor = ponta ? uCor : uMetal * 1.5; metal = 0.85; fosco = 0.0; if (ponta) emi = uCor * (1.0 + 0.4 * sin(uTempo * 2.2));
#elif PECA_A == 9
      bool almofada = q.x > 0.72 && p.y < 0.35; cor = vec3(0.045, 0.05, 0.07); metal = 0.7; fosco = 0.0; if (almofada && q.x > 0.8) emi = uCor * 0.55;
#elif PECA_A == 10
      cor = vec3(1.0); metal = 0.4; fosco = 0.0; emi = uCor * 1.5;
#elif PECA_A == 11
      cor = ouro; metal = 0.92; fosco = 0.0;
#elif PECA_A == 12
      cor = uCor * 0.42; metal = 0.05; fosco = 1.0; if (p.z > 0.5 && p.y < 0.9) cor = uCor * 0.22;
#elif PECA_A == 13
      cor = length(vec3(abs(p.x - 0.36), p.y - 1.02, p.z - 0.12)) < 0.05 ? vec3(0.55, 0.05, 0.22) : vec3(0.8, 0.14, 0.38); metal = 0.05; fosco = 1.0;
#elif PECA_A == 14
      cor = uCor * 0.5; metal = 0.3; fosco = 0.4; emi = uCor * 0.22;
#elif PECA_A == 15
      bool dentro = q.z > -0.02 && abs(q.x - mix(0.38, 0.5, clamp((q.y - 0.9) / 0.44, 0.0, 1.0))) < mix(0.1, 0.0, clamp((q.y - 0.95) / 0.3, 0.0, 1.0)); cor = dentro ? vec3(0.85, 0.42, 0.55) : uCasco * 0.8; metal = 0.1; fosco = 1.0;
#elif PECA_A == 16
      cor = length(p - vec3(0.44, 0.92, 0.2)) < 0.056 ? ouro : vec3(0.85, 0.3, 0.55); metal = 0.03; fosco = 1.0;
#elif PECA_A == 17
      bool joia = q.y > 1.0 && (length(p - vec3(0.0, 1.22, 0.14)) < 0.07 || length(q - vec3(0.2, 1.17, 0.14)) < 0.05 || length(q - vec3(0.38, 1.04, 0.13)) < 0.04); cor = joia ? uCor : vec3(0.7, 0.72, 0.78); metal = 0.9; fosco = 0.0; if (joia) emi = uCor * 0.4;
#elif PECA_A == 18
      bool faixa = abs(p.x) < 0.09 && p.y > 1.1; cor = faixa ? uCor * 0.7 : vec3(0.82, 0.58, 0.04); metal = 0.1; fosco = 0.5;
#elif PECA_A == 19
      bool borla = p.x > 0.03 && p.y < 1.27 && raio > 0.4; cor = borla ? ouro : vec3(0.025, 0.028, 0.04); metal = borla ? 0.8 : 0.1; fosco = 0.8;
#elif PECA_A == 20
      bool coracao = q.y > 1.3; cor = coracao ? vec3(0.8, 0.05, 0.16) : vec3(0.62, 0.64, 0.7); metal = coracao ? 0.1 : 0.8; fosco = coracao ? 0.7 : 0.0; if (coracao) emi = vec3(0.35, 0.02, 0.08);
#elif PECA_A == 21
      float setor = floor((atan(p.x, p.z + 0.08) + 0.3491) / 0.6981); float m = mod(setor, 3.0); cor = m < 0.5 ? vec3(0.88, 0.28, 0.52) : m < 1.5 ? vec3(0.9, 0.72, 0.2) : vec3(0.75, 0.42, 0.88); metal = 0.03; fosco = 1.0;
#elif PECA_A == 22
      bool fita = p.y > 0.93 && p.y < 1.02 && raio < 0.68; cor = fita ? vec3(0.03, 0.03, 0.04) : vec3(0.12, 0.065, 0.03); metal = 0.05; fosco = 0.9;
#elif PECA_A == 24
      if (p.y > 1.21) { cor = p.y > 1.32 ? vec3(0.85, 0.15, 0.2) : ouro; metal = 0.5; fosco = 0.3; } else { float m = mod(floor((atan(p.x, p.z + 0.08) + 3.1416) / 1.0472), 3.0); cor = m < 0.5 ? vec3(0.8, 0.12, 0.16) : m < 1.5 ? vec3(0.9, 0.68, 0.08) : vec3(0.06, 0.3, 0.7); metal = 0.05; fosco = 1.0; }
#elif PECA_A == 25
      bool fita = p.y > 1.0 && p.y < 1.07 && raio < 0.62; cor = fita ? vec3(0.04, 0.03, 0.03) : vec3(0.26, 0.13, 0.05); metal = 0.03; fosco = 1.0;
#elif PECA_A == 26
      cor = vec3(0.35, 0.03, 0.07); metal = 0.03; fosco = 1.0;
#elif PECA_A == 27
      cor = vec3(0.92, 0.92, 0.94); metal = 0.02; fosco = 1.0;
#elif PECA_A == 28
      float estrelas = step(0.93, fract(sin(dot(floor(p * 18.0), vec3(12.9, 78.2, 37.7))) * 43758.5)); cor = vec3(0.03, 0.05, 0.25); metal = 0.1; fosco = 1.0; emi = vec3(1.0, 0.85, 0.4) * estrelas * 0.9;
#elif PECA_A == 29
      cor = vec3(1.0); metal = 0.5; fosco = 0.0; emi = uCor * 1.3;
#elif PECA_A == 30
      cor = mix(vec3(0.8, 0.72, 0.58), vec3(0.2, 0.12, 0.08), smoothstep(1.0, 1.42, p.y)); metal = 0.1; fosco = 0.5;
#elif PECA_A == 31
      cor = vec3(0.9, 0.9, 0.95); metal = 0.03; fosco = 1.0;
#elif PECA_A == 32
      cor = vec3(0.1, 0.34, 0.08) + ouro * 0.1; metal = 0.1; fosco = 0.7;
#elif PECA_A == 33
      float bolinha = step(0.5, fract(p.x * 11.0) + fract(p.y * 22.0) * 0.1); cor = mix(vec3(0.6, 0.03, 0.05), vec3(0.85, 0.82, 0.8), step(0.8, bolinha * fract(atan(p.x, p.z) * 7.0))); metal = 0.03; fosco = 1.0;
#elif PECA_A == 34
      cor = uCor * 0.5; metal = 0.1; fosco = 0.8;
#elif PECA_A == 35
      bool dentro = q.z > 0.02 && length(q - vec3(0.47, 1.02, 0.1)) < 0.13; cor = dentro ? vec3(0.75, 0.5, 0.4) : vec3(0.25, 0.14, 0.08); metal = 0.03; fosco = 1.0;
#elif PECA_A == 36
      cor = ouro; metal = 0.7; fosco = 0.0; emi = vec3(0.9, 0.6, 0.12) * 0.5;
#elif PECA_A == 37
      cor = vec3(0.72, 0.76, 0.84); metal = 0.02; fosco = 1.0;
#elif PECA_A == 38
      float faixa = step(0.5, fract((p.y + p.x * 0.3) * 7.0)); cor = length(p - vec3(0.25, 1.53, -0.02)) < 0.06 ? ouro : mix(uCor * 0.7, vec3(0.9, 0.82, 0.3), faixa); metal = 0.05; fosco = 0.9;
#elif PECA_A == 39
      cor = uCor * (0.3 + 0.12 * step(0.5, fract(atan(p.x, p.z + 0.08) * 6.0))); if (p.y > 1.28) cor = vec3(0.88, 0.88, 0.9); metal = 0.03; fosco = 1.0;
#endif
    }
#endif
    float corpo(vec3 p){ float d = sdCap(p, vec3(0.0, -0.62, -0.08), vec3(0.0, -1.55, -0.14), 0.29); return smin(d, sdE(p - vec3(0.0, -1.78, -0.14), vec3(1.25, 0.36, 0.58)), 0.35); }
    vec3 localC(vec3 p){ return uRotC * (p - PIVO) + PIVO; }
    vec3 localT(vec3 p){ return uRotT * (p - PIVO) + PIVO; }
    #if PECA_R > 0 || PECA_A > 0
    float mapa(vec3 p){ vec3 h = localC(p); return min(smin(cabeca(h), corpo(localT(p)), 0.16), pecas(h)); }
#else
    float mapa(vec3 p){ return smin(cabeca(localC(p)), corpo(localT(p)), 0.16); }
#endif
    vec3 normal(vec3 p){ const vec2 e = vec2(0.0015, -0.0015); return normalize(e.xyy * mapa(p + e.xyy) + e.yyx * mapa(p + e.yyx) + e.yxy * mapa(p + e.yxy) + e.xxx * mapa(p + e.xxx)); }
    vec3 aces(vec3 x){ return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main(){
      vec2 uv = vUv * 2.0 - 1.0; uv.x *= uRes.x / uRes.y;
      vec3 ro = vec3(0.0, uCamY, uCamZ), rd = normalize(vec3(uv * tan(uFov * 0.5), -1.0));
      vec3 c = vec3(0.0, -0.45, 0.0); vec3 oc = ro - c; float b = dot(oc, rd), cc = dot(oc, oc) - 2.7 * 2.7, disc = b * b - cc;
      float brilhoOlho = 0.0; vec3 olhoE = vec3(-0.25, 0.165, 0.69), olhoD = vec3(0.25, 0.165, 0.69);
      if (disc < 0.0) { gl_FragColor = vec4(0.0); return; }
      float t = max(0.0, -b - sqrt(disc)), tMax = -b + sqrt(disc); bool achou = false; vec3 p;
      for (int i = 0; i < 90; i++) {
        p = ro + rd * t; float d = mapa(p);
        vec3 hp = localC(p); float de = min(length((hp - olhoE) * vec3(uVisor > 0.5 ? 0.45 : 1.0, 1.0, 1.0)), length((hp - olhoD) * vec3(uVisor > 0.5 ? 0.45 : 1.0, 1.0, 1.0)));
        brilhoOlho += exp(-de * 30.0) * 0.006;
        if (d < 0.0012) { achou = true; break; }
        t += d * 0.9; if (t > tMax) break;
      }
      brilhoOlho *= (1.0 - uPisca);
      if (!achou) { float a = clamp(brilhoOlho, 0.0, 0.6); gl_FragColor = vec4(uCor * a, a); return; }
      vec3 n = normal(p), v = -rd; vec3 hp = localC(p), bp = localT(p);
      #if PECA_R > 0 || PECA_A > 0
      bool ehPeca = pecas(hp) < min(cabeca(hp), corpo(bp)) + 0.001;
#else
      const bool ehPeca = false;
#endif
      bool ehCabeca = !ehPeca && cabeca(hp) < corpo(bp) + 0.03;
      vec3 hq = vec3(abs(hp.x), hp.y, hp.z); bool ehOlho = ehCabeca && length(hq - OLHO) < 0.069;
      // Máscara facial: placa perolada na frente; crânio metálico atrás e nas laterais.
      float limite = 0.27 + 0.16 * hp.y * hp.y + 0.12 * max(0.0, hp.y - 0.45);
      float placa = ehCabeca ? smoothstep(limite - 0.03, limite + 0.03, hp.z) * (1.0 - smoothstep(0.62, 0.72, hq.x)) : 0.0;
      vec3 base = mix(uMetal, uCasco, placa); float aspereza = mix(0.42, 0.2, placa), metal = mix(0.75, 0.12, placa);
      vec3 emi = vec3(0.0);
#if PECA_R > 0 || PECA_A > 0
      if (ehPeca) materialPeca(hp, base, metal, placa, emi);
#endif
      float emenda = 0.0, circuito = 0.0;
      if (ehCabeca && !ehOlho) {
        emenda = exp(-pow((hp.z - limite) / 0.011, 2.0)) * step(-0.72, hp.y) * step(hp.y, 0.86);
        float ang = atan(hp.x, -hp.z) * 3.0, lat = hp.y * 9.0;
        circuito = (1.0 - placa) * (exp(-pow((hp.y - 0.62) / 0.008, 2.0)) + exp(-pow((hp.y - 0.2) / 0.008, 2.0)) * step(hp.z, 0.1) + exp(-pow(hp.x / 0.008, 2.0)) * step(0.55, hp.y) * step(hp.z, 0.2));
      } else if (!ehCabeca && !ehPeca) {
        float anel = abs(fract((bp.y + 0.62) * 7.0) - 0.5); emenda = (1.0 - smoothstep(0.035, 0.06, anel)) * step(-1.45, bp.y) * step(bp.y, -0.62);
      }
      vec3 L1 = normalize(vec3(0.5, 0.7, 0.8)), L2 = normalize(vec3(-0.85, 0.25, -0.4)), L3 = normalize(vec3(0.7, -0.2, -0.6)), L4 = normalize(vec3(0.0, 1.0, 0.1));
      vec3 hv = normalize(L1 + v); float nl = dot(n, L1), nv = max(dot(n, v), 0.0);
      float dif = mix(max(nl, 0.0), clamp((nl + 0.4) / 1.4, 0.0, 1.0), placa);
      float esp = pow(max(dot(n, hv), 0.0), mix(24.0, 70.0, placa)) * mix(1.3, 0.75, placa);
      float fres = pow(1.0 - nv, 3.0); vec3 r = reflect(rd, n);
      vec3 ambiente = mix(vec3(0.03, 0.04, 0.08), vec3(0.6, 0.7, 0.92), clamp(r.y * 0.5 + 0.5, 0.0, 1.0)) + uCor * 0.3 * pow(max(dot(r, L2), 0.0), 4.0);
      float ao = 1.0; for (int i = 1; i < 5; i++) { float hh = 0.035 * float(i); ao -= (hh - mapa(p + n * hh)) * 1.7 / float(i); } ao = clamp(ao, 0.3, 1.0);
      vec3 col = base * (0.12 + 0.88 * dif) * mix(1.0, 0.4, metal) + ambiente * mix(base, vec3(1.0), ehPeca ? 0.0 : 0.3) * mix(0.14, 1.0, metal) * (0.3 + 0.7 * fres);
      // O brilho na cor do agente fica bem mais fraco nas peças: senão ele desbota o vermelho do gorro e o preto da cartola.
      float tinge = ehPeca ? 0.16 : 1.0; col += vec3(1.0) * esp * (ehPeca ? mix(1.0, 0.12, placa) : 1.0) + uCor * tinge * (pow(max(dot(n, L2), 0.0), 2.0) * 0.85 + fres * 0.5) + vec3(0.42, 0.36, 0.95) * tinge * max(dot(n, L3), 0.0) * 0.22 + vec3(0.9, 0.95, 1.0) * max(dot(n, L4), 0.0) * 0.12 * placa;
      col *= ao; col *= 1.0 - emenda * 0.75; col += uCor * emenda * (ehCabeca ? 0.12 : 0.45) + uCor * circuito * (0.25 + 0.2 * sin(uTempo * 1.4 + hp.y * 6.0));
      if (ehOlho) {
        // Globo escuro brilhante, íris luminosa em anel e pupila que acompanham o olhar.
        vec3 centro = vec3(sign(hp.x) * OLHO.x, OLHO.y, OLHO.z); vec3 dir = normalize(hp - centro);
        vec3 olhar = normalize(vec3(uOlhar.x * 0.45, uOlhar.y * 0.35, 1.0)); float cosA = dot(dir, olhar);
        float iris = smoothstep(cos(0.7), cos(0.58), cosA);
        float pupila = smoothstep(cos(0.2), cos(0.15), cosA); float anelIris = smoothstep(cos(0.7), cos(0.62), cosA) * (1.0 - smoothstep(cos(0.6), cos(0.52), cosA));
        vec3 globo = vec3(0.015, 0.02, 0.035) + vec3(1.0) * pow(max(dot(n, hv), 0.0), 140.0) * 1.6 + ambiente * 0.25 * fres;
        vec3 corIris = uCor * (0.55 + 0.45 * smoothstep(cos(0.2), cos(0.62), cosA)); col = mix(globo, globo * 0.3 + corIris * (0.9 + 0.15 * sin(uTempo * 3.0)), iris * (1.0 - pupila)) + uCor * anelIris * 0.8;
        // Rostos que só mudam a pintura do olho: 0 mantém o olho original.
        if (uRosto > 0.5) {
          float angI = acos(clamp(cosA, -1.0, 1.0)); vec3 eixoX = normalize(cross(vec3(0.0, 1.0, 0.0), olhar)), eixoY = cross(olhar, eixoX); vec2 pl = vec2(dot(dir, eixoX), dot(dir, eixoY)); float angP = atan(pl.y, pl.x);
          if (R(1.0)) col = globo * 0.4 + uCor * (0.3 + 0.7 * smoothstep(0.75, 0.08, angI)) * 1.1;
          else if (R(7.0)) col = globo * 0.6 + uCor * smoothstep(0.72, 0.52, angI) * 1.9 + vec3(1.0) * smoothstep(0.34, 0.18, angI) * 0.8;
          else if (R(8.0)) col = globo + uCor * smoothstep(0.75, 0.6, angI) * (0.5 + 0.5 * cos(angI * 34.0)) * 1.25;
          else if (R(9.0)) col = globo + uCor * 1.8 * smoothstep(0.03, -0.03, angI - 0.62 * (0.56 + 0.44 * cos(angP * 5.0)));
          else if (R(10.0)) { vec2 c = pl / 0.62; c.y -= 0.12; float a = c.x * c.x + c.y * c.y - 0.62; col = globo + vec3(1.0, 0.12, 0.28) * 1.7 * smoothstep(0.02, -0.02, a * a * a - c.x * c.x * c.y * c.y * c.y); }
          else if (R(11.0)) { vec2 g = fract(pl * 13.0); col = globo + uCor * 1.8 * step(angI, 0.72) * step(0.22, g.x) * step(g.x, 0.78) * step(0.22, g.y) * step(g.y, 0.78); }
          else if (R(12.0)) col = globo * 0.3 + uCor * 1.35 * smoothstep(0.76, 0.66, angI) * smoothstep(0.035, 0.075, abs(pl.x) + pl.y * pl.y * 0.09);
          else if (R(21.0)) col = globo + uCor * 1.5 * smoothstep(0.75, 0.68, angI) * smoothstep(0.1, 0.5, sin(angI * 26.0 + angP * 2.0));
          else if (R(22.0)) col = globo + uCor * 1.8 * smoothstep(0.03, -0.03, abs(pl.x) + abs(pl.y) - 0.5);
          else if (R(23.0)) col = globo + uCor * 1.8 * step(angI, 0.68) * max(step(abs(pl.x), 0.09), step(abs(pl.y), 0.09));
          else if (R(24.0)) col = globo + vec3(1.0, 0.72, 0.2) * 1.7 * (smoothstep(0.32, 0.28, angI) + step(angI, 0.66) * step(0.32, angI) * step(0.45, 0.5 + 0.5 * cos(angP * 8.0)));
          else if (R(25.0)) col = globo + uCor * 1.8 * step(length(pl), 0.56) * step(0.42, length(pl - vec2(0.18, 0.1)));
          else if (R(26.0)) col = globo + uCor * 2.1 * smoothstep(0.72, 0.66, angI) * smoothstep(0.5, 0.56, angI);
          else if (R(30.0)) col = globo * 0.3 + mix(uCor, vec3(1.0, 0.45, 0.75), smoothstep(-0.4, 0.4, pl.y)) * 1.3 * smoothstep(0.76, 0.66, angI);
        }
        float palpebra = 0.0;
        if (R(4.0)) palpebra = step(OLHO.y + 0.016, hp.y);
        else if (R(5.0)) palpebra = step(OLHO.y + 0.022 + 0.4 * (hq.x - OLHO.x), hp.y);
        else if (R(27.0)) palpebra = step(OLHO.y - 0.008, hp.y);
        else if (R(28.0)) palpebra = step(OLHO.y + 0.004 + 0.75 * (hq.x - OLHO.x), hp.y);
        else if (R(29.0)) palpebra = step(hp.y, OLHO.y - 0.012);
        col = mix(col, uCasco * 0.55 * (0.4 + 0.6 * dif), max(uPisca, palpebra));
      } else if (ehCabeca) {
        float led = 1.0 - smoothstep(0.006, 0.016, abs(length(hq.yz - vec2(0.22, 0.05)) - 0.07)); led *= step(0.62, hq.x);
        col += uCor * led * (1.2 + 0.6 * sin(uTempo * 2.2));
      }
      col += uCor * brilhoOlho * 0.6 + emi;
      gl_FragColor = vec4(pow(aces(col * 1.05), vec3(1.0 / 2.2)), 1.0);
    }`;
  const linear = (hex) => { const c = new T.Color(hex).convertSRGBToLinear(); return new T.Vector3(c.r, c.g, c.b); };
  const chaveDasPecas = (visual) => (visual.pecaRosto || 0) + ':' + (visual.acessorio || 0);
  function novoMaterial(visual, uniforms) { return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, defines: { PECA_R: visual.pecaRosto || 0, PECA_A: visual.acessorio || 0 }, uniforms }); }
  /** A peça compila em segundo plano: o robô continua na tela como está e veste a peça quando o programa fica pronto. O programa do robô sem peça é o de sempre. */
  const programas = new Map([['0:0', Promise.resolve()]]);
  function programaPronto(visual, uniforms) {
    const chave = chaveDasPecas(visual); if (programas.has(chave)) return programas.get(chave);
    const cena = new T.Scene(); cena.add(new T.Mesh(new T.PlaneGeometry(2, 2), novoMaterial(visual, uniforms)));
    const pronto = obterRenderer().compileAsync(cena, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)).catch(() => undefined);
    programas.set(chave, pronto); return pronto;
  }
  function montar(indice, modo) {
    const v = VARIANTES[indice % VARIANTES.length], cor = new T.Color(v.cor), enq = ENQUADRAMENTO[modo];
    const claro = new T.Color(v.casco).getHSL({}).l > .5;
    const mat = novoMaterial({}, { uRosto: { value: 0 }, uExpr: { value: new T.Vector3() }, uRes: { value: new T.Vector2(1, 1) }, uTempo: { value: 0 }, uPisca: { value: 0 }, uVisor: { value: v.visor === 'faixa' ? 1 : 0 }, uFov: { value: enq.fov * Math.PI / 180 }, uCamZ: { value: enq.z }, uCamY: { value: enq.y },
        uRotC: { value: new T.Matrix3() }, uOlhar: { value: new T.Vector2() }, uRotT: { value: new T.Matrix3() }, uCor: { value: new T.Vector3(cor.r, cor.g, cor.b) },
        uCasco: { value: (() => { const c = new T.Color(v.casco).convertSRGBToLinear(); return new T.Vector3(c.r, c.g, c.b); })() },
        uMetal: { value: (() => { const c = new T.Color(claro ? 0x262c38 : 0x6b7383).convertSRGBToLinear(); return new T.Vector3(c.r, c.g, c.b); })() } });
    const cena = new T.Scene(), malha = new T.Mesh(new T.PlaneGeometry(2, 2), mat); cena.add(malha);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return { cena, camera, mat, malha, enq, variante: v, materiais: new Map([['0:0', mat]]), rot: { y: 0, x: 0 }, semente: indice * 1.913 + .37 };
  }
  /** Veste o robô. Cor, casco, expressão e pintura dos olhos valem na hora; a peça entra quando o programa dela fica pronto. */
  function vestir(item, visual = {}) {
    const r = item.r, u = r.mat.uniforms, v = r.variante, pedido = (item.pedidoDeVisual = (item.pedidoDeVisual || 0) + 1);
    const cor = new T.Color(visual.cor ?? v.cor), casco = visual.casco ?? v.casco;
    u.uCor.value.set(cor.r, cor.g, cor.b); u.uCasco.value.copy(linear(casco)); u.uMetal.value.copy(linear(new T.Color(casco).getHSL({}).l > .5 ? 0x262c38 : 0x6b7383));
    u.uRosto.value = visual.rosto || 0; u.uExpr.value.set(...(visual.expressao || [0, 0, 0]));
    const chave = chaveDasPecas(visual);
    return programaPronto(visual, u).then(() => {
      if (pedido !== item.pedidoDeVisual) return;
      let material = r.materiais.get(chave); if (!material) { material = novoMaterial(visual, u); r.materiais.set(chave, material); }
      r.malha.material = material;
      const folga = FOLGA_DO_ENFEITE[visual.acessorio] || [0, 0]; u.uCamZ.value = r.enq.z + folga[0]; u.uCamY.value = r.enq.y + folga[1];
      item.host.dataset.enfeite = visual.acessorio ? 'sim' : 'nao';
      if (item.canvas.isConnected) desenhar(item, performance.now() / 1000, .016);
    });
  }
  const eulerC = new T.Euler(), eulerT = new T.Euler(), m4 = new T.Matrix4();
  // Movimento humano: olha para um lado e para o outro, acompanha o cursor, respira e pisca.
  function animar(r, t, dt, item) {
    const s = r.semente; const alvoY = item.olhar ? item.olhar.x * .55 : Math.sin(t * .29 + s) * .38 + Math.sin(t * .11 + s * 2) * .14;
    const alvoX = item.olhar ? item.olhar.y * .25 : Math.sin(t * .27 + s) * .07 + Math.sin(t * .71 + s) * .02;
    const k = 1 - Math.exp(-dt * (item.olhar ? 5 : 2)); r.rot.y += (alvoY - r.rot.y) * k; r.rot.x += (alvoX - r.rot.x) * k;
    const inclina = Math.sin(t * .19 + s) * .04 - r.rot.y * .06, respira = Math.sin(t * 1.05 + s) * .012;
    // Matrizes inversas (mundo → local) para o shader.
    eulerC.set(-r.rot.x - respira, -r.rot.y, -inclina, 'ZYX'); r.mat.uniforms.uRotC.value.setFromMatrix4(m4.makeRotationFromEuler(eulerC));
    eulerT.set(-respira * .5, -r.rot.y * .18, 0, 'ZYX'); r.mat.uniforms.uRotT.value.setFromMatrix4(m4.makeRotationFromEuler(eulerT));
    if (!r.sacada || t > r.sacada) { r.sacada = t + .9 + ((s * 53 + t * 7) % 2.2); r.alvoOlhar = { x: (((s * 31 + t * 13) % 2) - 1) * .35, y: (((s * 17 + t * 5) % 2) - 1) * .2 }; }
    const gx = item.olhar ? item.olhar.x - r.rot.y * .3 : r.alvoOlhar.x - r.rot.y * .9, gy = item.olhar ? -item.olhar.y * .8 : r.alvoOlhar.y + r.rot.x * .6;
    r.olho = r.olho || { x: 0, y: 0 }; const ko = 1 - Math.exp(-dt * 14); r.olho.x += (gx - r.olho.x) * ko; r.olho.y += (gy - r.olho.y) * ko; r.mat.uniforms.uOlhar.value.set(Math.max(-1, Math.min(1, r.olho.x)), Math.max(-1, Math.min(1, r.olho.y)));
    if (!r.piscar || t > r.piscar + 6) r.piscar = t + 2 + ((s * 97) % 4);
    const p = t - r.piscar; r.mat.uniforms.uPisca.value = p > 0 && p < .16 ? Math.sin(p / .16 * Math.PI) : 0;
    r.mat.uniforms.uTempo.value = t; r.mat.uniforms.uRes.value.set(item.canvas.width, item.canvas.height);
  }
  const itensPorHost = new WeakMap(), itens = new Set(); let quadro = 0, ultimo = 0;
  // Todos os robôs usam UM WebGLRenderer. Redimensioná-lo a cada robô visível força uma
  // realocação da superfície da GPU (centenas de ms). Mantemos a maior superfície já pedida;
  // cada robô desenha no viewport do seu próprio tamanho, sem perder resolução ou movimento.
  let larguraWebGL = 0, alturaWebGL = 0;
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
  function desenhar(item, t, dt) {
    const rr = obterRenderer(); if (!rr) return;
    const w = Math.max(2, Math.round(item.canvas.clientWidth * item.dpr)), hh = Math.max(2, Math.round(item.canvas.clientHeight * item.dpr));
    if (item.canvas.width !== w || item.canvas.height !== hh) { item.canvas.width = w; item.canvas.height = hh; }
    if (w > larguraWebGL || hh > alturaWebGL) {
      larguraWebGL = Math.max(larguraWebGL, w); alturaWebGL = Math.max(alturaWebGL, hh);
      rr.setSize(larguraWebGL, alturaWebGL, false);
    }
    // Three.js posiciona o viewport a partir da borda INFERIOR da superfície WebGL.
    // drawImage, por sua vez, usa a borda SUPERIOR; recortar a mesma região evita deformação.
    rr.setViewport(0, 0, w, hh);
    item.r.camera.aspect = w / hh; item.r.camera.updateProjectionMatrix(); animar(item.r, t, dt, item);
    rr.render(item.r.cena, item.r.camera);
    item.ctx.clearRect(0, 0, w, hh);
    item.ctx.drawImage(rr.domElement, 0, alturaWebGL - hh, w, hh, 0, 0, w, hh);
  }
  function ciclo(agora) {
    quadro = 0; const t = agora / 1000, dt = Math.min(.1, t - (ultimo || t));
    if (agora - ultimo * 1000 >= 30 || !ultimo) {
      ultimo = t;
      let listaNesteQuadro = 0;
      for (const it of [...itens]) {
        if (!it.canvas.isConnected) {
          // Uma instância removida antes de ser desenhada não pode permanecer no Set para sempre.
          it.semDom = (it.semDom || 0) + 1;
          if (it.visto || it.semDom > 10) { io.unobserve(it.canvas); itens.delete(it); }
          continue;
        }
        it.semDom = 0;
        it.visto = true;
        if (!it.visivel) continue;
        // Os retratos de listagem são pequenos e numerosos. Espalhar os desenhos entre
        // quadros evita dezenas de renderizações WebGL no mesmo frame; o robô grande
        // de perfil/Cérebro mantém o ritmo original, sem trocar modelo nem movimento.
        if (it.modo === 'lista') {
          if (agora - (it.ultimoDesenho || 0) < 75 || listaNesteQuadro >= 8) continue;
          listaNesteQuadro++;
        }
        desenhar(it, reduzido.matches ? it.r.semente * 10 : t, reduzido.matches ? 1 : dt);
        it.ultimoDesenho = agora;
      }
    }
    if (itens.size && !document.hidden && !reduzido.matches) quadro = requestAnimationFrame(ciclo);
  }
  const iniciar = () => { if (!quadro) quadro = requestAnimationFrame(ciclo); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) iniciar(); });
  reduzido.addEventListener?.('change', () => { for (const it of itens) it.host.dataset.movimento = reduzido.matches ? 'parado' : 'vivo'; iniciar(); });
  const io = new IntersectionObserver((es) => { for (const e of es) { const it = [...itens].find((x) => x.canvas === e.target); if (it) { it.visivel = e.isIntersecting; if (it.visivel) { desenhar(it, performance.now() / 1000, .016); iniciar(); } } } });
  /** Robô 3D no elemento host. modo: 'lista' | 'perfil' | 'cerebro'; visual vem de AparenciaDosRobos.resolver. Devolve o host ou null sem WebGL. */
  function criar(host, indice, modo = 'lista', areaOlhar, visual) {
    if (!obterRenderer()) return null;
    const canvas = document.createElement('canvas'); canvas.className = 'v36-robo-canvas'; canvas.setAttribute('aria-hidden', 'true'); host.classList.add('v36-robo'); host.append(canvas);
    host.dataset.movimento = reduzido.matches ? 'parado' : 'vivo';
    const item = { host, canvas, ctx: canvas.getContext('2d'), r: montar(indice, modo), modo, dpr: Math.min(devicePixelRatio || 1, modo === 'lista' ? 1.25 : 1.5), visivel: false, olhar: null };
    itensPorHost.set(host, item);
    const area = areaOlhar || host;
    area.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); item.olhar = { x: Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width - .5) * 2)), y: Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height - .45) * 2)) }; });
    area.addEventListener('pointerleave', () => { item.olhar = null; });
    itens.add(item); io.observe(canvas); requestAnimationFrame(() => { iniciar(); });
    if (visual) void vestir(item, visual);
    return host;
  }
  /** Troca a aparência de um robô já na tela, sem recriar o canvas nem interromper o movimento. Devolve a promessa de quando a peça entrou. */
  const aplicar = (host, visual) => { const item = itensPorHost.get(host); return item ? vestir(item, visual) : Promise.resolve(); };
  return { criar, aplicar };
})();

// As três órbitas do Prumo (mesmo desenho da marca da tela de login, MarcaPrumo.tsx), para o ícone "Prumo com órbitas".
// Devolve o <svg>; o CSS está em .orbitas-do-prumo (base.css).
window.PrumoOrbitas = window.PrumoOrbitas || { criar: () => {
  const elipse = (classes, rx, ry, arco) => `<ellipse class="${classes}" cx="310" cy="181" rx="${rx}" ry="${ry}"${arco ? ' pathLength="100"' : ''}/>`;
  const orbita = (rotacao, rx, ry, cor, letra, arcos) => `<g transform="rotate(${rotacao} 310 181)">${elipse(`trilha orbita-${cor}`, rx, ry)}${arcos.map(([fase, corDoArco]) => elipse(`arco arco-${fase} orbita-${corDoArco}`, rx, ry, true)).join('')}<circle class="eletron eletron-${letra} orbita-${cor}" cx="0" cy="0" r="5"/></g>`;
  const marcacao = '<svg xmlns="http://www.w3.org/2000/svg" class="orbitas-do-prumo" viewBox="57 -1.5 506 365" aria-hidden="true" focusable="false">'
    + orbita(-5.73, 254.2, 61.54, 'azul', 'a', [['a', 'azul'], ['b', 'branca'], ['c', 'vermelha']])
    + orbita(-59.01, 204.6, 97.74, 'branca', 'b', [['b', 'branca'], ['c', 'vermelha'], ['a', 'azul']])
    + orbita(46.98, 226.3, 77.83, 'vermelha', 'c', [['c', 'vermelha'], ['a', 'azul'], ['b', 'branca']])
    + '</svg>';
  return new DOMParser().parseFromString(marcacao, 'image/svg+xml').documentElement;
} };
