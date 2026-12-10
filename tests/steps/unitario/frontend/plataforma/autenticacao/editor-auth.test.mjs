import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';

const frontendDir=fileURLToPath(new URL('../../../../../../frontend/',import.meta.url));
const collectModuleFiles=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?collectModuleFiles(`${dir}/${entry.name}`):[`${dir}/${entry.name}`]).filter(path=>path.endsWith('.js'));
const modulePaths=collectModuleFiles(frontendDir);
const moduleContents=modulePaths.map(path=>readFileSync(path,'utf8'));
const allJs=moduleContents.join('\n');

test('public prototype: IA manager, expanded flow editor and scripts compile',async()=>{
  const html=readFileSync(new URL('../../../../../../frontend/prototipo.html',import.meta.url),'utf8');
  const chat=readFileSync(new URL('../../../../../../frontend/sites-gerados/componentes/assistente-do-site/chat-conversacional.js',import.meta.url),'utf8');
  const gerenciadorIa=readFileSync(new URL('../../../../../../frontend/plataforma/assistente/gerenciador-ia.js',import.meta.url),'utf8');
  const ponteApi=readFileSync(new URL('../../../../../../frontend/compartilhado/chamadas-ao-servidor/ponte-api.js',import.meta.url),'utf8');
  const cssOrbitaSobre=readFileSync(new URL('../../../../../../frontend/sites-gerados/componentes/efeitos-visuais/orbita/orbita-do-sobre.css',import.meta.url),'utf8');
  const cssChatEditor=readFileSync(new URL('../../../../../../frontend/plataforma/assistente/chat-no-editor.css',import.meta.url),'utf8');
  const cssGerenciadorIa=readFileSync(new URL('../../../../../../frontend/plataforma/assistente/gerenciador-ia.css',import.meta.url),'utf8');
  const pageSource=[html,...moduleContents].join('\n');
  assert.match(html,/id=["']editorUser["'][^>]*type=["']email["']/);
  assert.match(cssOrbitaSobre,/\.editor-login \[hidden\]\s*\{display:none!important\}/);
  assert.match(html,/id=["']editorCreateAccount["']/);
  assert.match(ponteApi,/window\.__portfolioRegister\s*=/);
  assert.match(ponteApi,/window\.__portfolioPersistEditor\s*=/);
  assert.match(ponteApi,/window\.__portfolioChangePassword\s*=/);

  assert.match(html,/<button data-editor-tab=["']ai["'][^>]*>\s*<span>03<\/span> Assistente/s);
  assert.doesNotMatch(pageSource,/data-editor-tab=["']assistant["']/);
  assert.match(html,/id=["']assistantManagerV163["']/);
  assert.match(cssGerenciadorIa,/\.ai-flow-overlay-v163\{[^}]*z-index:13100;/);
  assert.match(cssChatEditor,/\.editor-confirm-backdrop-v146\{[^}]*z-index:13190;/);
  assert.match(cssChatEditor,/\.editor-confirm-v146\{[^}]*z-index:13200;/);
  assert.match(gerenciadorIa,/while \(flow\.blocks\.some\(block => Math\.abs\(block\.x - x\) < 190 && Math\.abs\(block\.y - y\) < 100\)\)/);
  assert.match(gerenciadorIa,/document\.querySelectorAll\('\.ai-flow-palette-v163 \[data-block-type\]'\)\.forEach\(button => \{/);
  assert.match(html,/id=["']aiEnabledV163["'][^>]*role=["']switch["']/);
  assert.match(html,/id=["']aiFlowSearchV163["'][^>]*type=["']search["']/);
  assert.match(html,/id=["']aiNewFlowV163["']/);
  assert.match(html,/id=["']aiFlowListV163["']/);
  assert.doesNotMatch(pageSource,/data-assistant-area(?:-button)?=/);
  assert.doesNotMatch(pageSource,/assistantNameV158|assistantBlockKnowledgeV158|assistantFlowCanvasV158/);

  const palette=html.match(/<aside class="ai-flow-palette-v163"[\s\S]*?<\/aside>/)?.[0]||'';
  assert.deepEqual([...palette.matchAll(/data-block-type=["']([^"']+)["']/g)].map(match=>match[1]),['pergunta','resposta','condicao','ligacao']);
  for(const id of ['aiFlowOverlayV163','aiFlowCanvasV163','aiFlowBoardV163','aiFlowLinesV163','aiBlockTitleV163','aiBlockQuestionsV163','aiBlockContentV163','aiBlockMinMatchV163','aiBlockTargetFlowV163','aiBlockNextSimV163','aiBlockNextNaoV163','aiFlowTestPanelV163','aiTestResultScoreV163','aiRunTestsV163']) {
    assert.match(html,new RegExp(`id=["']${id}["']`));
  }
  assert.match(gerenciadorIa,/const blockTypes = \['pergunta', 'resposta', 'condicao', 'ligacao'\]/);
  assert.doesNotMatch(pageSource,/assistantBlockPaletteV158|recentContextId|answerFor|__anaDefaultContexts/);

  assert.match(gerenciadorIa,/apiRequest\('\/me\/assistant', \{method:'PUT', body:assistantPayload\(\)\}\)/);
  assert.match(gerenciadorIa,/revisaoEsperada: revision/);
  assert.match(gerenciadorIa,/identidade: draft\.identity/);
  assert.match(gerenciadorIa,/conhecimentos: draft\.contexts/);
  assert.match(gerenciadorIa,/testes: draft\.testCases/);
  assert.match(gerenciadorIa,/enabled: draft\.enabled/);
  assert.match(gerenciadorIa,/usePortfolioKnowledge: draft\.usePortfolioKnowledge/);
  assert.match(gerenciadorIa,/apiRequest\('\/me\/assistant\/publish'/);
  assert.match(gerenciadorIa,/apiRequest\('\/me\/assistant\/lab\/message'/);
  assert.match(gerenciadorIa,/apiRequest\('\/me\/assistant\/lab\/tests'/);
  assert.match(gerenciadorIa,/await saveDraftNow\('Rascunho salvo automaticamente para o teste\.'\);/);
  assert.match(gerenciadorIa,/recentBlockId:testRecent\.blockId/);
  assert.match(gerenciadorIa,/flowId:testRecent\.flowId/);
  assert.match(gerenciadorIa,/Number\.isFinite\(result\.matchScore\) \? `\$\{result\.matchScore\}%` : 'Sem pontuação'/);
  assert.match(gerenciadorIa,/if \(result\?\.conteudo\) window\.__portfolioCurrent = result;/);
  assert.match(gerenciadorIa,/contém um ciclo de conexões/);
  assert.match(gerenciadorIa,/não pode se conectar a si mesmo/);
  assert.match(gerenciadorIa,/aponta para um fluxo inexistente/);
  assert.match(gerenciadorIa,/precisa das conexões Sim e Não/);
  assert.match(gerenciadorIa,/questions:\[\], minMatch:70/);
  assert.match(html,/<script src=["']\/sites-gerados\/componentes\/assistente-do-site\/chat-conversacional\.js["']><\/script>/);

  assert.match(chat,/\/sites\/\$\{encodeURIComponent\(portfolioAddress\(\)\)\}\/assistant\/messages/);
  assert.match(chat,/event\.target\.id !== 'chatForm'/);
  assert.match(chat,/event\.target\.closest\?\.\('#agentButton,#agentHint'\)/);
  assert.match(chat,/recentBlockId: recent\.blockId/);
  assert.match(chat,/const historyKey = `ana-portfolio-brain-history-v1:\$\{encodeURIComponent\(portfolioAddress\(\)\)\}`;/);
  const addressSource=chat.match(/  function portfolioAddress\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(addressSource,'resolução do portfólio deve continuar no chat');
  const resolveAddress=(window)=>new Function('window',`return (${addressSource})();`)(window);
  assert.equal(resolveAddress({location:{search:'?portfolio=proprio',pathname:'/p/rota'},parent:{location:{search:'?portfolio=host'}}}),'proprio');
  assert.equal(resolveAddress({location:{search:'',pathname:'/prototipo.html'},parent:{location:{search:'?portfolio=portfolio-do-host'}}}),'portfolio-do-host');
  assert.equal(resolveAddress({location:{search:'',pathname:'/prototipo.html'},parent:{location:{search:''}}}),'ana');
  const loaderSource=ponteApi.match(/window\.__portfolioLoadFromServer = async \(authenticated=false\) => \{[\s\S]*?\n\};/)?.[0];
  assert.ok(loaderSource,'carregamento público deve continuar no protótipo');
  const requests=[];
  const loaderWindow={parent:{location:{search:'?portfolio=portfolio-do-host'}},__portfolioApiEndpoint:path=>path,__portfolioApplyServerState:()=>{}};
  const load=new Function('window','location','sessionStorage','fetch',`${loaderSource};return window.__portfolioLoadFromServer;`)(
    loaderWindow,
    {search:'',pathname:'/prototipo.html'},
    {getItem:()=>null},
    async path=>{requests.push(path);return{ok:true,json:async()=>({conteudo:{prototypeState:{}}})};},
  );
  await load(false);
  assert.deepEqual(requests,['/sites/portfolio-do-host']);
  assert.doesNotMatch(chat,/flowId:\s*recent\.flowId|recent\.flowId/);
  assert.match(chat,/assistant\?\.enabled === false/);
  assert.match(chat,/config\.identity\?\.visible === false/);
  assert.match(chat,/O assistente está temporariamente indisponível\./);
  assert.doesNotMatch(chat,/__anaRuntimeContexts|answerFromContexts|answerFor|__anaDefaultContexts|recentContextId|Quem é a Ana|assistente da Ana/i);
  new Script(chat);

  assert.doesNotMatch(pageSource,/const (?:LOGIN|PASSWORD)(?:_V141)?\s*=\s*['"]/);
  assert.doesNotMatch(pageSource,/dev123|ADMIN_PASSWORD|PORTFOLIO_EDITOR_PASSWORD/);
  assert.equal([...allJs.matchAll(/await window\.__portfolioAuthenticateEditor\(/g)].length,5);
  assert.doesNotMatch(pageSource,/github\.com\/anaplysyk\/(?:smart-automacao|trust|gbds|cid|intelligence)\b/i);
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(/\bsrc=|type=["'](?:module|application\/json|application\/ld\+json)["']/i.test(match[1]))continue;
    new Script(match[2]);
  }
  for(const source of moduleContents){
    new Script(source);
  }
});

test('public chat localizes its interface with the page language',()=>{
  const chat=readFileSync(new URL('../../../../../../frontend/sites-gerados/componentes/assistente-do-site/chat-conversacional.js',import.meta.url),'utf8');
  const localizationSource=chat.match(/  const chatCopy = \{[\s\S]*?\n  function chatText\(\) \{[\s\S]*?\n  \}/)?.[0];
  const applySource=chat.match(/  function applyChatLanguage\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(localizationSource,'dicionário do chat deve continuar disponível');
  assert.ok(applySource,'aplicação de idioma do chat deve continuar disponível');
  assert.match(chat,/new MutationObserver\(\(\) => \{[\s\S]*?attributeFilter: \['lang'\]\}\)/);

  const makeElement=()=>({textContent:'',attributes:{},setAttribute(name,value){this.attributes[name]=value}});
  const elements={
    '#agentButton':makeElement(),
    '#chatClose':makeElement(),
    'button[type="submit"]':makeElement(),
    '.chat-head strong':makeElement(),
    '.chat-head span':makeElement(),
    '.brain-idle strong':makeElement(),
    '#agentHint':makeElement(),
  };
  const input={...makeElement(),placeholder:''};
  const messages={querySelector:()=>null};
  const welcomeNode={...makeElement(),isConnected:true};
  const document={documentElement:{lang:'en'}};
  const chatText=new Function('document',`${localizationSource};return chatText;`)(document);
  let saved=0;
  const apply=new Function('$','$$','chat','form','input','messages','welcomeNode','publishedIdentity','saveHistory','chatText',`${applySource};applyChatLanguage();`);
  const run=()=>apply(
    selector=>elements[selector]||null,
    ()=>[],
    makeElement(),
    {},
    input,
    messages,
    welcomeNode,
    ()=>({}),
    ()=>{saved+=1},
    chatText,
  );

  run();
  assert.equal(elements['#agentButton'].attributes['aria-label'],'Open virtual assistant');
  assert.equal(input.placeholder,'Type your question...');
  assert.equal(elements['button[type="submit"]'].attributes['aria-label'],'Send');
  assert.equal(elements['.chat-head strong'].textContent,'Virtual assistant');
  assert.equal(welcomeNode.textContent,'Hi! I am this portfolio’s virtual assistant. How can I help?');

  document.documentElement.lang='pt-BR';
  run();
  assert.equal(elements['#agentButton'].attributes['aria-label'],'Abrir assistente virtual');
  assert.equal(input.placeholder,'Escreva sua pergunta...');
  assert.equal(elements['button[type="submit"]'].attributes['aria-label'],'Enviar');
  assert.equal(elements['.chat-head strong'].textContent,'Assistente virtual');
  assert.equal(welcomeNode.textContent,'Olá! Sou o assistente virtual deste portfólio. Como posso ajudar?');
  assert.equal(saved,2);
});

test('flow validation rejects cycles created by links between flows',()=>{
  const html=readFileSync(new URL('../../../../../../frontend/prototipo.html',import.meta.url),'utf8');
  const gerenciadorIa=readFileSync(new URL('../../../../../../frontend/plataforma/assistente/gerenciador-ia.js',import.meta.url),'utf8');
  const source=gerenciadorIa.match(/  function validateFlows\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(source,'validação de fluxos deve continuar no protótipo');
  const validate=(draft)=>new Function('draft','blockTypes','blockLabels',`return (${source});`)(
    draft,
    ['pergunta','resposta','condicao','ligacao'],
    {pergunta:'Pergunta',resposta:'Resposta',condicao:'Condição',ligacao:'Ligação'},
  )();
  const block=(id,type,extra={})=>({id,type,title:id,content:'',questions:[],minMatch:70,x:0,y:0,...extra});
  const flow=(id,blocks,connections=[])=>({id,name:id,enabled:true,blocks,connections});
  const cyclic={
    flows:[
      flow('a',[block('a-pergunta','pergunta'),block('a-ligacao','ligacao',{targetFlowId:'b'})],[{id:'a-conexao',from:'a-pergunta',to:'a-ligacao'}]),
      flow('b',[block('b-pergunta','pergunta'),block('b-ligacao','ligacao',{targetFlowId:'a'})],[{id:'b-conexao',from:'b-pergunta',to:'b-ligacao'}]),
    ],
  };
  assert.ok(validate(cyclic).includes('O conjunto de fluxos contém um ciclo de conexões ou ligações.'));

  const acyclic={
    flows:[
      flow('a',[block('a-pergunta','pergunta'),block('a-resposta','resposta')],[{id:'a-conexao',from:'a-pergunta',to:'a-resposta'}]),
      flow('b',[block('b-pergunta','pergunta'),block('b-ligacao','ligacao',{targetFlowId:'a'})],[{id:'b-conexao',from:'b-pergunta',to:'b-ligacao'}]),
    ],
  };
  assert.deepEqual(validate(acyclic),[]);
});
