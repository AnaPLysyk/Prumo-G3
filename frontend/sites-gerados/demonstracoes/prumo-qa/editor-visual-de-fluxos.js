'use strict';
/** Editor visual Drawflow do agendamento. Só o grafo estrito de nós/conexões chega ao backend. */
Object.assign(window.PrumoAgenda, (() => {
  const { ico } = window.PrumoAgenda;
  const TIPOS = {inicio:'Início',agente:'Agente',teste:'Teste',condicao:'Condição',integracao:'Integração',aprovacao:'Aprovação',notificacao:'Registro',fim:'Fim'};
  const ICONE_DO_TIPO = {inicio:'play',agente:'bot',teste:'layers',condicao:'branch',integracao:'link',aprovacao:'shield',notificacao:'bell',fim:'flag'};
  const ACL = {agente:'Consulta local pelo especialista selecionado. Use {{anterior}}, {{anterior.status}} ou {{anterior.motivo}} na instrução para citar o resultado da etapa anterior.',teste:'Executa somente capability autorizada do projeto.',condicao:'Segue o ramo Sim quando a etapa anterior passou; caso contrário, Não.',integracao:'Conector externo: execução bloqueada enquanto não houver adaptador autorizado.',aprovacao:'Etapa humana: bloqueada até existir um executor de aprovação.',notificacao:'Registro no histórico local. Só comenta no ticket Jira do agendamento se a opção de publicação estiver habilitada em "Configurar e agendar".'};
  const TOM_DO_STATUS = {PASS:'ok',FAIL:'falha',BLOCKED:'aviso',INFO:'info',NOT_RUN:'neutro'};
  /** A trilha da última execução chega como texto "titulo: status — motivo" por linha (mesmo formato do histórico); casa pelo nome da etapa. */
  function parseUltimaExecucao(texto){
    const mapa=new Map();
    if(!texto)return mapa;
    for(const linha of String(texto).split('\n')){
      const m=linha.match(/^(.*): (PASS|FAIL|BLOCKED|INFO|NOT_RUN)(?: — (.*))?$/);
      if(m)mapa.set(m[1],{status:m[2],motivo:m[3]||''});
    }
    return mapa;
  }
  const el=(tag,classe,txt)=>{const n=document.createElement(tag);if(classe)n.className=classe;if(txt!==undefined)n.textContent=txt;return n;};
  const bt=(txt,fn,classe='pv-acao')=>{const n=el('button',classe,txt);n.type='button';n.addEventListener('click',fn);return n;};
  const opt=(v,txt)=>{const n=el('option',null,txt);n.value=v;return n;};
  const campo=(txt,control)=>{const l=el('label','pv-campo');l.append(el('span',null,txt),control);return l;};
  const copia=g=>JSON.parse(JSON.stringify(g));
  const seguro=v=>String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Origem e passo são apenas a malha do grafo em coordenadas de conteúdo: quem decide o que fica visível é a área livre
  // medida abaixo (bandaLivre/encaixar), porque biblioteca, inspetor, drawer e assistente flutuam por cima da lona.
  const X_FORA_DA_BIBLIOTECA = 260;
  const PASSO_DA_ETAPA = 285, ALTURA_DA_LINHA = 185, FOLGA_DA_BANDA = 14;
  const inicial=()=>({versao:1,nos:[{id:'inicio',tipo:'inicio',titulo:'Início',x:X_FORA_DA_BIBLIOTECA,y:180},{id:'fim',tipo:'fim',titulo:'Fim',x:X_FORA_DA_BIBLIOTECA+PASSO_DA_ETAPA,y:180}],conexoes:[{de:'inicio',para:'fim',saida:'proximo'}]});
  function dosAgentes(ids,instrucao){
    const g=inicial(),lista=ids.slice(0,6);if(!lista.length)return g;
    const fim=g.nos[1];
    g.nos=[g.nos[0],...lista.map((id,i)=>({id:'etapa-'+(i+1),tipo:'agente',titulo:id,agente:id,instrucao:instrucao||'',x:X_FORA_DA_BIBLIOTECA+PASSO_DA_ETAPA+i*PASSO_DA_ETAPA,y:180})),{...fim,x:X_FORA_DA_BIBLIOTECA+PASSO_DA_ETAPA+lista.length*PASSO_DA_ETAPA}];
    const seq=g.nos.map(n=>n.id);g.conexoes=seq.slice(1).map((para,i)=>({de:seq[i],para,saida:'proximo'}));return g;
  }
  function criarEditorVisual(grafoInicial,agentes=[],instrucao='',ultimaExecucaoTexto=''){
    let grafo=copia(grafoInicial||dosAgentes(agentes,instrucao));
    let editor=null, selecionado=null, catalogo=[],capacidades=[],mudo=false;
    let ultimaExecucao=parseUltimaExecucao(ultimaExecucaoTexto);
    let ids=new Map(),retorno=new Map();
    const raiz=el('section','pv-editor');raiz.id='rotina-canvas-fluxo';raiz.setAttribute('aria-label','Construtor visual do fluxo');
    const icone=(nome,tam)=>ico?ico(nome,tam):el('span');
    const btIcone=(txt,icnome,fn,classe='pv-acao pv-icone')=>{const n=el('button',classe);n.type='button';n.title=txt;n.setAttribute('aria-label',txt);n.append(icone(icnome,16));n.addEventListener('click',fn);return n;};
    const topo=el('div','pv-topo pv-vidro');
    const botaoOrganizar=btIcone('Organizar etapas','grid',()=>{organizar();renderizar();});
    const menos=btIcone('Diminuir zoom','minus',()=>editor?.zoom_out());
    const mais=btIcone('Aumentar zoom','plus',()=>editor?.zoom_in());
    const fit=btIcone('Restaurar visualização','expand',()=>encaixar(true));
    const biblioteca=el('aside','pv-biblioteca pv-vidro');biblioteca.id='pv-biblioteca';biblioteca.setAttribute('aria-label','Biblioteca de etapas e modelos');
    const alternar=btIcone('Ocultar biblioteca','chevronLeft',()=>{
      recolherBiblioteca(!raiz.classList.contains('pv-biblioteca-fechada'));
      encaixar(true);
    });
    alternar.id='pv-alternar-biblioteca';alternar.setAttribute('aria-expanded','true');alternar.setAttribute('aria-controls','pv-biblioteca-conteudo');
    const bibliotecaConteudo=el('div','pv-biblioteca-conteudo');bibliotecaConteudo.id='pv-biblioteca-conteudo';
    const nomeBiblioteca=el('div','pv-biblioteca-titulo','BIBLIOTECA');
    const abasBiblioteca=el('div','pv-biblioteca-abas');
    const abaBlocos=bt('Etapas',()=>mudarAba('blocos'),'pv-aba');
    const abaModelos=bt('Fluxos prontos',()=>mudarAba('modelos'),'pv-aba');
    abaBlocos.id='pv-aba-etapas';abaModelos.id='pv-aba-modelos';
    abasBiblioteca.append(abaBlocos,abaModelos);
    const busca=el('input','pv-busca');busca.id='pv-busca-biblioteca';busca.placeholder='Buscar etapa ou fluxo';busca.type='search';busca.setAttribute('aria-label','Buscar na biblioteca');
    const lista=el('div','pv-biblioteca-lista');lista.id='pv-lista-biblioteca';
    const abertos=new Set(['Orquestração']);
    bibliotecaConteudo.append(nomeBiblioteca,abasBiblioteca,busca,lista);
    biblioteca.append(bibliotecaConteudo);
    let abaAtual='blocos';
    const detalhes={
      agente:'Escolha um especialista e descreva a tarefa',
      teste:'Execute uma capability configurada no projeto',
      condicao:'Crie caminhos Sim e Não conforme o resultado',
      integracao:'Conectores externos: execução ainda bloqueada',
      aprovacao:'Aguarde validação humana (não executável)',
      notificacao:'Registra no histórico; pode comentar no ticket Jira se habilitado'
    };
    function mudarAba(nova){
      abaAtual=nova;
      abaBlocos.setAttribute('aria-pressed',String(nova==='blocos'));
      abaModelos.setAttribute('aria-pressed',String(nova==='modelos'));
      busca.value='';renderizarBiblioteca();
    }
    function tileEtapa(id){
      const b=el('button','pv-item-biblioteca');b.type='button';
      b.dataset.adicionar=id;b.draggable=true;b.title=detalhes[id];
      b.setAttribute('aria-label',TIPOS[id]+'. '+detalhes[id]);
      b.append(el('span','pv-item-icone'),el('span','pv-item-texto',TIPOS[id]));
      b.querySelector('.pv-item-icone').append(icone(ICONE_DO_TIPO[id],20));
      b.addEventListener('click',()=>adicionar(id));
      b.addEventListener('dragstart',ev=>{ev.dataTransfer.effectAllowed='copy';ev.dataTransfer.setData('text/pv-tipo-etapa',id);});
      return b;
    }
    function tileModelo(m){
      const b=el('button','pv-item-biblioteca');b.type='button';
      b.dataset.modelo=m.id;b.title=m.descricao||'Fluxo pronto editável';
      b.setAttribute('aria-label',m.nome+'. '+(m.descricao||'Fluxo pronto'));
      b.append(el('span','pv-item-icone'),el('span','pv-item-texto',m.nome));
      b.querySelector('.pv-item-icone').append(icone('sparkle',20));
      b.addEventListener('click',()=>raiz.dispatchEvent(new CustomEvent('pv-modelo-selecionado',{bubbles:true,detail:{id:m.id}})));
      return b;
    }
    function renderizarBiblioteca(){
      const q=busca.value.trim().toLocaleLowerCase('pt-BR');lista.replaceChildren();
      const modelos=Array.isArray(window.PrumoAgenda.MODELOS_DE_FLUXO)?window.PrumoAgenda.MODELOS_DE_FLUXO:[];
      if(q){
        // Busca mistura etapas e fluxos prontos num grid só, a aba vira só um jeito de navegar sem buscar.
        const grade=el('div','pv-grade-biblioteca');
        for(const id of Object.keys(TIPOS)){
          if(id==='inicio'||id==='fim')continue;
          if((TIPOS[id]+' '+detalhes[id]).toLocaleLowerCase('pt-BR').includes(q))grade.append(tileEtapa(id));
        }
        for(const m of modelos){
          if(m.id!=='personalizado'&&(m.nome+' '+(m.descricao||'')).toLocaleLowerCase('pt-BR').includes(q))grade.append(tileModelo(m));
        }
        lista.append(grade);
      }else if(abaAtual==='modelos'){
        const grade=el('div','pv-grade-biblioteca');
        for(const m of modelos)if(m.id!=='personalizado')grade.append(tileModelo(m));
        lista.append(grade);
      }else{
        const grupos=[['Orquestração',['agente','condicao']],['Testes e qualidade',['teste','notificacao']],['Integrações e controle',['integracao','aprovacao']]];
        for(const [grupo,tipos] of grupos){
          const bloco=el('details','pv-grupo-biblioteca');bloco.open=abertos.has(grupo);
          bloco.addEventListener('toggle',()=>{bloco.open?abertos.add(grupo):abertos.delete(grupo);});
          const sumario=el('summary',null,grupo);bloco.append(sumario);
          const grade=el('div','pv-grade-biblioteca');
          for(const id of tipos)grade.append(tileEtapa(id));
          bloco.append(grade);lista.append(bloco);
        }
      }
      if(!lista.querySelector('.pv-item-biblioteca'))lista.append(el('p','pv-sub','Nenhum resultado encontrado.'));
    }
    busca.addEventListener('input',renderizarBiblioteca);
    mudarAba('blocos');
    topo.append(alternar,botaoOrganizar,menos,mais,fit);
    const dica=el('p','pv-ajuda visually-hidden','Arraste um bloco da biblioteca até o campo, ou escolha um destino no painel. Shift + setas move a etapa selecionada.');
    const janela=el('div','pv-janela');
    const superficie=el('div','pv-drawflow');superficie.id='rotina-lona';superficie.setAttribute('role','region');superficie.setAttribute('aria-label','Fluxo visual com etapas conectáveis');
    janela.append(superficie);
    const ins=el('aside','pv-inspetor pv-vidro');ins.setAttribute('aria-label','Configuração da etapa selecionada');
    const resumo=el('p','pv-estado visually-hidden');resumo.id='rotina-fluxo-status';resumo.setAttribute('role','status');resumo.setAttribute('aria-live','polite');
    raiz.append(biblioteca,topo,janela,ins,dica,resumo);
    const mostrarEstado=t=>{resumo.textContent=t||'Selecione uma etapa para configurar o que ela executa.';};
    /** Bloco visível: biblioteca recolhida, inspetor com display:none e drawer com [hidden] saem da conta por si. */
    function caixaViva(e){
      if(!e||e.closest('[hidden]'))return null;
      const r=e.getBoundingClientRect();
      return r.width>1&&r.height>1?r:null;
    }
    /**
     * Área útil da lona = o que sobra depois de descontar cada painel flutuante pelo lado em que ele encosta. Mede na hora:
     * a largura do drawer é arrastável (340–900px), a biblioteca some e a janela também muda — nenhuma coordenada fixa
     * resolveria a disputa de espaço, é ela que deixa o bloco Início sob a biblioteca e o Fim fora da tela.
     */
    function bandaLivre(){
      const c=superficie.getBoundingClientRect();
      let esq=c.left,dir=c.right,cima=c.top,baixo=c.bottom;
      const fechada=raiz.classList.contains('pv-biblioteca-fechada');
      const rets=[caixaViva(fechada?null:biblioteca),caixaViva(ins),caixaViva(document.querySelector('#agenda-editor-agentes .pv-drawer')),
        caixaViva(topo),caixaViva(document.querySelector('#pv-configurar-abrir')),caixaViva(document.querySelector('.v36f-botao'))].filter(Boolean);
      for(const r of rets){
        if(r.width>=r.height){ if(r.top-c.top<c.bottom-r.bottom) cima=Math.max(cima,r.bottom); else baixo=Math.min(baixo,r.top); }
        else { if(r.left-c.left<c.right-r.right) esq=Math.max(esq,r.right); else dir=Math.min(dir,r.left); }
      }
      const w=dir-esq,h=baixo-cima;
      if(w<120||h<120)return {x:c.left,y:c.top,w:c.width,h:c.height};
      return {x:esq+FOLGA_DA_BANDA,y:cima+FOLGA_DA_BANDA,w:w-2*FOLGA_DA_BANDA,h:h-2*FOLGA_DA_BANDA};
    }
    function medidaDoBloco(){
      const n=superficie.querySelector('.drawflow-node');
      return {w:n?n.offsetWidth:228,h:n?n.offsetHeight:74};
    }
    /** Caixa do grafo inteiro em coordenadas de conteúdo (sem o translate/zoom da lona). */
    function caixaDoGrafo(){
      const c=superficie.getBoundingClientRect(),z=editor.zoom||1;
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(const n of superficie.querySelectorAll('.drawflow-node')){
        const r=n.getBoundingClientRect();
        x0=Math.min(x0,(r.left-c.left-editor.canvas_x)/z);y0=Math.min(y0,(r.top-c.top-editor.canvas_y)/z);
        x1=Math.max(x1,(r.right-c.left-editor.canvas_x)/z);y1=Math.max(y1,(r.bottom-c.top-editor.canvas_y)/z);
      }
      return Number.isFinite(x0)?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null;
    }
    /**
     * Encaixa o grafo na área livre. Não mexe em nada quando todos os blocos já estão dentro dela — senão a cada
     * clique a visão fugiria das mãos de quem acabou de arrastar ou aproximar. `forcar` é o botão da barra.
     */
    let malhaRefeita=false;
    function encaixar(forcar){
      if(!editor||!raiz.isConnected)return;
      const els=[...superficie.querySelectorAll('.drawflow-node')];if(!els.length)return;
      const b=bandaLivre(),c=superficie.getBoundingClientRect();
      const dentro=(r)=>r.left>=b.x-1&&r.right<=b.x+b.w+1&&r.top>=b.y-1&&r.bottom<=b.y+b.h+1;
      if(!forcar&&editor.zoom<=1&&els.every(n=>dentro(n.getBoundingClientRect())))return;
      const g=caixaDoGrafo();if(!g)return;
      const precisa=Math.min(1,b.w/Math.max(1,g.w),b.h/Math.max(1,g.h));
      // Rotina antiga em linha única (coordenadas gravadas antes desta correção) não cabe nem afastada ao máximo:
      // refazer a malha em colunas é o que devolve os blocos para a tela. O flag única por chamada evita o laço.
      if(precisa<editor.zoom_min&&!mudo&&!malhaRefeita){malhaRefeita=true;organizar();renderizar();malhaRefeita=false;return;}
      const zoom=Math.max(editor.zoom_min,precisa);
      editor.zoom=zoom;editor.zoom_last_value=zoom;
      editor.canvas_x=Math.round(b.x+b.w/2-c.left-(g.x+g.w/2)*zoom);
      editor.canvas_y=Math.round(b.y+b.h/2-c.top-(g.y+g.h/2)*zoom);
      editor.precanvas.style.transform='translate('+editor.canvas_x+'px, '+editor.canvas_y+'px) scale('+zoom+')';
    }
    /** Quantas colunas a área livre pede: escolhe a forma que exige menos zoom, porque bloco e passo têm tamanho próprio. */
    function colunasPara(niveis,b){
      const {w,h}=medidaDoBloco();
      let melhor=1,nota=-Infinity;
      for(let c=1;c<=niveis;c++){
        const linhas=Math.ceil(niveis/c);
        const z=Math.min(b.w/Math.max(1,(c-1)*PASSO_DA_ETAPA+w),b.h/Math.max(1,(linhas-1)*ALTURA_DA_LINHA+h),1);
        if(z>nota+0.02){nota=z;melhor=c;}
      }
      return melhor;
    }
    /** A área livre convertida para coordenadas de conteúdo: é nela que um bloco arrastado ou movido pelo teclado para. */
    function areaEmConteudo(){
      const b=bandaLivre(),c=superficie.getBoundingClientRect(),z=editor?.zoom||1;
      return {x:b.x-c.left-(editor?.canvas_x||0),y:b.y-c.top-(editor?.canvas_y||0),w:b.w,h:b.h,scale:z};
    }
    function manterNaArea(n){
      const a=areaEmConteudo(),m=medidaDoBloco(),z=a.scale||1;
      const x0=a.x/z,y0=a.y/z,x1=(a.x+a.w)/z,y1=(a.y+a.h)/z;
      const mx=Math.max(x0,x1-m.w),my=Math.max(y0,y1-m.h);
      n.x=Math.round(Math.min(Math.max(n.x,x0),mx));n.y=Math.round(Math.min(Math.max(n.y,y0),my));
    }
    function aplicarPosicao(n,num){
      const node=superficie.querySelector('#node-'+num);if(!node)return;
      const atual=editor.getNodeFromId(num);if(atual){atual.pos_x=n.x;atual.pos_y=n.y;}
      node.style.left=n.x+'px';node.style.top=n.y+'px';
      editor.updateConnectionNodes('node-'+num);
    }
    let bibliotecaAntesDoPainel=null;
    function recolherBiblioteca(fechar){
      raiz.classList.toggle('pv-biblioteca-fechada',fechar);
      alternar.title=alternar.ariaLabel=fechar?'Mostrar biblioteca':'Ocultar biblioteca';
      alternar.replaceChildren(icone(fechar?'chevronRight':'chevronLeft',16));
      alternar.setAttribute('aria-expanded',String(!fechar));
    }
    /**
     * Aberto o painel de agendamento, o drawer (até 900px) e o inspetor não deixam faixa para um bloco: a biblioteca sai
     * da frente e volta ao estado em que a pessoa a deixou. Só aqui — enquanto se configura um bloco a biblioteca é o
     * caminho para a etapa seguinte, e recolhê-la nesse momento tiraria da pessoa o botão de adicionar.
     */
    function configurandoPainel(aberto){
      if(aberto){if(bibliotecaAntesDoPainel===null)bibliotecaAntesDoPainel=!raiz.classList.contains('pv-biblioteca-fechada');recolherBiblioteca(true);}
      else if(bibliotecaAntesDoPainel!==null){recolherBiblioteca(!bibliotecaAntesDoPainel);bibliotecaAntesDoPainel=null;}
      encaixar(true);
    }
    function idNovo(){let i=1;while(grafo.nos.some(n=>n.id==='etapa-'+i))i++;return 'etapa-'+i;}
    const deNum=num=>retorno.get(String(num));
    const nodeHTML=n=>{
      const ue=ultimaExecucao.get(n.titulo);
      const resultado=ue?'<span class="pv-no-resultado" data-tom="'+(TOM_DO_STATUS[ue.status]||'neutro')+'" title="'+seguro('Última execução: '+ue.status+(ue.motivo?' — '+ue.motivo:''))+'"></span>':'';
      return '<div class="pv-conteudo">'+resultado+'<span class="pv-no-icone" data-icone="'+n.tipo+'"></span><div class="pv-no-texto"><small>'+seguro(TIPOS[n.tipo])+'</small><strong>'+seguro(n.titulo)+'</strong><span>'+seguro(n.tipo==='agente'?n.agente||'Escolha um agente':n.tipo==='teste'?n.capability||'Escolha um teste':'')+'</span></div></div>';
    };
    function injetarIconesDosNos(){
      superficie.querySelectorAll('.pv-no-icone').forEach(chip=>{
        if(chip.childNodes.length)return;
        chip.append(icone(ICONE_DO_TIPO[chip.dataset.icone],16));
      });
    }
    function registrarAcessibilidade(n,id){
      const node=superficie.querySelector('#node-'+id);if(!node)return;
      node.tabIndex=0;node.setAttribute('role','button');node.setAttribute('aria-label',n.titulo+'. '+TIPOS[n.tipo]+'. Enter para configurar, Shift mais setas para mover.');
      node.dataset.fluxoId=n.id;
      node.addEventListener('keydown',ev=>{
        if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();selecionado=n.id;painel();return;}
        if(!ev.shiftKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key))return;
        ev.preventDefault();
        n.x+=ev.key==='ArrowRight'?20:ev.key==='ArrowLeft'?-20:0;
        n.y+=ev.key==='ArrowDown'?20:ev.key==='ArrowUp'?-20:0;
        manterNaArea(n);aplicarPosicao(n,id);
        node.focus();
      });
    }
    function renderizar(){
      if(!editor)return;
      mudo=true;editor.clearModuleSelected();ids=new Map();retorno=new Map();
      for(const n of grafo.nos){
        const entradas=n.tipo==='inicio'?0:1,saidas=n.tipo==='fim'?0:n.tipo==='condicao'?2:1;
        const num=editor.addNode(n.tipo,entradas,saidas,n.x,n.y,'pv-no pv-'+n.tipo,{fluxoId:n.id},nodeHTML(n));
        ids.set(n.id,num);retorno.set(String(num),n.id);registrarAcessibilidade(n,num);
      }
      for(const c of grafo.conexoes)if(ids.has(c.de)&&ids.has(c.para)){
        const output=c.saida==='nao'?'output_2':'output_1';
        editor.addConnection(ids.get(c.de),ids.get(c.para),output,'input_1');
      }
      mudo=false;injetarIconesDosNos();painel();mostrarEstado('Blocos: '+grafo.nos.length+' · Conexões: '+grafo.conexoes.length+'. Selecione um bloco para configurar.');
    }
    // `encaixar` pode refazer a malha (fluxo salvo em linha que não cabe nem no zoom mínimo) e esse refazimento chama
    // `renderizar`, que chama `painel` de novo. O chamamento fundo monta o inspetor inteiro; o raso, ao voltar, montava
    // o seu por cima — a régua do Lab mediu quatro seletores de ramo dentro de UM inspetor ao reabrir um fluxo de seis
    // etapas. `montagens` é o recado do fundo para o raso: já há painel montado, não duplique.
    let montagens=0;
    function painel(){
      ins.replaceChildren();
      const n=grafo.nos.find(x=>x.id===selecionado);
      raiz.classList.toggle('pv-inspecionando',!!n);
      const montagensAntes=montagens;
      encaixar();
      if(!n||montagens>montagensAntes)return;
      const cabecalho=el('div','pv-inspetor-titulo');
      const fechar=btIcone('Fechar','x',()=>{selecionado=null;painel();},'pv-acao discreta pv-icone');
      const titulos=el('div','pv-inspetor-titulo-texto');
      titulos.append(el('h3',null,TIPOS[n.tipo]),DS.info(ACL[n.tipo]||'Configuração da etapa.',{rotulo:'Sobre esta etapa'}));
      cabecalho.append(titulos,fechar);
      ins.append(cabecalho);
      const ue=ultimaExecucao.get(n.titulo);
      if(ue){
        const linha=el('p','pv-ultima-execucao');
        const bola=el('span','pv-no-resultado');bola.dataset.tom=TOM_DO_STATUS[ue.status]||'neutro';
        linha.append(bola,el('span',null,'Última execução: '+ue.status+(ue.motivo?' — '+ue.motivo:'')));
        ins.append(linha);
      }
      const titulo=el('input');titulo.value=n.titulo;titulo.maxLength=80;
      // Perder o foco do nome ao clicar em Instrução não pode remontar o inspetor e descartar a digitação seguinte.
      // Só atualiza o título na lona; conexões e campos permanecem montados até a pessoa escolher outra etapa.
      titulo.addEventListener('change',()=>{
        n.titulo=titulo.value.trim()||TIPOS[n.tipo];titulo.value=n.titulo;
        const no=superficie.querySelector('#node-'+ids.get(n.id));
        const texto=no?.querySelector('.pv-no-texto strong');if(texto)texto.textContent=n.titulo;
        if(no)no.setAttribute('aria-label',n.titulo+'. '+TIPOS[n.tipo]+'. Enter para configurar, Shift mais setas para mover.');
      });ins.append(campo('Nome da etapa',titulo));
      if(n.tipo==='agente'){
        const agente=el('select');agente.append(opt('','Selecione um agente'));
        for(const a of catalogo)agente.append(opt(a.id,a.nome));
        if(n.agente&&!catalogo.some(a=>a.id===n.agente))agente.append(opt(n.agente,n.agente+' (indisponível)'));
        agente.value=n.agente||'';
        agente.addEventListener('change',()=>{n.agente=agente.value||undefined;renderizar();});
        const prompt=el('textarea');prompt.value=n.instrucao||'';prompt.rows=7;prompt.maxLength=1200;
        prompt.placeholder='Ex.: Analise o resultado anterior: {{anterior}}. Investigue falhas e devolva evidências com prioridades.';
        prompt.addEventListener('input',()=>{n.instrucao=prompt.value;});
        ins.append(campo('Especialista responsável',agente),campo('Instrução para executar nesta etapa',prompt));
      }
      if(n.tipo==='teste'){
        const cap=el('select');cap.append(opt('','Selecione um teste autorizado'));
        for(const c of capacidades)cap.append(opt(c,c));
        if(n.capability&&!capacidades.includes(n.capability))cap.append(opt(n.capability,n.capability+' (indisponível)'));
        cap.value=n.capability||'';cap.addEventListener('change',()=>{n.capability=cap.value||undefined;renderizar();});
        ins.append(campo('Automação do projeto',cap));
      }
      if(n.tipo==='agente'||n.tipo==='teste'){
        const tentativas=el('input');tentativas.type='number';tentativas.min='1';tentativas.max='3';tentativas.value=String(n.tentativas||1);
        tentativas.addEventListener('change',()=>{n.tentativas=Math.max(1,Math.min(3,Number(tentativas.value)||1));tentativas.value=String(n.tentativas);});
        ins.append(campo('Tentativas em caso de falha',tentativas));
      }
      if(n.tipo==='integracao'){
        const serv=el('select');['jira','qase','github','teams','meet'].forEach(v=>serv.append(opt(v,v)));
        serv.value=n.servico||'jira';n.servico=serv.value;
        serv.addEventListener('change',()=>{n.servico=serv.value;});
        ins.append(campo('Serviço externo',serv),el('p','pv-sub','Esta etapa ainda não possui executor. Ao chegar nela, o fluxo será bloqueado com registro.')); 
      }
      if(n.tipo==='condicao')ins.append(el('p','pv-sub','Saída 1 = Sim (PASS/INFO). Saída 2 = Não (FAIL/NOT_RUN). Conecte ambas.'));
      if(n.tipo!=='fim'){
        const saidas=n.tipo==='condicao'?['sim','nao']:['proximo'];
        const conexoes=el('div','pv-saidas');
        for(const saida of saidas){
          const alvo=el('select');alvo.setAttribute('aria-label','Saída '+(saida==='proximo'?'Próximo':saida==='sim'?'Sim':'Não'));
          alvo.append(opt('','Escolher destino'));
          for(const destino of grafo.nos.filter(x=>x.id!==n.id&&x.tipo!=='inicio'))alvo.append(opt(destino.id,destino.titulo));
          alvo.value=grafo.conexoes.find(c=>c.de===n.id&&c.saida===saida)?.para||'';
          alvo.addEventListener('change',()=>{
            grafo.conexoes=grafo.conexoes.filter(c=>!(c.de===n.id&&c.saida===saida));
            if(alvo.value)grafo.conexoes.push({de:n.id,para:alvo.value,saida});
            renderizar();
          });
          conexoes.append(campo('Saída '+(saida==='proximo'?'Próximo':saida==='sim'?'Sim':'Não'),alvo));
        }ins.append(conexoes);
      }
      if(!['inicio','fim'].includes(n.tipo))ins.append(bt('Excluir etapa',()=>{
        grafo.conexoes=grafo.conexoes.filter(c=>c.de!==n.id&&c.para!==n.id);
        grafo.nos=grafo.nos.filter(x=>x.id!==n.id);selecionado=null;renderizar();
      },'pv-acao perigo'));
      montagens++;
    }
    function adicionarSolto(tipo,xTela,yTela){
      if(grafo.nos.length>=18){mostrarEstado('Limite: 18 blocos.');return;}
      if(!editor)return;
      const precanvas=editor.precanvas,rect=precanvas.getBoundingClientRect();
      const x=Math.max(0,Math.min(6000,Math.round((xTela-rect.left)/editor.zoom-85)));
      const y=Math.max(0,Math.min(6000,Math.round((yTela-rect.top)/editor.zoom-30)));
      const novo={id:idNovo(),tipo,titulo:TIPOS[tipo],x,y};
      if(tipo==='integracao')novo.servico='jira';
      manterNaArea(novo);
      grafo.nos.push(novo);selecionado=novo.id;renderizar();
      mostrarEstado(TIPOS[tipo]+' solto no campo. Conecte as portas para ligar ao fluxo.');
    }
    function adicionar(tipo){
      if(grafo.nos.length>=18){mostrarEstado('Limite: 18 blocos.');return;}
      const fim=grafo.nos.find(n=>n.tipo==='fim');
      const novo={id:idNovo(),tipo,titulo:TIPOS[tipo],x:fim.x,y:fim.y};
      if(tipo==='integracao')novo.servico='jira';
      grafo.nos.push(novo);
      const anterior=grafo.conexoes.find(c=>c.para==='fim'&&c.saida==='proximo')||grafo.conexoes.find(c=>c.para==='fim');
      if(anterior){grafo.conexoes=grafo.conexoes.filter(c=>c!==anterior);grafo.conexoes.push({de:anterior.de,para:novo.id,saida:anterior.saida});}
      if(tipo==='condicao')grafo.conexoes.push({de:novo.id,para:'fim',saida:'sim'},{de:novo.id,para:'fim',saida:'nao'});
      else grafo.conexoes.push({de:novo.id,para:'fim',saida:'proximo'});
      selecionado=novo.id;organizar();renderizar();
    }
    function organizar(){
      const levels=new Map([['inicio',0]]),q=['inicio'];let rounds=0;
      while(q.length&&rounds++<55){const id=q.shift(),level=levels.get(id)||0;for(const c of grafo.conexoes.filter(x=>x.de===id)){const next=Math.min(17,level+1);if(next>(levels.get(c.para)??-1)){levels.set(c.para,next);q.push(c.para);}}}
      const porNivel=new Map();
      for(const n of grafo.nos){const level=levels.get(n.id)??1;if(!porNivel.has(level))porNivel.set(level,[]);porNivel.get(level).push(n);}
      const niveis=[...porNivel.keys()].sort((a,b)=>a-b);
      // Malha relativa à área livre, em serpentina: um fluxo reto de seis etapas não cabe numa linha de 1024px, e uma
      // linha que só cresce para a direita empurra o último bloco para fora da tela. O encaixe faz o resto.
      const colunas=colunasPara(niveis.length,bandaLivre());
      niveis.forEach((level,i)=>{
        const linha=Math.floor(i/colunas),coluna=linha%2===0?i%colunas:colunas-1-(i%colunas),ns=porNivel.get(level);
        ns.forEach((n,j)=>{n.x=coluna*PASSO_DA_ETAPA;n.y=linha*ALTURA_DA_LINHA+(j-(ns.length-1)/2)*ALTURA_DA_LINHA;});
      });
    }
    function validar(){
      const erros=[],nodes=new Map(grafo.nos.map(n=>[n.id,n])),ids=new Set(nodes.keys());
      if(ids.size!==grafo.nos.length)erros.push('Há IDs de etapas repetidos.');
      if(grafo.nos.filter(n=>n.tipo==='inicio').length!==1||grafo.nos.filter(n=>n.tipo==='fim').length!==1)erros.push('O fluxo precisa de início e fim.');
      if(grafo.nos.filter(n=>n.tipo==='agente').length>6)erros.push('O máximo é seis agentes.');
      if(!grafo.nos.some(n=>['agente','teste'].includes(n.tipo)))erros.push('Inclua um agente ou teste.');
      for(const n of grafo.nos){
        if(n.tipo==='agente'&&!n.agente)erros.push('Escolha o agente em '+n.titulo+'.');
        if(n.tipo==='teste'&&!n.capability)erros.push('Escolha o teste em '+n.titulo+'.');
        const outs=grafo.conexoes.filter(c=>c.de===n.id);
        if(n.tipo==='fim'&&outs.length)erros.push('O fim não pode ter saída.');
        else if(n.tipo==='condicao'&&(outs.length!==2||!outs.some(c=>c.saida==='sim')||!outs.some(c=>c.saida==='nao')))erros.push('A condição exige os ramos Sim e Não.');
        else if(!['fim','condicao'].includes(n.tipo)&&outs.length!==1)erros.push('A etapa '+n.titulo+' precisa de um destino.');
        if(n.tipo!=='inicio'&&!grafo.conexoes.some(c=>c.para===n.id))erros.push('A etapa '+n.titulo+' precisa de uma entrada.');
      }
      if(grafo.conexoes.some(c=>!ids.has(c.de)||!ids.has(c.para)||c.de===c.para))erros.push('Há conexões inválidas.');
      const seen=new Set(),open=new Set();let cycle=false;
      function visit(id){if(open.has(id)){cycle=true;return;}if(seen.has(id))return;seen.add(id);open.add(id);for(const c of grafo.conexoes.filter(x=>x.de===id))visit(c.para);open.delete(id);}
      visit('inicio');if(cycle)erros.push('O fluxo não pode ter ciclos.');if(seen.size!==grafo.nos.length)erros.push('Há etapas desconectadas.');
      const reaches=new Set();function reverse(id){if(reaches.has(id))return;reaches.add(id);for(const c of grafo.conexoes.filter(x=>x.para===id))reverse(c.de);}
      reverse('fim');if(reaches.size!==grafo.nos.length)erros.push('Todos os caminhos devem chegar ao fim.');
      return [...new Set(erros)];
    }
    function montar(){
      if(editor||!raiz.isConnected)return false;
      if(typeof window.Drawflow!=='function'){mostrarEstado('Biblioteca de fluxos indisponível. Atualize a homologação.');return false;}
      editor=new window.Drawflow(superficie);
      editor.reroute=false;editor.zoom_max=1.7;editor.zoom_min=0.45;editor.zoom_value=0.15;
      editor.start();
      // Janela, drawer arrastado ou biblioteca recolhida mudam a área livre: o grafo reencaixa sozinho.
      if(typeof ResizeObserver==='function')new ResizeObserver(()=>encaixar()).observe(raiz);
      editor.on('nodeSelected',num=>{if(mudo)return;selecionado=deNum(num);painel();});
      editor.on('nodeMoved',num=>{if(mudo)return;const n=grafo.nos.find(x=>x.id===deNum(num));const atual=editor.getNodeFromId(num);if(!n||!atual)return;
        n.x=Math.round(atual.pos_x);n.y=Math.round(atual.pos_y);
        // soltar um bloco atrás de um painel não pode escondê-lo: o arraste para onde nenhum painel alcança
        manterNaArea(n);aplicarPosicao(n,num);});
      editor.on('nodeRemoved',num=>{if(mudo)return;const id=deNum(num),n=grafo.nos.find(x=>x.id===id);if(!n)return;if(['inicio','fim'].includes(n.tipo)){mostrarEstado('Os blocos Início e Fim não podem ser removidos.');renderizar();return;}
        grafo.nos=grafo.nos.filter(x=>x.id!==id);grafo.conexoes=grafo.conexoes.filter(c=>c.de!==id&&c.para!==id);selecionado=null;painel();});
      editor.on('connectionCreated',c=>{
        if(mudo)return;const de=deNum(c.output_id),para=deNum(c.input_id),n=grafo.nos.find(x=>x.id===de),saida=n?.tipo==='condicao'?(c.output_class==='output_2'?'nao':'sim'):'proximo';
        if(!de||!para||de===para||!n||n.tipo==='fim'||para==='inicio'){renderizar();mostrarEstado('Esta conexão não é permitida.');return;}
        grafo.conexoes=grafo.conexoes.filter(x=>!(x.de===de&&x.saida===saida));
        grafo.conexoes.push({de,para,saida});
        // Uma saída por porta; elimina conexões duplicadas desenhadas pelo motor.
        renderizar();
      });
      editor.on('connectionRemoved',c=>{if(mudo)return;const de=deNum(c.output_id),para=deNum(c.input_id);const n=grafo.nos.find(x=>x.id===de);
        const saida=n?.tipo==='condicao'?(c.output_class==='output_2'?'nao':'sim'):'proximo';
        grafo.conexoes=grafo.conexoes.filter(x=>!(x.de===de&&x.para===para&&x.saida===saida));
        painel();
      });
      superficie.addEventListener('click',ev=>{if(ev.target===superficie||ev.target===editor?.precanvas){selecionado=null;painel();}});
      superficie.addEventListener('dragover',ev=>{if(ev.dataTransfer.types.includes('text/pv-tipo-etapa')){ev.preventDefault();ev.dataTransfer.dropEffect='copy';}});
      superficie.addEventListener('drop',ev=>{
        const tipo=ev.dataTransfer.getData('text/pv-tipo-etapa');if(!tipo||!TIPOS[tipo])return;
        ev.preventDefault();adicionarSolto(tipo,ev.clientX,ev.clientY);
      });
      renderizar();return true;
    }
    const definir=g=>{grafo=copia(g);selecionado=null;renderizar();};
    // O modal ou tela pode ser montado depois do formulário ser criado.
    if(typeof window.requestAnimationFrame==='function')window.requestAnimationFrame(()=>montar());
    return {elemento:raiz,montar,obter:()=>copia(grafo),validar,definir,configurandoPainel,
      definirDeAgentes:(lista,texto)=>definir(dosAgentes(lista,texto)),
      atualizarCatalogo:lista=>{catalogo=Array.isArray(lista)?lista:[];painel();},
      atualizarCapacidades:lista=>{capacidades=Array.isArray(lista)?lista:[];painel();},
      agentes:()=>[...new Set(grafo.nos.filter(n=>n.tipo==='agente').map(n=>n.agente).filter(Boolean))],
      temTestes:()=>grafo.nos.some(n=>n.tipo==='teste'),temNotificacao:()=>grafo.nos.some(n=>n.tipo==='notificacao'),pronto:()=>!!editor,
      definirUltimaExecucao:(texto)=>{ultimaExecucao=parseUltimaExecucao(texto);renderizar();}};
  }
  return {criarEditorVisual,parseUltimaExecucao};
})());
