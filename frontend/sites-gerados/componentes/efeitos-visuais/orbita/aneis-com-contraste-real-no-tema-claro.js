/* ===== v117 — reforço final da órbita clara: contraste de verdade, mesmo visual ===== */
(function(){
  function applyOrbitContrastV117(){
    try{
      if(typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');
      if(!isLight) return;

      if(qOrbits[0]){
        qOrbits[0].alpha = 1;
        qOrbits[0].glow = .36;
        qOrbits[0].width = 1.72;
        qOrbits[0].colorA = [116,173,255];
        qOrbits[0].colorB = [244,247,255];
      }
      if(qOrbits[1]){
        qOrbits[1].alpha = .62;
        qOrbits[1].glow = .24;
        qOrbits[1].width = 1.08;
        qOrbits[1].colorA = [244,247,255];
        qOrbits[1].colorB = [255,82,108];
      }
      qParticles.forEach((p) => {
        p.alpha = Math.max(.26, Math.min(.38, p.alpha || .26));
        p.size = Math.max(.80, Math.min(1.06, p.size || .80));
      });
    } catch(_e) {}
  }
  applyOrbitContrastV117();
  const observer = new MutationObserver(applyOrbitContrastV117);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', applyOrbitContrastV117);
  setTimeout(applyOrbitContrastV117, 80);
  setTimeout(applyOrbitContrastV117, 260);
  setTimeout(applyOrbitContrastV117, 700);
})();
