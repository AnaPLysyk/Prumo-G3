/** Monta a lista de projetos e apresentação de contas e permissões do Qase. */
'use strict';
/** Tela Projetos: um único mapa ativo; nenhum projeto começa vazio. */
abas.projetos = async elemento => {
  elemento.append(h('h1', {}, 'Projetos'));
  const projetos = await chamar(api.espacos);
  if (!projetos) {
    elemento.append(DS.estadoTela('erro', 'Não foi possível consultar os projetos',
      'Nenhum cadastro foi alterado.', [DS.acao('Tentar novamente', () => mostrar('projetos'))],
      { id: 'projetos-falha-consulta' })); return;
  }
  const ativo = projetos.find(p => p.id === estado.espaco?.id) || projetos[0] || null;
  // A bancada mostra o primeiro projeto quando nenhum foi escolhido: o menu e as outras telas passam a usar o mesmo.
  if (ativo && !estado.espaco) { estado.espaco = ativo; estado.root = ativo.raizContextos; estado.projetoSelecionadoId = ativo.id; estado.projetoNome = ativo.nome; const rotulo = typeof document !== 'undefined' && document.getElementById?.('projeto-atual'); if (rotulo) rotulo.textContent = ativo.nome; if (typeof atualizarMenuDoProjeto === 'function') atualizarMenuDoProjeto(ativo); }
  if (ativo && estado.espaco?.id === ativo.id) estado.espaco = ativo;
  if (!ativo) {
    const vazio = h('section', { class:'ds-proj-vazio', id:'projetos-vazio' });
    const apresentacao = h('div', { class:'ds-proj-vazio-apresentacao' });
    const corpo = h('div', { class:'ds-proj-vazio-corpo' });
    // Criar ou importar ocupa o lugar da apresentação, numa coluna centrada: nada empilhado com rolagem própria.
    const voltar = () => { definirDetalheDaTrilha(); etapa.hidden = true; corpo.replaceChildren(); apresentacao.hidden = false; apresentacao.querySelector?.('#espaco-novo')?.focus(); };
    const etapa = h('div', { class:'ds-proj-vazio-painel', hidden:true, onkeydown: ev => { if (ev.key === 'Escape') { ev.stopPropagation(); voltar(); } } },
      corpo);
    // A trilha da tela (Início › Projetos › Novo projeto) mostra onde a pessoa está; a importação desenha a própria trilha dentro do painel.
    const abrirEtapa = atual => { apresentacao.hidden = true; etapa.hidden = false; corpo.replaceChildren(); definirDetalheDaTrilha(atual ? [[atual]] : []); return corpo; };
    const novo = () => abrirFormularioProjeto(abrirEtapa('Novo projeto'), null, voltar);
    const importar = servico => {
      const abrirLista = () => abrirProjetosDaOrigem(abrirEtapa('Importar do ' + { jira: 'Jira', qase: 'Qase', github: 'GitHub' }[servico]), servico, null, autorizar);
      const autorizar = () => {
        corpo.replaceChildren();
        void mostrarConexoesDoProjeto(corpo, null, servico, { soFormulario: true, aoConectar: () => { avisar('Conta conectada.'); void abrirLista(); }, aoCancelar: abrirLista });
      };
      void abrirLista();
    };
    apresentacao.append(h('span', { class:'ds-proj-vazio-simbolo', 'aria-hidden':'true' }, '◎'),
      h('h2', {}, 'Comece criando seu primeiro projeto'),
      h('p', { class:'ds-sub' }, 'Crie sem conectar serviços. Você pode importar ou vincular contas depois.'),
      h('div', { class:'ds-proj-vazio-acoes' },
        DS.acao('Criar projeto manual', novo, { id:'espaco-novo', primaria:true }),
        DS.acao('Importar do Qase', () => importar('qase'), { id:'espaco-importar-qase' }),
        DS.acao('Importar do Jira', () => importar('jira'), { id:'espaco-importar-jira' }),
        DS.acao('Importar do GitHub', () => importar('github'), { id:'espaco-importar-github' })));
    vazio.append(apresentacao, etapa);
    elemento.append(vazio);
    // Pedido vindo do menu ("Criar projeto"): abre o formulário direto, sem mais um clique.
    if (estado.sub?.projetos === 'novo') { delete estado.sub.projetos; setTimeout(novo); }
    return;
  }
  const escrita = typeof escritaDoProjeto === 'function' ? await escritaDoProjeto(ativo).catch(() => null) : null;
  elemento.append(montarSecaoProjeto(ativo, projetos, escrita));
};

/** Conexões: seleção de projetos Qase numa prévia temporária; conta autorizada não implica vínculo com este projeto. */
function criarApresentacaoProjetosQase(controleQase,limparPrevia){
  function apresentarProjetos(pre,container,aoVoltar){
    controleQase.previaId=pre.previaId;
    const projetos=pre.projetos||[];
    const filtro=h('input',{id:'qase-busca',type:'search',placeholder:'Buscar por nome ou código','aria-label':'Buscar projetos Qase',autocomplete:'off'});
    const todos=h('input',{type:'checkbox',id:'qase-todos'});
    const lista=h('div',{id:'qase-projetos-lista',class:'cx-lista',role:'group','aria-label':'Projetos do Qase'});
    const status=h('span',{id:'qase-status',class:'suave'});
    const selecao=new Set();
    const visiveis=()=>projetos.filter(p=>paraBusca(p.nome+' '+p.codigo).includes(paraBusca(filtro.value)));
    function render(){
      const encontrados=visiveis();
      lista.replaceChildren(...encontrados.map(p=>{
        const ck=h('input',{type:'checkbox','data-codigo':p.codigo,'aria-label':p.nome+' · '+p.codigo});
        ck.checked=selecao.has(p.codigo);
        ck.addEventListener('change',()=>{if(ck.checked)selecao.add(p.codigo);else selecao.delete(p.codigo);contar();});
        return h('label',{class:'cx-item'},ck,h('span',{class:'cx-item-nome'},p.nome),chipCx(p.codigo),
          p.jaImportado?chipCx('já no Prumo','ok'):p.conflitoOutraConta?chipCx('mesmo código em outra conexão','aviso'):null);
      }));
      if(!encontrados.length)lista.append(h('p',{class:'suave cx-vazio'},'Nenhum projeto corresponde à busca.'));
      todos.checked=encontrados.length>0&&encontrados.every(p=>selecao.has(p.codigo));
      contar();
    }
    function contar(){status.textContent=selecao.size+' de '+projetos.length+' escolhido(s)';importar.textContent=selecao.size?'Trazer '+selecao.size+(selecao.size===1?' projeto':' projetos'):'Trazer projetos';importar.disabled=!selecao.size;}
    todos.addEventListener('change',()=>{for(const p of visiveis()){if(todos.checked)selecao.add(p.codigo);else selecao.delete(p.codigo);}render();});
    filtro.addEventListener('input',render);
    const importar=primaria(botao('Trazer projetos',async()=>{
      if(!selecao.size){avisar('Escolha pelo menos um projeto.',true);return;}
      status.textContent='Trazendo…';
      const resultado=await chamar(()=>api.qaseImportar(controleQase.previaId,[...selecao]));
      if(!resultado){status.textContent='Não consegui concluir. Tente de novo.';return;}
      if(resultado.canceled){status.textContent='Tudo bem, nada foi trazido.';return;}
      controleQase.previaId=null;
      status.textContent=resultado.adicionados.length+' trazido(s) · '+resultado.existentes.length+' já estavam aqui · '+resultado.falhas.length+' com falha';
      if(resultado.falhas.length)status.textContent+=' ('+resultado.falhas.map(f=>f.codigo+': '+f.erro).join(', ')+')';
      else{
        // Cada projeto Qase vira um projeto Prumo com a sua conexão: abre o primeiro e os demais ficam no seletor do menu.
        const todos=typeof api.espacos==='function'?await chamar(api.espacos):null;
        const novos=(todos||[]).filter(e=>resultado.adicionados.includes((e.vinculos||[]).find(v=>v.servico==='qase')?.recurso?.chave));
        avisar(resultado.adicionados.length>1?'Pronto! Trouxe '+resultado.adicionados.length+' projetos do Qase. Troque entre eles no menu.':'Pronto! O projeto do Qase já está conectado.');
        if(novos.length)void escolherEspaco(novos[0]);else void mostrar('projetos');
      }
    },'qase-importar'));
    const achei=projetos.length===0?'Não achei projetos nesta conta.':projetos.length===1?'Achei 1 projeto. Traz comigo?':'Achei '+projetos.length+' projetos. Quais vêm comigo?';
    container.replaceChildren(
      h('div',{class:'cx-passo','data-passo':'3'},h('span',{class:'cx-passo-n','aria-hidden':'true'},'3'),
        h('div',{class:'cx-passo-corpo'},
          h('div',{class:'cx-passo-linha'},h('strong',{},achei),infoCx('Nada é enviado ao Qase nesta etapa. Cada projeto escolhido vira um projeto independente no Prumo.')),
          h('div',{class:'cx-barra'},filtro,h('label',{class:'cx-todos'},todos,' Todos')),
          lista,
          h('div',{class:'cx-rodape'},status,h('span',{class:'cx-acoes'},importar)))));
    container.prepend(DS.trilha([['Token do Qase',async()=>{await limparPrevia();container.replaceChildren();aoVoltar?.();}],['Escolher projetos']],{semAtual:false}));
    render();
  }
  return apresentarProjetos;
}

/** Conexões: apresenta permissões mínimas e instruções oficiais de configuração de cada serviço. */
// Permissões que o token precisa ter, com os nomes exatos das telas de cada serviço, para a pessoa não gerar um token incompleto.
const permissoesDoToken={
  github:{onde:'GitHub › Settings › Developer settings › Personal access tokens › Fine-grained tokens › Generate new token. Em Repository access, escolha só os repositórios que o Prumo vai usar.',
    itens:[['Issues','Read and write','listar issues e publicar bug ou melhoria (sem escrita, o GitHub descarta os rótulos)'],['Contents','Read-only','branches, commits e arquivos de teste; Read and write só para criar branch e gravar teste'],['Pull requests','Read-only','ver Pull Requests; Read and write só para abrir PR'],['Actions','Read-only','ver pipelines e execuções'],['Secrets','Read-only (opcional)','o guia do CI/CD confere sozinho se o segredo existe (só os nomes, nunca os valores)'],['Metadata','Read-only','obrigatória; o GitHub marca sozinho']]},
};
function blocoPermissoes(servico){
  const p=permissoesDoToken[servico];if(!p)return null;
  return h('div',{class:'cx-permissoes',id:'conexao-permissoes'},
    h('strong',{},'Permissões do token'),
    h('p',{class:'suave'},p.onde),
    h('ul',{},p.itens.map(([nome,nivel,para])=>h('li',{},h('span',{class:'cx-perm-nome'},nome),nivel!=='—'?chipCx(nivel,nivel.includes('write')?'aviso':null):null,h('span',{class:'suave'},para)))));
}

