(() => {
  const items = document.querySelectorAll('.timeline-item-v66');
  items.forEach((details) => {
    const summary = details.querySelector('summary');
    const panel = details.querySelector('.timeline-panel-v67');
    if (!summary || !panel) return;

    summary.addEventListener('click', (event) => {
      // Keep native details semantics, but animate the panel cleanly.
      if (details.open) {
        event.preventDefault();
        const h = panel.offsetHeight;
        panel.style.overflow = 'hidden';
        panel.style.height = h + 'px';
        panel.style.opacity = '1';

        requestAnimationFrame(() => {
          panel.style.height = '0px';
          panel.style.opacity = '0';
          panel.style.transform = 'translateY(-6px)';
        });

        const done = () => {
          details.open = false;
          panel.style.removeProperty('height');
          panel.style.removeProperty('overflow');
          panel.style.removeProperty('opacity');
          panel.style.removeProperty('transform');
          panel.removeEventListener('transitionend', done);
        };
        panel.addEventListener('transitionend', done);
      } else {
        event.preventDefault();
        details.open = true;
        panel.style.overflow = 'hidden';
        panel.style.height = '0px';
        panel.style.opacity = '0';
        panel.style.transform = 'translateY(-6px)';

        const h = panel.scrollHeight;
        requestAnimationFrame(() => {
          panel.style.height = h + 'px';
          panel.style.opacity = '1';
          panel.style.transform = 'translateY(0)';
        });

        const done = () => {
          panel.style.removeProperty('height');
          panel.style.removeProperty('overflow');
          panel.style.removeProperty('opacity');
          panel.style.removeProperty('transform');
          panel.removeEventListener('transitionend', done);
        };
        panel.addEventListener('transitionend', done);
      }
    });
  });
})();
