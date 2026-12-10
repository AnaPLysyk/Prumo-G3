/* ===== v116 — reforço forte da órbita no tema claro, sem mudar forma/movimento ===== */
(function(){
  function applyOrbitContrastV116(){
    try{
      if(typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');
      if(!isLight) return;

      if(qOrbits[0]){
        qOrbits[0].alpha = 1;
        qOrbits[0].glow = .34;
        qOrbits[0].width = 1.64;
        qOrbits[0].colorA = [116,173,255];
        qOrbits[0].colorB = [236,241,248];
      }
      if(qOrbits[1]){
        qOrbits[1].alpha = .52;
        qOrbits[1].glow = .18;
        qOrbits[1].width = 1.02;
        qOrbits[1].colorA = [134,148,171];
        qOrbits[1].colorB = [212,86,109];
      }

      qParticles.forEach((p) => {
        p.alpha = Math.max(.24, Math.min(.34, p.alpha || .24));
        p.size = Math.max(.76, Math.min(1.04, p.size || .76));
      });
    } catch(_e) {}
  }
  applyOrbitContrastV116();
  const observer = new MutationObserver(applyOrbitContrastV116);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', applyOrbitContrastV116);
  setTimeout(applyOrbitContrastV116, 80);
  setTimeout(applyOrbitContrastV116, 260);
})();
