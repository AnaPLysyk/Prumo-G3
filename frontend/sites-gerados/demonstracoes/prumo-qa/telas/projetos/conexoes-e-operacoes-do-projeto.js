/** Apresenta contas, permissões e operações externas vinculadas aos projetos. */
'use strict';
/** Conexões: uma linha por serviço (contas, escrita no projeto e ações), formulário sob a linha e importação dos projetos Qase pelo token. */
/** `tamanho` é só o número de caracteres do token colado (nunca o token): o Qase recusa token cortado ou com sobra, e o aviso diz isso. */
function mensagemFalhaQase(erro, tamanho = 0) {
  const codigo=/^[A-Z][A-Z0-9_]{2,70}/.exec(String(erro||''))?.[0]||'';
  const mensagens={
    SERVICE_UNAVAILABLE:'Não consegui falar com o Qase. Confira sua conexão e tente de novo.',
    SERVICE_TIMEOUT:'O Qase demorou demais. Tente de novo.',
    SERVICE_RATE_LIMIT:'O Qase pediu uma pausa. Espere alguns minutos.',
    SERVICE_RESPONSE_INVALID:'O Qase respondeu algo inesperado. Nada foi trazido.',
    SERVICE_RESPONSE_LIMIT:'A resposta do Qase passou do limite de segurança. Nada foi trazido.',
    SERVICE_NOT_FOUND:'Não achei a lista de projetos na API do Qase.',
    SERVICE_DESTINATION_BLOCKED:'O endereço do Qase foi bloqueado por segurança.',
    SERVICE_REDIRECT_BLOCKED:'O Qase tentou me redirecionar, então parei por segurança.',
    CREDENTIAL_INVALID_OR_EXPIRED:'Esse token não funcionou. Crie outro no Qase e cole aqui.',
    SERVICE_PERMISSION:'Esse token não pode listar projetos. Crie um com leitura de projetos.',
    CREDENTIAL_PROTECTION_UNAVAILABLE:'O cofre do sistema não está disponível, então não consigo guardar o token.',
    QASE_PROJECT_LIMIT:'Esta conta tem projetos demais para trazer de uma vez.',
    INVALID_ARGUMENTS:'Confira o token e tente de novo.'
  };
  const dica=codigo==='CREDENTIAL_INVALID_OR_EXPIRED'
    ?(tamanho&&tamanho!==64?' O token colado tem '+tamanho+' caracteres e os do Qase costumam ter 64: copie de novo com o botão de copiar do Qase, inteiro e sem repetir.':' Se você apagou ou gerou outro token no Qase, o anterior deixa de valer.')
    :'';
  return (mensagens[codigo]||'Não consegui validar o token. Confira e tente de novo.')+' Nada foi salvo.'+dica;
}
// Tela única por serviço: cada linha reúne o que o serviço serve, as contas conectadas, a escrita no projeto e as ações.
// O formulário de conexão abre logo abaixo da linha clicada (sem cartão separado no fim da página).
const servicosConexao=[['qase','Qase','Casos, suites, runs e defeitos'],['jira','Jira','Tickets, bugs e critérios de aceite'],['github','GitHub','Repositório, Pull Requests, Issues e pipelines']];
const chipCx=(texto,tom)=>typeof DS!=='undefined'?DS.chip(texto,tom):h('span',{class:'ds-chip','data-tom':tom||null},texto);
const infoCx=texto=>typeof DS!=='undefined'?DS.info(texto):h('span',{class:'suave'},texto);
const primaria=b=>{b.classList?.add('primaria');return b;};
// Menu "Mais" das contas: um só par de ouvintes na página fecha pelo Esc, pelo clique fora e depois de uma ação.
let menuMaisOuvindo = false;
function ouvirMenuMais() {
  if (menuMaisOuvindo || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  menuMaisOuvindo = true;
  document.addEventListener('click', (ev) => {
    for (const d of document.querySelectorAll('.cx-mais[open]')) {
      const naAcao = d.querySelector('.cx-mais-lista')?.contains(ev.target) && ev.target.closest?.('button');
      if (!d.contains(ev.target) || naAcao) d.open = false;
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    for (const d of document.querySelectorAll('.cx-mais[open]')) { d.open = false; d.querySelector('summary')?.focus(); }
  });
}
async function mostrarConexoesDoProjeto(el, e, servicoDesejado = null, opcoes = {}) {
  ouvirMenuMais();
  const soFormulario = !!(servicoDesejado && opcoes.soFormulario);
  // Estas ações redesenham Projetos; com projeto selecionado, o painel de conexões reabre para a pessoa ver o resultado.
  const reabrirPainel = () => e ? abrirPainelDeConexoes() : mostrar('projetos');
  const novo=botao('Adicionar conta autorizada',()=>abrirPainel(servicoDesejado||'qase',null),'conexao-nova');
  if(!soFormulario)el.append(h('h2',{},e ? 'Conexões de ' + e.nome : 'Contas para importar projetos'));
  const form=h('div',{class:'cx-painel',id:'conexao-form'});
  const recursos=h('div',{id:'recursos-remotos',class:'cx-recursos'});
  const controleQase={previaId:null};
  const limparPrevia=async()=>{
    if(controleQase.previaId){const id=controleQase.previaId;controleQase.previaId=null;await api.qaseCancelar(id);}
  };
  const apresentarProjetos=criarApresentacaoProjetosQase(controleQase,limparPrevia);
  const fecharPainel=async()=>{await limparPrevia();form.replaceChildren();form.remove?.();};
  // Lista dos projetos do token: caixa à esquerda, nome, código e situação; busca e "selecionar todos" na mesma barra.
  // Formulário de conexão: abre sob a linha do serviço (ou no topo, por "Nova conexão"); o serviço continua trocável.
  const fecharFormulario=opcoes.aoCancelar?async()=>{await limparPrevia();opcoes.aoCancelar();}:fecharPainel;
  const abrirPainel=criarAberturaFormularioConexao({el,novo,form,limparPrevia,fecharPainel:fecharFormulario,apresentarProjetos,servicoFixo:soFormulario,aoConectar:opcoes.aoConectar,vinculando:soFormulario,comProjeto:!!e});
  if(soFormulario){
    abrirPainel(servicoDesejado,null);
    return;
  }
  // Recursos da conta (projetos ou repositórios) para vincular ao projeto selecionado; aparecem sob a conta.
  async function listar(c,pagina,ancora){
    const id=e?.id;
    const resultado=await chamar(()=>api.servicoRecursos(c.id,pagina));if(!resultado)return;
    recursos.replaceChildren(h('div',{class:'cx-lista-cab'},h('strong',{},'Recursos de '+c.nome),id?null:chipCx('Selecione primeiro um projeto Prumo.','aviso')),
      resultado.recursos.length?h('div',{class:'cx-lista'},resultado.recursos.map(x=>h('div',{class:'cx-item cx-recurso'},
        h('span',{class:'cx-item-nome'},x.nome),chipCx(x.chave),h('span',{class:'suave'},'ID '+x.id),
        id?botao('Vincular '+x.chave,async()=>{
          const v=await chamar(()=>api.servicoVincular(id,c.id,x));
          if(v&&!v.canceled){
            avisar('Vínculo confirmado para o projeto selecionado.');
            // Conectou o repositório: o código vem junto (confirmação nativa), em vez de ficar para um passo à parte.
            if(c.servico==='github'){const copia=await chamar(()=>api.espacoTrazer(id));if(copia&&!copia.canceled)avisar('Código do repositório trazido para a IDE.');}
          }
        }):null)))
      :h('p',{class:'suave'},'A API retornou uma lista vazia para esta credencial.'),
      resultado.proxima!==null?botao('Próxima página',()=>listar(c,{offset:resultado.proxima,limite:50},ancora)):null);
    ancora.after?.(recursos);
  }
  const contas=await chamar(api.servicos);
  if(!contas){
    el.append(DS.estadoTela('erro','Não foi possível consultar as conexões',
      'As contas conectadas não foram carregadas. Nenhuma conexão foi alterada.',
      [DS.acao('Tentar novamente',()=>mostrar('projetos'),{icone:'atualizar'})],
      {id:'conexoes-falha-consulta'}));
    return;
  }
  const estadoEscrita=e&&typeof api.escritaEstado==='function'?await chamar(()=>api.escritaEstado(e.id)).catch(()=>null):null;
  const perm=estadoEscrita?Object.fromEntries((estadoEscrita.servicos||[]).map(s=>[s.servico,s.escrita])):null;
  const linhas=servicosConexao.filter(([sv])=>!servicoDesejado||sv===servicoDesejado).map(([sv,nomeSv,serve])=>{
    const ativas=contas.filter(c=>c.ativa&&c.servico===sv);
    const doProjeto=e?.vinculos?.find(v=>v.servico===sv);
    const linha=h('div',{class:'cx-linha'},
      h('span',{class:'cx-nome','data-servico':sv},h('i',{'aria-hidden':'true'}),nomeSv),
      h('span',{class:'cx-serve suave'},serve),
      h('span',{class:'cx-estado'},e ? (doProjeto ? chipCx('vinculado: '+doProjeto.recurso.chave,'ok') : h('span',{class:'suave'},'Não vinculado a este projeto')) : ativas.length?chipCx(ativas.length===1?'conta autorizada':ativas.length+' contas autorizadas','ok'):h('span',{class:'suave'},'Sem conta autorizada')),
      // Escrita no projeto selecionado: desligada por padrão; cada operação ainda pede confirmação.
      e?h('span',{class:'cx-escrita','data-escrita':sv},estadoEscrita?chipCx(perm?.[sv]?'escrita habilitada':'somente leitura',perm?.[sv]?'aviso':null):chipCx('estado da escrita indisponível','aviso'),
        estadoEscrita?botao(perm?.[sv]?'Desabilitar escrita':'Habilitar escrita…',async()=>{const r=await chamar(()=>api.escritaHabilitar(e.id,sv,!perm?.[sv]));if(r?.canceled)avisar(tr('Alteração cancelada: o modo do {servico} continua como estava. Confirme na janela do Windows para integrar.',{servico:sv[0].toUpperCase()+sv.slice(1)}),true);if(r)void reabrirPainel();},'escrita-'+sv):null):h('span',{class:'cx-escrita'}),
      h('span',{class:'cx-acoes'},botao(ativas.length?'Adicionar conta':'Conectar '+nomeSv,()=>abrirPainel(sv,bloco),'integracao-conectar-'+sv)));
    const contasNo=ativas.map(c=>{
      // O editor de token abre sob a conta e fecha no segundo clique, sem empilhar cópias.
      let editorToken=null;
      const conta=h('div',{class:'cx-conta','data-conta':c.id},
        h('span',{class:'cx-conta-nome'},c.nome),
        h('span',{class:'suave cx-conta-detalhe'},c.identidade+' · '+c.instancia+' · validada '+hora(c.validadaEm)),
        h('span',{class:'cx-acoes'},
          botao('Validar conexão',async()=>{const resultado=await chamar(()=>api.servicoValidar(c.id));if(resultado)avisar('Credencial validada por consulta de leitura.');}),
          h('details',{class:'cx-mais'},h('summary',{'aria-label':tr('Mais ações de {conta}',{conta:c.nome})},tr('Mais')),h('div',{class:'cx-mais-lista'},
          // O token salvo fica trancado (nunca é exibido); só dá para substituí-lo por um novo, validado antes de trocar.
          botao('Trocar token',()=>{
            if(editorToken?.isConnected){editorToken.remove();editorToken=null;return;}
            const campo=h('input',{type:'password',id:'conta-novo-token-'+c.id,autocomplete:'off',maxlength:6000,placeholder:tr('Cole o novo token'),'aria-label':tr('Novo token de ')+c.nome});
            const enviar=botao('Guardar novo token',async()=>{
              const valor=campo.value;if(!valor.trim()){campo.focus();return;}
              try{const r=await chamar(()=>api.servicoTrocarToken(c.id,valor));if(r){avisar('Token substituído.');void reabrirPainel();}}finally{campo.value='';}
            });
            editorToken=h('div',{class:'cx-acoes'},campo,enviar);conta.after?.(editorToken);campo.focus();
          }),
          // Qase: importar cria projetos Prumo novos; listar recursos vincula o projeto selecionado (ex.: criado à mão) a um projeto Qase existente.
          c.servico==='qase'?botao('Importar projetos Qase',async()=>{const resultado=await chamar(()=>api.qasePreverConta(c.id));if(!resultado)return;await limparPrevia();
            const caixa=h('div',{class:'cx-painel',id:'conexao-qase-projetos'});form.replaceChildren(caixa);conta.after?.(form);apresentarProjetos(resultado,caixa);}):null,
          botao('Listar recursos disponíveis',()=>listar(c,{offset:0,limite:50},conta)),
          Object.assign(botao('Remover conta (pode afetar outros projetos)',async()=>{const resultado=await chamar(()=>api.servicoRemover(c.id));if(resultado&&!resultado.canceled)void reabrirPainel();}),{title:tr('Remove a conta autorizada e pode afetar outros projetos que a usam.')})))));
      return conta;
    });
    const bloco=h('div',{class:'cx-servico','data-integracao':sv},linha,...contasNo);
    // Política de escrita para agentes/MCP no Jira: escrita habilitada + política vigente por operação (runs [0]).
    // Sem política, agir_no_servico grava BLOQUEADA e nada é enviado; a pessoa aprova validade e usos na janela nativa.
    if(sv==='jira'&&e&&perm?.[sv]){
      const ops=['jira.comentar','jira.anexar','jira.transicionar','jira.criar_ticket'].map(id=>({id,rotulo:(estadoEscrita.operacoes||[]).find(o=>o.id===id)?.rotulo||id}));
      const politicas=(estadoEscrita.politicas||[]).filter(p=>p.operacao.startsWith('jira.'));
      const selOp=h('select',{id:'pol-agente-op'},ops.map(o=>h('option',{value:o.id},o.rotulo)));
      const diasPol=h('input',{id:'pol-agente-dias',type:'number',min:1,max:30,value:7});
      const usosPol=h('input',{id:'pol-agente-usos',type:'number',min:1,max:1000,value:20});
      bloco.append(h('div',{class:'cx-politicas-agente','data-politicas-agente':'jira'},
        h('span',{class:'suave'},politicas.length?politicas.map(p=>h('span',{class:'cx-politica-item','data-politica':p.id},chipCx(p.estado==='VIGENTE'?'política vigente':('política '+p.estado.toLowerCase()),p.estado==='VIGENTE'?'ok':null),' ',
          ops.find(o=>o.id===p.operacao)?.rotulo||p.operacao,' · ',tr('até {quando}',{quando:hora(p.validaAte)}),' · ',tr('usos {a}/{b}',{a:p.usos,b:p.maxUsos}),' ',
          p.estado==='VIGENTE'?botao('Revogar',async()=>{if(await chamar(()=>api.runRevogarPolitica(p.id)))avisar(tr('Política revogada.'));void reabrirPainel();},'pol-agente-revogar'):null)):tr('Sem política para agentes: ações de MCP ficam bloqueadas.')),
        h('span',{class:'cx-politica-nova'},selOp,diasPol,usosPol,
          botao('Aprovar política para agentes…',async()=>{const r=await chamar(()=>api.escritaPolitica(e.id,selOp.value,Number(diasPol.value),Number(usosPol.value)));if(r?.canceled)avisar(tr('Aprovação cancelada: nenhuma política foi criada.'),true);if(r&&!r.canceled)avisar(tr('Política registrada.'));if(r)void reabrirPainel();},'pol-agente-aprovar'))));
    }
    return bloco;
  });
  el.append(h('section',{class:'cx-servicos',id:'cx-servicos'},
    h('div',{class:'cx-secao-cab'},h('h2',{},'Serviços de teste e tickets'),infoCx('Conectar dá acesso de leitura. A escrita é habilitada por projeto e cada envio ainda pede confirmação.'),novo),
    ...linhas));
  if (!servicoDesejado) {
    await mostrarOperacoesExternas(el,e);
  }
}


/** Conexões: operações externas e integrações disponíveis para agentes. */
/** Mostra o histórico das operações externas do projeto selecionado; a habilitação da escrita fica na linha de cada serviço. */
async function mostrarOperacoesExternas(el,e) {
  if (!e) return;
  const ops = await chamar(() => api.operacoes(e.id, 15)); if (!ops?.length) return;
  el.append(h('section', { class: 'cx-servicos', id: 'cx-operacoes' }, h('div', { class: 'cx-secao-cab' }, h('h2', {}, 'Operações externas recentes'), DS.info('Tudo o que o Prumo enviou a Jira, Qase ou GitHub neste projeto, com o estado conferido no serviço.')),
    h('ul', { id: 'conexoes-operacoes', class: 'cx-ops' }, ops.map(o => h('li', {}, seloOp(o.estado), h('span', {}, o.resumo), h('span', { class: 'suave' }, hora(o.atualizadoEm)), o.erro ? h('span', { class: 'cx-erro' }, o.erro) : null)))));
};
