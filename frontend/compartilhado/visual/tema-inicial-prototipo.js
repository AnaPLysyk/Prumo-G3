if (new URLSearchParams(location.search).get('modo') === 'ia') {
    document.documentElement.classList.add('ia-isolada');
    // Mesmo tema do editor (escolhido na tela inicial), para usar os tokens do sistema de design.
    var salvo = null;
    try { salvo = localStorage.getItem('prumo-tema'); } catch (e) {}
    var claro = salvo ? salvo === 'claro' : matchMedia('(prefers-color-scheme: light)').matches;
    if (claro) document.documentElement.setAttribute('data-tema', 'claro');
  }
