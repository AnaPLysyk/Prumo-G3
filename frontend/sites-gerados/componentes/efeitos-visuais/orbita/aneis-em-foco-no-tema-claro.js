/* ===== v118 — foco total nos anéis da órbita no tema claro ===== */
(function(){
  function applyOrbitRingContrastV118(){
    try{
      if(typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');
      if(!isLight) return;

      /* anel principal */
      if(qOrbits[0]){
        qOrbits[0].alpha = 1;
        qOrbits[0].glow = .42;
        qOrbits[0].width = 1.92;
        qOrbits[0].colorA = [116,173,255];
        qOrbits[0].colorB = [244,247,255];
      }

      /* anel secundário / pontilhado */
      if(qOrbits[1]){
        qOrbits[1].alpha = .78;
        qOrbits[1].glow = .28;
        qOrbits[1].width = 1.22;
        qOrbits[1].colorA = [244,247,255];
        qOrbits[1].colorB = [255,82,108];
      }

      /* partículas mais discretas para os anéis dominarem */
      qParticles.forEach((p) => {
        p.alpha = Math.max(.18, Math.min(.26, p.alpha || .18));
        p.size = Math.max(.72, Math.min(.92, p.size || .72));
      });
    } catch(_e) {}
  }
  applyOrbitRingContrastV118();
  const observer = new MutationObserver(applyOrbitRingContrastV118);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', applyOrbitRingContrastV118);
  setTimeout(applyOrbitRingContrastV118, 80);
  setTimeout(applyOrbitRingContrastV118, 260);
  setTimeout(applyOrbitRingContrastV118, 700);
})();
