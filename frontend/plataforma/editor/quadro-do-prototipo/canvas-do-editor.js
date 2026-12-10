/* ===== v156 — editor canvas visual e builder ===== */
(function(){
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const studio=$('#editorStudio'), textToggle=$('#editorTextToggleV82'), main=$('main');
  const confirmSave=$('#editorConfirmSaveV146'), exitConfirm=$('#editorExitConfirmButtonV155');
  if(!studio||!main)return;
  const CUSTOM_KEY='ana_portfolio_custom_builder_v156';
  let panX=0,panY=0,dragging=false,pointerId=null,startX=0,startY=0,startPanX=0,startPanY=0,raf=0;
  let customBaseline=null,selectedColumn=null,draggedElement=null;

  function safeGet(k){try{return (window.__portfolioStorage || localStorage).getItem(k)}catch{return null}}
  function safeSet(k,v){try{(window.__portfolioStorage || localStorage).setItem(k,v)}catch{}}
  function applyPan(){document.documentElement.style.setProperty('--canvas-x-v156',panX+'px');document.documentElement.style.setProperty('--canvas-y-v156',panY+'px')}
  function resetPan(){panX=0;panY=0;applyPan()}

  /* toolbar do canvas */
  const toolbar=document.createElement('div');toolbar.id='editorCanvasToolbarV156';toolbar.className='editor-canvas-toolbar-v156';
  toolbar.innerHTML=`<button type="button" class="edit-only-v156" id="canvasPanelV156">Painel</button><button type="button" class="edit-only-v156" id="canvasCenterV156">Centralizar</button><button type="button" class="edit-only-v156 is-primary-v156" id="canvasPreviewV156">Visualizar</button><button type="button" class="preview-only-v156 is-primary-v156" id="canvasEditV156">Voltar a editar</button>`;
  document.body.appendChild(toolbar);

  const inline=document.createElement('div');inline.id='inlineTextToolsV156';inline.className='inline-text-tools-v156';
  inline.innerHTML=`<button type="button" data-inline-v156="down" title="Diminuir texto">A−</button><button type="button" data-inline-v156="up" title="Aumentar texto">A+</button><button type="button" data-inline-v156="left" title="Alinhar à esquerda">≡</button><button type="button" data-inline-v156="center" title="Centralizar">≡</button><button type="button" data-inline-v156="right" title="Alinhar à direita">≡</button>`;
  document.body.appendChild(inline);
  let activeText=null;

  function placeInline(){
    if(!activeText||!activeText.isConnected||document.body.classList.contains('editor-preview-v156')){inline.classList.remove('is-visible');return}
    const r=activeText.getBoundingClientRect(); if(!r.width||!r.height){inline.classList.remove('is-visible');return}
    inline.classList.add('is-visible');
    const ir=inline.getBoundingClientRect();
    let left=Math.max(8,Math.min(innerWidth-ir.width-8,r.left));
    let top=r.top-ir.height-8; if(top<8)top=Math.min(innerHeight-ir.height-8,r.bottom+8);
    inline.style.left=left+'px';inline.style.top=top+'px';
  }
  function setActiveText(el){activeText=el;placeInline()}
  inline.addEventListener('pointerdown',e=>e.stopPropagation());
  inline.addEventListener('click',e=>{
    const b=e.target.closest('[data-inline-v156]');if(!b||!activeText)return;
    e.preventDefault();e.stopPropagation();
    const op=b.dataset.inlineV156,cs=getComputedStyle(activeText);
    if(op==='up'||op==='down'){const cur=parseFloat(cs.fontSize)||16;activeText.style.fontSize=Math.max(10,cur+(op==='up'?1:-1))+'px'}
    else if(['left','center','right'].includes(op))activeText.style.textAlign=op;
    activeText.dispatchEvent(new Event('input',{bubbles:true}));placeInline();
  });

  /* builder */
  let builder=$('#editorBuilderV156');
  if(!builder){
    builder=document.createElement('div');builder.id='editorBuilderV156';builder.className='editor-builder-v156';
    builder.innerHTML=`<small>ELEMENTOS DE LAYOUT</small><h3>Adicionar ao portfólio</h3><p>Escolha um elemento e insira no quadro sem ocupar espaço com vários controles.</p><div class="editor-builder-select-v157"><select id="builderElementTypeV157" aria-label="Escolher elemento"><option value="">Selecionar elemento…</option><option value="section">Seção</option><option value="column">Coluna</option><option value="text">Texto</option><option value="card">Card</option></select><button type="button" id="addElementV157">Adicionar</button></div>`;
    const action=$('.editor-action-card-v85',studio);action?.insertAdjacentElement('afterend',builder);
  }
  let customSection=$('#blocos-livres');
  if(!customSection){
    customSection=document.createElement('section');customSection.id='blocos-livres';customSection.className='section custom-builder-section-v156';
    customSection.innerHTML=`<div class="container"><div class="custom-builder-v156" id="customBuilderCanvasV156"></div></div>`;
    const contact=$('#contato'); contact?.parentNode?.insertBefore(customSection,contact); if(!customSection.isConnected)main.appendChild(customSection);
  }
  const customCanvas=$('#customBuilderCanvasV156');

  function updateCustomState(){
    const has=!!customCanvas.querySelector('.custom-element-v156');customSection.classList.toggle('has-content-v156',has);
    $$('[contenteditable="true"]',customCanvas).forEach(el=>{el.spellcheck=true});
  }
  function makeRow(){
    const row=document.createElement('div');row.className='custom-row-v156';row.style.setProperty('--cols-v156','1');
    const col=document.createElement('div');col.className='custom-column-v156';row.appendChild(col);customCanvas.appendChild(row);selectColumn(col);return row;
  }
  function selectColumn(col){$$('.custom-column-v156',customCanvas).forEach(c=>c.classList.remove('is-selected-v156'));selectedColumn=col||$('.custom-column-v156',customCanvas);selectedColumn?.classList.add('is-selected-v156')}
  function ensureColumn(){return selectedColumn?.isConnected?selectedColumn:($('.custom-column-v156',customCanvas)||makeRow().querySelector('.custom-column-v156'))}
  function customTextNodes(el){return $$('h1,h2,h3,h4,p,span,strong',el).filter(t=>!t.closest('.custom-controls-v157'))}
  function setCustomEditing(el,enabled){
    $$('.custom-element-v156.is-editing-v157',customCanvas).forEach(other=>{if(other!==el){other.classList.remove('is-editing-v157');customTextNodes(other).forEach(t=>t.removeAttribute('contenteditable'))}});
    el.classList.toggle('is-editing-v157',enabled);
    customTextNodes(el).forEach(t=>{if(enabled){t.contentEditable='true';t.spellcheck=true}else t.removeAttribute('contenteditable')});
    if(enabled){const target=customTextNodes(el)[0];target?.focus();if(target)setActiveText(target)}else if(activeText&&el.contains(activeText)){activeText=null;inline.classList.remove('is-visible')}
  }
  function enhanceElement(el){
    if(!el.classList.contains('custom-element-v156'))return;
    el.draggable=true;
    el.querySelector(':scope > .custom-drag-v156')?.remove();
    el.querySelector(':scope > .custom-controls-v157')?.remove();
    customTextNodes(el).forEach(t=>t.removeAttribute('contenteditable'));
    const controls=document.createElement('div');controls.className='custom-controls-v157';controls.setAttribute('contenteditable','false');
    controls.innerHTML='<button type="button" class="custom-move-v157" title="Mover elemento" aria-label="Mover elemento">⠿</button><button type="button" class="custom-edit-v157" title="Editar elemento" aria-label="Editar elemento">✎</button><button type="button" class="custom-remove-v157" title="Remover elemento" aria-label="Remover elemento">×</button>';
    el.appendChild(controls);
    controls.querySelector('.custom-edit-v157').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setCustomEditing(el,!el.classList.contains('is-editing-v157'))});
    controls.querySelector('.custom-remove-v157').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(activeText&&el.contains(activeText)){activeText=null;inline.classList.remove('is-visible')}el.remove();updateCustomState();window.__portfolioEditorDirtyV146=true});
    controls.querySelector('.custom-move-v157').addEventListener('pointerdown',()=>{el.draggable=true});
  }
  function addText(){const col=ensureColumn();const el=document.createElement('div');el.className='custom-element-v156 custom-text-v156';el.innerHTML='<p>Escreva seu texto aqui.</p>';col.appendChild(el);enhanceElement(el);updateCustomState();setCustomEditing(el,true);window.__portfolioEditorDirtyV146=true}
  function addCard(){const col=ensureColumn();const el=document.createElement('article');el.className='custom-element-v156 custom-card-v156';el.innerHTML='<h3>Novo card</h3><p>Adicione uma informação ao seu portfólio.</p>';col.appendChild(el);enhanceElement(el);updateCustomState();setCustomEditing(el,true);window.__portfolioEditorDirtyV146=true}
  function addColumn(){let row=ensureColumn().closest('.custom-row-v156');let cols=$$('.custom-column-v156',row);if(cols.length>=4){row=makeRow();window.__portfolioEditorDirtyV146=true;return}const col=document.createElement('div');col.className='custom-column-v156';row.appendChild(col);row.style.setProperty('--cols-v156',String(cols.length+1));selectColumn(col);window.__portfolioEditorDirtyV146=true}
  function addSection(){const row=makeRow();const col=row.querySelector('.custom-column-v156');const head=document.createElement('div');head.className='custom-element-v156 custom-text-v156';head.innerHTML='<h2>Nova seção</h2>';col.appendChild(head);enhanceElement(head);updateCustomState();setCustomEditing(head,true);window.__portfolioEditorDirtyV146=true}
  $('#addElementV157')?.addEventListener('click',()=>{const type=$('#builderElementTypeV157')?.value;if(type==='section')addSection();else if(type==='column')addColumn();else if(type==='text')addText();else if(type==='card')addCard();if($('#builderElementTypeV157'))$('#builderElementTypeV157').value='' });
  customCanvas.addEventListener('click',e=>{const col=e.target.closest('.custom-column-v156');if(col)selectColumn(col)});
  customCanvas.addEventListener('dragstart',e=>{const el=e.target.closest('.custom-element-v156');if(!el||!e.target.closest('.custom-move-v157')){e.preventDefault();return}draggedElement=el;e.dataTransfer.effectAllowed='move'});
  customCanvas.addEventListener('dragover',e=>{const col=e.target.closest('.custom-column-v156');if(!col||!draggedElement)return;e.preventDefault();$$('.custom-column-v156',customCanvas).forEach(c=>c.classList.toggle('is-drop-v156',c===col))});
  customCanvas.addEventListener('drop',e=>{const col=e.target.closest('.custom-column-v156');if(!col||!draggedElement)return;e.preventDefault();col.appendChild(draggedElement);selectColumn(col);draggedElement=null;$$('.custom-column-v156',customCanvas).forEach(c=>c.classList.remove('is-drop-v156'))});
  customCanvas.addEventListener('dragend',()=>{$$('.custom-column-v156',customCanvas).forEach(c=>c.classList.remove('is-drop-v156'));draggedElement=null});

  /* restaura blocos já salvos */
  const saved=safeGet(CUSTOM_KEY);if(saved){customCanvas.innerHTML=saved;$$('.custom-element-v156',customCanvas).forEach(enhanceElement);$$('.custom-row-v156',customCanvas).forEach(r=>r.style.setProperty('--cols-v156',String($$('.custom-column-v156',r).length||1)));updateCustomState()}

  function startSession(){
    customBaseline=customCanvas.innerHTML;
    document.body.classList.add('editor-canvas-v156');document.body.classList.remove('editor-preview-v156');
    resetPan();
    /* edição textual automática */
    setTimeout(()=>{if(document.body.classList.contains('editor-page-text-mode'))textToggle?.click(); if(textToggle)textToggle.textContent='Editar outros textos'},60);
  }
  function endSession(){document.body.classList.remove('editor-canvas-v156','editor-preview-v156','is-panning-v156','editor-panel-collapsed-v158');resetPan();inline.classList.remove('is-visible');activeText=null}

  /* observa abertura/fechamento do editor */
  const openObs=new MutationObserver(()=>{
    const open=document.body.classList.contains('editor-studio-open')&&!studio.hidden;
    if(open&&!document.body.classList.contains('editor-canvas-v156')&&!document.body.classList.contains('editor-preview-v156'))startSession();
    if(!open&&!document.body.classList.contains('editor-context-open')&&(document.body.classList.contains('editor-canvas-v156')||document.body.classList.contains('editor-preview-v156')))endSession();
  });
  openObs.observe(document.body,{attributes:true,attributeFilter:['class']});

  /* pan do quadro: somente áreas que não são editáveis/interativas */
  main.addEventListener('pointerdown',e=>{
    if(!document.body.classList.contains('editor-canvas-v156')||document.body.classList.contains('editor-preview-v156'))return;
    if(e.button!==0)return;
    if(e.target.closest('button,a,input,textarea,select,[contenteditable="true"],.custom-element-v156'))return;
    dragging=true;pointerId=e.pointerId;startX=e.clientX;startY=e.clientY;startPanX=panX;startPanY=panY;document.body.classList.add('is-panning-v156');main.setPointerCapture?.(pointerId);e.preventDefault();
  },true);
  main.addEventListener('pointermove',e=>{
    if(!dragging||e.pointerId!==pointerId)return;
    const nx=startPanX+(e.clientX-startX),ny=startPanY+(e.clientY-startY);
    panX=Math.max(-2200,Math.min(2200,nx));panY=Math.max(-2600,Math.min(2600,ny));
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;applyPan()});
  },true);
  function stopPan(e){if(!dragging||e.pointerId!==pointerId)return;dragging=false;document.body.classList.remove('is-panning-v156');main.releasePointerCapture?.(pointerId);pointerId=null}
  main.addEventListener('pointerup',stopPan,true);main.addEventListener('pointercancel',stopPan,true);

  /* texto selecionado e toolbar contextual */
  document.addEventListener('focusin',e=>{const el=e.target.closest?.('main [contenteditable="true"]');if(el&&!document.body.classList.contains('editor-preview-v156'))setActiveText(el)},true);
  document.addEventListener('click',e=>{const el=e.target.closest?.('main [contenteditable="true"]');if(el&&!document.body.classList.contains('editor-preview-v156'))setActiveText(el)},true);
  addEventListener('resize',placeInline,{passive:true});addEventListener('scroll',placeInline,{passive:true});

  /* visualizar / editar / painel */
  $('#canvasCenterV156')?.addEventListener('click',resetPan);
  $('#canvasPanelV156')?.addEventListener('click',()=>{
    const btn=$('#canvasPanelV156');
    const collapsed=document.body.classList.toggle('editor-panel-collapsed-v158');
    if(btn)btn.textContent=collapsed?'Abrir painel':'Fechar painel';
    if(collapsed){
      studio.style.removeProperty('display');
      studio.hidden=false;
      studio.removeAttribute('hidden');
    }else{
      studio.hidden=false;
      studio.removeAttribute('hidden');
      studio.style.setProperty('display','flex','important');
    }
  });
  $('#canvasPreviewV156')?.addEventListener('click',()=>{
    document.body.classList.remove('editor-canvas-v156','editor-panel-collapsed-v158');document.body.classList.add('editor-preview-v156');resetPan();inline.classList.remove('is-visible');
    studio.style.setProperty('display','none','important');
    $$('[contenteditable="true"]',main).forEach(el=>{el.dataset.wasEditableV156='1';el.removeAttribute('contenteditable')});
  });
  $('#canvasEditV156')?.addEventListener('click',()=>{
    document.body.classList.remove('editor-preview-v156','editor-panel-collapsed-v158');document.body.classList.add('editor-canvas-v156');
    studio.hidden=false;studio.removeAttribute('hidden');studio.style.setProperty('display','flex','important');
    $$('[data-was-editable-v156="1"]',main).forEach(el=>{el.contentEditable='true';delete el.dataset.wasEditableV156});
  });

  /* custom blocks acompanham salvar/cancelar */
  confirmSave?.addEventListener('click',()=>{safeSet(CUSTOM_KEY,customCanvas.innerHTML);customBaseline=customCanvas.innerHTML;updateCustomState()});
  exitConfirm?.addEventListener('click',()=>{if(customBaseline!==null){customCanvas.innerHTML=customBaseline;$$('.custom-element-v156',customCanvas).forEach(enhanceElement);updateCustomState()}endSession()});
  $('#editorRelockV82')?.addEventListener('click',()=>setTimeout(()=>{if(studio.hidden&&!document.body.classList.contains('editor-studio-open'))endSession()},80));

  /* resumo da confirmação inclui blocos criados */
  $('#editorSaveV82')?.addEventListener('click',()=>setTimeout(()=>{
    const sum=$('#editorConfirmSummaryV146');if(!sum||customBaseline===null||customBaseline===customCanvas.innerHTML)return;
    if(!sum.querySelector('[data-custom-summary-v156]')){const d=document.createElement('div');d.className='change-group-v146';d.dataset.customSummaryV156='1';d.innerHTML='<strong>Elementos personalizados</strong><span>Seções, colunas, textos ou cards foram alterados.</span>';sum.appendChild(d)}
  },30));
})();
