/* v158 cleanup de resíduos do zoom anterior */
(function(){
  const studio=document.getElementById('editorStudio');
  const context=document.getElementById('aiContextPanel');
  document.documentElement.style.removeProperty('--canvas-scale-v157');
  document.documentElement.style.removeProperty('--panel-scale-v157');
  if(studio)studio.style.removeProperty('zoom');
  if(context)context.style.removeProperty('zoom');
})();
