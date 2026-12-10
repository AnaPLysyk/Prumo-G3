/* ===== v112 — reforça a leitura do orb no tema claro ===== */
(function(){
  let saved = null;
  function cloneOrbit(o){
    return {...o, colorA:[...(o.colorA||[])], colorB:[...(o.colorB||[])]};
  }
  function ensureSaved(){
    if(saved) return;
    try{
      if(typeof qOrbits !== 'undefined' && typeof qParticles !== 'undefined'){
        saved = {
          orbits: qOrbits.map(cloneOrbit),
          particles: qParticles.map(p => ({...p}))
        };
      }
    }catch(_e){}
  }
  function syncLightOrbVisibilityV112(){
    try{
      ensureSaved();
      if(!saved || typeof qOrbits === 'undefined' || typeof qParticles === 'undefined') return;
      const isLight = document.body.classList.contains('portfolio-theme-light');
      if(isLight){
        if(qOrbits[0]){
          qOrbits[0].alpha = .98;
          qOrbits[0].glow = .34;
          qOrbits[0].width = 1.78;
          qOrbits[0].colorA = [35,100,198];
          qOrbits[0].colorB = [248,251,255];
        }
        if(qOrbits[1]){
          qOrbits[1].alpha = .44;
          qOrbits[1].glow = .18;
          qOrbits[1].width = 1.04;
          qOrbits[1].colorA = [95,118,156];
          qOrbits[1].colorB = [214,86,111];
        }
        qParticles.forEach((p, idx) => {
          p.alpha = Math.max(saved.particles[idx]?.alpha ?? p.alpha, .25);
          p.size = Math.max(saved.particles[idx]?.size ?? p.size, .8);
        });
      }else{
        saved.orbits.forEach((o, i) => {
          if(qOrbits[i]) Object.assign(qOrbits[i], cloneOrbit(o));
        });
        saved.particles.forEach((p, i) => {
          if(qParticles[i]) Object.assign(qParticles[i], {...p});
        });
      }
    }catch(_e){}
  }
  syncLightOrbVisibilityV112();
  const observer = new MutationObserver(syncLightOrbVisibilityV112);
  observer.observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('load', syncLightOrbVisibilityV112);
})();
