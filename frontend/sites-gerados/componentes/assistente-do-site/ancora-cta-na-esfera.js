/* ===== v144 — ancora o CTA na posição real da esfera ===== */
(function(){
  const shell = document.getElementById('brainShell');
  const orb = document.getElementById('agentButton');
  const idle = shell?.querySelector('.brain-idle');
  if(!shell || !orb || !idle) return;

  function placeAgentHintV144(){
    if(document.querySelector('.agent-stage')?.classList.contains('chat-active')) return;
    const shellRect = shell.getBoundingClientRect();
    const orbRect = orb.getBoundingClientRect();
    if(!shellRect.width || !orbRect.width) return;

    const gap = window.innerWidth <= 480 ? 8 : (window.innerWidth <= 900 ? 10 : 12);
    const top = Math.max(0, orbRect.bottom - shellRect.top + gap);
    idle.style.setProperty('top', `${top}px`, 'important');
    idle.style.setProperty('left', '50%', 'important');
    idle.style.setProperty('transform', 'translateX(-50%)', 'important');
  }

  const rafPlace = () => requestAnimationFrame(placeAgentHintV144);
  window.addEventListener('load', rafPlace);
  window.addEventListener('resize', rafPlace, {passive:true});
  document.getElementById('viewerThemeToggleV100')?.addEventListener('click', () => setTimeout(placeAgentHintV144, 40));
  new ResizeObserver(rafPlace).observe(shell);
  new ResizeObserver(rafPlace).observe(orb);
  setTimeout(placeAgentHintV144, 0);
  setTimeout(placeAgentHintV144, 120);
  setTimeout(placeAgentHintV144, 500);
})();
