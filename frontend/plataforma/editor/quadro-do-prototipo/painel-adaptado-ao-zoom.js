/* ===== v159 — adapta painel à área visual real, inclusive zoom do navegador ===== */
(function(){
  const root=document.documentElement;
  const studio=document.getElementById('editorStudio');
  const context=document.getElementById('aiContextPanel');
  const topbar=document.querySelector('.topbar');
  const inline=document.getElementById('inlineTextToolsV156');

  function visibleSize(){
    const vv=window.visualViewport;
    return {w:vv?.width||window.innerWidth,h:vv?.height||window.innerHeight};
  }
  function syncViewportV159(){
    const {w,h}=visibleSize();
    const headerBottom=Math.max(0,Math.round(topbar?.getBoundingClientRect().bottom||74));
    const top=Math.min(Math.max(headerBottom+8,56),Math.max(56,h-180));
    root.style.setProperty('--editor-visible-top-v159',top+'px');

    /* elimina qualquer zoom inline residual deixado por versões anteriores */
    [studio,context].forEach(el=>{
      if(!el)return;
      el.style.removeProperty('zoom');
      const maxW=Math.max(280,w-20);
      el.style.setProperty('max-width',maxW+'px','important');
    });

    /* se a toolbar contextual estiver aberta, mantém dentro da tela */
    if(inline?.classList.contains('is-visible')){
      requestAnimationFrame(()=>{
        const r=inline.getBoundingClientRect();
        let left=Math.max(8,Math.min(w-r.width-8,r.left));
        let topPos=Math.max(top+6,Math.min(h-r.height-8,r.top));
        inline.style.left=left+'px';
        inline.style.top=topPos+'px';
      });
    }
  }

  let raf=0;
  function schedule(){
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(syncViewportV159);
  }
  window.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('click',()=>setTimeout(schedule,0),true);
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
  schedule();
})();
