/* ===== v145 — balão ancorado pela posição real da esfera ===== */
(function(){
  const stage=document.querySelector('.agent-stage');
  const shell=document.getElementById('brainShell');
  const orb=document.getElementById('agentButton');
  const idle=shell?.querySelector('.brain-idle');
  if(!stage || !shell || !orb || !idle) return;

  let raf=0;
  function placeHint(){
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{
      if(stage.classList.contains('chat-active')) return;
      const shellRect=shell.getBoundingClientRect();
      const orbRect=orb.getBoundingClientRect();
      const idleRect=idle.getBoundingClientRect();
      if(!shellRect.width || !orbRect.width) return;

      const gap=window.innerWidth<=480?7:(window.innerWidth<=760?8:10);
      const centerX=(orbRect.left-shellRect.left)+(orbRect.width/2);
      let left=centerX;
      let top=(orbRect.bottom-shellRect.top)+gap;

      /* evita o balão escapar quando o viewport fica muito estreito/zoomado */
      const half=Math.min((idleRect.width||220)/2,130);
      const minLeft=half+8;
      const maxLeft=shellRect.width-half-8;
      if(maxLeft>minLeft) left=Math.max(minLeft,Math.min(maxLeft,left));

      /* nunca deixa o CTA despencar para o rodapé do shell */
      const maxTop=shellRect.height-Math.max(idleRect.height||34,34)-10;
      top=Math.min(top,maxTop);

      idle.style.setProperty('left',left+'px','important');
      idle.style.setProperty('top',top+'px','important');
      idle.style.setProperty('transform','translateX(-50%)','important');
    });
  }

  const schedule=()=>{placeHint(); setTimeout(placeHint,40); setTimeout(placeHint,180)};
  window.addEventListener('load',schedule);
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('orientationchange',schedule,{passive:true});
  document.getElementById('viewerThemeToggleV100')?.addEventListener('click',schedule);
  document.fonts?.ready?.then(schedule).catch(()=>{});
  if('ResizeObserver' in window){
    const ro=new ResizeObserver(schedule);
    ro.observe(shell); ro.observe(orb); ro.observe(idle);
  }
  schedule();
})();
