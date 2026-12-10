/* ===== v152 — controlador final e isolado de acesso/edição ===== */
(function(){
  const $=id=>document.getElementById(id);
  let lock=$('portfolioLock');
  const login=$('editorLogin'), backdrop=$('editorBackdrop'), studio=$('editorStudio');
  const context=$('aiContextPanel'), contextBackdrop=$('aiContextBackdrop');
  if(!lock||!login||!backdrop||!studio) return;

  /* remove listeners acumulados só dos controles críticos */
  const newLock=lock.cloneNode(true); lock.replaceWith(newLock); lock=newLock;
  const oldForm=$('editorLoginForm');
  const newForm=oldForm?.cloneNode(true); if(oldForm&&newForm) oldForm.replaceWith(newForm);
  const oldClose=$('editorLoginClose');
  if(oldClose){const fresh=oldClose.cloneNode(true);oldClose.replaceWith(fresh)}

  const form=$('editorLoginForm'), user=$('editorUser'), pass=$('editorPassword'), error=$('editorLoginError'), loginClose=$('editorLoginClose');
  let unlocked=false;

  function lockState(open){
    unlocked=!!open;
    lock.classList.toggle('is-unlocked',unlocked);
    lock.setAttribute('aria-pressed',unlocked?'true':'false');
  }
  function hideAll(){
    login.hidden=true; backdrop.hidden=true;
    studio.hidden=true; studio.style.setProperty('display','none','important');
    if(context){context.hidden=true;context.style.setProperty('display','none','important')}
    if(contextBackdrop)contextBackdrop.hidden=true;
    document.body.classList.remove('editor-login-open','editor-login-open-v140','editor-studio-open','editor-context-open');
  }
  function openLogin(){
    hideAll();
    backdrop.hidden=false; login.hidden=false;
    login.style.removeProperty('display');
    document.body.classList.add('editor-login-open','editor-login-open-v140');
    if(error)error.textContent='';
    requestAnimationFrame(()=>user?.focus());
  }
  function openStudio(){
    login.hidden=true;backdrop.hidden=true;
    if(context){context.hidden=true;context.style.setProperty('display','none','important')}
    studio.hidden=false;studio.removeAttribute('hidden');
    studio.style.setProperty('display','flex','important');
    document.body.classList.remove('editor-login-open','editor-login-open-v140','editor-context-open');
    document.body.classList.add('editor-studio-open');
    lockState(true);
    try{window.__portfolioRenderModuleListV144?.()}catch{}
  }
  function closeEditor(){
    hideAll();lockState(false);
  }
  lock.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();unlocked?openStudio():openLogin()});
  form?.addEventListener('submit',async e=>{
    e.preventDefault();e.stopPropagation();
    const ok=await window.__portfolioAuthenticateEditor((user?.value||'').trim().toLowerCase(), (pass?.value||'').trim());
    if(!ok){if(error)error.textContent=window.__portfolioEditorAuthMessage;pass?.focus();return}
    if(error)error.textContent='';openStudio();
  });
  loginClose?.addEventListener('click',e=>{e.preventDefault();hideAll();lockState(false)});
  backdrop.addEventListener('click',e=>{if(e.target===backdrop){hideAll();lockState(false)}});

  /* X inferior continua cancelando/sair; o fluxo de restauração existente roda primeiro. */
  $('editorRelockV82')?.addEventListener('click',()=>setTimeout(closeEditor,0));
  lockState(false);
})();
