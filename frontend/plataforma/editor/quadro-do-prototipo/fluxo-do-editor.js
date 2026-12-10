/* ===== v150 — fluxo visual estável do editor/contexto ===== */
(function(){
  const studio=document.getElementById('editorStudio');
  const contextPanel=document.getElementById('aiContextPanel');
  const contextButton=document.getElementById('editorContextOpenV82');
  const contextClose=document.getElementById('aiContextClose');
  const resizeHandle=document.getElementById('editorResizeHandleV93');
  const topClose=document.getElementById('editorStudioMinimize');
  const WIDTH_KEY='ana_portfolio_editor_width_v93';
  if(!studio) return;

  /* Remove de fato o X superior. O X inferior continua sendo o cancelamento oficial. */
  topClose?.remove();

  function setStudioVisible(visible){
    if(visible){
      studio.removeAttribute('hidden');
      studio.hidden=false;
      studio.classList.add('editor-open-v141');
      studio.style.setProperty('display','flex','important');
      studio.style.setProperty('visibility','visible','important');
      studio.style.setProperty('opacity','1','important');
      studio.style.setProperty('pointer-events','auto','important');
    }else{
      studio.hidden=true;
      studio.setAttribute('hidden','');
      studio.classList.remove('editor-open-v141');
      studio.style.setProperty('display','none','important');
    }
  }

  function setContextVisible(visible){
    if(!contextPanel) return;
    if(visible){
      contextPanel.removeAttribute('hidden');
      contextPanel.hidden=false;
      contextPanel.style.setProperty('display','block','important');
      contextPanel.style.setProperty('visibility','visible','important');
      contextPanel.style.setProperty('opacity','1','important');
      contextPanel.style.setProperty('pointer-events','auto','important');
    }else{
      contextPanel.hidden=true;
      contextPanel.setAttribute('hidden','');
      contextPanel.style.setProperty('display','none','important');
    }
  }

  /* O handler original ainda monta/renderiza os contextos. Depois dele, garantimos
     exclusividade visual: contexto substitui editor em vez de sobrepor. */
  contextButton?.addEventListener('click',()=>{
    requestAnimationFrame(()=>{
      setStudioVisible(false);
      setContextVisible(true);
      document.body.classList.remove('editor-studio-open');
      document.body.classList.add('editor-context-open');
    });
  });

  /* Fechar contexto volta para o editor, no mesmo slot e mesma largura. */
  contextClose?.addEventListener('click',()=>{
    requestAnimationFrame(()=>{
      setContextVisible(false);
      setStudioVisible(true);
      document.body.classList.remove('editor-context-open');
      document.body.classList.add('editor-studio-open');
    });
  });

  /* Garante que hidden sempre vença qualquer display inline legado. */
  const panelObserver=new MutationObserver(()=>{
    if(studio.hidden) studio.style.setProperty('display','none','important');
    if(contextPanel?.hidden) contextPanel.style.setProperty('display','none','important');
  });
  panelObserver.observe(studio,{attributes:true,attributeFilter:['hidden']});
  if(contextPanel) panelObserver.observe(contextPanel,{attributes:true,attributeFilter:['hidden']});

  /* Mesma área de resize também no painel de contexto. */
  if(contextPanel && !contextPanel.querySelector('.context-resize-edge-v150')){
    const edge=document.createElement('div');
    edge.className='context-resize-edge-v150';
    edge.setAttribute('aria-hidden','true');
    contextPanel.appendChild(edge);
  }

  function clampWidth(value){
    const viewport=window.innerWidth||1440;
    const min=340;
    const max=Math.max(min,Math.min(720,viewport-80));
    return Math.max(min,Math.min(max,Number(value)||460));
  }
  function setWidth(value,persist){
    const next=clampWidth(value);
    document.documentElement.style.setProperty('--editor-panel-width-v93',next+'px');
    if(persist){try{(window.__portfolioStorage || localStorage).setItem(WIDTH_KEY,String(next))}catch{}}
  }

  function bindResize(edge){
    if(!edge || edge.dataset.resizeV150==='1') return;
    edge.dataset.resizeV150='1';
    edge.style.setProperty('cursor','ew-resize','important');
    edge.addEventListener('pointerdown',event=>{
      if(window.innerWidth<=820) return;
      event.preventDefault();
      event.stopPropagation();
      const id=event.pointerId;
      edge.setPointerCapture?.(id);
      document.body.classList.add('editor-resizing-v150');
      const move=e=>{
        if(e.pointerId!==id) return;
        setWidth(window.innerWidth-e.clientX-10,false);
      };
      const up=e=>{
        if(e.pointerId!==id) return;
        edge.releasePointerCapture?.(id);
        document.body.classList.remove('editor-resizing-v150');
        const current=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--editor-panel-width-v93'))||460;
        setWidth(current,true);
        edge.removeEventListener('pointermove',move);
        edge.removeEventListener('pointerup',up);
        edge.removeEventListener('pointercancel',up);
      };
      edge.addEventListener('pointermove',move);
      edge.addEventListener('pointerup',up);
      edge.addEventListener('pointercancel',up);
    },true);
  }
  bindResize(resizeHandle);
  bindResize(contextPanel?.querySelector('.context-resize-edge-v150'));

  /* Reaplica a largura salva e mantém os painéis dentro do viewport. */
  try{const saved=Number((window.__portfolioStorage || localStorage).getItem(WIDTH_KEY));if(saved)setWidth(saved,false)}catch{}
  window.addEventListener('resize',()=>{
    const current=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--editor-panel-width-v93'))||460;
    setWidth(current,false);
  },{passive:true});
})();
