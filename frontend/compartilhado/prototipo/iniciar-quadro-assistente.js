if (new URLSearchParams(location.search).get('modo') === 'ia') {
    window.__portfolioLoadFromServer(true).then(ok => {
      if (!ok) throw new Error('Não foi possível carregar as configurações do Assistente desta conta.');
      const ownerLabel = document.getElementById('editorOwnerLabelV86');
      const ownerName = document.getElementById('editorOwnerNameV86');
      const ownerDescription = document.querySelector('.editor-owner-v85 p');
      if (ownerLabel) ownerLabel.textContent = 'CONFIGURAÇÃO DO ASSISTENTE';
      if (ownerName) ownerName.textContent = window.__portfolioCurrent?.conteudo?.website?.nome || 'Seu site';
      if (ownerDescription) ownerDescription.textContent = 'Configure como o assistente responde às pessoas.';
      window.__portfolioAbrirEditor?.();
      document.querySelector('[data-editor-tab="ai"]')?.click();
    }).catch(error => {
      const mensagem = document.createElement('p');
      mensagem.setAttribute('role', 'alert');
      mensagem.textContent = error instanceof Error ? error.message : 'Não foi possível abrir as configurações do Assistente.';
      document.body.appendChild(mensagem);
    });
  }
