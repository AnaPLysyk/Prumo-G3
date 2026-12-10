/* ===== v115 — contraste profundo da órbita no tema claro ===== */
(function(){
  function mapOrbitColorV115(color, isLight){
    if(!isLight) return color;
    const [r,g,b] = color;
    /* brilho frio / quase branco vira um aço azulado elegante */
    if(r > 175 && g > 185 && b > 198) return [110, 124, 150];
    /* vermelho/coral mantém destaque, mas mais sofisticado */
    if(r > 150 && r > g + 35) return [170, 64, 89];
    /* azul principal da órbita */
    if(b >= g && b > 150) return [39, 93, 181];
    /* fallback: azul acinzentado tecnológico */
    return [84, 102, 131];
  }

  function applyOrbitContrastV115(){
    try{
      if(typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');
      if(!isLight) return;

      /* mantém desenho e física; só sobe contraste */
      if(qOrbits[0]){
        qOrbits[0].alpha = .96;
        qOrbits[0].glow = .26;
        qOrbits[0].width = 1.52;
        qOrbits[0].colorA = [116,173,255];
        qOrbits[0].colorB = [233,238,247];
      }
      if(qOrbits[1]){
        qOrbits[1].alpha = .34;
        qOrbits[1].glow = .13;
        qOrbits[1].width = .90;
        qOrbits[1].colorA = [140,154,176];
        qOrbits[1].colorB = [214,88,112];
      }

      qParticles.forEach((p) => {
        p.alpha = Math.max(.18, Math.min(.28, p.alpha || .2));
        p.size = Math.max(.70, Math.min(.95, p.size || .72));
      });

      /* sobrescreve o mapeamento de cor só para o claro */
      window.quantumThemeColorV101 = mapOrbitColorV115;
    } catch(_e) {}
  }

  applyOrbitContrastV115();
  const observer = new MutationObserver(applyOrbitContrastV115);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', applyOrbitContrastV115);
  setTimeout(applyOrbitContrastV115, 80);
  setTimeout(applyOrbitContrastV115, 260);
})();
