/* ===== v140 — autenticação do editor isolada das versões antigas ===== */
(function(){

  const lock=document.getElementById('portfolioLock');
  const backdrop=document.getElementById('editorBackdrop');
  const login=document.getElementById('editorLogin');
  const form=document.getElementById('editorLoginForm');
  const user=document.getElementById('editorUser');
  const pass=document.getElementById('editorPassword');
  const error=document.getElementById('editorLoginError');
  const loginClose=document.getElementById('editorLoginClose');
  const studio=document.getElementById('editorStudio');
  const studioClose=document.getElementById('editorStudioMinimize');
  const relock=document.getElementById('editorRelockV82');
  const contextPanel=document.getElementById('aiContextPanel');
  const contextBackdrop=document.getElementById('aiContextBackdrop');

  if(!lock || !backdrop || !login || !form || !studio) return;

  let unlocked=false;

  function setLockState(value){
    unlocked=!!value;
    lock.classList.toggle('is-unlocked',unlocked);
    lock.setAttribute('aria-pressed',unlocked?'true':'false');
    lock.setAttribute('aria-label',unlocked?'Edição desbloqueada':'Abrir acesso de edição');
    lock.title=unlocked?'Edição desbloqueada':'Acesso de edição';
  }

  function showLogin(){
    studio.hidden=true;
    if(contextPanel) contextPanel.hidden=true;
    if(contextBackdrop) contextBackdrop.hidden=true;
    backdrop.hidden=false;
    login.hidden=false;
    document.body.classList.remove('editor-studio-open','editor-context-open');
    document.body.classList.add('editor-login-open','editor-login-open-v140');
    if(error) error.textContent='';
    requestAnimationFrame(()=>{
      login.scrollTop=0;
      user?.focus();
    });
  }

  function hideLogin(){
    login.hidden=true;
    backdrop.hidden=true;
    document.body.classList.remove('editor-login-open','editor-login-open-v140');
    if(error) error.textContent='';
  }

  function showStudio(){
    hideLogin();
    studio.hidden=false;
    studio.style.removeProperty('display');
    document.body.classList.remove('editor-context-open');
    document.body.classList.add('editor-studio-open');
    setLockState(true);
  }

  function exitEditor(){
    studio.hidden=true;
    studio.style.removeProperty('display');
    if(contextPanel) contextPanel.hidden=true;
    if(contextBackdrop) contextBackdrop.hidden=true;
    login.hidden=true;
    backdrop.hidden=true;
    document.body.classList.remove('editor-studio-open','editor-context-open','editor-login-open','editor-login-open-v140');
    setLockState(false);
  }

  lock.addEventListener('click',function(event){
    event.preventDefault();
    event.stopImmediatePropagation();
    if(unlocked) showStudio();
    else showLogin();
  },true);

  form.addEventListener('submit',async function(event){
    event.preventDefault();
    event.stopImmediatePropagation();
    const typedPassword=(pass?.value||'').trim();
    if(!(await window.__portfolioAuthenticateEditor((user?.value||'').trim().toLowerCase(), typedPassword))){
      if(error) error.textContent=window.__portfolioEditorAuthMessage;
      pass?.focus();
      return;
    }
    if(error) error.textContent='';
    showStudio();
  },true);

  loginClose?.addEventListener('click',function(event){
    event.preventDefault();
    event.stopImmediatePropagation();
    hideLogin();
  },true);

  backdrop.addEventListener('click',function(event){
    if(event.target!==backdrop) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    hideLogin();
  },true);

  studioClose?.addEventListener('click',function(event){
    event.preventDefault();
    event.stopImmediatePropagation();
    exitEditor();
  },true);

  relock?.addEventListener('click',function(event){
    event.preventDefault();
    event.stopImmediatePropagation();
    exitEditor();
  },true);

  setLockState(false);
})();
