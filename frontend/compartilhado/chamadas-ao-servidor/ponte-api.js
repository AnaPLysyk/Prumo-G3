window.__portfolioEditorAuthMessage = 'Senha inválida.';
window.__portfolioSessionRef = () => sessionStorage.getItem('portfolio_session_ref') || sessionStorage.getItem('portfolio_access_token');
window.__portfolioAuthHeaders = (ref = window.__portfolioSessionRef()) => {
  const http = ref?.match(/^http:([a-f0-9-]{36}):(\d+)$/i);
  return http ? {'X-Prumo-Session':'cookie','X-Prumo-Session-Id':http[1]} : ref ? {Authorization:'Bearer '+ref} : {};
};
window.__portfolioApiEndpoint = (path) => {
  const local = ['localhost','127.0.0.1','::1'].includes(window.location.hostname);
  const apiOrigin = local && window.location.port === '5173' ? 'http://127.0.0.1:3333' : '';
  // Rotas "/me/..." valem para o site aberto no editor (a conta pode ter vários).
  const endereco = new URLSearchParams(window.location.search).get('portfolio');
  if (endereco && path.startsWith('/me/')) path += `${path.includes('?') ? '&' : '?'}endereco=${encodeURIComponent(endereco)}`;
  return `${apiOrigin}/api/v1${path}`;
};
window.__portfolioAuthenticateEditor = async (email, password) => {
  try {
    const response = await fetch(window.__portfolioApiEndpoint('/auth/login'), {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: {'Content-Type':'application/json', ...(sessionStorage.getItem('portfolio_session_ref')?{'X-Prumo-Session':'cookie'}:{})},
      body: JSON.stringify({email, password})
    });
    const result = await response.json();
    window.__portfolioEditorAuthMessage = response.status === 503
      ? 'Editor indisponível neste ambiente.'
      : 'Senha inválida.';
    const ref = result.tokenType === 'Cookie' ? 'http:'+result.sessionId+':'+Date.parse(result.expiresAt) : result.accessToken;
    if(response.ok && typeof ref === 'string'){
      const http = /^http:[a-f0-9-]{36}:\d+$/i.test(ref);
      if(result.tokenType === 'Cookie' && !http) return false;
      sessionStorage.removeItem('portfolio_session_ref');
      sessionStorage.removeItem('portfolio_access_token');
      sessionStorage.setItem(http?'portfolio_session_ref':'portfolio_access_token', ref);
      sessionStorage.setItem('portfolio_user', JSON.stringify(result.usuario || {}));
      try { (window.__portfolioStorage || localStorage).setItem('prumo_sessao', JSON.stringify({...(http?{referencia:ref}:{token:ref}), usuario:JSON.stringify(result.usuario || {})})); } catch {}
      await window.__portfolioLoadFromServer(true);
      return true;
    }
    return false;
  } catch {
    window.__portfolioEditorAuthMessage = 'Editor indisponível neste ambiente.';
    return false;
  }
};
window.__portfolioApplyServerState = (state) => {
  const limparResiduais = () => {
    for(let index=(window.__portfolioStorage || localStorage).length-1;index>=0;index--){
      const key=(window.__portfolioStorage || localStorage).key(index);
      if(key && (key.startsWith('ana_portfolio_') || key.startsWith('ana-portfolio:'))) (window.__portfolioStorage || localStorage).removeItem(key);
    }
  };
  if(!state || typeof state!=='object'){
    // Servidor sem prototypeState = fallback fixo da Ana. Estado de página residual
    // pode ser de outra conta: limpa e recarrega para o fallback nunca ser sobrescrito.
    let tinhaPagina=false;
    try{tinhaPagina=(window.__portfolioStorage || localStorage).getItem('ana_portfolio_editor_v106')!==null}catch{}
    limparResiduais();
    if(tinhaPagina) location.reload();
    return;
  }
  limparResiduais();
  Object.entries(state).forEach(([key,value])=>{
    if(typeof value==='string' && (key.startsWith('ana_portfolio_') || key.startsWith('ana-portfolio:'))) (window.__portfolioStorage || localStorage).setItem(key,value);
  });
  const restore=()=>{
    try{window.__portfolioRestoreSavedPageV146?.()}catch{}
    try{window.__portfolioRenderModuleListV146?.()}catch{}
  };
  if(document.readyState==='complete') restore(); else addEventListener('load',restore,{once:true});
};
window.__portfolioLoadFromServer = async (authenticated=false) => {
  const sequencia=(window.__portfolioLoadSequence || 0) + 1;
  window.__portfolioLoadSequence=sequencia;
  const token=sessionStorage.getItem('portfolio_session_ref') || sessionStorage.getItem('portfolio_access_token');
  let address=new URLSearchParams(location.search).get('portfolio') || location.pathname.match(/^\/p\/([^/]+)/)?.[1] || '';
  if(!address){
    try{address=new URLSearchParams(window.parent.location.search).get('portfolio') || ''}catch{}
  }
  address=address || 'ana';
  const path=authenticated && token ? '/me/sites/rascunho' : `/sites/${address}`;
  // O protótipo carrega o conteúdo sozinho e o quadro React pede de novo ao abrir.
  // As duas leituras públicas compartilham a busca em voo: uma requisição, não duas.
  const emVoo=!authenticated && window.__portfolioBuscaPublica?.path===path ? window.__portfolioBuscaPublica.promessa : null;
  const busca=emVoo || fetch(window.__portfolioApiEndpoint(path),{
    ...(authenticated?{cache:'no-store'}:{}),
    headers:token&&authenticated?window.__portfolioAuthHeaders(token):{},
  }).then(async response=>{
    if(!response.ok) return null;
    return response.json();
  });
  if(!authenticated) window.__portfolioBuscaPublica={path,promessa:busca};
  const portfolio=await busca;
  // Busca encerrada sai do cache: a próxima leitura revalida com o ETag do servidor.
  if(!authenticated && window.__portfolioBuscaPublica?.promessa===busca) window.__portfolioBuscaPublica=null;
  if(!portfolio) return false;
  // Uma resposta antiga nunca pode substituir o perfil solicitado depois dela.
  if(sequencia!==window.__portfolioLoadSequence) return false;
  window.__portfolioCurrent=portfolio;
  window.__portfolioApplyServerState(portfolio.conteudo?.prototypeState);
  return true;
};
window.__portfolioPersistEditor = async () => {
  const token=sessionStorage.getItem('portfolio_session_ref') || sessionStorage.getItem('portfolio_access_token');
  if(!token) throw new Error('Sessão expirada. Entre novamente.');
  if(!window.__portfolioCurrent && !(await window.__portfolioLoadFromServer(true))) {
    throw new Error('Não foi possível carregar o portfólio.');
  }
  const prototypeState={};
  for(let index=0;index<(window.__portfolioStorage || localStorage).length;index++){
    const key=(window.__portfolioStorage || localStorage).key(index);
    if(key && (key.startsWith('ana_portfolio_') || key.startsWith('ana-portfolio:'))){
      prototypeState[key]=(window.__portfolioStorage || localStorage).getItem(key) || '';
    }
  }
  const atual=window.__portfolioCurrent;
  const response=await fetch(window.__portfolioApiEndpoint('/me/sites/rascunho'),{
    method:'PUT',headers:{'Content-Type':'application/json',...window.__portfolioAuthHeaders(token)},
    body:JSON.stringify({
      revisaoEsperada:atual.revisao,
      conteudo:{...atual.conteudo,prototypeState},
      publicado:true,
    }),
  });
  const result=await response.json();
  if(!response.ok) throw new Error(result.message || 'Não foi possível publicar as alterações.');
  window.__portfolioCurrent=result;
  window.parent.postMessage({tipo:'portfolio-publicado',portfolio:result},window.location.origin);
  return result;
};
window.__portfolioChangePassword = async (senhaAtual, senhaNova) => {
  const token=sessionStorage.getItem('portfolio_session_ref') || sessionStorage.getItem('portfolio_access_token');
  if(!token) return {ok:false,message:'Sessão expirada. Entre novamente.'};
  try{
    const response=await fetch(window.__portfolioApiEndpoint('/auth/password'),{
      method:'PUT',
      headers:{'Content-Type':'application/json',...window.__portfolioAuthHeaders(token)},
      body:JSON.stringify({senhaAtual,senhaNova}),
    });
    if(response.ok) return {ok:true};
    const result=await response.json().catch(()=>({}));
    return {ok:false,message:result.message || 'Não foi possível alterar a senha.'};
  }catch{
    return {ok:false,message:'Não foi possível acessar o servidor.'};
  }
};
window.__portfolioLogout = async () => {
  const token=sessionStorage.getItem('portfolio_session_ref') || sessionStorage.getItem('portfolio_access_token');
  try{
    if(token) await fetch(window.__portfolioApiEndpoint('/auth/logout'),{
      method:'POST',headers:window.__portfolioAuthHeaders(token),
    });
  }finally{
    sessionStorage.removeItem('portfolio_access_token');
    sessionStorage.removeItem('portfolio_session_ref');
    sessionStorage.removeItem('portfolio_user');
    try { (window.__portfolioStorage || localStorage).removeItem('prumo_sessao'); } catch {}
    window.__portfolioCurrent=null;
  }
};
// No editor, o React inicia a leitura autenticada assim que o iframe termina de
// carregar. Visitantes continuam usando apenas a leitura pública automática.
const modoDoPrototipo=new URLSearchParams(location.search).get('modo');
if(modoDoPrototipo!=='editor'&&modoDoPrototipo!=='ia'){
  window.__portfolioLoadFromServer(false).catch(()=>{});
}
window.__portfolioRegister = async (nome, email, password) => {
  try {
    const response = await fetch(window.__portfolioApiEndpoint('/auth/register'), {
      method:'POST', credentials:'same-origin', cache:'no-store',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify({nome,email,password})
    });
    const result=await response.json();
    window.__portfolioEditorAuthMessage=response.ok
      ? 'Portfólio criado. Entre com sua conta.'
      : (result.message || 'Não foi possível criar o portfólio.');
    return response.ok;
  }catch{
    window.__portfolioEditorAuthMessage='Editor indisponível neste ambiente.';
    return false;
  }
};
