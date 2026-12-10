/* ===== v147 — fonte única, cancelamento real e CTA baseado nas órbitas ===== */
(function(){
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const studio=$('#editorStudio');
  const cancelBtn=$('#editorRelockV82');
  const closeBtn=$('#editorStudioMinimize');
  const lock=$('#portfolioLock');
  const PAGE_STORE='ana_portfolio_editor_v106';
  const AI_STORE='ana_portfolio_ai_contexts_v1';
  let sessionBaseline=null;
  let restoring=false;

  function storageGet(k){try{return (window.__portfolioStorage || localStorage).getItem(k)}catch{return null}}
  function storagePut(k,v){try{if(v===null||v===undefined)(window.__portfolioStorage || localStorage).removeItem(k);else (window.__portfolioStorage || localStorage).setItem(k,v)}catch{}}

  /* O nome é editado em um único lugar: no formulário do editor. */
  const nameInput=$('#editorIdentityNameV86');
  const nameLabel=nameInput?.closest('label');
  if(nameLabel && !$('.editor-single-source-v147',nameLabel)){
    const help=document.createElement('small');
    help.className='editor-single-source-v147';
    help.textContent='Fonte única: este nome é atualizado automaticamente em todo o portfólio.';
    nameLabel.appendChild(help);
  }

  function protectModalManaged(){
    $$('[data-modal-managed]').forEach(el=>{
      el.removeAttribute('contenteditable');
      el.removeAttribute('spellcheck');
      el.dataset.editorModalOnlyV147='true';
      $$('[contenteditable]',el).forEach(child=>{
        child.removeAttribute('contenteditable');
        child.removeAttribute('spellcheck');
      });
    });
  }
  protectModalManaged();
  const protectObserver=new MutationObserver(protectModalManaged);
  protectObserver.observe(document.body,{attributes:true,subtree:true,attributeFilter:['contenteditable']});

  function snapshot(){
    const values={};
    $$('#editorStudio input,#editorStudio select,#editorStudio textarea').forEach(el=>{
      if(!el.id)return;
      values[el.id]=el.type==='checkbox'?!!el.checked:el.value;
    });
    const editable=$$('[data-editor-stable-key]').map(el=>({
      el, html:el.innerHTML, style:el.getAttribute('style'), cls:el.className
    }));
    const managed=$$('[data-modal-managed]').map(el=>({
      el, html:el.innerHTML, style:el.getAttribute('style'), cls:el.className,
      href:el.getAttribute('href'), src:el.getAttribute('src'), hidden:el.hidden
    }));
    const sections=$$('main > section[id]').filter(s=>['sobre','competencias','projetos','experiencia','contato'].includes(s.id));
    return {
      values, editable, managed,
      sections:sections.map(el=>({el,cls:el.className,style:el.getAttribute('style'),hidden:el.hidden})),
      order:sections.slice(),
      bodyClass:document.body.className,
      rootStyle:document.documentElement.getAttribute('style'),
      footerClass:$('#portfolioFooter')?.className||'',
      footerHtml:$('#portfolioFooterText')?.innerHTML||'',
      pageStore:storageGet(PAGE_STORE),
      aiStore:storageGet(AI_STORE)
    };
  }

  function dispatchFor(el){
    if(!el)return;
    const type=(el.tagName==='SELECT'||el.type==='checkbox'||el.type==='radio')?'change':'input';
    el.dispatchEvent(new Event(type,{bubbles:true}));
  }

  function restoreSnapshot(s){
    if(!s)return;
    restoring=true;
    try{
      /* primeiro valores do painel */
      Object.entries(s.values||{}).forEach(([id,val])=>{
        const el=document.getElementById(id); if(!el)return;
        if(el.type==='checkbox'||el.type==='radio')el.checked=!!val; else el.value=val;
      });
      /* reaplica os valores nos componentes que possuem sincronização própria */
      Object.keys(s.values||{}).forEach(id=>dispatchFor(document.getElementById(id)));

      /* ordem e estado visual das seções */
      const main=$('main');
      if(main)(s.order||[]).forEach(el=>{if(el?.isConnected)main.appendChild(el)});
      (s.sections||[]).forEach(x=>{
        if(!x.el)return;
        x.el.className=x.cls;
        if(x.style===null)x.el.removeAttribute('style');else x.el.setAttribute('style',x.style);
        x.el.hidden=!!x.hidden;
      });

      /* textos livres e elementos controlados pelo modal */
      (s.editable||[]).forEach(x=>{if(!x.el?.isConnected)return;x.el.innerHTML=x.html;if(x.style===null)x.el.removeAttribute('style');else x.el.setAttribute('style',x.style)});
      (s.managed||[]).forEach(x=>{
        if(!x.el?.isConnected)return;
        x.el.innerHTML=x.html;
        x.el.className=x.cls;
        if(x.style===null)x.el.removeAttribute('style');else x.el.setAttribute('style',x.style);
        if(x.href===null)x.el.removeAttribute('href');else x.el.setAttribute('href',x.href);
        if(x.src===null)x.el.removeAttribute('src');else x.el.setAttribute('src',x.src);
        x.el.hidden=!!x.hidden;
      });

      document.body.className=s.bodyClass;
      if(s.rootStyle===null)document.documentElement.removeAttribute('style');else document.documentElement.setAttribute('style',s.rootStyle);
      const footer=$('#portfolioFooter'); if(footer)footer.className=s.footerClass;
      const footerText=$('#portfolioFooterText'); if(footerText)footerText.innerHTML=s.footerHtml;

      /* o cancelamento também desfaz qualquer persistência feita por listeners antigos */
      storagePut(PAGE_STORE,s.pageStore);
      storagePut(AI_STORE,s.aiStore);
      window.__portfolioEditorDirtyV146=false;
      document.body.classList.remove('editor-page-text-mode');
      $$('[contenteditable="true"]').forEach(el=>{el.removeAttribute('contenteditable');el.removeAttribute('spellcheck')});
      protectModalManaged();
    } finally {
      restoring=false;
      setTimeout(()=>{
        storagePut(PAGE_STORE,s.pageStore);
        storagePut(AI_STORE,s.aiStore);
        window.__portfolioEditorDirtyV146=false;
      },140);
    }
  }

  function closeEditorAfterCancel(){
    if(studio){studio.hidden=true;studio.setAttribute('hidden','');studio.style.removeProperty('display')}
    $('#aiContextPanel')?.setAttribute('hidden','');
    $('#aiContextBackdrop')?.setAttribute('hidden','');
    document.body.classList.remove('editor-studio-open','editor-context-open','editor-page-text-mode');
    lock?.classList.remove('is-unlocked');
    lock?.setAttribute('aria-pressed','false');
  }

  function cancelSession(e){
    e?.preventDefault?.();
    e?.stopPropagation?.();
    e?.stopImmediatePropagation?.();
    restoreSnapshot(sessionBaseline);
    closeEditorAfterCancel();
    sessionBaseline=null;
    try{window.__portfolioRelockV153?.()}catch(_e){}
    const toast=$('#editorToastV146');
    if(toast){toast.textContent='Edição cancelada. Todas as alterações da sessão foram desfeitas.';toast.hidden=false;setTimeout(()=>toast.hidden=true,3200)}
  }

  function openExitConfirmV155(e){
    e?.preventDefault?.();
    e?.stopPropagation?.();
    e?.stopImmediatePropagation?.();
    const modal=$('#editorExitConfirmV155'), backdrop=$('#editorExitBackdropV155');
    if(!modal||!backdrop){cancelSession(e);return}
    modal.hidden=false;backdrop.hidden=false;
    requestAnimationFrame(()=>$('#editorExitStayV155')?.focus({preventScroll:true}));
  }

  /* captura antes da primeira interação dentro do editor */
  function ensureBaseline(){
    if(!sessionBaseline && studio && !studio.hidden) sessionBaseline=snapshot();
  }
  studio?.addEventListener('pointerdown',ensureBaseline,true);
  studio?.addEventListener('focusin',ensureBaseline,true);
  const obs=new MutationObserver(()=>{
    if(studio && !studio.hidden && document.body.classList.contains('editor-studio-open')){
      if(!sessionBaseline)sessionBaseline=snapshot();
      protectModalManaged();
    }
    if(studio?.hidden && !document.body.classList.contains('editor-studio-open'))sessionBaseline=null;
  });
  if(studio)obs.observe(studio,{attributes:true,attributeFilter:['hidden']});
  obs.observe(document.body,{attributes:true,attributeFilter:['class']});

  /* captura em fase de captura: cancela antes de handlers antigos salvarem/fecharem */
  document.addEventListener('click',e=>{
    const target=e.target.closest?.('#editorRelockV82,#editorStudioMinimize');
    if(!target)return;
    openExitConfirmV155(e);
  },true);

  $('#editorExitStayV155')?.addEventListener('click',()=>{
    const modal=$('#editorExitConfirmV155'),backdrop=$('#editorExitBackdropV155');
    if(modal)modal.hidden=true;if(backdrop)backdrop.hidden=true;
  });
  $('#editorExitBackdropV155')?.addEventListener('click',e=>{
    if(e.target!==e.currentTarget)return;
    $('#editorExitStayV155')?.click();
  });
  $('#editorExitConfirmButtonV155')?.addEventListener('click',e=>{
    const modal=$('#editorExitConfirmV155'),backdrop=$('#editorExitBackdropV155');
    if(modal)modal.hidden=true;if(backdrop)backdrop.hidden=true;
    cancelSession(e);
  });

  /* CTA: usa a extensão visual dos anéis, não só a esfera. */
  function placeHintV147(){
    const stage=$('.agent-stage'), shell=$('#brainShell'), orb=$('#agentButton'), field=$('.quantum-field-v37'), idle=shell?.querySelector('.brain-idle');
    if(!stage||!shell||!orb||!idle||stage.classList.contains('chat-active'))return;
    const sr=shell.getBoundingClientRect(), or=orb.getBoundingClientRect(), fr=field?.getBoundingClientRect(), ir=idle.getBoundingClientRect();
    if(!sr.width||!or.width)return;
    const centerX=(or.left-sr.left)+(or.width/2);
    const orbitBottom=fr?.height ? (fr.bottom-sr.top) : (or.bottom-sr.top);
    const sphereBottom=or.bottom-sr.top;
    const visualBottom=Math.max(sphereBottom, orbitBottom-22);
    const gap=innerWidth<=480?18:(innerWidth<=760?20:22);
    let left=centerX, top=visualBottom+gap;
    const half=Math.min((ir.width||220)/2,138),min=half+8,max=sr.width-half-8;
    if(max>min)left=Math.max(min,Math.min(max,left));
    const maxTop=sr.height-Math.max(ir.height||34,34)-12;
    top=Math.min(top,maxTop);
    idle.style.setProperty('left',left+'px','important');
    idle.style.setProperty('top',top+'px','important');
    idle.style.setProperty('transform','translateX(-50%)','important');
  }
  const scheduleHintV147=()=>{requestAnimationFrame(placeHintV147);setTimeout(placeHintV147,80);setTimeout(placeHintV147,260)};
  addEventListener('resize',scheduleHintV147,{passive:true});
  addEventListener('load',scheduleHintV147);
  document.fonts?.ready?.then(scheduleHintV147).catch(()=>{});
  if('ResizeObserver' in window){const ro=new ResizeObserver(scheduleHintV147);const shell=$('#brainShell'),orb=$('#agentButton'),field=$('.quantum-field-v37');if(shell)ro.observe(shell);if(orb)ro.observe(orb);if(field)ro.observe(field)}
  scheduleHintV147();
})();
