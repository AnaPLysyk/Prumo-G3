/* ===== v119 — aplica anéis atômicos equilibrados nos dois temas ===== */
(function(){
  function applyAtomicOrbitDesignV119(){
    try{
      if(typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');

      qOrbits.length = 0;
      qOrbits.push(
        {rx:.41, ry:.17, tilt:-.10, speed:.00026, phase:.15, trackAlpha:isLight?.20:.17, alpha:isLight?.98:.92, glow:isLight?.26:.24, width:isLight?1.44:1.28, colorA:[116,173,255], colorB:[244,247,255], segments:2, lenA:.28, lenB:.20, dotted:false},
        {rx:.33, ry:.27, tilt:-1.03, speed:-.00018, phase:2.0, trackAlpha:isLight?.17:.13, alpha:isLight?.82:.70, glow:isLight?.20:.18, width:isLight?1.18:1.02, colorA:[244,247,255], colorB:[255,82,108], segments:2, lenA:.22, lenB:.16, dotted:true},
        {rx:.365, ry:.215, tilt:.82, speed:.00022, phase:4.35, trackAlpha:isLight?.18:.14, alpha:isLight?.84:.76, glow:isLight?.20:.18, width:isLight?1.22:1.08, colorA:[116,173,255], colorB:[255,82,108], segments:2, lenA:.24, lenB:.16, dotted:false}
      );

      qParticles.length = 0;
      for(let i=0;i<30;i++){
        qParticles.push({
          orbit:i%qOrbits.length,
          phase:(i/30)*Math.PI*2 + (i%3)*.37,
          speed:.00009 + (i%6)*.000018,
          size:.62 + (i%4)*.18,
          alpha:isLight ? (.12 + (i%5)*.028) : (.12 + (i%5)*.032)
        });
      }
      if(typeof resizeQuantum === 'function') resizeQuantum();
    }catch(_e){}
  }
  applyAtomicOrbitDesignV119();
  const observer = new MutationObserver(applyAtomicOrbitDesignV119);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', applyAtomicOrbitDesignV119);
  setTimeout(applyAtomicOrbitDesignV119, 80);
  setTimeout(applyAtomicOrbitDesignV119, 260);
  setTimeout(applyAtomicOrbitDesignV119, 700);
})();
