/* ===== v141 — controlador limpo do cadeado/login/editor ===== */
(function(){

  function byId(id){ return document.getElementById(id); }

  let lock = byId('portfolioLock');
  let login = byId('editorLogin');
  let backdrop = byId('editorBackdrop');
  let studio = byId('editorStudio');
  let contextPanel = byId('aiContextPanel');
  let contextBackdrop = byId('aiContextBackdrop');

  if(!lock || !login || !backdrop || !studio) return;

  /* Clona só os controles de acesso para eliminar listeners antigos acumulados. */
  const freshLock = lock.cloneNode(true);
  lock.replaceWith(freshLock);
  lock = freshLock;

  const oldForm = byId('editorLoginForm');
  if(!oldForm) return;
  const freshForm = oldForm.cloneNode(true);
  oldForm.replaceWith(freshForm);

  const oldLoginClose = byId('editorLoginClose');
  if(oldLoginClose){
    const freshClose = oldLoginClose.cloneNode(true);
    oldLoginClose.replaceWith(freshClose);
  }

  const form = byId('editorLoginForm');
  const user = byId('editorUser');
  const pass = byId('editorPassword');
  const error = byId('editorLoginError');
  const loginClose = byId('editorLoginClose');
  const studioClose = byId('editorStudioMinimize');
  const relock = byId('editorRelockV82');

  let unlocked = false;

  function lockIcon(open){
    unlocked = !!open;
    lock.classList.toggle('is-unlocked', unlocked);
    lock.setAttribute('aria-pressed', unlocked ? 'true' : 'false');
    lock.setAttribute('aria-label', unlocked ? 'Edição desbloqueada' : 'Abrir acesso de edição');
    lock.title = unlocked ? 'Edição desbloqueada' : 'Acesso de edição';
  }

  function showLogin(){
    studio.setAttribute('hidden','');
    studio.classList.remove('editor-open-v141');
    studio.style.removeProperty('display');
    if(contextPanel) contextPanel.hidden = true;
    if(contextBackdrop) contextBackdrop.hidden = true;

    backdrop.hidden = false;
    login.hidden = false;
    login.classList.add('login-open-v141');
    document.body.classList.remove('editor-studio-open','editor-context-open');
    document.body.classList.add('editor-login-open','editor-login-open-v140');
    if(error) error.textContent = '';
    requestAnimationFrame(()=>user?.focus());
  }

  function hideLogin(){
    login.hidden = true;
    login.classList.remove('login-open-v141');
    backdrop.hidden = true;
    document.body.classList.remove('editor-login-open','editor-login-open-v140');
    if(error) error.textContent = '';
  }

  function showStudio(){
    hideLogin();
    studio.removeAttribute('hidden');
    studio.hidden = false;
    studio.classList.add('editor-open-v141');
    studio.style.setProperty('display','flex','important');
    studio.style.setProperty('visibility','visible','important');
    studio.style.setProperty('opacity','1','important');
    studio.style.setProperty('pointer-events','auto','important');
    document.body.classList.remove('editor-context-open');
    document.body.classList.add('editor-studio-open');
    lockIcon(true);
    try { window.__portfolioRenderModuleListV144?.(); } catch(_e) {}

    /* Garante a abertura mesmo se alguma regra antiga tentar esconder o painel. */
    requestAnimationFrame(()=>{
      studio.removeAttribute('hidden');
      studio.classList.add('editor-open-v141');
      studio.style.setProperty('display','flex','important');
    });
    setTimeout(()=>{
      studio.removeAttribute('hidden');
      studio.classList.add('editor-open-v141');
      studio.style.setProperty('display','flex','important');
    },80);
  }

  function exitEditor(){
    studio.hidden = true;
    studio.setAttribute('hidden','');
    studio.classList.remove('editor-open-v141');
    studio.style.removeProperty('display');
    studio.style.removeProperty('visibility');
    studio.style.removeProperty('opacity');
    studio.style.removeProperty('pointer-events');
    if(contextPanel) contextPanel.hidden = true;
    if(contextBackdrop) contextBackdrop.hidden = true;
    hideLogin();
    document.body.classList.remove('editor-studio-open','editor-context-open');
    lockIcon(false);
  }

  async function validateAndOpen(event){
    event?.preventDefault?.();
    event?.stopPropagation?.();
    const typedPassword = (pass?.value || '').trim();
    if(!(await window.__portfolioAuthenticateEditor((user?.value||'').trim().toLowerCase(), typedPassword))){
      if(error) error.textContent = window.__portfolioEditorAuthMessage;
      pass?.focus();
      return false;
    }
    if(error) error.textContent = '';
    showStudio();
    return false;
  }

  lock.addEventListener('click', function(event){
    event.preventDefault();
    unlocked ? showStudio() : showLogin();
  });

  form.addEventListener('submit', validateAndOpen);
  byId('editorUnlockButtonV82')?.addEventListener('click', function(event){
    validateAndOpen(event);
  });

  loginClose?.addEventListener('click', function(event){
    event.preventDefault();
    hideLogin();
  });

  backdrop.addEventListener('click', function(event){
    if(event.target === backdrop) hideLogin();
  });

  /* Captura o X do editor antes dos listeners antigos e sincroniza o cadeado. */
  studioClose?.addEventListener('click', function(){
    setTimeout(exitEditor,0);
  }, true);
  relock?.addEventListener('click', function(){
    setTimeout(exitEditor,0);
  }, true);

  lockIcon(false);
})();
