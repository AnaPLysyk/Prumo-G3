/** Guia do CI/CD gratuito, usado pela IDE (Pipelines) e por Projetos › Conexões: o que cada modo da conexão libera, por que o gate pede um token à parte e o passo a passo para guardá-lo no GitHub. */
'use strict';
(() => {
  const vinc = (e, servico) => (e?.vinculos || []).find((v) => v.servico === servico);

  const CANAL_PUBLICO = 'AnaPLysyk/Prumo-QA-Releases'; // repositório público do gate gratuito (docs/RELEASE.md)

  /** Guia "?" da IDE: o que cada modo da conexão libera, por que o CI/CD gratuito pede um token à parte e o passo a passo. */
  function comoFunciona(comPassos = true, e = null, executarNaIde = true) {
    const item = (ok, texto) => h('li', { class: 'ds-guia-item', 'data-ok': ok ? 'sim' : 'nao', 'aria-label': tr(texto) + ': ' + tr(ok ? 'liberado' : 'não liberado') }, h('span', { class: 'ds-guia-marca', 'aria-hidden': 'true' }, ok ? '✓' : '—'), h('span', {}, tr(texto)));
    const modo = (icone, titulo, sub, itens) => h('div', { class: 'ds-guia-modo' }, h('div', { class: 'ds-guia-modo-cab' }, h('span', { class: 'ds-guia-icone', 'aria-hidden': 'true' }, icone), h('div', {}, h('strong', {}, tr(titulo)), h('p', { class: 'ds-guia-sub' }, tr(sub)))), h('ul', { class: 'ds-guia-itens' }, itens));
    const no = (icone, titulo, sub) => h('div', { class: 'ds-guia-no' }, h('span', { class: 'ds-guia-icone', 'aria-hidden': 'true' }, icone), h('strong', {}, tr(titulo)), h('span', { class: 'ds-guia-sub' }, tr(sub)));
    const seta = (texto, seta) => h('div', { class: 'ds-guia-seta' }, h('span', {}, tr(texto)), h('span', { class: 'ds-guia-linha', 'aria-hidden': 'true' }, seta));
    DS.modal('Como funciona', [
      h('div', { id: 'como-funciona' },
        h('h3', { class: 'ds-guia-h' }, tr('O que cada modo da conexão libera')),
        h('div', { class: 'ds-guia-modos' },
          modo('👁', 'Só ver', 'Projetos › Conexões', [item(true, 'Ver repositórios e arquivos'), item(true, 'Ver as execuções do CI/CD'), item(true, 'Baixar uma cópia (clonar) para a IDE'), item(false, 'Enviar código ao GitHub'), item(false, 'Executar workflows'), item(false, 'Abrir Pull Request e issue')]),
          modo('✎', 'Integrado', 'Projetos › Conexões', [item(true, 'Tudo do Só ver'), item(true, 'Enviar código ao GitHub'), item(true, 'Executar e cancelar workflows'), item(true, 'Criar branch, Pull Request e issue')])),
        h('p', { class: 'ds-guia-sub' }, tr('Sempre com a sua confirmação. Nenhum dos dois pede token: o login é pelo navegador.')),
        h('h3', { class: 'ds-guia-h' }, tr('Por que o CI/CD gratuito pede um token à parte?')),
        h('div', { class: 'ds-guia-mapa' }, no('💻', 'Seu computador', 'Prumo e IDE'), seta('Conexão do projeto', '→'), no('🐙', 'GitHub', 'o código'), seta('Token do gate', '←'), no('☁', 'Servidores do CI/CD', 'rodam o gate')),
        h('p', { class: 'ds-guia-texto' }, tr('O gate gratuito roda no repositório público, e o token automático do GitHub só enxerga o repositório onde o workflow roda. Por isso ele precisa de um token só de leitura para o código privado, guardado no GitHub (segredo do repositório), nunca no Prumo. Rodando no próprio repositório privado, o código principal não precisaria dele.')),
        h('h3', { class: 'ds-guia-h' }, tr('Gratuito e pago no GitHub Actions')),
        h('div', { class: 'ds-guia-modos' },
          modo('🆓', 'Gratuito', 'Actions no repositório público', [item(true, 'Runners padrão num repositório público não reduzem a franquia da conta (a documentação nunca escreve "ilimitado").'), item(true, 'Ambiente com revisor obrigatório no público também é gratuito.')]),
          modo('💳', 'Pago', 'Actions no repositório privado', [item(false, 'Cada job no privado consome a franquia do plano: 2.000 minutos/mês no Free (pricing), hoje expressos na cobrança como US$ 12 de compute incluído.')])),
        h('p', { class: 'ds-guia-sub' }, tr('Valem nos dois: 20 jobs concorrentes no Free, 6 horas por job, 256 jobs de matrix, 500 MB de artefatos, 10 GB de cache e 90 dias de retenção. Para rodar código de terceiros, prefira o próprio repositório privado: a documentação do GitHub não decide esse caso.')),
        comPassos ? h('h3', { class: 'ds-guia-h' }, tr('Passo a passo')) : null,
        comPassos ? guiaDoCanalPublico(CANAL_PUBLICO, { dentroDoGuia: true, e, executarNaIde }) : null),
      DS.rodape(DS.acao('Fechar', () => DS.fecharModal(), { primaria: true }))], { tamanho: 'lg' });
  }
  const botaoComoFunciona = (e) => DS.acao('Como funciona', () => comoFunciona(true, e), { id: 'pipe-como-funciona', compacto: true, primaria: true });
  const guiaDaIde = (e) => ({ rotulo: 'Guia: como funciona e passo a passo', fn: () => comoFunciona(true, e) });

  /**
   * Passo a passo do canal público (gate gratuito no repositório público): sem o segredo o primeiro passo falha com "Falta o segredo
   * VARIAVEL_DO_PRUMO". Faixa fixa no topo do editor com só o essencial (2 passos + rodar); token e segredos só a pessoa cria,
   * e as caixas "Já fiz" ficam neste computador. Senha do log e ambiente de publicação são opcionais e ficam recolhidos.
   */
  function guiaDoCanalPublico(repo, { dentroDoGuia = false, e = null, executarNaIde = true } = {}) {
    const chave = 'prumo.guia-canal.' + repo; let mem = { feitos: [], aberto: null };
    try { mem = { ...mem, ...JSON.parse(localStorage.getItem(chave) || '{}') }; } catch { /* guia sem memória: vale só nesta tela */ }
    const guardar = () => { try { localStorage.setItem(chave, JSON.stringify(mem)); } catch { /* idem */ } };
    const dono = repo.split('/')[0], base = 'https://github.com/' + repo + '/settings/';
    const novoToken = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Prumo gate leitura', description: 'Leitura do código para o gate do Prumo QA', target_name: dono, expires_in: '30', contents: 'read' });
    const link = (href, texto) => h('a', { class: 'ds-guia-botao', href, target: '_blank', rel: 'noopener noreferrer' }, tr(texto) + ' ↗');
    const chipDoNome = (nome) => h('div', { class: 'ds-guia-nome' }, h('code', {}, nome), DS.acao('Copiar nome', async () => { try { await navigator.clipboard.writeText(nome); avisar(tr('Nome copiado. Cole no campo Name.')); } catch { avisar(tr('Não foi possível copiar; digite o nome exatamente assim.'), true); } }, { compacto: true, id: 'guia-canal-copiar-nome' }));
    const raiz = h('div', { id: dentroDoGuia ? null : 'guia-canal-publico', class: 'ds-guia' });
    // Só dá para conferir quando o projeto em exibição é o dono do repositório do gate; a leitura traz só os NOMES dos segredos (nunca os valores).
    const podeConferir = !!e && vinc(e, 'github')?.recurso?.chave === repo;
    let segredos = null; // null = ainda não sei | { nomes } | { erro }
    async function conferir() {
      if (!podeConferir) return;
      const r = await api.servicoConsultar(e.id, 'github', 'segredos');
      segredos = r.ok ? { nomes: (Array.isArray(r.data.dados) ? r.data.dados : []).map((x) => x.nome) } : { erro: true };
      if (raiz.isConnected) desenhar();
    }
    let digitado = ''; // só em memória, preservado entre redesenhos e apagado ao enviar
    async function guardarNoGithub() {
      const valor = digitado.trim();
      if (!/^\S{8,512}$/.test(valor)) { avisar(tr('Cole o token completo, sem espaços.'), true); return; }
      digitado = '';
      desenhar();
      const x = await executarOperacao(e, 'github.gravar_segredo', { nome: 'VARIAVEL_DO_PRUMO', valor, pedido: crypto.randomUUID() });
      if (x && x.estado === 'CONFIRMADA') await conferir();
      else if (x) avisar(tr('Se o GitHub recusou, a conexão precisa poder gravar segredos (Secrets: Read and write). Você pode guardar pelo navegador, em "Prefiro guardar pelo navegador".'), true);
    }
    const formularioDoToken = () => h('div', { class: 'ds-guia-formtoken' },
      h('div', { class: 'ds-guia-token' },
        h('input', { type: 'password', id: 'guia-canal-token', value: digitado, autocomplete: 'off', spellcheck: false, 'aria-label': tr('Cole o token aqui'), placeholder: tr('Cole o token aqui'), oninput: (ev) => { digitado = ev.target.value; }, onkeydown: (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); void guardarNoGithub(); } } }),
        DS.acao('Guardar no GitHub', () => void guardarNoGithub(), { primaria: true, compacto: true, id: 'guia-canal-guardar' })),
      h('details', { class: 'ds-guia-opcional' }, h('summary', {}, tr('Prefiro guardar pelo navegador')), chipDoNome('VARIAVEL_DO_PRUMO'), link(base + 'secrets/actions/new?name=VARIAVEL_DO_PRUMO', 'Abrir no GitHub')));
    const aoVoltar = () => { if (!raiz.isConnected) { window.removeEventListener('focus', aoVoltar); return; } void conferir(); };
    function desenhar() {
      const achou = !!segredos?.nomes?.includes('VARIAVEL_DO_PRUMO');
      const feito = (i) => (segredos?.nomes ? achou && i <= 1 : mem.feitos.includes(i)); // conferido pelo GitHub, a detecção manda; sem ela, vale a marcação à mão
      const feitos = [0, 1].filter(feito).length;
      const aberto = mem.aberto ?? feitos < 2;
      const cab = h('div', { class: 'ds-guia-cab' },
        h('div', {}, h('strong', {}, tr('CI/CD gratuito: uma chave à parte, em 2 passos')), ' ', h('span', { class: 'ds-chip', id: 'guia-canal-contagem' }, tr('{n} de 2 feitos', { n: feitos }))),
        h('div', { class: 'ds-cab-acoes' }, dentroDoGuia ? null : DS.acao('Como funciona', () => comoFunciona(false, e), { id: 'pipe-como-funciona', compacto: true }), podeConferir ? DS.acao('Conferir agora', () => void conferir(), { compacto: true, id: 'guia-canal-conferir' }) : null, DS.acao(aberto ? 'Ocultar passo a passo' : 'Mostrar passo a passo', () => { mem.aberto = !aberto; guardar(); desenhar(); }, { compacto: true, id: 'guia-canal-alternar' })));
      if (!aberto) { raiz.replaceChildren(cab); return; }
      const passo = (n, titulo, texto, acao, indice, nomeDoSegredo) => h('li', { class: 'ds-guia-passo', 'data-passo': String(n), 'data-feito': indice != null && feito(indice) ? 'sim' : 'nao' },
        h('span', { class: 'ds-guia-num', 'aria-hidden': 'true' }, indice != null && feito(indice) ? '✓' : String(n)),
        h('div', { class: 'ds-guia-corpo' }, h('strong', {}, tr(titulo)), h('p', { class: 'ds-guia-texto' }, tr(texto)), nomeDoSegredo ? chipDoNome(nomeDoSegredo) : null, h('div', { class: 'ds-guia-acoes' }, acao,
          indice == null ? null : segredos?.nomes ? h('span', { class: 'ds-guia-feito', 'data-auto': achou ? 'sim' : 'nao' }, tr(achou ? 'Detectado automaticamente' : 'Ainda não encontrado')) : h('label', { class: 'ds-guia-feito' }, h('input', { type: 'checkbox', checked: mem.feitos.includes(indice), onchange: (ev) => { mem.feitos = ev.target.checked ? [...new Set([...mem.feitos, indice])] : mem.feitos.filter((x) => x !== indice); mem.aberto = null; guardar(); desenhar(); } }), h('span', {}, tr('Já fiz'))))));
      raiz.replaceChildren(cab,
        dentroDoGuia ? null : h('p', { class: 'ds-guia-sub' }, tr('O gate roda em outro repositório (o público, gratuito) e precisa de uma chave só de leitura para ver o código privado.')),
        h('ol', { class: 'ds-guia-passos' },
          passo(1, 'Criar o token', 'O GitHub pede o seu login. Escolha só Prumo-Qa e Prumo-QA-Lab e copie.', link(novoToken, 'Abrir no GitHub'), 0),
          podeConferir && !segredos?.nomes?.includes('VARIAVEL_DO_PRUMO')
            ? passo(2, 'Guardar no GitHub', 'Cole o token abaixo: o Prumo o grava no GitHub já criptografado, com o nome certo, e não guarda o valor.', formularioDoToken(), 1)
            : passo(2, 'Colar no segredo', 'O nome precisa ser exatamente este, senão o gate não encontra. Cole o token em Secret.', link(base + 'secrets/actions/new?name=VARIAVEL_DO_PRUMO', 'Abrir no GitHub'), 1, 'VARIAVEL_DO_PRUMO'),
          passo(3, 'Rodar o gate', 'Nada é publicado sem a sua aprovação.', executarNaIde
            ? DS.acao('Executar o gate…', () => document.getElementById('pipe-executar')?.click(), { primaria: true, compacto: true, id: 'guia-canal-executar' })
            : h('span', { class: 'ds-guia-sub' }, tr('Abra IDE › Pipelines CI/CD quando quiser executar.')), null)),
        achou ? h('p', { class: 'ds-guia-ok', id: 'guia-canal-ok' }, tr('Segredo VARIAVEL_DO_PRUMO encontrado: o gate já pode ser executado.')) : null,
        segredos?.nomes && !achou ? h('p', { class: 'ds-guia-aviso', id: 'guia-canal-aviso' }, segredos.nomes.length ? tr('Encontrei estes segredos: {lista}. O gate procura VARIAVEL_DO_PRUMO: crie um com esse nome (botão Copiar nome).', { lista: segredos.nomes.join(', ') }) : tr('Ainda não há segredos neste repositório. Crie o VARIAVEL_DO_PRUMO (botão Copiar nome).')) : null,
        segredos?.erro ? h('p', { class: 'ds-guia-aviso', id: 'guia-canal-sem-leitura' }, tr('Não consegui conferir sozinho: libere "Secrets: Read" na conexão do GitHub (Projetos › Conexões) e o Prumo passa a detectar isto automaticamente. Enquanto isso, marque os passos à mão.')) : null,
        h('details', { class: 'ds-guia-opcional' }, h('summary', {}, tr('Opcional, para depois')),
          h('ul', { class: 'ds-guia-itens' },
            h('li', {}, link(base + 'secrets/actions/new?name=VARIAVEL_DO_PRUMO', 'Senha do log cifrado'), ' ', h('span', { class: 'ds-guia-sub' }, tr('VARIAVEL_DO_PRUMO: sem ela, nenhum log de falha é guardado.'))),
            h('li', {}, link(base + 'environments/new', 'Ambiente publicacao'), ' ', h('span', { class: 'ds-guia-sub' }, tr('Só para publicar uma release: você como revisor obrigatório.'))))));
    }
    desenhar();
    if (podeConferir) { void conferir(); window.addEventListener('focus', aoVoltar); }
    return raiz;
  }

  /** Projetos › Conexões: abre o mesmo guia, já ligado ao projeto, para criar/colar o token sem passar pela IDE. */
  const abrirDoProjeto = (e) => comoFunciona(true, e, false);

  window.PrumoGuiaCiCd = Object.freeze({ CANAL_PUBLICO, comoFunciona, botaoComoFunciona, guiaDaIde, guiaDoCanalPublico, abrirDoProjeto });
})();
