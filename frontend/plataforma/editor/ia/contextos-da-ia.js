(() => {
  const PAGE_STORE = 'ana_portfolio_editor_v106';
  const AI_STORE = 'ana_portfolio_ai_contexts_v1';

  const lock = document.getElementById('portfolioLock');
  const backdrop = document.getElementById('editorBackdrop');
  const loginModal = document.getElementById('editorLogin');
  const loginClose = document.getElementById('editorLoginClose');
  const loginForm = document.getElementById('editorLoginForm');
  const userInput = document.getElementById('editorUser');
  const passInput = document.getElementById('editorPassword');
  const loginError = document.getElementById('editorLoginError');

  const studio = document.getElementById('editorStudio');
  const studioClose = document.getElementById('editorStudioMinimize');
  const relock = document.getElementById('editorRelockV82');
  const textToggle = document.getElementById('editorTextToggleV82');
  const moduleList = document.getElementById('editorModuleList');
  const addTextSectionButton = document.getElementById('editorAddTextSectionV201');
  const sectionProperties = document.getElementById('editorContentPropertiesV201');
  const sectionTitleInput = document.getElementById('editorSectionTitleV201');
  const sectionTextInput = document.getElementById('editorSectionTextV201');
  const saveSectionButton = document.getElementById('editorSaveSectionV201');
  const sectionSelectionStatus = document.getElementById('editorContentSelectionStatusV201');
  const siteIdentification = document.getElementById('editorSiteIdentificationV202');
  const siteTypeSelect = document.getElementById('editorWebsiteTypeV202');
  const siteSegmentSelect = document.getElementById('editorWebsiteSegmentV202');
  const customSegmentWrap = document.getElementById('editorCustomSegmentWrapV202');
  const customSegmentInput = document.getElementById('editorCustomSegmentV202');
  const saveButton = document.getElementById('editorSaveV82');
  const resetButton = document.getElementById('editorResetV82');
  const status = document.getElementById('editorStatusV82');
  const accentPicker = document.getElementById('editorAccentV82');
  const footerEl = document.getElementById('portfolioFooter');
  const footerTextEl = document.getElementById('portfolioFooterText');
  const contextButton = document.getElementById('editorContextOpenV82');
  const resizeHandle = document.getElementById('editorResizeHandleV93');

  const viewerThemeToggle = document.getElementById('viewerThemeToggleV100');
  const wordTools = document.getElementById('editorWordToolsV100');
  const wordTarget = document.getElementById('editorWordTargetV100');
  const fontDown = document.getElementById('editorFontDownV100');
  const fontUp = document.getElementById('editorFontUpV100');
  const fontSizeLabel = document.getElementById('editorFontSizeV100');
  const fontColor = document.getElementById('editorFontColorV100');
  const textReset = document.getElementById('editorTextResetV100');

  const identityNameInput = document.getElementById('editorIdentityNameV86');
  const areaInput = document.getElementById('editorAreaV99');
  const professionInput = document.getElementById('editorProfessionV91');
  const levelInput = document.getElementById('editorLevelV91');
  const companyInput = document.getElementById('editorCompanyV99');
  const companyCustomInput = document.getElementById('editorCompanyCustomV99');
  const companyCustomWrap = document.getElementById('editorCompanyCustomWrapV99');
  const identityPhotoInput = document.getElementById('editorIdentityPhotoInputV86');
  const identityPhoto = document.getElementById('editorIdentityPhotoV86');
  const identityPhotoEditButton = document.getElementById('editorPhotoEditV88');
  const cepInput = document.getElementById('editorCepV91');
  const cepStatus = document.getElementById('editorCepStatusV91');
  const addressPreviewInput = document.getElementById('editorAddressPreviewV91');
  const locationInput = document.getElementById('editorLocationV90');
  const emailInput = document.getElementById('editorEmailV90');
  const whatsappInput = document.getElementById('editorWhatsappV90');

  const linkLinkedInInput = document.getElementById('editorLinkLinkedInV87');
  const linkGitHubInput = document.getElementById('editorLinkGitHubV87');
  const linkQualityInput = document.getElementById('editorLinkQualityV87');
  const linkSmartInput = document.getElementById('editorLinkSmartV87');
  const linkOrchestratorInput = document.getElementById('editorLinkOrchestratorV87');
  const linkG30Input = document.getElementById('editorLinkG30V87');

  const repoShowQuality = document.getElementById('editorRepoShowQualityV92');
  const repoShowSmart = document.getElementById('editorRepoShowSmartV92');
  const repoShowOrchestrator = document.getElementById('editorRepoShowOrchestratorV92');
  const repoShowG30 = document.getElementById('editorRepoShowG30V92');
  const repoPreviewButton = document.getElementById('editorPreviewReposV92');

  const ownerPhoto = document.getElementById('editorOwnerPhotoV86');
  const ownerLabel = document.getElementById('editorOwnerLabelV86');
  const ownerName = document.getElementById('editorOwnerNameV86');
  const contextOwner = document.getElementById('editorContextOwnerV86');
  const heroGreeting = document.getElementById('heroGreetingV86');

  const contextBackdrop = document.getElementById('aiContextBackdrop');
  const contextPanel = document.getElementById('aiContextPanel');
  const contextClose = document.getElementById('aiContextClose');
  const contextSearch = document.getElementById('aiContextSearch');
  const contextList = document.getElementById('aiContextList');
  const contextCount = document.getElementById('aiContextCount');
  const contextNew = document.getElementById('aiContextNew');
  const contextFormTitle = document.getElementById('aiContextFormTitle');
  const contextId = document.getElementById('aiContextId');
  const contextTitle = document.getElementById('aiContextTitle');
  const contextCategory = document.getElementById('aiContextCategory');
  const contextKeywords = document.getElementById('aiContextKeywords');
  const contextContent = document.getElementById('aiContextContent');
  const contextEnabled = document.getElementById('aiContextEnabled');
  const contextSave = document.getElementById('aiContextSave');
  const contextDelete = document.getElementById('aiContextDelete');
  const contextQuestion = document.getElementById('aiContextQuestion');
  const contextAsk = document.getElementById('aiContextAsk');
  const contextAnswer = document.getElementById('aiContextAnswer');

  if (!lock || !loginModal || !loginForm || !studio) return;

  let textMode = false;
  let editableNodes = [];
  let editorUnlocked = false;
  setTimeout(() => setLockVisual(false), 0);
  let activeEditableV100 = null;
  const memoryStore = new Map();
  /* Sem estado aplicado, a página é o fallback fixo da Ana (visitante de /p/ana).
     Com estado de conta aplicado, nenhum fallback da Ana pode reaparecer. */
  let usandoFallbackFixo = true;
  let paginaEmBranco = false;
  /* Estado que nasceu do fallback fixo (a própria Ana) preserva os hrefs fixos;
     estado de qualquer outra conta nunca pode apontar para links dela. */
  let origemDoFallbackFixo = true;
  let tipoDoSite = '';
  let segmentoDoSite = '';
  let segmentoPersonalizadoDoSite = '';
  /* Conta nova monta o site adicionando blocos: depois que a composição começa,
     recarregar nunca pode esvaziar o canvas de novo. */
  let composicaoIniciada = false;

  const safeStore = {
    get(key) {
      try { return (window.__portfolioStorage || localStorage).getItem(key); }
      catch { return memoryStore.has(key) ? memoryStore.get(key) : null; }
    },
    set(key, value) {
      memoryStore.set(key, value);
      try { (window.__portfolioStorage || localStorage).setItem(key, value); } catch {}
    },
    remove(key) {
      memoryStore.delete(key);
      try { (window.__portfolioStorage || localStorage).removeItem(key); } catch {}
    }
  };

  const q = (selector, root=document) => root.querySelector(selector);
  const qa = (selector, root=document) => [...root.querySelectorAll(selector)];

  const githubRepoMetadataV102 = new Map([
    ['https://github.com/anaplysyk/ana-portifolio', {visibility:'public', label:'público'}],
    ['https://github.com/AnaPLysyk/Prumo-QA-Releases', {visibility:'public', label:'público'}],
  ]);

  function normalizedRepoUrlV102(url) {
    try {
      const parsed = new URL(String(url || '').trim());
      if (parsed.hostname.toLowerCase() !== 'github.com') return '';
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length < 2) return '';
      return `https://github.com/${parts[0]}/${parts[1]}`.toLowerCase();
    } catch {
      return '';
    }
  }

  function githubRepoInfoV102(url) {
    const normalized = normalizedRepoUrlV102(url);
    if (!normalized) {
      return {
        linked:false,
        known:false,
        label:'sem repositório vinculado',
        slug:''
      };
    }

    const meta = githubRepoMetadataV102.get(normalized);
    const parsed = new URL(normalized);
    const slug = parsed.pathname.replace(/^\/+|\/+$/g,'');

    return {
      linked:true,
      known:Boolean(meta),
      visibility:meta?.visibility || null,
      label:meta?.label || 'GitHub vinculado',
      slug
    };
  }

  function repoLinkKeyForCardV102(cardKey) {
    return {
      'quality-control':'repo-quality-control',
      'smart':'repo-smart',
      'orchestrator':'repo-orchestrator',
      'g30':'repo-g30'
    }[cardKey];
  }

  function syncRepoMetadataFromLinksV102(links=currentLinks()) {
    qa('[data-repo-card]').forEach(card => {
      const cardKey = card.dataset.repoCard;
      const linkKey = repoLinkKeyForCardV102(cardKey);
      const url = links?.[linkKey] || '';
      const info = githubRepoInfoV102(url);

      const visibilityNode = card.querySelector('.repo-visibility');
      const linkNode = card.querySelector(`[data-link-key="${linkKey}"]`);

      if (visibilityNode) {
        visibilityNode.textContent = info.label;
        visibilityNode.dataset.repoVisibility = info.visibility || (info.linked ? 'linked' : 'unlinked');
        visibilityNode.title = info.known
          ? `Status confirmado pelo repositório vinculado: ${info.label}`
          : (info.linked
              ? 'Repositório vinculado; visibilidade ainda não confirmada neste protótipo.'
              : 'Nenhum repositório GitHub vinculado.');
      }

      if (linkNode) {
        if (!info.linked) {
          linkNode.textContent = 'Link não vinculado';
        } else {
          linkNode.textContent = `${info.slug} ↗`;
          linkNode.title = `Abrir ${info.slug} no GitHub`;
        }
      }
    });
  }

  function currentRepoVisibility() {
    return {
      'quality-control': repoShowQuality ? repoShowQuality.checked : true,
      'smart': repoShowSmart ? repoShowSmart.checked : true,
      'orchestrator': repoShowOrchestrator ? repoShowOrchestrator.checked : true,
      'g30': repoShowG30 ? repoShowG30.checked : false
    };
  }

  function updateRepoIndexes() {
    let visibleIndex = 1;
    qa('[data-repo-card]').forEach(card => {
      const indexNode = card.querySelector('.repo-index');
      if (card.classList.contains('repo-card-user-hidden-v92')) {
        if (indexNode) indexNode.textContent = '--';
        return;
      }
      if (indexNode) indexNode.textContent = String(visibleIndex).padStart(2,'0');
      visibleIndex += 1;
    });
  }

  function updateRepoEditorStatus() {
    const visibility = currentRepoVisibility();
    const links = currentLinks();

    qa('[data-repo-editor]').forEach(row => {
      const key = row.dataset.repoEditor;
      const statusNode = row.querySelector('.editor-repo-status-v92');
      const visible = visibility[key];
      const linkKey = {
        'quality-control':'repo-quality-control',
        'smart':'repo-smart',
        'orchestrator':'repo-orchestrator',
        'g30':'repo-g30'
      }[key];
      const repoInfo = githubRepoInfoV102(links[linkKey]);
      const linked = repoInfo.linked;

      row.classList.toggle('is-disabled', !visible);

      if (statusNode) {
        const githubStatus = linked ? ` · ${repoInfo.label}` : '';

        if (visible && linked) statusNode.textContent = `Exibido no portfólio${githubStatus}`;
        else if (visible && !linked) statusNode.textContent = 'Ativado, mas falta vincular um repositório GitHub';
        else if (!visible && linked) statusNode.textContent = `Configurado, mas oculto${githubStatus}`;
        else statusNode.textContent = 'Oculto até você vincular e ativar';
      }
    });
  }

  function applyRepoVisibility(visibility, syncInputs=true) {
    qa('[data-repo-card]').forEach(card => {
      const key = card.dataset.repoCard;
      const show = visibility?.[key] !== false;
      card.classList.toggle('repo-card-user-hidden-v92', !show);
    });

    if (syncInputs) {
      if (repoShowQuality) repoShowQuality.checked = visibility?.['quality-control'] !== false;
      if (repoShowSmart) repoShowSmart.checked = visibility?.smart !== false;
      if (repoShowOrchestrator) repoShowOrchestrator.checked = visibility?.orchestrator !== false;
      if (repoShowG30) repoShowG30.checked = visibility?.g30 === true;
    }

    updateRepoIndexes();
    updateRepoEditorStatus();
  }

  function cleanUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      if (!/^https?:$/.test(parsed.protocol)) return '';
      return parsed.href.replace(/\/$/, '');
    } catch {
      return raw;
    }
  }

  function currentLinks() {
    return {
      linkedin: cleanUrl(linkLinkedInInput?.value || q('[data-link-key="linkedin"]')?.getAttribute('href') || ''),
      github: cleanUrl(linkGitHubInput?.value || q('[data-link-key="github"]')?.getAttribute('href') || ''),
      'repo-quality-control': cleanUrl(linkQualityInput?.value || q('[data-link-key="repo-quality-control"]')?.getAttribute('href') || ''),
      'repo-smart': cleanUrl(linkSmartInput?.value || q('[data-link-key="repo-smart"]')?.getAttribute('href') || ''),
      'repo-orchestrator': cleanUrl(linkOrchestratorInput?.value || q('[data-link-key="repo-orchestrator"]')?.getAttribute('href') || ''),
      'repo-g30': cleanUrl(linkG30Input?.value || '')
    };
  }

  function pathLabel(url) {
    try {
      const parsed = new URL(url);
      return parsed.pathname.replace(/^\/|\/$/g,'') || parsed.hostname;
    } catch {
      return url;
    }
  }

  function applyLinks(links, syncInputs=true) {
    Object.entries(links || {}).forEach(([key, url]) => {
      qa(`[data-link-key="${key}"]`).forEach(anchor => {
        if (!url && key.startsWith('repo-')) {
          anchor.hidden = false;
          anchor.style.removeProperty('display');
          anchor.href = '#';
          anchor.removeAttribute('target');
          anchor.setAttribute('aria-disabled','true');
          anchor.classList.add('is-unlinked');
          anchor.textContent = 'Link não vinculado';
          return;
        }

        if (!url) {
          /* hidden sozinho perde para display:flex/grid do CSS base e para as
             media queries com display!important: none!important inline vence tudo. */
          anchor.hidden = true;
          anchor.style.setProperty('display','none','important');
          anchor.href = '#';
          anchor.removeAttribute('target');
          anchor.setAttribute('aria-disabled','true');
          const rotulo = anchor.querySelector('span[data-modal-managed]');
          if (rotulo) rotulo.textContent = '';
          return;
        }

        anchor.hidden = false;
        anchor.style.removeProperty('display');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noreferrer';
        anchor.removeAttribute('aria-disabled');
        anchor.classList.remove('is-unlinked');

        if (key.startsWith('repo-')) {
          const info = githubRepoInfoV102(url);
          anchor.textContent = info.linked && info.slug ? `${info.slug} ↗` : 'Abrir no GitHub ↗';
        }

        if (anchor.dataset.linkDisplay === 'github-profile') {
          try {
            const u = new URL(url);
            anchor.textContent = `${u.hostname}${u.pathname.replace(/\/$/,'')} ↗`;
          } catch {}
        }

        if (anchor.dataset.linkDisplay === 'github-contact') {
          const span = anchor.querySelector('span');
          if (span) span.textContent = `@${pathLabel(url).split('/').pop()} ↗`;
        }

        if (anchor.dataset.linkDisplay === 'linkedin-contact') {
          const span = anchor.querySelector('span');
          if (span) span.textContent = `${pathLabel(url).split('/').pop()} ↗`;
        }
      });
    });

    if (syncInputs) {
      if (linkLinkedInInput) linkLinkedInInput.value = links.linkedin || '';
      if (linkGitHubInput) linkGitHubInput.value = links.github || '';
      if (linkQualityInput) linkQualityInput.value = links['repo-quality-control'] || '';
      if (linkSmartInput) linkSmartInput.value = links['repo-smart'] || '';
      if (linkOrchestratorInput) linkOrchestratorInput.value = links['repo-orchestrator'] || '';
      if (linkG30Input) linkG30Input.value = links['repo-g30'] || '';
    }

    syncRepoMetadataFromLinksV102(links);
    updateRepoEditorStatus();
  }

  function syncLinksContext() {
    const links = currentLinks();
    const visibility = currentRepoVisibility();
    const identity = currentIdentity();
    const contexts = getContexts();
    const id = 'ctx-links-atuais';

    const describeRepoV102 = (name, linkKey, visible) => {
      const url = links[linkKey];
      const info = githubRepoInfoV102(url);

      if (!info.linked) return `${name}: sem repositório vinculado`;
      return `${name}: ${url} · ${info.label} · ${visible ? 'exibido no portfólio' : 'oculto no portfólio'}`;
    };

    const lines = [
      `Pessoa do portfólio: ${identity.name}`,
      `Apresentação profissional: ${identity.role}`,
      links.linkedin ? `Perfil profissional no LinkedIn: ${links.linkedin}` : 'LinkedIn: não informado',
      links.github ? `Perfil principal no GitHub: ${links.github}` : 'GitHub: não informado',
      describeRepoV102('Prumo QA', 'repo-quality-control', visibility['quality-control']),
      describeRepoV102('Portfólio profissional', 'repo-smart', visibility.smart),
      describeRepoV102('Prumo QA Lab', 'repo-orchestrator', visibility.orchestrator),
      describeRepoV102('Projeto adicional', 'repo-g30', visibility.g30)
    ];

    const item = {
      id,
      title:'Perfis e repositórios atuais',
      category:'Links e projetos',
      keywords:'linkedin, github, repositório, repositorio, projeto, link, perfil, contato, prumo, portfolio',
      content:lines.join('\n'),
      enabled:true
    };

    const index = contexts.findIndex(ctx => ctx.id === id);
    if (index >= 0) contexts[index] = item;
    else contexts.unshift(item);

    window.__anaRuntimeContexts = contexts.map(item => ({...item}));
    safeStore.set(AI_STORE, JSON.stringify(contexts));
  }

  function currentContact() {
    return {
      cep: (cepInput?.value || '').trim(),
      address: (addressPreviewInput?.value || '').trim(),
      location: (locationInput?.value || q('#portfolioLocationV90')?.textContent || '').trim(),
      email: (emailInput?.value || q('#portfolioEmailTextV90')?.textContent?.replace(/\s*↗\s*$/,'') || '').trim(),
      whatsapp: (whatsappInput?.value || q('#portfolioWhatsappTextV90')?.textContent?.replace(/\s*↗\s*$/,'') || '').trim()
    };
  }

  function formatCep(value) {
    const digits = String(value || '').replace(/\D/g,'').slice(0,8);
    if (digits.length <= 5) return digits;
    return `${digits.slice(0,5)}-${digits.slice(5)}`;
  }

  function cepDigits(value) {
    return String(value || '').replace(/\D/g,'').slice(0,8);
  }

  function setCepStatus(message, state='idle') {
    if (!cepStatus) return;
    cepStatus.textContent = message;
    cepStatus.dataset.state = state;
  }

  let cepLookupController = null;

  async function lookupCep() {
    if (!cepInput) return;

    const digits = cepDigits(cepInput.value);
    cepInput.value = formatCep(digits);

    if (digits.length < 8) {
      if (addressPreviewInput) addressPreviewInput.value = '';
      setCepStatus('Digite os 8 números do CEP para preencher a localização.', 'idle');
      return;
    }

    if (cepLookupController) cepLookupController.abort();
    cepLookupController = new AbortController();

    setCepStatus('Buscando endereço…', 'loading');

    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
        signal: cepLookupController.signal
      });
      if (!response.ok) throw new Error('Falha na consulta');

      const data = await response.json();
      if (data.erro) {
        setCepStatus('CEP não encontrado.', 'error');
        return;
      }

      const fullAddress = [
        data.logradouro,
        data.bairro,
        data.localidade,
        data.uf
      ].filter(Boolean).join(' · ');

      const publicLocation = [
        data.localidade,
        data.uf,
        'Brasil'
      ].filter(Boolean).join(' · ');

      const contact = {
        ...currentContact(),
        cep: formatCep(digits),
        address: fullAddress,
        location: publicLocation
      };

      applyContact(contact, true);
      syncContactContext();
      scheduleEditorAutosave();
      setCepStatus('Localização preenchida automaticamente pelo CEP.', 'success');
      status.textContent = 'Localização atualizada na prévia.';
    } catch (error) {
      if (error?.name === 'AbortError') return;
      setCepStatus('Não consegui consultar o CEP agora. Tente novamente.', 'error');
    }
  }

  function whatsappHref(value) {
    const digits = String(value || '').replace(/\D/g,'');
    return digits ? `https://wa.me/${digits}` : '#';
  }

  function applyContact(contact, syncInputs=true) {
    const locationNode = q('#portfolioLocationV90');
    const emailLink = q('#portfolioEmailLinkV90');
    const emailText = q('#portfolioEmailTextV90');
    const whatsappLink = q('#portfolioWhatsappLinkV90');
    const whatsappText = q('#portfolioWhatsappTextV90');

    if (locationNode) locationNode.textContent = contact.location || '';
    if (emailText) emailText.textContent = contact.email ? `${contact.email} ↗` : '';
    if (emailLink) {
      emailLink.href = contact.email ? `mailto:${contact.email}` : '#';
      emailLink.toggleAttribute('aria-disabled', !contact.email);
      emailLink.hidden = !contact.email;
      if (contact.email) emailLink.style.removeProperty('display');
      else emailLink.style.setProperty('display','none','important');
    }
    if (whatsappText) whatsappText.textContent = contact.whatsapp ? `${contact.whatsapp} ↗` : '';
    if (whatsappLink) {
      const href = whatsappHref(contact.whatsapp);
      whatsappLink.href = href;
      whatsappLink.toggleAttribute('aria-disabled', href === '#');
      whatsappLink.hidden = href === '#';
      if (href === '#') whatsappLink.style.setProperty('display','none','important');
      else whatsappLink.style.removeProperty('display');
    }

    if (syncInputs) {
      if (cepInput) cepInput.value = contact.cep || '';
      if (addressPreviewInput) addressPreviewInput.value = contact.address || '';
      if (locationInput) locationInput.value = contact.location || '';
      if (emailInput) emailInput.value = contact.email || '';
      if (whatsappInput) whatsappInput.value = contact.whatsapp || '';
    }
  }

  function syncContactContext() {
    const identity = currentIdentity();
    const contact = currentContact();
    const contexts = getContexts();
    const id = 'ctx-contato-atual';
    const item = {
      id,
      title:'Contato e localização atuais',
      category:'Contato',
      keywords:'contato, localização, localizacao, cidade, estado, rio grande do sul, email, e-mail, whatsapp, telefone',
      content:[
        `${identity.name} está apresentado no portfólio como ${identity.role}.`,
        contact.cep ? `CEP informado no editor: ${contact.cep}.` : 'CEP não informado.',
        contact.address ? `Endereço obtido pelo CEP, sem número: ${contact.address}.` : null,
        contact.location ? `Localização pública no portfólio: ${contact.location}.` : 'Localização não informada.',
        contact.email ? `E-mail: ${contact.email}.` : 'E-mail não informado.',
        contact.whatsapp ? `WhatsApp: ${contact.whatsapp}.` : 'WhatsApp não informado.'
      ].filter(Boolean).join('\n'),
      enabled:true
    };

    const index = contexts.findIndex(ctx => ctx.id === id);
    if (index >= 0) contexts[index] = item;
    else contexts.unshift(item);

    window.__anaRuntimeContexts = contexts.map(item => ({...item}));
    safeStore.set(AI_STORE, JSON.stringify(contexts));
  }

  function currentIdentity() {
    const brand = q('.brand');
    const nameNode = brand?.querySelector('span > strong');
    const roleNode = brand?.querySelector('span > span');
    const photoNode = q('.brand-photo');

    const selectedArea = areaInput?.value?.trim() || (usandoFallbackFixo ? 'Qualidade de Software' : '');
    const selectedProfession = professionInput?.value?.trim() || '';
    const selectedLevel = levelInput?.value?.trim() || '';

    let selectedCompany = companyInput?.value || '';
    if (selectedCompany === '__custom__') {
      selectedCompany = companyCustomInput?.value?.trim() || '';
    }

    const composedRole = [selectedProfession, selectedLevel].filter(Boolean).join(' · ');

    return {
      name: (identityNameInput?.value || nameNode?.textContent || (usandoFallbackFixo ? 'Ana Paula de Lima Lysyk' : '')).trim(),
      area: selectedArea,
      profession: selectedProfession || (usandoFallbackFixo ? 'QA Analyst' : ''),
      level: selectedLevel || (usandoFallbackFixo ? 'Pleno' : ''),
      company: selectedCompany,
      role: composedRole || roleNode?.textContent?.trim() || (usandoFallbackFixo ? 'QA Analyst · Pleno' : ''),
      photo: identityPhoto?.src || photoNode?.src || ''
    };
  }

  function firstNameOf(name) {
    return (name || '').trim().split(/\s+/)[0] || (usandoFallbackFixo ? 'Ana' : '');
  }

  function applyIdentity(identity, syncInputs=true) {
    const brand = q('.brand');
    const nameNode = brand?.querySelector('span > strong');
    const roleNode = brand?.querySelector('span > span');
    const photoNodes = qa('.brand-photo, .profile-peek img');
    const peekNameNode = q('.profile-peek strong');
    const peekRoleNode = q('.profile-peek span');

    if (nameNode) nameNode.textContent = identity.name;
    if (roleNode) roleNode.textContent = identity.role;
    if (peekNameNode) peekNameNode.textContent = identity.name;
    if (peekRoleNode) peekRoleNode.textContent = identity.role;
    photoNodes.forEach(img => {
      if (identity.photo) img.src = identity.photo;
      else img.removeAttribute('src');
      img.hidden = !identity.photo;
      img.alt = identity.name;
    });

    const firstName = identity.name ? firstNameOf(identity.name) : '';
    const saudacaoPessoal = !contaDeModelo() || !tipoDoSite || tipoDoSite === 'portfolio' || tipoDoSite === 'apresentacao';
    if (heroGreeting) heroGreeting.textContent = !firstName ? '' : saudacaoPessoal ? `Oi, eu sou ${firstName}.` : identity.name;
    /* Conta nova ainda sem nome: o cabeçalho do painel não pode ficar sem título. */
    if (ownerLabel) ownerLabel.textContent = firstName ? `ÁREA DE ${firstName.toUpperCase()}` : 'MEU SITE';
    if (ownerName) ownerName.textContent = identity.name || 'Seu site';
    if (contextOwner) contextOwner.textContent = firstName ? `Contextos de ${firstName}` : 'Contextos do site';
    if (ownerPhoto) {
      ownerPhoto.hidden = !identity.photo;
      if (identity.photo) ownerPhoto.src = identity.photo;
      else ownerPhoto.removeAttribute('src');
    }
    if (identityPhoto) {
      identityPhoto.hidden = !identity.photo;
      if (identity.photo) identityPhoto.src = identity.photo;
      else identityPhoto.removeAttribute('src');
    }

    const footerText = q('#portfolioFooterText');
    const footerProfession = identity.profession || String(identity.role || '').split('·')[0]?.trim() || (usandoFallbackFixo ? 'QA Analyst' : '');
    const footerLevel = identity.level || String(identity.role || '').split('·')[1]?.trim() || '';
    if (footerText) {
      footerText.textContent = [identity.name, footerProfession, footerLevel, contaDeModelo() ? '' : 'portfólio profissional']
        .filter(Boolean)
        .join(' · ');
    }

    if (syncInputs) {
      if (identityNameInput) identityNameInput.value = identity.name;

      const area = identity.area || (usandoFallbackFixo ? 'Qualidade de Software' : '');
      const profession = identity.profession || String(identity.role || '').split('·')[0]?.trim() || (usandoFallbackFixo ? 'QA Analyst' : '');
      const level = identity.level || String(identity.role || '').split('·')[1]?.trim() || (usandoFallbackFixo ? 'Pleno' : '');
      const company = identity.company || '';

      if (areaInput) {
        const exists = [...areaInput.options].some(option => option.value === area);
        if (!exists && area) {
          const option = document.createElement('option');
          option.value = area;
          option.textContent = area;
          areaInput.appendChild(option);
        }
        areaInput.value = area;
      }

      if (professionInput) {
        const exists = [...professionInput.options].some(option => option.value === profession);
        if (!exists && profession) {
          const option = document.createElement('option');
          option.value = profession;
          option.textContent = profession;
          professionInput.appendChild(option);
        }
        professionInput.value = profession;
      }

      if (levelInput) {
        const exists = [...levelInput.options].some(option => option.value === level);
        if (!exists && level) {
          const option = document.createElement('option');
          option.value = level;
          option.textContent = level;
          levelInput.appendChild(option);
        }
        levelInput.value = level;
      }

      if (companyInput) {
        const exists = [...companyInput.options].some(option => option.value === company);
        if (!company || exists) {
          companyInput.value = company;
          if (companyCustomWrap) companyCustomWrap.hidden = true;
          if (companyCustomInput) companyCustomInput.value = '';
        } else {
          companyInput.value = '__custom__';
          if (companyCustomWrap) companyCustomWrap.hidden = false;
          if (companyCustomInput) companyCustomInput.value = company;
        }
      }
    }
  }

  function syncIdentityContext() {
    if (!identityNameInput || !areaInput || !professionInput || !levelInput) return;
    const identity = currentIdentity();
    const contexts = getContexts();
    const id = 'ctx-identidade-atual';
    const item = {
      id,
      title: 'Identidade atual do portfólio',
      category: 'Perfil',
      keywords: `${identity.name}, ${firstNameOf(identity.name)}, ${identity.area}, ${identity.profession}, ${identity.level}, ${identity.company || ''}, perfil, sobre`,
      content: [
        `${identity.name} se apresenta no portfólio como ${identity.profession}, nível ${identity.level}.`,
        `Área profissional: ${identity.area}.`,
        identity.company ? `Empresa selecionada: ${identity.company}.` : 'Sem empresa atual selecionada.',
        'Essas informações acompanham os campos atuais da área de edição.'
      ].join('\n'),
      enabled: true
    };
    const index = contexts.findIndex(ctx => ctx.id === id);
    if (index >= 0) contexts[index] = item;
    else contexts.unshift(item);
    safeStore.set(AI_STORE, JSON.stringify(contexts));
  }

  function syncVisiblePortfolioContext() {
    const visibleSections = movableSections().filter(section => !section.classList.contains('module-disabled-preview'));
    const summary = visibleSections
      .map(section => {
        const title = rotuloDoBloco(section.id);
        const body = section.innerText.replace(/\s+/g, ' ').trim().slice(0, 900);
        return `${title}: ${body}`;
      })
      .join('\n\n');

    const contexts = getContexts();
    const id = 'ctx-portfolio-visivel';
    const item = {
      id,
      title: 'Conteúdo visível do portfólio',
      category: 'Portfólio',
      keywords: 'portfólio, conteúdo, seções, site, apresentação',
      content: summary || 'O portfólio está sem módulos visíveis neste momento.',
      enabled: true
    };
    const index = contexts.findIndex(ctx => ctx.id === id);
    if (index >= 0) contexts[index] = item;
    else contexts.unshift(item);
    safeStore.set(AI_STORE, JSON.stringify(contexts));
  }

  const EDITOR_WIDTH_KEY_V93 = 'ana_portfolio_editor_width_v93';
  const DEFAULT_EDITOR_WIDTH_V93 = 460;

  function clampEditorWidth(value) {
    const viewport = window.innerWidth || 1440;
    const min = 340;
    const max = Math.max(min, Math.min(720, viewport - 520));
    return Math.max(min, Math.min(max, Number(value) || DEFAULT_EDITOR_WIDTH_V93));
  }

  function applyEditorWidth(width, persist=true) {
    const next = clampEditorWidth(width);
    document.documentElement.style.setProperty('--editor-panel-width-v93', `${next}px`);

    if (persist) {
      try { (window.__portfolioStorage || localStorage).setItem(EDITOR_WIDTH_KEY_V93, String(next)); } catch {}
    }
  }

  function restoreEditorWidth() {
    let saved = DEFAULT_EDITOR_WIDTH_V93;
    try {
      const raw = (window.__portfolioStorage || localStorage).getItem(EDITOR_WIDTH_KEY_V93);
      if (raw) saved = Number(raw) || DEFAULT_EDITOR_WIDTH_V93;
    } catch {}
    applyEditorWidth(saved, false);
  }

  let resizePointerIdV93 = null;

  resizeHandle?.addEventListener('pointerdown', event => {
    if (window.innerWidth <= 820) return;

    resizePointerIdV93 = event.pointerId;
    resizeHandle.setPointerCapture?.(event.pointerId);
    document.body.classList.add('editor-resizing-v93');

    const onMove = moveEvent => {
      if (resizePointerIdV93 !== moveEvent.pointerId) return;
      const width = window.innerWidth - moveEvent.clientX - 10;
      applyEditorWidth(width, false);
    };

    const onUp = upEvent => {
      if (resizePointerIdV93 !== upEvent.pointerId) return;

      resizeHandle.releasePointerCapture?.(upEvent.pointerId);
      resizePointerIdV93 = null;
      document.body.classList.remove('editor-resizing-v93');

      const current = parseFloat(
        getComputedStyle(document.documentElement)
          .getPropertyValue('--editor-panel-width-v93')
      ) || DEFAULT_EDITOR_WIDTH_V93;

      applyEditorWidth(current, true);

      resizeHandle.removeEventListener('pointermove', onMove);
      resizeHandle.removeEventListener('pointerup', onUp);
      resizeHandle.removeEventListener('pointercancel', onUp);
    };

    resizeHandle.addEventListener('pointermove', onMove);
    resizeHandle.addEventListener('pointerup', onUp);
    resizeHandle.addEventListener('pointercancel', onUp);

    event.preventDefault();
  });

  resizeHandle?.addEventListener('dblclick', () => {
    applyEditorWidth(DEFAULT_EDITOR_WIDTH_V93, true);
  });

  resizeHandle?.addEventListener('keydown', event => {
    if (window.innerWidth <= 820) return;

    const current = parseFloat(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--editor-panel-width-v93')
    ) || DEFAULT_EDITOR_WIDTH_V93;

    if (event.key === 'ArrowLeft') {
      applyEditorWidth(current + 24, true);
      event.preventDefault();
    }

    if (event.key === 'ArrowRight') {
      applyEditorWidth(current - 24, true);
      event.preventDefault();
    }

    if (event.key === 'Home') {
      applyEditorWidth(340, true);
      event.preventDefault();
    }

    if (event.key === 'End') {
      applyEditorWidth(720, true);
      event.preventDefault();
    }
  });

  window.addEventListener('resize', () => {
    const current = parseFloat(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--editor-panel-width-v93')
    ) || DEFAULT_EDITOR_WIDTH_V93;
    applyEditorWidth(current, false);
  });

  restoreEditorWidth();

  function setLockVisual(unlocked) {
    lock.classList.toggle('is-unlocked', !!unlocked);
    lock.setAttribute('aria-pressed', unlocked ? 'true' : 'false');
    lock.setAttribute('aria-label', unlocked ? 'Edição desbloqueada' : 'Abrir acesso de edição');
    lock.title = unlocked ? 'Edição desbloqueada' : 'Acesso de edição';
  }

  function openLogin() {
    backdrop.hidden = false;
    loginModal.hidden = false;
    document.body.classList.add('editor-login-open');
    loginError.textContent = '';
    requestAnimationFrame(() => {
      loginModal.scrollTop = 0;
      userInput?.focus();
    });
  }

  function closeLogin() {
    backdrop.hidden = true;
    loginModal.hidden = true;
    document.body.classList.remove('editor-login-open');
    loginError.textContent = '';
  }

  function openStudio() {
    studio.hidden = false;
    document.body.classList.remove('editor-login-open','editor-context-open');
    document.body.classList.add('editor-studio-open');
    setLockVisual(true);
    applyIdentity(currentIdentity());
    renderModuleList();
    atualizarChromeCanvas();
    status.textContent = 'Tudo pronto para editar.';
  }

  function closeStudio() {
    if (editorUnlocked) savePage(true);
    studio.hidden = true;
    document.body.classList.remove('editor-studio-open','editor-context-open','editor-login-open');
    editorUnlocked = false;
    setTextMode(false);
    setLockVisual(false);
    atualizarChromeCanvas();
  }

  function unlockEditor() {
    editorUnlocked = true;
    closeLogin();
    setLockVisual(true);
    openStudio();
  }

  function lockEditor() {
    if (editorUnlocked) savePage(true);
    editorUnlocked = false;
    setTextMode(false);
    studio.hidden = true;
    if (contextPanel) contextPanel.hidden = true;
    if (contextBackdrop) contextBackdrop.hidden = true;
    document.body.classList.remove('editor-studio-open','editor-context-open','editor-login-open');
    setLockVisual(false);
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = (passInput?.value || '').trim();

    if (!(await window.__portfolioAuthenticateEditor((userInput?.value || '').trim().toLowerCase(), password))) {
      loginError.textContent = window.__portfolioEditorAuthMessage;
      return;
    }

    try {
      unlockEditor();
      loginError.textContent = '';
    } catch (error) {
      console.error('Falha ao abrir editor:', error);
      editorUnlocked = true;
      if (backdrop) backdrop.hidden = true;
      loginModal.hidden = true;
      document.body.classList.remove('editor-login-open');
      studio.hidden = false;
      studio.style.display = 'flex';
      setLockVisual(true);
      document.body.classList.add('editor-studio-open');
    }
  });

  lock.addEventListener('click', () => {
    if (editorUnlocked) openStudio();
    else openLogin();
  });

  loginClose?.addEventListener('click', closeLogin);
  backdrop?.addEventListener('click', closeLogin);
  studioClose?.addEventListener('click', closeStudio);
  relock?.addEventListener('click', lockEditor);

  function editorScopeFor(el) {
    const section = el.closest('section[id]');
    if (section?.id) return section.id;
    if (el.closest('header')) return 'header';
    if (el.closest('footer')) return 'footer';
    return 'page';
  }

  function getEditableNodes() {
    const selector = [
      'header h1','header h2','header h3','header p','header small','header strong','header span','header a',
      'main h1','main h2','main h3','main h4','main p','main li','main small','main strong','main span','main em','main a',
      'footer h1','footer h2','footer h3','footer p','footer small','footer strong','footer span','footer a'
    ].join(',');

    const all = qa(selector).filter(el => {
      if (!el.textContent.trim()) return false;
      if (el.closest('#editorLogin,#editorStudio,#aiContextPanel,#agentChat,.portfolio-lock')) return false;
      if (el.closest('button')) return false;
      if (el.matches('.timeline-toggle-v66')) return false;

      // Campos que já possuem controle próprio no painel não entram na edição inline.
      if (el.matches('[data-modal-managed]') || el.closest('[data-modal-managed]')) return false;

      return true;
    });

    const leaves = all.filter(el => !all.some(parent => parent !== el && parent.contains(el)));
    const counters = {};

    leaves.forEach(el => {
      const scope = editorScopeFor(el);
      const tag = el.tagName.toLowerCase();
      const base = `${scope}:${tag}`;
      counters[base] = (counters[base] || 0) + 1;
      el.dataset.editorStableKey = `${base}:${counters[base]}`;
    });

    return leaves;
  }

  function hasVisibleEditorText(el) {
    return Boolean(String(el?.textContent || '').replace(/\u00a0/g,' ').trim());
  }

  function protectEditableText(el) {
    if (!el) return;
    if (!el.dataset.editorLastValidHtml && hasVisibleEditorText(el)) {
      el.dataset.editorLastValidHtml = el.innerHTML;
    }
  }

  function setTextMode(enabled) {
    textMode = enabled;
    editableNodes = getEditableNodes();
    document.body.classList.toggle('editor-page-text-mode', enabled);

    editableNodes.forEach(el => {
      if (enabled) {
        protectEditableText(el);
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('spellcheck', 'true');
      } else {
        el.removeAttribute('contenteditable');
        el.removeAttribute('spellcheck');
      }
    });

    textToggle.textContent = enabled ? 'Concluir edição de textos' : 'Editar outros textos';

    if (wordTools) wordTools.hidden = !enabled;
    if (!enabled) {
      activeEditableV100 = null;
      updateWordToolbarV100();
    }

    status.textContent = enabled
      ? 'Clique em um texto da página para editar e formatar.'
      : 'Edição de texto encerrada.';
  }

  function activeEditableLabelV100(el) {
    if (!el) return 'Clique em um texto da página';
    const text = String(el.textContent || '').replace(/\s+/g,' ').trim();
    return text.length > 38 ? `${text.slice(0,38)}…` : text || 'Texto selecionado';
  }

  function parsePxV100(value, fallback=16) {
    const number = parseFloat(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function hexFromRgbV100(color) {
    if (!color) return '#f3f6fc';
    if (color.startsWith('#')) return color.slice(0,7);

    const match = color.match(/\d+(?:\.\d+)?/g);
    if (!match || match.length < 3) return '#f3f6fc';

    return '#' + match.slice(0,3)
      .map(value => Math.max(0, Math.min(255, Math.round(Number(value)))).toString(16).padStart(2,'0'))
      .join('');
  }

  function updateWordToolbarV100() {
    const el = activeEditableV100;

    if (wordTarget) wordTarget.textContent = activeEditableLabelV100(el);

    const disabled = !textMode || !el;
    [
      fontDown,
      fontUp,
      textReset,
      ...qa('[data-text-align-v100]'),
      ...qa('[data-text-nudge-v100]')
    ].filter(Boolean).forEach(button => button.disabled = disabled);

    if (fontColor) fontColor.disabled = disabled;

    if (!el) {
      if (fontSizeLabel) fontSizeLabel.textContent = '—';
      return;
    }

    const computed = getComputedStyle(el);
    if (fontSizeLabel) fontSizeLabel.textContent = `${Math.round(parsePxV100(computed.fontSize))}px`;
    if (fontColor) fontColor.value = hexFromRgbV100(computed.color);

    qa('[data-text-align-v100]').forEach(button => {
      button.classList.toggle('is-active', button.dataset.textAlignV100 === computed.textAlign);
    });
  }

  function applyWordStyleV100(updater) {
    const el = activeEditableV100;
    if (!textMode || !el) return;

    updater(el);
    protectEditableText(el);
    updateWordToolbarV100();
    syncVisiblePortfolioContext();
    scheduleEditorAutosave();
  }

  fontDown?.addEventListener('click', () => {
    applyWordStyleV100(el => {
      const current = parsePxV100(getComputedStyle(el).fontSize);
      el.style.fontSize = `${Math.max(10, current - 1)}px`;
    });
  });

  fontUp?.addEventListener('click', () => {
    applyWordStyleV100(el => {
      const current = parsePxV100(getComputedStyle(el).fontSize);
      el.style.fontSize = `${Math.min(72, current + 1)}px`;
    });
  });

  fontColor?.addEventListener('input', () => {
    applyWordStyleV100(el => {
      el.style.color = fontColor.value;
    });
  });

  qa('[data-text-align-v100]').forEach(button => {
    button.addEventListener('click', () => {
      applyWordStyleV100(el => {
        el.style.textAlign = button.dataset.textAlignV100;
      });
    });
  });

  qa('[data-text-nudge-v100]').forEach(button => {
    button.addEventListener('click', () => {
      applyWordStyleV100(el => {
        const left = parsePxV100(el.style.left || '0', 0);
        const top = parsePxV100(el.style.top || '0', 0);
        const direction = button.dataset.textNudgeV100;

        el.style.position = 'relative';
        if (direction === 'left') el.style.left = `${left - 4}px`;
        if (direction === 'right') el.style.left = `${left + 4}px`;
        if (direction === 'up') el.style.top = `${top - 4}px`;
        if (direction === 'down') el.style.top = `${top + 4}px`;
      });
    });
  });

  textReset?.addEventListener('click', () => {
    applyWordStyleV100(el => {
      el.style.removeProperty('font-size');
      el.style.removeProperty('color');
      el.style.removeProperty('text-align');
      el.style.removeProperty('position');
      el.style.removeProperty('left');
      el.style.removeProperty('top');
    });
  });

  document.addEventListener('focusin', event => {
    if (!textMode) return;
    const editable = event.target.closest?.('[contenteditable="true"]');
    if (!editable || editable.closest('#editorStudio,#aiContextPanel')) return;

    activeEditableV100 = editable;
    updateWordToolbarV100();
  });

  document.addEventListener('click', event => {
    if (!textMode) return;
    const editable = event.target.closest?.('[contenteditable="true"]');
    if (!editable || editable.closest('#editorStudio,#aiContextPanel')) return;

    activeEditableV100 = editable;
    updateWordToolbarV100();
  }, true);

  document.addEventListener('focusout', event => {
    const editable = event.target.closest?.('[contenteditable="true"]');
    if (!editable) return;

    if (!hasVisibleEditorText(editable)) {
      const previous = editable.dataset.editorLastValidHtml;
      if (previous) editable.innerHTML = previous;
      status.textContent = 'Esse texto não pode ficar vazio. Mantive o último conteúdo.';
      return;
    }

    editable.dataset.editorLastValidHtml = editable.innerHTML;
    scheduleEditorAutosave();
  });

  let editorAutosaveTimer = null;
  function scheduleEditorAutosave() {
    clearTimeout(editorAutosaveTimer);
    window.__portfolioEditorDirtyV146 = true;
    editorAutosaveTimer = setTimeout(() => {
      if (status) status.textContent = 'Alterações em prévia. Use ✓ para revisar e salvar.';
    }, 80);
  }

  textToggle?.addEventListener('click', () => {
    if (textMode) {
      setTextMode(false);
      savePage(true, false);
      status.textContent = 'Edição encerrada. As alterações continuam salvas.';
    } else {
      setTextMode(true);
    }
  });

  identityNameInput?.addEventListener('input', () => {
    applyIdentity(currentIdentity(), false);
    syncIdentityContext();
    syncLinksContext();
    scheduleEditorAutosave();
  });

  [areaInput, professionInput, levelInput].filter(Boolean).forEach(input => {
    input.addEventListener('change', () => {
      applyIdentity(currentIdentity(), false);
      syncIdentityContext();
      syncLinksContext();
      scheduleEditorAutosave();
      status.textContent = 'Apresentação profissional atualizada na prévia.';
    });
  });

  companyInput?.addEventListener('change', () => {
    const custom = companyInput.value === '__custom__';
    if (companyCustomWrap) companyCustomWrap.hidden = !custom;
    if (!custom && companyCustomInput) companyCustomInput.value = '';

    applyIdentity(currentIdentity(), false);
    syncIdentityContext();
    scheduleEditorAutosave();
    status.textContent = 'Empresa atualizada no contexto.';
  });

  companyCustomInput?.addEventListener('input', () => {
    if (companyInput?.value !== '__custom__') return;
    syncIdentityContext();
    scheduleEditorAutosave();
  });

  cepInput?.addEventListener('input', () => {
    cepInput.value = formatCep(cepInput.value);
    if (cepDigits(cepInput.value).length === 8) lookupCep();
    else setCepStatus('Digite os 8 números do CEP para preencher a localização.', 'idle');
  });

  [emailInput, whatsappInput].filter(Boolean).forEach(input => {
    input.addEventListener('input', () => {
      applyContact(currentContact(), false);
      syncContactContext();
      scheduleEditorAutosave();
      status.textContent = 'Campo atualizado na prévia.';
    });
  });

  identityPhotoEditButton?.addEventListener('click', () => {
    identityPhotoInput?.click();
  });

  identityPhotoInput?.addEventListener('change', () => {
    const file = identityPhotoInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const identity = currentIdentity();
      identity.photo = String(reader.result || '');
      applyIdentity(identity, false);
      syncIdentityContext();
      syncLinksContext();
      scheduleEditorAutosave();
    };
    reader.readAsDataURL(file);
  });

  [
    linkLinkedInInput,
    linkGitHubInput
  ].filter(Boolean).forEach(input => {
    input.addEventListener('input', () => {
      applyLinks(currentLinks(), false);
      syncLinksContext();
      scheduleEditorAutosave();
      status.textContent = 'Link atualizado na prévia.';
    });
  });

  const repoLinkBindings = [
    {input:linkQualityInput, toggle:repoShowQuality, key:'quality-control'},
    {input:linkSmartInput, toggle:repoShowSmart, key:'smart'},
    {input:linkOrchestratorInput, toggle:repoShowOrchestrator, key:'orchestrator'},
    {input:linkG30Input, toggle:repoShowG30, key:'g30'}
  ];

  repoLinkBindings.filter(item => item.input).forEach(({input, toggle, key}) => {
    input.addEventListener('input', () => {
      const hasLink = Boolean(cleanUrl(input.value));
      if (hasLink && toggle) toggle.checked = true;

      applyLinks(currentLinks(), false);
      applyRepoVisibility(currentRepoVisibility(), false);
      syncLinksContext();
      scheduleEditorAutosave();

      const label = {
        'quality-control':'Prumo QA',
        'smart':'Portfólio profissional',
        'orchestrator':'Prumo QA Lab',
        'g30':'Projeto adicional'
      }[key];

      status.textContent = hasLink
        ? `${label} está vinculado e visível na prévia.`
        : `${label} ficou sem link.`;
    });
  });

  [repoShowQuality, repoShowSmart, repoShowOrchestrator, repoShowG30]
    .filter(Boolean)
    .forEach(toggle => {
      toggle.addEventListener('change', () => {
        applyRepoVisibility(currentRepoVisibility(), false);
        syncLinksContext();
        scheduleEditorAutosave();
        status.textContent = 'Visibilidade dos repositórios atualizada na prévia.';
      });
    });

  repoPreviewButton?.addEventListener('click', () => {
    document.getElementById('projetos')?.scrollIntoView({behavior:'smooth', block:'start'});
  });

  document.addEventListener('click', event => {
    const unlinked = event.target.closest('a.is-unlinked[aria-disabled="true"]');
    if (unlinked) event.preventDefault();
  });

  document.addEventListener('input', (event) => {
    if (!textMode) return;
    if (event.target.closest('#editorStudio,#aiContextPanel')) return;

    const editable = event.target.closest?.('[contenteditable="true"]');
    if (editable && !hasVisibleEditorText(editable)) return;

    syncVisiblePortfolioContext();
    scheduleEditorAutosave();
  });

  document.addEventListener('click', (event) => {
    if (!textMode) return;
    const editable = event.target.closest('[contenteditable="true"]');
    if (editable?.closest('a')) event.preventDefault();
  }, true);

  const moduleMeta = {
    sobre: {
      title: 'Sobre mim',
      description: 'Quem eu sou e como eu trabalho'
    },
    competencias: {
      title: 'Competências',
      description: 'O que faz parte do meu trabalho hoje'
    },
    projetos: {
      title: 'Projetos',
      description: 'GitHub e projetos que representam minha prática'
    },
    experiencia: {
      title: 'Experiência',
      description: 'Minha trajetória e evolução profissional'
    },
    contato: {
      title: 'Contato',
      description: 'Onde podem me encontrar e falar comigo'
    }
  };

  let selectedContentSectionId = '';

  function isCustomSection(section) {
    return section?.dataset.editorCustomSection === 'true';
  }

  function criarIdSecaoPersonalizada() {
    return `custom-section-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function criarSecaoDeTexto({ id, title, body }) {
    const main = q('main');
    if (!main) return null;

    const section = document.createElement('section');
    section.id = /^custom-section-[a-z0-9-]{1,60}$/.test(String(id || '')) ? id : criarIdSecaoPersonalizada();
    section.className = 'content-custom-section-v201';
    section.dataset.editorCustomSection = 'true';

    const container = document.createElement('div');
    container.className = 'container';
    const heading = document.createElement('h2');
    heading.className = 'content-custom-heading-v201';
    heading.textContent = String(title || 'Título da seção').slice(0, 100);
    const paragraph = document.createElement('p');
    paragraph.className = 'content-custom-text-v201';
    paragraph.textContent = String(body || 'Adicione seu conteúdo.').slice(0, 2000);

    container.append(heading, paragraph);
    section.appendChild(container);
    return section;
  }

  function renderCustomSections(items) {
    const main = q('main');
    if (!main) return;

    qa('main > section[data-editor-custom-section="true"]').forEach(section => section.remove());
    if (!Array.isArray(items)) return;

    items.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const section = criarSecaoDeTexto(item);
      if (!section || document.getElementById(section.id)) return;
      main.appendChild(section);
    });
  }

  function customSectionData() {
    return qa('main > section[data-editor-custom-section="true"]').map(section => ({
      id: section.id,
      title: q('h2', section)?.textContent?.slice(0, 100) || '',
      body: q('p', section)?.textContent?.slice(0, 2000) || ''
    }));
  }

  function movableSections() {
    return qa('main > section[id]').filter(section => moduleMeta[section.id] || isCustomSection(section));
  }

  /* Conta nova (que não nasceu do fallback fixo da Ana) monta o site por blocos:
     a capa #inicio entra na biblioteca junto com as cinco seções. */
  function contaDeModelo() {
    return !usandoFallbackFixo && !origemDoFallbackFixo;
  }

  function atualizarIdentificacaoSite() {
    if (!siteIdentification || !siteTypeSelect || !siteSegmentSelect) return;
    const modelos = window.__modelosDeSite || {};
    const ordem = window.__ordemModelosDeSite || [];
    const modelo = modelos[tipoDoSite];
    const mostrar = contaDeModelo() && Boolean(modelo);
    siteIdentification.hidden = !mostrar;
    if (!mostrar) return;

    if (!siteTypeSelect.dataset.pronto) {
      ordem.forEach(key => {
        const item = modelos[key];
        if (!item) return;
        const option = document.createElement('option');
        option.value = key;
        option.textContent = item.rotulo;
        siteTypeSelect.appendChild(option);
      });
      siteTypeSelect.dataset.pronto = '1';
    }

    siteTypeSelect.value = tipoDoSite;
    siteSegmentSelect.replaceChildren();
    const segmentos = modelo.segmentos || [];
    segmentos.forEach(segmento => {
      const option = document.createElement('option');
      option.value = segmento.valor;
      option.textContent = segmento.rotulo;
      siteSegmentSelect.appendChild(option);
    });
    const segmentoPersonalizado = document.createElement('option');
    segmentoPersonalizado.value = '__custom__';
    segmentoPersonalizado.textContent = 'Personalizado';
    siteSegmentSelect.appendChild(segmentoPersonalizado);

    const segmentoConhecido = segmentos.some(segmento => segmento.valor === segmentoDoSite);
    siteSegmentSelect.value = segmentoConhecido ? segmentoDoSite : '__custom__';
    if (!segmentoConhecido && !segmentoPersonalizadoDoSite) {
      segmentoPersonalizadoDoSite = segmentoDoSite;
    }
    if (customSegmentWrap) customSegmentWrap.hidden = segmentoConhecido;
    if (customSegmentInput) customSegmentInput.value = segmentoConhecido ? '' : segmentoPersonalizadoDoSite;

    const rotulosDoNome = {
      portfolio: 'Meu nome',
      produto: 'Nome do produto',
      cardapio: 'Nome do estabelecimento',
      loja: 'Nome da loja',
      software: 'Nome do software',
      apresentacao: 'Título da apresentação',
      projeto: 'Nome do projeto',
      servicos: 'Nome profissional ou empresa',
      institucional: 'Nome da organização',
      branco: 'Nome do site',
    };
    const labelDoNome = identityNameInput?.closest('label')?.querySelector('span');
    if (labelDoNome) labelDoNome.textContent = rotulosDoNome[tipoDoSite] || 'Nome do site';
  }

  function blocosDoCanvas() {
    return qa('main > section[id]').filter(section =>
      isCustomSection(section)
      || (tipoDoSite !== 'branco' && (moduleMeta[section.id] || (contaDeModelo() && section.id === 'inicio')))
    );
  }

  function rotuloDoBloco(id) {
    if (id === 'inicio') return 'Capa';
    const section = document.getElementById(id);
    if (isCustomSection(section)) {
      const title = q('h2', section)?.textContent?.trim();
      return title && title !== 'Título da seção' ? title : 'Nova seção';
    }
    return window.__modelosDeSite?.[tipoDoSite]?.secoes?.[id] || moduleMeta[id]?.title || id;
  }

  function descricaoDoBloco(id) {
    if (id === 'inicio') return 'Abertura do site com a sua mensagem principal';
    if (isCustomSection(document.getElementById(id))) return 'Seção de texto personalizada';
    return window.__modelosDeSite?.[tipoDoSite]?.descricaoSecoes?.[id] || moduleMeta[id]?.description || '';
  }

  /* Aviso neutro de canvas vazio: fica fora de main para não virar campo editável
     nem entrar no conteúdo salvo da conta. */
  function garantirAvisoCanvasVazio() {
    let aviso = document.getElementById('canvasEmptyStateV201');
    if (aviso) return aviso;
    const main = q('main');
    if (!main) return null;
    aviso = document.createElement('div');
    aviso.id = 'canvasEmptyStateV201';
    aviso.className = 'canvas-empty-state-v201';
    aviso.innerHTML = '<strong></strong><p></p>';
    main.insertAdjacentElement('afterend', aviso);
    return aviso;
  }

  function atualizarChromeCanvas() {
    const nav = q('.nav-links');
    const stage = q('.agent-stage');
    const aviso = garantirAvisoCanvasVazio();
    if (!contaDeModelo()) {
      nav?.classList.remove('canvas-chrome-off-v201');
      if (nav) {
        qa('a[data-custom-section-link]', nav).forEach(link => link.remove());
        blocosDoCanvas()
          .filter(section => isCustomSection(section) && !section.classList.contains('module-disabled-preview'))
          .forEach(section => {
            const link = document.createElement('a');
            link.href = `#${section.id}`;
            link.dataset.customSectionLink = 'true';
            link.textContent = rotuloDoBloco(section.id);
            nav.appendChild(link);
          });
      }
      stage?.classList.remove('canvas-chrome-off-v201');
      document.getElementById('inicio')?.classList.remove('canvas-hero-shell-v201');
      q('.hero-copy')?.classList.remove('canvas-chrome-off-v201');
      aviso?.classList.remove('is-visible');
      return;
    }
    const ativos = blocosDoCanvas().filter(section => !section.classList.contains('module-disabled-preview'));
    const secoesAtivas = ativos.filter(section => section.id !== 'inicio');
    const vazio = ativos.length === 0;
    /* O assistente mora dentro da capa: com a capa desligada e blocos ativos,
       #inicio vira um shell invisível (só o .hero-copy some) para o palco seguir
       visível. Com o canvas vazio, a seção inteira fica oculta. */
    const inicio = document.getElementById('inicio');
    if (inicio) {
      const shell = !vazio && inicio.classList.contains('module-disabled-preview');
      inicio.classList.toggle('canvas-hero-shell-v201', shell);
      q('.hero-copy', inicio)?.classList.toggle('canvas-chrome-off-v201', shell);
    }
    stage?.classList.toggle('canvas-chrome-off-v201', vazio);
    if (nav) {
      nav.classList.toggle('canvas-chrome-off-v201', vazio || secoesAtivas.length === 0);
      if (!vazio) {
        nav.replaceChildren();
        secoesAtivas.forEach(section => {
          const link = document.createElement('a');
          link.href = `#${section.id}`;
          if (section.dataset.semConteudo) link.dataset.semConteudo = '1';
          link.textContent = rotuloDoBloco(section.id);
          nav.appendChild(link);
        });
      }
    }
    if (aviso) {
      const editando = studio && !studio.hidden;
      q('strong', aviso).textContent = editando ? 'Seu site começa vazio.' : 'Site em construção.';
      q('p', aviso).textContent = editando
        ? 'Adicione blocos ao lado para montar.'
        : 'Em breve, novos conteúdos por aqui.';
      aviso.classList.toggle('is-visible', vazio);
    }
  }

  function moveSection(section, direction) {
    const sections = blocosDoCanvas();
    const index = sections.indexOf(section);
    if (index < 0) return;

    if (direction < 0 && index > 0) {
      section.parentNode.insertBefore(section, sections[index - 1]);
    }
    if (direction > 0 && index < sections.length - 1) {
      section.parentNode.insertBefore(sections[index + 1], section);
    }

    renderModuleList();
    atualizarChromeCanvas();
    scheduleEditorAutosave();
    status.textContent = 'Mudei a ordem das seções.';
  }

  function renderModuleList() {
    if (!moduleList) return;
    moduleList.innerHTML = '';
    if (selectedContentSectionId && !document.getElementById(selectedContentSectionId)) {
      selectedContentSectionId = '';
      if (sectionProperties) sectionProperties.hidden = true;
    }

    const painel = q('.editor-modules-v85');
    if (painel) {
      const novo = contaDeModelo();
      const small = q('.editor-section-title-v85 small', painel);
      const titulo = q('.editor-section-title-v85 h3', painel);
      const dica = q(':scope > p', painel);
      if (small) small.textContent = novo ? 'BLOCOS' : 'SEÇÕES';
      if (titulo) titulo.textContent = novo ? 'Blocos do site' : 'Estrutura da página';
      if (dica) dica.textContent = 'Selecione para destacar na prévia. Use as setas para reordenar ou o botão para ocultar.';
    }

    blocosDoCanvas().forEach((section, index, arr) => {
      const row = document.createElement('div');
      row.className = 'editor-module-row';
      const rotulo = rotuloDoBloco(section.id);
      const descricao = descricaoDoBloco(section.id);
      const enabled = !section.classList.contains('module-disabled-preview');
      row.classList.toggle('is-module-disabled', !enabled);
      row.classList.toggle('is-content-section-selected-v201', section.id === selectedContentSectionId);

      const order = document.createElement('span');
      order.className = 'editor-module-order';
      order.textContent = String(index + 1).padStart(2, '0');

      const copy = document.createElement('button');
      copy.className = 'editor-module-copy editor-module-select-v201';
      copy.type = 'button';
      copy.setAttribute('aria-label', `Selecionar ${rotulo}`);
      copy.setAttribute('aria-current', section.id === selectedContentSectionId ? 'true' : 'false');
      const strong = document.createElement('strong');
      strong.textContent = rotulo;
      const small = document.createElement('small');
      small.textContent = descricao;
      copy.append(strong, small);
      copy.addEventListener('click', () => selecionarSecaoDeConteudo(section));

      const controls = document.createElement('div');
      controls.className = 'editor-module-controls';
      const visibility = document.createElement('button');
      visibility.className = 'editor-module-visibility';
      visibility.type = 'button';
      visibility.setAttribute('aria-label', `${enabled ? 'Ocultar' : 'Exibir'} ${rotulo}`);
      visibility.title = enabled ? 'Ocultar seção' : 'Exibir seção';
      visibility.textContent = enabled ? '●' : '○';

      const up = document.createElement('button');
      up.type = 'button';
      up.setAttribute('aria-label', `Mover ${rotulo} para cima`);
      up.textContent = '↑';
      up.disabled = index === 0;
      const down = document.createElement('button');
      down.type = 'button';
      down.setAttribute('aria-label', `Mover ${rotulo} para baixo`);
      down.textContent = '↓';
      down.disabled = index === arr.length - 1;
      controls.append(visibility, up, down);

      if (isCustomSection(section)) {
        const duplicate = document.createElement('button');
        duplicate.type = 'button';
        duplicate.setAttribute('aria-label', `Duplicar ${rotulo}`);
        duplicate.title = `Duplicar ${rotulo}`;
        duplicate.textContent = '⧉';
        duplicate.addEventListener('click', () => duplicarSecaoDeTexto(section));

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Excluir ${rotulo}`);
        remove.title = `Excluir ${rotulo}`;
        remove.textContent = '×';
        remove.addEventListener('click', () => excluirSecaoDeTexto(section));
        controls.append(duplicate, remove);
      }

      row.append(order, copy, controls);
      visibility.addEventListener('click', () => {
        section.classList.toggle('module-disabled-preview');
        if (!section.classList.contains('module-disabled-preview')) composicaoIniciada = true;
        renderModuleList();
        atualizarChromeCanvas();
        syncVisiblePortfolioContext();
        scheduleEditorAutosave();
        status.textContent = section.classList.contains('module-disabled-preview')
          ? `${rotulo} ficou oculto na prévia.`
          : `${rotulo} voltou para a prévia.`;
      });
      up.addEventListener('click', () => moveSection(section, -1));
      down.addEventListener('click', () => moveSection(section, 1));
      moduleList.appendChild(row);
    });
  }

  function selecionarSecaoDeConteudo(section, scrollToSection=true) {
    if (!section) return;
    selectedContentSectionId = section.id;
    qa('main > section.editor-content-selected-v201').forEach(item => item.classList.remove('editor-content-selected-v201'));
    section.classList.add('editor-content-selected-v201');

    const personalizada = isCustomSection(section);
    if (sectionProperties) sectionProperties.hidden = !personalizada;
    if (sectionSelectionStatus) {
      sectionSelectionStatus.textContent = personalizada
        ? 'Edite o título e o texto desta seção.'
        : 'Para editar os textos desta seção, use “Editar outros textos direto na página”.';
    }
    if (personalizada) {
      if (sectionTitleInput) sectionTitleInput.value = q('h2', section)?.textContent || '';
      if (sectionTextInput) sectionTextInput.value = q('p', section)?.textContent || '';
    }

    renderModuleList();
    if (scrollToSection) section.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function adicionarSecaoDeTexto({ title='Título da seção', body='Adicione seu conteúdo.' }={}, depoisDe=null) {
    const main = q('main');
    const section = criarSecaoDeTexto({ id: criarIdSecaoPersonalizada(), title, body });
    if (!main || !section) return;
    if (depoisDe?.parentElement === main) main.insertBefore(section, depoisDe.nextElementSibling);
    else main.appendChild(section);

    composicaoIniciada = true;
    renderModuleList();
    atualizarChromeCanvas();
    marcarSemConteudo();
    selecionarSecaoDeConteudo(section, false);
    scheduleEditorAutosave();
    status.textContent = 'Seção adicionada. Edite o título e o texto antes de publicar.';
  }

  function duplicarSecaoDeTexto(section) {
    if (!isCustomSection(section)) return;
    adicionarSecaoDeTexto({
      title: q('h2', section)?.textContent || 'Título da seção',
      body: q('p', section)?.textContent || 'Adicione seu conteúdo.'
    }, section);
  }

  function excluirSecaoDeTexto(section) {
    if (!isCustomSection(section)) return;
    const title = q('h2', section)?.textContent?.trim() || 'esta seção';
    if (!confirm(`Excluir "${title}" do site?`)) return;
    section.remove();
    if (selectedContentSectionId === section.id) {
      selectedContentSectionId = '';
      if (sectionProperties) sectionProperties.hidden = true;
    }
    renderModuleList();
    atualizarChromeCanvas();
    syncVisiblePortfolioContext();
    scheduleEditorAutosave();
    status.textContent = 'Seção excluída da prévia.';
  }

  addTextSectionButton?.addEventListener('click', () => adicionarSecaoDeTexto());

  saveSectionButton?.addEventListener('click', () => {
    const section = document.getElementById(selectedContentSectionId);
    if (!isCustomSection(section)) return;
    const title = sectionTitleInput?.value.trim().slice(0, 100) || 'Título da seção';
    const body = sectionTextInput?.value.slice(0, 2000).trim() || 'Adicione seu conteúdo.';
    const heading = q('h2', section);
    const paragraph = q('p', section);
    if (heading) heading.textContent = title;
    if (paragraph) paragraph.textContent = body;
    renderModuleList();
    marcarSemConteudo();
    atualizarChromeCanvas();
    syncVisiblePortfolioContext();
    scheduleEditorAutosave();
    status.textContent = 'Seção atualizada na prévia. Salve para publicar as alterações.';
  });

  document.addEventListener('click', event => {
    if (!studio || studio.hidden || !(event.target instanceof Element)) return;
    const section = event.target.closest('main > section[id]');
    if (section && blocosDoCanvas().includes(section)) selecionarSecaoDeConteudo(section, false);
  });

  window.__portfolioRenderModuleListV144 = renderModuleList;

  function setPreset(preset) {
    document.body.classList.remove('portfolio-layout-editorial', 'portfolio-layout-compact');
    if (preset === 'editorial') document.body.classList.add('portfolio-layout-editorial');
    if (preset === 'compact') document.body.classList.add('portfolio-layout-compact');

    qa('[data-layout-preset]').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.layoutPreset === preset);
    });

    scheduleEditorAutosave();
    status.textContent = 'O formato mudou na prévia.';
  }

  qa('[data-layout-preset]').forEach(btn => {
    btn.addEventListener('click', () => setPreset(btn.dataset.layoutPreset));
  });

  const VIEWER_THEME_KEY_V100 = 'ana_portfolio_viewer_theme_v100';
  const systemThemeQueryV100 = window.matchMedia?.('(prefers-color-scheme: light)');

  function resolvedViewerThemeV100() {
    // No quadro do Assistente (modo=ia) o tema é o do editor, o mesmo que o sistema de design usa (data-tema no <html>).
    if (document.documentElement.classList.contains('ia-isolada')) return document.documentElement.getAttribute('data-tema') === 'claro' ? 'light' : 'dark';
    let stored = null;
    try { stored = (window.__portfolioStorage || localStorage).getItem(VIEWER_THEME_KEY_V100); } catch {}
    if (stored === 'light' || stored === 'dark') return stored;
    return systemThemeQueryV100?.matches ? 'light' : 'dark';
  }

  function applyViewerThemeV100(mode, persist=false) {
    const resolved = mode === 'light' ? 'light' : 'dark';

    document.body.classList.toggle('portfolio-theme-light', resolved === 'light');
    document.body.classList.toggle('portfolio-theme-dark', resolved === 'dark');
    document.body.dataset.themeMode = resolved;
    document.documentElement.style.colorScheme = resolved;

    if (persist) {
      try { (window.__portfolioStorage || localStorage).setItem(VIEWER_THEME_KEY_V100, resolved); } catch {}
    }

    if (viewerThemeToggle) {
      viewerThemeToggle.dataset.theme = resolved;
      viewerThemeToggle.setAttribute(
        'aria-label',
        resolved === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'
      );
      viewerThemeToggle.title = resolved === 'light' ? 'Usar tema escuro' : 'Usar tema claro';
    }
  }

  function setThemeMode(mode) {
    applyViewerThemeV100(mode === 'light' ? 'light' : 'dark', false);
  }

  function currentThemeMode() {
    return document.body.classList.contains('portfolio-theme-light') ? 'light' : 'dark';
  }

  viewerThemeToggle?.addEventListener('click', () => {
    const next = currentThemeMode() === 'light' ? 'dark' : 'light';
    applyViewerThemeV100(next, true);
  });

  systemThemeQueryV100?.addEventListener?.('change', event => {
    let stored = null;
    try { stored = (window.__portfolioStorage || localStorage).getItem(VIEWER_THEME_KEY_V100); } catch {}
    if (stored !== 'light' && stored !== 'dark') {
      applyViewerThemeV100(event.matches ? 'light' : 'dark', false);
    }
  });

  applyViewerThemeV100(resolvedViewerThemeV100(), false);

  function setDensity(value) {
    document.body.classList.toggle('portfolio-density-compact', value === 'compact');
    qa('[data-density]').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.density === value);
    });
    if (typeof scheduleEditorAutosave === 'function') scheduleEditorAutosave();
  }

  qa('[data-density]').forEach(btn => {
    btn.addEventListener('click', () => setDensity(btn.dataset.density));
  });

  function setAccent(color) {
    document.documentElement.style.setProperty('--editor-accent', color);
    document.documentElement.style.setProperty('--accent', color);
    document.documentElement.style.setProperty('--about-accent', color);
    if (accentPicker) accentPicker.value = color;
    qa('[data-accent]').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.accent.toLowerCase() === color.toLowerCase());
    });
    if (typeof scheduleEditorAutosave === 'function') scheduleEditorAutosave();
  }

  qa('[data-accent]').forEach(btn => {
    btn.addEventListener('click', () => setAccent(btn.dataset.accent));
  });
  accentPicker?.addEventListener('input', () => setAccent(accentPicker.value));


  function applyFooterSignature(settings={}, shouldAutosave=false) {
    const footer = footerEl;
    if (!footer) return;

    const align = settings.align || 'left';
    const style = settings.style || 'line';
    const tone = settings.tone || 'muted';

    footer.classList.remove(
      'footer-align-left','footer-align-center','footer-align-right',
      'footer-style-line','footer-style-pill','footer-style-card',
      'footer-tone-muted','footer-tone-accent','footer-tone-coral','footer-tone-green'
    );

    footer.classList.add(`footer-align-${align}`);
    footer.classList.add(`footer-style-${style}`);
    footer.classList.add(`footer-tone-${tone}`);

    qa('[data-footer-align]').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.footerAlign === align);
    });
    qa('[data-footer-style]').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.footerStyle === style);
    });
    qa('[data-footer-tone]').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.footerTone === tone);
    });

    if (shouldAutosave && typeof scheduleEditorAutosave === 'function') scheduleEditorAutosave();
  }

  qa('[data-footer-align]').forEach(btn => {
    btn.addEventListener('click', () => {
      applyFooterSignature({ ...currentFooterSignature(), align: btn.dataset.footerAlign }, true);
      status.textContent = 'Posição da assinatura atualizada.';
    });
  });

  qa('[data-footer-style]').forEach(btn => {
    btn.addEventListener('click', () => {
      applyFooterSignature({ ...currentFooterSignature(), style: btn.dataset.footerStyle }, true);
      status.textContent = 'Formato da assinatura atualizado.';
    });
  });

  qa('[data-footer-tone]').forEach(btn => {
    btn.addEventListener('click', () => {
      applyFooterSignature({ ...currentFooterSignature(), tone: btn.dataset.footerTone }, true);
      status.textContent = 'Cor da assinatura atualizada.';
    });
  });

  function currentFooterSignature() {
    const footer = footerEl;
    const align = footer?.classList.contains('footer-align-center') ? 'center'
      : footer?.classList.contains('footer-align-right') ? 'right'
      : 'left';
    const style = footer?.classList.contains('footer-style-pill') ? 'pill'
      : footer?.classList.contains('footer-style-card') ? 'card'
      : 'line';
    const tone = footer?.classList.contains('footer-tone-accent') ? 'accent'
      : footer?.classList.contains('footer-tone-coral') ? 'coral'
      : footer?.classList.contains('footer-tone-green') ? 'green'
      : 'muted';
    return { align, style, tone };
  }

  applyFooterSignature(currentFooterSignature(), false);

  function currentPreset() {
    if (document.body.classList.contains('portfolio-layout-editorial')) return 'editorial';
    if (document.body.classList.contains('portfolio-layout-compact')) return 'compact';
    return 'default';
  }

  function currentDensity() {
    return document.body.classList.contains('portfolio-density-compact') ? 'compact' : 'comfortable';
  }

  function savePage(silent=false, keepEditing=false) {
    if (!keepEditing && textMode) setTextMode(false);

    const fields = getEditableNodes()
      .filter(el => hasVisibleEditorText(el))
      .map(el => ({
        key: el.dataset.editorStableKey,
        html: el.innerHTML,
        style: el.getAttribute('style') || ''
      }));

    const order = blocosDoCanvas().map(section => section.id);
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--editor-accent').trim() || '#6ea8ff';

    const modules = Object.fromEntries(
      blocosDoCanvas().map(section => [section.id, !section.classList.contains('module-disabled-preview')])
    );
    if (contaDeModelo() && Object.values(modules).some(Boolean)) composicaoIniciada = true;
    const identity = currentIdentity();
    const contact = currentContact();
    const links = currentLinks();
    const repoVisibility = currentRepoVisibility();

    const state = {
      fields,
      order,
      modules,
      customSections: customSectionData(),
      identity,
      contact,
      links,
      repoVisibility,
      blank: paginaEmBranco && !(identity.name || '').trim(),
      origemFallbackFixo: origemDoFallbackFixo,
      tipo: tipoDoSite,
      segmento: segmentoDoSite,
      segmentoPersonalizado: segmentoPersonalizadoDoSite,
      ...(contaDeModelo() ? { canvas: composicaoIniciada } : {}),
      footerSignature: currentFooterSignature(),
      preset: currentPreset(),
      density: currentDensity(),
      accent
    };

    safeStore.set(PAGE_STORE, JSON.stringify(state));
    window.__portfolioEditorDirtyV146 = false;
    syncIdentityContext();
    syncContactContext();
    syncLinksContext();
    syncVisiblePortfolioContext();
    if (!silent) status.textContent = 'Pronto. Salvei essa versão neste navegador.';
  }

  /* Reaplica a ordem salva sem mover o que não está na lista. As seções listadas trocam de
     lugar entre si, ocupando os mesmos lugares que já ocupavam. Rodar duas vezes dá o mesmo
     resultado (antes, inserir sempre depois do #contato invertia a ordem a cada restauração). */
  function aplicarOrdemDasSecoes(ids) {
    const main = q('main');
    if (!main) return;
    const desejada = ids.map(id => document.getElementById(id)).filter(section => section && section.parentElement === main);
    const lugares = [...main.children].filter(filho => desejada.includes(filho));
    if (lugares.length !== desejada.length) return;
    const marcas = lugares.map(lugar => {
      const marca = document.createComment('');
      main.insertBefore(marca, lugar);
      return marca;
    });
    marcas.forEach((marca, indice) => {
      main.insertBefore(desejada[indice], marca);
      marca.remove();
    });
  }

  function restoreSavedPage() {
    let state = null;
    try {
      state = JSON.parse(safeStore.get(PAGE_STORE) || 'null');
    } catch {}
    if (!state) return;

    usandoFallbackFixo = false;
    paginaEmBranco = state.blank === true;
    origemDoFallbackFixo = state.origemFallbackFixo === true;
    tipoDoSite = String(state.tipo || '');
    const modeloAtual = window.__modelosDeSite?.[tipoDoSite];
    segmentoDoSite = typeof state.segmento === 'string'
      ? state.segmento
      : modeloAtual?.segmentos?.[0]?.valor || '';
    segmentoPersonalizadoDoSite = typeof state.segmentoPersonalizado === 'string'
      ? state.segmentoPersonalizado
      : '';
    composicaoIniciada = state.canvas === true;
    renderCustomSections(state.customSections);

    const nomeDaConta = String(state.identity?.name || '').trim();
    document.title = nomeDaConta ? `${nomeDaConta} · Portfólio profissional` : 'Seu site · Portfólio profissional';
    const metaDescription = q('meta[name="description"]');
    if (metaDescription) metaDescription.setAttribute('content', nomeDaConta ? `Portfólio profissional de ${nomeDaConta}.` : 'Portfólio profissional.');
    try { window.parent.document.title = document.title; } catch {}

    if (Array.isArray(state.order)) aplicarOrdemDasSecoes(state.order);

    const secoesBase = qa('main > section[id]').filter(section =>
      !isCustomSection(section) && (moduleMeta[section.id] || section.id === 'inicio')
    );
    if (tipoDoSite === 'branco') {
      secoesBase.forEach(section => section.classList.add('module-disabled-preview'));
    } else {
      secoesBase.forEach(section => {
        if (!Object.prototype.hasOwnProperty.call(state.modules || {}, section.id)) {
          section.classList.remove('module-disabled-preview');
        }
      });
    }

    if (state.modules) {
      Object.entries(state.modules).forEach(([id, enabled]) => {
        const section = document.getElementById(id);
        if (section) section.classList.toggle('module-disabled-preview', enabled === false);
      });
    }

    /* Conta nova intocada (em branco, sem campos, sem nome e sem composição
       iniciada) começa com o canvas vazio: nenhum bloco ativo, capa oculta. */
    const estadoIntocado = state.blank === true
      && !state.canvas
      && !(state.fields || []).length
      && !String(state.identity?.name || '').trim();
    if (contaDeModelo() && estadoIntocado) {
      blocosDoCanvas().forEach(section => section.classList.add('module-disabled-preview'));
    }

    /* Conta aplicada: nenhum texto fixo da Ana sobrevive em nó sem conteúdo salvo
       da conta; os campos salvos restauram por cima logo abaixo. Com um modelo
       escolhido, os títulos de seção nascem com os rótulos daquele modelo. */
    const modelo = window.__modelosDeSite?.[tipoDoSite];
    qa('main > section[id]').forEach(section => {
      getEditableNodes().filter(node => node.closest('section[id]') === section).forEach(node => {
        if (node.querySelector?.('[data-modal-managed]')) return;
        if (node.matches('h1,h2,h3,h4,strong')) node.textContent = modelo?.secoes?.[section.id] || 'Título da seção';
        else if (node.matches('a')) node.textContent = 'Adicionar link';
        else node.textContent = 'Adicione seu conteúdo.';
      });
    });

    /* Rótulos fixos do protótipo estão em div, fora dos nós editáveis, e seriam do portfólio
       da Ana em qualquer conta. Ficam com o nome da seção do modelo ou vazios. */
    if (contaDeModelo()) {
      qa('main .about-v52-kicker').forEach(no => { no.textContent = modelo?.secoes?.sobre || 'Sobre'; });
      qa('main .about-v52-section-label').forEach(no => { no.textContent = ''; });
    }

    if (contaDeModelo()) {
      const textosIniciais = modelo ? [
        ['.hero-kicker-v72', modelo.hero.kicker],
        ['.hero-welcome-v75 strong', modelo.hero.welcome],
        ['.hero-intro-v75 p:first-child', modelo.hero.intro1],
        ['.hero-intro-v75 p:last-child', modelo.hero.intro2],
      ] : [
        ['.hero-kicker-v72', 'Seu espaço na internet'],
        ['.hero-welcome-v75 strong', 'Comece a criar seu site.'],
        ['.hero-intro-v75 p:first-child', 'Use o editor para adicionar seu conteúdo.'],
        ['.hero-intro-v75 p:last-child', 'Personalize textos, imagens, cores e seções.'],
      ];
      textosIniciais.forEach(([selector, texto]) => {
        const node = q(selector);
        if (node) node.textContent = texto;
      });
    }
    if (footerEl) footerEl.hidden = state.blank === true;

    if (!origemDoFallbackFixo) {
      /* Links fixos da Ana sem data-link-key (ex.: prova no YouTube) não têm
         editor de href: em conta de outra pessoa viram link inerte. */
      qa('main a[href], header a[href], footer a[href]').forEach(anchor => {
        if (anchor.dataset.linkKey) return;
        const href = anchor.getAttribute('href') || '';
        if (!/^https?:/i.test(href)) return;
        anchor.href = '#';
        anchor.removeAttribute('target');
        anchor.setAttribute('aria-disabled','true');
        anchor.classList.add('is-unlinked');
      });
    }

    if (state.identity) applyIdentity(state.identity, true);
    if (state.contact) applyContact(state.contact, true);
    if (state.links) applyLinks(state.links, true);
    if (state.repoVisibility) applyRepoVisibility(state.repoVisibility, true);
    applyFooterSignature(state.footerSignature || currentFooterSignature(), false);
    setPreset(state.preset || 'default');
    setDensity(state.density || 'comfortable');
    setAccent(state.accent || '#6ea8ff');

    const nodes = getEditableNodes();
    const byKey = new Map(nodes.map(node => [node.dataset.editorStableKey, node]));

    (state.fields || []).forEach(item => {
      const node = item.key ? byKey.get(item.key) : null;
      const html = typeof item.html === 'string' ? item.html : '';
      const visible = html.replace(/<[^>]*>/g,'').replace(/&nbsp;/gi,' ').trim();

      if (node && visible) {
        node.innerHTML = html;
        if (typeof item.style === 'string') {
          if (item.style) node.setAttribute('style', item.style);
          else node.removeAttribute('style');
        }
        node.dataset.editorLastValidHtml = html;
      }
    });

    marcarSemConteudo();
    atualizarEscolhaModelo();
    atualizarIdentificacaoSite();
    renderModuleList();
    atualizarChromeCanvas();
  }

  /* O visitante nunca vê texto de preenchimento. Aqui só se marca; quem esconde é o estilo que
     o App.tsx injeta apenas no site publicado, então o editor continua mostrando os avisos. */
  function marcarSemConteudo() {
    const placeholders = ['Adicione seu conteúdo.', 'Adicionar link', 'Título da seção'];
    const rotulos = Object.values(window.__modelosDeSite?.[tipoDoSite]?.secoes || {});
    const ehPlaceholder = no => {
      const texto = no.textContent.trim();
      return placeholders.includes(texto) || rotulos.includes(texto);
    };
    qa('[data-sem-conteudo]').forEach(no => no.removeAttribute('data-sem-conteudo'));
    if (!contaDeModelo()) return;
    const editaveis = getEditableNodes();
    const ehTudoPlaceholder = el => {
      const folhas = editaveis.filter(no => el.contains(no));
      return folhas.length > 0 && folhas.every(ehPlaceholder);
    };
    qa('main > section[id]').forEach(section => {
      if (section.id === 'inicio') return;
      if (ehTudoPlaceholder(section)) {
        section.dataset.semConteudo = '1';
        qa(`.nav-links a[href="#${section.id}"]`).forEach(link => { link.dataset.semConteudo = '1'; });
        return;
      }
      editaveis.filter(no => section.contains(no) && ehPlaceholder(no)).forEach(no => {
        let alvo = no;
        while (alvo.parentElement && alvo.parentElement !== section && ehTudoPlaceholder(alvo.parentElement)) {
          alvo = alvo.parentElement;
        }
        alvo.dataset.semConteudo = '1';
      });
    });
  }

  /* Seletor de tipo de site: aparece só na primeira entrada de uma conta em
     branco (sem modelo escolhido) e some depois da escolha ou ao fechar o editor.
     Visitante de /p/... nunca vê: o studio fica oculto fora do acesso de edição. */
  function atualizarEscolhaModelo() {
    const caixa = q('#escolhaModeloV200');
    if (!caixa) return;
    const deveMostrar = paginaEmBranco && !tipoDoSite && studio && !studio.hidden;
    caixa.hidden = !deveMostrar;
    if (!deveMostrar) return;
    const opcoes = q('.escolha-modelo-opcoes-v200', caixa);
    if (opcoes && !caixa.dataset.pronto) {
      const ordem = window.__ordemModelosDeSite || [];
      const modelos = window.__modelosDeSite || {};
      opcoes.innerHTML = ordem.map(key => {
        const modelo = modelos[key];
        if (!modelo) return '';
        return `<button type="button" data-modelo="${key}"><strong>${modelo.rotulo}</strong><span>${modelo.descricao}</span></button>`;
      }).join('');
      caixa.dataset.pronto = '1';
    }
  }

  function lerEstadoSalvo() {
    try {
      const estado = JSON.parse(safeStore.get(PAGE_STORE) || '{}');
      return estado && typeof estado === 'object' ? estado : {};
    } catch {
      return {};
    }
  }

  function aplicarTipoDoSite(key, pedirConfirmacao=true) {
    const modelo = window.__modelosDeSite?.[key];
    if (!modelo) return false;
    const tipoAnterior = tipoDoSite;
    const primeiraEscolha = !tipoAnterior;
    if (tipoAnterior === key) return true;
    if (tipoAnterior && pedirConfirmacao && !confirm(
      'O tipo muda as sugestões de conteúdo. Seus textos serão preservados. Quer continuar?'
    )) {
      atualizarIdentificacaoSite();
      return false;
    }

    if (tipoAnterior) savePage(true, true);
    const estado = lerEstadoSalvo();
    const segmentoAnterior = segmentoDoSite;
    const segmentoExiste = (modelo.segmentos || []).some(item => item.valor === segmentoAnterior);
    tipoDoSite = key;
    segmentoDoSite = segmentoExiste
      ? segmentoAnterior
      : modelo.segmentos?.[0]?.valor || '__custom__';
    if (segmentoDoSite !== '__custom__') segmentoPersonalizadoDoSite = '';

    estado.tipo = tipoDoSite;
    estado.segmento = segmentoDoSite;
    estado.segmentoPersonalizado = segmentoPersonalizadoDoSite;
    if (primeiraEscolha) {
      estado.order = [];
      estado.modules = {};
      estado.canvas = !modelo.emBranco;
    }
    if (modelo.emBranco) {
      const idsPersonalizados = new Set((estado.customSections || []).map(section => section?.id).filter(Boolean));
      estado.order = (estado.order || []).filter(id => idsPersonalizados.has(id));
      estado.modules = Object.fromEntries(
        Object.entries(estado.modules || {}).filter(([id]) => idsPersonalizados.has(id))
      );
    }
    safeStore.set(PAGE_STORE, JSON.stringify(estado));

    if (primeiraEscolha && modelo.accent) setAccent(modelo.accent);
    restoreSavedPage();
    composicaoIniciada = modelo.emBranco
      ? Boolean(estado.canvas || (estado.customSections || []).length)
      : true;
    renderModuleList();
    atualizarChromeCanvas();
    savePage(true);
    atualizarEscolhaModelo();
    status.textContent = modelo.emBranco
      ? 'Site em branco criado. Adicione uma seção para começar.'
      : `Tipo do site definido como "${modelo.rotulo}". Seus textos foram preservados.`;
    return true;
  }

  function salvarSegmentoSelecionado() {
    if (!siteSegmentSelect) return;
    if (siteSegmentSelect.value === '__custom__') {
      segmentoDoSite = '__custom__';
      segmentoPersonalizadoDoSite = customSegmentInput?.value.trim().slice(0, 80) || '';
      if (customSegmentWrap) customSegmentWrap.hidden = false;
    } else {
      segmentoDoSite = siteSegmentSelect.value;
      segmentoPersonalizadoDoSite = '';
      if (customSegmentWrap) customSegmentWrap.hidden = true;
    }
    savePage(true);
    status.textContent = 'Segmento do site atualizado. Salve para publicar a alteração.';
  }

  siteTypeSelect?.addEventListener('change', () => {
    aplicarTipoDoSite(siteTypeSelect.value);
  });
  siteSegmentSelect?.addEventListener('change', () => {
    salvarSegmentoSelecionado();
    if (siteSegmentSelect.value === '__custom__') customSegmentInput?.focus();
  });
  customSegmentInput?.addEventListener('input', () => {
    salvarSegmentoSelecionado();
  });

  q('#escolhaModeloV200')?.addEventListener('click', event => {
    const botao = event.target.closest('button[data-modelo]');
    if (!botao) return;
    const key = botao.dataset.modelo;
    aplicarTipoDoSite(key, false);
  });

  if (studio && typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      atualizarEscolhaModelo();
      atualizarChromeCanvas();
    }).observe(studio, { attributes: true, attributeFilter: ['hidden'] });
  }

  window.__portfolioSavePageV146 = savePage;
  window.__portfolioRestoreSavedPageV146 = restoreSavedPage;
  window.__portfolioRenderModuleListV146 = renderModuleList;
  /* O botão ✓ é controlado pelo fluxo de confirmação v146. */

  resetButton?.addEventListener('click', () => {
    if (!confirm('Restaurar o conteúdo e o visual originais deste arquivo? Os contextos da IA serão mantidos.')) return;
    safeStore.remove(PAGE_STORE);
    location.reload();
  });

  qa('[data-editor-tab]').forEach(button => {
    button.addEventListener('click', () => {
      qa('[data-editor-tab]').forEach(btn => btn.classList.toggle('is-active', btn === button));
      qa('[data-editor-panel]').forEach(panel => panel.classList.toggle('is-active', panel.dataset.editorPanel === button.dataset.editorTab));
    });
  });

  function seedContexts() {
    return getContexts();
  }

  function getContexts() {
    try {
      const data = JSON.parse(safeStore.get(AI_STORE) || '[]');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function setContexts(items) {
    window.__anaRuntimeContexts = items.map(item => ({...item}));
    safeStore.set(AI_STORE, JSON.stringify(items));
    renderContexts();
  }

  function clearContextForm() {
    contextId.value = '';
    contextTitle.value = '';
    contextCategory.value = '';
    contextKeywords.value = '';
    contextContent.value = '';
    contextEnabled.checked = true;
    contextDelete.disabled = true;
    contextFormTitle.textContent = 'Novo contexto';
  }

  function fillContextForm(item) {
    contextId.value = item.id || '';
    contextTitle.value = item.title || '';
    contextCategory.value = item.category || '';
    contextKeywords.value = item.keywords || '';
    contextContent.value = item.content || '';
    contextEnabled.checked = item.enabled !== false;
    contextDelete.disabled = false;
    contextFormTitle.textContent = item.title || 'Editar contexto';
  }

  function renderContexts() {
    if (!contextList) return;
    const normalize = window.normalizeContextText || ((value='') => value.toLowerCase());
    const query = normalize(contextSearch.value || '');
    const contexts = getContexts();
    const activeCount = contexts.filter(item => item.enabled !== false).length;

    contextCount.textContent = `${contexts.length} contexto${contexts.length === 1 ? '' : 's'} · ${activeCount} ativo${activeCount === 1 ? '' : 's'}`;
    contextList.innerHTML = '';

    contexts.filter(item => {
      if (!query) return true;
      return normalize(`${item.title} ${item.category} ${item.keywords} ${item.content}`).includes(query);
    }).forEach(item => {
      const card = document.createElement('article');
      card.className = `ai-context-card${item.enabled === false ? ' is-disabled' : ''}`;
      card.innerHTML = `
        <button type="button" class="ai-context-card-main">
          <span>${item.category || 'Sem categoria'}</span>
          <strong>${item.title || 'Sem título'}</strong>
          <small>${item.keywords || 'Sem palavras-chave'}</small>
        </button>
        <label class="ai-context-card-toggle">
          <input type="checkbox" ${item.enabled === false ? '' : 'checked'}>
          <span></span>
        </label>
      `;
      card.querySelector('.ai-context-card-main').addEventListener('click', () => fillContextForm(item));
      card.querySelector('input').addEventListener('change', event => {
        setContexts(getContexts().map(ctx => ctx.id === item.id ? {...ctx, enabled:event.target.checked} : ctx));
      });
      contextList.appendChild(card);
    });
  }

  function openContexts() {
    savePage(true);
    seedContexts();
    if (contextBackdrop) contextBackdrop.hidden = true;
    contextPanel.hidden = false;
    studio.hidden = true;
    document.body.classList.remove('editor-studio-open');
    document.body.classList.add('editor-context-open');
    renderContexts();
  }

  function closeContexts() {
    if (contextBackdrop) contextBackdrop.hidden = true;
    if (contextPanel) contextPanel.hidden = true;
    document.body.classList.remove('editor-context-open');
    if (editorUnlocked) {
      studio.hidden = false;
      document.body.classList.add('editor-studio-open');
    }
  }

  contextButton?.addEventListener('click', openContexts);
  contextClose?.addEventListener('click', closeContexts);
  contextBackdrop?.addEventListener('click', closeContexts);
  contextSearch?.addEventListener('input', renderContexts);
  contextNew?.addEventListener('click', clearContextForm);

  contextSave?.addEventListener('click', () => {
    const title = contextTitle.value.trim();
    const content = contextContent.value.trim();
    if (!title || !content) {
      contextAnswer.textContent = 'Preencha pelo menos o título e o contexto.';
      return;
    }

    const contexts = getContexts();
    const id = contextId.value || `ctx-${Date.now()}`;
    const item = {
      id,
      title,
      category: contextCategory.value.trim(),
      keywords: contextKeywords.value.trim(),
      content,
      enabled: contextEnabled.checked
    };

    const index = contexts.findIndex(ctx => ctx.id === id);
    if (index >= 0) contexts[index] = item;
    else contexts.unshift(item);

    setContexts(contexts);
    fillContextForm(item);
    contextAnswer.textContent = 'Contexto salvo. A prévia continua visível ao lado.';
  });

  contextDelete?.addEventListener('click', () => {
    const id = contextId.value;
    if (!id) return;
    const current = getContexts().find(item => item.id === id);
    if (!current || !confirm(`Remover o contexto "${current.title}"?`)) return;
    setContexts(getContexts().filter(item => item.id !== id));
    clearContextForm();
    contextAnswer.textContent = 'Contexto removido.';
  });

  restoreSavedPage();
  seedContexts();

  const brandIdentity = {
    name: q('.brand span > strong')?.textContent?.trim() || 'Ana Paula de Lima Lysyk',
    area: 'Qualidade de Software',
    profession: 'QA Analyst',
    level: 'Pleno',
    company: '',
    role: 'QA Analyst · Pleno',
    photo: q('.brand-photo')?.src || ''
  };
  if (!safeStore.get(PAGE_STORE)) {
    applyIdentity(brandIdentity, true);
    applyContact({
      cep:'',
      address:'',
      location:'Rio Grande do Sul · Brasil',
      email:'lysykana@gmail.com',
      whatsapp:'+55 (51) 99991-7265'
    }, true);
    applyLinks({
      linkedin:'https://br.linkedin.com/in/ana-lysyk',
      github:'https://github.com/AnaPLysyk',
      'repo-quality-control':'https://github.com/AnaPLysyk/Prumo-QA-Releases',
      'repo-smart':'https://github.com/AnaPLysyk/ana-portifolio',
      'repo-orchestrator':'',
      'repo-g30':''
    }, true);
    applyRepoVisibility({
      'quality-control':true,
      'smart':true,
      'orchestrator':true,
      'g30':false
    }, true);
  } else {
    applyIdentity(currentIdentity(), true);
    applyContact(currentContact(), true);
    applyLinks(currentLinks(), true);
    applyRepoVisibility(currentRepoVisibility(), true);
  }

  updateRepoIndexes();
  updateRepoEditorStatus();

  syncIdentityContext();
  syncContactContext();
  syncLinksContext();
  syncVisiblePortfolioContext();

})();
