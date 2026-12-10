/** Valida e configura os formulários de conexão Jira, Qase e GitHub. */
'use strict';
/** Conexões: apresenta o formulário Qase, Jira ou GitHub e solicita validação ao backend. */
function criarAberturaFormularioConexao({el,novo,form,limparPrevia,fecharPainel,apresentarProjetos,servicoFixo=false,aoConectar=null,vinculando=false,comProjeto=false}){
  function abrirPainel(servico,ancora){
    const tipo=h('select',{id:'conexao-servico','aria-label':'Serviço'},servicosConexao.map(([v,n])=>h('option',{value:v},n)));
    tipo.value=servico;
    const nome=campoPlataforma('Nome da conexão',{id:'conexao-nome',maxlength:100});
    const instancia=campoPlataforma('Nome do site Jira',{id:'conexao-instancia',placeholder:'empresa  (de empresa.atlassian.net)',maxlength:300});
    const usuario=campoPlataforma('E-mail da sua conta Atlassian',{id:'conexao-usuario',type:'email',placeholder:'o e-mail com que você entra no Jira'});
    const token=campoPlataforma('Token de acesso',{id:'conexao-token',type:'password',autocomplete:'off',maxlength:6000,'aria-label':'Token de acesso'});
    const tituloToken=h('span',{id:'conexao-token-titulo'});
    token.no.replaceChildren(tituloToken,token.input);
    const titulo=h('strong',{class:'cx-painel-titulo'});const ajuda=h('span',{id:'conexao-descricao'});
    const especificos=h('div',{id:'conexao-campos-especificos',class:'cx-campos'});
    const acoes=h('div',{id:'conexao-acoes',class:'cx-acoes'});
    const permissoes=h('div',{});
    const listaQase=h('div',{id:'conexao-qase-projetos'});
    const saidaQase=h('div',{id:'qase-conexao-resultado',role:'status','aria-live':'polite'});
    const autorizacaoGithub=h('div',{id:'github-autorizacao',role:'status','aria-live':'polite'});
    const camposCredencial=h('div',{id:'cx-campos-credenciais',class:'cx-form'},especificos,permissoes,token.no);
    const destinoCampos=h('div',{id:'cx-campos-padrao'},camposCredencial);
    const tituloAvancado=h('summary',{},'Configuração avançada · usar token manualmente');
    const DICA_AVANCADA='Use esta opção somente se a autorização pelo navegador não estiver disponível.';
    const dicaAvancada=h('p',{class:'suave'},DICA_AVANCADA);
    const acoesManuais=h('div',{class:'cx-acoes'});
    const avancadoGithub=h('details',{id:'github-token-avancado'},tituloAvancado,dicaAvancada,acoesManuais);
    let chamadaGithub=0;
    let chamadaAutorizacao=0;
    const concluido=()=>{if(aoConectar)void aoConectar();else void mostrar('projetos');};
    /** Mostra cada etapa da autorização pelo navegador (GitHub App ou Jira OAuth): igual em Windows, macOS e Linux, sem token na tela. */
    function mostrarAutorizacao(servico,dados,atual){
      const rotulo=servico==='jira'?'Jira':'GitHub';
      const status=h('p',{class:'suave'},'Aguardando a autorização no navegador...');
      if(dados.estado==='CONECTADO'){
        if(!dados.instalarAplicativo){concluido();return;}
        autorizacaoGithub.replaceChildren(
          h('p',{},'Conta GitHub conectada. Falta escolher em quais repositórios o Prumo QA pode ler: o GitHub só mostra os repositórios onde o aplicativo foi instalado.'),
          botao('Escolher repositórios no GitHub',async()=>{const r=await api.abrirCadastroExterno('github');if(!r?.ok)avisar('Não foi possível abrir o navegador.',true);},'github-instalar'),
          botao('Já escolhi, continuar',concluido,'github-instalado'));
        return;
      }
      if(dados.estado==='ESCOLHER_SITE'){
        autorizacaoGithub.replaceChildren(h('p',{},'Em qual site Jira você quer conectar?'),
          ...(dados.sites||[]).map(site=>botao(site.nome+' · '+site.url.replace('https://',''),async()=>{
            const r=await api.autorizacaoEscolherSite(site.id).catch(e=>({ok:false,error:'RENDERER: '+(e?.message||e)}));
            if(atual!==chamadaAutorizacao)return;
            if(!r?.ok){autorizacaoGithub.replaceChildren(h('p',{class:'cx-erro'},textoDoErro(r,'Não foi possível conectar este site.')));return;}
            mostrarAutorizacao(servico,r.data,atual);
          },'jira-site-'+site.id)));
        return;
      }
      if(dados.estado==='ERRO'){
        autorizacaoGithub.replaceChildren(h('p',{class:'cx-erro'},dados.mensagem||'Não foi possível conectar '+rotulo+'.'));
        if(dados.indisponivel)avancadoGithub.open=true;
        return;
      }
      if(dados.estado!=='AGUARDANDO'){
        autorizacaoGithub.replaceChildren(h('p',{class:'cx-erro'},'Autorização '+(dados.estado==='EXPIRADO'?'expirada':dados.estado==='NEGADO'?'recusada':'cancelada')+'. Nada foi conectado.'));
        return;
      }
      autorizacaoGithub.replaceChildren(
        h('p',{},'O navegador abriu a página do '+rotulo+'. Autorize o Prumo QA e volte para cá: a conexão termina sozinha.'),
        h('div',{class:'cx-passo-linha'},status,infoCx(servico==='jira'?'Você escolhe os sites que o Prumo pode acessar. A escrita no Jira continua desligada até você habilitá-la por projeto.':'Você escolhe os repositórios que o Prumo pode ler. A escrita no GitHub continua desligada até você habilitá-la por projeto.')),
        botao('Cancelar autorização',async()=>{chamadaAutorizacao++;await api.autorizacaoEstado(true);autorizacaoGithub.replaceChildren();},'autorizacao-cancelar'));
      const consultar=async()=>{
        if(atual!==chamadaAutorizacao||!form.isConnected)return;
        const r=await api.autorizacaoEstado().catch(()=>null);
        if(atual!==chamadaAutorizacao)return;
        if(!r?.ok){status.textContent='Não foi possível confirmar a conexão. Tente novamente.';return;}
        if(r.data.estado==='AGUARDANDO'){setTimeout(consultar,2000);return;}
        mostrarAutorizacao(servico,r.data,atual);
      };
      setTimeout(consultar,1500);
    }
    /** Erro do núcleo chega como texto "CODIGO: explicação" (ou objeto); mostra a explicação e deixa o código visível para o suporte. */
    const textoDoErro=(r,padrao)=>{const e=r?.error;const t=String(typeof e==='string'?e:e?.message||'').trim();if(!t)return padrao;const m=/^([A-Z][A-Z0-9_]{2,63})(?::\s*(.*))?$/s.exec(t);return m?(m[2]?m[2]+' ':padrao+' ')+'('+m[1]+')':t;};
    async function autorizarPeloNavegador(servico){
      const atual=++chamadaAutorizacao;chamadaGithub++;
      autorizacaoGithub.replaceChildren(DS.carregando('Abrindo o navegador...'));
      const r=await api.autorizarServico(servico).catch(e=>({ok:false,error:'RENDERER: '+(e?.message||e)}));
      if(atual!==chamadaAutorizacao)return;
      // Sem o serviço central configurado, o GitHub volta ao caminho do Git Credential Manager (Windows) e o Jira, ao token manual.
      if(r?.ok&&r.data.estado==='ERRO'&&r.data.indisponivel&&servico==='github')return conectarPeloGithub();
      if(!r?.ok){autorizacaoGithub.replaceChildren(h('p',{class:'cx-erro'},textoDoErro(r,'Não foi possível iniciar a conexão.')));return;}
      mostrarAutorizacao(servico,r.data,atual);
    }
    async function conectarPeloGithub(usuarioGitHub){
      const atual=++chamadaGithub;
      autorizacaoGithub.replaceChildren(DS.carregando('Conectando à conta GitHub do Windows...'));
      const resposta=await api.githubConectar(usuarioGitHub).catch(()=>null);
      if(atual!==chamadaGithub)return;
      if(!resposta?.ok){
        autorizacaoGithub.replaceChildren(h('p',{class:'cx-erro'},
          textoDoErro(resposta,'Não foi possível iniciar a conexão. Se o Git Credential Manager não estiver instalado, peça à Administração a configuração OAuth uma única vez.')));
        return;
      }
      function escolherConta(contas){
        autorizacaoGithub.replaceChildren(
          h('p',{},'Selecione qual conta GitHub deste computador deseja vincular ao Prumo:'),
          ...contas.map(conta=>botao('Usar '+conta,()=>conectarPeloGithub(conta))));
      }
      const dados=resposta.data;
      if(dados.estado==='ESCOLHER_CONTA'){escolherConta(dados.contas||[]);return;}
      if(dados.estado==='CONECTADO'){if(aoConectar)void aoConectar();else void mostrar('projetos');return;}
      if(dados.estado==='ERRO'){
        autorizacaoGithub.replaceChildren(h('p',{class:'cx-erro'},dados.mensagem||'Não foi possível conectar a conta GitHub.'));
        return;
      }
      const status=h('p',{class:'suave'},'Conectando com segurança...');
      autorizacaoGithub.replaceChildren(
        h('p',{},'O Prumo usará a conta GitHub autorizada neste Windows. Se necessário, o Git Credential Manager abrirá o navegador.'),
        h('p',{class:'suave'},'Confira as permissões: a credencial pode permitir acesso amplo aos repositórios. A escrita do Prumo permanece desligada até você habilitá-la por projeto.'),
        status,
        botao('Cancelar autorização',async()=>{chamadaGithub++;await api.githubConexaoEstado(true);autorizacaoGithub.replaceChildren();})
      );
      async function consultar(){
        if(atual!==chamadaGithub||!form.isConnected)return;
        const r=await api.githubConexaoEstado().catch(()=>null);
        if(atual!==chamadaGithub)return;
        if(!r?.ok){status.textContent='Não foi possível confirmar a conexão. Tente novamente.';return;}
        const situacao=r.data;
        if(situacao.estado==='AGUARDANDO'){
          status.textContent='Aguardando a conta GitHub...';
          setTimeout(consultar,2000);
        }else if(situacao.estado==='CONECTADO'){
          status.textContent='Conta do GitHub conectada com sucesso.';
          if(aoConectar)void aoConectar();else void mostrar('projetos');
        }else if(situacao.estado==='ESCOLHER_CONTA')escolherConta(situacao.contas||[]);
        else if(situacao.estado==='ERRO')status.textContent=situacao.mensagem||'Não foi possível concluir a conexão.';
        else status.textContent='Autorização '+(situacao.estado==='EXPIRADO'?'expirada':situacao.estado==='NEGADO'?'recusada':'cancelada')+'.';
      }
      setTimeout(consultar,1500);
    }
    let falaDoJira=null;
    let detalhesJira=null;
    let resumoDoJira=()=>{};
    const passo=(n,rotulo,...conteudo)=>h('div',{class:'cx-passo','data-passo':String(n)},h('span',{class:'cx-passo-n','aria-hidden':'true'},String(n)),h('div',{class:'cx-passo-corpo'},h('strong',{},rotulo),...conteudo));
    /** "empresa" ou link do Jira (empresa.atlassian.net/...): só o nome do site interessa; endereço que não seja isso não é site e é recusado antes da conexão. */
    const nomeDoSiteJira=texto=>{
      const v=String(texto||'').trim().toLowerCase();
      if(/^[a-z0-9][a-z0-9-]{0,62}$/.test(v))return v;
      const m=/^(?:https?:\/\/)?([a-z0-9][a-z0-9-]{0,62})\.atlassian\.net(?:[/?#].*)?$/.exec(v);
      return m?m[1]:'';
    };
    let chamadaQase=0;
    function trocar(){
      chamadaQase++;void limparPrevia();listaQase.replaceChildren();saidaQase.replaceChildren();token.input.value='';
      instancia.input.value='';usuario.input.value='';
      token.no.replaceChildren(tituloToken,token.input);
      const qase=tipo.value==='qase', github=tipo.value==='github';
      chamadaGithub++;chamadaAutorizacao++;
      autorizacaoGithub.replaceChildren();
      const jira=tipo.value==='jira';
      // GitHub e Jira: autorização no navegador como caminho principal; o token manual fica em Configuração avançada.
      if(github){avancadoGithub.replaceChildren(tituloAvancado,dicaAvancada,camposCredencial,acoesManuais);avancadoGithub.hidden=false;avancadoGithub.open=false;destinoCampos.replaceChildren();if(!nome.input.value)nome.input.value='GitHub';}
      else if(!jira){destinoCampos.replaceChildren(camposCredencial);avancadoGithub.hidden=true;}
      titulo.textContent=qase?(vinculando?'Conectar o Qase':'Trazer projetos do Qase'):'Conectar o '+(servicosConexao.find(x=>x[0]===tipo.value)?.[1]||tipo.value);
      especificos.replaceChildren(...(qase||jira?[]:[nome.no]),...(jira?[instancia.no,usuario.no]:[]));
      ajuda.replaceChildren(...(qase?[h('span',{class:'cx-fala'},vinculando?(comProjeto?'Cole seu token e eu conecto o Qase a este projeto.':'Cole seu token e eu conecto o Qase.'):'Cole seu token e eu mostro seus projetos.'),
        infoCx('O token fica só no cofre deste computador e só depois da sua confirmação. Ele herda o seu papel no Qase: leitura para ver projetos, casos, suites, runs e defeitos; escrita para criar casos, defeitos e runs e publicar resultados.')]
        :jira?[falaDoJira=h('span',{class:'cx-fala'},'Autorize no navegador e escolha o site. Sem token.'),
          infoCx('A escrita no Jira fica desligada até você ligá-la por projeto.')]
        :[infoCx('Autorize sua conta no navegador e escolha o repositório. Não precisa gerar nem colar um token.')]));
      permissoes.replaceChildren(...(qase||jira?[]:[blocoPermissoes(tipo.value)].filter(Boolean)));
      tituloToken.textContent=qase||jira?'':'Token pessoal do GitHub (PAT)';
      tituloAvancado.textContent=jira?'Prefiro usar um token de API':'Configuração avançada · usar token manualmente';
      dicaAvancada.textContent=DICA_AVANCADA;
      token.input.placeholder=qase?'Seu token do Qase':'Cole o token de acesso';
      acoesManuais.replaceChildren(...(github?[salvarManual]:[]));
      let botaoJira=null;
      if(qase){
        // Três passos, um de cada vez: pegar o token, colar, escolher. Depois de verificado, o token some da tela.
        const passos=h('div',{id:'qase-passos',class:'cx-passos'});
        const verificado=h('div',{id:'qase-verificado',class:'cx-verificado',hidden:true},h('span',{},'✓ Token verificado e já apagado da tela.'),
          botao('Usar outro token',async()=>{await limparPrevia();listaQase.replaceChildren();voltar();},'qase-outro-token'));
        const voltar=()=>{passos.hidden=false;verificado.hidden=true;token.input.focus?.();};
        const conectarQase=primaria(botao(vinculando?'Conectar':'Ver meus projetos',async()=>{
          saidaQase.replaceChildren();
          const valor=tokenColadoDoQase(token.input.value);
          token.input.value=valor;
          if(!valor){saidaQase.replaceChildren(h('p',{class:'cx-erro'},'Cole o token do Qase primeiro.'));token.input.focus?.();return;}
          // O próprio botao() já desliga o botão durante a ação (evita clique duplo); conferir disabled aqui bloqueava toda consulta.
          const chamada=++chamadaQase;
          try{
            const resposta=await api.qasePrever(valor);
            // A pessoa trocou de serviço enquanto o Qase respondia: a prévia não é mais de ninguém, então é descartada.
            if(chamada!==chamadaQase||tipo.value!=='qase'){if(resposta?.ok)await api.qaseCancelar(resposta.data.previaId);return;}
            if(!resposta?.ok){saidaQase.replaceChildren(h('p',{class:'cx-erro'},mensagemFalhaQase(resposta?.error,valor.length)));return;}
            if(vinculando){
              // Dentro de um projeto do Prumo: só conecta a conta; quem escolhe o projeto do Qase (um só) é a tela seguinte.
              const conta=await api.qaseConectar(resposta.data.previaId);
              if(chamada!==chamadaQase||tipo.value!=='qase')return;
              if(!conta?.ok){saidaQase.replaceChildren(h('p',{class:'cx-erro'},mensagemFalhaQase(conta?.error)));return;}
              token.input.value='';concluido();return;
            }
            token.input.value='';
            passos.hidden=true;verificado.hidden=false;
            apresentarProjetos(resposta.data,listaQase,voltar);
          }catch{
            saidaQase.replaceChildren(h('p',{class:'cx-erro'},'Não consegui concluir a consulta. Tente de novo. Nada foi salvo.'));
          }
        },'qase-conectar'));
        const abrirQase=botao('Abrir o Qase',async()=>{
          const r=await api.abrirCadastroExterno('qase');
          if(!r?.ok)avisar('Não consegui abrir o navegador. Confira sua conexão.',true);
        },'integracao-abrir-qase');
        passos.append(
          passo(1,'Pegue seu token',h('div',{class:'cx-passo-linha'},abrirQase,h('span',{class:'suave'},'Perfil › API tokens › criar token'))),
          passo(2,'Cole aqui',h('div',{class:'cx-passo-linha cx-passo-token'},token.input,conectarQase)));
        destinoCampos.replaceChildren(passos,verificado);
      }
      acoes.replaceChildren(...(github
        ?[primaria(botao('Conectar com GitHub',()=>autorizarPeloNavegador('github'),'github-autorizar'))]
        :qase?[]
        :[botaoJira=primaria(botao('Conectar com Jira',()=>autorizarPeloNavegador('jira'),'jira-autorizar'))]),
        botao('Cancelar',fecharPainel));
      // O Qase não tem OAuth público (passo 1 acima). O Jira por token também é em passos: gerar, colar e, só se faltar, confirmar site e e-mail.
      if(jira){
        const abrirJira=botao('Abrir a página de tokens da Atlassian',async()=>{
          const r=await api.abrirCadastroExterno('jira');
          if(!r?.ok)avisar('Não consegui abrir o navegador. Confira sua conexão.',true);
        },'integracao-abrir-jira');
        const resumoJira=h('summary',{},'Site do Jira');
        const dadosJira=h('details',{id:'jira-dados',class:'cx-jira-dados'},resumoJira,instancia.no);
        const atualizarResumoJira=()=>{
          const site=nomeDoSiteJira(instancia.input.value);
          resumoJira.textContent=site?'Site '+site+'  (alterar)':'Site não achado? Digite o nome dele';
        };
        instancia.input.oninput=atualizarResumoJira;
        detalhesJira=dadosJira;resumoDoJira=atualizarResumoJira;dadosJira.open=false;atualizarResumoJira();
        avancadoGithub.replaceChildren(tituloAvancado,dicaAvancada,h('div',{class:'cx-passos'},
          passo(1,'Gere seu token',abrirJira),
          passo(2,'Cole aqui',usuario.no,h('div',{class:'cx-passo-linha cx-passo-token'},token.input,salvarJira)),
          dadosJira));
        avancadoGithub.hidden=false;avancadoGithub.open=false;destinoCampos.replaceChildren();
        void preencherJiraConhecido(dadosJira,atualizarResumoJira);
      }
      if(jira){if(typeof api.autorizacaoDisponivel==='function')botaoJira.hidden=true;void checarDisponibilidade('jira',botaoJira);}
    }
    /** Site e e-mail do Jira vêm de uma conexão anterior ou da conta do Prumo; quando os dois são conhecidos, só o token precisa ser colado. */
    async function preencherJiraConhecido(detalhes,atualizar){
      const r=typeof api.servicos==='function'?await api.servicos().catch(()=>null):null;
      if(tipo.value!=='jira')return;
      const antiga=[...(r?.ok&&Array.isArray(r.data)?r.data:[])].reverse().find(c=>c.servico==='jira'&&c.ativa&&c.usuario&&c.instancia);
      if(!antiga)return;
      if(!instancia.input.value)instancia.input.value=nomeDoSiteJira(antiga.instancia);
      if(!usuario.input.value)usuario.input.value=antiga.usuario;
      atualizar();
      detalhes.open=false;
    }
    /** Pergunta ao serviço do Prumo se o aplicativo oficial do Jira já está ativo; se não, mostra direto o caminho por token, sem botão que falha. */
    async function checarDisponibilidade(servico,botaoNavegador){
      if(typeof api.autorizacaoDisponivel!=='function')return;
      const r=await api.autorizacaoDisponivel().catch(()=>null);
      if(tipo.value!==servico)return;
      // Não deu para perguntar (sessão, rede): na dúvida o botão aparece e a própria tentativa explica o que houve.
      if(!r?.ok||r.data?.[servico]){botaoNavegador.hidden=false;return;}
      botaoNavegador.hidden=true;
      avancadoGithub.open=true;
      if(falaDoJira)falaDoJira.textContent='A conexão pelo navegador não está ativa neste ambiente. Conecte com um token de API.';
      dicaAvancada.textContent='';
    }
    tipo.addEventListener('change',trocar);
    const salvarManual=primaria(botao('Validar e guardar token',async()=>{
      const dados={servico:'github',nome:nome.input.value.trim(),token:token.input.value};
      try{const resultado=await chamar(()=>api.servicoAdicionar(dados));if(resultado&&!resultado.canceled){if(aoConectar)void aoConectar();else void mostrar('projetos');}}
      finally{token.input.value='';dados.token='';}
    },'github-token-salvar'));
    /** Erros do Jira em português claro; o código técnico só aparece quando não há explicação melhor. */
    const mensagemFalhaJira=erro=>{
      const codigo=/^[A-Z][A-Z0-9_]{2,70}/.exec(String(erro||''))?.[0]||'';
      const mensagens={
        SERVICE_DESTINATION_BLOCKED:'Não reconheci o site. Use o endereço que você abre no navegador, como empresa.atlassian.net.',
        SERVICE_NOT_FOUND:'Não achei esse site no Jira. Confira o nome do site.',
        CREDENTIAL_INVALID_OR_EXPIRED:'O Jira não aceitou o e-mail e o token. Confira o e-mail da sua conta Atlassian ou gere outro token.',
        SERVICE_PERMISSION:'Essa conta não tem permissão de ver projetos no Jira.',
        JIRA_EMAIL_REQUIRED:'Informe o e-mail da sua conta Atlassian.',
        CONNECTION_DUPLICATE:'Esse Jira já está conectado. Escolha o projeto nele.',
        SERVICE_UNAVAILABLE:'Não consegui falar com o Jira. Confira sua conexão e tente de novo.',
        SERVICE_TIMEOUT:'O Jira demorou demais. Tente de novo.',
        CREDENTIAL_PROTECTION_UNAVAILABLE:'O cofre do sistema não está disponível, então não consigo guardar o token.'
      };
      return mensagens[codigo]||'Não consegui conectar o Jira. Confira os dados e tente de novo.';
    };
    const salvarJira=primaria(botao('Conectar',async()=>{
      saidaQase.replaceChildren();
      const aviso=(texto,campo)=>{if(detalhesJira&&campo===instancia.input)detalhesJira.open=true;saidaQase.replaceChildren(h('p',{class:'cx-erro'},texto));campo?.focus?.();};
      if(!token.input.value.trim())return aviso('Cole o token primeiro. Em "Gere seu token" está o caminho para criá-lo.',token.input);
      let site=instancia.input.value.trim(),email=usuario.input.value.trim();
      if(site&&!nomeDoSiteJira(site))return aviso('Não reconheço esse endereço de site. Digite só o nome do seu site (o que vem antes de .atlassian.net), como empresa.',instancia.input);
      site=nomeDoSiteJira(site);
      // Só o token: o núcleo procura o site pelo e-mail e pelas conexões que você já tem, e o próprio Jira confirma. Site e e-mail só são pedidos se não achar.
      if(!(site&&email)){
        saidaQase.replaceChildren(h('p',{class:'suave'},'Procurando o seu Jira…'));
        const d=await api.jiraDescobrir(token.input.value,email||undefined).catch(()=>null);
        if(!d?.ok)return aviso('Não consegui procurar o seu Jira agora. Confira sua conexão e tente de novo.');
        const achado=d.data;
        if(!achado.achou){
          if(achado.motivo==='CREDENCIAL_RECUSADA'){if(detalhesJira)detalhesJira.open=true;return aviso('O Jira não aceitou esse e-mail com o token. Confira o e-mail da conta Atlassian em que você criou o token (pode ser diferente do e-mail do Prumo) ou digite o nome do seu site abaixo.',usuario.input);}
          return email
            ?aviso('Não achei o seu site Jira pelo e-mail. Digite o nome dele (o que vem antes de .atlassian.net) e clique em Conectar.',instancia.input)
            :aviso('A Atlassian não diz de quem é o token, então preciso do e-mail da conta onde você o criou (pode ser diferente do e-mail do Prumo). Digite acima: com ele eu acho o site sozinho.',usuario.input);
        }
        site=achado.site;email=achado.usuario;instancia.input.value=site;usuario.input.value=email;resumoDoJira();
        saidaQase.replaceChildren();
      }
      const dados={servico:'jira',nome:'Jira · '+(nomeDoSiteJira(site)||'site'),token:token.input.value,instancia:site,usuario:email};
      salvarJira.disabled=true;
      saidaQase.replaceChildren(h('p',{class:'suave',role:'status'},'Conectando ao Jira… pode levar alguns segundos.'));
      try{
        const r=await api.servicoAdicionar(dados).catch(()=>null);
        if(!r?.ok)return aviso(mensagemFalhaJira(r?.error));
        // Em erro o token fica no campo (corrigir um caractere não obriga a colar tudo de novo); no sucesso ele some.
        if(!r.data?.canceled){token.input.value='';concluido();}
      }finally{dados.token='';salvarJira.disabled=false;}
    },'conexao-salvar'));
    form.replaceChildren(h('div',{class:'cx-painel-cab'},titulo,ajuda,servicoFixo?null:h('label',{class:'cx-servico-sel'},'Serviço ',tipo)),
      h('div',{class:'cx-form'},autorizacaoGithub,destinoCampos,avancadoGithub,acoes),saidaQase,listaQase);
    trocar();
    if(ancora)ancora.after?.(form);else novo.parentNode?.after?.(form);
    if(!form.parentNode&&el.append)el.append(form);
    form.scrollIntoView?.({behavior:'smooth',block:'nearest'});
    // Primeiro campo do formulário (nome/endereço); no Qase só existe o token.
    (especificos.querySelector?.('input')||token.input).focus?.();
  }
  return abrirPainel;
}

/**
 * O token do Qase é copiado de uma página web e chega com sobra: espaços, quebras de linha, caracteres
 * invisíveis ou o mesmo token repetido (colar mais de uma vez no campo). O Qase responde 401 a qualquer
 * sobra, então o valor é reduzido ao token em si antes de sair do Prumo.
 */
function tokenColadoDoQase(texto) {
  const limpo=String(texto??'').replace(/[\s\u00a0\u200b-\u200d\ufeff]+/g,'');
  // Só um bloco sem repetição interna é tratado como o token: um token periódico de verdade nunca é encurtado.
  const periodo=s=>{for(let p=1;p*2<=s.length;p++)if(s.length%p===0&&s===s.slice(0,p).repeat(s.length/p))return p;return s.length;};
  for(let partes=2;partes<=8;partes++){
    if(limpo.length%partes)continue;
    const bloco=limpo.slice(0,limpo.length/partes);
    if(bloco.length>=32&&periodo(bloco)===bloco.length&&limpo===bloco.repeat(partes))return bloco;
  }
  return limpo;
}
