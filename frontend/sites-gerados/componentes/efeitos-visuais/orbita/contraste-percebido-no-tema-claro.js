/* ===== v113 — aumenta só o contraste percebido das órbitas no tema claro ===== */
(function(){
  function applyElegantOrbitContrastV113(){
    try{
      if(typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');
      if(!isLight) return;

      /* órbita principal: um pouco mais visível, sem engrossar demais */
      if(qOrbits[0]){
        qOrbits[0].alpha = .98;
        qOrbits[0].glow = .24;
        qOrbits[0].width = 1.56;
        qOrbits[0].colorA = [34, 86, 170];
        qOrbits[0].colorB = [55, 75, 108];
      }

      /* órbita secundária: contraste melhor, mas ainda discreta */
      if(qOrbits[1]){
        qOrbits[1].alpha = .46;
        qOrbits[1].glow = .10;
        qOrbits[1].width = .92;
        qOrbits[1].colorA = [72, 91, 126];
        qOrbits[1].colorB = [176, 55, 80];
      }

      /* partículas um pouco mais perceptíveis, sem poluir */
      qParticles.forEach((p, idx) => {
        p.alpha = Math.max(.24, Math.min(.34, p.alpha || .24));
        p.size = Math.max(.72, Math.min(1.0, p.size || .72));
      });
    } catch(_e) {}
  }

  applyElegantOrbitContrastV113();
  const observer = new MutationObserver(applyElegantOrbitContrastV113);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', applyElegantOrbitContrastV113);
  setTimeout(applyElegantOrbitContrastV113, 80);
  setTimeout(applyElegantOrbitContrastV113, 260);
})();
