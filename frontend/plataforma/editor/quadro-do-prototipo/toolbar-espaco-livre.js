/* ===== v160 — calcula espaço livre da toolbar contra o painel aberto ===== */
(function(){
  const toolbar=document.getElementById('editorCanvasToolbarV156');
  const studio=document.getElementById('editorStudio');
  const context=document.getElementById('aiContextPanel');
  if(!toolbar)return;

  function visiblePanel(){
    const candidates=[context,studio];
    return candidates.find(el=>{
      if(!el||el.hidden)return false;
      const cs=getComputedStyle(el);
      if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity||'1')===0)return false;
      const r=el.getBoundingClientRect();
      return r.width>20&&r.height>20&&r.right>0&&r.left<innerWidth;
    })||null;
  }

  function syncToolbarV160(){
    toolbar.classList.remove('toolbar-compact-v160','toolbar-vertical-v160');
    const collapsed=document.body.classList.contains('editor-panel-collapsed-v158');
    const preview=document.body.classList.contains('editor-preview-v156');
    const panel=(!collapsed&&!preview)?visiblePanel():null;

    if(!panel){
      document.documentElement.style.setProperty('--canvas-toolbar-left-v160','12px');
      document.documentElement.style.setProperty('--canvas-toolbar-right-v160','12px');
      return;
    }

    const r=panel.getBoundingClientRect();
    const gap=12;
    const viewportW=window.visualViewport?.width||innerWidth;
    const available=Math.max(0,r.left-gap*2);
    const rightOffset=Math.max(gap,viewportW-r.left+gap);
    document.documentElement.style.setProperty('--canvas-toolbar-left-v160',gap+'px');
    document.documentElement.style.setProperty('--canvas-toolbar-right-v160',rightOffset+'px');

    if(available<360)toolbar.classList.add('toolbar-compact-v160');
    if(available<190)toolbar.classList.add('toolbar-vertical-v160');
  }

  let raf=0;
  function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(syncToolbarV160)}
  addEventListener('resize',schedule,{passive:true});
  visualViewport?.addEventListener('resize',schedule,{passive:true});
  visualViewport?.addEventListener('scroll',schedule,{passive:true});
  document.addEventListener('click',()=>setTimeout(schedule,0),true);
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
  [studio,context].forEach(el=>{if(el&&'ResizeObserver'in window)new ResizeObserver(schedule).observe(el)});
  schedule();
})();
