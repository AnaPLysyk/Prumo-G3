/* ===== v158 — modo de edição explícito, sem zoom customizado ===== */
(function(){
  const textToggle=document.getElementById('editorTextToggleV82');
  function syncTextButton(){
    if(!textToggle)return;
    const active=document.body.classList.contains('editor-page-text-mode');
    textToggle.textContent=active?'Concluir edição de textos':'Editar outros textos';
  }
  const obs=new MutationObserver(syncTextButton);
  obs.observe(document.body,{attributes:true,attributeFilter:['class']});
  syncTextButton();
})();
