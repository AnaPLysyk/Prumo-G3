/* ===== v153 — autenticação final: botão e Enter abrem o editor diretamente ===== */
(function(){
  const byId=id=>document.getElementById(id);
  let lock=byId('portfolioLock');
  let form=byId('editorLoginForm');
  let close=byId('editorLoginClose');
  const login=byId('editorLogin');
  const backdrop=byId('editorBackdrop');
  const studio=byId('editorStudio');
  const context=byId('aiContextPanel');
  const contextBackdrop=byId('aiContextBackdrop');
  if(!lock||!form||!login||!backdrop||!studio) return;

  /* Controles novos = nenhum listener antigo de autenticação sobrevive. */
  const freshLock=lock.cloneNode(true); lock.replaceWith(freshLock); lock=freshLock;
  const freshForm=form.cloneNode(true); form.replaceWith(freshForm); form=freshForm;
  if(close){const freshClose=close.cloneNode(true); close.replaceWith(freshClose); close=freshClose;}

  const user=byId('editorUser');
  const pass=byId('editorPassword');
  const error=byId('editorLoginError');
  const unlockButton=byId('editorUnlockButtonV82');
  const createButton=byId('editorCreateAccount');
  const nameField=byId('editorNameField');
  const nameInput=byId('editorName');
  let unlocked=false;

  function setLock(open){
    unlocked=!!open;
    lock.classList.toggle('is-unlocked',unlocked);
    lock.setAttribute('aria-pressed',unlocked?'true':'false');
    lock.setAttribute('aria-label',unlocked?'Edição desbloqueada':'Abrir acesso de edição');
    lock.title=unlocked?'Edição desbloqueada':'Acesso de edição';
  }

  function hideLogin(){
    login.hidden=true;
    login.setAttribute('hidden','');
    login.style.setProperty('display','none','important');
    backdrop.hidden=true;
    backdrop.setAttribute('hidden','');
    backdrop.style.setProperty('display','none','important');
    document.body.classList.remove('editor-login-open','editor-login-open-v140');
  }

  function showLogin(){
    studio.classList.remove('editor-access-v153');
    studio.hidden=true;
    studio.setAttribute('hidden','');
    studio.style.setProperty('display','none','important');
    if(context){context.hidden=true;context.style.setProperty('display','none','important');}
    if(contextBackdrop) contextBackdrop.hidden=true;
    backdrop.hidden=false; backdrop.removeAttribute('hidden'); backdrop.style.removeProperty('display');
    login.hidden=false; login.removeAttribute('hidden'); login.style.removeProperty('display');
    document.body.classList.remove('editor-studio-open','editor-context-open');
    document.body.classList.add('editor-login-open','editor-login-open-v140');
    if(error) error.textContent='';
    requestAnimationFrame(()=>user?.focus());
  }

  function showEditor(){
    hideLogin();
    if(context){context.hidden=true;context.setAttribute('hidden','');context.style.setProperty('display','none','important');}
    if(contextBackdrop) contextBackdrop.hidden=true;

    studio.hidden=false;
    studio.removeAttribute('hidden');
    studio.removeAttribute('inert');
    studio.setAttribute('aria-hidden','false');
    studio.classList.add('editor-access-v153');
    studio.style.setProperty('display','flex','important');
    studio.style.setProperty('visibility','visible','important');
    studio.style.setProperty('opacity','1','important');
    studio.style.setProperty('pointer-events','auto','important');

    document.body.classList.remove('editor-login-open','editor-login-open-v140','editor-context-open');
    document.body.classList.add('editor-studio-open');
    setLock(true);

    /* garante uma aba de conteúdo ativa e controles utilizáveis */
    const activeTab=studio.querySelector('.editor-studio-tabs-v85 button.is-active') || studio.querySelector('.editor-studio-tabs-v85 button');
    if(activeTab && !studio.querySelector('.editor-studio-tab.is-active')) activeTab.click();
    studio.querySelectorAll('input,select,textarea,button,label').forEach(el=>{
      el.style.setProperty('pointer-events','auto','important');
    });
    try{window.__portfolioRenderModuleListV144?.()}catch(_e){}
    requestAnimationFrame(()=>studio.querySelector('input:not([type="hidden"]),select,textarea,button')?.focus({preventScroll:true}));
  }

  async function validateAndOpen(event){
    event?.preventDefault?.();
    event?.stopPropagation?.();
    if(form.dataset.mode==='register'){
      const created=await window.__portfolioRegister(
        (nameInput?.value||'').trim(),
        (user?.value||'').trim().toLowerCase(),
        (pass?.value||'').trim()
      );
      if(error) error.textContent=window.__portfolioEditorAuthMessage;
      if(created){
        form.dataset.mode='login';
        if(nameField) nameField.hidden=true;
        if(unlockButton) unlockButton.textContent='Desbloquear';
        if(createButton) createButton.textContent='Criar meu portfólio';
      }
      return false;
    }
    const ok=await window.__portfolioAuthenticateEditor((user?.value||'').trim().toLowerCase(), (pass?.value||'').trim());
    if(!ok){
      if(error) error.textContent=window.__portfolioEditorAuthMessage;
      pass?.focus();
      return false;
    }
    if(error) error.textContent='';
    showEditor();
    return true;
  }

  lock.onclick=(e)=>{e.preventDefault();e.stopPropagation();unlocked?showEditor():showLogin()};
  form.onsubmit=validateAndOpen;
  unlockButton.onclick=validateAndOpen;
  createButton.onclick=()=>{
    const registering=form.dataset.mode!=='register';
    form.dataset.mode=registering?'register':'login';
    if(nameField) nameField.hidden=!registering;
    if(nameInput) nameInput.required=registering;
    unlockButton.textContent=registering?'Criar portfólio':'Desbloquear';
    createButton.textContent=registering?'Voltar ao login':'Criar meu portfólio';
    if(error) error.textContent='';
    (registering?nameInput:user)?.focus();
  };
  close && (close.onclick=(e)=>{e.preventDefault();hideLogin();setLock(false)});
  backdrop.onclick=(e)=>{if(e.target===backdrop){hideLogin();setLock(false)}};

  /* X inferior: sair/cancelar continua sendo responsabilidade do fluxo existente;
     aqui só garantimos que o estado visual do cadeado acompanhe o fechamento. */
  byId('editorRelockV82')?.addEventListener('click',()=>{window.__portfolioLogout?.();setTimeout(()=>setLock(false),0)});
  window.__portfolioRelockV153=()=>setLock(false);
  window.__portfolioRequireLoginV153=()=>{setLock(false);showLogin();};
  /* A tela inicial (frontend/plataforma/autenticacao/TelaInicial.tsx) já autenticou: abre o editor sem pedir senha de novo. */
  window.__portfolioAbrirEditor=showEditor;
  setLock(false);
})();
